"use strict";
// =====================================================================
// 3. Package model
// =====================================================================
const findPart=name=>state.files.find(f=>f.name===name)||null;
function partText(name){ const f=findPart(name); return f?dec.decode(f.data):null; }
function writePart(name,doc){ const f=findPart(name); if(!f) return false; f.data=enc.encode(serialize(doc)); return true; }

function ctOverrides(doc){
  const ns=doc.documentElement.namespaceURI||NS.ct;
  let list=[...doc.getElementsByTagNameNS(ns,'Override')];
  if(!list.length) list=[...doc.getElementsByTagName('Override')];
  return list;
}
function ensureContentType(partName,contentType){
  const f=findPart('[Content_Types].xml');
  if(!f) return;
  const doc=parseXml(partText('[Content_Types].xml'));
  if(ctOverrides(doc).some(o=>o.getAttribute('PartName')===partName)) return;
  const root=doc.documentElement;
  const ns=root.namespaceURI||NS.ct;
  const el=doc.createElementNS(ns,(root.prefix?root.prefix+':':'')+'Override');
  el.setAttribute('PartName',partName);
  el.setAttribute('ContentType',contentType);
  root.appendChild(el);
  writePart('[Content_Types].xml',doc);
}
function relsOf(name){
  const f=findPart(name);
  if(!f) return null;
  const doc=parseXml(partText(name));
  const ns=doc.documentElement.namespaceURI||NS.rel;
  let list=[...doc.getElementsByTagNameNS(ns,'Relationship')];
  if(!list.length) list=[...doc.getElementsByTagName('Relationship')];
  return {doc,ns,list};
}
function ensureRelationship(type,target){
  const r=relsOf('_rels/.rels');
  if(!r) return;
  if(r.list.some(x=>x.getAttribute('Type')===type)) return;
  let max=0;
  r.list.forEach(x=>{const m=/rId(\d+)/.exec(x.getAttribute('Id')||'');if(m)max=Math.max(max,+m[1]);});
  const el=r.doc.createElementNS(r.ns,(r.doc.documentElement.prefix?r.doc.documentElement.prefix+':':'')+'Relationship');
  el.setAttribute('Id','rId'+(max+1));
  el.setAttribute('Type',type);
  el.setAttribute('Target',target);
  r.doc.documentElement.appendChild(el);
  writePart('_rels/.rels',r.doc);
}

