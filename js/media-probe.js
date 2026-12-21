// Inspect raster headers before asking Chromium to allocate decoded pixels.
// This deliberately does not attempt to decode image/video content.
const StudioMedia=(()=>{
 const maxPixels=64*1024*1024;
 function dimensions(width,height){
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>16384||height>16384||width*height>maxPixels)
   throw Error("Image exceeds the decoded dimension or 64 megapixel budget.");
  return {width,height};
 }
 function inspect(bytes,type){
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),n=bytes.length;
  const require=(ok)=>{if(!ok)throw Error("File signature or image header does not match the selected media type.")};
  const ascii=(at,len)=>String.fromCharCode(...bytes.subarray(at,at+len));
  if(type==="image/png"){
   require(n>=33&&bytes[0]===137&&ascii(1,3)==="PNG"&&bytes[4]===13&&bytes[5]===10&&bytes[6]===26&&bytes[7]===10&&v.getUint32(8)===13&&ascii(12,4)==="IHDR");
   return dimensions(v.getUint32(16),v.getUint32(20));
  }
  if(type==="image/gif"){
   require(n>=13&&["GIF87a","GIF89a"].includes(ascii(0,6)));
   return dimensions(v.getUint16(6,true),v.getUint16(8,true));
  }
  if(type==="image/bmp"){
   require(n>=26&&ascii(0,2)==="BM");
   const dib=v.getUint32(14,true);
   require(dib===12||dib>=40&&14+dib<=n);
   return dib===12?dimensions(v.getUint16(18,true),v.getUint16(20,true)):dimensions(v.getInt32(18,true),Math.abs(v.getInt32(22,true)));
  }
  if(type==="image/jpeg"){
   require(n>=4&&bytes[0]===255&&bytes[1]===216);
   for(let p=2;p<n;){
    require(bytes[p++]===255);
    while(bytes[p]===255)p++;
    const marker=bytes[p++];
    if(marker===217||marker===218)break;
    if(marker===1||marker>=208&&marker<=215)continue;
    require(p+2<=n);
    const len=v.getUint16(p);
    require(len>=2&&p+len<=n);
    if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)){
     require(len>=8);return dimensions(v.getUint16(p+5),v.getUint16(p+3));
    }
    p+=len;
   }
   require(false);
  }
  if(type==="image/webp"){
   require(n>=20&&ascii(0,4)==="RIFF"&&ascii(8,4)==="WEBP"&&v.getUint32(4,true)+8<=n);
   const end=v.getUint32(4,true)+8;
   for(let p=12;p+8<=end;){
    const kind=ascii(p,4),size=v.getUint32(p+4,true),at=p+8;
    require(at+size<=end);
    if(kind==="VP8X"){
     require(size===10);return dimensions(1+bytes[at+4]+bytes[at+5]*256+bytes[at+6]*65536,1+bytes[at+7]+bytes[at+8]*256+bytes[at+9]*65536);
    }
    if(kind==="VP8L"){
     require(size>=5&&bytes[at]===47);
     const bits=v.getUint32(at+1,true);return dimensions(1+(bits&16383),1+(bits>>>14&16383));
    }
    if(kind==="VP8 "){
     require(size>=10&&bytes[at+3]===157&&bytes[at+4]===1&&bytes[at+5]===42);
     return dimensions(v.getUint16(at+6,true)&16383,v.getUint16(at+8,true)&16383);
    }
    p=at+size+(size%2);
   }
   require(false);
  }
  if(type==="image/avif"){
   require(n>=16&&ascii(4,4)==="ftyp");
   const length=v.getUint32(0);
   require(length>=16&&length<=n&&length%4===0);
   let compatible=["avif","avis"].includes(ascii(8,4));
   for(let i=16;i<length;i+=4)compatible||=["avif","avis"].includes(ascii(i,4));
   require(compatible);
   // Container dimensions are checked after decode; do not guess from a
   // thumbnail item's ispe box or reject valid multiframe containers.
   return null;
  }
  return null;
 }
 return {inspect,dimensions};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=StudioMedia;
