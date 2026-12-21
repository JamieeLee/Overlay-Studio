const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const {archive}=require('../js/open-raster.js');
function fixture(type=""){
 return execFileSync('python',[require.resolve('./ora-fixture.py'),type],{encoding:'utf8'}).trim();
}
module.exports=fixture;
if(require.main===module)(async()=>{
 const bytes=Buffer.from(fixture(),'base64'),limit=1024*1024;
 const get=archive(bytes,limit);
 assert.match(new TextDecoder().decode(await get('stack.xml',4096)),/Outer/);
 assert.deepEqual([...await get('data/a.png',2048)],[...await get('data/b.png',2048)]);
 await assert.rejects(get('data/b.png',1),/oversized/);
 await assert.rejects(get('missing',1),/missing/);
 assert.throws(()=>archive(bytes.subarray(0,-1),limit));
 const corrupt=Buffer.from(bytes);
 corrupt[bytes.indexOf("image/openraster")]^=1;
 await assert.rejects(archive(corrupt,limit)("mimetype",128),/corrupted/);
 for(const name of ["data/a.png","../bad.png"]){
  const invalid=Buffer.from(bytes);invalid.write(name,bytes.lastIndexOf("data/b.png"));
  assert.throws(()=>archive(invalid,limit),/duplicate or invalid/);
 }
 console.log("OpenRaster ZIP budgets, duplicates, CRC, path and truncation tests passed.");
})().catch(e=>{console.error(e);process.exitCode=1});
