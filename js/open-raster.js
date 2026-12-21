// Read only the manifest and its raster layers. No paths are extracted to disk.
// Adapted from the bounded archive and stack traversal pattern in craft-libs/ora.
const StudioORA=(()=>{
 const decode=bytes=>new TextDecoder("utf-8",{fatal:true}).decode(bytes);
 const check=(ok,reason)=>{if(!ok)throw Error("OpenRaster: "+reason)};
 const table=Uint32Array.from({length:256},(_,v)=>{
  for(let i=0;i<8;i++)v=v&1?(v>>>1)^0xedb88320:v>>>1;
  return v;
 });
 function crc(bytes){
  let c=-1;
  for(const b of bytes)c=table[(c^b)&255]^(c>>>8);
  return (c^-1)>>>0;
 }
 function archive(bytes,limit){
  const length=bytes.length;
  check(length>=22&&length<=limit,"invalid archive size");
  const view=new DataView(bytes.buffer,bytes.byteOffset,length);
  const u16=p=>view.getUint16(p,true),u32=p=>view.getUint32(p,true);
  let end=length-22;
  while(end>=Math.max(0,length-65557)&&(u32(end)!==0x06054b50||end+22+u16(end+20)!==length))end--;
  check(end>=Math.max(0,length-65557)&&!u32(end+4)&&u16(end+8)===u16(end+10),"invalid ZIP directory");
  const count=u16(end+10),start=u32(end+16),entries=new Map();
  check(count<=1024&&start+u32(end+12)===end,"invalid or excessive directory");
  let p=start;
  for(let i=0;i<count;i++){
   check(p+46<=end&&u32(p)===0x02014b50,"missing entry");
   const n=u16(p+28),name=decode(bytes.subarray(p+46,p+46+n));
   check(n&&n<=1024&&!entries.has(name)&&!name.startsWith("/")&&!/[\\:\0]/.test(name)&&!name.split("/").includes(".."),"duplicate or invalid entry");
   entries.set(name,{flags:u16(p+8),method:u16(p+10),crc:u32(p+16),packed:u32(p+20),size:u32(p+24),at:u32(p+42)});
   p+=46+n+u16(p+30)+u16(p+32);
  }
  check(p===end,"bad directory length");
  let remaining=limit;
  return async(name,max)=>{
   const entry=entries.get(name);
   check(entry,"missing layer or manifest");
   const {flags,method,crc:expected,packed,size,at}=entry;
   check(!(flags&1)&&[0,8].includes(method)&&size<=max&&(remaining-=size)>=0,"unsupported compression or oversized entry");
   check(at+30<=start&&u32(at)===0x04034b50&&u16(at+6)===flags&&u16(at+8)===method,"invalid header");
   const until=at+30+u16(at+26),from=until+u16(at+28);
   check(from+packed<=start&&decode(bytes.subarray(at+30,until))===name,"invalid entry location");
   let out=bytes.subarray(from,from+packed);
   if(method===8){
    const stream=new Blob([out]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    out=new Uint8Array(size);
    let offset=0;
    for await(const chunk of stream){
     check(offset+chunk.length<=size,"inflated data exceeds declared size");
     out.set(chunk,offset);offset+=chunk.length;
    }
    check(offset===size,"truncated data");
   }
   check(out.length===size&&crc(out)===expected,"corrupted entry");
   return out;
  };
 }
 async function read(file,M){
  check(file.size<=M.projectBytes,"archive exceeds the visual project budget");
  const get=archive(new Uint8Array(await file.arrayBuffer()),M.projectBytes);
  check(decode(await get("mimetype",128)).trim()==="image/openraster","wrong media type");
  const xml=decode(await get("stack.xml",2*1024*1024));
  check(!/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(xml),"unsupported XML");
  const root=new DOMParser().parseFromString(xml,"application/xml").documentElement;
  check(root.tagName==="image"&&root.children.length===1&&root.firstElementChild.tagName==="stack","invalid image stack");
  const num=(node,key,fallback=0)=>{
   const v=Number(node.getAttribute(key)??fallback);
   check(Number.isFinite(v),"invalid "+key);return v;
  };
  const width=num(root,"w"),height=num(root,"h");
  const doc=M.normalize({...M.create("blank"),name:file.name.replace(/\.ora$/i,""),width,height,output:{width,height}});
  check(width===doc.width&&height===doc.height&&doc.output.width===width&&doc.output.height===height,"unsupported canvas dimensions");
  const warnings=new Set(),layers=[];
  let pixels=0,encoded=0,nodes=0;
  async function visit(node,groups,x,y,visible,locked){
   check(++nodes<=512&&groups.length<=16,"too many nodes or nested groups");
   const attr=k=>(node.getAttribute(k)||"").trim();
   const name=attr("name")||"Layer",op=attr("composite-op")||"svg:src-over";
   x+=num(node,"x");y+=num(node,"y");
   visible=visible&&attr("visibility")!=="hidden";
   locked=locked||["true","1"].includes(attr("edit-locked"));
   const opacity=num(node,"opacity",1)*100;
   check(opacity>=0&&opacity<=100,"invalid opacity");
   if(node.tagName==="stack"){
    check(opacity===100&&op==="svg:src-over","group opacity or blending cannot be reproduced faithfully");
    if(node!==root.firstElementChild){
     groups=[...groups,crypto.randomUUID()];
     warnings.add("Folders become linked layer groups. Folder labels and empty folders are not retained. Visibility and locks are applied to children.");
     if(attr("isolation")!=="auto")warnings.add("Isolated groups may blend differently.");
    }
    for(const child of node.children)await visit(child,groups,x,y,visible,locked);
    return;
   }
   check(node.tagName==="layer"&&!node.children.length,"unsupported element or mask in "+name);
   check(layers.length<100&&Math.abs(x)<=7680&&Math.abs(y)<=7680,"layer count or offset outside editor limits");
   const blend=op==="svg:src-over"?"normal":op.replace(/^svg:/,"");
   check(M.layer("image",{blend}).blend===blend,"unsupported blend in "+name);
   check(!["true","1"].includes(attr("alpha-preserve")),"alpha lock unsupported");
   const png=await get(attr("src"),M.imageBytes);
   check(png.length>=33&&[137,80,78,71,13,10,26,10].every((b,i)=>png[i]===b)&&decode(png.subarray(12,16))==="IHDR","expected PNG layer");
   const view=new DataView(png.buffer,png.byteOffset,png.length),w=view.getUint32(16),h=view.getUint32(20);
   check(w>=8&&h>=8&&w<=7680&&h<=7680&&(pixels+=w*h)<=128*1024*1024,"unsupported layer dimensions or total pixel count");
   check((encoded+=Math.ceil(png.length/3)*4+22)<=M.projectBytes,"embedded layers exceed project budget");
   const blob=new Blob([png],{type:"image/png"});
   const bitmap=await createImageBitmap(blob);
   bitmap.close();
   const source=await new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob);
   });
   const layer=M.layer("image",{name,x,y,w,h,source,visible,locked,opacity,blend,radius:0,imageFit:"fill",group:groups[0],parents:groups.slice(1)});
   check(layer.source===source,"unsupported image");
   if(layer.name!==name)warnings.add("Long layer names are shortened.");
   layers.push(layer);
  }
  await visit(root.firstElementChild,[],0,0,true,false);
  check(layers.length,"empty stack");
  doc.layers=layers.reverse();
  warnings.add("PNG layers remain separate. Embedded text stays rasterized. Studio saves editable HTML, without original application metadata.");
  return {doc,warnings:[...warnings]};
 }
 return {read,archive};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=StudioORA;
