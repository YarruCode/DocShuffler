"use strict";
// =====================================================================
// 7g. The scrub itself
// =====================================================================
async function scrub(opts){
  const silent=!!(opts&&opts.silent);
  if(!state.files.length) return false;
  if(state.busy&&!silent) return false;
  state.lastError='';
  if(!silent) setBusy(true,'sh.busy.scrub');
  await tick();
  try{
    // what the user changed by hand is captured before the run rewrites the form
    const changes=metaChanges();
    const o=readOptions();
    // python-docx's default template carries this fixed date; a file that still
    // shows it was never saved by its author
    const TEMPLATE_DATE='2013-12-23T23:15:00Z';
    let anchor=(()=>{
      const d=localToDate($('#sh-histAnchor').value)||localToDate($('#sh-dt_modified').value)||new Date();
      d.setMilliseconds(0);
      return d;
    })();
    if(toW3C(anchor)===TEMPLATE_DATE){ anchor=new Date(); anchor.setMilliseconds(0); }
    const spanDays=clamp(+(+$('#sh-histSpan').value)||90,1,730);
    const stats={insertions:0,deletions:0,moves:0,comments:0,formatChanges:0,parts:0,removed:[],added:[],
      rsidParas:0,rsidPool:0,spaces:0,minus:0,markup:0,chat:0,invisible:0,pictures:0,bookmarks:0,alt:0,altChunks:0,
      styleParas:0,styleTables:0,styleRuns:0,stylesRenamed:0,styleIds:0,tblLooks:0,borders:0,preserve:0,toggles:0,
      sectPr:0,decls:0,ctRemoved:0,relsRemoved:0,coreFields:0,links:0,unparsed:[]};

    // --- container and part set --------------------------------------
    removeDirectoryEntries();
    const drop=state.files.map(f=>f.name).filter(n=>
      /^word\/(?:comments|people)[^/]*\.xml$/i.test(n)||/^word\/_rels\/(?:comments|people)[^/]*\.rels$/i.test(n));
    for(const n of drop) if(removePartAndRefs(n)) stats.removed.push(n);
    ensureStandardParts(stats);

    const sc=o.styles?styleCtx():{safeP:'Normal',safeT:null,defs:new Map(),changes:new Map()};
    const rc=o.rsids?rsidCtx(o):null;
    const ctx={picSeq:0};

    // --- body parts ---------------------------------------------------
    for(const f of bodyParts()) launderPart(f,o,stats,sc,rc,ctx);

    // --- styles and settings ------------------------------------------
    if(o.styles) cleanStylesPart(sc,stats);
    const sf=findPart('word/settings.xml');
    if(sf){
      const doc=parsePart(sf);
      if(doc){
        if(o.accept) for(const el of [...doc.getElementsByTagNameNS(W_NS,'trackRevisions')]) el.remove();
        if(rc) rebuildRsidTable(doc,rc.pool);
        sf.data=enc.encode(serialize(doc));
        stats.parts++;
      }
    }

    // --- statistics, dates, editing time ------------------------------
    const s=docStats();
    let total=0;
    if(state.appDoc){
      const t=parseInt(getVal(state.appDoc,NS.ep,'TotalTime'),10);
      if(Number.isFinite(t)&&t>0) total=t;
    }
    // editing time has to survive the checker on its own: at least two minutes
    // of work per 1,000 words, and never a zero on a real text
    total=Math.max(total,Math.ceil(s.words/1000*12),s.words>60?2:1);
    let created=localToDate($('#sh-dt_created').value);
    if(created&&toW3C(created)===TEMPLATE_DATE) created=null;
    if(!created){
      created=new Date(anchor.getTime()-Math.round(spanDays*(0.35+Math.random()*0.6))*864e5);
    }
    if(created>=anchor) created=new Date(anchor.getTime()-rndInt(1,4)*864e5);
    // editing time cannot exceed the wall clock between Created and Modified
    const needMs=total*1.6*60e3;
    if(anchor.getTime()-created.getTime()<needMs) created=new Date(anchor.getTime()-needMs);
    const room=Math.max(1,Math.floor((anchor.getTime()-created.getTime())/60e3));
    s.totalTime=Math.min(Math.max(total,1),room);

    // revision is the save counter Word increments; a small number keeps it
    // consistent with a body that carries no tracked changes any more
    const revision=rndInt(3,5);

    // --- properties ----------------------------------------------------
    if(o.normalize){
      const app=ensureAppDoc();
      ensureAppScaffold(app);
      if(o.stats){
        applyAppValues(app,s);
        $('#sh-f_pages').value=String(s.pages);
        $('#sh-f_words').value=String(s.words);
        $('#sh-f_chars').value=String(s.chars);
        $('#sh-f_charsSp').value=String(s.charsSp);
        $('#sh-f_lines').value=String(s.lines);
        $('#sh-f_paras').value=String(s.paras);
      }
      setVal(app,NS.ep,'Application',WORD_APP);
      setVal(app,NS.ep,'AppVersion',WORD_APPVER);
      setVal(app,NS.ep,'TotalTime',String(s.totalTime));
      writePart('docProps/app.xml',app);
      $('#sh-f_application').value=WORD_APP;
      $('#sh-f_appVersion').value=WORD_APPVER;
      $('#sh-f_totalTime').value=String(s.totalTime);
      writeCoreProps(o,stats,{created,anchor,revision});
      $('#sh-dt_created').value=toLocalInput(created);
      $('#sh-dt_modified').value=toLocalInput(anchor);
      $('#sh-histAnchor').value=toLocalInput(anchor);
      $('#sh-f_revision').value=String(revision);
    }
    writeCustomProps(o,stats);

    if(o.tidy){
      const fields=[['f_title','dc','title'],['f_subject','dc','subject'],['f_keywords','cp','keywords'],
        ['f_description','dc','description'],['f_category','cp','category'],['f_contentStatus','cp','contentStatus']];
      for(const [id] of fields){
        const el=$('#sh-'+id);
        const v=tidyText(el.value);
        if(v!==el.value) el.value=v;
      }
    }

    // --- package hygiene ----------------------------------------------
    cleanRelTargets(stats);
    pruneContentTypes(stats);
    pruneDanglingRels(stats);
    reorderParts();
    normalizeDeclarations(stats);
    // the archive the diagnostics panel describes is the one about to be written
    state.files.forEach(f=>{ f.rawDate=WORD_RAW_DATE; f.rawTime=WORD_RAW_TIME; });

    for(const id of ['dt_created','dt_modified','dt_printed']){
      const el=$('#sh-'+id);
      el.dataset.orig=el.value;
      el.classList.remove('changed');
    }

    if(rc){
      stats.rsidPool=rc.poolSize;
      stats.sessions=rc.slots;
    }
    const meta={created,anchor,revision,s,changes,file:state.fileName};
    if(silent){
      // the batch keeps the numbers for its table but leaves the page alone
      lastReport={s:stats,meta};
    }else{
      renderReport(stats,meta);
      renderDiagnostics();
      await runAfterCheck();
      setStatus('sh.status.scrubbed');
      toast(I18N.t('sh.toast.scrubbed'));
    }
    return true;
  }catch(e){
    state.lastError=e.message||String(e);
    if(!silent) toast(state.lastError,true);
    return false;
  }finally{
    if(!silent) setBusy(false);
  }
}
let lastReport=null;

