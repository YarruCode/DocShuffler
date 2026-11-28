const isPlaceholder=f=>f.rawDate===33&&f.rawTime===0;

function checkTimeConsistency(pkg){
  const out=[];
  const modified=pkg.coreDoc?parseW3Cdt(getVal(pkg.coreDoc,NS.dcterms,'modified')):null;
  // Word for Windows writes the 1980-01-01 00:00 placeholder in every ZIP entry; only real dates are informative
  const dates=pkg.files.filter(f=>!isPlaceholder(f)&&f.date&&!isNaN(f.date)).map(f=>f.date.getTime());
  if(!dates.length) return out;
  out.push(finding('zip-real-timestamps',containerSeverity(pkg),{
    real: dates.length, total: pkg.files.length, example: new Date(dates[0]).toISOString()
  },true));
  const min=Math.min(...dates), max=Math.max(...dates);
  const spreadHours=(max-min)/36e5;
  if(modified){
    const modMs=modified.getTime();
    const deltaHours=Math.min(...dates.map(d=>Math.abs(d-modMs)))/36e5;
    if(deltaHours>30){
      out.push(finding('zip-metadata-mismatch','warn',{
        hours: Math.round(deltaHours),
        modified: modified.toISOString(),
        nearest: new Date(dates.reduce((a,b)=>Math.abs(a-modMs)<Math.abs(b-modMs)?a:b)).toISOString()
      }));
    }
  }
  if(spreadHours>48){
    out.push(finding('zip-timestamp-spread','warn',{
      days: Math.round(spreadHours/24), earliest: new Date(min).toISOString(), latest: new Date(max).toISOString()
    },true));
  }
  return out;
}

function checkPartOrder(pkg){
  const out=[];
  const idx=name=>{ const f=pkg.files.find(f=>f.name===name); return f?f.order:-1; };
  const doc=idx('word/document.xml'), styles=idx('word/styles.xml');
  const core=idx('docProps/core.xml'), app=idx('docProps/app.xml');
  if(doc<0||(core<0&&app<0)) return out;
  const docProps=Math.min(...[core,app].filter(i=>i>=0));
  if(docProps>=0 && docProps<doc && (styles<0||docProps<styles)){
    out.push(finding('early-docprops',containerSeverity(pkg),{doc, styles, docProps},true));
  }
  return out;
}

// Word for Windows (365/2016+) writes every ZIP entry with version-made-by 45, flags 0x0006 and the 1980 placeholder date.
function checkZipWriter(pkg){
  const out=[];
  // Word deflates text parts (flags 0x6) but stores already-compressed media uncompressed (method 0, flags 0)
  const wordEntry=f=>f.cdVersionMadeBy===45&&isPlaceholder(f)&&(f.cdFlags===6||(f.method===0&&f.cdFlags===0));
  const offender=pkg.files.find(f=>!wordEntry(f));
  if(!offender) return out;
  const app=pkg.appDoc?getVal(pkg.appDoc,NS.ep,'Application'):'';
  const claimsWord=/microsoft.*word/i.test(app);
  const f0=offender;
  const sig=`${f0.name}: made-by v${f0.cdVersionMadeBy}, flags 0x${f0.cdFlags.toString(16)}, method ${f0.method}`;
  if(claimsWord){
    out.push(finding('claims-word-not-word-zip',containerSeverity(pkg),{app, sig},true));
  } else {
    out.push(finding('non-word-zip','info',{extra: app?` (Application: ${app})`:'', sig},true));
  }
  return out;
}

function checkChecksums(pkg){
  const out=[];
  const bad=pkg.files.filter(f=>f.crcOk===false);
  if(!bad.length) return out;
  out.push(finding('crc-mismatch','bad',{count: bad.length, names: bad.slice(0,4).map(f=>f.name).join(', ')},false));
  return out;
}

// Editors write the central directory and the local header in the same pass; a repacker that only rebuilds the index leaves them disagreeing.
function checkHeaderMismatch(pkg){
  const out=[];
  // 0x0008 (data descriptor) is written by streaming writers and is harmless on its own
  const diff=f=>((f.cdFlags&~0x0008)!==(f.lhoFlags&~0x0008))||f.lhoVersion>f.cdVersionMadeBy;
  const bad=pkg.files.filter(diff);
  if(!bad.length) return out;
  const n=bad.length;
  out.push(finding('header-mismatch','warn',{
    count: n,
    list: bad.slice(0,4).map(f=>`${f.name} (central 0x${f.cdFlags.toString(16)} / local 0x${f.lhoFlags.toString(16)})`).join(', ')
  },true));
  return out;
}

function checkParseFailures(pkg){
  if(!pkg.unparsed.length) return [];
  return [finding('unparsed-parts','info',{count: pkg.unparsed.length, list: pkg.unparsed.slice(0,6).join(', ')})];
}

