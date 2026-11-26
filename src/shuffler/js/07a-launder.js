"use strict";
// =====================================================================
// 7. Laundering pipeline — the inverse of docx-detector.html
//    Every pass below exists because exactly one check in the provenance
//    checker measures that property, and each is listed with its reason.
// =====================================================================
const MATH_NS='http://schemas.openxmlformats.org/officeDocument/2006/math';
const WORD_APP='Microsoft Office Word';
const WORD_APPVER='16.0000';
const STD_DECL='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n';

// Names the checker treats as converter-only; definitions and uses are removed.
const normStyle=s=>String(s||'').toLowerCase().replace(/[\s_\-]+/g,'');
const GEN_STYLE_NAMES=new Set(['bodytext','firstparagraph','compact','table','sourcecode','imagecaption',
  'bibliography','definition','definitionterm','figure','author','abstract','abstracttitle',
  'blocktext','tablecaption','footnoteblocktext']);
const PANDOC_ONLY_USED=new Set(['compact','firstparagraph','tablecaption','imagecaption','captionedfigure',
  'sourcecode','definitionterm','definition','abstracttitle']);
const WORD_BOOKMARK=/^_(?:Toc|Ref|Hlk|Hlt|Int|GoBack|MailEndCompose|ENREF|Mendeley|Bookmark)/i;
const GEN_APP_RE=/\b(?:python-docx|docxtemplater|docxtpl|officegen|apache poi|xlsxwriter|python-pptx|html-to-docx|html-docx(?:-js)?|htmldocx|pandoc|docx4j|aspose|spire\.doc|syncfusion|itext|mammoth|pizzip|jszip)\b/i;
const INVISIBLE_RE=/[\u00AD\u200B\u2060\uFEFF\u202A-\u202E\u2066-\u2069\u2062-\u2064]/g;
const FIXED_SPACE_RE=/[\u2000-\u200A\u205F\u3000]/g;

const CT={
  styles:'application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml',
  settings:'application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml',
  fontTable:'application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml'
};
const RT={
  styles:'http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles',
  settings:'http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings',
  fontTable:'http://schemas.openxmlformats.org/officeDocument/2006/relationships/fontTable'
};

// parts that carry body text and session stamps (settings/styles are handled apart)
const BODY_PART=/^word\/(?:document|glossary\/document|header\d*|footer\d*|footnotes|endnotes)\.xml$/i;
const bodyParts=()=>state.files.filter(f=>BODY_PART.test(f.name));

const isGenId=s=>GEN_STYLE_NAMES.has(normStyle(s))||PANDOC_ONLY_USED.has(normStyle(s))||/Tok$/.test(String(s||''));
const paraOf=el=>{ for(let n=el.parentNode;n;n=n.parentNode){ if(n.localName==='p'&&n.namespaceURI===W_NS) return n; } return null; };
const hasAncestor=(el,name)=>{ for(let n=el.parentNode;n;n=n.parentNode){ if(n.localName===name) return true; } return false; };
const qOf=doc=>{ const p=declaredPrefix(doc,W_NS); if(p===null){ doc.documentElement.setAttributeNS(XMLNS_NS,'xmlns:w',W_NS); return 'w:'; } return p?p+':':''; };
function parsePart(f){
  let doc;
  try{ doc=parseChecked(dec.decode(f.data),f.name); }catch(e){ return null; }
  return doc;
}

