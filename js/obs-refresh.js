// Refresh only the browser input using this marquee; never create duplicate sources.
function normalizedSourcePath(value){
 try{let p=String(value||'');if(/^file:\/\//i.test(p)){const u=new URL(p);if(u.host&&u.host!=='localhost')return '';p=decodeURIComponent(u.pathname).replace(/^\/(?=[a-z]:)/i,'')}p=p.replaceAll('\\','/');return /^[a-z]:\//i.test(p)?p.toLowerCase():p}catch{return ''}
}
function browserFilePath(settings={}){
 return settings.is_local_file?settings.local_file||"":/^file:\/\//i.test(settings.url||"")?settings.url:"";
}
function sameSourcePath(a,b){const key=normalizedSourcePath(a);return !!key&&key===normalizedSourcePath(b)}
function sourcePathName(p){return normalizedSourcePath(p).split('/').pop()||''}
async function confirmInputFile(request,inputName,path){
 const {inputSettings}=await request("GetInputSettings",{inputName});
 if(!sameSourcePath(browserFilePath(inputSettings),path))throw Error("Source changed during refresh. List OBS sources again.");
}
function obsConnectionError(message){const error=Error(message);error.code='OBS_CONNECTION';return error}
async function withOBSRequests(run){
 const host=val('host'),port=Number(val('port')),password=el('password').value,connection=obsConnectionRevision;
 const parts=host.split('.').map(Number),[a,b]=parts;
 if(parts.length!==4||parts.some((x,i)=>!Number.isInteger(x)||x<0||x>255||String(x)!==host.split('.')[i])||!(host==='127.0.0.1'||a===10||a===192&&b===168||a===172&&b>=16&&b<=31)||!Number.isInteger(port)||port<1||port>65535||!password)throw obsConnectionError('Configure OBS WebSocket in Connect first.');
 return new Promise((resolve,reject)=>{
  let ws,finished=false,stage=0;const pending=new Map();let timer;
  const finish=(err,result)=>{if(finished)return;finished=true;clearTimeout(timer);for(const p of pending.values())p.reject(err||Error('Connection closed'));pending.clear();try{ws?.close()}catch{};err?reject(err):resolve(result)};
  const send=(op,d)=>ws.send(JSON.stringify({op,d}));
  const request=(requestType,requestData={})=>new Promise((resolve,reject)=>{
   if(finished)return reject(Error('Connection closed'));
   if(connection!==obsConnectionRevision)return reject(obsConnectionError("OBS settings changed. Retry on the selected connection."));
   const requestId=crypto.randomUUID();pending.set(requestId,{resolve,reject});
   try{send(6,{requestType,requestId,requestData})}catch(e){pending.delete(requestId);reject(e)}
  });
  // A responsive peer may need more than 15 seconds for a large transfer.
  function progress(){clearTimeout(timer);timer=setTimeout(()=>finish(obsConnectionError('OBS refresh timed out.')),15000)}
  try{ws=new WebSocket('ws://'+host+':'+port);progress();
   ws.onerror=()=>finish(obsConnectionError('Could not connect to OBS.'));ws.onclose=()=>finish(obsConnectionError('OBS connection closed. Check WebSocket settings.'));
   ws.onmessage=async e=>{if(finished)return;try{const {op,d}=JSON.parse(e.data);
    if(op===0&&stage===0){stage=1;const auth=d.authentication;if(!auth?.salt||!auth.challenge)throw obsConnectionError('Enable OBS WebSocket authentication.');const authentication=await digest64(await digest64(password+auth.salt)+auth.challenge);if(!finished){if(connection!==obsConnectionRevision)throw obsConnectionError('OBS settings changed.');stage=2;progress();send(1,{rpcVersion:1,eventSubscriptions:0,authentication})}}
    else if(op===2&&stage===2){stage=3;progress();if(connection!==obsConnectionRevision)throw obsConnectionError('OBS settings changed.');try{finish(null,await run(request))}catch(e){finish(e)}}
    else if(op===7&&stage===3){const p=pending.get(d.requestId);if(!p)return;progress();pending.delete(d.requestId);if(d.requestStatus?.result)p.resolve(d.responseData||{});else p.reject(Error(d.requestStatus?.comment||'OBS rejected the request.'))}
   }catch(e){finish(e)}};
  }catch(e){finish(e)}
 });
}
async function findMarqueeInput(request,path,name,confirmMatch){
 const {inputs=[]}=await request('GetInputList',{inputKind:'browser_source'});const exact=[],named=[];
 for(const input of inputs){const {inputSettings:s={}}=await request('GetInputSettings',{inputName:input.inputName});const p=browserFilePath(s);if(!normalizedSourcePath(p))continue;
  const item={name:input.inputName,path:p};if(sameSourcePath(p,path))exact.push(item);else if(sourcePathName(p).toLowerCase()===name.toLowerCase())named.push(item);
 }
 if(exact.length===1)return exact[0];if(exact.length>1)throw Error('More than one OBS source uses this path. Refresh the intended source manually.');
 if(named.length===1&&confirmMatch(named[0]))return named[0];
 throw Error(named.length>1?'Multiple matching OBS sources. Refresh the intended source manually.':'No confirmed existing marquee source. Add it once or refresh it manually.');
}
let refreshingMarquee=false;
function refreshStatus(message){for(const id of ["refreshReport","refreshSourceReport"])el(id).textContent=message;}
async function refreshMarquee(){
 if(refreshingMarquee)return false;if(!imported||!savedHTML){refreshStatus('Save or link your marquee first.');return false}
 refreshingMarquee=true;refreshStatus('Looking for your existing OBS browser source…');
 const target=imported.id,path=dragURL(),nameAtStart=linkedName;
 const current=()=>imported?.id===target&&dragURL()===path&&linkedName===nameAtStart;
 try{
  const name=await enqueueOBS(()=>{
   if(!current())throw Error("Linked marquee changed.");
   return withOBSRequests(async request=>{
    const item=await findMarqueeInput(request,path,nameAtStart,item=>confirm('Refresh OBS source “'+item.name+'” at '+item.path+'? Confirm it uses the saved marquee and any OneDrive sync has finished.'));
    await confirmInputFile(request,item.name,item.path);
    if(!current())throw Error("Linked marquee changed.");
    await request('PressInputPropertiesButton',{inputName:item.name,propertyName:'refreshnocache'});
    return item.name;
   });
  });
  refreshStatus('OBS accepted the refresh for '+name+'. Check OBS for the Twitch connection message.');return true
 }
 catch(e){refreshStatus(e.message+' In OBS, right-click the existing browser source → Refresh. If not installed, use Add to OBS.');return false}
 finally{refreshingMarquee=false}
}

// OBS names local-file drops after the filename, ignoring URL layer-name metadata.
// Only rename an exact-path browser input with OBS's default filename-based name.
const MARQUEE_OBS_NAME='Twitch Ad Marquee';
async function cleanMarqueeInputName(request,path,current=()=>true){
 const target=normalizedSourcePath(path);if(!target)throw Error('Resolve the saved marquee location first.');
 const {inputs=[]}=await request('GetInputList');const matches=[];
 for(const input of inputs){
  if(input.inputKind!=='browser_source'&&input.unversionedInputKind!=='browser_source')continue;
  const {inputSettings:s={}}=await request('GetInputSettings',{inputName:input.inputName});
  if(s.is_local_file&&sameSourcePath(s.local_file,target))matches.push(input);
 }
 if(matches.length!==1)throw Error(matches.length?'Multiple OBS sources use this file. Rename the intended source manually.':'No matching local marquee source found.');
 const input=matches[0],name=input.inputName,filename=target.split('/').pop();
 if(name===MARQUEE_OBS_NAME)return {name,changed:false};
 // OBS may append " (2)" to duplicate names; preserve all intentionally custom names.
 const stem=name.replace(/ \(\d+\)$/,'');
 if(stem.toLowerCase()!==filename.toLowerCase())return {name,changed:false};
 if(inputs.some(i=>i.inputName===MARQUEE_OBS_NAME))throw Error('An OBS source already uses the name '+MARQUEE_OBS_NAME+'.');
 await confirmInputFile(request,name,path);
 if(!current())throw Error('Linked marquee changed.');
 await request('SetInputName',{inputName:name,newInputName:MARQUEE_OBS_NAME});
 return {name:MARQUEE_OBS_NAME,changed:true};
}
let namingMarquee=false;
async function cleanDroppedMarquee(path=dragURL(),automatic=false){
 if(namingMarquee||!imported||!savedHTML||!path)return false;
 // A drop from this PC only implies an intended rename in local OBS.
 if(automatic&&(val('host')!=='127.0.0.1'||!el('password').value))return false;
 namingMarquee=true;
 const report=el('refreshSourceReport');
 try{
  const target=imported.id,current=()=>imported?.id===target&&sameSourcePath(path,dragURL());
  const result=await enqueueOBS(()=>{if(!current())throw Error('Linked marquee changed.');return withOBSRequests(request=>cleanMarqueeInputName(request,path,current))});
  report.textContent=result.changed?'OBS source renamed to '+result.name+'.':result.name===MARQUEE_OBS_NAME?'OBS source name is already correct.':'Existing custom source name preserved: '+result.name+'.';
  return true;
 }catch(e){if(!automatic)report.textContent=e.message+' You can also rename the source in OBS.';return false}
 finally{namingMarquee=false}
}

// An automatic refresh is restricted to exact paths in OBS on this PC.
// Multiple inputs pointing at that same file all need the same runtime.
// Never guess using the filename, create inputs, or refresh an active stream.
async function refreshExactRuntimeInputs(request,path){
 const target=normalizedSourcePath(path);
 if(!target)throw Error("Source path is not resolved.");
 const stream=await request("GetStreamStatus"),record=await request("GetRecordStatus");
 if(stream.outputActive!==false||record.outputActive!==false)throw Error("Automatic refresh deferred while streaming or recording.");
 const {inputs=[]}=await request("GetInputList",{inputKind:"browser_source"});
 const matches=[];
 for(const input of inputs){
  const {inputSettings:s={}}=await request("GetInputSettings",{inputName:input.inputName});
  const p=browserFilePath(s);
  if(sameSourcePath(p,target))matches.push(input.inputName);
 }
 if(!matches.length)throw Error("No exact matching OBS source.");
 for(const inputName of matches){
  await confirmInputFile(request,inputName,path);
  await requireIdleOBS(request);
  await request("PressInputPropertiesButton",{inputName,propertyName:"refreshnocache"});
 }
 return matches.length;
}
async function refreshUpgradedRuntime(){
 const fallback="Renderer upgraded. Refresh the existing OBS source once before testing.";
 // A remote PC can still be waiting for file synchronization. Do not reload
 // that copy automatically, or try to guess its corresponding local path.
 if(val("host")!=="127.0.0.1"||!el("password").value||!dragURL())return fallback;
 try{
  const file=dragURL(),target=imported?.id;
  const count=await enqueueOBS(()=>{if(imported?.id!==target||dragURL()!==file)throw Error("Linked marquee changed.");return withOBSRequests(request=>refreshExactRuntimeInputs(request,file))});
  const message="Renderer upgraded. OBS accepted a refresh for "+count+" matching "+(count===1?"source.":"sources.");
  refreshStatus(message);return message;
 }catch(e){const message=fallback+" "+e.message;refreshStatus(message);return message}
}

async function requireIdleOBS(request){
 for(const op of ["GetStreamStatus","GetRecordStatus"])
  if((await request(op)).outputActive!==false)throw Error("Stop streaming and recording before changing sources.");
}
// Explicit Add action only. Never change the active program during a broadcast.
async function installVisualSource(request,file,output){
 if(!file||!/.+\.html?$/i.test(file))throw Error("Save a visual HTML design first.");
 await requireIdleOBS(request);
 const {inputs}=await request("GetInputList");
 const matches=[];
 for(const input of inputs){
  if(![input.inputKind,input.unversionedInputKind].includes("browser_source"))continue;
  const {inputSettings:s}=await request("GetInputSettings",{inputName:input.inputName});
  const p=browserFilePath(s);
  if(sameSourcePath(p,file))matches.push(input.inputName);
 }
 if(matches.length>1)throw Error("Multiple browser sources use this file. Select the intended one in OBS.");
 if(matches.length){
  await confirmInputFile(request,matches[0],file);
  await requireIdleOBS(request);
  await request("PressInputPropertiesButton",{inputName:matches[0],propertyName:"refreshnocache"});
  return "Refreshed "+matches[0];
 }
 const {currentProgramSceneName:sceneName}=await request("GetCurrentProgramScene");
 if(!sceneName)throw Error("Select a scene in OBS.");
 const stem=file.split(/[\\/]/).pop().replace(/\.html?$/i,"");
 let inputName=stem,index=1;
 while(inputs.some(v=>v.inputName===inputName))inputName=stem+" ("+(++index)+")";
 await requireIdleOBS(request);
 await request("CreateInput",{sceneName,inputName,inputKind:"browser_source",sceneItemEnabled:true,
  inputSettings:{is_local_file:true,local_file:file,width:output.width,height:output.height,shutdown:false}});
 return "Added "+inputName+" to "+sceneName;
}

// Resolve on the OBS host. Never infer a remote folder from the editor's filesystem.
async function visualInputs(request){
 const {inputs}=await request("GetInputList",{inputKind:"browser_source"});
 const rows=[];
 for(const {inputName} of inputs){
  const {inputSettings:s}=await request("GetInputSettings",{inputName});
  const file=browserFilePath(s);
  if(file&&/\.html?$/i.test(file))rows.push({inputName,file});
 }
 return rows;
}
async function refreshVisualInput(request,choice){
 for(const op of ["GetStreamStatus","GetRecordStatus"])
  if((await request(op)).outputActive!==false)throw Error("Refresh is unavailable while streaming or recording.");
 const rows=await visualInputs(request);
 if(!rows.some(r=>r.inputName===choice.inputName&&r.file===choice.file))
  throw Error("Source changed. List OBS sources again.");
 await requireIdleOBS(request);
 await request("PressInputPropertiesButton",{inputName:choice.inputName,propertyName:"refreshnocache"});
}
