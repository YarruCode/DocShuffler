// =====================================================================
// 5. Package model — gather everything the checks need, once
// =====================================================================
// A file that is not a ZIP at all: say what it really is (exports from web pages/report tools are often renamed to .docx)
function containsUtf16(u8,str){
  const pat=[]; for(const ch of str){ pat.push(ch.charCodeAt(0)&0xFF,ch.charCodeAt(0)>>8); }
  for(let i=0;i+pat.length<=u8.length;i++){
    if(u8[i]!==pat[0]) continue;
    let ok=true; for(let j=1;j<pat.length;j++) if(u8[i+j]!==pat[j]){ ok=false; break; }
    if(ok) return true;
  }
  return false;
}
function sniffNotZip(buf){
  const u=new Uint8Array(buf,0,Math.min(buf.byteLength,512));
  if(!u.length) return 'The file is empty.';
  if(u[0]===0x50&&u[1]===0x4b) return null;
  if(u[0]===0xD0&&u[1]===0xCF&&u[2]===0x11&&u[3]===0xE0){
    // Word stores a password-protected .docx in the same OLE2 container as an old .doc
    if(containsUtf16(new Uint8Array(buf),'EncryptedPackage')) return 'This .docx is password-protected (encrypted); password-protected files are not supported.';
    return 'Not a .docx: this is an old binary Word document (.doc, OLE2 format) saved under a .docx name. Open it in Word to see where it came from.';
  }
  const head=new TextDecoder('utf-8').decode(u).replace(/^﻿/,'').trimStart();
  if(/^\{\\rtf/i.test(head)) return 'Not a .docx: this is an RTF document saved under a .docx name (typical for exports from reporting tools).';
  if(/^MIME-Version:/i.test(head)||(/^(?:From|Subject|Date|Content-Type):/i.test(head)&&/multipart\/related/i.test(head)))
    return 'Not a .docx: this is an MHTML web archive (.mht) saved under a .docx name (typical for "Save as web page" and some export tools).';
  if(/^<!doctype html|^<html|^<\?xml[\s\S]{0,300}<html/i.test(head)) return 'Not a .docx: this is an HTML page saved under a .docx name (typical for web exports and some converters).';
  if(/^%PDF-/.test(head)) return 'Not a .docx: this is a PDF saved under a .docx name.';
  return null;
}

async function buildPackage(file){
  const buf=await file.arrayBuffer();
  const notZip=sniffNotZip(buf);
  if(notZip) throw new Error(notZip);
  const files=await unzip(buf);
  const names=files.map(f=>f.name);
  if(!names.includes('[Content_Types].xml')) throw new Error('Not a Word document — no [Content_Types].xml.');
  if(!names.includes('word/document.xml')) throw new Error('Not a .docx file — no word/document.xml.');
  const docHead=dec.decode(files.find(f=>f.name==='word/document.xml').data.subarray(0,4000));
  const strict=/purl\.oclc\.org\/ooxml\/wordprocessingml\/main/.test(docHead);
  W_NS=strict?W_STRICT:W_TRANSITIONAL;
  NS.ep=strict?EP_STRICT:EP_TRANSITIONAL;

  const find=n=>files.find(f=>f.name===n)||null;
  const core=find('docProps/core.xml'), app=find('docProps/app.xml');
  const coreDoc=core?parseChecked(dec.decode(core.data)):null;
  const appDoc=app?parseChecked(dec.decode(app.data)):null;
  const settings=find('word/settings.xml');
  const settingsDoc=settings?parseChecked(dec.decode(settings.data)):null;
  const styles=find('word/styles.xml');
  const stylesDoc=styles?parseChecked(dec.decode(styles.data)):null;

  const rsidAttrs=new Set(), rsidTable=new Set();
  let ins=0,del=0,comments=0,trackChanges=false,runs=0,unmarked=0;
  let bodyText='', mainText='';
  const rsidSequence=[];
  let paraCount=0;
  const unparsed=[];
  const rsidDoc=new Set();
  let runTotal=0,runMarked=0,runRedundant=0;

  if(settingsDoc){
    trackChanges=/<w:trackRevisions\b/.test(dec.decode(settings.data));
    for(const el of settingsDoc.getElementsByTagNameNS(W_NS,'rsid')){
      const v=el.getAttributeNS(W_NS,'val')||el.getAttribute('w:val');
      if(v) rsidTable.add(v.toUpperCase());
    }
  }
  for(const f of files){
    if(!/^word\/.*\.xml$/i.test(f.name) || f.name==='word/settings.xml') continue;
    const t=dec.decode(f.data);
    ins+=(t.match(/<w:ins\b/g)||[]).length;
    del+=(t.match(/<w:del\b/g)||[]).length;
    comments+=(t.match(/<w:commentRangeStart\b/g)||[]).length;
    for(const m of t.matchAll(/\bw:rsid[A-Za-z]*="([0-9A-Fa-f]{8})"/g)) rsidAttrs.add(m[1].toUpperCase());
    const runTags=t.match(/<w:r\b[^>]*>/g)||[];
    runs+=runTags.length;
    unmarked+=runTags.filter(x=>!x.includes('w:rsidR=')).length;
    const doc=parseChecked(t);
    if(!doc){ unparsed.push(f.name); continue; }
    {
      // one text line per paragraph (w:t only: equation text in m:t legitimately uses math characters)
      const isMain=f.name==='word/document.xml';
      for(const p of doc.getElementsByTagNameNS(W_NS,'p')){
        let line='', main='';
        for(const el of p.getElementsByTagNameNS(W_NS,'t')){
          if(paraOf(el)!==p||hasAncestor(el,'Fallback')) continue;
          line+=el.textContent;
          if(isMain&&!hasAncestor(el,'txbxContent')) main+=el.textContent;
        }
        bodyText+=line+'\n';
        if(isMain) mainText+=main+'\n';
      }
      if(f.name==='word/document.xml'){
        const ps=doc.getElementsByTagNameNS(W_NS,'p');
        paraCount=ps.length;
        for(const p of ps){
          const v=p.getAttributeNS(W_NS,'rsidR');
          if(v) rsidSequence.push(v.toUpperCase());
          const pD=(p.getAttributeNS(W_NS,'rsidRDefault')||'').toUpperCase();
          for(const r of p.getElementsByTagNameNS(W_NS,'r')){
            if(paraOf(r)!==p) continue;
            runTotal++;
            const rv=(r.getAttributeNS(W_NS,'rsidR')||'').toUpperCase();
            if(rv){ runMarked++; if(rv===pD) runRedundant++; }
          }
        }
        for(const m of t.matchAll(/\bw:rsid[A-Za-z]*="([0-9A-Fa-f]{8})"/g)) rsidDoc.add(m[1].toUpperCase());
      }
    }
  }

  const docRaw=dec.decode(find('word/document.xml').data);
  const usedStyles=new Map();
  for(const m of docRaw.matchAll(/<w:pStyle w:val="([^"]+)"/g)) usedStyles.set(m[1],(usedStyles.get(m[1])||0)+1);
  const relsFile=find('word/_rels/document.xml.rels');
  const relTargets=relsFile?[...dec.decode(relsFile.data).matchAll(/Target="([^"]*)"/g)].map(m=>m[1]):[];
  const commentsFile=find('word/comments.xml');
  const commentsPart=commentsFile?{count:(dec.decode(commentsFile.data).match(/<w:comment\b/g)||[]).length}:null;
  const styleIds=stylesDoc?[...stylesDoc.getElementsByTagNameNS(W_NS,'style')].map(s=>s.getAttribute('w:styleId')||''):[];
  const partHeads={};
  for(const f of files) if(/^(word\/[^/]+|docProps\/[^/]+)\.xml$/i.test(f.name)) partHeads[f.name]=dec.decode(f.data.subarray(0,160));
  const propsParts={};
  for(const n of ['docProps/core.xml','docProps/app.xml','docProps/custom.xml']){ const pf=find(n); if(pf) propsParts[n]=dec.decode(pf.data); }
  const tTotal=(docRaw.match(/<w:t[ >]/g)||[]).length;
  let tPreserve=0; // text elements marked xml:space="preserve" that have no edge or double space to preserve
  for(const m of docRaw.matchAll(/<w:t [^>]*xml:space="preserve"[^>]*>([^<]*)<\/w:t>/g)) if(m[1]!==''&&!/^\s|\s$|\s\s|[\t\n]/.test(m[1])) tPreserve++;
  const nameSet=new Set(names.map(n=>n.toLowerCase())); // OPC part names are case-insensitive
  const dangling=[];
  for(const rf of files){
    const m=/^(?:(.*)\/)?_rels\/(.*)\.rels$/.exec(rf.name);
    if(!m) continue;
    const baseDir=m[1]?m[1]+'/':'', owner=m[2];
    if(owner!==''&&!nameSet.has((baseDir+owner).toLowerCase())){ dangling.push(`${rf.name} (part ${baseDir+owner} missing)`); continue; }
    for(const r of dec.decode(rf.data).matchAll(/<Relationship\b[^>]*>/g)){
      if(/TargetMode="External"/i.test(r[0])) continue;
      const tm=/Target="([^"]*)"/.exec(r[0]); if(!tm) continue;
      let t=tm[1]; try{ t=decodeURIComponent(t); }catch(e){}
      let path;
      if(t.startsWith('/')) path=t.slice(1);
      else { const out=[]; for(const s of (baseDir+t).split('/')){ if(s==='..') out.pop(); else if(s!=='.'&&s!=='') out.push(s); } path=out.join('/'); }
      if(!nameSet.has(path.toLowerCase())) dangling.push(`${rf.name} -> ${tm[1]}`);
    }
  }

  const styleHits=[];
  if(stylesDoc){
    for(const s of stylesDoc.getElementsByTagNameNS(W_NS,'style')){
      const nameEl=[...s.children].find(c=>c.localName==='name');
      const nm=normStyle(nameEl?nameEl.getAttribute('w:val'):s.getAttribute('w:styleId'));
      if(GEN_STYLE_NAMES.has(nm)) styleHits.push(nameEl?nameEl.getAttribute('w:val'):s.getAttribute('w:styleId'));
    }
  }

  return {
    files, coreDoc, appDoc, settingsDoc, stylesDoc,
    rsidAttrs, rsidTable, rsidSequence, paraCount, styleHits, bodyText, mainText, unparsed,
    docRaw, usedStyles, relTargets, commentsPart, styleIds, rsidDoc,
    partHeads, propsParts, tTotal, tPreserve, dangling,
    runMarks:{total:runTotal,marked:runMarked,redundant:runRedundant},
    textStats:{ins,del,comments,trackChanges,runs,unmarked},
    fileName:file.name, fileSize:file.size
  };
}

