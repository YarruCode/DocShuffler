"use strict";
// =====================================================================
// 5. Load a package
// =====================================================================
async function loadFile(file,opts){
  const silent=!!(opts&&opts.silent);
  if(state.busy&&!silent) return false;
  state.lastError='';
  // a failed load must never leave the previous file's report behind
  state.before=null;
  state.analysisError='';
  if(!silent) setBusy(true,'sh.busy.load');
  try{
    await tick();
    const buf=await file.arrayBuffer();
    if(buf.byteLength>120*1024*1024) throw new Error(I18N.t('sh.err.tooLarge'));
    const reasons={
      empty:'sh.err.emptyFile',
      encrypted:'sh.err.encryptedFile',
      ole:'sh.err.ole',
      rtf:'sh.err.rtf',
      mhtml:'sh.err.mhtml',
      html:'sh.err.html',
      pdf:'sh.err.pdf'
    };
    const kind=sniffKind(new Uint8Array(buf));
    if(reasons[kind]) throw new Error(I18N.t(reasons[kind]));

    // The checker runs on the bytes before the editor parses anything, so a
    // damaged package still gets its report even though it cannot be edited.
    if(window.DetectorTool&&window.DetectorTool.analyze){
      try{ state.before=await DetectorTool.analyze(buf,file.name); }
      catch(e){ state.analysisError=e.message||String(e); }
    }

    const files=await unzip(buf);
    const names=files.map(f=>f.name);
    if(!names.includes('[Content_Types].xml')) throw new Error(I18N.t('sh.err.noContentTypes'));
    if(!names.includes('word/document.xml')) throw new Error(I18N.t('sh.err.noDocument'));

    // parse everything before touching the current document, so a bad file
    // cannot leave the editor in a half-replaced state
    const core=files.find(f=>f.name==='docProps/core.xml');
    const app=files.find(f=>f.name==='docProps/app.xml');
    const cust=files.find(f=>f.name==='docProps/custom.xml');
    const coreDoc=core?parseChecked(dec.decode(core.data),'docProps/core.xml'):null;
    const appDoc=app?parseChecked(dec.decode(app.data),'docProps/app.xml'):null;
    const customDoc=cust?parseChecked(dec.decode(cust.data),'docProps/custom.xml'):null;

    state.files=files;
    state.origBuf=buf;
    state.fileName=file.name;
    state.coreDoc=coreDoc;
    state.appDoc=appDoc;
    state.customDoc=customDoc;
    state.customExisted=!!cust;

    fillForm();
    if(silent) return true;
    renderFileInfo();
    renderAnalysis();
    $('#sh-report').classList.add('hidden');
    $('#sh-after').classList.add('hidden');
    $('#sh-fileBar').classList.remove('hidden');
    $('#sh-editor').classList.remove('hidden');
    $('#sh-bar').classList.remove('hidden');
    $('#sh-drop').classList.add('hidden');
    renderDiagnostics();
    setStatus('sh.load.status');
    toast(I18N.t('sh.load.toast'));
    return true;
  }catch(e){
    state.lastError=e.message||String(e);
    if(!silent){
      // a failed load must not leave the previous file's editor or report up
      $('#sh-editor').classList.add('hidden');
      $('#sh-fileBar').classList.add('hidden');
      $('#sh-bar').classList.add('hidden');
      $('#sh-drop').classList.remove('hidden');
      if(state.before&&!state.analysisError) renderAnalysis(); else hideAnalysis();
      toast(state.lastError,true);
    }
    return false;
  }finally{
    if(!silent) setBusy(false);
  }
}

// The checker's report for the file just read: pills and findings, or the
// error that stopped the analysis.
function renderAnalysis(){
  const box=$('#sh-analysis'), body=$('#sh-analysisBody');
  if(!box||!body) return;
  if(state.analysisError){
    body.innerHTML=`<div class="note">${esc(state.analysisError)}</div>`;
    box.classList.remove('hidden');
    return;
  }
  if(!state.before){ hideAnalysis(); return; }
  body.innerHTML=DetectorTool.findingsHtml(state.before,'sh.analysis.none');
  box.classList.remove('hidden');
}
function hideAnalysis(){
  const box=$('#sh-analysis'), body=$('#sh-analysisBody');
  if(box) box.classList.add('hidden');
  if(body) body.innerHTML='';
}
// Findings carry translated text, so a language switch re-runs the analysis.
async function rerenderAnalysis(){
  if(!state.origBuf||!state.fileName||!window.DetectorTool) return;
  if($('#sh-analysis').classList.contains('hidden')) return;
  try{ state.before=await DetectorTool.analyze(state.origBuf,state.fileName); state.analysisError=''; }
  catch(e){ state.analysisError=e.message||String(e); }
  renderAnalysis();
}

// built from state only, so a language switch can rebuild it in place
function renderFileInfo(){
  if(!state.files.length) return;
  const lbl=k=>`<span data-i18n="${k}">${esc(I18N.t(k))}</span>`;
  const docProps=['core','app','custom'].filter(k=>findPart('docProps/'+k+'.xml')).join(', ');
  $('#sh-fileInfo').innerHTML=
    `<span>${lbl('sh.load.file')}: <b>${esc(state.fileName)}</b></span>`+
    `<span>${I18N.t('sh.load.size',{size:I18N.num(state.origBuf.byteLength/1024,1)})}</span>`+
    `<span>${lbl('sh.load.parts')}: <b>${state.files.length}</b></span>`+
    `<span>${lbl('sh.load.docProps')}: <b>${docProps||lbl('sh.load.none')}</b></span>`;
}

function fillForm(){
  for(const [id,pfx,tag] of CORE_FIELDS){
    const el=$('#sh-f_'+id);
    el.value=state.coreDoc?getVal(state.coreDoc,NS[pfx],tag):'';
    el.dataset.orig=el.value;
    el.classList.remove('changed');
  }
  for(const [id,,tag] of APP_FIELDS){
    const el=$('#sh-f_'+id);
    el.value=state.appDoc?getVal(state.appDoc,NS.ep,tag):'';
    el.dataset.orig=el.value;
    el.classList.remove('changed');
  }
  $('#sh-dt_created').value=state.coreDoc?isoToLocal(getVal(state.coreDoc,NS.dcterms,'created')):'';
  $('#sh-dt_modified').value=state.coreDoc?isoToLocal(getVal(state.coreDoc,NS.dcterms,'modified')):'';
  $('#sh-dt_printed').value=state.coreDoc?isoToLocal(getVal(state.coreDoc,NS.cp,'lastPrinted')):'';
  for(const id of ['dt_created','dt_modified','dt_printed']){
    const el=$('#sh-'+id); el.dataset.orig=el.value; el.classList.remove('changed');
  }
  $('#sh-histAnchor').value=$('#sh-dt_modified').value||toLocalInput(new Date());
  delete $('#sh-histAnchor').dataset.dirty;
  renderCustomRows();
}

