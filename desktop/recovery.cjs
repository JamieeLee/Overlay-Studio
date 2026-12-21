'use strict';
// Only the two profile-owned generations are writable. No user file path crosses IPC.
const fs=require('node:fs/promises'),path=require('node:path'),{randomUUID}=require('node:crypto');
const {readBounded}=require('./file-store.cjs');
function recoveryStore(dir,limit){
 const files=['studio-draft.osproj','studio-previous.osproj'].map(n=>path.join(dir,n));
 let queue=Promise.resolve();
 async function perform(op,text){
  if(op==='clear'){for(const p of files)await fs.rm(p,{force:true});return true}
  if(op==='latest'||op==='previous'){
   const p=files[Number(op==='previous')];
   try{return (await readBounded(p,limit)).bytes.toString('utf8')}catch(e){if(e.code!=='ENOENT')throw e;return null}
  }
  if(op!=='store'||typeof text!=='string'||!text.length||Buffer.byteLength(text)>limit)throw Error('Invalid recovery snapshot.');
  const temp=files[0]+'.'+randomUUID()+'.tmp';
  try{
   const handle=await fs.open(temp,'wx',0o600);
   try{await handle.writeFile(text);await handle.sync()}finally{await handle.close()}
   try{await fs.rename(files[0],files[1])}catch(e){if(e.code!=='ENOENT')throw e}
   await fs.rename(temp,files[0]);return true;
  }finally{await fs.rm(temp,{force:true})}
 }
 return (op,text)=>{
  const result=queue.then(()=>perform(op,text));
  queue=result.catch(()=>{});return result;
 };
}
module.exports=recoveryStore;
