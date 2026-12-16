'use strict';
// Close the renderer and preview windows before starting the visible NSIS updater.
// A cancelled close must never launch the installer or bypass unsaved-edit protection.
function closeForUpdate(windows,timeoutMs=15000){
 const open=windows.filter(w=>!w.isDestroyed());
 if(!open.length)return Promise.resolve();
 return new Promise((resolve,reject)=>{
  const remaining=new Set(open);
  const listeners=new Map();
  let timer;
  function cleanup(){clearTimeout(timer);for(const [w,fn] of listeners)w.removeListener('closed',fn)}
  function finish(){if(!remaining.size){cleanup();resolve()}}
  for(const w of open){
   const fn=()=>{remaining.delete(w);finish()};
   listeners.set(w,fn);w.once('closed',fn);
  }
  timer=setTimeout(()=>{cleanup();reject(Error('Studio windows did not close'))},timeoutMs);
  try{for(const w of open){if(w.isDestroyed()){remaining.delete(w);finish()}else w.close()}}catch(e){cleanup();reject(e)}
 });
}
module.exports={closeForUpdate};
