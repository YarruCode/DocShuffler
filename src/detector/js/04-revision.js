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
    out.push(finding('no-rsid',wordClaimSeverity(pkg),{
      app: pkg.appDoc?(getVal(pkg.appDoc,NS.ep,'Application')||'(empty)'):'(no app.xml)'
    }));
  } else {
    if(paraCount>=8 && rsidSequence.length/paraCount<0.1){
      out.push(finding('body-no-rsid',wordClaimSeverity(pkg),{
        bare: paraCount-rsidSequence.length, total: paraCount, withRsid: rsidSequence.length,
        distinct: rsidAttrs.size,
        app: pkg.appDoc?(getVal(pkg.appDoc,NS.ep,'Application')||'(empty)'):'(no app.xml)'
      }));
    }
    if(!isNaN(revision) && revision>0){
      const ratio=rsidAttrs.size/revision;
      if(ratio<0.15 && rsidAttrs.size<Math.max(4,revision*0.15)){
        out.push(finding('rsid-revision-ratio','bad',{
          sessions: rsidAttrs.size, revision, distinct: rsidAttrs.size
        }));
      }
    }
    if(rsidTable.size===0){
      out.push(finding('no-rsid-table','warn',{distinct: rsidAttrs.size}));
    } else {
      const missing=[...pkg.rsidDoc].filter(v=>!rsidTable.has(v));
      if(missing.length) out.push(finding('rsid-table-incomplete',(missing.length>=5&&missing.length/Math.max(1,pkg.rsidDoc.size)>=0.4)?'warn':'info',{
        n: missing.length,
        list: missing.slice(0,8).join(', ')+(missing.length>8?'…':'')
      }));
    }
  }

  if(created&&modified&&created>modified){
    out.push(finding('created-after-modified','warn',{created: created.toISOString(), modified: modified.toISOString()}));
  }
  if(!isNaN(totalTime)&&!isNaN(words)&&words>300){
    const minutesPerThousandWords=totalTime/(words/1000);
    if(totalTime<=1) out.push(finding('totaltime-near-zero','warn',{total: totalTime, words}));
    else if(minutesPerThousandWords<2){
      // the label prints the rate as text, so localise the decimal separator here
      const rate=minutesPerThousandWords.toFixed(1);
      out.push(finding('totaltime-low','warn',{
        rate: I18N.lang==='ru'?rate.replace('.',','):rate, total: totalTime, words
      }));
    }
  }
  return out;
}

function checkTrackChangesAndRuns(pkg){
  const out=[];
  const a=pkg.textStats;
  if(a.trackChanges===false && a.ins===0 && a.del===0 && a.comments===0 && pkg.rsidAttrs.size>0){
    const revision=pkg.coreDoc?parseInt(getVal(pkg.coreDoc,NS.cp,'revision'),10):NaN;
    if(!isNaN(revision)&&revision>5){
      out.push(finding('no-trace-high-revision','info',{revision},true));
    }
  }
  return out;
}

