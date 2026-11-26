// =====================================================================
// 4. The checks — each reads real bytes from `pkg` and returns 0+ findings
// =====================================================================
const claimsWord=pkg=>!!pkg.appDoc&&/microsoft.*word/i.test(getVal(pkg.appDoc,NS.ep,'Application'));
// signals that only mean something against a "saved by Word" claim: strong if the file makes it, weak if the editor is unknown
const wordClaimSeverity=pkg=>claimsWord(pkg)?'bad':(pkg.appDoc?'info':'warn');
// Real ZIP dates that sit within minutes of the save time (up to a whole-hour timezone shift) are what Word for Mac/Online write;
// an exact match with :00 seconds, or a far-off date, is not.
function zipTimesConsistent(pkg){
  const mod=pkg.coreDoc?parseW3Cdt(getVal(pkg.coreDoc,NS.dcterms,'modified')):null;
  const real=pkg.files.filter(f=>!isPlaceholder(f)&&f.date&&!isNaN(f.date));
  if(!mod||!real.length) return false;
  for(const f of real){
    const {units,residual}=zipResidual(f,mod);
    if(units>28||residual>15*6e4) return false;
    if(residual===0&&mod.getSeconds()===0) return false;
  }
  return true;
}
// DOS dates carry no timezone, so differences are folded onto whole half-hours (writer and reader may sit in different zones)
function zipResidual(f,mod){ const d=Math.abs(f.date-mod), units=Math.round(d/18e5); return {units,residual:Math.abs(d-units*18e5)}; }
function zipEqualsModified(pkg){
  const mod=pkg.coreDoc?parseW3Cdt(getVal(pkg.coreDoc,NS.dcterms,'modified')):null;
  const real=pkg.files.filter(f=>!isPlaceholder(f)&&f.date&&!isNaN(f.date));
  return !!mod&&real.length>0&&mod.getSeconds()===0&&real.every(f=>{ const r=zipResidual(f,mod); return r.units<=28&&r.residual===0; });
}
const containerSeverity=pkg=>claimsWord(pkg)&&!zipTimesConsistent(pkg)?'warn':'info';

