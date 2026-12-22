let imported=null, linkedHandle=null, linkedName="", baseline=null, savedHTML=null, needsUpgrade=false, writing=false, loading=false, projectOpening=false, autoTimer, rememberedHandle=null, projectReady=false, closing=false;
const PROJECT_DB="jamie.overlay.project.v1", PROJECT_PREF="jamie.overlay.editor.v1";
function projectDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(PROJECT_DB,1);req.onupgradeneeded=()=>req.result.createObjectStore("project");req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
async function projectRecord(mode,value,key="linked"){const db=await projectDB();try{return await new Promise((resolve,reject)=>{const tx=db.transaction("project",mode),store=tx.objectStore("project"),req=mode==="readwrite"?store.put(window.desktopHandles?window.desktopHandles.pack(value):value,key):store.get(key);tx.oncomplete=()=>resolve(mode==="readonly"&&window.desktopHandles?window.desktopHandles.unpack(req.result):req.result);tx.onerror=tx.onabort=()=>reject(tx.error||req.error)})}finally{db.close()}}
function projectPrefs(){try{return JSON.parse(localStorage.getItem(PROJECT_PREF)||"{}")||{}}catch{return {}}}
function storeProjectPrefs(){try{localStorage.setItem(PROJECT_PREF,JSON.stringify({auto:el("autoSave").checked,path:val("dragPath")}))}catch{}}
function sameDesign(){return baseline!==null&&JSON.stringify(config())===JSON.stringify(baseline)}
function dirtyProject(){return baseline!==null&&(!sameDesign()||needsUpgrade)}
function newLocalTicket(){return {id:crypto.randomUUID(),client:"unpaired",channel:"",device:"",expires:0,interval:5,unpaired:true}}
const projectBusy=()=>writing||loading||projectOpening;
function projectStatus(note){
 if(!projectReady)return;
 const projectState=el("projectState");
 projectState.textContent=writing?"Saving…":projectOpening||loading?"Opening…":imported?(needsUpgrade?"Source update needed":dirtyProject()?"Unsaved changes":"Saved"):rememberedHandle?"Reconnect your overlay":dirtyProject()?"Unsaved design":"New ad";
 projectState.dataset.tip=linkedName&&imported?"Linked overlay file|"+linkedName:"Project status|"+projectState.textContent;
 const dirty=dirtyProject(),canSave=!projectBusy()&&(!imported||!linkedHandle||dirty);
 el("saveProject").disabled=!canSave;
 el("saveProject").textContent=imported?"Save changes":"Create & save ad";
 el("saveProject").setAttribute("data-ready",String(canSave));
 el("discardProject").disabled=!dirty||projectBusy();
 el("discardProject").setAttribute("data-ready",String(dirty&&!projectBusy()));
 if(el("finishDialog").open)paintFinishDialog();
 el("createOffline").hidden=!!imported;
 el("createOffline").disabled=projectBusy();
 el("upgradeLink").hidden=!imported||!!linkedHandle;
 el("linkSource").disabled=el("copySource").disabled=projectBusy();
 if(note)el("projectNote").textContent=note;
 updateDrag();
 updatePairingUI();
}
function projectChanged(){
 if(!projectReady||loading)return;
 window.overlaySuite?.recordMessage?.();
 projectStatus();clearTimeout(autoTimer);
 if(imported&&linkedHandle&&dirtyProject()&&el("autoSave").checked&&!projectBusy()&&!el("finishDialog").open)autoTimer=setTimeout(()=>saveLinked(false,false,false),750);
}
function prepareSave(test){
 if(!imported)return;
 const target=el(test?"offline":"upgradeLink");
 target.download=linkedName||"Twitch Ad Marquee.html";
 const t=test?{...imported,once:{id:crypto.randomUUID(),expires:Date.now()+900000}}:imported;
 if(target.href)URL.revokeObjectURL(target.href);
 target.href=URL.createObjectURL(new Blob([render(t,config())],{type:"text/html"}));
}
function parseSource(html){
 const t=JSON.parse(html.match(/^const ticket=(.+);$/m)[1]),c=JSON.parse(html.match(/^const CONFIG=(.+);$/m)[1]);
 if(!/^[a-f0-9-]{36}$/i.test(t.id)||!/^\w+$/.test(t.client)||typeof t.device!=="string"||typeof c.message!=="string"||!Number.isFinite(c.seconds))throw Error("Not a generated source");
 delete t.once;return {t,c};
}
function applyDesign(c){
 for(const [id,v] of Object.entries({message:c.message,size:parseFloat(c.textSize),speed:c.seconds,color:c.textColor,weight:c.textWeight,dim:c.dimOpacity*100}))el(id).value=String(v);
 selectLook("");loadPlacement(c);el("channelDisplay").value=typeof c.channelDisplay==="string"?c.channelDisplay.slice(0,25):"";loadCSS(c);loadEffects(c.fx);
}
async function readSource(file,handle=null){
 if(file.size>MAX_MARQUEE_BYTES)throw Error("Source is too large");
 const html=await file.text(),{t,c}=parseSource(html);
 // Confirm at the replacement boundary, after asynchronous file reads.
 if(dirtyProject()&&!confirm("Replace the linked marquee and discard unsaved edits?"))return false;
 loading=true;clearTimeout(autoTimer);
 try{
  imported=t;linkedHandle=handle;linkedName=file.name;savedHTML=html;needsUpgrade=!html.includes(RENDERER_MARKER)||!html.includes("<!-- Twitch Ad Overlay Studio 1.1 -->")||!html.includes("JamieLinuxOverlayTestV3_Live");
  el("upgradeLink").hidden=false;el("offline").hidden=false;
  el("client").value=t.unpaired?"":t.client;el("channel").value=t.channelDisplay||t.channel||"";
  applyDesign(c);baseline=config();window.overlaySuite?.resetMessages?.();prepareSave(false);
  if(handle){rememberedHandle=handle;try{await projectRecord("readwrite",handle)}catch{el("projectNote").textContent="File linked for this session; browser could not remember it."}}
  else{rememberedHandle=null;try{await projectRecord("readwrite",null)}catch{}}
 }finally{loading=false}
 pairingLoaded(t,file.name);
 el("upgradeReport").textContent=t.unpaired?"Marquee loaded. Twitch is not connected yet.":"Source loaded; pairing ID retained.";
 projectStatus(handle?(needsUpgrade?"Source renderer update needed. Save changes, then refresh the existing OBS source. No new pairing required.":"Linked source restored. Changes can be saved in place."):"Manual import loaded. Link it to save in place, or download and replace it.");
 return true;
}
let fallbackImport=false;
function beginProjectOpen(){
 if(projectBusy())return false;
 projectOpening=true;clearTimeout(autoTimer);projectStatus();return true;
}
function endProjectOpen(){
 projectOpening=false;projectStatus();
 if(baseline!==null&&!sameDesign())projectChanged();
}
async function completeImport(file,handle=null){
 const prior=linkedHandle||rememberedHandle;let same=false;
 try{same=!!handle&&!!prior&&await handle.isSameEntry(prior)}catch{}
 if(!await readSource(file,handle))return false;
 if(!same)setKnownPath("");
 if(handle)await inferLinkedPath(handle);
 if(!dragURL()&&!window.desktopHandles&&location.protocol==="file:"&&confirm("Is the imported marquee saved in the same folder as Setup.html?")){
  setKnownPath(siblingURL(linkedName));
 }
 if(dragURL())switchWorkspace("design");
 else {switchWorkspace("connect");projectStatus("Marquee imported. Enter its location only if you need drag-and-drop.");}
 return true;
}
async function pickSource(copy=false){
 if(projectBusy())return;
 if(!window.showOpenFilePicker||fallbackImport){el("upgrade").click();return}
 if(!beginProjectOpen())return;
 try{
  let handle;
  try{
   const options={id:"marquee-files",types:[{description:"Private overlay HTML",accept:{"text/html":[".html",".htm"]}}],multiple:false};
   if(linkedHandle||rememberedHandle||marqueeFolder)options.startIn=linkedHandle||rememberedHandle||marqueeFolder;
   [handle]=await window.showOpenFilePicker(options);
  }catch(e){
   if(e.name==="AbortError")return;
   if(!window.desktopHandles&&["SecurityError","NotSupportedError","NotAllowedError"].includes(e.name)){
    fallbackImport=true;projectStatus("File linking is unavailable. Click Import existing marquee again to use your browser's normal file picker.");return;
   }
   projectStatus("Could not open the file picker: "+e.message);return;
  }
  try{
   if(copy){
    if(!window.desktopHandles?.copyMarquee)throw Error("Copy import requires the desktop application.");
    handle=await window.desktopHandles.copyMarquee(handle);
   }else if(window.studioDesktop&&!confirm("Link this existing HTML file? Saving changes will modify that file in place. Choose Import a copy instead to keep the original unchanged."))return;
   if(!await completeImport(await handle.getFile(),handle))return;
   if(copy)projectStatus("Suite copy imported. Original HTML unchanged. Point OBS at the copy when ready; do not run both paired sources simultaneously.");
  }
  catch(e){projectStatus("Could not import this marquee: "+e.message)}
 }finally{endProjectOpen()}
}
async function restoreProject(ask=false){
 if(!beginProjectOpen())return;
 try{
  await folderRecord();const h=rememberedHandle||await projectRecord("readonly");if(!h){await discoverMarquee(ask);return}
  rememberedHandle=h;
  if(await h.queryPermission({mode:"read"})!=="granted"&&(!ask||await h.requestPermission({mode:"read"})!=="granted")){projectStatus("Your source is remembered. Click Import existing marquee and select the remembered file to grant access again.");return}
  if(await readSource(await h.getFile(),h))await inferLinkedPath(h);
 }catch(e){if(await discoverMarquee(ask))return;projectStatus("Could not reopen the linked file. Link it again if it moved. "+e.message)}
 finally{endProjectOpen()}
}
async function saveLinked(test=false,interactive=true,newPair=false){
 if(projectBusy())return false;
 if(!newPair&&!imported&&!interactive)return false;
 const creating=!newPair&&!imported;
 if(creating&&(rememberedHandle||rememberedPairing())&&!confirm("An earlier marquee is remembered but not open. Create a separate marquee? Your old file and Twitch authorization will not be changed."))return false;
 const t=newPair?latest:(imported||newLocalTicket());if(!t){projectStatus("Request a pairing code first.");return false}
 if(newPair&&t.expires<=Date.now()){projectStatus("Pairing code expired. Request another code.");return false}
 if(newPair&&imported&&!linkedHandle){projectStatus("Link your existing HTML before reauthorizing so it can be updated in place.");return false}
 clearTimeout(autoTimer);writing=true;projectStatus();
 let h=linkedHandle,stream,chosen=false,success=false;
 try{
  if(!h){
   if(creating&&(window.desktopHandles||window.showDirectoryPicker)){
    if(!await prepareFirstMarqueeFolder()){projectStatus("Folder permission is needed to save your marquee.");return false}
   }
   if(!imported&&marqueeFolder)h=await createFreshMarqueeHandle();
   if(!h){
    if(!interactive)return false;
    if(!window.showSaveFilePicker){
     if(creating){
      const a=document.createElement("a");a.download=DEFAULT_MARQUEE;a.href=URL.createObjectURL(new Blob([render(t,config())],{type:"text/html"}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
      projectStatus("Download requested. Save the file, then use Import existing marquee to confirm its location before dragging into OBS. Twitch is optional.");return false;
     }
     projectStatus("Use Download updated marquee to save the file.");return false;
    }
    const options={id:"marquee-files",suggestedName:linkedName||DEFAULT_MARQUEE,types:[{description:"Overlay HTML",accept:{"text/html":[".html"]}}]};if(marqueeFolder||rememberedHandle)options.startIn=marqueeFolder||rememberedHandle;
    h=await showSaveFilePicker(options);
   }
   chosen=true;
  }
  const permission=await h.queryPermission({mode:"readwrite"});
  if(permission!=="granted"&&(!interactive||await h.requestPermission({mode:"readwrite"})!=="granted")){projectStatus("Write access needed. Click Save changes to grant permission.");return false}
  const currentHTML=await (await h.getFile()).text();
  if(!chosen&&savedHTML!==null){if(currentHTML!==savedHTML){
   let currentTicket;try{currentTicket=parseSource(currentHTML).t}catch{}if(!currentTicket||currentTicket.id!==(imported||t).id)throw Error("Source on disk is no longer the linked pairing. Reconnect before saving.");
   if(!interactive||!confirm("The source changed on disk (possibly synced from another PC). Overwrite it with these edits?")){projectStatus("Source changed on disk. Reconnect before saving or approve an overwrite.");return false}
  }}
  if(chosen){const existing=currentHTML;if(existing&&existing!==savedHTML){let other;try{other=parseSource(existing).t}catch{}if(!other||other.id!==(imported||t).id)throw Error("Choose the original source or a new empty file; refusing to overwrite another file or pairing.")}}
  const runtimeChanged=!!savedHTML&&!savedHTML.includes(RENDERER_MARKER);
  const design=config(),ticket=test?{...t,once:{id:crypto.randomUUID(),expires:Date.now()+900000}}:t;
  const html=render(ticket,design);stream=await h.createWritable(window.desktopHandles?{expectedHTML:currentHTML}:undefined);await stream.write(html);await stream.close();stream=null;
  imported=t;linkedHandle=h;rememberedHandle=h;linkedName=h.name;baseline=design;savedHTML=html;needsUpgrade=false;
  if(chosen)setKnownPath("");await inferLinkedPath(h);
  el("upgradeLink").hidden=false;el("offline").hidden=false;prepareSave(false);
  let remembered=true;try{await projectRecord("readwrite",h)}catch{remembered=false}
  projectStatus((test?"Saved with one-time test. Refresh OBS within 15 minutes.":"Saved in place. Wait for sync if needed, then refresh OBS.")+(remembered?"":" File access is not remembered by this browser."));
  pairingLoaded(t,linkedName);
  if(creating&&t.unpaired)projectStatus("Marquee saved. Add it to OBS and test now; connect Twitch whenever you are ready.");
  // The HTML on disk must be committed before OBS reloads it. Never reload
  // for ordinary styling edits, a new pairing, or a newly created source.
  if(runtimeChanged&&!newPair&&!creating&&!test){
   const result=await refreshUpgradedRuntime();
   if(result)projectStatus(result);
  }
  success=true;return true;
 }catch(e){if(stream)try{await stream.abort()}catch{}if(e.name!=="AbortError")projectStatus("Not saved: "+e.message);return false}
 finally{writing=false;projectStatus();if(success&&dirtyProject())projectChanged()}
}
function discardEdits(){if(!baseline||projectBusy())return;clearTimeout(autoTimer);loading=true;try{applyDesign(baseline);window.overlaySuite?.resetMessages?.();needsUpgrade=false}finally{loading=false}projectStatus("Edits discarded. The saved HTML was not changed.")}
function paintFinishDialog(){
 const dirty=dirtyProject()||!!window.overlaySuite?.dirty(),busy=projectBusy()||!!window.overlaySuite?.busy();
 el("finishNote").textContent=busy?"A save or load is in progress. Please keep Studio open.":dirty?"You have unsaved changes. Save or discard them before exiting. OBS keeps running.":"Are you sure you want to exit? Your saved overlay will keep running in OBS.";
 el("finishSave").hidden=!dirty;el("finishDiscard").hidden=!dirty;el("finishExit").hidden=dirty;
 for(const id of ["finishSave","finishDiscard","finishExit"])el(id).disabled=busy;
}
function requestFinish(){
 if(closing||el("finishDialog").open)return;
 clearTimeout(autoTimer);paintFinishDialog();el("finishDialog").showModal();
}
function cancelFinish(){el("finishDialog").close();projectChanged()}
async function finishEditor(){
 if(closing)return;
 if(projectBusy()||window.overlaySuite?.busy()||dirtyProject()||window.overlaySuite?.dirty()){
  paintFinishDialog();
  el("finishNote").textContent="Studio cannot exit while changes or an operation remain pending. Keep editing or retry.";
  return;
 }
 closing=true;el("finishDialog").close();clearTimeout(autoTimer);
 try{
  if(popupPreview&&!popupPreview.closed)popupPreview.close();
  clearLocalPreview();
  if(window.studioDesktop?.confirmExit){if(await window.studioDesktop.confirmExit()===false)throw Error("Exit was not accepted.");return}
  projectStatus("Finished. You can close this tab; OBS keeps running.");window.close();
 }catch(e){
  closing=false;requestFinish();el("finishNote").textContent="Could not close Studio: "+e.message;return;
 }
 closing=false;
}
function dragURL(){
 const raw=val("dragPath");if(!raw)return null;
 try{let u;if(/^file:\/\//i.test(raw))u=new URL(raw);else if(/^[a-z]:[\\/]/i.test(raw))u=new URL("file:///"+raw.replaceAll("\\","/").split("/").map((x,i)=>i?encodeURIComponent(x):x).join("/"));else if(raw.startsWith("/"))u=new URL("file://"+raw.split("/").map(encodeURIComponent).join("/"));else return null;
 if(u.protocol!=="file:"||u.search||u.hash||! /\.html?$/i.test(u.pathname))return null;return u.href;
 }catch{return null}
}
function obsDragURL(path){const u=new URL(path);u.searchParams.set("layer-name","Twitch Ad Marquee");return u.href}
function updateDrag(){el("adInstallShortcut").hidden=!imported;const a=el("dragSource"),url=dragURL();const ok=!!url&&!!imported&&!!savedHTML;a.href=ok?obsDragURL(url):"#";a.draggable=ok;a.setAttribute("aria-disabled",String(!ok));a.style.opacity=ok?"1":".5";el("dragNote").textContent=ok?"Ready to drag on this PC · "+linkedName:!imported?"Create and save your marquee first. Twitch is optional.":"Marquee linked. Confirm its location once if Studio cannot determine its path.";el("dragLabel").textContent="Drag Twitch Ad Marquee into OBS";el("cleanOBSName").disabled=!ok;el("fixLocation").hidden=!imported||ok;el("refreshExisting").disabled=!imported;el("installHint").textContent=ok?"Your saved marquee is ready. Drag it into OBS once, or refresh the existing source if it is already installed.":imported?"Your marquee is saved. Resolve its location in Settings before dragging it into OBS.":"Create your marquee to add it to OBS. Twitch is not required for testing.";el("pathHelp").hidden=!imported||ok;el("pathHelp").open=!!imported&&!ok}
el("dragSource").onclick=e=>e.preventDefault();
el("dragSource").ondragstart=e=>{const u=dragURL();if(!u||!imported||!savedHTML){e.preventDefault();return}const named=obsDragURL(u);e.dataTransfer.setData("text/uri-list",named);e.dataTransfer.setData("text/plain",named);e.dataTransfer.effectAllowed="copy"};
el("dragSource").ondragend=e=>{const path=dragURL();if(e.dataTransfer?.dropEffect==='copy'||e.dataTransfer?.dropEffect==='move')void cleanDroppedMarquee(path,true)};
el("dragPath").oninput=()=>{storeProjectPrefs();updateDrag()};
el("linkSource").onclick=()=>pickSource(false);
el("copySource").onclick=()=>pickSource(true);
el("copySource").hidden=!window.studioDesktop;
el("saveProject").onclick=()=>saveLinked();el("createOffline").onclick=async()=>{if(await saveLinked())switchWorkspace("source")};el("createLinked").onclick=()=>savePairingAndRefresh();
el("discardProject").onclick=()=>{if(confirm("Discard unsaved changes?"))discardEdits()};
el("autoSave").onchange=()=>{storeProjectPrefs();projectChanged()};
el("finishProject").onclick=requestFinish;
el("finishSave").onclick=async()=>{
 if(projectBusy()||window.overlaySuite?.busy())return;
 try{
  if(window.overlaySuite?.dirty()&&!await window.overlaySuite.export()||dirtyProject()&&!await saveLinked()){
   paintFinishDialog();el("finishNote").textContent="Save was cancelled or failed. Your remaining edits are still open.";return;
  }
  await finishEditor();
 }catch(e){paintFinishDialog();el("finishNote").textContent="Could not save before exiting: "+e.message}
};
el("finishDiscard").onclick=()=>{
 if(projectBusy()||window.overlaySuite?.busy())return;
 try{discardEdits();window.overlaySuite?.discard();void finishEditor()}
 catch(e){paintFinishDialog();el("finishNote").textContent="Could not discard edits: "+e.message}
};
el("finishExit").onclick=()=>void finishEditor();
el("finishCancel").onclick=cancelFinish;
el("finishDialog").addEventListener("cancel",e=>{e.preventDefault();cancelFinish()});
window.studioDesktop?.onCloseRequested?.(requestFinish);
function warnClose(e){if(!closing&&(dirtyProject()||projectBusy()||window.overlaySuite?.dirty()||window.overlaySuite?.busy())){e.preventDefault();e.returnValue=""}}
window.addEventListener("beforeunload",warnClose);
el("offline").onclick=e=>{if(linkedHandle){e.preventDefault();saveLinked(true)}else prepareSave(true)};
el("upgradeLink").onclick=e=>{if(linkedHandle){e.preventDefault();saveLinked()}else prepareSave(false)};
el("upgrade").onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(!beginProjectOpen())return;try{await completeImport(f)}finally{endProjectOpen()}}catch{el("upgradeReport").textContent="Select your generated marquee HTML (including older Twitch_Ad_Source.html files), not Setup.html."}finally{e.target.value=""}};
