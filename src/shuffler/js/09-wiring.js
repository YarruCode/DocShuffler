"use strict";
// =====================================================================
// 9. Wiring
// =====================================================================
document.addEventListener('input',e=>{
  if(!ROOT||!ROOT.contains(e.target)) return;
  const el=e.target;
  if(el.matches('input[data-orig]')) el.classList.toggle('changed',el.value!==el.dataset.orig);
});

$$('[data-now]').forEach(b=>{
  b.onclick=()=>{
    const el=$('#sh-'+b.dataset.now);
    el.value=toLocalInput(new Date());
    el.dispatchEvent(new Event('input',{bubbles:true}));
  };
});

$('#sh-saveBtn').onclick=saveFile;
$('#sh-scrubBtn').onclick=scrub;
$('#sh-dt_modified').addEventListener('input',e=>{
  const a=$('#sh-histAnchor');
  if(!a.dataset.dirty) a.value=e.target.value;
});
$('#sh-histAnchor').addEventListener('input',e=>{ e.target.dataset.dirty='1'; });
$('#sh-resetBtn').onclick=()=>{ if(state.origBuf) loadFile(new File([state.origBuf],state.fileName)); };

document.addEventListener('keydown',e=>{
  if(!ROOT) return;
  if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==='s'){
    if(!$('#sh-bar').classList.contains('hidden')){ e.preventDefault(); saveFile(); }
  }
});

