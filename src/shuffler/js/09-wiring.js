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
drop.onclick=()=>picker.click();
drop.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); picker.click(); } });
picker.onchange=()=>{ const f=picker.files[0]; if(f) openDropped(f,1); picker.value=''; };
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
  const f=files.find(f=>/\.(docx|docm|dotx|dotm)$/i.test(f.name));
  if(!f){ toast(I18N.t('sh.toast.dropWrong'),true); return; }
  openDropped(f,files.length);
});

I18N.onChange(()=>{ I18N.apply(); if(state.files.length) renderFileInfo(); renderDiagnostics(); rerenderReport(); rerenderStatus(); rerenderBusy(); });
