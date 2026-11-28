"use strict";
// =====================================================================
// 4. Field grid + custom properties
// =====================================================================
function buildGrid(containerId,fields,docKey){
  const g=$(containerId);
  for(const [id,pfx,tag,labelKey] of fields){
    const wrap=document.createElement('div');
    wrap.className='fld';
    wrap.innerHTML=`<label for="sh-f_${id}" data-i18n="${labelKey}">${esc(I18N.t(labelKey))}</label>`+
      `<input type="text" id="sh-f_${id}" data-doc="${docKey}" data-ns="${NS[pfx]}" data-tag="${esc(tag)}" spellcheck="false" autocomplete="off">`;
    g.appendChild(wrap);
  }
}
buildGrid('#sh-coreGrid',CORE_FIELDS,'core');
buildGrid('#sh-appGrid',APP_FIELDS,'app');
APP_FIELDS.forEach(([id])=>{ if(APP_NUMERIC.has(id)){ const el=$('#sh-f_'+id); el.type='number'; el.min='0'; el.step='1'; } });

const TYPE_KEY={text:'sh.type.text',int:'sh.type.int',decimal:'sh.type.decimal',date:'sh.type.date',bool:'sh.type.bool'};
const TYPE_TAG={text:'lpwstr',int:'i4',decimal:'r8',bool:'bool',date:'filetime'};

function valueInput(type,val){
  if(type==='bool') return `<select class="cpv"><option value="yes"${val==='yes'?' selected':''} data-i18n="sh.bool.yes">${esc(I18N.t('sh.bool.yes'))}</option><option value="no"${val==='no'?' selected':''} data-i18n="sh.bool.no">${esc(I18N.t('sh.bool.no'))}</option></select>`;
  if(type==='date') return `<input type="datetime-local" step="1" class="cpv" value="${esc(val)}">`;
  if(type==='int'||type==='decimal') return `<input type="number"${type==='decimal'?' step="any"':''} class="cpv" value="${esc(val)}">`;
  return `<input type="text" class="cpv" value="${esc(val||'')}" spellcheck="false">`;
}
function addCustomRow(name='',type='text',val=''){
  const tb=$('#sh-customRows');
  const empty=tb.querySelector('.emptyrow');
  if(empty) empty.remove();
  const tr=document.createElement('tr');
  tr.innerHTML=`<td><input class="cpn" data-i18n-placeholder="sh.custom.namePlaceholder" placeholder="${esc(I18N.t('sh.custom.namePlaceholder'))}" value="${esc(name||'')}" spellcheck="false"></td>`+
    `<td><select class="cpt">${['text','int','decimal','date','bool'].map(t=>`<option value="${t}"${t===type?' selected':''} data-i18n="${TYPE_KEY[t]}">${esc(I18N.t(TYPE_KEY[t]))}</option>`).join('')}</select></td>`+
    `<td class="cpvcell">${valueInput(type,val)}</td>`+
    `<td><button class="del" type="button" title="${esc(I18N.t('sh.custom.remove'))}" data-i18n-title="sh.custom.remove" aria-label="${esc(I18N.t('sh.custom.remove'))}" data-i18n-aria-label="sh.custom.remove">✕</button></td>`;
  tr.querySelector('.del').onclick=()=>{ tr.remove(); if(!$('#sh-customRows').children.length) showCustomEmpty(); };
  tr.querySelector('.cpt').onchange=e=>{ tr.querySelector('.cpvcell').innerHTML=valueInput(e.target.value,''); };
  tb.appendChild(tr);
  return tr;
}
$('#sh-addProp').onclick=()=>addCustomRow().querySelector('.cpn').focus();

function renderCustomRows(){
  const tb=$('#sh-customRows');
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
  const tb=$('#sh-customRows');
  if(tb.querySelector('.emptyrow')) return;
  const tr=document.createElement('tr');
  tr.className='emptyrow';
  tr.innerHTML=`<td colspan="4" data-i18n="sh.custom.empty">${esc(I18N.t('sh.custom.empty'))}</td>`;
  tb.appendChild(tr);
}

