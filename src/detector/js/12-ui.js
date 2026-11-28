// =====================================================================
// 6. Analysis library
// =====================================================================
// The checker is no longer a page of its own: the editor calls `analyze`
// on a file it read and on the package it packed, then renders the result
// through `findingsHtml` (the single-file panels) or `reportText` (report.txt).

// The inner markup of one finding.
function findingHtml(f){
  return `<div class="head"><span class="dot ${f.severity}"></span>${esc(f.label)}${f.heuristic?'<span class="heur">'+esc(I18N.t('dt.heurBadge'))+'</span>':''}</div>`+
    `<div class="expl">${esc(f.explanation)}</div>`+
    (f.evidence?`<div class="evid">${esc(f.evidence)}</div>`:'');
}

// Pills plus one .finding block per finding, in severity order. `data-id`
// keeps the finding's id on the element for tooling and tests.
function findingsHtml(findings,emptyKey){
  const sorted=(findings||[]).slice().sort((a,b)=>RANK[b.severity]-RANK[a.severity]);
  const counts={bad:0,warn:0,info:0,ok:0};
  sorted.forEach(f=>counts[f.severity]++);
  const pills=
    (counts.bad? `<span class="pill bad">${I18N.tp('dt.summary.bad',counts.bad,{count:counts.bad})}</span>`:'')+
    (counts.warn? `<span class="pill warn">${I18N.tp('dt.summary.warn',counts.warn,{count:counts.warn})}</span>`:'')+
    (counts.info? `<span class="pill info">${I18N.t('dt.summary.info',{count:counts.info})}</span>`:'')+
    (!sorted.length? `<span class="pill ok">${I18N.t('dt.summary.none')}</span>`:'');
  const list=sorted.length
    ? sorted.map(f=>`<div class="finding" data-id="${esc(f.id)}">${findingHtml(f)}</div>`).join('')
    : `<div class="note">${esc(I18N.t(emptyKey||'dt.empty'))}</div>`;
  return `<div class="summary">${pills}</div>${list}`;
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

function buildFindings(pkg){
  return ALL_CHECKS.flatMap(fn=>{
    try{ return fn(pkg); }catch(e){
      return [finding('check-error','warn',{fn:fn.name,err:String(e&&e.message||e)})];
    }
  });
}

// Run the checks on bytes the caller owns, without touching any state or DOM:
// the editor calls this for each file it has read and packed.
async function analyze(bytes,name){
  const f=new File([bytes],name);
  const pkg=await buildPackage(f);
  return buildFindings(pkg);
}

window.DetectorTool={ analyze, findingsHtml, reportText };
