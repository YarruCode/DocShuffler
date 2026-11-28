"use strict";
// =====================================================================
// 2. Namespaces, small helpers
// =====================================================================
let ROOT=document.querySelector('#sh-app');      // set by mount()
const $=s=>ROOT.querySelector(s);
const $$=s=>[...ROOT.querySelectorAll(s)];
const enc=new TextEncoder(), dec=new TextDecoder();
const XMLNS_NS='http://www.w3.org/2000/xmlns/';
const XML_NS='http://www.w3.org/XML/1998/namespace';
const W_NS='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const NS={
  cp:'http://schemas.openxmlformats.org/package/2006/metadata/core-properties',
  dc:'http://purl.org/dc/elements/1.1/',
  dcterms:'http://purl.org/dc/terms/',
  xsi:'http://www.w3.org/2001/XMLSchema-instance',
  ep:'http://schemas.openxmlformats.org/officeDocument/2006/extended-properties',
  vt:'http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes',
  cust:'http://schemas.openxmlformats.org/officeDocument/2006/custom-properties',
  rel:'http://schemas.openxmlformats.org/package/2006/relationships',
  ct:'http://schemas.openxmlformats.org/package/2006/content-types'
};
const PREFIX_HINT={[NS.cp]:'cp',[NS.dc]:'dc',[NS.dcterms]:'dcterms',[NS.xsi]:'xsi',[NS.ep]:'',[NS.vt]:'vt',[NS.cust]:'',[NS.rel]:'',[NS.ct]:''};

const CORE_FIELDS=[
  ['title','dc','title','sh.field.title'],
  ['subject','dc','subject','sh.field.subject'],
  ['creator','dc','creator','sh.field.creator'],
  ['keywords','cp','keywords','sh.field.keywords'],
  ['description','dc','description','sh.field.description'],
  ['lastModBy','cp','lastModifiedBy','sh.field.lastModBy'],
  ['revision','cp','revision','sh.field.revision'],
  ['category','cp','category','sh.field.category'],
  ['contentStatus','cp','contentStatus','sh.field.contentStatus'],
  ['language','dc','language','sh.field.language'],
  ['identifier','dc','identifier','sh.field.identifier']
];
const APP_FIELDS=[
  ['application','ep','Application','sh.field.application'],
  ['appVersion','ep','AppVersion','sh.field.appVersion'],
  ['company','ep','Company','sh.field.company'],
  ['manager','ep','Manager','sh.field.manager'],
  ['totalTime','ep','TotalTime','sh.field.totalTime'],
  ['pages','ep','Pages','sh.field.pages'],
  ['words','ep','Words','sh.field.words'],
  ['chars','ep','Characters','sh.field.chars'],
  ['charsSp','ep','CharactersWithSpaces','sh.field.charsSp'],
  ['lines','ep','Lines','sh.field.lines'],
  ['paras','ep','Paragraphs','sh.field.paras']
];
const APP_NUMERIC=new Set(['totalTime','pages','words','chars','charsSp','lines','paras']);

const state={files:[],coreDoc:null,appDoc:null,customDoc:null,fileName:'',origBuf:null,customExisted:false,busy:false,before:null,analysisError:''};

const p2=n=>String(n).padStart(2,'0');
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const rndInt=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
const tick=()=>new Promise(r=>setTimeout(r,16));

function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}

