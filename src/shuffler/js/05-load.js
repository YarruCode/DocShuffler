"use strict";
// =====================================================================
// 5. Load a package
// =====================================================================
async function loadFile(file,opts){
  const silent=!!(opts&&opts.silent);
  if(state.busy&&!silent) return false;
  state.lastError='';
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
    $('#report').classList.add('hidden');
    $('#editor').classList.remove('hidden');
    $('#bar').classList.remove('hidden');
    $('#drop').classList.add('hidden');
    renderDiagnostics();
    setStatus('sh.load.status');
    toast(I18N.t('sh.load.toast'));
    return true;
  }catch(e){
    state.lastError=e.message||String(e);
    if(!silent) toast(state.lastError,true);
    return false;
  }finally{
    if(!silent) setBusy(false);
  }
}

// built from state only, so a language switch can rebuild it in place
function renderFileInfo(){
  if(!state.files.length) return;
  const lbl=k=>`<span data-i18n="${k}">${esc(I18N.t(k))}</span>`;
  const docProps=['core','app','custom'].filter(k=>findPart('docProps/'+k+'.xml')).join(', ');
  $('#fileInfo').innerHTML=
    `<span>${lbl('sh.load.file')}: <b>${esc(state.fileName)}</b></span>`+
    `<span>${I18N.t('sh.load.size',{size:I18N.num(state.origBuf.byteLength/1024,1)})}</span>`+
    `<span>${lbl('sh.load.parts')}: <b>${state.files.length}</b></span>`+
    `<span>${lbl('sh.load.docProps')}: <b>${docProps||lbl('sh.load.none')}</b></span>`;
}

function fillForm(){
  for(const [id,pfx,tag] of CORE_FIELDS){
    const el=$('#f_'+id);
    el.value=state.coreDoc?getVal(state.coreDoc,NS[pfx],tag):'';
    el.dataset.orig=el.value;
    el.classList.remove('changed');
  }
  for(const [id,,tag] of APP_FIELDS){
    const el=$('#f_'+id);
    el.value=state.appDoc?getVal(state.appDoc,NS.ep,tag):'';
    el.dataset.orig=el.value;
    el.classList.remove('changed');
  }
  $('#dt_created').value=state.coreDoc?isoToLocal(getVal(state.coreDoc,NS.dcterms,'created')):'';
  $('#dt_modified').value=state.coreDoc?isoToLocal(getVal(state.coreDoc,NS.dcterms,'modified')):'';
  $('#dt_printed').value=state.coreDoc?isoToLocal(getVal(state.coreDoc,NS.cp,'lastPrinted')):'';
  for(const id of ['dt_created','dt_modified','dt_printed']){
    const el=$('#'+id); el.dataset.orig=el.value; el.classList.remove('changed');
  }
  $('#histAnchor').value=$('#dt_modified').value||toLocalInput(new Date());
  delete $('#histAnchor').dataset.dirty;
  renderCustomRows();
}

