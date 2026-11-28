// =====================================================================
// 6. UI glue
// =====================================================================
const $=s=>document.querySelector(s);
let toastTimer=null;
function toast(msg,isErr){
  const t=$('#toast'); t.textContent=msg; t.className=isErr?'show err':'show';
  t.setAttribute('role', isErr ? 'alert' : 'status');
  t.setAttribute('aria-live', isErr ? 'assertive' : 'polite');
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>{t.className='';},isErr?9000:2600);
}

function fileInfoHtml(pkg){
  return I18N.t('dt.file.file',{name:esc(pkg.fileName)})+
    I18N.t('dt.file.size',{size:I18N.num(pkg.fileSize/1024,1)})+
    I18N.t('dt.file.parts',{count:pkg.files.length});
}

// The inner markup of one finding, shared by the single-file report and the
// batch table so the two can never render a finding differently.
function findingHtml(f){
  return `<div class="head"><span class="dot ${f.severity}"></span>${esc(f.label)}${f.heuristic?'<span class="heur">'+esc(I18N.t('dt.heurBadge'))+'</span>':''}</div>`+
    `<div class="expl">${esc(f.explanation)}</div>`+
    (f.evidence?`<div class="evid">${esc(f.evidence)}</div>`:'');
}

function renderReport(pkg,findings){
  findings.sort((a,b)=>RANK[b.severity]-RANK[a.severity]);
  const counts={bad:0,warn:0,info:0,ok:0};
  findings.forEach(f=>counts[f.severity]++);
  $('#summary').innerHTML=
    (counts.bad? `<span class="pill bad">${I18N.tp('dt.summary.bad',counts.bad,{count:counts.bad})}</span>`:'')+
    (counts.warn? `<span class="pill warn">${I18N.tp('dt.summary.warn',counts.warn,{count:counts.warn})}</span>`:'')+
    (counts.info? `<span class="pill info">${I18N.t('dt.summary.info',{count:counts.info})}</span>`:'')+
    (!findings.length? `<span class="pill ok">${I18N.t('dt.summary.none')}</span>`:'');

  const groups=$('#groups'); groups.innerHTML='';
  if(!findings.length){
    groups.innerHTML='<div class="note">'+esc(I18N.t('dt.empty'))+'</div>';
    return;
  }
  for(const f of findings){
    const el=document.createElement('div');
    el.className='finding';
    el.innerHTML=findingHtml(f);
    groups.appendChild(el);
  }
}

function reportText(name,findings){
  const lines=[I18N.t('dt.report.head',{file:name}),''];
  for(const f of findings){
    lines.push(I18N.t('dt.report.severity',{
      severity:I18N.t('dt.sev.'+f.severity),
      heur:f.heuristic?I18N.t('dt.report.heurSuffix'):'',
      label:f.label
    }));
    lines.push(f.explanation);
    if(f.evidence) lines.push('  '+f.evidence);
    lines.push('');
  }
  lines.push(I18N.t('dt.report.footer'));
  return lines.join('\n');
}
function reportAsText(pkg,findings){ return reportText(pkg.fileName,findings); }

let lastPkg=null, lastFindings=null;
let batchItems=null, batchTotal=0, batchDone=0, batchSet='batch';

function renderFileInfo(){
  $('#fileInfo').innerHTML=lastPkg?fileInfoHtml(lastPkg):'';
}

function buildFindings(pkg){
  return ALL_CHECKS.flatMap(fn=>{
    try{ return fn(pkg); }catch(e){
      return [finding('check-error','warn',{fn:fn.name,err:String(e&&e.message||e)})];
    }
  });
}

let busy=false;
async function loadFile(file){
  if(busy) return;
  busy=true;
  try{
    const pkg=await buildPackage(file);
    const findings=buildFindings(pkg);
    lastPkg=pkg; lastFindings=findings;
    renderFileInfo();
    renderReport(pkg,findings);
    $('#result').classList.remove('hidden');
    $('#drop').classList.add('hidden');
    toast(I18N.t('dt.toast.analyzed'));
    $('#summary').focus();
  }catch(e){
    lastPkg=null; lastFindings=null;
    $('#fileInfo').innerHTML='';
    $('#result').classList.add('hidden');
    $('#drop').classList.remove('hidden');
    $('#picker').value='';
    toast(e.message||String(e),true);
    $('#drop').focus();
  }finally{
    busy=false;
  }
}

// Fallback for pages opened from file://, where navigator.clipboard may be
// missing or reject: copy through a hidden read-only textarea.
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

