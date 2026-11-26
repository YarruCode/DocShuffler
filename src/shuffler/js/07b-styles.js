"use strict";
// =====================================================================
// 7b. Style context — which styles are converter signatures, and what
//     the document's own body style is
// =====================================================================
function styleCtx(){
  const sp=findPart('word/styles.xml');
  const doc=sp?parsePart(sp):null;
  const defs=new Map();
  if(doc){
    for(const st of doc.getElementsByTagNameNS(W_NS,'style')){
      const id=st.getAttributeNS(W_NS,'styleId')||st.getAttribute('w:styleId')||'';
      if(!id) continue;
      const nmEl=st.getElementsByTagNameNS(W_NS,'name')[0];
      const nm=nmEl?(nmEl.getAttributeNS(W_NS,'val')||nmEl.getAttribute('w:val')||''):'';
      const type=st.getAttributeNS(W_NS,'type')||st.getAttribute('w:type')||'paragraph';
      defs.set(id,{id,name:nm,type,el:st});
    }
  }
  const pUse=new Map(), tUse=new Map();
  for(const f of bodyParts()){
    const t=dec.decode(f.data);
    for(const m of t.matchAll(/<w:pStyle\b[^>]*w:val="([^"]+)"/g)) pUse.set(m[1],(pUse.get(m[1])||0)+1);
    for(const m of t.matchAll(/<w:tblStyle\b[^>]*w:val="([^"]+)"/g)) tUse.set(m[1],(tUse.get(m[1])||0)+1);
  }
  const sc={doc,defs,safeP:null,safeT:null,pUse,tUse,changes:new Map()};
  const gen=id=>isGenStyleId(sc,id);
  // paragraphs written in a converter style move onto the document's own
  // default body style (Word's "Normal"), not onto whatever style ranks next
  for(const d of defs.values()){
    if(d.type==='paragraph'&&(d.el.getAttributeNS(W_NS,'default')||d.el.getAttribute('w:default'))==='1'&&!gen(d.id)){ sc.safeP=d.id; break; }
  }
  if(!sc.safeP) for(const [id] of [...pUse].sort((a,b)=>b[1]-a[1])) if(!gen(id)){ sc.safeP=id; break; }
  if(!sc.safeP) sc.safeP='Normal';
  for(const [id] of [...tUse].sort((a,b)=>b[1]-a[1])) if(!gen(id)){ sc.safeT=id; break; }
  if(!sc.safeT&&defs.has('TableGrid')) sc.safeT='TableGrid';

  // A definition whose id or name is converter-only gets a free variant name
  // ("Body Text 2", "Compact2"): same formatting, nothing left to match.
  const takenIds=new Set([...defs.keys()].map(s=>s.toLowerCase()));
  const takenNames=new Set([...defs.values()].map(d=>normStyle(d.name)));
  for(const d of defs.values()){
    if(!gen(d.id)) continue;
    const base=(d.id||'').replace(/\s+\d+$/,'');
    let k=2, nid=null;
    while(k<30){
      const cand=base+k;
      if(!isGenId(cand)&&!takenIds.has(cand.toLowerCase())){ nid=cand; break; }
      k++;
    }
    if(!nid) continue;
    takenIds.add(nid.toLowerCase());
    let nname=null;
    if(d.name&&gen(d.name)&&/^[A-Za-z]/.test(d.name)){
      const nbase=d.name.replace(/\s+\d+$/,'');
      k=2;
      while(k<30){
        const cand=nbase+' '+k;
        if(!isGenId(cand)&&!takenNames.has(normStyle(cand))){ nname=cand; break; }
        k++;
      }
      if(nname) takenNames.add(normStyle(nname));
    }
    sc.changes.set(d.id,{id:nid,name:nname||d.name});
  }
  return sc;
}
// The style id can be opaque ("a6") while its name ("Body Text") is the tell,
// so both are checked, and for tables the definition's name as well.
function isGenStyleId(sc,id){
  if(!id) return false;
  if(isGenId(id)) return true;
  const d=sc&&sc.defs?sc.defs.get(id):null;
  if(!d) return false;
  if(isGenId(d.name)) return true;
  if(d.type==='table'&&normStyle(d.name)==='table') return true;
  return false;
}

