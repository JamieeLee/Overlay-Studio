// PSD adapter to the pinned, unmodified ag-psd browser build. Studio owns
// project policy and conversion, not PSD descriptor/channel decompression.
const StudioPSD=(()=>{
 const decoder=typeof module!=="undefined"&&module.exports?require("./vendor/ag-psd.js"):window.agPsd;
 const MAX_BYTES=128*1024*1024,MAX_PIXELS=128*1024*1024,MEMORY=384*1024*1024;
 const check=(ok,reason)=>{if(!ok)throw Error("PSD: "+reason)};
 const supportedBlend=new Set(["normal","multiply","screen","overlay","darken","lighten","difference","soft-light","hard-light"]);
 // ag-psd tolerates malformed folder delimiters. Verify classic PSD record
 // boundaries and balanced groups before calling the decoder; no pixel or
 // descriptor parsing here. Guard the editor's smaller supported canvas.
 function validate(bytes){
  check(bytes.byteLength>=26&&bytes.byteLength<=MAX_BYTES,"invalid file size");
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const tag=(p)=>String.fromCharCode(...bytes.subarray(p,p+4));
  const u16=p=>view.getUint16(p),u32=p=>view.getUint32(p);
  check(tag(0)==="8BPS"&&u16(4)===1,"choose a classic PSD file (not PSB)");
  const height=u32(14),width=u32(18);
  check(width>=160&&height>=90&&width<=7680&&height<=4320&&u16(22)===8&&u16(24)===3,"choose an 8-bit RGB canvas within Studio dimensions");
  let pos=26;
  const take=(n,end=bytes.length)=>{check(Number.isSafeInteger(n)&&n>=0&&pos+n<=end,"truncated section");const start=pos;pos+=n;return start};
  const length=(end=bytes.length)=>u32(take(4,end));
  for(let i=0;i<2;i++){const size=length();take(size)}
  const maskLength=length(),maskEnd=pos+maskLength;check(maskEnd<=bytes.length,"truncated layer section");
  if(!maskLength)return;
  const infoLength=length(maskEnd),end=pos+infoLength;check(end<=maskEnd,"truncated layer information");
  if(!infoLength)return;
  const count=Math.abs(view.getInt16(take(2,end)));check(count<=300,"too many layer records");
  let folders=0,channelBytes=0;
  for(let i=0;i<count;i++){
   take(16,end);const n=u16(take(2,end));check(n<=56,"too many channels");
   for(let c=0;c<n;c++){take(2,end);channelBytes+=length(end)}
   take(12,end);const extraLength=length(end),extraEnd=pos+extraLength;check(extraEnd<=end,"truncated layer record");
   for(let j=0;j<2;j++){const size=length(extraEnd);take(size,extraEnd)}
   const size=bytes[take(1,extraEnd)];take(size+(3-size%4)%4,extraEnd);
   while(extraEnd-pos>=12){
    const sig=tag(take(4,extraEnd)),key=tag(take(4,extraEnd));
    check(sig==="8BIM"||sig==="8B64","invalid layer extension signature");
    // A classic PSD uses 32-bit block lengths. A 64-bit block can occur in
    // files with PSB-specific data; refuse rather than silently truncate it.
    check(sig!=="8B64","64-bit layer records are not supported in classic PSD");
    const blockLength=length(extraEnd),block=take(blockLength,extraEnd);
    if(key==="lsct"||key==="lsdk"){
     check(blockLength>=4,"invalid group boundary");
     const folder=u32(block);check(folder<=3,"invalid group type");
     if(folder===3)folders++;else if(folder)folders--;
     check(folders>=0&&folders<=16,"invalid folder nesting");
    }
    if(blockLength%2)take(1,extraEnd);
   }
   pos=extraEnd;
  }
  check(!folders,"incomplete folder stack");
  check(channelBytes<=end-pos,"truncated channel data");
 }
 const defaults={useImageData:true,skipThumbnail:true,skipLinkedFilesData:true,totalMemoryLimit:MEMORY,imageResourcesWhitelist:[],strict:true};
 function parse(bytes,pixels=false,merged=false){
  validate(bytes);
  const notes=[];
  const result=decoder.readPsd(bytes,{...defaults,skipLayerImageData:!pixels||merged,skipCompositeImageData:!merged,logMissingFeatures:true,log:message=>notes.push(String(message).slice(0,160))});
  return {result,notes};
 }
 function plan(psd,notes=[]){
  const layers=[],warnings=new Set(),blockers=new Set();
  let pixels=0;
  if(notes.some(s=>/Unknown blend mode/.test(s)&&!s.includes("'mron'")))blockers.add("Unknown layer blend mode.");
  if(notes.some(s=>!/Unknown blend mode: 'mron'/.test(s)))warnings.add("The decoder reported unhandled PSD data. Check the imported artwork against the original.");
  if(notes.some(s=>s.includes("'mron'")))warnings.add("Recognized a legacy ImageMagick normal-blend identifier.");
  function walk(children,groups=[],visible=true,locked=false){
   for(const layer of children||[]){
    const isVisible=visible&&!layer.hidden, isLocked=locked||Object.values(layer.protected||{}).some(Boolean);
    const name=layer.name||"Layer",opacity=(layer.opacity??1)*100;
    const range=layer.blendingRanges;
    const normalRange=r=>!r||r.join(",")==="0,0,255,255";
    if(range&&(!normalRange(range.compositeGrayBlendSource)||!normalRange(range.compositeGraphBlendDestinationRange)||range.ranges?.some(r=>!normalRange(r.sourceRange)||!normalRange(r.destRange))))blockers.add("Custom Blend If ranges require merged appearance.");
    if(layer.clipping||layer.mask||layer.realMask||layer.vectorMask||layer.adjustment)blockers.add("Clipping, masks or adjustment layers require merged appearance.");
    if(layer.children){
     if(groups.length>=16||opacity!==100||!["pass through","normal"].includes(layer.blendMode)||layer.effects)blockers.add("Folder compositing requires merged appearance.");
     if(layer.blendMode==="normal"&&layer.children.some(c=>!["normal","pass through"].includes(c.blendMode)))warnings.add("Isolated group blending may differ.");
     walk(layer.children,[...groups,crypto.randomUUID()],isVisible,isLocked);continue;
    }
    const w=layer.right-layer.left,h=layer.bottom-layer.top;
    if(!w||!h){warnings.add("Empty layers are omitted.");continue}
    if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>7680||h>7680||Math.abs(layer.left)>7680||Math.abs(layer.top)>7680||layers.length>=100||(pixels+=Math.max(w,8)*Math.max(h,8))>MAX_PIXELS){blockers.add("Layer dimensions, count or decoded pixel budget exceed Studio limits.");continue}
    if(!supportedBlend.has(layer.blendMode))blockers.add("Unsupported layer blend: "+layer.blendMode+".");
    if(layer.text)warnings.add("PSD text is retained as editable-position raster layers, not live text.");
    if(layer.effects)warnings.add("Photoshop layer styles are not reapplied to separated layers. Use merged appearance to retain the embedded composite.");
    if(layer.placedLayer||layer.vectorFill||layer.vectorStroke)warnings.add("Smart objects and vector content use their saved pixel previews.");
    layers.push({layer,groups,name,x:layer.left,y:layer.top,w,h,opacity,blend:layer.blendMode,visible:isVisible,locked:isLocked});
   }
  }
  walk(psd.children);
  if(!layers.length)blockers.add("No separated pixel layers are available.");
  warnings.add("Color profiles and original Photoshop editing metadata are not preserved.");
  return {width:psd.width,height:psd.height,layers,warnings:[...warnings],blockers:[...blockers]};
 }
 async function inspect(file){
  check(file.size<=MAX_BYTES,"file exceeds project budget");
  const bytes=new Uint8Array(await file.arrayBuffer()),{result,notes}=parse(bytes);
  const info=plan(result,notes);
  return {bytes,...info};
 }
 async function png(data,w,h){
  check(data?.data instanceof Uint8ClampedArray&&data.width>0&&data.height>0,"missing saved pixel data");
  const surface=new OffscreenCanvas(w,h);
  surface.getContext("2d").putImageData(new ImageData(data.data,data.width,data.height),0,0);
  return surface.convertToBlob({type:"image/png"});
 }
 async function convert(file,M,info,choice="layers"){
  const {width,height,bytes}=info,stack=studioLayerImport(file,M,width,height);
  if(choice==="merged"){
   const {result}=parse(bytes,true,true);const image=result.imageData;
   check(image?.width===width&&image?.height===height,"no usable embedded merged image; open and resave the PSD in its original editor");
   stack.reserve(width,height);
   await stack.add({name:"Merged appearance",x:0,y:0,w:width,h:height,opacity:100,visible:true,locked:false,blend:"normal"},await png(image,width,height),[]);
   stack.warnings.add("Imported the PSD's saved merged image, including its saved appearance. Individual source layers and live text are not editable.");
   return stack.finish({merged:true});
  }
  check(choice==="layers"&&!info.blockers.length,info.blockers.join(" ")||"invalid import mode");
  const {result,notes}=parse(bytes,true,false),decoded=plan(result,notes);
  check(!decoded.blockers.length,decoded.blockers.join(" "));
  check(decoded.layers.length===info.layers.length,"layer inventory changed during decoding");
  for(const {layer,groups,...props} of decoded.layers){
   const image=layer.imageData;
   check(image?.width===props.w&&image?.height===props.h,"could not decode layer "+props.name);
   props.w=Math.max(8,props.w);props.h=Math.max(8,props.h);
   stack.reserve(props.w,props.h);
   await stack.add(props,await png(image,props.w,props.h),groups);
  }
  for(const warning of decoded.warnings)stack.warnings.add(warning);
  return stack.finish();
 }
 async function read(file,M,choice="layers"){return convert(file,M,await inspect(file),choice)}
 return {validate,parse,plan,inspect,convert,read};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=StudioPSD;
