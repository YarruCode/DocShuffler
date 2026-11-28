// =====================================================================
// 1. ZIP reader / writer — deflate through the platform streams
// =====================================================================
const CRC_TABLE=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
const crc32=data=>{let c=0xFFFFFFFF;for(let i=0;i<data.length;i++)c=CRC_TABLE[(c^data[i])&0xFF]^(c>>>8);return (c^0xFFFFFFFF)>>>0;};

// 1980-01-01 00:00, the placeholder Word for Windows writes into every entry
const WORD_RAW_DATE=33, WORD_RAW_TIME=0;

async function inflateRaw(u8){
  return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
}
async function deflateRaw(u8){
  return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
}

async function unzip(buf){
  const dv=new DataView(buf);
  let eocd=-1;
  for(let i=buf.byteLength-22;i>=0;i--){ if(dv.getUint32(i,true)===0x06054b50){ eocd=i; break; } }
  if(eocd<0) throw new Error(I18N.t('sh.err.zipNoStructure'));
  if(dv.getUint32(eocd+16,true)===0xFFFFFFFF) throw new Error(I18N.t('sh.err.zip64'));
  const count=dv.getUint16(eocd+10,true);
  let cd=dv.getUint32(eocd+16,true);
  const dec=new TextDecoder();
  const files=[];
  let unpacked=0;
  for(let i=0;i<count;i++){
    if(cd+46>buf.byteLength) throw new Error(I18N.t('sh.err.zipDirectory'));
    if(dv.getUint32(cd,true)!==0x02014b50) throw new Error(I18N.t('sh.err.zipDirectory'));
    const flags=dv.getUint16(cd+8,true);
    const method=dv.getUint16(cd+10,true);
    const rawTime=dv.getUint16(cd+12,true), rawDate=dv.getUint16(cd+14,true);
    const csize=dv.getUint32(cd+20,true);
    const nlen=dv.getUint16(cd+28,true), elen=dv.getUint16(cd+30,true), comlen=dv.getUint16(cd+32,true);
    const lho=dv.getUint32(cd+42,true);
    if(cd+46+nlen+elen+comlen>buf.byteLength) throw new Error(I18N.t('sh.err.zipDirectory'));
    if(csize===0xFFFFFFFF||dv.getUint32(cd+24,true)===0xFFFFFFFF||lho===0xFFFFFFFF)
      throw new Error(I18N.t('sh.err.zip64'));
    // a tiny package must not be allowed to inflate to gigabytes
    unpacked+=dv.getUint32(cd+24,true);
    if(unpacked>512*1024*1024) throw new Error(I18N.t('sh.err.expandsTooLarge'));
    const name=dec.decode(new Uint8Array(buf,cd+46,nlen));
    if(flags&1) throw new Error(I18N.t('sh.err.encryptedPart',{name}));
    if(lho+30>buf.byteLength) throw new Error(I18N.t('sh.err.zipDirectory'));
    const lnlen=dv.getUint16(lho+26,true), lelen=dv.getUint16(lho+28,true);
    const start=lho+30+lnlen+lelen;
    if(start<0||start+csize>buf.byteLength) throw new Error(I18N.t('sh.err.zipDirectory'));
    const comp=new Uint8Array(buf,start,csize);
    let data;
    if(method===0) data=comp.slice();
    else if(method===8) data=await inflateRaw(comp);
    else throw new Error(I18N.t('sh.err.method',{name,method}));
    if(crc32(data)!==dv.getUint32(cd+16,true))
      throw new Error(I18N.t('sh.err.crc',{name}));
    files.push({name,data,rawTime,rawDate});
    cd+=46+nlen+elen+comlen;
  }
  return files;
}

// The container is part of the signature: Word for Windows writes the same
// 1980-01-01 placeholder date in every entry, deflates every XML part, marks
// the entries with flag bits 0x0006 and records version-made-by 45.
async function zip(files){
  const enc=new TextEncoder();
  const chunks=[], central=[];
  let offset=0;
  const isText=n=>/\.(xml|rels)$/i.test(n);
  for(const f of files){
    const nb=enc.encode(f.name);
    const crc=crc32(f.data);
    let body=f.data, method=0;
    if(f.data.length){
      const z=await deflateRaw(f.data);
      if(isText(f.name)||z.length<f.data.length){ body=z; method=8; }
    }
    let flags=method===8?0x0006:0;
    if(/[^\x00-\x7F]/.test(f.name)) flags|=0x0800;
    const lh=new DataView(new ArrayBuffer(30));
    lh.setUint32(0,0x04034b50,true); lh.setUint16(4,20,true); lh.setUint16(6,flags,true);
    lh.setUint16(8,method,true); lh.setUint16(10,WORD_RAW_TIME,true); lh.setUint16(12,WORD_RAW_DATE,true);
    lh.setUint32(14,crc,true); lh.setUint32(18,body.length,true); lh.setUint32(22,f.data.length,true);
    lh.setUint16(26,nb.length,true); lh.setUint16(28,0,true);
    chunks.push(new Uint8Array(lh.buffer),nb,body);
    central.push({nb,crc,csize:body.length,usize:f.data.length,method,flags,offset});
    offset+=30+nb.length+body.length;
  }
  const cdStart=offset;
  for(const c of central){
    const cd=new DataView(new ArrayBuffer(46));
    cd.setUint32(0,0x02014b50,true); cd.setUint16(4,45,true); cd.setUint16(6,20,true);
    cd.setUint16(8,c.flags,true); cd.setUint16(10,c.method,true);
    cd.setUint16(12,WORD_RAW_TIME,true); cd.setUint16(14,WORD_RAW_DATE,true);
    cd.setUint32(16,c.crc,true); cd.setUint32(20,c.csize,true); cd.setUint32(24,c.usize,true);
    cd.setUint16(28,c.nb.length,true); cd.setUint32(42,c.offset,true);
    chunks.push(new Uint8Array(cd.buffer),c.nb);
    offset+=46+c.nb.length;
  }
  const eocd=new DataView(new ArrayBuffer(22));
  eocd.setUint32(0,0x06054b50,true);
  eocd.setUint16(8,central.length,true); eocd.setUint16(10,central.length,true);
  eocd.setUint32(12,offset-cdStart,true); eocd.setUint32(16,cdStart,true);
  chunks.push(new Uint8Array(eocd.buffer));
  let total=0; for(const c of chunks) total+=c.length;
  const out=new Uint8Array(total); let p=0;
  for(const c of chunks){ out.set(c,p); p+=c.length; }
  return out;
}