// --- parts that Word always writes -----------------------------------
const FONT_NAMES=['Calibri','Cambria','Times New Roman','Arial','Courier New'];
function makeStylesXml(){
  const border=['top','left','bottom','right','insideH','insideV']
    .map(s=>`<w:${s} w:val="single" w:sz="4" w:space="0" w:color="auto"/>`).join('');
  return STD_DECL+
    `<w:styles xmlns:w="${W_NS}">`+
    `<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:eastAsia="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>`+
      `<w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="en-US" w:eastAsia="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault>`+
      `<w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="259" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>`+
    `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>`+
    `<w:style w:type="character" w:default="1" w:styleId="DefaultParagraphFont"><w:name w:val="Default Paragraph Font"/>`+
      `<w:uiPriority w:val="1"/><w:semiHidden/><w:unhideWhenUsed/></w:style>`+
    `<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/>`+
      `<w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/>`+
      `<w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/>`+
      `<w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>`+
    `<w:style w:type="numbering" w:default="1" w:styleId="NoList"><w:name w:val="No List"/>`+
      `<w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/></w:style>`+
    `<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:basedOn w:val="TableNormal"/>`+
      `<w:uiPriority w:val="59"/><w:tblPr><w:tblBorders>${border}</w:tblBorders></w:tblPr></w:style>`+
    `<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/>`+
      `<w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="0"/>`+
      `<w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="32"/><w:szCs w:val="32"/></w:rPr></w:style>`+
    `<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/>`+
      `<w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="200" w:after="0"/>`+
      `<w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="26"/><w:szCs w:val="26"/></w:rPr></w:style>`+
    `</w:styles>`;
}
function makeSettingsXml(){
  return STD_DECL+
    `<w:settings xmlns:w="${W_NS}"><w:zoom w:percent="100"/><w:defaultTabStop w:val="708"/>`+
    `<w:characterSpacingControl w:val="doNotCompress"/><w:compat>`+
    `<w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/>`+
    `</w:compat><w:rsids><w:rsidRoot w:val="00000000"/><w:rsid w:val="00000000"/></w:rsids>`+
    `<w:themeFontLang w:val="en-US"/></w:settings>`;
}
function makeFontTableXml(){
  return STD_DECL+`<w:fonts xmlns:w="${W_NS}">`+
    FONT_NAMES.map(n=>`<w:font w:name="${n}"><w:charset w:val="CC"/><w:family w:val="swiss"/><w:pitch w:val="variable"/></w:font>`).join('')+
    `</w:fonts>`;
}