const drop=$('#sh-drop'), picker=$('#sh-picker');
const DOCX_RE=/\.(docx|docm|dotx|dotm)$/i;
drop.onclick=()=>picker.click();
drop.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); picker.click(); } });
picker.onchange=()=>{
  const files=[...picker.files].filter(f=>DOCX_RE.test(f.name));
  picker.value='';
  if(!files.length) return;
  if(files.length===1) openDropped(files[0]);
  else openSet(files);
};
['dragover','dragenter'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('over');}));
['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('over');}));

// checkbox defaults are captured once, at load: a toggle is hand work too
const OPT_DEFAULTS=new Map([...$$('input[id^="sh-opt"]')].map(el=>[el,el.checked]));

// replacing a document that has hand edits needs a yes first
function isDirty(){
  if($('input.changed, #sh-dt_created.changed, #sh-dt_modified.changed, #sh-dt_printed.changed')) return true;
  for(const tr of $$('#sh-customRows tr:not(.emptyrow)')){
    const n=tr.querySelector('.cpn'), v=tr.querySelector('.cpv');
    if((n&&n.value.trim())||(v&&v.value)) return true;
  }
  for(const [el,def] of OPT_DEFAULTS) if(el.checked!==def) return true;
  return false;
}
function canReplace(){
  return !state.fileName||!isDirty()||confirm(I18N.t('sh.drop.replace'));
}
async function openDropped(file){
  if(!file||state.busy) return;
  if(!canReplace()) return;
  await loadFile(file);
  if(state.fileName===file.name) resetQueue();
}
function handleFiles(fileList){
  const files=[...(fileList||[])];
  const docx=files.filter(f=>DOCX_RE.test(f.name));
  if(!docx.length){ toast(I18N.t('sh.toast.dropWrong'),true); return; }
  if(docx.length===1) openDropped(docx[0]);
  else openSet(docx);
}

// --- set mode ---------------------------------------------------------
// Several files: the first one is the template and opens in the normal
// editor; the rest wait in `queue` until "Process the set" copies that
// profile onto each of them with small, plausible variations.
let queue=[];
function renderQueue(){
  const el=$('#sh-queue');
  if(!el) return;
  if(!queue.length){ el.classList.add('hidden'); return; }
  const n=queue.length+1;
  $('#sh-queueText').textContent=I18N.t('sh.queue.text',{n});
  $('#sh-queueRun').textContent=I18N.t('sh.queue.run',{n});
  $('#sh-queueDrop').textContent=I18N.t('sh.queue.drop');
  el.classList.remove('hidden');
}
function resetQueue(){ queue=[]; renderQueue(); }
async function openSet(files){
  if(state.busy||!files.length) return;
  if(!canReplace()) return;
  queue=files.slice(1);
  const ok=await loadFile(files[0]);
  if(!ok) queue=[];
  renderQueue();
}
$('#sh-queueRun').onclick=runSet;
$('#sh-queueDrop').onclick=resetQueue;

const SHARED_FIELDS=['creator','lastModBy','category','contentStatus','language',
  'identifier','application','appVersion','company','manager'];
const OWN_FIELDS=['title','subject','keywords','description'];
function captureProfile(){
  const p={revision:$('#sh-f_revision').value,created:$('#sh-dt_created').value,
    modified:$('#sh-dt_modified').value};
  for(const id of SHARED_FIELDS) p[id]=$('#sh-f_'+id).value;
  for(const id of OWN_FIELDS) p[id]=$('#sh-f_'+id).value;
  return p;
}
function applyProfile(p,offsetMs,revision){
  for(const id of SHARED_FIELDS) $('#sh-f_'+id).value=p[id];
  for(const id of OWN_FIELDS) if(!$('#sh-f_'+id).value.trim()) $('#sh-f_'+id).value=p[id];
  const baseCreated=localToDate(p.created)||localToDate(p.modified)||new Date();
  const baseModified=localToDate(p.modified)||baseCreated;
  let created=new Date(baseCreated.getTime()+offsetMs);
  let modified=new Date(baseModified.getTime()+offsetMs);
  const now=Date.now();
  if(modified.getTime()>now) modified=new Date(now-rndInt(0,59)*60e3);
  if(created.getTime()>=modified.getTime()) created=new Date(modified.getTime()-(1+rndInt(0,23))*3600e3);
  $('#sh-dt_created').value=toLocalInput(created);
  $('#sh-dt_modified').value=toLocalInput(modified);
  $('#sh-histAnchor').value=toLocalInput(modified);
  delete $('#sh-histAnchor').dataset.dirty;
  $('#sh-f_revision').value=String(revision);
}

let batchRows=[], batchBlob=null, batchTotal=0, batchDone=0;

function showBatchProgress(){
  $('#sh-batchProgress').textContent=I18N.t('sh.batch.progress',{done:batchDone,total:batchTotal});
}
function batchCounts(findings){
  const c={bad:0,warn:0,info:0};
  for(const f of findings||[]) if(f.severity in c) c[f.severity]++;
  return c;
}
function countChip(cls,n){
  return `<span class="chip${cls&&n?' '+cls:''}">${n}</span>`;
}
function batchFindingHtml(f){
  return `<div class="sh-finding"><div class="sh-fhead"><span class="sh-dot ${esc(f.severity)}"></span>${esc(f.label)}</div>`+
    (f.explanation?`<div class="sh-fexpl">${esc(f.explanation)}</div>`:'')+
    (f.evidence?`<div class="sh-fevid">${esc(f.evidence)}</div>`:'')+`</div>`;
}
function renderBatchRows(){
  if($('#sh-batch').classList.contains('hidden')) return;
  $('#sh-batchRows').innerHTML=batchRows.map(r=>{
    const res=r.ok
      ?`<span class="ok">${esc(I18N.t('sh.batch.ok'))}</span>`
      :`<span class="bad">${esc(r.error||'')}</span>`;
    const parts=r.ok?r.parts:'—';
    const size=r.ok?esc(I18N.t('sh.batch.kb',{size:I18N.num(r.size/1024,1)})):'—';
    const cells=c=>c
      ?`<td>${countChip('bad',c.bad)}</td><td>${countChip('warn',c.warn)}</td><td>${countChip('',c.info)}</td>`
      :'<td></td><td></td><td></td>';
    const before=r.ok?cells(r.before):cells(null);
    const after=r.ok?cells(r.after):cells(null);
    const details=r.ok
      ?`<td><details class="sh-det"><summary>${esc(I18N.t('sh.batch.details'))}</summary>`+
        `<div class="sh-findings">${r.findings&&r.findings.length
          ?r.findings.map(batchFindingHtml).join('')
          :`<div class="note">${esc(I18N.t('sh.batch.noFindings'))}</div>`}</div></details></td>`
      :'<td></td>';
    return `<tr><td>${esc(r.name)}</td><td>${res}</td><td class="num">${parts}</td>`+
      `<td class="num">${size}</td>${before}${after}${details}</tr>`;
  }).join('');
}
// Findings carry translated text; a language switch re-runs the checks for
// every row that still holds its packed bytes.
async function rerenderBatchFindings(){
  if($('#sh-batch').classList.contains('hidden')) return;
  for(const r of batchRows){
    if(!r.ok||!r.bytes) continue;
    r.findings=await analyzeData(r.bytes,r.entry);
    r.after=batchCounts(r.findings);
  }
  renderBatchRows();
}
function batchReportText(){
  const T=(k,v)=>I18N.t(k,v);
  const out=[];
  for(const r of batchRows){
    out.push(T('sh.batch.reportEntry',{name:r.name}));
    if(!r.ok){
      out.push(T('sh.batch.result')+': '+(r.error||''));
      out.push('');
      continue;
    }
    out.push(T('sh.batch.result')+': '+T('sh.batch.ok'));
    out.push(T('sh.batch.size')+': '+T('sh.batch.kb',{size:I18N.num(r.size/1024,1)}));
    const fmtCounts=c=>T('sh.batch.col.bad')+': '+c.bad+', '+T('sh.batch.col.warn')+': '+c.warn+
      ', '+T('sh.batch.col.info')+': '+c.info;
    out.push(T('sh.batch.col.before')+': '+fmtCounts(r.before||{bad:0,warn:0,info:0}));
    out.push(T('sh.batch.col.after')+': '+fmtCounts(r.after||{bad:0,warn:0,info:0}));
    for(const f of r.findings||[]){
      out.push(`[${T('dt.sev.'+f.severity)}] ${f.label}`);
      if(f.evidence) out.push('  '+f.evidence);
    }
    if(!(r.findings&&r.findings.length)) out.push(T('sh.batch.noFindings'));
    out.push('');
  }
  return out.join('\n');
}
function downloadBatch(){
  if(!batchBlob) return;
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([batchBlob],{type:'application/zip'}));
  a.download=I18N.t('sh.batch.zipName');
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),6000);
}
async function analyzeData(data,name){
  try{
    if(window.DetectorTool&&window.DetectorTool.analyze) return await window.DetectorTool.analyze(data,name);
  }catch(e){ /* a broken check must not lose the packed file */ }
  return [];
}
function newRow(name){
  return {name,ok:false,error:'',parts:0,size:0,data:null,findings:null,
    before:{bad:0,warn:0,info:0},after:{bad:0,warn:0,info:0},entry:''};
}
async function runSet(){
  if(state.busy||!queue.length||!state.files.length) return;
  const rest=queue.slice();
  const profile=captureProfile();
  const firstName=state.fileName;
  resetQueue();
  batchRows=[]; batchBlob=null; batchTotal=rest.length+1; batchDone=0;
  $('#sh-drop').classList.add('hidden');
  $('#sh-fileBar').classList.add('hidden');
  hideAnalysis();
  $('#sh-editor').classList.add('hidden');
  $('#sh-batch').classList.remove('hidden');
  $('#sh-batchActions').classList.add('hidden');
  renderBatchRows();
  showBatchProgress();
  setBusy(true,'sh.busy.batch');
  $('#sh-busyText').textContent=I18N.t('sh.busy.batch',{done:0,total:batchTotal});
  try{
    const entries=[];
    let okCount=0;
    const finish=async row=>{
      if(row.data){
        row.entry=row.name.replace(DOCX_RE,'')+'-meta.docx';
        row.ok=true;
        row.parts=lastReport?lastReport.s.parts:0;
        row.size=row.data.length;
        okCount++;
        row.findings=await analyzeData(row.data,row.entry);
        row.after=batchCounts(row.findings);
        row.bytes=row.data;
        entries.push({name:row.entry,data:row.data});
      }else{
        row.error=row.error||state.lastError||I18N.t('sh.batch.nothing');
        row.findings=[];
      }
      row.data=null;
      batchRows.push(row);
      batchDone++;
      renderBatchRows();
      showBatchProgress();
      $('#sh-busyText').textContent=I18N.t('sh.busy.batch',{done:batchDone,total:batchTotal});
      await tick();
    };

    // File 1 is the configured document: its form values are used as they are.
    {
      state.lastError='';
      const row=newRow(firstName);
      row.before=batchCounts(state.before);
      try{
        if(await scrub({silent:true})){
          if(profile.revision.trim()) $('#sh-f_revision').value=profile.revision.trim();
          row.data=await packCurrent();
        }
      }catch(e){ row.error=e.message||String(e); }
      await finish(row);
    }

    const revBase=parseInt(profile.revision,10);
    let offsetMs=0, prevRev=Number.isFinite(revBase)?revBase:0;
    for(const file of rest){
      offsetMs+=(1+rndInt(0,1))*864e5+rndInt(0,90)*60e3;
      state.lastError='';
      const row=newRow(file.name);
      try{
        if(await loadFile(file,{silent:true})){
          row.before=batchCounts(state.before);
          let d=rndInt(-1,1); if(!d) d=1;
          let rev=Number.isFinite(revBase)?Math.max(1,revBase+d):Math.max(1,rndInt(3,5));
          if(Number.isFinite(revBase)&&rev===prevRev) rev=Math.max(1,revBase-d);
          prevRev=rev;
          applyProfile(profile,offsetMs,rev);
          if(await scrub({silent:true})){
            $('#sh-f_revision').value=String(rev);
            row.data=await packCurrent();
          }
        }
      }catch(e){ row.error=e.message||String(e); }
      await finish(row);
    }

    if(entries.length){
      entries.push({name:'report.txt',data:enc.encode(batchReportText())});
      batchBlob=await zip(entries);
      $('#sh-batchActions').classList.remove('hidden');
      downloadBatch();
      toast(I18N.t('sh.toast.batchDone',{done:okCount,total:batchTotal}));
    }else{
      toast(I18N.t('sh.toast.batchFailed'),true);
    }
  }catch(e){
    batchBlob=null;
    toast(e.message||String(e),true);
  }finally{
    setBusy(false);
  }
}
$('#sh-batchDownload').onclick=downloadBatch;
$('#sh-batchReset').onclick=()=>{
  if(state.busy) return;
  batchRows=[]; batchBlob=null; batchTotal=0; batchDone=0;
  $('#sh-batchRows').innerHTML='';
  $('#sh-batchActions').classList.add('hidden');
  $('#sh-batch').classList.add('hidden');
  $('#sh-drop').classList.remove('hidden');
  resetQueue();
};

I18N.onChange(async()=>{ I18N.apply(); if(state.files.length) renderFileInfo(); renderDiagnostics(); rerenderReport(); rerenderStatus(); rerenderBusy(); renderQueue(); renderBatchRows(); if(batchTotal) showBatchProgress(); await rerenderAnalysis(); await rerenderAfter(); await rerenderBatchFindings(); });

function mount(root){ ROOT=root; }
mount(document.querySelector('#sh-app'));
window.ShufflerTool={ mount, handleFiles };
