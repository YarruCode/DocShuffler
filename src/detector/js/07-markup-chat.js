const MARKUP_PATTERNS=[
  ['bold',/(?<![\w*])\*\*(?=\S)[^*\n]+(?<=\S)\*\*(?![\w*])/],['heading',/^#{1,6}\s+\S/],['pipe-table',/^\|.+\|\s*$/],
  ['table-rule',/^\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/],['code-fence',/^```/],
  ['inline-code',/`[^`\n]{1,60}`/],['md-link',/!?\[[^\]\n]*\]\([^)\s]+\)/],
  ['attribute',/\{#[\w:.-]+[^}]*\}|\{\.[\w-]+\}/],['pandoc-cite',/\[@[\w:-]+[^\]]*\]/],
  ['footnote-ref',/\[\^[\w-]+\]/],['fenced-div',/^:::/],
  ['template-tag',/\{\{[^}]{1,80}\}\}|\{%-?[^%]{1,80}%\}|\{[#\/^][\w. ]{1,40}\}/],
  ['html-tag',/<\/?(?:div|span|br|p|b|i|strong|em|table|tr|td|ul|li|h[1-6])\b[^>]*>/i],
  ['latex-command',/\\(?:begin|end|textbf|textit|emph|cite[tp]?|ref|label|frac|section|subsection|usepackage|documentclass|item|newpage|includegraphics|hline|caption|footnote|mathbf|mathrm|sqrt)\b/],
  ['latex-math',/\$[^$\n]{1,80}\\[A-Za-z]+[^$\n]*\$|\\\(.+?\\\)|\\\[.+?\\\]/]
];
// Kinds that code, maths and quoted markup in an honest essay rarely produce; the rest (# comments, |x|, \frac, <div>) are weak
const STRONG_MARKUP=new Set(['template-tag','bold','table-rule','code-fence','md-link','attribute','pandoc-cite','footnote-ref','fenced-div']);
function markupLeftovers(text){
  const kinds=new Map();
  let count=0, strong=0;
  for(const raw of text.split('\n')){
    const line=raw.slice(0,5000);
    let hit=false, hitStrong=false;
    for(const [k,re] of MARKUP_PATTERNS) if(re.test(line)){ kinds.set(k,(kinds.get(k)||0)+1); hit=true; if(STRONG_MARKUP.has(k)) hitStrong=true; }
    if(hit) count++;
    if(hitStrong) strong++;
  }
  return {count,strong,kinds:[...kinds].sort((a,b)=>b[1]-a[1]).slice(0,6).map(([k,n])=>`${k}×${n}`)};
}

// Chat-assistant artifacts: citation placeholders and tracking parameters that survive copy-paste
const AI_ARTIFACT_RE=/oaicite|contentReference\[|【\d+:\d+†[^】]*】|\bturn\d+(?:search|view|news|image)\d+\b/i;
const UTM_RE=/utm_source=(?:chatgpt\.com|openai)/i;
const AI_PHRASE_RES=[/\bas an ai (?:language )?model\b/i,/^(?:chatgpt said|you said)\s*:/im,/\bregenerate response\b/i,/^copy code$/im];
const INVISIBLE_RE=/[­​⁠﻿‪-‮⁦-⁩⁢-⁤]/g;

function checkChatArtifacts(pkg){
  const out=[];
  const lines=pkg.bodyText.split('\n');
  const hits=[];
  for(const l of lines) if(AI_ARTIFACT_RE.test(l)) hits.push(l.trim().slice(0,70));
  for(const t of pkg.relTargets) if(AI_ARTIFACT_RE.test(t)) hits.push('link: '+t.slice(0,70));
  if(hits.length) out.push(finding('chat-artifacts','bad',{count: hits.length, list: hits.slice(0,3).join(' | ')}));
  const utm=[];
  for(const l of lines) if(UTM_RE.test(l)) utm.push(l.trim().slice(0,70));
  for(const t of pkg.relTargets) if(UTM_RE.test(t)) utm.push('link: '+t.slice(0,70));
  if(utm.length) out.push(finding('chat-link-params','warn',{count: utm.length, list: utm.slice(0,2).join(' | ')},true));
  const phrases=lines.filter(l=>AI_PHRASE_RES.some(re=>re.test(l)));
  if(phrases.length) out.push(finding('chat-phrases','warn',{
    count: phrases.length, list: phrases.slice(0,2).map(s=>s.trim().slice(0,70)).join(' | ')
  }));
  const inv=(pkg.bodyText.match(INVISIBLE_RE)||[]).length;
  if(inv>=3) out.push(finding('invisible-chars','warn',{count: inv},true));
  return out;
}

// Pandoc (and tools built on its reference.docx) leave a recognisable skeleton in the XML itself
