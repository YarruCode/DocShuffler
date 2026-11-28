const PANDOC_ONLY_USED=new Set(['compact','firstparagraph','tablecaption','imagecaption','captionedfigure','sourcecode','definitionterm','definition','abstracttitle']);
const WORD_BOOKMARK=/^_(?:Toc|Ref|Hlk|Hlt|Int|GoBack|MailEndCompose|ENREF|Mendeley|Bookmark)/i;

function checkConverterSkeleton(pkg){
  const out=[];
  let pandocParas=0; const used=[];
  for(const [id,n] of pkg.usedStyles){
    if(PANDOC_ONLY_USED.has(normStyle(id))){ pandocParas+=n; used.push(`${id}×${n}`); }
  }
  if(pandocParas>=2) out.push(finding('pandoc-styles-in-use','bad',
    {count:pandocParas,used:used.slice(0,8).join(', ')}));

  const raw=pkg.docRaw;
  const tables=(raw.match(/<w:tblStyle w:val="Table"/g)||[]).length;
  if(tables>0){
    const looks=[...raw.matchAll(/<w:tblLook[^>]*w:val="([0-9A-Fa-f]{4})"/g)].map(m=>m[1].toUpperCase());
    out.push(finding('pandoc-tables','bad',
      {count:tables,looks:[...new Set(looks)].join(', ')||'(none)'}));
  }
  const bms=[...raw.matchAll(/<w:bookmarkStart\b[^>]*\bw:name="([^"]+)"/g)].map(m=>m[1]);
  const hashBm=bms.filter(n=>/^_[0-9a-f]{30,}$/.test(n));
  const slugBm=bms.filter(n=>/^_[a-z][a-z0-9-]*$/.test(n)&&!WORD_BOOKMARK.test(n));
  if(hashBm.length) out.push(finding('pandoc-bookmarks-hash','bad',
    {count:hashBm.length,names:hashBm.slice(0,2).join(', ')}));
  if(slugBm.length) out.push(finding('pandoc-bookmarks-slug','info',
    {count:slugBm.length,examples:slugBm.slice(0,3).join(', ')},true));
  const pics=[...raw.matchAll(/<wp:docPr\b[^>]*\bname="([^"]*)"/g)].map(m=>m[1]);
  if(pics.some(n=>n==='Picture'||/^(?:Picture|Drawing) 0$/.test(n))||/<wp:docPr\b[^>]*\bid="0"/.test(raw)) out.push(finding('picture-name','warn',
    {names:[...new Set(pics)].slice(0,4).join(', ')},true));

  const app=pkg.appDoc?getVal(pkg.appDoc,NS.ep,'Application'):'';
  if(/^Microsoft Word \d+(\.\d+)+$/.test(app)) out.push(finding('pandoc-app-string','warn',{app},true));
  if(pkg.appDoc){
    const REF={Words:83,Characters:475,CharactersWithSpaces:583,Paragraphs:8,Lines:12,TotalTime:6};
    const same=Object.entries(REF).filter(([k,v])=>parseInt(getVal(pkg.appDoc,NS.ep,k),10)===v);
    if(same.length>=4) out.push(finding('pandoc-reference-stats','bad',
      {stats:same.map(([k,v])=>`${k}=${v}`).join(', ')}));
  }
  if(pkg.commentsPart&&pkg.commentsPart.count===0&&pkg.textStats.comments===0) out.push(finding('empty-comments-part','info',{},true));

  // XML written by something other than Word: spaced self-closing tags and a different declaration
  const selfClosing=(raw.match(/<[^<>]*\/>/g)||[]).length, spaced=(raw.match(/ \/>/g)||[]).length;
  const decl=raw.slice(0,120);
  const wordDecl=/^﻿?<\?xml version="1\.0" encoding="UTF-8" standalone="yes"\?>\r\n/.test(decl);
  const spacedStyle=selfClosing>=10&&spaced/selfClosing>0.5;
  if(spacedStyle||!wordDecl) out.push(finding('xml-serializer',containerSeverity(pkg),
    {decl:decl.slice(0,70).replace(/\r?\n/g,'⏎'),spaced,total:selfClosing},true));
  return out;
}

