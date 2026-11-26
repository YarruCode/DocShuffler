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
  const box=$('#diag');
  const chips=[];
  const push=(cls,html)=>chips.push(`<span class="chip ${cls}">${html}</span>`);
  const created=state.coreDoc?parseW3Cdt(getVal(state.coreDoc,NS.dcterms,'created')):null;
  const modified=state.coreDoc?parseW3Cdt(getVal(state.coreDoc,NS.dcterms,'modified')):null;
  const a=analyze();
  const now=new Date();

  if(!state.coreDoc) push('warn','No <b>core.xml</b>');
  if(!state.appDoc) push('warn','No <b>app.xml</b>');
  if(created&&modified){
    if(created>modified) push('bad','Created is <b>after</b> Modified');
    else{
      const d=Math.max(1,Math.round((modified-created)/864e5));
      push('ok',`<b>${d}</b> ${d===1?'day':'days'} of history`);
    }
  }
  if(modified&&modified>now) push('warn','Modified is in the <b>future</b>');
  if(a.ins||a.del||a.moved) push('warn',`<b>${a.ins}</b> ins · <b>${a.del}</b> del${a.moved?` · <b>${a.moved}</b> moves`:''}`);
  else push('ok','No tracked changes');
  if(a.comments||a.commentParts.length) push('warn',`<b>${a.comments}</b> comment mark${a.comments===1?'':'s'}${a.commentParts.length?' · parts':''}`);
  if(a.trackChanges) push('warn','Track Changes is <b>on</b>');
  if(a.rsidAttrs.size||a.rsidTable.size){
    const missing=[...a.rsidAttrs].filter(v=>!a.rsidTable.has(v));
    const label=`<b>${a.rsidAttrs.size}</b> rsid in text · <b>${a.rsidTable.size}</b> in settings`;
    if(a.rsidTable.size&&!missing.length) push('ok',label);
    else if(!a.rsidTable.size) push('warn',`${label} — table missing`);
    else push('warn',`${label} — <b>${missing.length}</b> not listed`);
  }
  const zipDates=new Set(state.files.map(f=>f.rawDate!=null?`${f.rawDate}`:''));
  if(zipDates.size>1) push('warn','ZIP timestamps are <b>mixed</b>');
  else push('ok','ZIP timestamps uniform');
  if(a.runs&&(a.runs-a.unmarked)/a.runs>=0.30)
    push('warn',`<b>${Math.round(100*(a.runs-a.unmarked)/a.runs)}%</b> of runs carry their own session id`);
  if(a.spaces) push('warn',`<b>${a.spaces}</b> LaTeX/typographic spaces`);
  if(a.minus) push('warn',`<b>${a.minus}</b> math minus signs`);
  if(a.alt) push('warn',`<b>${a.alt}</b> picture descriptions`);
  const st=styleTraces();
  if(st.tables||st.looks) push('warn',`<b>${st.tables||st.looks}</b> generator tables`);
  if(st.paras) push('warn',`<b>${st.paras}</b> paragraphs in generator styles`);
  if(st.borders) push('warn',`<b>${st.borders}</b> hard-coded border colours`);
  const revNow=state.coreDoc?parseInt(getVal(state.coreDoc,NS.cp,'revision'),10):0;
  if(revNow>0&&a.rsidAttrs.size&&a.rsidAttrs.size<Math.max(4,revNow*0.15))
    push('bad',`<b>${a.rsidAttrs.size}</b> sessions for <b>${revNow}</b> saves`);
  box.innerHTML=chips.join('');
}

