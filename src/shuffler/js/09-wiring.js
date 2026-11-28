"use strict";
// =====================================================================
// 9. Wiring
// =====================================================================
document.addEventListener('input',e=>{
  const el=e.target;
  if(el.matches('input[data-orig]')) el.classList.toggle('changed',el.value!==el.dataset.orig);
});

document.querySelectorAll('[data-now]').forEach(b=>{
  b.onclick=()=>{
    const el=$('#'+b.dataset.now);
    el.value=toLocalInput(new Date());
    el.dispatchEvent(new Event('input',{bubbles:true}));
  };
});

$('#saveBtn').onclick=saveFile;
$('#scrubBtn').onclick=scrub;
$('#dt_modified').addEventListener('input',e=>{
  const a=$('#histAnchor');
  if(!a.dataset.dirty) a.value=e.target.value;
});
$('#histAnchor').addEventListener('input',e=>{ e.target.dataset.dirty='1'; });
$('#resetBtn').onclick=()=>{ if(state.origBuf) loadFile(new File([state.origBuf],state.fileName)); };

document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==='s'){
    if(!$('#bar').classList.contains('hidden')){ e.preventDefault(); saveFile(); }
  }
});

const drop=$('#drop'), picker=$('#picker');
const DOCX_RE=/\.(docx|docm|dotx|dotm)$/i;
drop.onclick=()=>picker.click();
drop.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); picker.click(); } });
picker.onchange=()=>{
  const files=[...picker.files].filter(f=>DOCX_RE.test(f.name));
  picker.value='';
  if(!files.length) return;
  if(files.length===1) openDropped(files[0],1);
  else startBatch(files);
};
['dragover','dragenter'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('over');}));
['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('over');}));

// checkbox defaults are captured once, at load: a toggle is hand work too
const OPT_DEFAULTS=new Map([...document.querySelectorAll('input[id^="opt"]')].map(el=>[el,el.checked]));

// replacing a document that has hand edits needs a yes first
function isDirty(){
  if(document.querySelector('input.changed, #dt_created.changed, #dt_modified.changed, #dt_printed.changed')) return true;
  for(const tr of document.querySelectorAll('#customRows tr:not(.emptyrow)')){
    const n=tr.querySelector('.cpn'), v=tr.querySelector('.cpv');
    if((n&&n.value.trim())||(v&&v.value)) return true;
  }
  for(const [el,def] of OPT_DEFAULTS) if(el.checked!==def) return true;
  return false;
}
function canReplace(){
  return !state.fileName||!isDirty()||confirm(I18N.t('sh.drop.replace'));
}
async function openDropped(file,count){
  if(!file||state.busy) return;
  if(!canReplace()) return;
  await loadFile(file);
  if(count>1&&state.fileName===file.name) toast(I18N.t('sh.drop.multi',{n:count}));
}
window.addEventListener('dragover',e=>e.preventDefault());
// one loader for the whole page, so the zone and the window never load twice
window.addEventListener('drop',e=>{
  e.preventDefault();
  drop.classList.remove('over');
  const files=[...(e.dataTransfer?e.dataTransfer.files:[])];
  const docx=files.filter(f=>DOCX_RE.test(f.name));
  if(!docx.length){ toast(I18N.t('sh.toast.dropWrong'),true); return; }
  if(docx.length===1) openDropped(docx[0],files.length);
  else startBatch(docx);
});

// --- batch mode -------------------------------------------------------
// A set of files goes through the same load -> scrub -> zip pipeline one by
// one; nothing in the single-file UI is touched while it runs.
let batchRows=[], batchBlob=null, batchTotal=0, batchDone=0;

function showBatchProgress(){
  $('#batchProgress').textContent=I18N.t('sh.batch.progress',{done:batchDone,total:batchTotal});
}
function renderBatchRows(){
  if($('#batch').classList.contains('hidden')) return;
  $('#batchRows').innerHTML=batchRows.map(r=>{
    const res=r.ok
      ?`<span class="ok">${esc(I18N.t('sh.batch.ok'))}</span>`
      :`<span class="bad">${esc(r.error||'')}</span>`;
    const parts=r.ok?r.parts:'—';
    const size=r.ok?esc(I18N.t('sh.batch.kb',{size:I18N.num(r.size/1024,1)})):'—';
    return `<tr><td>${esc(r.name)}</td><td>${res}</td><td class="num">${parts}</td><td class="num">${size}</td></tr>`;
  }).join('');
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
async function startBatch(files){
  if(state.busy||!files.length) return;
  batchRows=[]; batchBlob=null; batchTotal=files.length; batchDone=0;
  $('#drop').classList.add('hidden');
  $('#editor').classList.add('hidden');
  $('#batch').classList.remove('hidden');
  $('#batchActions').classList.add('hidden');
  renderBatchRows();
  showBatchProgress();
  setBusy(true,'sh.busy.batch');
  $('#busyText').textContent=I18N.t('sh.busy.batch',{done:0,total:batchTotal});
  try{
    const entries=[];
    let okCount=0;
    for(const file of files){
      state.lastError='';
      const loaded=await loadFile(file,{silent:true});
      const row={name:file.name,ok:false,error:'',parts:0,size:0,data:null};
      if(loaded&&await scrub({silent:true})){
        row.data=await packCurrent();
        row.ok=true;
        row.parts=lastReport?lastReport.s.parts:0;
        row.size=row.data.length;
        okCount++;
        entries.push({name:file.name.replace(DOCX_RE,'')+'-meta.docx',data:row.data});
      }else{
        row.error=state.lastError||I18N.t('sh.batch.nothing');
      }
      row.data=null;
      batchRows.push(row);
      batchDone++;
      renderBatchRows();
      showBatchProgress();
      $('#busyText').textContent=I18N.t('sh.busy.batch',{done:batchDone,total:batchTotal});
      await tick();
    }
    if(entries.length){
      batchBlob=await zip(entries);
      $('#batchActions').classList.remove('hidden');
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
$('#batchDownload').onclick=downloadBatch;
$('#batchReset').onclick=()=>{
  if(state.busy) return;
  batchRows=[]; batchBlob=null; batchTotal=0; batchDone=0;
  $('#batchRows').innerHTML='';
  $('#batchActions').classList.add('hidden');
  $('#batch').classList.add('hidden');
  $('#drop').classList.remove('hidden');
};

I18N.onChange(()=>{ I18N.apply(); if(state.files.length) renderFileInfo(); renderDiagnostics(); rerenderReport(); rerenderStatus(); rerenderBusy(); renderBatchRows(); if(batchTotal) showBatchProgress(); });
