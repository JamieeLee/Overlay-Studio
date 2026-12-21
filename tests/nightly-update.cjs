'use strict';
const assert=require('node:assert/strict');
const {numberOf,selectRuns,validateManifest,findNightly,downloadNightly,installerArgs,cleanNightlyCache,replaceNightly,prerequisites,installCLI}=require('../desktop/nightly-update.cjs');
require("./async-completion.js")("nightly-update 1",async()=>{
 const run=(number,branch='nightly',conclusion='success',status='completed')=>({id:100+number,run_number:number,head_branch:branch,conclusion,status,head_sha:'a'.repeat(40)});
 const rows=[run(9),run(10),run(11,'dev'),run(12,'nightly','failure'),run(13,'nightly',null,'in_progress'),run(14,'nightly','success','queued'),run(8)];
 assert.equal(numberOf('1.1.0-nightly.9'),9);
 assert.deepEqual(selectRuns(rows,8).map(r=>r.run_number),[10,9]);
 const calls=[];const command=async args=>{calls.push(args);return JSON.stringify(args[1].includes('/workflows/')?{workflow_runs:rows}:{artifacts:[{name:'Twitch-Overlay-Unified-Nightly',expired:args[1].includes('/110/'),size_in_bytes:100}]})};
 const selected=await findNightly('1.1.0-nightly.8',command);
 assert.equal(selected.number,9);assert.equal(calls.length,3);
 assert.equal(calls[0][1],'repos/JamieeLee/Overlay-Studio/actions/workflows/nightly.yml/runs?per_page=100');
 for(const args of calls)assert.deepEqual(args.slice(2),['-H','Cache-Control: no-cache'],'Revalidate workflow and artifact listings on every check');
 // Reproduce a fresh run missing from GitHub's filtered listing.
 const latest=await findNightly('1.1.0-nightly.54',async args=>JSON.stringify(args[1].includes('/workflows/')?{workflow_runs:args[1].includes('status=')?[run(54)]:[run(56,'nightly',null,'in_progress'),run(55),run(54)]}:{artifacts:[{name:'Twitch-Overlay-Unified-Nightly',expired:false,size_in_bytes:100}]}));
 assert.equal(latest.number,55);
 await assert.rejects(findNightly('1.1.0-nightly.54',async()=>JSON.stringify({})),/Invalid Nightly workflow response/);
 await assert.rejects(findNightly('1.1.0-nightly.54',async args=>JSON.stringify(args[1].includes('/workflows/')?{workflow_runs:[run(55)]}:{})),/Invalid Nightly artifact response/);
 const m={installIdentity:'twitch-overlay-v1',runId:109,runNumber:9,commit:'a'.repeat(40),installer:'Twitch_Overlay_Nightly_Setup.exe',sha256:'b'.repeat(64)};
 // GitHub workflow attempts and user-visible Nightly IDs are different after 77.
 const marker=n=>({name:'Overlay-Studio-Nightly-Version-'+n,expired:false,size_in_bytes:3});
 const installerArtifact={name:'Twitch-Overlay-Unified-Nightly',expired:false,size_in_bytes:100};
 const retryRows=[run(80),run(79,'nightly','failure'),run(78,'nightly','cancelled'),run(77)];
 const retryCommand=async args=>JSON.stringify(args[1].includes('/workflows/')?{workflow_runs:retryRows}:{artifacts:args[1].includes('/180/')?[installerArtifact,marker(78)]:[installerArtifact]});
 const retry=await findNightly('1.3.0-nightly.77',retryCommand);
 assert.deepEqual(retry,{id:180,number:78,runNumber:80,sha:'a'.repeat(40)});
 assert.equal(await findNightly('1.3.0-nightly.78',retryCommand),null,'Do not offer same successful Nightly again');
 validateManifest({...m,runId:retry.id,runNumber:80,nightlyNumber:78},retry);
 assert.throws(()=>validateManifest({...m,runId:retry.id,runNumber:78,nightlyNumber:78},retry),/mismatch/);
 assert.throws(()=>validateManifest({...m,runId:retry.id,runNumber:80,nightlyNumber:79},retry),/mismatch/);
 assert.throws(()=>validateManifest({...m,runId:retry.id,runNumber:80},retry),/mismatch/);
 for(const markers of [[],[marker(78),marker(79)],[marker(81)],[marker(76)]]){
  const result=await findNightly('1.3.0-nightly.77',async args=>JSON.stringify(args[1].includes('/workflows/')?{workflow_runs:[run(80)]}:{artifacts:[installerArtifact,...markers]}));
  assert.equal(result,null,'Missing, conflicting or invalid version metadata must not be guessed');
 }
 console.log('Nightly updater distinguishes workflow attempt and successful version, validates both, and refuses stale or ambiguous updates.');
 validateManifest(m,selected);assert.throws(()=>validateManifest({...m,installIdentity:undefined},selected));
 assert.equal(await prerequisites(async()=>{throw Error('missing')}),'missing');assert.equal(await prerequisites(async args=>{if(args[0]==='auth')throw Error('auth')}),'auth');assert.equal(await prerequisites(async()=>''),'ready');let cliArgs;await installCLI(async (exe,args)=>{assert.equal(exe,'winget.exe');cliArgs=args});assert(cliArgs.includes('GitHub.cli'));
assert.throws(()=>validateManifest({...m,runId:110},selected));assert.throws(()=>validateManifest({...m,installer:'../other.exe'},selected));assert.throws(()=>validateManifest({...m,sha256:'bad'},selected));
 const old={run:{number:9},dir:'old'},next={run:{number:10},dir:'new'};
 let cleaned=[];
 assert.equal(await replaceNightly({number:9},old,()=>{throw Error('unnecessary download')}),old);
 await assert.rejects(replaceNightly({number:10},old,async()=>{throw Error('bad download')},async p=>cleaned.push(p)));
 assert.deepEqual(cleaned,[]);
 assert.equal(await replaceNightly({number:10},old,async()=>next,async p=>cleaned.push(p)),next);
 assert.deepEqual(cleaned,['new']);
 const tmpfs=require('node:fs/promises'),os=require('node:os'),p=require('node:path');
 // Real download validation using a synthetic artifact, not a GitHub request.
 const installer=Buffer.alloc(2048,0x42),checksum=require('node:crypto').createHash('sha256').update(installer).digest('hex');
 const manifest=JSON.stringify({...m,sha256:checksum});
 let downloadedDir;
 const artifact=text=>async args=>{
  downloadedDir=args[args.indexOf('--dir')+1];
  await tmpfs.writeFile(p.join(downloadedDir,m.installer),installer);
  await tmpfs.writeFile(p.join(downloadedDir,'nightly.json'),text);
 };
 const good=await downloadNightly(selected,artifact(manifest));assert.equal(good.sha256,checksum);
 await tmpfs.rm(good.dir,{recursive:true,force:true});
 try{
  await assert.rejects(downloadNightly(selected,artifact(manifest+' '.repeat(64*1024))),/oversized/);
  await assert.rejects(tmpfs.stat(downloadedDir),{code:'ENOENT'});
 }finally{await tmpfs.rm(downloadedDir,{recursive:true,force:true})}
 console.log('Nightly downloaded manifest validation, size budget and failed-download cleanup passed.');
 const root=await tmpfs.mkdtemp(p.join(os.tmpdir(),'studio-clean-test-'));
 try{
  const stale=await tmpfs.mkdtemp(p.join(root,'twitch-overlay-nightly-')),keep=await tmpfs.mkdtemp(p.join(root,'twitch-overlay-nightly-')),unknown=await tmpfs.mkdtemp(p.join(root,'twitch-overlay-nightly-'));
  const name='Twitch_Overlay_Nightly_Setup.exe';
  for(const d of [stale,keep,unknown])await tmpfs.writeFile(p.join(d,name),'test');
  await tmpfs.writeFile(p.join(unknown,'unrelated.txt'),'keep');
  await tmpfs.writeFile(p.join(root,name),'manual copy');
  await cleanNightlyCache(keep,root);
  await assert.rejects(tmpfs.stat(stale));await tmpfs.stat(p.join(keep,name));await tmpfs.stat(p.join(unknown,'unrelated.txt'));await tmpfs.stat(p.join(root,name));
 }finally{await tmpfs.rm(root,{recursive:true,force:true})}
 const args=installerArgs('C:\\Program Files\\Twitch Overlay Nightly');
 assert.deepEqual(args,['--updated','--force-run','/D=C:\\Program Files\\Twitch Overlay Nightly']);
 assert(!args.includes('/S'),'Installation progress must not be hidden by silent mode');
 const fs=require('node:fs'),path=require('node:path');
 const pkg=require('../package.json');
 assert.equal(pkg.build.nsis.oneClick,false,'Manual setup retains its choices');
 assert.equal(pkg.build.nsis.include,'desktop/installer.nsh');
 const hooks=fs.readFileSync(path.join(__dirname,'../desktop/installer.nsh'),'utf8');
 assert.match(hooks,/!macro customInstallMode/);
 assert.match(hooks,/!macro customInstall\r?\n/);
 assert.match(hooks,/MUI_PAGE_CUSTOMFUNCTION_SHOW StudioUpdateProgressShow/);
 assert(hooks.includes('0x00D4EBA1')&&hooks.includes('SetWindowTheme'));
 assert.equal(pkg.build.nsis.installerIcon,'desktop/icon.ico');
 assert.match(hooks,/Call StudioUpdateSplash/);
 assert(hooks.includes('studio-update.ico')&&hooks.includes('SetWindowLongW')&&hooks.includes('0xFF30FFFF'));
 assert(hooks.includes('splashParentLoop')&&hooks.includes('splashPageLoop')&&hooks.includes('GetDlgItem $0 $1 1004'));
 assert(!/\brR[0-9]/.test(hooks),'Use documented System register syntax');
 assert(hooks.includes('i r12,i r13,i 0x76)i.r3')&&hooks.includes('GetClientRect')&&hooks.includes('splashFallback')&&hooks.includes('ShowWindow $HWNDPARENT 5'));
 assert(hooks.indexOf('splashCommit:')<hooks.indexOf('splashParentLoop:'),'Validate geometry before hiding wizard controls');
 assert(hooks.includes('${isUpdated}')&&hooks.includes('${isForceRun}')&&hooks.includes('${Silent}'));
 assert(hooks.includes('!insertmacro quitSuccess')&&hooks.includes('ExecShellAsUser'));
 console.log('Nightly installer flags and update-only automatic progress/relaunch hooks passed.');
});
