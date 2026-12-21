// Independent ImageMagick fixture. Green merged image, red and blue layers.
// convert -size 640x360 xc:green -size 150x80 xc:red -page +40+30 -size 32x32 xc:blue -alpha on -depth 8 -compress RLE layers.psd
const assert=require("node:assert/strict"),{parse,plane}=require("../js/psd-import.js");
const sample=require("node:zlib").gunzipSync(Buffer.from("H4sIAAAAAAAAA+3YMUoDQRQG4JdEQVCvYG1rqlQWqRQUAl7CRgVPMOQQHmAPJthY5AyL44xLIogBQUKy+s2/74UvzA5TDLuwk+nsJgbRjb2IwW3EMMVBjGI1Dl9LPee3z39iVuqpzi+zx/X+0oe151z7ZHp5fff4cJ+7pY+Wtw2vzurPSanTUuelLrpVovmY2tRVoqmrRLN+lXHZaOzvduZ5kZO2M60HJyYWkbSdaU6M9udOzNafw9qXt9Lod3mJtNHrX+wwp41ePdhhHYM4FhERERGRn2Yey7T1iwAAAAAAAAAAAMD3WKVNAAAAAAAAAAAAa7H9L1kAAAAAAAAAANAH5GXaDAAAAAAAAAAAsA7vtHHFgW5gAAA=","base64"));
module.exports=sample;
// Construct a small PSD stack at the record level to isolate folder
// delimiters, channels and per-folder visibility/lock propagation. This is
// a synthetic fixture, separate from the external ImageMagick pixel sample.
function folderFixture(problem=""){
 const join=(...parts)=>Buffer.concat(parts),str=s=>Buffer.from(s,"ascii");
 const u=(n,size=4)=>{const b=Buffer.alloc(size);b.writeUIntBE(n,0,size);return b};
 const i32=n=>{const b=Buffer.alloc(4);b.writeInt32BE(n);return b};
 const section=b=>join(u(b.length),b);
 const block=(key,data)=>join(str("8BIM"),str(key),section(data),Buffer.alloc(data.length%2));
 const records=[],data=[];
 function record({name,folder=0,x=0,y=0,w=0,h=0,flags=0,locked=false,opacity=255,blend="norm",rgb=[0,0,0]}){
  const bytes=str(name),pascal=join(u(bytes.length,1),bytes,Buffer.alloc((3-bytes.length%4)%4));
  const ext=join(section(Buffer.alloc(0)),section(Buffer.alloc(0)),pascal,
   ...(folder?[block("lsct",u(folder))]:[]),...(locked?[block("lspf",u(4))]:[]));
  const channels=folder?[]:[-1,0,1,2].map((id,j)=>{
   const content=join(u(0,2),Buffer.alloc(w*h,j===0?255:rgb[j-1]));
   data.push(content);return join(u(id===-1?65535:id,2),u(content.length));
  });
  records.push(join(i32(y),i32(x),i32(y+h),i32(x+w),u(channels.length,2),...channels,
   str("8BIM"),str(blend),u(opacity,1),u(0,1),u(flags,1),u(0,1),section(ext)));
 }
 record({name:"Base",w:16,h:12,rgb:[255,0,0]});
 record({name:"</Outer>",folder:3});
 record({name:"Outside inner",x:10,y:10,w:8,h:8,rgb:[0,255,0]});
 record({name:"</Inner>",folder:3});
 record({name:"Inside",x:-12,y:30,w:8,h:16,opacity:110,rgb:[0,0,255]});
 record({name:"Inner",folder:1,locked:true,blend:"pass"});
 if(problem!=="unclosed")record({name:"Outer",folder:2,flags:2,opacity:problem==="opacity"?120:255,blend:problem==="blend"?"mul ":"pass"});
 const layerInfo=join(u(records.length,2),...records,...data);
 return join(str("8BPS"),u(1,2),Buffer.alloc(6),u(4,2),u(360),u(640),u(8,2),u(3,2),
  section(Buffer.alloc(0)),section(Buffer.alloc(0)),section(join(section(layerInfo),u(0))));
}
module.exports.folderFixture=folderFixture;
if(require.main===module){
 const check=buffer=>{
  const {layers}=parse(buffer);
  assert.deepEqual(layers.map(l=>[l.name,l.x,l.y,l.w,l.h]),[["L1",0,0,150,80],["L2",40,30,32,32]]);
  for(const [i,l] of layers.entries())for(const [id,data] of l.channels)
   assert(plane(data,l.w,l.h).every(n=>n===(id===-1||id===2*i?255:0)));
 };
 check(sample);
 const normal=Buffer.from(sample);normal.write("norm",normal.indexOf("mron"));check(normal);
 normal.write("xxxx",normal.indexOf("norm"));assert.throws(()=>parse(normal),/blend/);
 assert.throws(()=>parse(sample.subarray(0,200)),/truncated/);
 assert.deepEqual([...plane(Uint8Array.of(0,0,20,30),2,1)],[20,30]);
 assert.throws(()=>plane(Uint8Array.of(0,1,0,2,254,0),2,1),/run/);
 const nested=parse(folderFixture());
 const [base,outer,inner]=nested.layers;
 assert.deepEqual(nested.layers.map(l=>l.name),["Base","Outside inner","Inside"]);
 assert.equal(base.groups.length,0);assert.equal(outer.groups.length,1);assert.equal(inner.groups.length,2);
 assert.equal(outer.groups[0],inner.groups[0]);assert.equal(outer.groups[0].visible,false);
 assert.equal(inner.groups[1].locked,true);assert.equal(inner.x,-12);assert.equal(inner.y,30);
 assert.equal(inner.opacity,110/255*100);
 assert(plane(inner.channels.get(2),8,16).every(n=>n===255));
 for(const bad of ["opacity","blend"])assert.throws(()=>parse(folderFixture(bad)),/folder compositing/);
 assert.throws(()=>parse(folderFixture("unclosed")),/incomplete/);
 console.log("PSD RGB, alpha, raw and RLE channel checks, nested folder delimiters, visibility, lock and refusal passed.");
}