function checkRevisionPlausibility(pkg){
  const out=[];
  const {coreDoc,appDoc,rsidAttrs,rsidTable} = pkg;
  const revision=coreDoc?parseInt(getVal(coreDoc,NS.cp,'revision'),10):NaN;
  const created=coreDoc?parseW3Cdt(getVal(coreDoc,NS.dcterms,'created')):null;
  const modified=coreDoc?parseW3Cdt(getVal(coreDoc,NS.dcterms,'modified')):null;
  const totalTime=appDoc?parseInt(getVal(appDoc,NS.ep,'TotalTime'),10):NaN;
  const words=appDoc?parseInt(getVal(appDoc,NS.ep,'Words'),10):NaN;

  const {paraCount,rsidSequence}=pkg;
  if(rsidAttrs.size===0){
    out.push(finding('no-rsid',wordClaimSeverity(pkg),'No editing-session fingerprints anywhere in the document',
      'Word stamps every paragraph/run it touches with a w:rsid* session id; Google Docs, LibreOffice and many other editors do not, so this only matters when the file names Word as its editor. In that case a body without any of them is consistent with a converter or script having written the XML directly.',
      `w:rsid* attributes found: 0 (across all word/*.xml parts); Application: ${pkg.appDoc?(getVal(pkg.appDoc,NS.ep,'Application')||'(empty)'):'(no app.xml)'}`));
  } else {
    if(paraCount>=8 && rsidSequence.length/paraCount<0.1){
      out.push(finding('body-no-rsid',wordClaimSeverity(pkg),`${paraCount-rsidSequence.length} of ${paraCount} body paragraphs carry no session id`,
        'Word stamps every paragraph it creates with the session (w:rsidR) in which it was typed. Session ids that exist only in template leftovers (styles, section settings), while the body paragraphs have none, are consistent with text written into the file by a program (python-docx and similar libraries never set this attribute). Editors other than Word (Google Docs, LibreOffice) also omit it, so this is only strong when the file names Word as its editor.',
        `paragraphs with rsidR: ${rsidSequence.length} / ${paraCount}; distinct rsid values elsewhere in the package: ${rsidAttrs.size}; Application: ${pkg.appDoc?(getVal(pkg.appDoc,NS.ep,'Application')||'(empty)'):'(no app.xml)'}`));
    }
    if(!isNaN(revision) && revision>0){
      const ratio=rsidAttrs.size/revision;
      if(ratio<0.15 && rsidAttrs.size<Math.max(4,revision*0.15)){
        out.push(finding('rsid-revision-ratio','bad',`Only ${rsidAttrs.size} editing session(s) for ${revision} recorded saves`,
          'cp:revision is incremented by Word on every save; genuine files accumulate a session id per sitting, so a wide gap between save count and distinct session ids suggests the saves were not real interactive Word sessions, or the session ids were rewritten afterwards.',
          `distinct rsid values: ${rsidAttrs.size}, cp:revision: ${revision}`));
      }
    }
    if(rsidTable.size===0){
      out.push(finding('no-rsid-table','warn','word/settings.xml has no rsid table',
        'Word keeps a running table of every session id it has ever used in settings.xml, in addition to stamping them on paragraphs. Text carrying session ids with no table listing them is inconsistent with how Word actually writes a file.',
        `rsid values in text: ${rsidAttrs.size}, rsid values listed in settings.xml: 0`));
    } else {
      const missing=[...pkg.rsidDoc].filter(v=>!rsidTable.has(v));
      if(missing.length) out.push(finding('rsid-table-incomplete',(missing.length>=5&&missing.length/Math.max(1,pkg.rsidDoc.size)>=0.4)?'warn':'info',`${missing.length} session id(s) used in text but not listed in settings.xml`,
        'Every session id Word stamps on text is also added to the settings.xml table; ids present in the body but absent from that table are a structural inconsistency.',
        `missing from table: ${missing.slice(0,8).join(', ')}${missing.length>8?'…':''}`));
    }
  }

  if(created&&modified&&created>modified){
    out.push(finding('created-after-modified','warn','"Created" timestamp is after "Modified"',
      'docProps/core.xml claims the file was last modified before it was created. Normal Word use does not produce this; it can result from dates being edited by hand or by software, or from a clock/timezone problem on the author\'s machine.',
      `created: ${created.toISOString()}, modified: ${modified.toISOString()}`));
  }
  if(!isNaN(totalTime)&&!isNaN(words)&&words>300){
    const minutesPerThousandWords=totalTime/(words/1000);
    if(totalTime<=1) out.push(finding('totaltime-near-zero','warn',`TotalTime is ${totalTime} minute(s) for a ${words}-word document`,
      'app.xml TotalTime is Word\'s own running count of editing time across every session. A near-zero value on a substantial document can be consistent with content being pasted in one shot, but also with a file converted or re-saved by another program.',
      `TotalTime: ${totalTime} min, Words: ${words}`));
    else if(minutesPerThousandWords<2) out.push(finding('totaltime-low','warn',`Only ~${minutesPerThousandWords.toFixed(1)} editing minute(s) per 1,000 words`,
      'This is on the low end for composing original text; it can reflect large blocks being pasted in, but also text written elsewhere and brought into Word.',
      `TotalTime: ${totalTime} min, Words: ${words}`));
  }
  return out;
}

function checkTrackChangesAndRuns(pkg){
  const out=[];
  const a=pkg.textStats;
  if(a.trackChanges===false && a.ins===0 && a.del===0 && a.comments===0 && pkg.rsidAttrs.size>0){
    const revision=pkg.coreDoc?parseInt(getVal(pkg.coreDoc,NS.cp,'revision'),10):NaN;
    if(!isNaN(revision)&&revision>5){
      out.push(finding('no-trace-high-revision','info',`No tracked changes or comments survive, despite ${revision} recorded saves`,
        'Not unusual on its own (many people never turn on Track Changes), but combined with other findings here it is also exactly what accepting-and-stripping tracked changes produces.',
        `revision: ${revision}, tracked ins/del/comments: 0`,true));
    }
  }
  return out;
}

