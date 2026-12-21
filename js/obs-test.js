async function digest64(text){
 const buf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
 return btoa(String.fromCharCode(...new Uint8Array(buf)));
}
let obsConnectionChecking=false,obsTestFailure="";
function markOBSDisconnected(error){el("obsTestConnection").textContent="OBS disconnected.";el("obsConnectState").textContent=error.message;}
function recordOBSTestFailure(error){obsTestFailure=error.code==="OBS_CONNECTION"?"connection":"test";if(obsTestFailure==="connection")markOBSDisconnected(error);else el("obsTestConnection").textContent="OBS authenticated at "+val("host")+":"+val("port")+".";el("obsState").textContent=error.message;}
let activeOBSTest=null,liveTimer,liveHeartbeat,obsQueue=Promise.resolve(),obsGeneration=0,lastLiveDesign="";
let testIndicator=null,testIndicatorClock,stopFlashTimer,pendingEndless=false,pendingTarget=null,pendingConnection=null;
const testButtons=["10","60","full","showcase","endless"];
function clearTestIndicator(){
 clearInterval(testIndicatorClock);testIndicatorClock=null;testIndicator=null;
 if(typeof clearInlineShowcase==='function')clearInlineShowcase();
 for(const id of testButtons)el("obsTest-"+id).setAttribute("aria-pressed","false");
}
function paintTestIndicator(){
 if(!testIndicator)return;
 const t=testIndicator,left=t.endless?Infinity:Math.max(0,Math.ceil((t.endsAt-Date.now())/1000));
 if(!left){if(activeOBSTest&&!activeOBSTest.endless)clearOBSTest();else clearTestIndicator();el("liveOBSTest").checked=false;el("obsState").textContent="Test duration complete.";return}
 if(t.showcase&&typeof paintInlineShowcase==="function")paintInlineShowcase();
 for(const id of testButtons)el("obsTest-"+id).setAttribute("aria-pressed",String(id===t.id));
 el("obsState").textContent=t.label+" · "+(t.endless?"Endless — running until Stop":left+"s remaining")+(t.showcase?"":" · "+(el("liveOBSTest").checked?"Live design updates enabled.":"Live design updates paused."));
}
function startTestIndicator(id,startedAt,duration,endless=false){
 clearTestIndicator();
 testIndicator={id,label:({"10":"10s test","60":"60s test",full:"Full pass",showcase:"Showcase",endless:"Endless test"})[id],endsAt:startedAt+duration*1000,endless,showcase:id==="showcase"};
 paintTestIndicator();
 if(testIndicator)testIndicatorClock=setInterval(paintTestIndicator,250);
}
function flashStop(){
 const button=el("obsTest-stop");clearTimeout(stopFlashTimer);
 button.setAttribute("data-flash","true");
 stopFlashTimer=setTimeout(()=>button.setAttribute("data-flash","false"),350);
}
function clearOBSTest(){clearTimeout(liveTimer);clearInterval(liveHeartbeat);activeOBSTest=null;lastLiveDesign="";clearTestIndicator()}
// A single authenticated connection per revision. A vendor response acknowledges
// dispatch only, never browser visibility. Keep small events compatible with old HTML.
async function sendStudioEvent(request,name,data,target,live){
 async function emit(event_name,body){
  const result=await request("CallVendorRequest",{vendorName:"obs-browser",requestType:"emit_event",requestData:{event_name,event_data:{...body,target}}});
  if(result?.responseData?.success===false)throw Error("OBS browser plugin rejected the event.");
 }
 if(!data.design||!name.startsWith("OverlayStudio"))return emit(name,data);
 const block=128*1024;
 const assets=new Map(),added=[],previous=live&&!live.retry&&live.sent&&live.revision!==data.revision?live.media:null;
 // Never mutate the editor snapshot. Repeated layers and unchanged edits use IDs.
 const json=JSON.stringify(data,(key,value)=>{
  if(key!=="source"||typeof value!=="string"||!value.startsWith("data:"))return value;
  let id=assets.get(value);
  if(!id){
   id=previous?.get(value);
   if(!id){id=crypto.randomUUID();added.push([id,value])}
   assets.set(value,id);
  }
  return {asset:id};
 });
 if(json.length+[...assets.keys()].reduce((n,s)=>n+s.length,0)<block&&
    JSON.stringify(data).length<block){if(live)live.media=null;return emit(name,data)}
 const id=crypto.randomUUID(),wire=JSON.stringify({name,json,added}),total=Math.ceil(wire.length/block);
 let beat=Date.now();
 for(let i=0;i<total;i++){
  if(live?.cancelled)return;
  if(live&&Date.now()-beat>4500){await emit(name,{session:data.session});beat=Date.now()}
  await emit("OverlayStudioPart",{id,i,total,part:wire.slice(i*block,(i+1)*block)});
 }
 if(live)live.media=assets;
}
function obsEmit(name,data,target=imported?.id,live){
 if(!target)return Promise.reject(Error('Link or create a marquee before testing in OBS.'));
 return withOBSRequests(request=>sendStudioEvent(request,name,data,target,live));
}
function enqueueOBS(fn){
 const connection=obsConnectionRevision;
 const run=()=>{if(connection!==obsConnectionRevision)throw obsConnectionError("OBS settings changed. Retry on the selected connection.");return fn()};
 const job=obsQueue.then(run,run);obsQueue=job.catch(()=>{});return job;
}
function queueLiveOBS(force=false){
 if(!activeOBSTest||loading||!el("liveOBSTest").checked&&!force)return;
 clearTimeout(liveTimer);
 liveTimer=setTimeout(()=>void updateLiveOBS(force),force?0:180);
}
async function updateLiveOBS(force=false){
 const test=activeOBSTest;if(!test)return;
 if(test.updating){test.pending=true;test.pendingForce=!!test.pendingForce||force;return}
 if(test.connection!==obsConnectionRevision){clearOBSTest();el("liveOBSTest").checked=false;el("obsState").textContent="OBS connection changed. Previous test will expire.";return}
 if(test.target!==imported?.id){clearOBSTest();el("liveOBSTest").checked=false;el("obsState").textContent="Marquee changed. Previous endless test will expire automatically.";return}
 if(!test.endless&&Date.now()>=test.startedAt+test.duration*1000){clearOBSTest();el("liveOBSTest").checked=false;el("obsState").textContent="Test duration complete.";return}
 const live=el("liveOBSTest").checked,design=live?config():test.design;
 const serialized=JSON.stringify(design);if(!force&&serialized===lastLiveDesign)return;
 test.updating=true;
 try{await enqueueOBS(async()=>{
  if(activeOBSTest!==test||test.connection!==obsConnectionRevision)return;
  await obsEmit("JamieLinuxOverlayTestV3_Live",{id:test.id,startedAt:test.startedAt,duration:test.duration,endless:test.endless,design},test.target);
  lastLiveDesign=serialized;
 })}catch(e){if(activeOBSTest===test){clearOBSTest();el("liveOBSTest").checked=false;recordOBSTestFailure(e)}}finally{
  test.updating=false;
  if(activeOBSTest===test&&test.pending){
   const pendingForce=test.pendingForce;test.pending=false;test.pendingForce=false;
   queueLiveOBS(pendingForce);
  }
 }
}
async function sendOBS(seconds,fullPass=false){
 // Connection checks should not cancel an already-running test.
 if(seconds===null){
  if(obsConnectionChecking)return;
  obsConnectionChecking=true;
  const revision=obsConnectionRevision;
  try{
   await enqueueOBS(async()=>{if(revision!==obsConnectionRevision)return;await withOBSRequests(async()=>{})});
   if(revision===obsConnectionRevision){el("obsTestConnection").textContent="OBS authenticated at "+val("host")+":"+val("port")+".";el("obsConnectState").textContent="OBS connection authenticated."}
  }
  catch(e){if(revision===obsConnectionRevision){markOBSDisconnected(e)}}
  finally{obsConnectionChecking=false}
  return;
 }
 const previousConnection=activeOBSTest?.connection??testIndicator?.connection??pendingConnection;
 const target=seconds===0?(activeOBSTest?.target||testIndicator?.target||pendingTarget||imported?.id):imported?.id;
 const connection=obsConnectionRevision;
 const generation=++obsGeneration;obsTestFailure="";clearOBSTest();pendingEndless=seconds==="endless";pendingTarget=target;pendingConnection=connection;
 if(!target){pendingEndless=false;pendingTarget=null;pendingConnection=null;el("liveOBSTest").checked=false;obsTestFailure="test";el("obsState").textContent="Link or create a marquee before testing in OBS.";return}
 if(seconds===0){el("liveOBSTest").checked=false;flashStop();if(previousConnection!==undefined&&previousConnection!==connection){el("obsState").textContent="OBS connection changed. Previous test will expire.";pendingTarget=null;pendingConnection=null;return}}
 const report=msg=>{if(generation!==obsGeneration)return;el("obsState").textContent=msg;if(seconds===null)el("obsConnectState").textContent=msg};
 el("obsTestConnection").textContent="Checking OBS connection…";
 try{
  await enqueueOBS(async()=>{
   if(generation!==obsGeneration)return;
   if(seconds!==0&&target!==imported?.id)throw Error("Marquee changed before the test started.");
   if(seconds===null){await withOBSRequests(async()=>{});return}
   if(seconds===0){await obsEmit("JamieLinuxOverlayTestV1_0",{},target);return}
   const endless=seconds==="endless",duration=endless?0:Number(seconds),design=config(),startedAt=Date.now();
   if(!endless&&(!Number.isFinite(duration)||duration<2||duration>300))throw Error("Invalid test duration.");
   if(seconds===96&&!fullPass){
    el("liveOBSTest").checked=false;
    await obsEmit("JamieLinuxOverlayTestV1_96",{design},target);
    if(generation===obsGeneration){startTestIndicator("showcase",startedAt,names.length*6);if(testIndicator){testIndicator.target=target;testIndicator.connection=connection}if(typeof startInlineShowcase==="function")startInlineShowcase(design,startedAt)}
    return;
   }
   const test={id:crypto.randomUUID(),startedAt,duration,endless,design,target,connection};
   await obsEmit("JamieLinuxOverlayTestV3_Start",test,test.target);
   if(generation!==obsGeneration)return;
   if(connection!==obsConnectionRevision)throw obsConnectionError("OBS settings changed.");
   activeOBSTest=test;lastLiveDesign=JSON.stringify(design);
   startTestIndicator(endless?"endless":fullPass?"full":String(seconds),startedAt,duration,endless);
   // Edits during the initial OBS request must not be lost.
   if(el("liveOBSTest").checked&&JSON.stringify(config())!==lastLiveDesign)queueLiveOBS();
   if(endless)liveHeartbeat=setInterval(()=>void updateLiveOBS(true),5000);
  });
  if(generation!==obsGeneration)return;
  el("obsTestConnection").textContent="OBS authenticated at "+val("host")+":"+val("port")+".";
  if(seconds===0)report("Stop request sent to OBS.");
  else if(testIndicator)paintTestIndicator();
 }catch(e){if(generation===obsGeneration){clearOBSTest();el("liveOBSTest").checked=false;recordOBSTestFailure(e)}}
 finally{if(generation===obsGeneration){pendingEndless=false;pendingTarget=null}}
}
el("liveOBSTest").onchange=()=>{
 if(el("liveOBSTest").checked){
  if(activeOBSTest?.endless){queueLiveOBS(true);paintTestIndicator();return}
  if(!pendingEndless)return sendOBS("endless");
 }else if(activeOBSTest?.endless||pendingEndless)return sendOBS(0);
 else if(activeOBSTest){activeOBSTest.design=config();paintTestIndicator()}
};