function ensureRelFor(ownerPart,type,target){
  const dir=ownerPart.replace(/[^/]*$/,'');
  const base=ownerPart.replace(/^.*\//,'');
  const relsName=dir+'_rels/'+base+'.rels';
  let f=findPart(relsName);
  if(!f){
    const doc=parseXml(STD_DECL+`<Relationships xmlns="${NS.rel}"></Relationships>`);
    f={name:relsName,data:enc.encode(serialize(doc))};
    state.files.push(f);
  }
  const doc=parseXml(dec.decode(f.data));
  const ns=doc.documentElement.namespaceURI||NS.rel;
  let list=[...doc.getElementsByTagNameNS(ns,'Relationship')];
  if(!list.length) list=[...doc.getElementsByTagName('Relationship')];
  if(list.some(r=>(r.getAttribute('Type')||'')===type)) return;
  let max=0;
  for(const r of list){ const m=/rId(\d+)/.exec(r.getAttribute('Id')||''); if(m) max=Math.max(max,+m[1]); }
  const root=doc.documentElement;
  const el=doc.createElementNS(ns,(root.prefix?root.prefix+':':'')+'Relationship');
  el.setAttribute('Id','rId'+(max+1));
  el.setAttribute('Type',type);
  el.setAttribute('Target',target);
  root.appendChild(el);
  writePart(relsName,doc);
}

// The checker asks for styles, settings, fonts and theme. Word always writes
// them; a package without several of them was assembled by a library, so the
// three that can be reproduced faithfully are added (a lone theme gap is not
// a signal, and a hand-written theme is worse than none).
function ensureStandardParts(stats){
  const add=(name,ct,rel,make)=>{
    if(findPart(name)) return;
    state.files.push({name,data:enc.encode(make())});
    ensureContentType('/'+name,ct);
    ensureRelFor('word/document.xml',rel,name.replace(/^word\//,''));
    stats.added.push(name);
  };
  add('word/styles.xml',CT.styles,RT.styles,makeStylesXml);
  add('word/settings.xml',CT.settings,RT.settings,makeSettingsXml);
  add('word/fontTable.xml',CT.fontTable,RT.fontTable,makeFontTableXml);
}

// --- container hygiene ------------------------------------------------
function removeDirectoryEntries(){
  state.files=state.files.filter(f=>!f.name.endsWith('/'));
}
function pruneContentTypes(stats){
  const f=findPart('[Content_Types].xml');
  if(!f) return;
  const names=new Set(state.files.map(x=>x.name.toLowerCase()));
  const doc=parseXml(dec.decode(f.data));
  if(!doc||!doc.documentElement) return;
  let changed=false;
  for(const o of ctOverrides(doc)){
    const p=o.getAttribute('PartName')||'';
    if(!p) continue;
    if(!names.has(p.replace(/^\//,'').toLowerCase())){ o.remove(); changed=true; stats.ctRemoved++; }
  }
  if(changed) writePart('[Content_Types].xml',doc);
}
function pruneDanglingRels(stats){
  const names=new Set(state.files.map(f=>f.name.toLowerCase()));
  for(const f of [...state.files]){
    const m=/^(?:(.*)\/)?_rels\/(.*)\.rels$/i.exec(f.name);
    if(!m) continue;
    const base=m[1]?m[1]+'/':'', owner=m[2];
    if(owner!==''&&!names.has((base+owner).toLowerCase())){
      state.files=state.files.filter(x=>x!==f);
      stats.relsRemoved++;
      continue;
    }
    const doc=parseXml(dec.decode(f.data));
    if(!doc||!doc.documentElement||doc.getElementsByTagName('parsererror').length) continue;
    const ns=doc.documentElement.namespaceURI||NS.rel;
    let list=[...doc.getElementsByTagNameNS(ns,'Relationship')];
    if(!list.length) list=[...doc.getElementsByTagName('Relationship')];
    let changed=false;
    for(const r of list){
      if(/External/i.test(r.getAttribute('TargetMode')||'')) continue;
      let t=r.getAttribute('Target')||'';
      try{ t=decodeURIComponent(t); }catch(e){}
      let path;
      if(t.startsWith('/')) path=t.slice(1);
      else{
        const out=[];
        for(const s of (base+t).split('/')){ if(s==='..') out.pop(); else if(s!=='.'&&s!=='') out.push(s); }
        path=out.join('/');
      }
      if(!names.has(path.toLowerCase())){ r.remove(); changed=true; stats.relsRemoved++; }
    }
    if(changed) writePart(f.name,doc);
  }
}

// Outbound links keep the tracking parameter a chat assistant appends to the
// sources it cites ("?utm_source=chatgpt.com"), which the checker reads as
// "found through a chat tool".
function cleanRelTargets(stats){
  for(const f of state.files){
    if(!/\.rels$/i.test(f.name)) continue;
    const txt=dec.decode(f.data);
    if(!/utm_source|oaicite|contentReference/i.test(txt)) continue;
    const doc=parseXml(txt);
    if(!doc||doc.getElementsByTagName('parsererror').length) continue;
    let changed=false;
    for(const el of doc.getElementsByTagName('*')){
      if(typeof el.getAttribute!=='function'||!el.hasAttribute('Target')) continue;
      const t=el.getAttribute('Target');
      let v=t.replace(/[?&](?:amp;)?utm_source=(?:chatgpt\.com|openai)\b[^\s&"']*/gi,'');
      v=v.replace(/[?&]$/,'');
      if(v!==t){ el.setAttribute('Target',v); changed=true; stats.links++; }
    }
    if(changed) writePart(f.name,doc);
  }
}

// Word writes [Content_Types].xml first, the body parts next and docProps last;
// converters write docProps right after the body, which the checker measures.
const PART_RANK=n=>{
  if(n==='[Content_Types].xml') return 0;
  if(n==='_rels/.rels') return 1;
  if(n==='word/document.xml') return 2;
  if(n==='word/_rels/document.xml.rels') return 3;
  if(/^word\/theme\//.test(n)) return 4;
  if(n==='word/settings.xml') return 5;
  if(n==='word/styles.xml') return 6;
  if(n==='word/webSettings.xml') return 7;
  if(n==='word/fontTable.xml') return 8;
  if(/^word\/media\//.test(n)) return 9;
  if(/^word\//.test(n)) return 10;
  if(/^customXml\//.test(n)) return 11;
  if(n==='docProps/core.xml') return 12;
  if(n==='docProps/app.xml') return 13;
  if(/^docProps\//.test(n)) return 14;
  return 15;
};
const reorderParts=()=>{ state.files.sort((a,b)=>PART_RANK(a.name)-PART_RANK(b.name)); };

// Word's declaration is identical in every part; anything else means the part
// was written by another program (and therefore replaced after Word saved).
function normalizeDeclarations(stats){
  for(const f of state.files){
    if(!/\.(xml|rels)$/i.test(f.name)) continue;
    const txt=dec.decode(f.data);
    const m=/^\uFEFF?<\?xml[^>]*\?>\r?\n?/.exec(txt);
    let out;
    if(m) out=txt.slice(m[0].length);
    else out=txt;
    if(!m||m[0]!==STD_DECL){ stats.decls++; f.data=enc.encode(STD_DECL+out); }
  }
}

