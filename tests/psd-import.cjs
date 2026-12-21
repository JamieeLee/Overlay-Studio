// Independent ImageMagick fixture. Green merged image, red and blue layers.
// convert -size 640x360 xc:green -size 150x80 xc:red -page +40+30 -size 32x32 xc:blue -alpha on -depth 8 -compress RLE layers.psd
const assert=require("node:assert/strict"),{parse,plane}=require("../js/psd-import.js");
const sample=require("node:zlib").gunzipSync(Buffer.from("H4sIAAAAAAAAA+3YMUoDQRQG4JdEQVCvYG1rqlQWqRQUAl7CRgVPMOQQHmAPJthY5AyL44xLIogBQUKy+s2/74UvzA5TDLuwk+nsJgbRjb2IwW3EMMVBjGI1Dl9LPee3z39iVuqpzi+zx/X+0oe151z7ZHp5fff4cJ+7pY+Wtw2vzurPSanTUuelLrpVovmY2tRVoqmrRLN+lXHZaOzvduZ5kZO2M60HJyYWkbSdaU6M9udOzNafw9qXt9Lod3mJtNHrX+wwp41ePdhhHYM4FhERERGRn2Yey7T1iwAAAAAAAAAAAMD3WKVNAAAAAAAAAAAAa7H9L1kAAAAAAAAAANAH5GXaDAAAAAAAAAAAsA7vtHHFgW5gAAA=","base64"));
module.exports=sample;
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
 console.log("PSD RGB, alpha, raw and RLE channel checks passed.");
}
