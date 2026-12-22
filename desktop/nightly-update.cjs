'use strict';
const {execFile,spawn}=require('node:child_process');
const {promisify}=require('node:util');
const fs=require('node:fs/promises');
const {createReadStream,existsSync}=require('node:fs');
const {createHash}=require('node:crypto');
const path=require('node:path');
const os=require('node:os');
const {readBounded}=require('./file-store.cjs');
const REPO='JamieeLee/Overlay-Studio', ARTIFACT='Twitch-Overlay-Unified-Nightly', EXE='Twitch_Overlay_Nightly_Setup.exe';
const execute=promisify(execFile);
const NUMBERING_START_RUN=78,VERSION_MARKER='Overlay-Studio-Nightly-Version-';
function ghExecutable(){
 if(process.platform==='win32'){
  for(const root of [process.env.ProgramFiles,process.env.LOCALAPPDATA&&path.join(process.env.LOCALAPPDATA,'Programs')]){
   if(root){const file=path.join(root,'GitHub CLI','gh.exe');if(existsSync(file))return file}
  }
 }
 return 'gh';
}
const gh=async (args,timeout=600000)=>(await execute(ghExecutable(),args,{windowsHide:true,timeout,maxBuffer:4*1024*1024,env:{...process.env,GH_PROMPT_DISABLED:'1'}})).stdout;
async function prerequisites(command=gh){
 try{await command(['--version'],15000)}catch{return 'missing'}
 try{await command(['auth','status','--hostname','github.com'],15000);return 'ready'}catch{return 'auth'}
}
async function installCLI(command=execute){
 await command('winget.exe',['install','--exact','--id','GitHub.cli','--source','winget','--accept-source-agreements','--accept-package-agreements','--disable-interactivity'],{windowsHide:true,timeout:600000,maxBuffer:4*1024*1024});
}
const numberOf=version=>Number(/-nightly\.(\d+)$/.exec(version)?.[1]||0);
function selectRuns(runs,current){
 return runs.filter(r=>r.head_branch==='nightly'&&r.status==='completed'&&r.conclusion==='success'&&Number.isSafeInteger(r.id)&&r.id>0&&Number.isSafeInteger(r.run_number)&&r.run_number>current&&/^[0-9a-f]{40}$/.test(r.head_sha)).sort((a,b)=>b.run_number-a.run_number||b.id-a.id);
}
// Same resolver for available updates AND installed-build verification.
function logicalNightlyNumber(run,artifacts){
 if(!Number.isSafeInteger(run.run_number)||run.run_number<1)return null;
 if(run.run_number<NUMBERING_START_RUN)return run.run_number;
 const markers=artifacts.filter(a=>typeof a.name==="string"&&a.name.startsWith(VERSION_MARKER)&&!a.expired&&a.size_in_bytes>0);
 if(markers.length!==1)return null;
 const value=markers[0].name.slice(VERSION_MARKER.length);
 if(!/^\d+$/.test(value))return null;
 const number=Number(value);
 return Number.isSafeInteger(number)&&number>=77&&number<=run.run_number?number:null;
}
async function findNightly(version,command=gh){
 // GitHub's filtered workflow listing can lag behind completed runs.
 const {workflow_runs:runs}=JSON.parse(await command(['api','repos/'+REPO+'/actions/workflows/nightly.yml/runs?per_page=100','-H','Cache-Control: no-cache'],30000));
 if(!Array.isArray(runs))throw Error('Invalid Nightly workflow response.');
 for(const run of selectRuns(runs,numberOf(version))){
  const {artifacts}=JSON.parse(await command(['api','repos/'+REPO+'/actions/runs/'+run.id+'/artifacts?per_page=100','-H','Cache-Control: no-cache'],30000));
  if(!Array.isArray(artifacts))throw Error('Invalid Nightly artifact response.');
  if(!artifacts.some(a=>a.name===ARTIFACT&&!a.expired&&a.size_in_bytes>0))continue;
  const number=logicalNightlyNumber(run,artifacts);
  if(number===null||number<=numberOf(version))continue;
  return {id:run.id,number,runNumber:run.run_number,sha:run.head_sha};
 }
 return null;
}
function validateManifest(m,run){
 if(!m||m.installIdentity!=='twitch-overlay-v1'||m.runId!==run.id||m.runNumber!==(run.runNumber??run.number)||((run.runNumber??run.number)>=NUMBERING_START_RUN?m.nightlyNumber!==run.number:m.nightlyNumber!==undefined&&m.nightlyNumber!==run.number)||m.commit!==run.sha||m.installer!==EXE||!(/^[a-f0-9]{64}$/.test(m.sha256)))throw Error('Nightly manifest mismatch.');
}
async function sha256(file){
 const hash=createHash('sha256');for await(const chunk of createReadStream(file))hash.update(chunk);return hash.digest('hex');
}
async function downloadNightly(run,command=gh){
 if(!run||!Number.isSafeInteger(run.id)||run.id<=0)throw Error('Invalid nightly run.');
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'twitch-overlay-nightly-'));
 try{
  await command(['run','download',String(run.id),'--repo',REPO,'--name',ARTIFACT,'--dir',dir]);
  const manifest=JSON.parse((await readBounded(path.join(dir,'nightly.json'),64*1024)).bytes.toString('utf8'));validateManifest(manifest,run);
  const file=path.join(dir,EXE),stat=await fs.lstat(file);
  if(!stat.isFile()||stat.size<1024||await sha256(file)!==manifest.sha256)throw Error('Nightly installer checksum mismatch.');
  return {file,dir,run,sha256:manifest.sha256};
 }catch(e){await fs.rm(dir,{recursive:true,force:true});throw e}
}
// Only remove files in our own generated download directories, never files
// in Downloads or other user-selected locations. Leave locked files for the
// next startup/poll and skip unfamiliar contents and symbolic links.
async function cleanNightlyCache(keep=null,root=os.tmpdir()){
 let entries;try{entries=await fs.readdir(root,{withFileTypes:true})}catch{return}
 for(const entry of entries){
  if(!entry.isDirectory()||!/^twitch-overlay-nightly-[a-zA-Z0-9]{6}$/.test(entry.name))continue;
  const dir=path.join(root,entry.name);
  if(keep&&path.resolve(dir)===path.resolve(keep))continue;
  try{
   const stat=await fs.lstat(dir);if(!stat.isDirectory()||stat.isSymbolicLink())continue;
   const files=await fs.readdir(dir,{withFileTypes:true});
   if(files.some(x=>!x.isFile()||![EXE,'nightly.json'].includes(x.name)))continue;
   // Remove the executable first. On Windows a running installer may still
   // be locked when the new Studio process starts.
   for(const name of [EXE,'nightly.json'])if(files.some(x=>x.name===name))await fs.unlink(path.join(dir,name));
   await fs.rmdir(dir);
  }catch{/* Retry on a later poll; never force removal of unrelated files. */}
 }
}
async function replaceNightly(run,previous,download=downloadNightly,clean=cleanNightlyCache){
 if(previous&&run.number<=previous.run.number)return previous;
 const next=await download(run);
 await clean(next.dir);
 return next;
}
// The native NSIS installation page supplies real progress after Studio exits.
function installerArgs(installDir){return ['--updated','--force-run','/D='+installDir]}
async function installNightly(download,installDir){
 if(!download||await sha256(download.file)!==download.sha256)throw Error('Nightly installer checksum mismatch.');
 // NSIS uses /D as its last argument. Unified Nightly shares the Release/PTR installation identity.
 const child=spawn(download.file,installerArgs(installDir),{detached:true,stdio:'ignore',windowsHide:true});
 await new Promise((resolve,reject)=>{child.once('error',reject);child.once('spawn',resolve)});child.unref();
}
module.exports={gh,numberOf,selectRuns,logicalNightlyNumber,validateManifest,findNightly,downloadNightly,installNightly,installerArgs,cleanNightlyCache,replaceNightly,prerequisites,installCLI};
