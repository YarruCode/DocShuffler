const isPlaceholder=f=>f.rawDate===33&&f.rawTime===0;

function checkTimeConsistency(pkg){
  const out=[];
  const modified=pkg.coreDoc?parseW3Cdt(getVal(pkg.coreDoc,NS.dcterms,'modified')):null;
  // Word for Windows writes the 1980-01-01 00:00 placeholder in every ZIP entry; only real dates are informative
  const dates=pkg.files.filter(f=>!isPlaceholder(f)&&f.date&&!isNaN(f.date)).map(f=>f.date.getTime());
  if(!dates.length) return out;
  out.push(finding('zip-real-timestamps',containerSeverity(pkg),`${dates.length}/${pkg.files.length} ZIP entries carry real timestamps (Word for Windows writes a 1980-01-01 placeholder)`,
    'Files saved by Word for Windows have the same placeholder date in every ZIP entry. Real dates mean the package was last written by another tool (a script, converter, Google Docs/LibreOffice export, or a "clean-up" utility that re-zips the file). Word for Mac and other editors may legitimately differ, so compare with a file the same person made earlier.',
    `example: ${new Date(dates[0]).toISOString()}`,true));
  const min=Math.min(...dates), max=Math.max(...dates);
  const spreadHours=(max-min)/36e5;
  if(modified){
    const modMs=modified.getTime();
    const deltaHours=Math.min(...dates.map(d=>Math.abs(d-modMs)))/36e5;
    if(deltaHours>30){
      out.push(finding('zip-metadata-mismatch','warn',`ZIP entry timestamps don't match the file's own "Modified" date (closest is ~${Math.round(deltaHours)}h off)`,
        'Parts of a .docx are written in the same instant the editor saves it, so ZIP timestamps should sit close to the Modified value in docProps/core.xml. A large gap means the package was rewritten after that save. That can be a metadata edit, but also an archive tool, mail gateway or sync client repacking an untouched file.',
        `Modified: ${modified.toISOString()}, nearest ZIP entry timestamp: ${new Date(dates.reduce((a,b)=>Math.abs(a-modMs)<Math.abs(b-modMs)?a:b)).toISOString()}`));
    }
  }
  if(spreadHours>48){
    out.push(finding('zip-timestamp-spread','warn',`ZIP entry timestamps span ~${Math.round(spreadHours/24)} day(s) within one package`,
      'A single Word save stamps every part with the same moment. A wide spread means parts were added/rewritten independently over time — consistent with manual post-processing rather than one normal save.',
      `earliest: ${new Date(min).toISOString()}, latest: ${new Date(max).toISOString()}`,true));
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
    out.push(finding('early-docprops',containerSeverity(pkg),'docProps are stored before word/document.xml and styles in the ZIP (the order converters use)',
      'Genuine Word output writes docProps near the end of the package, after the document body and its supporting parts (styles, settings, theme, fonts). Converters such as pandoc and libraries such as python-docx characteristically write docProps right after the document body. This is about how the package was assembled, not its content, so it survives simple metadata edits.',
      `ZIP order: word/document.xml=#${doc}, word/styles.xml=#${styles}, docProps=#${docProps}`,true));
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
    out.push(finding('claims-word-not-word-zip',containerSeverity(pkg),`File says it was saved by "${app}", but its ZIP container is not what Word for Windows writes`,
      'The package container (made-by version, flag bits, timestamps) is a signature of whichever program last wrote the file. docProps/app.xml names Word, yet the container matches a different writer — typical of a file edited or generated outside Word that kept Word\'s metadata, including one rewritten by a metadata "clean-up" tool. Word for Mac and Word Online may write containers differently, so compare with a file the same person made earlier before drawing conclusions.',
      `first deviating entry: ${sig}`,true));
  } else {
    out.push(finding('non-word-zip','info',`Package was last written by a tool other than Word for Windows${app?` (Application: ${app})`:''}`,
      'Informational: Google Docs, LibreOffice, Word for Mac and many scripts all produce different ZIP containers. Only meaningful alongside the other findings.',
      `first deviating entry: ${sig}`,true));
  }
  return out;
}

function checkParseFailures(pkg){
  if(!pkg.unparsed.length) return [];
  return [finding('unparsed-parts','info',`${pkg.unparsed.length} XML part(s) could not be read and were skipped`,
    'These parts are not valid UTF-8 XML (or are damaged), so the checks above did not look inside them. The result for this file is therefore less complete.',
    pkg.unparsed.slice(0,6).join(', '))];
}

