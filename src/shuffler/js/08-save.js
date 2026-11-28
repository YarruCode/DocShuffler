"use strict";
// =====================================================================
// 8. Save
// =====================================================================
async function saveFile(){
  if(state.busy||!state.files.length) return;
  setBusy(true,'sh.busy.save');
  await tick();
  try{
    const props=collectCustomProps();

    const createdIso=localToIso($('#sh-dt_created').value);
    const modifiedIso=localToIso($('#sh-dt_modified').value);
    if($('#sh-dt_created').value&&!createdIso) throw new Error(I18N.t('sh.err.invalidCreated'));
    if($('#sh-dt_modified').value&&!modifiedIso) throw new Error(I18N.t('sh.err.invalidModified'));
    if(createdIso&&modifiedIso&&createdIso>modifiedIso) throw new Error(I18N.t('sh.err.createdAfterModified'));
    if($('#sh-dt_printed').value&&!localToIso($('#sh-dt_printed').value)) throw new Error(I18N.t('sh.err.invalidPrinted'));
    if($('#sh-f_revision').value.trim()&&!/^\d+$/.test($('#sh-f_revision').value.trim()))
      throw new Error(I18N.t('sh.err.revisionWhole'));
    for(const [id,,,labelKey] of APP_FIELDS)
      if(APP_NUMERIC.has(id)&&$('#sh-f_'+id).value!==''&&!/^\d+$/.test($('#sh-f_'+id).value))
        throw new Error(I18N.t('sh.err.appNumber',{label:I18N.t(labelKey)}));

    writeFormToPackage();

    const out=await zip(state.files);
    const extM=/(docx|docm|dotx|dotm)$/i.exec(state.fileName||'');
    const ext=extM?extM[1].toLowerCase():'docx';
    const MIME={
      docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      docm:'application/vnd.ms-word.document.macroEnabled.12',
      dotx:'application/vnd.openxmlformats-officedocument.wordprocessingml.template',
      dotm:'application/vnd.ms-word.template.macroEnabled.12'
    };
    const blob=new Blob([out],{type:MIME[ext]});
    const a=document.createElement('a');
    const base=(state.fileName||'document').replace(/\.(docx|docm|dotx|dotm)$/i,'');
    a.href=URL.createObjectURL(blob);
    a.download=base+'-meta.'+ext;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),6000);
    setStatus('sh.status.saved',{size:I18N.num(out.length/1024,1),name:a.download});
    toast(I18N.t('sh.toast.saved'));
  }catch(e){
    toast(e.message||String(e),true);
  }finally{
    setBusy(false);
  }
}

// The form is the source of truth for the properties Save writes; batch mode
// puts its profile into the same fields and packs through the same path.
function writeFormToPackage(){
  const createdIso=localToIso($('#sh-dt_created').value);
  const modifiedIso=localToIso($('#sh-dt_modified').value);
  const core=ensureCoreDoc();
  for(const [id,pfx,tag] of CORE_FIELDS) setVal(core,NS[pfx],tag,$('#sh-f_'+id).value);
  setDate(core,'created',createdIso||toW3C(new Date()));
  setDate(core,'modified',modifiedIso||toW3C(new Date()));
  setVal(core,NS.cp,'lastPrinted',localToIso($('#sh-dt_printed').value),true);
  writePart('docProps/core.xml',core);

  if(state.appDoc||APP_FIELDS.some(([id])=>$('#sh-f_'+id).value.trim()!=='')){
    const app=ensureAppDoc();
    ensureAppScaffold(app);
    for(const [id,,tag] of APP_FIELDS) setVal(app,NS.ep,tag,$('#sh-f_'+id).value.trim(),APP_NUMERIC.has(id));
    writePart('docProps/app.xml',app);
  }

  writeCustomProps(readOptions(),{});
}

// the bytes Save would download, without the download — used by batch mode
async function packCurrent(){
  if(!state.files.length) return null;
  writeFormToPackage();
  return zip(state.files);
}

