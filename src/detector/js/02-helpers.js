// =====================================================================
// 2. Namespaces / small helpers
// =====================================================================
const dec=new TextDecoder();
// Word's "Strict" save format uses other namespaces for the same parts; buildPackage switches these per file
const W_TRANSITIONAL='http://schemas.openxmlformats.org/wordprocessingml/2006/main', W_STRICT='http://purl.oclc.org/ooxml/wordprocessingml/main';
const EP_TRANSITIONAL='http://schemas.openxmlformats.org/officeDocument/2006/extended-properties', EP_STRICT='http://purl.oclc.org/ooxml/officeDocument/extendedProperties';
let W_NS=W_TRANSITIONAL;
const MATH_NS='http://schemas.openxmlformats.org/officeDocument/2006/math';
const NS={
  cp:'http://schemas.openxmlformats.org/package/2006/metadata/core-properties',
  dc:'http://purl.org/dc/elements/1.1/',
  dcterms:'http://purl.org/dc/terms/',
  ep:'http://schemas.openxmlformats.org/officeDocument/2006/extended-properties'
};
function parseXml(txt){ return new DOMParser().parseFromString(txt,'application/xml'); }
function parseChecked(txt){
  const d=parseXml(txt);
  if(!d.documentElement||d.getElementsByTagName('parsererror').length) return null;
  return d;
}
function getEl(doc,ns,tag){ return doc?doc.getElementsByTagNameNS(ns,tag)[0]||null:null; }
function getVal(doc,ns,tag){ const e=getEl(doc,ns,tag); return e?e.textContent:''; }
function parseW3Cdt(s){
  if(!s) return null;
  s=String(s).trim(); if(!s) return null;
  let iso=s;
  if(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d+)?$/.test(s)) iso=s+'Z';
  const d=new Date(iso);
  return isNaN(d)?null:d;
}
function paraOf(el){ for(let n=el.parentNode;n;n=n.parentNode) if(n.localName==='p'&&n.namespaceURI===W_NS) return n; return null; }
function hasAncestor(el,localName){ for(let n=el.parentNode;n;n=n.parentNode) if(n.localName===localName) return true; return false; }
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}

const GEN_STYLE_NAMES=new Set(['bodytext','firstparagraph','compact','table','sourcecode','imagecaption',
  'bibliography','definition','definitionterm','figure','author','abstract','abstracttitle',
  'blocktext','tablecaption','footnoteblocktext']);
const normStyle=s=>String(s||'').toLowerCase().replace(/[\s_\-]+/g,'');
const GEN_SPECIFIC=new Set(['compact','firstparagraph','sourcecode','imagecaption','definitionterm','tablecaption','footnoteblocktext','abstracttitle']);

