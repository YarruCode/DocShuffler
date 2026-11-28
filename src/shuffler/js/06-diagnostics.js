"use strict";
// =====================================================================
// 6. Diagnostics — the things that give a file away
// =====================================================================
function analyze(){
  const a={ins:0,del:0,moved:0,comments:0,commentParts:[],rsidAttrs:new Set(),rsidTable:new Set(),trackChanges:false,
    runs:0,unmarked:0,spaces:0,minus:0,alt:0};
  const SP=/[\u00a0\u2000-\u200a\u202f\u205f\u3000]/g;
  for(const f of state.files){
    if(!/^word\/.*\.xml$/i.test(f.name)) continue;
    const t=dec.decode(f.data);
    if(f.name==='word/settings.xml'){
      a.trackChanges=/<w:trackRevisions\b/.test(t);
      for(const m of t.matchAll(/<w:rsid\b[^>]*w:val="([0-9A-Fa-f]{8})"/g)) a.rsidTable.add(m[1].toUpperCase());
      continue;
    }
    a.ins+=(t.match(/<w:ins\b/g)||[]).length;
    a.del+=(t.match(/<w:del\b/g)||[]).length;
    a.moved+=(t.match(/<w:moveFrom\b|<w:moveTo\b/g)||[]).length;
    a.comments+=(t.match(/<w:commentRangeStart\b/g)||[]).length;
    for(const m of t.matchAll(/\bw:rsid[A-Za-z]*="([0-9A-Fa-f]{8})"/g)) a.rsidAttrs.add(m[1].toUpperCase());
    const tags=t.match(/<w:r\b[^>]*>/g)||[];
    a.runs+=tags.length;
    a.unmarked+=tags.filter(x=>!x.includes('w:rsidR=')).length;
    a.spaces+=(t.match(SP)||[]).length;
    a.minus+=(t.match(/\u2212/g)||[]).length;
    a.alt+=(t.match(/\bdescr="|\balt="/g)||[]).length;
  }
  a.commentParts=state.files.map(f=>f.name).filter(n=>/^word\/(comments|people).*\.xml$/i.test(n));
  return a;
}

function renderDiagnostics(){
  const box=$('#sh-diag');
  const chips=[];
  const push=(cls,html)=>chips.push(`<span class="chip ${cls}">${html}</span>`);
  const T=(k,v)=>I18N.t(k,v), TP=(k,n,v)=>I18N.tp(k,n,v);
  if(!state.files.length){ box.innerHTML=''; return; }
  const created=state.coreDoc?parseW3Cdt(getVal(state.coreDoc,NS.dcterms,'created')):null;
  const modified=state.coreDoc?parseW3Cdt(getVal(state.coreDoc,NS.dcterms,'modified')):null;
  const a=analyze();
  const now=new Date();

  if(!state.coreDoc) push('warn',T('sh.diag.noCore'));
  if(!state.appDoc) push('warn',T('sh.diag.noApp'));
  if(created&&modified){
    if(created>modified) push('bad',T('sh.diag.createdAfter'));
    else{
      const d=Math.max(1,Math.round((modified-created)/864e5));
      push('ok',TP('sh.diag.days',d,{n:d}));
    }
  }
  if(modified&&modified>now) push('warn',T('sh.diag.future'));
  if(a.ins||a.del||a.moved) push('warn',T('sh.diag.tracked',{ins:a.ins,del:a.del})+(a.moved?` · ${T('sh.diag.moves',{n:a.moved})}`:''));
  else push('ok',T('sh.diag.noTracked'));
  if(a.comments||a.commentParts.length) push('warn',TP('sh.diag.comments',a.comments,{n:a.comments})+(a.commentParts.length?` · ${T('sh.diag.commentParts')}`:''));
  if(a.trackChanges) push('warn',T('sh.diag.trackOn'));
  if(a.rsidAttrs.size||a.rsidTable.size){
    const missing=[...a.rsidAttrs].filter(v=>!a.rsidTable.has(v));
    const label=T('sh.diag.rsid',{text:a.rsidAttrs.size,settings:a.rsidTable.size});
    if(a.rsidTable.size&&!missing.length) push('ok',label);
    else if(!a.rsidTable.size) push('warn',`${label} — ${T('sh.diag.rsidNoTable')}`);
    else push('warn',`${label} — ${T('sh.diag.rsidNotListed',{n:missing.length})}`);
  }
  const zipDates=new Set(state.files.map(f=>f.rawDate!=null?`${f.rawDate}`:''));
  if(zipDates.size>1) push('warn',T('sh.diag.zipMixed'));
  else push('ok',T('sh.diag.zipUniform'));
  if(a.runs&&(a.runs-a.unmarked)/a.runs>=0.30)
    push('warn',T('sh.diag.runs',{pct:Math.round(100*(a.runs-a.unmarked)/a.runs)}));
  if(a.spaces) push('warn',T('sh.diag.spaces',{n:a.spaces}));
  if(a.minus) push('warn',T('sh.diag.minus',{n:a.minus}));
  if(a.alt) push('warn',T('sh.diag.alt',{n:a.alt}));
  const st=styleTraces();
  if(st.tables||st.looks) push('warn',T('sh.diag.genTables',{n:st.tables||st.looks}));
  if(st.paras) push('warn',T('sh.diag.genParas',{n:st.paras}));
  if(st.borders) push('warn',T('sh.diag.genBorders',{n:st.borders}));
  const revNow=state.coreDoc?parseInt(getVal(state.coreDoc,NS.cp,'revision'),10):0;
  if(revNow>0&&a.rsidAttrs.size&&a.rsidAttrs.size<Math.max(4,revNow*0.15))
    push('bad',TP('sh.diag.sessForRev',revNow,{sessions:a.rsidAttrs.size,rev:revNow}));
  box.innerHTML=chips.join('');
}

