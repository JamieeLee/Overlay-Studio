'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const {verifyInstalled,validateManifest,releaseChecksum,verifyRelease,fetchReleaseManifest,fetchNightlyManifest}=require('../desktop/install-integrity.cjs');
(async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'integrity-test-'));
 try{
  await fs.mkdir(path.join(root,'resources'));
  const data='official',hash=crypto.createHash('sha256').update(data).digest('hex'),version='1.2.0';
  const manifest={schema:1,version,files:{'Ad Overlay Studio.exe':hash,'resources/app.asar':hash}};
  const exe=path.join(root,'Ad Overlay Studio.exe'),asar=path.join(root,'resources','app.asar');
  await fs.writeFile(exe,data);await fs.writeFile(asar,data);
  const ok=await verifyInstalled(root,version,manifest);assert.equal(ok.kind,'match');assert.equal(ok.expected,ok.actual);
  await fs.writeFile(asar,'modified');const bad=await verifyInstalled(root,version,manifest);assert.equal(bad.kind,'mismatch');assert.equal(bad.changed,1);assert.notEqual(bad.expected,bad.actual);
  await fs.unlink(asar);assert.equal((await verifyInstalled(root,version,manifest)).kind,'mismatch');
  assert.throws(()=>validateManifest({...manifest,files:{...manifest.files,'../secret':hash}},version));
  assert.throws(()=>validateManifest(manifest,'1.2.1'));
  const sha=crypto.createHash('sha512').update(data).digest('base64');
  const expected=releaseChecksum({version,files:[{url:'Ad_Overlay_Studio_Setup_1.2.0.exe',sha512:sha}]});
  assert.equal((await verifyRelease(exe,expected)).value,expected);
  await fs.writeFile(exe,'tampered');await assert.rejects(verifyRelease(exe,expected));
  assert.equal(await fetchReleaseManifest(version,async()=>({status:404})),null);
  assert.deepEqual(await fetchReleaseManifest(version,async()=>new Response(JSON.stringify(manifest))),manifest);
  const nversion='1.2.0-nightly.58';const nightlyManifest={...manifest,version:nversion};
  const command=async args=>{
   if(args[0]==='run'){await fs.writeFile(path.join(args.at(-1),'installation-manifest.json'),JSON.stringify(nightlyManifest));return ''}
   if(args[1].includes('/workflows/'))return JSON.stringify({workflow_runs:[{head_branch:'nightly',status:'completed',conclusion:'success',run_number:58,id:123}]});
   return JSON.stringify({artifacts:[{name:'Ad-Overlay-Studio-Installation-Manifest',expired:false,size_in_bytes:100}]});
  };
  assert.deepEqual(await fetchNightlyManifest(nversion,command),nightlyManifest);
 }finally{await fs.rm(root,{recursive:true,force:true})}
 console.log('Installation manifest, mismatch, path safety and installer checksum tests passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
