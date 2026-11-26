"use strict";
// =====================================================================
// 7d. Text-level traces
// =====================================================================
function textChars(doc,o,stats){
  const fix=el=>{
    const s=el.textContent||'';
    let t=s;
    if(o.spaces){
      const m=s.match(FIXED_SPACE_RE);
      if(m){ stats.spaces+=m.length; t=t.replace(FIXED_SPACE_RE,' '); }
    }
    if(o.minus){
      const m=s.match(/\u2212/g);
      if(m){ stats.minus+=m.length; t=t.replace(/\u2212/g,'-'); }
    }
    if(t!==s) el.textContent=t;
  };
  for(const el of doc.getElementsByTagNameNS(W_NS,'t')) fix(el);
  for(const el of doc.getElementsByTagNameNS(MATH_NS,'t')) fix(el);
}

// A citation token usually arrives wrapped in brackets or followed by an
// attribute object, so the whole group has to go: removing only the inner word
// is what leaves the visible "[]" behind.
const CHAT_TOKEN_RE=new RegExp(
  'contentReference\\[\\s*oaicite[^\\]\\n]{0,40}\\]\\s*\\{[^{}\\n]{0,80}\\}'+
  '|contentReference\\[\\s*oaicite[^\\]\\n]{0,40}\\]'+
  '|\\[[^\\]\\n]{0,40}oaicite[^\\]\\n]{0,40}\\]'+
  '|oaicite\\s*:?\\s*\\d*'+
  '|【\\d+:\\d+†[^】]*】',
  'gi');