// References to a renamed style follow it; a style that is converter-only but
// not defined in styles.xml at all has nowhere to go, so it falls back.
function retargetStyles(doc,q,sc,stats){
  for(const el of [...doc.getElementsByTagNameNS(W_NS,'pStyle')]){
    const v=el.getAttributeNS(W_NS,'val');
    if(!v) continue;
    if(sc.changes.has(v)){ el.setAttributeNS(W_NS,q+'val',sc.changes.get(v).id); stats.styleParas++; continue; }
    if(!isGenStyleId(sc,v)) continue;
    if(sc.safeP&&!isGenStyleId(sc,sc.safeP)) el.setAttributeNS(W_NS,q+'val',sc.safeP); else el.remove();
    stats.styleParas++;
  }
  for(const el of [...doc.getElementsByTagNameNS(W_NS,'rStyle')]){
    const v=el.getAttributeNS(W_NS,'val');
    if(!v) continue;
    if(sc.changes.has(v)){ el.setAttributeNS(W_NS,q+'val',sc.changes.get(v).id); stats.styleRuns++; continue; }
    if(/Tok$/.test(v)||isGenStyleId(sc,v)){ el.remove(); stats.styleRuns++; }
  }
  for(const el of [...doc.getElementsByTagNameNS(W_NS,'tblStyle')]){
    const v=el.getAttributeNS(W_NS,'val');
    if(!v) continue;
    if(sc.changes.has(v)){ el.setAttributeNS(W_NS,q+'val',sc.changes.get(v).id); stats.styleTables++; continue; }
    if(!isGenStyleId(sc,v)) continue;
    if(sc.safeT&&!isGenStyleId(sc,sc.safeT)) el.setAttributeNS(W_NS,q+'val',sc.safeT);
    else{
      const tbl=el.parentNode&&el.parentNode.parentNode;
      el.remove();
      if(tbl&&tbl.localName==='tbl') materializeTable(doc,q,tbl);
    }
    stats.styleTables++;
  }
  for(const el of doc.getElementsByTagNameNS(W_NS,'tblLook')){
    const v=(el.getAttributeNS(W_NS,'val')||'').toUpperCase();
    if(v&&v!=='04A0'){
      el.setAttributeNS(W_NS,q+'val','04A0');
      el.setAttributeNS(W_NS,q+'firstRow','1');
      el.setAttributeNS(W_NS,q+'lastRow','0');
      el.setAttributeNS(W_NS,q+'firstColumn','1');
      el.setAttributeNS(W_NS,q+'lastColumn','0');
      el.setAttributeNS(W_NS,q+'noHBand','0');
      el.setAttributeNS(W_NS,q+'noVBand','1');
      stats.tblLooks++;
    }
  }
  for(const el of doc.getElementsByTagName('*')){
    const p=el.parentNode;
    if(!p||p.namespaceURI!==W_NS||!/(Borders|pBdr)$/.test(p.localName)) continue;
    const c=el.getAttributeNS(W_NS,'color');
    if(c&&c.toUpperCase()==='000000'){ el.setAttributeNS(W_NS,q+'color','auto'); stats.borders++; }
  }
}

const TBLPR_ORDER=['tblStyle','tblpPr','tblOverlap','bidiVisual','tblStyleRowBandSize','tblStyleColBandSize',
  'tblW','jc','tblCellSpacing','tblInd','tblBorders','shd','tblLayout','tblCellMar','tblLook','tblCaption','tblDescription'];
function insertOrdered(parent,el){
  const idx=TBLPR_ORDER.indexOf(el.localName);
  if(idx>=0) for(const c of parent.children){
    const j=TBLPR_ORDER.indexOf(c.localName);
    if(j>idx){ parent.insertBefore(el,c); return; }
  }
  parent.appendChild(el);
}
function materializeTable(doc,q,tbl){
  const tblPr=[...tbl.children].find(c=>c.localName==='tblPr');
  if(!tblPr) return false;
  for(const el of [...tbl.getElementsByTagNameNS(W_NS,'tcBorders')]) el.remove();
  let b=[...tblPr.children].find(c=>c.localName==='tblBorders');
  if(b) b.remove();
  b=doc.createElementNS(W_NS,q+'tblBorders');
  for(const side of ['top','left','bottom','right','insideH','insideV']){
    const e=doc.createElementNS(W_NS,q+side);
    e.setAttributeNS(W_NS,q+'val','single');
    e.setAttributeNS(W_NS,q+'sz','4');
    e.setAttributeNS(W_NS,q+'space','0');
    e.setAttributeNS(W_NS,q+'color','auto');
    b.appendChild(e);
  }
  insertOrdered(tblPr,b);
  return true;
}

// Converter styles keep their formatting and their paragraph usage; only the
// name and the id are moved out of the names a converter is known to emit, so
// nothing changes on the page.
function cleanStylesPart(sc,stats){
  const doc=sc.doc;
  if(!doc||!sc.changes.size) return;
  const q=qOf(doc);
  for(const [id,ch] of sc.changes){
    const d=sc.defs.get(id);
    if(!d) continue;
    if(ch.id!==id){
      d.el.setAttributeNS(W_NS,q+'styleId',ch.id);
      // links inside styles.xml follow the id
      for(const st of doc.getElementsByTagNameNS(W_NS,'style')){
        for(const tag of ['basedOn','next','link']){
          for(const e of st.getElementsByTagNameNS(W_NS,tag)){
            if((e.getAttributeNS(W_NS,'val')||'')===id) e.setAttributeNS(W_NS,q+'val',ch.id);
          }
        }
      }
      stats.styleIds++;
    }
    if(ch.name!==d.name){
      const nmEl=d.el.getElementsByTagNameNS(W_NS,'name')[0];
      if(nmEl) nmEl.setAttributeNS(W_NS,q+'val',ch.name);
      stats.stylesRenamed++;
    }
  }
  const f=findPart('word/styles.xml');
  if(f){ f.data=enc.encode(serialize(doc)); stats.parts++; }
}

