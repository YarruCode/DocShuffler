// =====================================================================
// 6. UI glue
// =====================================================================
const $=s=>document.querySelector(s);
let toastTimer=null;
function toast(msg,isErr){
  const t=$('#toast'); t.textContent=msg; t.className=isErr?'show err':'show';
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>{t.className='';},isErr?9000:2600);
}

function renderReport(pkg,findings){
  findings.sort((a,b)=>RANK[b.severity]-RANK[a.severity]);
  const counts={bad:0,warn:0,info:0,ok:0};
  findings.forEach(f=>counts[f.severity]++);
  $('#summary').innerHTML=
    (counts.bad? `<span class="pill bad">${counts.bad} strong signal${counts.bad===1?'':'s'}</span>`:'')+
    (counts.warn? `<span class="pill warn">${counts.warn} weaker signal${counts.warn===1?'':'s'}</span>`:'')+
    (counts.info? `<span class="pill info">${counts.info} informational</span>`:'')+
    (!findings.length? `<span class="pill ok">No signals found</span>`:'');

  const groups=$('#groups'); groups.innerHTML='';
  if(!findings.length){
    groups.innerHTML='<div class="note">Nothing in this battery of checks fired. That is useful context, not a clean bill: it only means this file did not trip these particular heuristics.</div>';
    return;
  }
  for(const f of findings){
    const el=document.createElement('div');
    el.className='finding';
    el.innerHTML=`<div class="head"><span class="dot ${f.severity}"></span>${esc(f.label)}${f.heuristic?'<span class="heur">heuristic</span>':''}</div>`+
      `<div class="expl">${esc(f.explanation)}</div>`+
      (f.evidence?`<div class="evid">${esc(f.evidence)}</div>`:'');
    groups.appendChild(el);
  }
}

function reportAsText(pkg,findings){
  const lines=[`DOCX Provenance Checker — ${pkg.fileName}`,''];
  for(const f of findings){
    lines.push(`[${f.severity.toUpperCase()}${f.heuristic?'/heuristic':''}] ${f.label}`);
    lines.push(f.explanation);
    if(f.evidence) lines.push('  '+f.evidence);
    lines.push('');
  }
  lines.push('Signals for a conversation, not proof of misconduct.');
  return lines.join('\n');
}

let lastPkg=null, lastFindings=null;

async function loadFile(file){
  try{
    const pkg=await buildPackage(file);
    const findings=ALL_CHECKS.flatMap(fn=>{
      try{ return fn(pkg); }catch(e){
        return [finding('check-error','warn',`A check could not run (${fn.name})`,
          'An unexpected error stopped this check, so its result is missing from this report. Do not read an absence of findings as a clean result.',String(e&&e.message||e))];
      }
    });
    lastPkg=pkg; lastFindings=findings;
    $('#fileInfo').innerHTML=
      `<span>File: <b>${esc(file.name)}</b></span>`+
      `<span>Size: <b>${(file.size/1024).toFixed(1)} KB</b></span>`+
      `<span>Parts: <b>${pkg.files.length}</b></span>`;
    renderReport(pkg,findings);
    $('#result').classList.remove('hidden');
    $('#drop').classList.add('hidden');
    toast('Analyzed');
  }catch(e){
    toast(e.message||String(e),true);
  }
}

$('#copyBtn').onclick=async()=>{
  if(!lastPkg) return;
  try{ await navigator.clipboard.writeText(reportAsText(lastPkg,lastFindings)); toast('Report copied'); }
  catch(e){ toast('Could not copy: '+e.message,true); }
};

$('#againBtn').onclick=()=>{
  lastPkg=null; lastFindings=null;
  $('#picker').value='';
  $('#result').classList.add('hidden');
  $('#drop').classList.remove('hidden');
};
// a file dropped outside the drop zone must not make the browser open or download it
['dragover','drop'].forEach(ev=>window.addEventListener(ev,e=>e.preventDefault()));

const drop=$('#drop'), picker=$('#picker');
drop.onclick=()=>picker.click();
drop.onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); picker.click(); } };
picker.onchange=()=>{ if(picker.files[0]) loadFile(picker.files[0]); };
['dragenter','dragover'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('over');}));
['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('over');}));
drop.addEventListener('drop',e=>{ const f=e.dataTransfer.files[0]; if(f) loadFile(f); });