// ---- Batch mode: one set of .docx checked in a single pass ----
function isDocxName(name){ return /\.(docx|docm|dotx|dotm)$/i.test(name||''); }
function setBaseOf(name){ return (name||'').replace(/\.[^.]+$/,'')||'set'; }

function countOf(findings){
  const c={bad:0,warn:0,info:0,ok:0};
  findings.forEach(f=>c[f.severity]++);
  return c;
}

function setBatchProgress(done,total){
  const el=$('#batchProgress');
  if(el) el.textContent = total ? I18N.t('dt.batch.progress',{done,total}) : '';
}

function topOf(item){
  return item.findings&&item.findings.length ? item.findings[0].id : I18N.t('dt.batch.none');
}

function countCell(sev,n){
  return n ? `<span class="pill ${sev}">${n}</span>` : '<span class="count zero">0</span>';
}

function renderBatch(){
  const body=$('#batchRows');
  if(!body||!batchItems) return;
  let html='';
  for(const it of batchItems){
    const size=I18N.num((it.size||0)/1024,1);
    if(it.status==='error'){
      const msg=esc(it.errorKey?I18N.t(it.errorKey):(it.error||''));
      html+=`<tr class="error"><td class="b-name">${esc(it.name)}</td><td>${size}</td>`+
        `<td class="b-err" colspan="5">${msg}</td></tr>`;
      continue;
    }
    const c=it.counts;
    html+=`<tr class="b-row"><td class="b-name">${esc(it.name)}</td><td>${size}</td>`+
      `<td>${countCell('bad',c.bad)}</td><td>${countCell('warn',c.warn)}</td><td>${countCell('info',c.info)}</td>`+
      `<td class="b-top">${esc(topOf(it))}</td>`+
      `<td><details class="b-det"><summary>${esc(I18N.t('dt.batch.details'))}</summary></details></td></tr>`+
      `<tr class="b-findings hidden"><td colspan="7">${
        it.findings.length ? it.findings.map(f=>`<div class="finding">${findingHtml(f)}</div>`).join('')
          : `<div class="note">${esc(I18N.t('dt.empty'))}</div>`}</td></tr>`;
  }
  body.innerHTML=html;
}

async function runBatch(files){
  if(busy) return;
  busy=true;
  batchItems=files.map(f=>({name:f.name,size:f.size||0,status:'pending',
    findings:[],counts:{bad:0,warn:0,info:0,ok:0}}));
  batchTotal=files.length; batchDone=0;
  batchSet=setBaseOf(files[0].name)+'-set';
  $('#drop').classList.add('hidden');
  $('#result').classList.add('hidden');
  $('#batch').classList.remove('hidden');
  setBatchProgress(0,batchTotal);
  renderBatch();
  for(let i=0;i<files.length;i++){
    const item=batchItems[i];
    if(!isDocxName(item.name)){
      item.status='error'; item.errorKey='dt.err.noDocument';
    }else{
      try{
        const pkg=await buildPackage(files[i]);
        const findings=buildFindings(pkg);
        findings.sort((a,b)=>RANK[b.severity]-RANK[a.severity]);
        item.findings=findings;
        item.counts=countOf(findings);
        item.status='ok';
      }catch(e){
        item.status='error';
        item.error=String(e&&e.message||e);
      }
    }
    batchDone=i+1;
    setBatchProgress(batchDone,batchTotal);
    renderBatch();
  }
  busy=false;
  toast(I18N.t('dt.toast.batchDone',{n:batchTotal}));
  $('#batch').focus();
}

function batchAsText(){
  return batchItems.map(it=>{
    if(it.status==='error'){
      return I18N.t('dt.report.head',{file:it.name})+'\n\n'+
        (it.errorKey?I18N.t(it.errorKey):(it.error||''));
    }
    return reportText(it.name,it.findings);
  }).join('\n\n');
}

function csvCell(v){
  const s=String(v==null?'':v);
  return /[;"\r\n]/.test(s) ? '"'+s.replace(/"/g,'""')+'"' : s;
}

function batchCsv(){
  const lines=[I18N.t('dt.batch.summaryHead')];
  for(const it of batchItems){
    if(it.status==='ok'){
      lines.push([it.name,I18N.num(it.size/1024,1),it.counts.bad,it.counts.warn,it.counts.info,
        it.findings.length?it.findings[0].id:''].map(csvCell).join(';'));
    }else{
      lines.push([it.name,I18N.num(it.size/1024,1),'','','',
        it.errorKey?I18N.t(it.errorKey):(it.error||'')].map(csvCell).join(';'));
    }
  }
  return '\ufeff'+lines.join('\r\n')+'\r\n';
}

function downloadBlob(text,filename,mime){
  const url=URL.createObjectURL(new Blob([text],{type:mime||'text/plain;charset=utf-8'}));
  const a=document.createElement('a');
  a.href=url; a.download=filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),6000);
}

