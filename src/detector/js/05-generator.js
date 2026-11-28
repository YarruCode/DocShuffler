function checkGeneratorStyles(pkg){
  const out=[];
  const hits=pkg.styleHits;
  const specific=hits.filter(h=>GEN_SPECIFIC.has(normStyle(h)));
  const styleList=`${hits.slice(0,10).join(', ')}${hits.length>10?'…':''}`;
  const tok=pkg.styleIds.filter(id=>/Tok$/.test(id));
  if(tok.length>=5) out.push(finding('highlight-styles','bad',{
    count: tok.length, sample: tok.slice(0,3).join(', ')
  }));
  if(specific.length){
    out.push(finding('generator-styles','bad',{count: specific.length, styles: styleList}));
  } else if(hits.length>=3){
    out.push(finding('generator-styles-generic','warn',{count: hits.length, styles: styleList},true));
  } else if(hits.length){
    out.push(finding('generator-styles-weak','info',{names: hits.join(', '), styles: styleList},true));
  }
  if(pkg.appDoc){
    const app=getVal(pkg.appDoc,NS.ep,'Application');
    if(!app) out.push(finding('no-application','warn',{},true));
  } else {
    out.push(finding('no-app-xml','warn',{},true));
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
  if(spaces>=2) out.push(finding('latex-spaces','warn',{count: spaces}));
  if(minus>2) out.push(finding('math-minus','info',{count: minus}));
  if(md>=2) out.push(finding('markdown-leftovers',mdInfo.strong>=2?'warn':'info',{
    count: md, kinds: mdInfo.kinds.join(', ')
  }));
  return out;
}