// --- dates -----------------------------------------------------------
// Word timestamps: "2026-09-02T14:45:00Z" (UTC). Files edited by other tools
// may omit the suffix; treat those as UTC too, which is what Word means.
function parseW3Cdt(s){
  if(!s) return null;
  s=String(s).trim();
  if(!s) return null;
  let iso=s;
  if(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d+)?$/.test(s)) iso=s+'Z';
  const d=new Date(iso);
  return isNaN(d)?null:d;
}
function toLocalInput(d){
  if(!(d instanceof Date)||isNaN(d)) return '';
  return `${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
}
function toW3C(d){
  if(!(d instanceof Date)||isNaN(d)) return '';
  return `${d.getUTCFullYear()}-${p2(d.getUTCMonth()+1)}-${p2(d.getUTCDate())}T${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}Z`;
}
const isoToLocal=iso=>{const d=parseW3Cdt(iso);return d?toLocalInput(d):'';};
const localToIso=v=>{if(!v) return '';const d=new Date(v);return isNaN(d)?'':toW3C(d);};
const localToDate=v=>{if(!v) return null;const d=new Date(v);return isNaN(d)?null:d;};

// --- "Word-like" serializer -----------------------------------------
// XMLSerializer reorders attributes, invents <tag></tag> and may drop the
// original prefixes; Word's validators don't care, but readers and diff tools do.
const serializeWordXml=(doc)=>{
  const out=['<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n'];
  const escT=s=>s.replace(/[&<>\r]/g,c=>c==='&'?'&amp;':c==='<'?'&lt;':c==='>'?'&gt;':'&#13;');
  const escA=s=>s.replace(/[&<"\r\n\t]/g,c=>c==='&'?'&amp;':c==='<'?'&lt;':c==='"'?'&quot;':c==='\r'?'&#13;':c==='\n'?'&#10;':'&#9;');
  function walk(n,scope){
    if(n.nodeType===1){
      const q=n.prefix?n.prefix+':'+n.localName:n.localName;
      const local=Object.assign({},scope);
      const main=[];
      for(let i=0;i<n.attributes.length;i++){
        const a=n.attributes[i];
        main.push([a.name,a.value]);
        if(a.namespaceURI===XMLNS_NS||a.name==='xmlns'||a.name.startsWith('xmlns:')){
          local[a.name==='xmlns'?'':a.name.slice(6)]=a.value;
        }
      }
      const extra=[];
      if(n.namespaceURI&&n.namespaceURI!==XMLNS_NS){
        if(n.prefix){
          if(local[n.prefix]!==n.namespaceURI){local[n.prefix]=n.namespaceURI;extra.push(['xmlns:'+n.prefix,n.namespaceURI]);}
        }else if(local['']!==n.namespaceURI){local['']=n.namespaceURI;extra.push(['xmlns',n.namespaceURI]);}
      }
      for(let i=0;i<n.attributes.length;i++){
        const a=n.attributes[i];
        if(a.name==='xmlns'||a.name.startsWith('xmlns:')) continue;
        if(a.prefix&&a.namespaceURI&&a.namespaceURI!==XMLNS_NS&&a.namespaceURI!==XML_NS&&local[a.prefix]!==a.namespaceURI){
          local[a.prefix]=a.namespaceURI;extra.push(['xmlns:'+a.prefix,a.namespaceURI]);
        }
      }
      out.push('<'+q);
      for(const [k,v] of main) out.push(' '+k+'="'+escA(v)+'"');
      for(const [k,v] of extra) out.push(' '+k+'="'+escA(v)+'"');
      if(n.firstChild){
        out.push('>');
        for(let c=n.firstChild;c;c=c.nextSibling) walk(c,local);
        out.push('</'+q+'>');
      }else out.push('/>');
    }else if(n.nodeType===3){
      if(n.nodeValue) out.push(escT(n.nodeValue));
    }else if(n.nodeType===4){
      out.push('<![CDATA['+n.nodeValue.replace(/]]>/g,']]]]><![CDATA[>')+']]>');
    }
  }
  if(doc.documentElement) walk(doc.documentElement,{});
  return out.join('');
};
const serialize=serializeWordXml;

// --- XML DOM helpers -------------------------------------------------
function parseXml(txt){ return new DOMParser().parseFromString(txt,'application/xml'); }
function parseChecked(txt,name){
  const d=parseXml(txt);
  const root=d.documentElement;
  if(!root||root.localName==='parsererror'||d.getElementsByTagName('parsererror').length)
    throw new Error(I18N.t('sh.err.invalidXml',{name}));
  return d;
}
function declaredPrefix(doc,ns){
  const root=doc.documentElement;
  for(const a of root.attributes){
    if(a.name==='xmlns'&&a.value===ns) return '';
    if(a.namespaceURI===XMLNS_NS&&a.localName&&a.value===ns) return a.localName;
  }
  return null;
}
function ensurePrefix(doc,ns,hint){
  const known=declaredPrefix(doc,ns);
  if(known!==null) return known;
  let p=hint||'ns', i=2;
  while(declaredPrefix(doc,ns)===null && doc.documentElement.getAttribute('xmlns:'+p)!==null) p=(hint||'ns')+(i++);
  doc.documentElement.setAttributeNS(XMLNS_NS,'xmlns:'+p,ns);
  return p;
}
function makeEl(doc,ns,tag,hint){
  const p=ensurePrefix(doc,ns,hint);
  return doc.createElementNS(ns,p?p+':'+tag:tag);
}
function getEl(doc,ns,tag){ return doc.getElementsByTagNameNS(ns,tag)[0]||null; }
function getVal(doc,ns,tag){ const e=getEl(doc,ns,tag); return e?e.textContent:''; }
function setVal(doc,ns,tag,val,dropEmpty){
  let e=getEl(doc,ns,tag);
  if(val===''){ if(e&&dropEmpty) e.remove(); else if(e) e.textContent=''; return; }
  if(!e){ e=makeEl(doc,ns,tag,PREFIX_HINT[ns]); doc.documentElement.appendChild(e); }
  e.textContent=val;
}
function setDate(doc,tag,iso){
  let e=getEl(doc,NS.dcterms,tag);
  const p=ensurePrefix(doc,NS.dcterms,'dcterms');
  if(!e){ e=doc.createElementNS(NS.dcterms,p+':'+tag); doc.documentElement.appendChild(e); }
  e.setAttributeNS(NS.xsi,'xsi:type',p+':W3CDTF');
  e.textContent=iso;
}

// --- tiny UI helpers -------------------------------------------------
let toastTimer=null;
function toast(msg,isErr){
  const t=$('#sh-toast');
  t.textContent=msg;
  t.className=isErr?'show err':'show';
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>{t.className='';},isErr?5000:2600);
}
let busyKey='sh.busy.working';
function setBusy(on,key){
  state.busy=!!on;
  const b=$('#sh-busy');
  if(on){
    busyKey=key||'sh.busy.working';
    $('#sh-busyText').textContent=I18N.t(busyKey);
    b.classList.remove('hidden');
  }
  else b.classList.add('hidden');
  $$('#sh-bar button,#sh-scrubBtn,#sh-addProp').forEach(el=>{ el.disabled=!!on; });
}
function rerenderBusy(){ if(state.busy) $('#sh-busyText').textContent=I18N.t(busyKey); }
let statusKey='sh.status.ready', statusVars={};
function setStatus(key,vars){
  statusKey=key;
  statusVars=vars||{};
  $('#sh-status').textContent=I18N.t(statusKey,statusVars);
}
function rerenderStatus(){ $('#sh-status').textContent=I18N.t(statusKey,statusVars); }

