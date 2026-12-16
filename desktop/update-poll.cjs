'use strict';
const UPDATE_INTERVAL_MS=30*60*1000;
// A single window-scoped poll. No background service, downloads, or installation.
function createUpdatePoll(check,{canCheck=()=>true,schedule=setInterval,cancel=clearInterval}={}){
 let timer=null,running=false,generation=0;
 function start(){
  if(timer!==null)return;
  const epoch=++generation;
  timer=schedule(async()=>{
   if(epoch!==generation||running||!canCheck())return;
   running=true;
   try{await check()}catch{/* A later interval or manual check can retry. */}
   finally{running=false}
  },UPDATE_INTERVAL_MS);
  timer?.unref?.();
 }
 function stop(){
  ++generation;
  if(timer!==null){cancel(timer);timer=null}
 }
 return {start,stop};
}
module.exports={createUpdatePoll,UPDATE_INTERVAL_MS};
