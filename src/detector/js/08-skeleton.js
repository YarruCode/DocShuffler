const PANDOC_ONLY_USED=new Set(['compact','firstparagraph','tablecaption','imagecaption','captionedfigure','sourcecode','definitionterm','definition','abstracttitle']);
const WORD_BOOKMARK=/^_(?:Toc|Ref|Hlk|Hlt|Int|GoBack|MailEndCompose|ENREF|Mendeley|Bookmark)/i;

function checkConverterSkeleton(pkg){
  const out=[];
  let pandocParas=0; const used=[];
  for(const [id,n] of pkg.usedStyles){
    if(PANDOC_ONLY_USED.has(normStyle(id))){ pandocParas+=n; used.push(`${id}×${n}`); }
  }
  if(pandocParas>=2) out.push(finding('pandoc-styles-in-use','bad',`${pandocParas} paragraph(s) are set in styles only pandoc-style converters create`,
    'Styles such as "Compact", "First Paragraph", "Table Caption", "Source Code" are not part of Word\'s own style set. Paragraphs set in them were produced by a converter (pandoc or a tool built on its reference document), even if the file was later opened and saved in Word.',
    used.slice(0,8).join(', ')));

  const raw=pkg.docRaw;
  const tables=(raw.match(/<w:tblStyle w:val="Table"/g)||[]).length;
  if(tables>0){
    const looks=[...raw.matchAll(/<w:tblLook[^>]*w:val="([0-9A-Fa-f]{4})"/g)].map(m=>m[1].toUpperCase());
    out.push(finding('pandoc-tables','bad',`${tables} table(s) use the converter's "Table" style`,
      'Word\'s own tables use styles such as "Table Grid" or "Table Normal"; a plain style called "Table" with a table-look code of 0020 or 0000 (Word writes 04A0 by default) is how pandoc writes tables.',
      `tblLook values: ${[...new Set(looks)].join(', ')||'(none)'}`));
  }
  const bms=[...raw.matchAll(/<w:bookmarkStart\b[^>]*\bw:name="([^"]+)"/g)].map(m=>m[1]);
  const hashBm=bms.filter(n=>/^_[0-9a-f]{30,}$/.test(n));
  const slugBm=bms.filter(n=>/^_[a-z][a-z0-9-]*$/.test(n)&&!WORD_BOOKMARK.test(n));
  if(hashBm.length) out.push(finding('pandoc-bookmarks-hash','bad',`${hashBm.length} bookmark(s) named like a content hash`,
    'Word names its automatic bookmarks _Toc…, _Ref…, _Hlk… . Underscore plus a 40-character hex string is how pandoc names anchors for tables, figures and citations.',
    hashBm.slice(0,2).join(', ')));
  if(slugBm.length) out.push(finding('pandoc-bookmarks-slug','info',`${slugBm.length} bookmark(s) named like a lower-case heading slug (${slugBm.slice(0,3).join(', ')})`,
    'Pandoc creates one bookmark per heading from its lower-case text ("_introduction"). Word\'s automatic bookmarks use _Toc/_Ref numbers instead.',
    '',true));
  const pics=[...raw.matchAll(/<wp:docPr\b[^>]*\bname="([^"]*)"/g)].map(m=>m[1]);
  if(pics.some(n=>n==='Picture'||/^(?:Picture|Drawing) 0$/.test(n))||/<wp:docPr\b[^>]*\bid="0"/.test(raw)) out.push(finding('picture-name','warn','Picture objects have a name or id that Word never assigns ("Picture", "Picture 0", "Drawing 0" or id 0)',
    'Word numbers inserted pictures from 1 ("Picture 1", "Picture 2", ...) with ids from 1. The bare "Picture" is what pandoc writes, "Picture 0" officegen, "Drawing 0" with id 0 Apache POI.',
    `names: ${[...new Set(pics)].slice(0,4).join(', ')}`,true));

  const app=pkg.appDoc?getVal(pkg.appDoc,NS.ep,'Application'):'';
  if(/^Microsoft Word \d+(\.\d+)+$/.test(app)) out.push(finding('pandoc-app-string','warn',`Application is "${app}", not a string Word itself writes`,
    'Word writes "Microsoft Office Word" in app.xml. A version-numbered "Microsoft Word 12.0.0" is the value stored in pandoc\'s reference document, which every pandoc-made .docx inherits.',
    `Application: ${app}`,true));
  if(pkg.appDoc){
    const REF={Words:83,Characters:475,CharactersWithSpaces:583,Paragraphs:8,Lines:12,TotalTime:6};
    const same=Object.entries(REF).filter(([k,v])=>parseInt(getVal(pkg.appDoc,NS.ep,k),10)===v);
    if(same.length>=4) out.push(finding('pandoc-reference-stats','bad','Document statistics are identical to pandoc\'s reference document',
      'app.xml carries Words/Characters/Paragraphs/TotalTime from the template pandoc starts every conversion from (seen in pandoc 3.13); Word recalculates them on every save, so they match the real text. A template inherited from pandoc output (for example a school or journal template) carries the same figures.',
      same.map(([k,v])=>`${k}=${v}`).join(', ')));
  }
  if(pkg.commentsPart&&pkg.commentsPart.count===0&&pkg.textStats.comments===0) out.push(finding('empty-comments-part','info','Package contains an empty comments part',
    'Word does not write word/comments.xml unless the document has comments; pandoc writes an empty one.','',true));

  // XML written by something other than Word: spaced self-closing tags and a different declaration
  const selfClosing=(raw.match(/<[^<>]*\/>/g)||[]).length, spaced=(raw.match(/ \/>/g)||[]).length;
  const decl=raw.slice(0,120);
  const wordDecl=/^﻿?<\?xml version="1\.0" encoding="UTF-8" standalone="yes"\?>\r\n/.test(decl);
  const spacedStyle=selfClosing>=10&&spaced/selfClosing>0.5;
  if(spacedStyle||!wordDecl) out.push(finding('xml-serializer',containerSeverity(pkg),'word/document.xml is serialised differently from Word',
    'Word writes <?xml version="1.0" encoding="UTF-8" standalone="yes"?> followed by a line break, and self-closing tags without a space ("/>"). Pandoc omits standalone and writes " />"; other libraries differ again. Parts that were re-serialised by a clean-up tool will not show this.',
    `declaration: ${decl.slice(0,70).replace(/\r?\n/g,'⏎')}; " />" tags: ${spaced}/${selfClosing}`,true));
  return out;
}

