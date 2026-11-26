"use strict";
// =====================================================================
// 4. Field grid + custom properties
// =====================================================================
function buildGrid(containerId,fields,docKey){
  const g=$(containerId);
  for(const [id,pfx,tag,label] of fields){
    const wrap=document.createElement('div');
    wrap.className='fld';
    wrap.innerHTML=`<label for="f_${id}">${esc(label)}</label>`+
      `<input type="text" id="f_${id}" data-doc="${docKey}" data-ns="${NS[pfx]}" data-tag="${esc(tag)}" spellcheck="false" autocomplete="off">`;
    g.appendChild(wrap);
  }
}
buildGrid('#coreGrid',CORE_FIELDS,'core');
buildGrid('#appGrid',APP_FIELDS,'app');
APP_FIELDS.forEach(([id])=>{ if(APP_NUMERIC.has(id)){ const el=$('#f_'+id); el.type='number'; el.min='0'; el.step='1'; } });

const TYPE_LABEL={text:'Text',int:'Integer',decimal:'Decimal',date:'Date',bool:'Yes/No'};
const TYPE_TAG={text:'lpwstr',int:'i4',decimal:'r8',bool:'bool',date:'filetime'};

function valueInput(type,val){
  if(type==='bool') return `<select class="cpv"><option value="yes"${val==='yes'?' selected':''}>Yes</option><option value="no"${val==='no'?' selected':''}>No</option></select>`;
  if(type==='date') return `<input type="datetime-local" step="1" class="cpv" value="${esc(val)}">`;
  if(type==='int'||type==='decimal') return `<input type="number"${type==='decimal'?' step="any"':''} class="cpv" value="${esc(val)}">`;
  return `<input type="text" class="cpv" value="${esc(val||'')}" spellcheck="false">`;
}
function addCustomRow(name='',type='text',val=''){
  const tb=$('#customRows');
  const empty=tb.querySelector('.emptyrow');
  if(empty) empty.remove();
  const tr=document.createElement('tr');
  tr.innerHTML=`<td><input class="cpn" placeholder="Property name" value="${esc(name||'')}" spellcheck="false"></td>`+
    `<td><select class="cpt">${['text','int','decimal','date','bool'].map(t=>`<option value="${t}"${t===type?' selected':''}>${TYPE_LABEL[t]}</option>`).join('')}</select></td>`+
    `<td class="cpvcell">${valueInput(type,val)}</td>`+
    `<td><button class="del" type="button" title="Remove property" aria-label="Remove property">✕</button></td>`;
  tr.querySelector('.del').onclick=()=>{ tr.remove(); if(!$('#customRows').children.length) showCustomEmpty(); };
  tr.querySelector('.cpt').onchange=e=>{ tr.querySelector('.cpvcell').innerHTML=valueInput(e.target.value,''); };
  tb.appendChild(tr);
  return tr;
}
$('#addProp').onclick=()=>addCustomRow().querySelector('.cpn').focus();

function renderCustomRows(){
  const tb=$('#customRows');
  tb.innerHTML='';
  if(state.customDoc){
    for(const p of [...state.customDoc.getElementsByTagNameNS(NS.cust,'property')]){
      const child=p.firstElementChild;
      let type='text', val='';
      if(child){
        type={lpwstr:'text',i4:'int',r8:'decimal',bool:'bool',filetime:'date'}[child.localName]||'text';
        val=child.textContent||'';
        if(type==='date') val=isoToLocal(val);
        if(type==='bool') val=(val==='true'||val==='1')?'yes':'no';
      }
      addCustomRow(p.getAttribute('name'),type,val);
    }
  }
  if(!tb.children.length) showCustomEmpty();
}
function showCustomEmpty(){
  const tb=$('#customRows');
  if(tb.querySelector('.emptyrow')) return;
  const tr=document.createElement('tr');
  tr.className='emptyrow';
  tr.innerHTML='<td colspan="4">No custom properties in this file.</td>';
  tb.appendChild(tr);
}

