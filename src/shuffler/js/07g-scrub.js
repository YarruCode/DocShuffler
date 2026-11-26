"use strict";
// =====================================================================
// 7g. The scrub itself
// =====================================================================
async function scrub(){
  if(!state.files.length||state.busy) return;
  setBusy(true,'Laundering package…');
  await tick();
  try{
    const o=readOptions();
    // python-docx's default template carries this fixed date; a file that still
    // shows it was never saved by its author
    const TEMPLATE_DATE='2013-12-23T23:15:00Z';
    let anchor=(()=>{
      const d=localToDate($('#histAnchor').value)||localToDate($('#dt_modified').value)||new Date();
      d.setMilliseconds(0);
      return d;
    })();
    if(toW3C(anchor)===TEMPLATE_DATE){ anchor=new Date(); anchor.setMilliseconds(0); }
    const spanDays=clamp(+(+$('#histSpan').value)||90,1,730);
    const stats={insertions:0,deletions:0,moves:0,comments:0,formatChanges:0,parts:0,removed:[],added:[],
      rsidParas:0,rsidPool:0,spaces:0,minus:0,markup:0,chat:0,invisible:0,pictures:0,bookmarks:0,alt:0,altChunks:0,
      styleParas:0,styleTables:0,styleRuns:0,stylesRenamed:0,styleIds:0,tblLooks:0,borders:0,preserve:0,toggles:0,
      sectPr:0,decls:0,ctRemoved:0,relsRemoved:0,coreFields:0,links:0,unparsed:[]};

    // --- container and part set --------------------------------------
    removeDirectoryEntries();
    const drop=state.files.map(f=>f.name).filter(n=>
      /^word\/(?:comments|people)[^/]*\.xml$/i.test(n)||/^word\/_rels\/(?:comments|people)[^/]*\.rels$/i.test(n));
    for(const n of drop) if(removePartAndRefs(n)) stats.removed.push(n);
    ensureStandardParts(stats);

    const sc=o.styles?styleCtx():{safeP:'Normal',safeT:null,defs:new Map(),changes:new Map()};
    const rc=o.rsids?rsidCtx(o):null;
    const ctx={picSeq:0};

    // --- body parts ---------------------------------------------------
    for(const f of bodyParts()) launderPart(f,o,stats,sc,rc,ctx);

    // --- styles and settings ------------------------------------------
    if(o.styles) cleanStylesPart(sc,stats);
    const sf=findPart('word/settings.xml');
    if(sf){
      const doc=parsePart(sf);
      if(doc){
        if(o.accept) for(const el of [...doc.getElementsByTagNameNS(W_NS,'trackRevisions')]) el.remove();
        if(rc) rebuildRsidTable(doc,rc.pool);
        sf.data=enc.encode(serialize(doc));
        stats.parts++;
      }
    }

    // --- statistics, dates, editing time ------------------------------
    const s=docStats();
    let total=0;
    if(state.appDoc){
      const t=parseInt(getVal(state.appDoc,NS.ep,'TotalTime'),10);
      if(Number.isFinite(t)&&t>0) total=t;
    }
    // editing time has to survive the checker on its own: at least two minutes
    // of work per 1,000 words, and never a zero on a real text
    total=Math.max(total,Math.ceil(s.words/1000*12),s.words>60?2:1);
    let created=localToDate($('#dt_created').value);
    if(created&&toW3C(created)===TEMPLATE_DATE) created=null;
    if(!created){
      created=new Date(anchor.getTime()-Math.round(spanDays*(0.35+Math.random()*0.6))*864e5);
    }
    if(created>=anchor) created=new Date(anchor.getTime()-rndInt(1,4)*864e5);
    // editing time cannot exceed the wall clock between Created and Modified
    const needMs=total*1.6*60e3;
    if(anchor.getTime()-created.getTime()<needMs) created=new Date(anchor.getTime()-needMs);
    const room=Math.max(1,Math.floor((anchor.getTime()-created.getTime())/60e3));
    s.totalTime=Math.min(Math.max(total,1),room);

    // revision is the save counter Word increments; a small number keeps it
    // consistent with a body that carries no tracked changes any more
    const revision=rndInt(3,5);

    // --- properties ----------------------------------------------------
    if(o.normalize){
      const app=ensureAppDoc();
      ensureAppScaffold(app);
      if(o.stats){
        applyAppValues(app,s);
        $('#f_pages').value=String(s.pages);
        $('#f_words').value=String(s.words);
        $('#f_chars').value=String(s.chars);
        $('#f_charsSp').value=String(s.charsSp);
        $('#f_lines').value=String(s.lines);
        $('#f_paras').value=String(s.paras);
      }
      setVal(app,NS.ep,'Application',WORD_APP);
      setVal(app,NS.ep,'AppVersion',WORD_APPVER);
      setVal(app,NS.ep,'TotalTime',String(s.totalTime));
      writePart('docProps/app.xml',app);
      $('#f_application').value=WORD_APP;
      $('#f_appVersion').value=WORD_APPVER;
      $('#f_totalTime').value=String(s.totalTime);
      writeCoreProps(o,stats,{created,anchor,revision});
      $('#dt_created').value=toLocalInput(created);
      $('#dt_modified').value=toLocalInput(anchor);
      $('#histAnchor').value=toLocalInput(anchor);
      $('#f_revision').value=String(revision);
    }
    writeCustomProps(o,stats);

    if(o.tidy){
      const fields=[['f_title','dc','title'],['f_subject','dc','subject'],['f_keywords','cp','keywords'],
        ['f_description','dc','description'],['f_category','cp','category'],['f_contentStatus','cp','contentStatus']];
      for(const [id] of fields){
        const el=$('#'+id);
        const v=tidyText(el.value);
        if(v!==el.value) el.value=v;
      }
    }

    // --- package hygiene ----------------------------------------------
    cleanRelTargets(stats);
    pruneContentTypes(stats);
    pruneDanglingRels(stats);
    reorderParts();
    normalizeDeclarations(stats);
    // the archive the diagnostics panel describes is the one about to be written
    state.files.forEach(f=>{ f.rawDate=WORD_RAW_DATE; f.rawTime=WORD_RAW_TIME; });

    for(const id of ['dt_created','dt_modified','dt_printed']){
      const el=$('#'+id);
      el.dataset.orig=el.value;
      el.classList.remove('changed');
    }

    if(rc){
      stats.rsidPool=rc.poolSize;
      stats.sessions=rc.slots;
    }
    renderReport(stats,{created,anchor,revision,s});
    renderDiagnostics();
    setStatus('Traces scrubbed — the package now looks like a Word save. Press Save.');
    toast('Package scrubbed');
  }catch(e){
    toast(e.message||String(e),true);
  }finally{
    setBusy(false);
  }
}
function renderReport(s,meta){
  const rows=[
    ['tracked changes accepted',s.insertions+s.deletions+s.moves],
    ['comments removed',s.comments],
    ['format-change records',s.formatChanges],
    ['paragraphs stamped with a session id',s.rsidParas],
    ['sessions visible in text',s.sessions],
    ['sessions listed in settings',s.rsidPool],
    ['pictures renamed',s.pictures],
    ['picture descriptions removed',s.alt],
    ['bookmarks renamed',s.bookmarks],
    ['special spaces replaced',s.spaces],
    ['math minus replaced',s.minus],
    ['markup lines unwrapped',s.markup],
    ['chat leftovers stripped',s.chat],
    ['embedded HTML chunks unwrapped',s.altChunks],
    ['invisible characters removed',s.invisible],
    ['paragraph styles unified',s.styleParas],
    ['tables rebuilt',s.styleTables],
    ['style names neutralised',s.stylesRenamed],
    ['style ids renamed',s.styleIds],
    ['tblLook markers fixed',s.tblLooks],
    ['border colours fixed',s.borders],
    ['needless xml:space removed',s.preserve],
    ['formatting toggles fixed',s.toggles],
    ['section properties added',s.sectPr],
    ['parts added',s.added.length],
    ['parts rewritten',s.parts],
    ['XML declarations unified',s.decls],
    ['stale parts unlinked',s.ctRemoved+s.relsRemoved],
    ['tracking parameters dropped from links',s.links],
    ['unknown property fields removed',s.coreFields],
    ['revision',meta.revision],
    ['words',meta.s.words],
    ['editing time (min)',meta.s.totalTime]
  ].filter(([,v])=>v);
  const box=$('#report');
  box.innerHTML=`<h3>Result</h3><ul>${
    rows.map(([k,v])=>`<li><span>${esc(k)}</span><b>${v}</b></li>`).join('')
  }${
    s.removed.length?`<li><span>parts dropped</span><b>${s.removed.length}</b></li>`:''
  }<li><span>created</span><b>${esc(toLocalInput(meta.created).replace('T',' '))}</b></li>`+
  `<li><span>modified</span><b>${esc(toLocalInput(meta.anchor).replace('T',' '))}</b></li>`+
  `</ul>`+
  (s.removed.length?`<div class="note">Removed: ${s.removed.map(esc).join(', ')}</div>`:'')+
  (s.added.length?`<div class="note">Added: ${s.added.map(esc).join(', ')}</div>`:'')+
  (s.unparsed.length?`<div class="note">Could not parse: ${s.unparsed.map(esc).join(', ')}</div>`:'');
  box.classList.remove('hidden');
}

