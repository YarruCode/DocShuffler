function checkStatsConsistency(pkg){
  const out=[];
  const {appDoc,coreDoc}=pkg;
  const created=coreDoc?parseW3Cdt(getVal(coreDoc,NS.dcterms,'created')):null;
  const modified=coreDoc?parseW3Cdt(getVal(coreDoc,NS.dcterms,'modified')):null;
  if(appDoc){
    const words=parseInt(getVal(appDoc,NS.ep,'Words'),10);
    const actual=(pkg.mainText.match(/\S+/g)||[]).length;
    const diff=Math.abs(actual-words);
    if(words===0&&actual>=5) out.push(finding('stats-zero','warn',{actual},true));
    if(!isNaN(words)&&words>0&&actual>=15&&diff>=10&&diff/Math.max(actual,words)>0.5)
      out.push(finding('stats-stale',Math.max(actual,words)/Math.max(1,Math.min(actual,words))>=3?'warn':'info',
        {words,actual},true));
    const totalTime=parseInt(getVal(appDoc,NS.ep,'TotalTime'),10);
    if(created&&modified&&!isNaN(totalTime)){
      const span=(modified-created)/6e4;
      if(totalTime>span+5) out.push(finding('totaltime-exceeds-span','warn',
        {total:totalTime,span:Math.max(0,Math.round(span)),rawSpan:span.toFixed(1)},true));
    }
  }
  if(coreDoc&&claimsWord(pkg)){
    const rev=getVal(coreDoc,NS.cp,'revision'), lmb=getVal(coreDoc,NS.cp,'lastModifiedBy');
    if(!rev&&!lmb) out.push(finding('core-missing-word-fields',containerSeverity(pkg),{},true));
  }
  return out;
}

const KNOWN_APP=/microsoft|libreoffice|openoffice|google|wps|onlyoffice|collabora|pages|apple|kingsoft|abiword|softmaker|textmaker/i;

// Traces of tools that rewrite or fabricate Word's edit-history bookkeeping, measured on real files
function checkHistoryFabrication(pkg){
  const out=[];
  const {runMarks,rsidTable,rsidAttrs,coreDoc,appDoc}=pkg;
  const revision=coreDoc?parseInt(getVal(coreDoc,NS.cp,'revision'),10):NaN;
  const app=appDoc?getVal(appDoc,NS.ep,'Application'):'';

  if(runMarks.total>=100){
    const share=runMarks.marked/runMarks.total;
    const redundant=runMarks.marked?runMarks.redundant/runMarks.marked:0;
    if(share>=0.30) out.push(finding('run-marks-excess',redundant>=0.5?(claimsWord(pkg)?'bad':'warn'):'info',
      {share:Math.round(share*100),marked:runMarks.marked,total:runMarks.total,pct:(share*100).toFixed(1),redundant:Math.round(redundant*100)},true));
    else if(runMarks.marked>=30&&redundant>=0.5) out.push(finding('run-marks-redundant','warn',
      {pct:Math.round(redundant*100),marked:runMarks.marked,redundant:runMarks.redundant},true));
  }
  if(rsidTable.size>=20&&rsidAttrs.size===0) out.push(finding('rsid-table-without-text','bad',
    {sessions:rsidTable.size}));
  else if(!isNaN(revision)&&revision>=10&&rsidAttrs.size>=20&&rsidTable.size/rsidAttrs.size<=1.1)
    out.push(finding('rsid-table-tight','warn',
      {table:rsidTable.size,text:rsidAttrs.size,revision,ratio:(rsidTable.size/rsidAttrs.size).toFixed(2)},true));

  const mod=coreDoc?parseW3Cdt(getVal(coreDoc,NS.dcterms,'modified')):null;
  const corroborated=out.some(f=>f.id==='rsid-table-tight'||f.id==='run-marks-redundant'||(f.id==='run-marks-excess'&&f.severity!=='info'));
  if(zipEqualsModified(pkg))
    out.push(finding('zip-time-equals-modified',corroborated?'warn':'info',{modified:mod.toISOString()},true));

  if(app&&!KNOWN_APP.test(app)) out.push(finding('unknown-application','info',{app},true));
  if(!isNaN(revision)&&revision>=10&&appDoc&&!getVal(appDoc,NS.ep,'AppVersion')&&!getVal(appDoc,NS.ep,'TotalTime'))
    out.push(finding('app-fields-missing','warn',{revision},true));
  return out;
}

// Libraries and tools that write .docx files; some stamp their own name into the document properties