const LEFT_ATTRIBUTE_RE=/\{\s*index\s*=\s*\d+\s*\}/gi;
const UTM_RE=/[?&](?:amp;)?utm_source=(?:chatgpt\.com|openai)[^\s"'<>)]*/gi;
const CHAT_UI_RE=/^\s*(?:copy code|regenerate response|chatgpt said:|you said:)\s*$/i;
const UNFILLED_RE=/(:\s*|\bby\s+|\s-\s*)(?:undefined(?![a-z])|null(?![a-z])|NaN(?![a-z]))/g;

function removeChatTokens(s){
  let t=s.replace(CHAT_TOKEN_RE,'');
  if(t!==s){
    t=t.replace(LEFT_ATTRIBUTE_RE,'').replace(/\[\s*\]/g,'');
    // deleting a token at the very start of a run leaves its space behind
    if(!/^[ \t]/.test(s)) t=t.replace(/^[ \t]+/,'');
  }
  return t;
}

// Index just past the sentence that starts at `from`, or -1 when the sentence
// does not end inside this string. A dot inside a URL, a decimal or one of a
// few abbreviations is not an end — that is what used to cut
// "…https://example.com/study)." down to "com/study)." .
const ABBREV_RE=/\b(?:e\.g|i\.e|etc|vs|cf|approx|dr|mr|mrs|ms|prof|fig|no|vol|pp|al|inc|ltd|st)\.$/i;
function sentenceEnd(s,from){
  const spans=[];
  const urlRe=/https?:\/\/[^\s<>"')\]]+/gi;
  let m;
  while((m=urlRe.exec(s))){
    let a=m.index, b=a+m[0].length;
    while(b>a&&/[.,;:!?]/.test(s[b-1])) b--;
    spans.push([a,b]);
  }
  const inUrl=i=>spans.some(([a,b])=>i>=a&&i<b);
  const cap=Math.min(s.length,from+400);
  for(let i=from;i<cap;i++){
    const c=s[i];
    if(c!=='.'&&c!=='!'&&c!=='?'&&c!=='…') continue;
    if(inUrl(i)) continue;
    if(c==='.'&&ABBREV_RE.test(s.slice(Math.max(0,i-8),i+1))) continue;
    const next=s[i+1];
    if(next===undefined) return s.length;
    if(next==='\n') return i+1;
    if(/[ \t]/.test(next)) return i+1;
  }
  return -1;
}

// "As an AI language model, …" is assistant boilerplate, not the author's
// prose, so the whole sentence goes — up to a real sentence end. When the
// sentence continues in the next run, the paragraph pass finishes the job.
const AI_PHRASE_RE=/\bas an ai(?: language)? model\b/i;
function stripAiBoilerplate(text,allowOpenEnd){
  const re=/\bas an ai(?: language)? model\b/gi;
  const atStart=/^[ \t]*as an ai(?: language)? model\b/i.test(text);
  let out=text;
  for(let guard=0;guard<6;guard++){
    re.lastIndex=0;
    const m=re.exec(out);
    if(!m) break;
    let end=sentenceEnd(out,m.index);
    if(end<0){
      if(!allowOpenEnd) break;
      end=Math.min(out.length,m.index+400);
    }
    out=out.slice(0,m.index)+out.slice(end);
  }
  if(atStart) out=out.replace(/^[ \t]+/,'');
  return out;
}

function cleanChatText(s,allowOpenEnd){
  let t=removeChatTokens(s);
  t=t.replace(UTM_RE,'');
  t=stripAiBoilerplate(t,!!allowOpenEnd);
  if(t!==s){
    t=t.replace(/[ \t]{2,}/g,' ').replace(/\s+([.,;:!?])/g,'$1');
    // a token that sat behind a label takes the label's dangling colon with it
    t=t.replace(/:[ \t]*$/,'');
  }
  return t.replace(UNFILLED_RE,'$1');
}
function canDropParagraph(p){
  if([...p.getElementsByTagName('*')].some(e=>/^(?:drawing|pict|object|tab|br|sectPr)$/.test(e.localName))) return false;
  return !p.getElementsByTagNameNS(W_NS,'numPr').length;
}
// Invisible characters are junk in every case; the chat-assistant leftovers
// (citation tokens, tracking parameters, interface labels) only on request.
function chatPass(doc,o,stats){
  const touched=new Set();
  for(const t of doc.getElementsByTagNameNS(W_NS,'t')){
    const s=t.textContent||'';
    let v=s.replace(INVISIBLE_RE,'');
    if(v!==s) stats.invisible+=s.length-v.length;
    if(o.chat){
      const u=cleanChatText(v);
      if(u!==v){ stats.chat++; v=u; }
    }
    if(v!==s){
      t.textContent=v;
      const p=paraOf(t);
      if(p) touched.add(p);
    }
  }
  if(!o.chat) return;
  // A phrase or a token split across runs is only visible in the whole
  // paragraph, so anything left after the per-run pass is handled there.
  for(const p of [...doc.getElementsByTagNameNS(W_NS,'p')]){
    const ts=[...p.getElementsByTagNameNS(W_NS,'t')].filter(t=>paraOf(t)===p);
    const joined=ts.map(t=>t.textContent).join('');
    if(!joined.trim()){
      // the paragraph held nothing but the removed token or phrase
      if(touched.has(p)&&canDropParagraph(p)){ p.remove(); stats.chat++; }
      continue;
    }
    CHAT_TOKEN_RE.lastIndex=0;
    if(!CHAT_TOKEN_RE.test(joined)&&!AI_PHRASE_RE.test(joined)&&!CHAT_UI_RE.test(joined)) continue;
    const out=CHAT_UI_RE.test(joined)?'':cleanChatText(joined,true);
    if(out===joined) continue;
    if(!out.trim()){
      if(canDropParagraph(p)){ p.remove(); stats.chat++; }
      continue;
    }
    if(ts[0]) ts[0].textContent=out;
    for(let i=1;i<ts.length;i++) ts[i].textContent='';
    stats.chat++;
  }
}

// --- pasted Markdown / LaTeX -----------------------------------------
const GREEK={alpha:'α',beta:'β',gamma:'γ',delta:'δ',epsilon:'ε',zeta:'ζ',eta:'η',theta:'θ',iota:'ι',kappa:'κ',
  lambda:'λ',mu:'μ',nu:'ν',xi:'ξ',pi:'π',rho:'ρ',sigma:'σ',tau:'τ',upsilon:'υ',phi:'φ',chi:'χ',psi:'ψ',omega:'ω',
  Sigma:'Σ',Delta:'Δ',Omega:'Ω',times:'×',cdot:'·',pm:'±',leq:'≤',geq:'≥',neq:'≠',approx:'≈',infty:'∞',
  partial:'∂',nabla:'∇',sum:'∑',prod:'∏',int:'∫',sqrt:'√'};

function cleanMarkupText(s){
  let t=s;
  t=t.replace(/\{\{[^}]{0,140}\}\}/g,'');
  t=t.replace(/\{%-?[^%]{0,140}%\}/g,'');
  t=t.replace(/\{[#/^][\w. -]{0,60}\}/g,'');
  t=t.replace(/\{#[^}]{0,60}\}/g,'');
  t=t.replace(/\{\.[\w-]{1,40}\}/g,'');
  t=t.replace(/\[@([\w:.-]+)[^\]]{0,200}\]/g,'$1');
  t=t.replace(/\[\^[\w-]{1,40}\]/g,'');
  t=t.replace(/!?\[([^\]\n]{0,200})\]\(([^)\s]{1,600})\)/g,(m,txt,url)=>txt?txt+' ('+url+')':url);
  t=t.replace(/`([^`\n]{1,160})`/g,'$1');
  t=t.replace(/\*\*(?=\S)([^*\n]{1,300})\*\*/g,'$1');
  t=t.replace(/__(?=\S)([^_\n]{1,300})__(?!\w)/g,'$1');
  // Backslashes are ordinary characters in paths and in code; LaTeX is only
  // unwrapped in a line that actually carries LaTeX.
  if(LATEXISH.test(t)){
    // unwrap $...$ while the commands inside still carry their backslash
    t=t.replace(/\$\s*([^$\n]{1,160})\s*\$/g,(m,inner)=>/[\\^_]/.test(inner)?inner:m);
    t=t.replace(/\\(?:textbf|textit|emph|underline|textrm|textsf|texttt|text|mathrm|mathbf|mathit|mbox|hbox|textnormal|section|subsection|subsubsection|caption)\*?\s*\{([^{}]{0,200})\}/g,'$1');
    t=t.replace(/\\frac\s*\{([^{}]{0,80})\}\s*\{([^{}]{0,80})\}/g,'($1)/($2)');
    t=t.replace(/\\(?:begin|end)\s*\{[^{}]{0,40}\}/g,'');
    t=t.replace(/\\(?:cite[tp]?|ref|eqref|label|usepackage|documentclass|item|newpage|includegraphics|hline|footnote)\b\*?/g,'');
    t=t.replace(/\\(?:quad|qquad|,|;|:|!)/g,' ');
    t=t.replace(/\\\(|\\\)|\\\[|\\\]/g,'');
    t=t.replace(/\\([A-Za-z]+)/g,(m,k)=>Object.prototype.hasOwnProperty.call(GREEK,k)?GREEK[k]:'');
    t=t.replace(/\$\s*$/,'').replace(/^\s*\$/,'');
  }
  t=t.replace(/<\/?(?:div|span|br|p|b|i|strong|em|table|thead|tbody|tr|td|th|ul|ol|li|h[1-6]|sup|sub|code|pre|blockquote|a|font|hr|img)\b[^<>]{0,300}\/?>/gi,'');
  t=t.replace(/~{2,}/g,'');
  return t;
}
function cleanMarkupLine(s){
  let t=s;
  t=t.replace(/^\s*#{1,6}\s+/,'');
  t=t.replace(/^\s*```[^\s`]*\s*$/,'');
  t=t.replace(/^\s*```/,'');
  t=t.replace(/^\s*:::\s*\S*\s*$/,'');
  t=t.replace(/^\s*:::\s*/,'');
  t=t.replace(/^\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/,'');
  // A single pair of bars is more often an absolute value than a table row,
  // so only a line with two or more cell separators is unwrapped.
  if(/^\|.*\|\s*$/.test(t)&&(t.match(/\|/g)||[]).length>=3){
    t=t.replace(/^\s*\|/,'').replace(/\|\s*$/,'').replace(/\s*\|\s*/g,'   ').replace(/^\s+/,'').replace(/\s+$/,'');
  }
  return t;
}
const MARKUP_GATE=/[*_`#|<>\\$\[\]{}~]/;
const LATEXISH=/\\(?:begin|end|frac|textbf|textit|emph|mathrm|mathbf|sqrt|alpha|beta|gamma|delta|theta|lambda|mu|pi|sigma|omega|times|cdot|pm|leq|geq|neq|approx|infty|sum|prod|int|partial|nabla)\b|\$[^$\n]{0,160}[\\^_][^$\n]{0,160}\$/;
function markupPass(doc,stats){
  for(const p of [...doc.getElementsByTagNameNS(W_NS,'p')]){
    const ts=[...p.getElementsByTagNameNS(W_NS,'t')].filter(t=>paraOf(t)===p);
    if(!ts.length) continue;
    const joined=ts.map(t=>t.textContent).join('');
    if(!joined||!MARKUP_GATE.test(joined)) continue;
    let changed=false;
    for(const t of ts){
      const v=cleanMarkupText(t.textContent||'');
      if(v!==t.textContent){ t.textContent=v; changed=true; }
    }
    const line=ts.map(t=>t.textContent).join('');
    const out=cleanMarkupLine(line);
    if(out!==line){
      if(!out.trim()){
        if(canDropParagraph(p)){ p.remove(); stats.markup++; continue; }
      }
      if(ts[0]) ts[0].textContent=out;
      for(let i=1;i<ts.length;i++) ts[i].textContent='';
      changed=true;
    }
    if(changed) stats.markup++;
  }
}

// --- pictures, alt text, bookmarks -----------------------------------
function clearAltText(doc){
  const ALT=new Set(['docPr','cNvPr','shape','imagedata','OLEObject']);
  let n=0;
  for(const el of doc.getElementsByTagName('*')){
    if(!ALT.has(el.localName)) continue;
    for(const name of ['descr','title','alt']){
      if(el.hasAttribute(name)){ el.removeAttribute(name); n++; }
    }
  }
  return n;
}
function normalizePictures(doc,ctx,stats){
  for(const el of doc.getElementsByTagName('*')){
    if(el.localName!=='docPr') continue;
    ctx.picSeq++;
    const nm='Picture '+ctx.picSeq;
    if(el.getAttribute('name')!==nm){ el.setAttribute('name',nm); stats.pictures++; }
    if(el.getAttribute('id')!==String(ctx.picSeq)) el.setAttribute('id',String(ctx.picSeq));
  }
}
function renameBookmarks(doc,q,stats){
  const map=new Map();
  const fresh=()=>'_Toc'+String(100000000+Math.floor(Math.random()*899999999));
  for(const el of doc.getElementsByTagName('*')){
    if(el.localName!=='bookmarkStart') continue;
    const nm=el.getAttributeNS(W_NS,'name')||el.getAttribute('w:name')||'';
    if(!nm) continue;
    const hash=/^_[0-9a-f]{30,}$/.test(nm);
    const slug=/^_[a-z][a-z0-9-]*$/.test(nm)&&!WORD_BOOKMARK.test(nm);
    if(!hash&&!slug) continue;
    let to=fresh();
    while(map.has(to)||mapHasValue(map,to)) to=fresh();
    map.set(nm,to);
    el.setAttributeNS(W_NS,q+'name',to);
    stats.bookmarks++;
  }
  if(!map.size) return;
  for(const el of doc.getElementsByTagName('*')){
    for(const a of [...el.attributes]){
      if(a.localName==='anchor'&&map.has(a.value)) a.value=map.get(a.value);
    }
    if(el.localName==='instrText'&&el.textContent){
      let t=el.textContent, ch=false;
      for(const [from,to] of map) if(t.includes(from)){ t=t.split(from).join(to); ch=true; }
      if(ch) el.textContent=t;
    }
  }
}
const mapHasValue=(m,v)=>{ for(const x of m.values()) if(x===v) return true; return false; };

// --- embedded HTML/MHTML chunks (altChunk) ---------------------------
// html-docx-js and similar libraries put the whole page into an embedded
// MHTML part and let Word import it on open. That is not Word content, so the
// html is unwrapped into ordinary paragraphs and the part is dropped.
const R_NS='http://schemas.openxmlformats.org/officeDocument/2006/relationships';

function decodeQuotedPrintable(s){
  return s.replace(/=\r?\n/g,'').replace(/=([0-9A-Fa-f]{2})/g,(m,h)=>String.fromCharCode(parseInt(h,16)));
}
function htmlToLines(html){
  let t=html.replace(/<[^>]*\b(?:script|style)\b[^>]*>[\s\S]*?<\/\s*(?:script|style)\s*>/gi,'');
  t=t.replace(/<\s*br\s*\/?>/gi,'\n');
  t=t.replace(/<\s*\/\s*(?:p|div|h[1-6]|li|tr|table|blockquote|pre|ul|ol|section|article|header|footer)\s*>/gi,'\n');
  t=t.replace(/<\/(?:td|th)>/gi,' ');
  t=t.replace(/<[^>]+>/g,'');
  t=t.replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/&quot;/gi,'"')
    .replace(/&#(\d+);/g,(m,d)=>String.fromCharCode(+d))
    .replace(/&#x([0-9a-f]+);/gi,(m,h)=>String.fromCharCode(parseInt(h,16)));
  return t.split(/\r?\n/).map(s=>s.replace(/[ \t]+/g,' ').trim()).filter(s=>s.length);
}
function chunkToHtml(part){
  const txt=dec.decode(part.data);
  if(/\.(?:html?|xhtml)$/i.test(part.name)) return txt;
  // multipart MHTML: take the text/html body
  const boundary=/boundary="?([^";\r\n]+)"?/i.exec(txt);
  if(!boundary) return null;
  const parts=txt.split('--'+boundary[1]);
  for(const raw of parts){
    const sep=raw.search(/\r?\n\r?\n/);
    if(sep<0) continue;
    const head=raw.slice(0,sep), body=raw.slice(sep).replace(/^\r?\n\r?\n/,'');
    if(!/content-type:\s*text\/html/i.test(head)) continue;
    if(/content-transfer-encoding:\s*quoted-printable/i.test(head)) return decodeQuotedPrintable(body);
    if(/content-transfer-encoding:\s*base64/i.test(head)){
      try{ return dec.decode(Uint8Array.from(atob(body.replace(/\s+/g,'')),c=>c.charCodeAt(0))); }catch(e){ return null; }
    }
    return body;
  }
  return null;
}
function inlineAltChunks(doc,q,stats){
  const chunks=[...doc.getElementsByTagNameNS(W_NS,'altChunk')];
  if(!chunks.length) return;
  const relsPart=findPart('word/_rels/document.xml.rels');
  const rels=relsPart?[...dec.decode(relsPart.data).matchAll(/<Relationship\b[^>]*>/g)].map(m=>m[0]):[];
  const targetOf=id=>{
    for(const r of rels){
      const im=/Id="([^"]+)"/.exec(r);
      if(!im||im[1]!==id) continue;
      return (/Target="([^"]*)"/.exec(r)||[])[1]||null;
    }
    return null;
  };
  for(const ch of chunks){
    const rid=ch.getAttributeNS(R_NS,'id')||ch.getAttribute('r:id')||'';
    const target=targetOf(rid);
    const name=target?(target.startsWith('/')?target.slice(1):'word/'+target.replace(/^\.\//,'')):null;
    const part=name?findPart(name):null;
    const html=part?chunkToHtml(part):null;
    const lines=html?htmlToLines(html):[];
    if(!lines.length) continue;
    for(const line of lines){
      const p=doc.createElementNS(W_NS,q+'p');
      const r=doc.createElementNS(W_NS,q+'r');
      const t=doc.createElementNS(W_NS,q+'t');
      t.textContent=line;
      r.appendChild(t); p.appendChild(r);
      ch.parentNode.insertBefore(p,ch);
    }
    ch.remove();
    stats.altChunks++;
    if(name&&removePartAndRefs(name)) stats.removed.push(name);
  }
}

// --- structural clean-ups --------------------------------------------
function prunePreserve(doc,stats){
  for(const t of doc.getElementsByTagNameNS(W_NS,'t')){
    if(!t.hasAttributeNS(XML_NS,'space')) continue;
    const v=t.textContent||'';
    if(v!==''&&!/^\s|\s$|\s\s|[\t\n]/.test(v)){ t.removeAttributeNS(XML_NS,'space'); stats.preserve++; }
  }
}
function fixToggles(doc,q,stats){
  for(const ln of ['b','i','strike','caps']){
    for(const el of doc.getElementsByTagNameNS(W_NS,ln)){
      const v=el.getAttributeNS(W_NS,'val');
      if(v&&/^on$/i.test(v)){ el.setAttributeNS(W_NS,q+'val','1'); stats.toggles++; }
    }
  }
}
function ensureSectPr(doc,q,stats){
  const body=doc.getElementsByTagNameNS(W_NS,'body')[0];
  if(!body) return;
  if([...body.children].some(c=>c.localName==='sectPr')) return;
  const sp=doc.createElementNS(W_NS,q+'sectPr');
  const add=(name,attrs)=>{
    const e=doc.createElementNS(W_NS,q+name);
    for(const k of Object.keys(attrs)) e.setAttributeNS(W_NS,q+k,String(attrs[k]));
    sp.appendChild(e);
  };
  add('pgSz',{w:11906,h:16838});
  add('pgMar',{top:1134,right:850,bottom:1134,left:1701,header:708,footer:708,gutter:0});
  add('cols',{space:708});
  add('docGrid',{linePitch:360});
  body.appendChild(sp);
  stats.sectPr++;
}

// --- revision acceptance (tracked changes, comments) -----------------
const REV_MARKERS=new Set([
  'rPrChange','pPrChange','tblPrChange','trPrChange','tcPrChange','sectPrChange',
  'numberingChange','tblGridChange','cellIns','cellDel','cellMerge',
  'customXmlInsRangeStart','customXmlInsRangeEnd','customXmlDelRangeStart','customXmlDelRangeEnd',
  'customXmlMoveFromRangeStart','customXmlMoveFromRangeEnd','customXmlMoveToRangeStart','customXmlMoveToRangeEnd',
  'moveFromRangeStart','moveFromRangeEnd','moveToRangeStart','moveToRangeEnd'
]);
const DROP_WITH_CONTENT=new Set(['del','moveFrom']);
const UNWRAP=new Set(['ins','moveTo']);
const COMMENT_MARKS=new Set(['commentRangeStart','commentRangeEnd','commentReference']);

function acceptRevisions(doc,stats){
  const all=[...doc.getElementsByTagName('*')];
  const root=doc.documentElement;
  for(const tr of [...doc.getElementsByTagNameNS(W_NS,'tr')]){
    if(!root.contains(tr)) continue;
    const trPr=[...tr.children].find(c=>c.localName==='trPr');
    if(trPr&&[...trPr.children].some(c=>c.localName==='del')){ tr.remove(); stats.deletions++; }
  }
  for(const el of all){
    if(el.namespaceURI!==W_NS) continue;
    if(!root.contains(el)) continue;
    const ln=el.localName;
    if(UNWRAP.has(ln)){
      stats[ln==='ins'?'insertions':'moves']++;
      const parent=el.parentNode;
      while(el.firstChild) parent.insertBefore(el.firstChild,el);
      parent.removeChild(el);
    }else if(DROP_WITH_CONTENT.has(ln)){
      stats[ln==='del'?'deletions':'moves']++;
      el.remove();
    }else if(COMMENT_MARKS.has(ln)){
      stats.comments++;
      el.remove();
    }else if(REV_MARKERS.has(ln)){
      stats.formatChanges++;
      el.remove();
    }
  }
  for(const r of [...doc.getElementsByTagNameNS(W_NS,'r')]){
    if(!root.contains(r)) continue;
    let keeps=false;
    for(const c of r.childNodes){
      if(c.nodeType===1&&c.localName!=='rPr'){ keeps=true; break; }
      if(c.nodeType===3&&c.nodeValue.trim()){ keeps=true; break; }
    }
    if(!keeps) r.remove();
  }
  for(const rPr of [...doc.getElementsByTagNameNS(W_NS,'rPr')]){
    if(root.contains(rPr)&&!rPr.firstElementChild&&!(rPr.textContent||'').trim()) rPr.remove();
  }
}

