'use strict';
const {createHash}=require('node:crypto');
// Electron's patched fs treats app.asar as a virtual directory. Hash the physical archive instead.
const disk=process.versions.electron?require('original-fs'):require('node:fs');
const {createReadStream}=disk;
const fs=disk.promises;
const path=require('node:path');
const os=require('node:os');
const BASE='https://github.com/JamieeLee/Twitch-Ad-Overlay/releases/download/';
const REPO='JamieeLee/Twitch-Ad-Overlay',ARTIFACT='Ad-Overlay-Studio-Installation-Manifest';
const HEX=/^[a-f0-9]{64}$/;
async function hashFile(file,algorithm='sha256'){
 const hash=createHash(algorithm);
 for await(const chunk of createReadStream(file))hash.update(chunk);
 return hash.digest('hex');
}
function validPath(name){
 return typeof name==='string'&&name.length<=512&&name.split('/').every(p=>p&&p!=='.'&&p!=='..'&&!/[\\:<>|"\x00-\x1f?*]/.test(p)&&!/[. ]$/.test(p)&&! /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(p));
}
function validateManifest(m,version){
 if(!m||m.schema!==1||m.version!==version||!m.files||typeof m.files!=='object'||Array.isArray(m.files))throw Error('Invalid installation manifest.');
 const rows=Object.entries(m.files),seen=new Set();
 if(!rows.length||rows.length>2000||!HEX.test(m.files['resources/app.asar']||'')||!HEX.test(m.files['Ad Overlay Studio.exe']||''))throw Error('Incomplete installation manifest.');
 for(const [name,hash] of rows){
  if(!validPath(name)||typeof hash!=='string'||!HEX.test(hash)||seen.has(name.toLowerCase()))throw Error('Invalid installation manifest entry.');
  seen.add(name.toLowerCase());
 }
 return rows.sort(([a],[b])=>a<b?-1:a>b?1:0);
}
function digest(rows){return createHash('sha256').update(JSON.stringify(rows)).digest('hex')}
async function safeFile(root,name){
 let current=root;
 const segments=name.split('/');
 for(let i=0;i<segments.length;i++){
  current=path.join(current,segments[i]);const stat=await fs.lstat(current);
  if(stat.isSymbolicLink()||(i===segments.length-1?!stat.isFile():!stat.isDirectory()))throw Error('Unexpected file type.');
 }
 return current;
}
async function verifyInstalled(root,version,manifest){
 const rows=validateManifest(manifest,version),actual=[],changed=[];
 for(const [name,expected] of rows){
  let value=null;
  try{value=await hashFile(await safeFile(root,name))}catch{}
  actual.push([name,value]);if(value!==expected)changed.push(name);
 }
 return {kind:changed.length?'mismatch':'match',version,algorithm:'SHA-256',expected:digest(rows),actual:digest(actual),count:rows.length,changed:changed.length};
}
async function fetchReleaseManifest(version,request=fetch){
 const response=await request(BASE+'v'+encodeURIComponent(version)+'/installation-manifest.json',{headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(20000)});
 if(response.status===404)return null;
 if(!response.ok)throw Error('Could not retrieve installation manifest.');
 const reader=response.body.getReader();let size=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>1024*1024)throw Error('Installation manifest too large.');chunks.push(Buffer.from(value))}}finally{await reader.cancel().catch(()=>{})}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
async function fetchNightlyManifest(version,command){
 const number=Number(/-nightly\.(\d+)$/.exec(version)?.[1]);
 const {workflow_runs:runs}=JSON.parse(await command(['api','repos/'+REPO+'/actions/workflows/nightly.yml/runs?per_page=100','-H','Cache-Control: no-cache'],30000));
 if(!Array.isArray(runs))throw Error('Invalid workflow listing.');
 const run=runs.find(r=>r.head_branch==='nightly'&&r.status==='completed'&&r.conclusion==='success'&&r.run_number===number&&Number.isSafeInteger(r.id)&&r.id>0);
 if(!run)return null;
 const {artifacts}=JSON.parse(await command(['api','repos/'+REPO+'/actions/runs/'+run.id+'/artifacts?per_page=100','-H','Cache-Control: no-cache'],30000));
 if(!Array.isArray(artifacts))throw Error('Invalid artifact listing.');
 if(!artifacts.some(a=>a.name===ARTIFACT&&!a.expired&&a.size_in_bytes>0&&a.size_in_bytes<1024*1024))return null;
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'studio-integrity-'));
 try{
  await command(['run','download',String(run.id),'--repo',REPO,'--name',ARTIFACT,'--dir',dir],30000);
  const file=await safeFile(dir,'installation-manifest.json');
  if((await fs.stat(file)).size>1024*1024)throw Error('Installation manifest too large.');
  return JSON.parse(await fs.readFile(file,'utf8'));
 }finally{await fs.rm(dir,{recursive:true,force:true})}
}
function releaseChecksum(info){
 const name='Ad_Overlay_Studio_Setup_'+info.version+'.exe';
 const matches=url=>typeof url==='string'&&decodeURIComponent(new URL(url,'https://github.com/').pathname.split('/').pop())===name;
 const file=Array.isArray(info.files)?info.files.find(f=>matches(f.url)):null;
 const raw=file?.sha512||(!info.files?.length&&matches(info.path)?info.sha512:null);
 if(typeof raw!=='string')throw Error('Installer SHA-512 missing.');
 if(/^[0-9a-f]{128}$/i.test(raw))return raw.toLowerCase();
 const bytes=Buffer.from(raw,'base64');
 if(bytes.length!==64||bytes.toString('base64')!==raw)throw Error('Invalid installer SHA-512.');
 return bytes.toString('hex');
}
async function verifyRelease(file,expected){
 if(typeof file!=='string'||!file||!/^[0-9a-f]{128}$/.test(expected))throw Error('Invalid installer verification data.');
 if(!(await fs.lstat(file)).isFile()||await hashFile(file,'sha512')!==expected)throw Error('Release installer checksum mismatch.');
 return {algorithm:'SHA-512',value:expected};
}
module.exports={verifyInstalled,validateManifest,fetchReleaseManifest,fetchNightlyManifest,releaseChecksum,verifyRelease};
