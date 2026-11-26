"use strict";
// =====================================================================
// 5. Load a package
// =====================================================================
async function loadFile(file){
  if(state.busy) return;
  setBusy(true,'Reading package…');
  try{
    await tick();
    const buf=await file.arrayBuffer();
    const files=await unzip(buf);
    const names=files.map(f=>f.name);
    if(!names.includes('[Content_Types].xml')) throw new Error('Not a Word document — the package has no [Content_Types].xml.');
    if(!names.includes('word/document.xml')) throw new Error('Not a .docx file — the package has no word/document.xml.');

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
    $('#fileInfo').innerHTML=
      `<span>File: <b>${esc(file.name)}</b></span>`+
      `<span>Size: <b>${(file.size/1024).toFixed(1)} KB</b></span>`+
      `<span>Parts: <b>${state.files.length}</b></span>`+
      `<span>docProps: <b>${['core','app','custom'].filter(k=>findPart('docProps/'+k+'.xml')).join(', ')||'none'}</b></span>`;
    $('#report').classList.add('hidden');
    $('#editor').classList.remove('hidden');
    $('#bar').classList.remove('hidden');
    $('#drop').classList.add('hidden');
    renderDiagnostics();
    setStatus('Loaded. Edit the fields, scrub the history, then save.');
    toast('File loaded');
  }catch(e){
    toast(e.message||String(e),true);
  }finally{
    setBusy(false);
  }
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

