function checkGeneratorStyles(pkg){
  const out=[];
  const hits=pkg.styleHits;
  const specific=hits.filter(h=>GEN_SPECIFIC.has(normStyle(h)));
  const evidence=`matched styles: ${hits.slice(0,10).join(', ')}${hits.length>10?'…':''}`;
  const tok=pkg.styleIds.filter(id=>/Tok$/.test(id));
  if(tok.length>=5) out.push(finding('highlight-styles','bad',`${tok.length} syntax-highlighting styles (${tok.slice(0,3).join(', ')}...) are defined`,
    'Pandoc\'s reference document defines a full set of source-code colouring styles named ...Tok. Word has no such styles, so a file containing them went through pandoc (or was made from a template that did, such as a school or journal template), whether or not it contains any code.',
    `style ids ending in "Tok": ${tok.length}`));
  if(specific.length){
    out.push(finding('generator-styles','bad',`${specific.length} style name(s) specific to a document converter`,
      'Pandoc and LaTeX-to-Word pipelines emit style names ("Compact", "First Paragraph", "Source Code", "Image Caption", ...) that Word does not create on its own. Their presence means the .docx passed through such a converter at some point, whatever it looks like now.',
      evidence));
  } else if(hits.length>=3){
    out.push(finding('generator-styles-generic','warn',`${hits.length} style names common to document converters`,
      'None of these is converter-only (Word has "Body Text", "Table", ... built in), but several together match the default style set of pandoc-style exports.',
      evidence,true));
  } else if(hits.length){
    out.push(finding('generator-styles-weak','info',`Style name(s) also used by converters: ${hits.join(', ')}`,
      'These are built-in Word styles that converters also emit; on their own they prove nothing.',evidence,true));
  }
  if(pkg.appDoc){
    const app=getVal(pkg.appDoc,NS.ep,'Application');
    if(!app) out.push(finding('no-application','warn','docProps/app.xml has no Application name',
      'Word always records its own name here. A missing value — while not proof by itself, since some libraries copy a Word-made template that still carries this field — is consistent with a non-Word writer.',
      'Application: (empty)',true));
  } else {
    out.push(finding('no-app-xml','warn','Package has no docProps/app.xml at all',
      'Word always writes this part. Its complete absence is consistent with a package assembled by a script rather than saved from Word — though some converters add a blank one, so check the other findings too.',
      '',true));
  }
  return out;
}

function checkTextArtifacts(pkg){
  const out=[];
  const t=pkg.bodyText;
  const SP=/[  -   　]/g;
  // U+00A0 / U+202F are excluded: Word autocorrect, Ctrl+Shift+Space and French/Russian typography produce them
  const spaces=(t.match(SP)||[]).length-(t.match(/[  ]/g)||[]).length;
  const minus=(t.match(/−/g)||[]).length;
  const mdInfo=markupLeftovers(t), md=mdInfo.count;
  if(spaces>=2) out.push(finding('latex-spaces','warn',`${spaces} fixed-width Unicode space character(s) (U+2000 to U+200A, U+205F, U+3000) in the body text`,
    'These typographic spaces are what LaTeX and many PDF/Markdown-to-Word converters emit in place of a plain space (pandoc turns a LaTeX thin space \\, into U+2006); typing in Word rarely produces them, but pasting from a web page or PDF can.',
    `occurrences: ${spaces}`));
  if(minus>2) out.push(finding('math-minus','info',`${minus} mathematical minus sign(s) (U+2212) in the body text`,
    'This is the Unicode minus used by LaTeX/MathML-derived content and by some AI-generated math notation, as opposed to the plain hyphen a keyboard produces. It also arrives with text copied from web pages and PDFs.',
    `occurrences: ${minus}`));
  if(md>=2) out.push(finding('markdown-leftovers',mdInfo.strong>=2?'warn':'info',`${md} paragraph(s) contain unconverted markup: ${mdInfo.kinds.join(', ')}`,
    'Markup left as literal characters in the paragraph text (Markdown bold/headings/tables/code/links, pandoc citations and attributes, LaTeX commands, HTML tags) — rather than as real Word formatting/styles — suggest the text was written as Markdown (a common output format of AI chat tools) and pasted in without conversion. A person can also type these deliberately.',
    `matching paragraphs: ${md}`));
  return out;
}

