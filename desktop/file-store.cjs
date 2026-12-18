'use strict';
// Native access is granted only by a system picker, or inside the app-owned marquee folder.
// The renderer gets opaque IDs, not an unrestricted filesystem API.
const fs=require('node:fs/promises');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
// Keep aligned with MAX_MARQUEE_BYTES in js/core.js.
const MAX=2*1024*1024;
function assertName(name){
 if(typeof name!=='string'||!/^([^<>:"/\\|?*\x00-\x1f]+)\.html?$/i.test(name)||name==='.'||name==='..'||/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name))throw Error('Choose a valid HTML filename.');
 return name;
}
function isMarquee(text){
 if(typeof text!=='string'||Buffer.byteLength(text)>MAX)return false;
 try{
  const t=JSON.parse(text.match(/^const ticket=(.+);$/m)[1]),c=JSON.parse(text.match(/^const CONFIG=(.+);$/m)[1]);
  return /^[a-f0-9-]{36}$/i.test(t.id)&&/^\w+$/.test(t.client)&&typeof t.device==='string'&&typeof c.message==='string'&&Number.isFinite(c.seconds);
 }catch{return false}
}
class FileStore{
 constructor(root){this.root=root;this.db=path.join(root,'approved-files.json');this.entries=new Map();this.queue=Promise.resolve();}
 async init(){await fs.mkdir(this.root,{recursive:true});try{const raw=JSON.parse(await fs.readFile(this.db,'utf8'));for(const [id,e] of Object.entries(raw)){if(/^[a-f0-9-]{36}$/i.test(id)&&['file','directory'].includes(e.kind)&&path.isAbsolute(e.path))this.entries.set(id,e)}}catch(e){if(e.code!=='ENOENT')console.warn('Could not restore approved file references.')}} 
 async remember(p,kind){
  p=path.resolve(p);if(kind==='file')assertName(path.basename(p));
  const existing=[...this.entries].find(([,e])=>e.path===p&&e.kind===kind);
  if(existing)return this.describe(existing[0]);
  const id=randomUUID();this.entries.set(id,{path:p,kind});
  const write=async()=>{const tmp=this.db+'.tmp';await fs.writeFile(tmp,JSON.stringify(Object.fromEntries(this.entries)),{mode:0o600});await fs.rename(tmp,this.db)};
  this.queue=this.queue.catch(()=>{}).then(write);await this.queue;return this.describe(id);
 }
 get(id,kind){const e=this.entries.get(id);if(!e||kind&&e.kind!==kind)throw Error('File permission not available. Relink the file.');return e}
 describe(id){const e=this.get(id);return {id,kind:e.kind,name:path.basename(e.path),path:e.path}}
 async stat(p){const s=await fs.lstat(p);if(s.isSymbolicLink())throw Error('Symbolic links are not supported. Choose the actual file.');return s}
 async read(id,limit=MAX){
  const {path:p}=this.get(id,'file');const s=await this.stat(p);if(!s.isFile()||s.size>limit)throw Error('Invalid or oversized HTML file.');
  return {text:await fs.readFile(p,'utf8'),lastModified:s.mtimeMs}
 }
 async write(id,text){
  if(!isMarquee(text))throw Error('Refusing to write anything other than a generated marquee.');
  const {path:p}=this.get(id,'file');
  try{const old=await this.read(id);if(old.text&&!isMarquee(old.text))throw Error('Refusing to overwrite an unrelated HTML file.')}catch(e){if(e.code!=='ENOENT')throw e}
  const tmp=path.join(path.dirname(p),'.marquee-'+randomUUID()+'.tmp');
  try{await fs.writeFile(tmp,text,{flag:'wx',mode:0o600});await fs.rename(tmp,p)}finally{await fs.rm(tmp,{force:true}).catch(()=>{})}
 }
 async child(id,name,create=false){
  assertName(name);const d=this.get(id,'directory');const ds=await this.stat(d.path);if(!ds.isDirectory())throw Error('Folder unavailable.');
  const p=path.join(d.path,name);
  try{const s=await this.stat(p);if(!s.isFile())throw Error('Not a file.')}catch(e){if(e.code!=='ENOENT'||!create)throw e;await fs.writeFile(p,'',{flag:'wx',mode:0o600})}
  return this.remember(p,'file');
 }
 async list(id){
  const d=this.get(id,'directory');const s=await this.stat(d.path);if(!s.isDirectory())throw Error('Folder unavailable.');
  const entries=await fs.readdir(d.path,{withFileTypes:true});const out=[];
  for(const e of entries){if(out.length>=100)break;if(e.isFile()&&/\.html?$/i.test(e.name)){try{out.push(await this.child(id,e.name))}catch{}}}return out
 }
 async same(a,b){return this.get(a).path===this.get(b).path}
 relative(dir,file){const d=this.get(dir,'directory'),f=this.get(file,'file');return path.dirname(f.path)===d.path?[path.basename(f.path)]:null}
}
module.exports={FileStore,isMarquee,assertName};
