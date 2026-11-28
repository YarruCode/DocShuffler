"use strict";
// =====================================================================
// Format sniffing by magic number — no DOM, no messages.
// The pages map the returned code to localized text themselves.
// =====================================================================
function sniffStartsBytes(b,at,s){
  if(at+s.length>b.length) return false;
  for(let i=0;i<s.length;i++) if(b[at+i]!==s.charCodeAt(i)) return false;
  return true;
}
// Word stores a password-protected .docx and an old .doc in the same OLE2
// container, so the marker has to be searched inside the buffer.
function sniffUtf16Has(b,s){
  const pat=[];
  for(const ch of s) pat.push(ch.charCodeAt(0)&0xFF,ch.charCodeAt(0)>>8);
  for(let i=0;i+pat.length<=b.length;i++){
    if(b[i]!==pat[0]) continue;
    let ok=true;
    for(let j=1;j<pat.length;j++) if(b[i+j]!==pat[j]){ ok=false; break; }
    if(ok) return true;
  }
  return false;
}
// Returns one of: 'empty' | 'zip' | 'encrypted' | 'ole' | 'rtf' | 'mhtml' | 'html' | 'pdf' | 'unknown'
function sniffKind(bytes){
  const b=bytes, n=b.length;
  if(!n) return 'empty';
  if(b[0]===0x50&&b[1]===0x4B&&((b[2]===0x03&&b[3]===0x04)||(b[2]===0x05&&b[3]===0x06)||(b[2]===0x07&&b[3]===0x08)))
    return 'zip';
  if(n>=8&&b[0]===0xD0&&b[1]===0xCF&&b[2]===0x11&&b[3]===0xE0&&b[4]===0xA1&&b[5]===0xB1&&b[6]===0x1A&&b[7]===0xE1)
    return sniffUtf16Has(b,'EncryptedPackage')?'encrypted':'ole';
  let i=0;
  if(n>=3&&b[0]===0xEF&&b[1]===0xBB&&b[2]===0xBF) i=3;
  while(i<n&&(b[i]===0x20||b[i]===0x09||b[i]===0x0A||b[i]===0x0D)) i++;
  if(sniffStartsBytes(b,i,'{\\rtf')) return 'rtf';
  if(sniffStartsBytes(b,i,'%PDF-')) return 'pdf';
  const head=new TextDecoder('utf-8').decode(b.subarray(0,Math.min(n,1024)));
  if(/MIME-Version:/i.test(head)&&/multipart\/related/i.test(head)) return 'mhtml';
  if(b[i]===0x3C&&/<(!doctype\s+html|html|head|body)\b/i.test(head)) return 'html';
  return 'unknown';
}
