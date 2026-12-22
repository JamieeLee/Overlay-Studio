'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const {verifyInstalled,validateManifest,releaseChecksum,verifyRelease,fetchReleaseManifest,fetchNightlyManifest}=require('../desktop/install-integrity.cjs');
require("./async-completion.js")("install-integrity 1",async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'integrity-test-'));
 try{
  await fs.mkdir(path.join(root,'resources'));
  const data='official',hash=crypto.createHash('sha256').update(data).digest('hex'),version='1.2.0';
  const manifest={schema:1,version,files:{'Twitch Overlay.exe':hash,'resources/app.asar':hash}};
  const exe=path.join(root,'Twitch Overlay.exe'),asar=path.join(root,'resources','app.asar');
  await fs.writeFile(exe,data);await fs.writeFile(asar,data);
  const ok=await verifyInstalled(root,version,manifest);assert.equal(ok.kind,'match');assert.equal(ok.expected,ok.actual);
  await fs.writeFile(asar,'modified');const bad=await verifyInstalled(root,version,manifest);assert.equal(bad.kind,'mismatch');assert.equal(bad.changed,1);assert.notEqual(bad.expected,bad.actual);
  await fs.unlink(asar);assert.equal((await verifyInstalled(root,version,manifest)).kind,'mismatch');
  assert.throws(()=>validateManifest({...manifest,files:{...manifest.files,'../secret':hash}},version));
  assert.throws(()=>validateManifest(manifest,'1.2.1'));
  const sha=crypto.createHash('sha512').update(data).digest('base64');
  const expected=releaseChecksum({version,files:[{url:'Twitch_Overlay_Setup_1.2.0.exe',sha512:sha}]});
  assert.equal((await verifyRelease(exe,expected)).value,expected);
  await fs.writeFile(exe,'tampered');await assert.rejects(verifyRelease(exe,expected));
  assert.equal(await fetchReleaseManifest(version,async()=>({status:404})),null);
  assert.deepEqual(await fetchReleaseManifest(version,async()=>new Response(JSON.stringify(manifest))),manifest);
  const nversion='1.2.0-nightly.58';const nightlyManifest={...manifest,version:nversion};
  const command=async args=>{
   if(args[0]==='run'){await fs.writeFile(path.join(args.at(-1),'installation-manifest.json'),JSON.stringify(nightlyManifest));return ''}
   if(args[1].includes('/workflows/'))return JSON.stringify({workflow_runs:[{head_branch:'nightly',status:'completed',conclusion:'success',run_number:58,id:123,head_sha:'a'.repeat(40)}]});
   return JSON.stringify({artifacts:[{name:'Twitch-Overlay-Installation-Manifest',expired:false,size_in_bytes:100}]});
  };
  assert.deepEqual(await fetchNightlyManifest(nversion,command),nightlyManifest);
  // Actual published shape: logical 81 succeeded at raw attempt 83;
  // 81 was a failed build and cannot be used as an installation manifest.
  const current='1.3.0-nightly.81',official={...manifest,version:current};
  const run=(n,conclusion='success',branch='nightly')=>({id:100+n,run_number:n,head_branch:branch,status:'completed',conclusion,head_sha:'b'.repeat(40)});
  const marker=n=>({name:'Overlay-Studio-Nightly-Version-'+n,expired:false,size_in_bytes:154});
  const artifact={name:'Twitch-Overlay-Installation-Manifest',expired:false,size_in_bytes:3375};
  let downloads=[];
  const retryCommand=(rows,byRun,returned=official)=>async args=>{
   if(args[0]==='run'){
    downloads.push(+args[2]);await fs.writeFile(path.join(args.at(-1),'installation-manifest.json'),JSON.stringify(returned));return '';
   }
   if(args[1].includes('/workflows/'))return JSON.stringify({workflow_runs:rows});
   const id=Number(/runs\/(\d+)\//.exec(args[1])[1]);
   return JSON.stringify({artifacts:byRun[id]||[]});
  };
  const rows=[run(84),run(83),run(82),run(81,'failure'),run(85,'success','dev')];
  const artifacts={184:[artifact,marker(82)],183:[artifact,marker(81)],182:[artifact,marker(80)],181:[artifact,marker(81)],185:[artifact,marker(81)]};
  assert.deepEqual(await fetchNightlyManifest(current,retryCommand(rows,artifacts)),official);
  assert.deepEqual(downloads,[183],'Use exact logical marker, never latest or matching raw attempt');
  downloads=[];
  assert.equal(await fetchNightlyManifest(current,retryCommand(rows,{...artifacts,183:[artifact]})),null);
  assert.equal(await fetchNightlyManifest(current,retryCommand(rows,{...artifacts,183:[artifact,marker(81),marker(80)]})),null);
  assert.equal(await fetchNightlyManifest(current,retryCommand(rows,{...artifacts,183:[{...artifact,expired:true},marker(81)]})),null);
  assert.equal(downloads.length,0,'No download for expired, missing or contradictory metadata');
  await assert.rejects(fetchNightlyManifest(current,retryCommand(rows,{...artifacts,184:[artifact,marker(81)]})),/Ambiguous/);
  await assert.rejects(fetchNightlyManifest(current,retryCommand(rows,artifacts,{...official,version:'1.3.0-nightly.82'})),/Invalid installation manifest/);
  await fs.writeFile(exe,data);await fs.writeFile(asar,data);
  const verified=await verifyInstalled(root,current,await fetchNightlyManifest(current,retryCommand(rows,artifacts)));
  assert.equal(verified.kind,'match');assert.equal(verified.expected,verified.actual);
  await fs.writeFile(asar,'changed');assert.equal((await verifyInstalled(root,current,official)).kind,'mismatch');
  console.log('Installed Nightly verification selects the successful logical version, rejects missing/expired/ambiguous/wrong manifests, and hashes real fixture files.');
 }finally{await fs.rm(root,{recursive:true,force:true})}
 console.log('Installation manifest, mismatch, path safety and installer checksum tests passed.');
});
