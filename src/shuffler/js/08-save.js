"use strict";
// =====================================================================
// 8. Save
// =====================================================================
function collectCustomProps(){
  const props=[];
  for(const tr of document.querySelectorAll('#customRows tr')){
    if(tr.classList.contains('emptyrow')) continue;
    const name=tr.querySelector('.cpn').value.trim();
    if(!name) continue;
    if(!/^[^\x00-\x1f]+$/.test(name)) throw new Error(`Custom property "${name}": control characters are not allowed.`);
    const type=tr.querySelector('.cpt').value;
    let val=tr.querySelector('.cpv').value.trim();
    if(type==='date'){
      val=localToIso(val);
      if(!val) throw new Error(`Custom property "${name}": enter a date.`);
    }
    if(type==='int'&&!(/^-?\d+$/.test(val)&&+val>=-2147483648&&+val<=2147483647))
      throw new Error(`Custom property "${name}": enter a whole number.`);
    if(type==='decimal'&&(val===''||!isFinite(+val))) throw new Error(`Custom property "${name}": enter a number.`);
    if(props.some(p=>p.name.toLowerCase()===name.toLowerCase())) throw new Error(`Custom property "${name}" is listed twice.`);
    props.push({name,type,val});
  }
  return props;
}
// Sequential pids from 2 with occasional gaps: what a real document looks like
// after a few properties have been added and deleted. A random permutation would
// be a stronger tamper signal than the untouched original.
function makePids(n){
  let next=2; const pids=[];
  for(let i=0;i<n;i++){
    if(i>0&&Math.random()<0.18) next+=1+Math.floor(Math.random()*2);
    pids.push(next++);
  }
  return pids;
}

async function saveFile(){
  if(state.busy||!state.files.length) return;
  setBusy(true,'Building package…');
  await tick();
  try{
    const props=collectCustomProps();

    const createdIso=localToIso($('#dt_created').value);
    const modifiedIso=localToIso($('#dt_modified').value);
    if($('#dt_created').value&&!createdIso) throw new Error('Created date is invalid.');
    if($('#dt_modified').value&&!modifiedIso) throw new Error('Modified date is invalid.');
    if(createdIso&&modifiedIso&&createdIso>modifiedIso) throw new Error('Created is later than Modified — fix the dates first.');
    if($('#dt_printed').value&&!localToIso($('#dt_printed').value)) throw new Error('Last printed date is invalid.');
    if($('#f_revision').value.trim()&&!/^\d+$/.test($('#f_revision').value.trim()))
      throw new Error('Revision must be a whole number.');
    for(const [id,,,label] of APP_FIELDS)
      if(APP_NUMERIC.has(id)&&$('#f_'+id).value!==''&&!/^\d+$/.test($('#f_'+id).value))
        throw new Error(label+' must be a whole number.');

    const core=ensureCoreDoc();
    for(const [id,pfx,tag] of CORE_FIELDS) setVal(core,NS[pfx],tag,$('#f_'+id).value);
    setDate(core,'created',createdIso||toW3C(new Date()));
    setDate(core,'modified',modifiedIso||toW3C(new Date()));
    setVal(core,NS.cp,'lastPrinted',localToIso($('#dt_printed').value),true);
    writePart('docProps/core.xml',core);

    if(state.appDoc||APP_FIELDS.some(([id])=>$('#f_'+id).value.trim()!=='')){
      const app=ensureAppDoc();
      ensureAppScaffold(app);
      for(const [id,,tag] of APP_FIELDS) setVal(app,NS.ep,tag,$('#f_'+id).value.trim(),APP_NUMERIC.has(id));
      writePart('docProps/app.xml',app);
    }

    writeCustomProps(readOptions(),{});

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
    setStatus(`Saved ${(out.length/1024).toFixed(1)} KB → ${a.download}`);
    toast('DOCX saved');
  }catch(e){
    toast(e.message||String(e),true);
  }finally{
    setBusy(false);
  }
}

