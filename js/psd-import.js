// Classic 8-bit PSD pixel layer adapter. See craft-libs psd layer, tree,
// compression and layer/tests. Only inspect bounded records and channel data.
const StudioPSD=(()=>{
 const check=(ok,reason)=>{if(!ok)throw Error("PSD: "+reason)};
 function reader(bytes){
  let p=0;
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  function take(n){check(n>=0&&n<=bytes.length-p,"truncated section");p+=n;return bytes.subarray(p-n,p)}
  const u8=()=>take(1)[0],num=(size,method)=>{take(size);return view[method](p-size)};
  const u16=()=>num(2,"getUint16"),i16=()=>num(2,"getInt16"),u32=()=>num(4,"getUint32"),i32=()=>num(4,"getInt32");
  return {u8,u16,i16,u32,i32,take,tag:()=>String.fromCharCode(...take(4)),section:()=>reader(take(u32())),left:()=>bytes.length-p};
 }
 function plane(bytes,w,h){
  const r=reader(bytes),type=r.u16();
  if(type===0){check(r.left()===w*h,"incorrect raw channel size");return r.take(w*h)}
  check(type===1,"only raw or PackBits channels are supported");
  const lengths=Array.from({length:h},r.u16);
  const result=new Uint8Array(w*h);
  let at=0;
  for(const length of lengths){
   const row=reader(r.take(length)),end=at+w;
   while(row.left()){
    const tag=row.u8();
    if(tag===128)continue;
    const count=tag<128?tag+1:257-tag;
    check(at+count<=end,"invalid PackBits run");
    if(tag<128)result.set(row.take(count),at);
    else result.fill(row.u8(),at,at+count);
    at+=count;
   }
   check(at===end,"short PackBits row");
  }
  check(!r.left(),"extra channel data");return result;
 }
 function parse(bytes){
  const r=reader(bytes);
  check(r.tag()==="8BPS"&&r.u16()===1,"expected a classic PSD");
  r.take(6);r.u16();
  const height=r.u32(),width=r.u32(),depth=r.u16(),mode=r.u16();
  check(width>=160&&height>=90&&width<=7680&&height<=4320&&depth===8&&mode===3,"choose an 8-bit RGB layered canvas within Studio dimensions");
  r.section();r.section();
  const section=r.section();
  check(section.left()>=4,"no editable layers");
  const info=section.section(),count=Math.abs(info.i16()),records=[];
  check(count&&count<=300,"invalid layer count");
  const blends={mron:"normal",norm:"normal","mul ":"multiply",scrn:"screen",over:"overlay",dark:"darken",lite:"lighten",diff:"difference",sLit:"soft-light",hLit:"hard-light"};
  for(let i=0;i<count;i++){
   const y=info.i32(),x=info.i32(),h=info.i32()-y,w=info.i32()-x,n=info.u16();
   check(n<=4,"unsupported mask or channels");
   const channels=new Map();
   for(let c=0;c<n;c++){
    const id=info.i16(),size=info.u32();
    check(id>=-1&&id<=2&&!channels.has(id),"unsupported or duplicate channel");
    channels.set(id,size);
   }
   check(info.tag()==="8BIM","invalid blend signature");
   const key=info.tag(),opacity=info.u8()/255*100;
   check(!info.u8(),"clipping masks are unsupported");
   const flags=info.u8();info.u8();
   const extra=info.section();
   check(!extra.section().left(),"layer masks are unsupported");
   const ranges=extra.section();
   while(ranges.left())check(ranges.u32()===65535,"custom blending ranges are unsupported");
   const len=extra.u8();
   let name=new TextDecoder("macintosh").decode(extra.take(len))||"Layer",folder=0,locked=false;
   extra.take((3-len%4)%4);
   while(extra.left()>=12){
    check(extra.tag()==="8BIM","unsupported layer extension");
    const code=extra.tag(),size=extra.u32(),block=reader(extra.take(size));
    if(size%2)extra.take(1);
    if(code==="luni")name=new TextDecoder("utf-16be").decode(block.take(block.u32()*2))||name;
    else if(code==="lsct"||code==="lsdk")folder=block.u32();
    else if(code==="lspf")locked=!!(block.u32()&4);
    else check(["lyid","lclr","shmd","fxrp","lnsr","clbl","infx","knko","brst","tsly","lyvr","lmgm","vmgm"].includes(code),"unsupported layer feature "+code+" in "+name);
   }
   check(folder<=3&&(!folder||opacity===100&&(key==="norm"||key==="pass")),"unsupported folder compositing");
   check(folder||Object.hasOwn(blends,key),"unsupported blend "+key);
   records.push({name,x,y,w,h,folder,locked,visible:!(flags&2),opacity,blend:blends[key],channels});
  }
  const groups=[],layers=[];
  for(const layer of records){
   for(const [id,size] of layer.channels)layer.channels.set(id,info.take(size));
   if(layer.folder===3){
    check(groups.length<16,"excessive folder depth");groups.push({id:crypto.randomUUID()});
   }else if(layer.folder){
    check(groups.length,"unexpected folder");Object.assign(groups.pop(),{visible:layer.visible,locked:layer.locked});
   }else{
    check(layers.length<100&&[0,1,2].every(id=>layer.channels.has(id)),"missing RGB channels or too many layers");
    layers.push({...layer,groups:groups.slice()});
   }
  }
  check(!groups.length&&layers.length,"incomplete or empty stack");return {layers,width,height};
 }
 async function read(file,M){
  check(file.size<=M.projectBytes,"file exceeds project budget");
  const {width,height,layers}=parse(new Uint8Array(await file.arrayBuffer()));
  const stack=studioLayerImport(file,M,width,height);
  stack.warnings.add("8-bit RGB pixel layers only. Color profiles and folder names are omitted. Folder visibility and locks apply to children. Group blending may differ.");
  for(const {channels,groups,folder,...props} of layers){
   const {w,h}=props;
   stack.reserve(w,h);
   const image=new ImageData(w,h);
   for(const id of [0,1,2,-1]){
    const channel=channels.has(id)?plane(channels.get(id),w,h):null;
    for(let i=0,j=id===-1?3:id;i<w*h;i++,j+=4)image.data[j]=channel?channel[i]:255;
   }
   const surface=new OffscreenCanvas(w,h);
   surface.getContext("2d").putImageData(image,0,0);
   props.visible&&=groups.every(g=>g.visible);
   props.locked||=groups.some(g=>g.locked);
   await stack.add(props,await surface.convertToBlob({type:"image/png"}),groups.map(g=>g.id));
  }
  return stack.finish();
 }
 return {parse,plane,read};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=StudioPSD;
