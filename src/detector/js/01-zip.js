// =====================================================================
// 1. ZIP reader — deflate through platform streams, keeping raw header
//    fields the forensic checks need (not just the decompressed bytes).
// =====================================================================
const CRC_TABLE=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
const crc32=data=>{let c=0xFFFFFFFF;for(let i=0;i<data.length;i++)c=CRC_TABLE[(c^data[i])&0xFF]^(c>>>8);return (c^0xFFFFFFFF)>>>0;};

async function inflateRaw(u8){
  return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
}

function dosToDate(rawDate,rawTime){
  const year=1980+(rawDate>>9), month=((rawDate>>5)&0xF)-1, day=rawDate&0x1F;
  const hour=rawTime>>11, min=(rawTime>>5)&0x3F, sec=(rawTime&0x1F)*2;
  return new Date(year,month,day,hour,min,sec);
}

async function unzip(buf){
  const dv=new DataView(buf);
  let eocd=-1;
  for(let i=buf.byteLength-22;i>=0;i--){ if(dv.getUint32(i,true)===0x06054b50){ eocd=i; break; } }
  if(eocd<0) throw new Error(I18N.t('dt.err.zipNoStructure'));
  if(dv.getUint32(eocd+16,true)===0xFFFFFFFF) throw new Error(I18N.t('dt.err.zip64'));
  const count=dv.getUint16(eocd+10,true);
  let cd=dv.getUint32(eocd+16,true);
  const dec=new TextDecoder();
  const files=[];
  const damaged=()=>new Error(I18N.t('dt.err.badHeader'));
  const len=buf.byteLength;
  let uncompressedTotal=0;
  for(let i=0;i<count;i++){
    if(cd+46>len||dv.getUint32(cd,true)!==0x02014b50) throw new Error(I18N.t('dt.err.zipDirectory'));
    const versionMadeBy=dv.getUint16(cd+4,true);
    const flags=dv.getUint16(cd+8,true);
    const method=dv.getUint16(cd+10,true);
    const rawTime=dv.getUint16(cd+12,true), rawDate=dv.getUint16(cd+14,true);
    const csize=dv.getUint32(cd+20,true);
    const usize=dv.getUint32(cd+24,true);
    const nlen=dv.getUint16(cd+28,true), elen=dv.getUint16(cd+30,true), comlen=dv.getUint16(cd+32,true);
    const lho=dv.getUint32(cd+42,true);
    if(cd+46+nlen>len||lho+30>len) throw damaged();
    if(cd+46+nlen+elen+comlen>len) throw damaged();
    if(csize===0xFFFFFFFF||usize===0xFFFFFFFF||lho===0xFFFFFFFF) throw new Error(I18N.t('dt.err.zip64'));
    const name=dec.decode(new Uint8Array(buf,cd+46,nlen));
    if(flags&1) throw new Error(I18N.t('dt.err.encryptedPart',{name}));
    uncompressedTotal+=usize;
    if(uncompressedTotal>512*1024*1024) throw new Error(I18N.t('dt.err.expandsTooLarge'));
    const lhoVersion=dv.getUint16(lho+4,true);
    const lhoFlags=dv.getUint16(lho+6,true);
    const lnlen=dv.getUint16(lho+26,true), lelen=dv.getUint16(lho+28,true);
    const start=lho+30+lnlen+lelen;
    if(start+csize>len) throw damaged();
    const comp=new Uint8Array(buf,start,csize);
    let data;
    if(method===0) data=comp.slice();
    else if(method===8) data=await inflateRaw(comp);
    else throw new Error(I18N.t('dt.err.method',{name,method}));
    const crcOk=crc32(data)===dv.getUint32(cd+16,true);
    const lhoCrc=dv.getUint32(lho+14,true);
    files.push({name,data,rawTime,rawDate,date:dosToDate(rawDate,rawTime),
      cdFlags:flags,cdVersionMadeBy:versionMadeBy,method,
      lhoVersion,lhoFlags,lhoExtraLen:lelen,order:i,crcOk,lhoCrc});
    cd+=46+nlen+elen+comlen;
  }
  return files;
}