$('#batchCsv').onclick=()=>{ if(batchItems) downloadBlob(batchCsv(),batchSet+'-summary.csv','text/csv;charset=utf-8'); };
$('#batchTxt').onclick=()=>{ if(batchItems) downloadBlob(batchAsText(),batchSet+'-report.txt'); };
$('#batchCopy').onclick=async()=>{
  if(!batchItems) return;
  const text=batchAsText();
  let ok=false, err='';
  try{
    if(navigator.clipboard&&navigator.clipboard.writeText){
      try{ await navigator.clipboard.writeText(text); ok=true; }catch(e){ err=e.message; }
    }
    if(!ok) ok=fallbackCopy(text);
  }catch(e){ ok=false; err=e.message; }
  toast(I18N.t(ok?'dt.toast.batchCopied':'dt.toast.batchFailed',{err}),!ok);
};
$('#batchAgain').onclick=()=>{
  batchItems=null; batchTotal=0; batchDone=0;
  $('#batchRows').innerHTML='';
  $('#batchProgress').textContent='';
  $('#picker').value='';
  $('#batch').classList.add('hidden');
  $('#drop').classList.remove('hidden');
};
// `toggle` does not bubble, so listen in the capture phase on the stable tbody.
$('#batchRows').addEventListener('toggle',e=>{
  const t=e.target;
  if(t&&t.tagName==='DETAILS'&&t.classList.contains('b-det')){
    const more=t.closest('tr')&&t.closest('tr').nextElementSibling;
    if(more&&more.classList.contains('b-findings')) more.classList.toggle('hidden',!t.open);
  }
},true);

function handleFiles(fileList){
  const files=fileList?Array.from(fileList):[];
  if(!files.length) return;
  if(files.length===1){ loadFile(files[0]); return; }
  // A set without a single .docx has no batch to run: fall back to the
  // existing single-file path, which shows the usual wrong-type toast.
  if(!files.some(f=>isDocxName(f.name))){ loadFile(files[0]); return; }
  runBatch(files);
}

$('#copyBtn').onclick=async()=>{
  if(!lastPkg) return;
  const text=reportAsText(lastPkg,lastFindings);
  let ok=false, err='';
  try{
    if(navigator.clipboard&&navigator.clipboard.writeText){
      try{ await navigator.clipboard.writeText(text); ok=true; }catch(e){ err=e.message; }
    }
    if(!ok) ok=fallbackCopy(text);
  }catch(e){ ok=false; err=e.message; }
  toast(I18N.t(ok?'dt.toast.copied':'dt.toast.copyFailed',{err}),!ok);
};

$('#downloadBtn').onclick=()=>{
  if(!lastPkg) return;
  const text=reportAsText(lastPkg,lastFindings);
  const base=lastPkg.fileName.replace(/\.(docx|docm|dotx|dotm)$/i,'')||'report';
  const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
  const a=document.createElement('a');
  a.href=url; a.download=base+'-report.txt';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),6000);
};

$('#againBtn').onclick=()=>{
  lastPkg=null; lastFindings=null;
  $('#picker').value='';
  $('#result').classList.add('hidden');
  $('#drop').classList.remove('hidden');
};

// A language switch re-renders the findings: their label/explanation live in the
// catalog, so the stored objects are rebuilt from the same package.
I18N.onChange(()=>{
  I18N.apply();
  if(lastPkg&&lastFindings){
    lastFindings=buildFindings(lastPkg);
    renderFileInfo();
    renderReport(lastPkg,lastFindings);
  }
  if(batchItems){
    setBatchProgress(batchDone,batchTotal);
    renderBatch();
  }
});
// a file dropped outside the drop zone must not make the browser open or download it
['dragover','drop'].forEach(ev=>window.addEventListener(ev,e=>e.preventDefault()));

const drop=$('#drop'), picker=$('#picker');
drop.onclick=()=>picker.click();
drop.onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); picker.click(); } };
picker.onchange=()=>{ const files=Array.from(picker.files); picker.value=''; handleFiles(files); };
['dragenter','dragover'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('over');}));
['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('over');}));
drop.addEventListener('drop',e=>{ handleFiles(e.dataTransfer.files); });
