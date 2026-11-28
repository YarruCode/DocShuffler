"use strict";
// =====================================================================
// 7f. One body part through every pass
// =====================================================================
function launderPart(f,o,stats,sc,rc,ctx){
  const doc=parsePart(f);
  if(!doc){ stats.unparsed.push(f.name); return; }
  const q=qOf(doc);
  const local={insertions:0,deletions:0,moves:0,comments:0,formatChanges:0};
  if(o.accept) acceptRevisions(doc,local);
  for(const k in local) stats[k]+=local[k];
  if(o.altText) stats.alt+=clearAltText(doc);
  inlineAltChunks(doc,q,stats);
  normalizePictures(doc,ctx,stats);
  if(o.styles) retargetStyles(doc,q,sc,stats);
  if(o.rsids) assignRsids(doc,q,rc,stats);
  if(o.spaces||o.minus) textChars(doc,o,stats);
  chatPass(doc,o,stats);
  if(o.markup) markupPass(doc,stats);
  renameBookmarks(doc,q,stats);
  prunePreserve(doc,stats);
  fixToggles(doc,q,stats);
  if(f.name==='word/document.xml') ensureSectPr(doc,q,stats);
  f.data=enc.encode(serialize(doc));
  stats.parts++;
}

function readOptions(){
  return {
    accept:$('#sh-optAcceptChanges').checked,
    rsids:$('#sh-optScatterRsids').checked,
    recluster:$('#sh-optRecluster').checked,
    normalize:$('#sh-optNormalizeMeta').checked,
    pids:$('#sh-optShufflePids').checked,
    tidy:$('#sh-optTextMicro').checked,
    altText:$('#sh-optAltText').checked,
    spaces:$('#sh-optSpaces').checked,
    minus:$('#sh-optMinus').checked,
    styles:$('#sh-optStyles').checked,
    markup:$('#sh-optMarkup').checked,
    chat:$('#sh-optChat').checked,
    stats:$('#sh-optStats').checked,
    author:(()=>{
      const c=$('#sh-f_creator').value.trim(), l=$('#sh-f_lastModBy').value.trim();
      if(c&&!GEN_APP_RE.test(c)) return c;
      if(l&&!GEN_APP_RE.test(l)) return l;
      return '';
    })()
  };
}

// --- what the diagnostics panel shows ---------------------------------
function styleTraces(){
  const out={paras:0,tables:0,looks:0,borders:0};
  const sp=findPart('word/styles.xml');
  if(!sp) return out;
  const doc=parsePart(sp);
  if(!doc) return out;
  const genP=new Set(), genT=new Set();
  for(const st of doc.getElementsByTagNameNS(W_NS,'style')){
    const id=st.getAttributeNS(W_NS,'styleId')||'';
    if(!id) continue;
    const nmEl=st.getElementsByTagNameNS(W_NS,'name')[0];
    const nm=nmEl?(nmEl.getAttributeNS(W_NS,'val')||nmEl.getAttribute('w:val')||''):'';
    if(!isGenId(id)&&!isGenId(nm)) continue;
    const type=st.getAttributeNS(W_NS,'type')||'paragraph';
    (type==='table'?genT:genP).add(id);
  }
  for(const f of bodyParts()){
    const t=dec.decode(f.data);
    for(const m of t.matchAll(/<w:pStyle\b[^>]*w:val="([^"]+)"/g)) if(genP.has(m[1])) out.paras++;
    for(const m of t.matchAll(/<w:tblStyle\b[^>]*w:val="([^"]+)"/g)) if(genT.has(m[1])) out.tables++;
    out.looks+=(t.match(/<w:tblLook\b[^>]*w:val="0020"/g)||[]).length;
    out.borders+=(t.match(/<w:(?:top|left|bottom|right|insideH|insideV|start|end)\b[^>]*w:color="000000"/g)||[]).length;
  }
  return out;
}

function removePartAndRefs(name){
  const before=state.files.length;
  state.files=state.files.filter(f=>f.name!==name);
  if(state.files.length===before) return false;
  const ct=findPart('[Content_Types].xml');
  if(ct){
    const doc=parseXml(partText('[Content_Types].xml'));
    let touched=false;
    for(const o of ctOverrides(doc)){
      if(o.getAttribute('PartName')==='/'+name){ o.remove(); touched=true; }
    }
    if(touched) writePart('[Content_Types].xml',doc);
  }
  for(const f of [...state.files]){
    if(!/\.rels$/i.test(f.name)) continue;
    const base=f.name.replace(/_rels\/[^/]*$/,'');
    const doc=parseXml(partText(f.name));
    const ns=doc.documentElement.namespaceURI||NS.rel;
    let list=[...doc.getElementsByTagNameNS(ns,'Relationship')];
    if(!list.length) list=[...doc.getElementsByTagName('Relationship')];
    let touched=false;
    for(const r of list){
      const t=r.getAttribute('Target')||'';
      const full=t.startsWith('/')?t.slice(1):base+t;
      const norm=full.split('/').reduce((acc,seg)=>{ if(seg===''||seg==='.') return acc; if(seg==='..'){acc.pop();return acc;} acc.push(seg); return acc; },[]).join('/');
      if(norm===name){ r.remove(); touched=true; }
    }
    if(touched) writePart(f.name,doc);
  }
  return true;
}

function ensureCoreDoc(){
  if(state.coreDoc) return state.coreDoc;
  const doc=parseXml(
    `${STD_DECL}`+
    `<cp:coreProperties xmlns:cp="${NS.cp}" xmlns:dc="${NS.dc}" xmlns:dcterms="${NS.dcterms}" xmlns:xsi="${NS.xsi}"></cp:coreProperties>`);
  state.files.push({name:'docProps/core.xml',data:enc.encode(serialize(doc))});
  ensureContentType('/docProps/core.xml','application/vnd.openxmlformats-package.core-properties+xml');
  ensureRelationship('http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties','docProps/core.xml');
  state.coreDoc=doc;
  return doc;
}
function ensureAppDoc(){
  if(state.appDoc) return state.appDoc;
  const doc=parseXml(
    `${STD_DECL}`+
    `<Properties xmlns="${NS.ep}" xmlns:vt="${NS.vt}"></Properties>`);
  state.files.push({name:'docProps/app.xml',data:enc.encode(serialize(doc))});
  ensureContentType('/docProps/app.xml','application/vnd.openxmlformats-officedocument.extended-properties+xml');
  ensureRelationship('http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties','docProps/app.xml');
  state.appDoc=doc;
  return doc;
}
function ensureCustomDoc(){
  if(state.customDoc) return state.customDoc;
  const doc=parseXml(
    `${STD_DECL}`+
    `<Properties xmlns="${NS.cust}" xmlns:vt="${NS.vt}"></Properties>`);
  state.files.push({name:'docProps/custom.xml',data:enc.encode(serialize(doc))});
  ensureContentType('/docProps/custom.xml','application/vnd.openxmlformats-officedocument.custom-properties+xml');
  ensureRelationship('http://schemas.openxmlformats.org/officeDocument/2006/relationships/custom-properties','docProps/custom.xml');
  state.customDoc=doc;
  state.customExisted=true;
  return doc;
}

