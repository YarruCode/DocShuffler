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
picker.onchange=()=>{ const f=picker.files[0]; if(f) loadFile(f); picker.value=''; };
['dragover','dragenter'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('over');}));
['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('over');}));
drop.addEventListener('drop',e=>{
  const f=[...e.dataTransfer.files].find(f=>/\.(docx|docm|dotx|dotm)$/i.test(f.name))||e.dataTransfer.files[0];
  if(f) loadFile(f); else toast('Drop a .docx file',true);
});
window.addEventListener('dragover',e=>e.preventDefault());
window.addEventListener('drop',e=>e.preventDefault());
