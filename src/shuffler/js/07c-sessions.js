"use strict";
// =====================================================================
// 7c. Session ids — Word stamps every paragraph and a few runs
// =====================================================================
function rsidTableValues(settingsDoc){
  const set=new Set();
  if(!settingsDoc) return set;
  for(const el of settingsDoc.getElementsByTagNameNS(W_NS,'rsid')){
    const v=el.getAttributeNS(W_NS,'val')||el.getAttribute('w:val');
    if(v) set.add(v.toUpperCase());
  }
  return set;
}
const HEX8=()=>{
  let v=0;
  while(v===0) v=Math.floor(Math.random()*0x01000000);
  return '00'+v.toString(16).toUpperCase().padStart(6,'0');
};
function makeRsidPool(n){
  const pool=[], used=new Set();
  while(pool.length<n){
    const v=HEX8();
    if(!used.has(v)){ used.add(v); pool.push(v); }
  }
  return pool;
}
function rsidCtx(o){
  const parts=bodyParts();
  const P=parts.reduce((n,f)=>n+(dec.decode(f.data).match(/<w:p[ >]/g)||[]).length,0);
  const sf=findPart('word/settings.xml');
  const existing=sf?rsidTableValues(parsePart(sf)).size:0;
  // sessions still visible in the text: a handful of paragraphs share one
  const slots=clamp(Math.round(P/16),3,36);
  // Word never removes a session from the table, so it is several times the
  // set of sessions that still own text (3-7x in genuine files)
  const poolSize=clamp(Math.max(existing||0,Math.round(slots*4.2)+4,24),slots+8,420);
  const pool=makeRsidPool(poolSize);
  return {
    P,slots,poolSize,pool,k:0,
    slot:k=>pool[slots<=1?poolSize-1:Math.round(clamp(k,0,slots-1)*(poolSize-1)/(slots-1))],
    // how often the document moves on to the next sitting: Word goes forward
    // like a person typing, so a burst that mostly drifts forward is normal
    advance:o&&o.recluster?0:clamp(1.35*slots/Math.max(1,P),0.01,0.45),
    jump:o&&o.recluster?0.35:0.03,
    runShare:0.10
  };
}
function assignRsids(doc,q,rc,stats){
  for(const el of doc.getElementsByTagName('*')){
    for(const a of [...el.attributes]){
      if(a.namespaceURI===W_NS&&a.localName.startsWith('rsid')) el.removeAttributeNode(a);
    }
  }
  const ps=[...doc.getElementsByTagNameNS(W_NS,'p')];
  for(const p of ps){
    if(Math.random()<rc.advance) rc.k=Math.min(rc.slots-1,rc.k+1);
    else if(Math.random()<rc.jump) rc.k=rndInt(0,rc.slots-1);
    const v=rc.slot(rc.k);
    p.setAttributeNS(W_NS,q+'rsidR',v);
    p.setAttributeNS(W_NS,q+'rsidRDefault',v);
    if(Math.random()<0.3) p.setAttributeNS(W_NS,q+'rsidP',rc.slot(Math.min(rc.slots-1,rc.k+rndInt(0,2))));
    for(const r of p.getElementsByTagNameNS(W_NS,'r')){
      if(paraOf(r)!==p) continue;         // runs of a nested paragraph belong to it
      if(Math.random()>=rc.runShare) continue;
      const rv=rc.slot(rndInt(0,rc.slots-1));
      // Word omits the mark when it equals the paragraph default, so a mark
      // that repeats it is exactly what a re-labelling tool leaves behind
      if(rv!==v) r.setAttributeNS(W_NS,q+'rsidR',rv);
    }
  }
  for(const tr of doc.getElementsByTagNameNS(W_NS,'tr')) tr.setAttributeNS(W_NS,q+'rsidR',rc.slot(rndInt(0,rc.slots-1)));
  for(const sp of doc.getElementsByTagNameNS(W_NS,'sectPr')) sp.setAttributeNS(W_NS,q+'rsidR',rc.slot(rc.slots-1));
  stats.rsidParas+=ps.length;
}
const SETTINGS_FOLLOWERS=new Set(['mathPr','uiCompat97To2003','attachedSchema','themeFontLang','clrSchemeMapping',
  'doNotIncludeSubdocsInStats','doNotEmbedSmartTags','decimalSymbol','listSeparator']);
function rebuildRsidTable(doc,pool){
  const root=doc.documentElement;
  for(const el of [...doc.getElementsByTagNameNS(W_NS,'rsids')]) el.remove();
  const p=qOf(doc);
  const wrap=doc.createElementNS(W_NS,p+'rsids');
  const rootEl=doc.createElementNS(W_NS,p+'rsidRoot');
  rootEl.setAttributeNS(W_NS,p+'val',pool[0]);
  wrap.appendChild(rootEl);
  for(const v of pool){
    const e=doc.createElementNS(W_NS,p+'rsid');
    e.setAttributeNS(W_NS,p+'val',v);
    wrap.appendChild(e);
  }
  let placed=false;
  for(const c of root.children){ if(SETTINGS_FOLLOWERS.has(c.localName)){ root.insertBefore(wrap,c); placed=true; break; } }
  if(!placed) root.appendChild(wrap);
}