// After the scrub the packed package is checked again, on screen: the same
// report for the cleaned bytes, plus the before → after signal total.
function sevCount(findings){
  const c={bad:0,warn:0,info:0};
  for(const f of findings||[]) if(f.severity in c) c[f.severity]++;
  return c;
}
function signalTotal(findings){ const c=sevCount(findings); return c.bad+c.warn+c.info; }
async function runAfterCheck(){
  if(!lastReport) return;
  lastReport.after=null; lastReport.afterBytes=null; lastReport.afterError='';
  try{
    const bytes=await packCurrent();
    if(!bytes) throw new Error(I18N.t('sh.batch.nothing'));
    lastReport.afterBytes=bytes;
    lastReport.after=await DetectorTool.analyze(bytes,state.fileName);
  }catch(e){
    lastReport.afterError=e.message||String(e);
  }
  drawAfter();
}
function drawAfter(){
  const box=$('#sh-after');
  if(!box||!lastReport) return;
  if(!lastReport.after&&!lastReport.afterError){ box.classList.add('hidden'); return; }
  const before=state.before||[];
  const after=lastReport.after||[];
  const delta=I18N.t('sh.after.delta',{before:signalTotal(before),after:signalTotal(after)});
  box.innerHTML=
    `<div class="rhead"><h3>${esc(I18N.t('sh.after.h'))}</h3></div>`+
    `<div class="delta">${esc(delta)}</div>`+
    (lastReport.afterError
      ?`<div class="note">${esc(lastReport.afterError)}</div>`
      :DetectorTool.findingsHtml(after));
  box.classList.remove('hidden');
}
// The after findings are stored as text, so re-run them after a language switch.
async function rerenderAfter(){
  if(!lastReport||!lastReport.afterBytes||!window.DetectorTool) return;
  if($('#sh-after').classList.contains('hidden')) return;
  try{ lastReport.after=await DetectorTool.analyze(lastReport.afterBytes,state.fileName); }
  catch(e){ lastReport.afterError=e.message||String(e); }
  drawAfter();
}
// a field counts as changed only when its value differs from the one read from
// the file; the three date inputs keep their loaded value in dataset.orig too
function metaChanges(){
  const list=[];
  const add=(el,key)=>{
    if(!el) return;
    const orig=el.dataset.orig||'';
    if(el.value!==orig) list.push({k:key,old:orig,new:el.value});
  };
  for(const [id,,,labelKey] of CORE_FIELDS) add($('#sh-f_'+id),labelKey);
  for(const [id,,,labelKey] of APP_FIELDS) add($('#sh-f_'+id),labelKey);
  add($('#sh-dt_created'),'sh.core.created');
  add($('#sh-dt_modified'),'sh.core.modified');
  add($('#sh-dt_printed'),'sh.core.printed');
  return list;
}
const fmtVal=v=>(v==null||v==='')?'—':String(v);
function counterRows(s,meta){
  return [
    ['sh.report.row.accepted',s.insertions+s.deletions+s.moves],
    ['sh.report.row.comments',s.comments],
    ['sh.report.row.formatChanges',s.formatChanges],
    ['sh.report.row.rsidParas',s.rsidParas],
    ['sh.report.row.sessionsText',s.sessions],
    ['sh.report.row.sessionsSettings',s.rsidPool],
    ['sh.report.row.pictures',s.pictures],
    ['sh.report.row.alt',s.alt],
    ['sh.report.row.bookmarks',s.bookmarks],
    ['sh.report.row.spaces',s.spaces],
    ['sh.report.row.minus',s.minus],
    ['sh.report.row.markup',s.markup],
    ['sh.report.row.chat',s.chat],
    ['sh.report.row.altChunks',s.altChunks],
    ['sh.report.row.invisible',s.invisible],
    ['sh.report.row.styleParas',s.styleParas],
    ['sh.report.row.styleTables',s.styleTables],
    ['sh.report.row.stylesRenamed',s.stylesRenamed],
    ['sh.report.row.styleIds',s.styleIds],
    ['sh.report.row.tblLooks',s.tblLooks],
    ['sh.report.row.borders',s.borders],
    ['sh.report.row.preserve',s.preserve],
    ['sh.report.row.toggles',s.toggles],
    ['sh.report.row.sectPr',s.sectPr],
    ['sh.report.row.partsAdded',s.added.length],
    ['sh.report.row.parts',s.parts],
    ['sh.report.row.decls',s.decls],
    ['sh.report.row.stale',s.ctRemoved+s.relsRemoved],
    ['sh.report.row.links',s.links],
    ['sh.report.row.coreFields',s.coreFields],
    ['sh.report.row.revision',meta.revision],
    ['sh.report.row.words',meta.s.words],
    ['sh.report.row.totalTime',meta.s.totalTime]
  ].filter(([,v])=>v);
}
function renderReport(s,meta){
  lastReport={s,meta};
  drawReport();
}
const CHANGES_CAP=12;
function drawReport(){
  if(!lastReport) return;
  const {s,meta}=lastReport;
  const T=(k,v)=>I18N.t(k,v);
  const changes=meta.changes||[];
  const box=$('#sh-report');
  box.innerHTML=
    `<div class="rhead"><h3>${esc(T('sh.report.h'))}</h3><button class="btn ghost sm" id="sh-copyReport" type="button">${esc(T('sh.report.copy'))}</button></div>`+
    `<ul>${counterRows(s,meta).map(([k,v])=>`<li><span>${esc(T(k))}</span><b>${v}</b></li>`).join('')}${
      s.removed.length?`<li><span>${esc(T('sh.report.dropped'))}</span><b>${s.removed.length}</b></li>`:''
    }<li><span>${esc(T('sh.report.created'))}</span><b>${esc(toLocalInput(meta.created).replace('T',' '))}</b></li>`+
    `<li><span>${esc(T('sh.report.modified'))}</span><b>${esc(toLocalInput(meta.anchor).replace('T',' '))}</b></li>`+
    `</ul>`+
    `<div class="chgblock"><h3>${esc(T('sh.report.changesH'))}</h3>`+
    (changes.length
      ?`<ul>${changes.slice(0,CHANGES_CAP).map(c=>`<li><span>${esc(T(c.k))}</span><b>${esc(fmtVal(c.old))} → ${esc(fmtVal(c.new))}</b></li>`).join('')}${
        changes.length>CHANGES_CAP?`<li><span>${esc(T('sh.report.changesMore',{n:changes.length-CHANGES_CAP}))}</span></li>`:''
      }</ul>`
      :`<div class="note">${esc(T('sh.report.noChanges'))}</div>`)+
    `</div>`+
    (s.removed.length?`<div class="note">${esc(I18N.t('sh.report.removed',{list:s.removed.join(', ')}))}</div>`:'')+
    (s.added.length?`<div class="note">${esc(I18N.t('sh.report.added',{list:s.added.join(', ')}))}</div>`:'')+
    (s.unparsed.length?`<div class="note">${esc(I18N.t('sh.report.unparsed',{list:s.unparsed.join(', ')}))}</div>`:'');
  const copy=box.querySelector('#sh-copyReport');
  if(copy) copy.onclick=copyReport;
  box.classList.remove('hidden');
}
function reportText(){
  const {s,meta}=lastReport;
  const T=(k,v)=>I18N.t(k,v);
  const lines=[T('sh.report.copyTitle',{name:meta.file||''})];
  for(const [k,v] of counterRows(s,meta)) lines.push(`${T(k)}: ${v}`);
  if(s.removed.length) lines.push(`${T('sh.report.dropped')}: ${s.removed.length}`);
  for(const c of meta.changes||[]) lines.push(`${T(c.k)}: ${fmtVal(c.old)} → ${fmtVal(c.new)}`);
  lines.push(`${T('sh.report.created')}: ${toLocalInput(meta.created).replace('T',' ')}`);
  lines.push(`${T('sh.report.modified')}: ${toLocalInput(meta.anchor).replace('T',' ')}`);
  return lines.join('\n');
}
function fallbackCopy(text){
  try{
    const ta=document.createElement('textarea');
    ta.value=text;
    ta.setAttribute('readonly','');
    ta.style.position='fixed'; ta.style.opacity='0';
    document.body.appendChild(ta);
    ta.select();
    const ok=document.execCommand('copy');
    ta.remove();
    return ok;
  }catch(e){ return false; }
}
async function copyReport(){
  if(!lastReport) return;
  let ok=false;
  try{
    if(navigator.clipboard&&navigator.clipboard.writeText){
      try{ await navigator.clipboard.writeText(reportText()); ok=true; }catch(e){ ok=false; }
    }
    if(!ok) ok=fallbackCopy(reportText());
  }catch(e){ ok=false; }
  toast(I18N.t(ok?'sh.toast.copied':'sh.toast.copyFailed'),!ok);
}
function rerenderReport(){
  if(lastReport&&!$('#sh-report').classList.contains('hidden')) drawReport();
}

