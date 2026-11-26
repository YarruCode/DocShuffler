function checkStatsConsistency(pkg){
  const out=[];
  const {appDoc,coreDoc}=pkg;
  const created=coreDoc?parseW3Cdt(getVal(coreDoc,NS.dcterms,'created')):null;
  const modified=coreDoc?parseW3Cdt(getVal(coreDoc,NS.dcterms,'modified')):null;
  if(appDoc){
    const words=parseInt(getVal(appDoc,NS.ep,'Words'),10);
    const actual=(pkg.mainText.match(/\S+/g)||[]).length;
    const diff=Math.abs(actual-words);
    if(words===0&&actual>=5) out.push(finding('stats-zero','warn',`app.xml says 0 words, the text has about ${actual}`,
      'Word writes the real word count when it saves. Zero statistics next to text are what libraries such as python-docx and officegen leave, because they never recount.',
      `Words: 0, counted: ${actual}`,true));
    if(!isNaN(words)&&words>0&&actual>=15&&diff>=10&&diff/Math.max(actual,words)>0.5)
      out.push(finding('stats-stale',Math.max(actual,words)/Math.max(1,Math.min(actual,words))>=3?'warn':'info',`app.xml says ${words} words, the text has about ${actual}`,
        'Word recalculates its word count on every save, so the stored figure should be close to the real one. A large gap means the text was changed or generated after the statistics were written, or the file started from a template with fixed statistics.',
        `Words: ${words}, counted: ${actual}`,true));
    const totalTime=parseInt(getVal(appDoc,NS.ep,'TotalTime'),10);
    if(created&&modified&&!isNaN(totalTime)){
      const span=(modified-created)/6e4;
      if(totalTime>span+5) out.push(finding('totaltime-exceeds-span','warn',`${totalTime} editing minute(s) recorded, but only ${Math.max(0,Math.round(span))} minute(s) between Created and Modified`,
        'Editing time cannot exceed the time elapsed between creation and the last save. This happens when a file is built from a template that already carries an editing time, or when dates were changed afterwards.',
        `TotalTime: ${totalTime} min, Created→Modified: ${span.toFixed(1)} min`,true));
    }
  }
  if(coreDoc&&claimsWord(pkg)){
    const rev=getVal(coreDoc,NS.cp,'revision'), lmb=getVal(coreDoc,NS.cp,'lastModifiedBy');
    if(!rev&&!lmb) out.push(finding('core-missing-word-fields',containerSeverity(pkg),'No revision number and no "last modified by" although the file names Word',
      'Word always writes both on save. Their absence together suggests the file was produced by a converter or script that copied Word\'s application name.',
      '',true));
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
    if(share>=0.30) out.push(finding('run-marks-excess',redundant>=0.5?(claimsWord(pkg)?'bad':'warn'):'info',`${Math.round(share*100)}% of text runs carry their own session id`,
      'Word writes a session id on a run only when it differs from the paragraph\'s default, which is the case for roughly 5–15% of runs in ordinary documents. A share of 30% or more is also reached by honestly revised drafts (many later sessions inserting words inside old paragraphs); the tell of a re-labelling tool is that most of those marks merely repeat the paragraph\'s own id.',
      `marked runs: ${runMarks.marked} / ${runMarks.total} (${(share*100).toFixed(1)}%); of these equal to the paragraph's own id: ${Math.round(redundant*100)}%`,true));
    else if(runMarks.marked>=30&&redundant>=0.5) out.push(finding('run-marks-redundant','warn',`${Math.round(redundant*100)}% of marked runs repeat their paragraph's session id`,
      'Word omits a run\'s session id when it equals the paragraph default. Marks that repeat it are not what Word writes and point to a tool that added them.',
      `marked runs: ${runMarks.marked}, redundant: ${runMarks.redundant}`,true));
  }
  if(rsidTable.size>=20&&rsidAttrs.size===0) out.push(finding('rsid-table-without-text','bad',`The session table lists ${rsidTable.size} editing sessions, but no paragraph carries any session id`,
    'Word keeps the table and the stamps on the text in step. A long table with an unstamped body means the history was written into settings.xml without the text ever having been edited in Word.',
    `rsid in settings.xml: ${rsidTable.size}, rsid in body: 0`));
  else if(!isNaN(revision)&&revision>=10&&rsidAttrs.size>=20&&rsidTable.size/rsidAttrs.size<=1.1)
    out.push(finding('rsid-table-tight','warn',`The session table (${rsidTable.size}) is barely larger than the sessions still visible in the text (${rsidAttrs.size}) after ${revision} saves`,
      'Word never removes a session from the table, so after dozens of saves it is normally several times larger than the set of sessions that still own text (3–7× in real files). A table that matches the text one-to-one is what a tool produces when it rebuilds the table from the text.',
      `ratio ${(rsidTable.size/rsidAttrs.size).toFixed(2)}`,true));

  const mod=coreDoc?parseW3Cdt(getVal(coreDoc,NS.dcterms,'modified')):null;
  const corroborated=out.some(f=>f.id==='rsid-table-tight'||f.id==='run-marks-redundant'||(f.id==='run-marks-excess'&&f.severity!=='info'));
  if(zipEqualsModified(pkg))
    out.push(finding('zip-time-equals-modified',corroborated?'warn':'info','Every ZIP entry carries exactly the "Modified" time (to the second, with :00 seconds)',
      'Editors write ZIP timestamps when the file is saved, which differs from the metadata value by at least a second or two; a perfect match is what a tool produces when it sets the ZIP dates from the metadata afterwards.',
      `Modified: ${mod.toISOString()}`,true));

  if(app&&!KNOWN_APP.test(app)) out.push(finding('unknown-application','info',`Application is "${app}", not a word processor the checker knows`,
    'Mainstream editors identify themselves as Microsoft Word, LibreOffice, Google Docs, Pages, WPS and so on. An unfamiliar name means the file came from a tool of another kind (a generator, converter or editing utility).',
    `Application: ${app}`,true));
  if(!isNaN(revision)&&revision>=10&&appDoc&&!getVal(appDoc,NS.ep,'AppVersion')&&!getVal(appDoc,NS.ep,'TotalTime'))
    out.push(finding('app-fields-missing','warn',`${revision} revisions recorded, yet app.xml has neither AppVersion nor TotalTime`,
      'Word writes both on every save. A high revision count without them means the revision number was set by something other than Word.',
      '',true));
  return out;
}

// Libraries and tools that write .docx files; some stamp their own name into the document properties
