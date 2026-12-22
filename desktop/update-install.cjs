'use strict';
// Close Studio before starting the visible NSIS updater or relaunch. Close the
// main editor first; a renderer veto must not close its remaining previews.
async function closeForUpdate(windows,timeoutMs=15000){
 const deadline=Date.now()+timeoutMs;
 for(const w of windows){
  if(!w||w.isDestroyed())continue;
  await new Promise((resolve,reject)=>{
   const wc=w.webContents;
   let timer,settled=false;
   function finish(error){
    if(settled)return;settled=true;clearTimeout(timer);
    w.removeListener('closed',closed);wc?.removeListener('will-prevent-unload',veto);
    if(error)reject(error);else resolve();
   }
   const closed=()=>finish(),veto=()=>finish(Error('Studio has pending changes or a file operation.'));
   w.once('closed',closed);wc?.once('will-prevent-unload',veto);
   timer=setTimeout(()=>finish(Error('Studio windows did not close')),Math.max(0,deadline-Date.now()));
   try{w.close()}catch(e){finish(e)}
  });
 }
}
module.exports={closeForUpdate};
