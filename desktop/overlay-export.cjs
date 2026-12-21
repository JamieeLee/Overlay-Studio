'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),{randomUUID,createHash}=require('node:crypto');
const {isClip}=require('./overlay-media.cjs');
const MAX=128*1024*1024;
function checkSize(html){
 if(typeof html!=="string"||!html.trim())throw Error("Choose nonempty HTML.");
 const bytes=Buffer.byteLength(html);
 if(bytes>MAX)throw Error("Visual projects are limited to 128 MiB.");
 if(bytes>2*1024*1024&&!visual(html))throw Error("Custom HTML is limited to 2 MiB.");
}
const {assertName,readBounded}=require('./file-store.cjs');
function assertDesignName(name,format){
 if((!isClip(format)&&!['html','png','webp','jpg'].includes(format))||typeof name!=='string')throw Error('Choose a valid design filename.');
 const extension=path.extname(name).toLowerCase();
 if(format==='html'?!['.html','.htm'].includes(extension):extension!=='.'+format)throw Error('Choose a filename matching the output format.');
 assertName(name.slice(0,-extension.length)+'.html');return name;
}
function visual(html){
 if(typeof html!=='string'||html.includes('<!-- twitch-overlay-custom -->')||/^const ticket=/m.test(html))return false;
 const m=html.match(/<script type="application\/json" id="twitch-overlay-project">([\s\S]*?)<\/script>/);
 if(!m||!html.includes('function renderOverlayDocument('))return false;
 try{const p=JSON.parse(m[1]);return p.version===1&&Array.isArray(p.layers)&&p.layers.length<=100&&Number.isFinite(p.width)&&Number.isFinite(p.height)}catch{return false}
}
const fingerprint=bytes=>createHash('sha256').update(bytes).digest('hex');
async function readExisting(output){
 return (await readBounded(output,MAX)).bytes;
}
async function writeOverlay(output,html,confirmReplace,expected=null){
 checkSize(html);
 if(expected!==null&&!/^[a-f0-9]{64}$/.test(expected))throw Error('Invalid saved design fingerprint.');
 if(expected===null){
  try{await fs.writeFile(output,html,{flag:'wx',mode:0o600});return true}catch(e){if(e.code!=='EEXIST')throw e}
 }
 const conflict=()=>Error('The overlay changed on disk. Reopen it or Save As a new file.');
 let old;
 try{old=await readExisting(output)}catch(e){if(expected!==null&&e.code==='ENOENT')throw conflict();throw e}
 const before=fingerprint(old);
 if(expected!==null&&before!==expected)throw conflict();
 if(!visual(old.toString('utf8'))||!visual(html))throw Error('Existing file is not a replaceable visual overlay. Export to a new filename; the original was not modified.');
 if(!await confirmReplace())return false;
 const tmp=path.join(path.dirname(output),'.twitch-overlay-'+randomUUID()+'.tmp');
 try{
  await fs.writeFile(tmp,html,{flag:'wx',mode:0o600});
  if(fingerprint(await readExisting(output))!==before)throw conflict();
  await fs.rename(tmp,output);return true;
 }finally{await fs.rm(tmp,{force:true}).catch(()=>{})}
}
module.exports={MAX,checkSize,visual,writeOverlay,assertDesignName,fingerprint};
