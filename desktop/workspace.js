// Layout and preferences only. No generated overlay state is modified.
function selectSetupPage(name){
 if(document.documentElement?.dataset)document.documentElement.dataset.suiteSetupPage=name;
 for(const key of ["Twitch","Files","OBS","Approval","Source"]){
  el("setup"+key+"Page").hidden=key!==name;
  el("setup"+key).setAttribute("aria-pressed",String(key===name));
 }
}
// Adaptive Fit uses the entire available surface at a uniform scale.
// Exact mode preserves the OBS artboard's native aspect ratio.
function canvasGeometry(width,height,zoom=0,exact=false){
 return StudioView.geometry(width,height,1920,1080,zoom,!exact,exact);
}
function canvasZoomPercent(value){return Math.max(5,Math.min(400,Math.round(value)))}
(()=>{
 const native=window.studioDesktop;if(!native?.preferences)return;
 const root=document.documentElement,edit=el("edit"),well=el("suiteCanvasWell"),stage=el("stage");
 StudioView.mount();
 const key="jamie.overlay.layout.v2";let saved={};try{saved=JSON.parse(localStorage.getItem(key)||"{}")||{}}catch{}
 let {width:dockWidth,hidden:collapsed}=StudioView.getDock(),dock=saved.dock==="materials"?"materials":"properties";
 let zoom=0,exactCanvas=false,panX=0,panY=0,drag=null,split=null,prefs={scale:1,rememberWindow:true,graphicsBackend:'auto',restartRequired:false},prefBusy=false,materialPage=0,materialCapacity=16,reflowFrame=0;
 const persist=()=>{StudioView.setDock(dockWidth,collapsed);try{localStorage.setItem(key,JSON.stringify({width:dockWidth,dock,collapsed,page:el("propertyPage").value}))}catch{}};
 StudioView.subscribe(d=>{dockWidth=d.width;collapsed=d.hidden;paintDock()});
 const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
 function layoutCanvas(){
  if(edit.hidden||!well.clientWidth||!well.clientHeight)return;
  const {scale,w,h}=canvasGeometry(well.clientWidth,well.clientHeight,zoom,exactCanvas);
  well.style.background=el("back").value;
  panX=clamp(panX,-Math.max(0,(w-well.clientWidth)/2),Math.max(0,(w-well.clientWidth)/2));
  panY=clamp(panY,-Math.max(0,(h-well.clientHeight)/2),Math.max(0,(h-well.clientHeight)/2));
  Object.assign(stage.style,{width:w+"px",height:h+"px",left:"calc(50% + "+panX+"px)",top:"calc(50% + "+panY+"px)"});
  well.dataset.pannable=String(w>well.clientWidth+.5||h>well.clientHeight+.5);
  const percent=Math.round(scale*100);
  el("canvasActual").textContent=percent+"%";
  el("canvasZoomReadout").textContent=zoom?(exactCanvas?"16:9":""):(exactCanvas?"Fit 16:9":"Fit");
  el("canvasZoomSlider").value=String(canvasZoomPercent(percent));
  if(document.activeElement!==el("canvasZoomValue"))el("canvasZoomValue").value=String(percent);
 }
 function setZoom(cmd){
  if(activeWorkspace!=="design")switchWorkspace("design");
  const fit=canvasGeometry(well.clientWidth||768,well.clientHeight||432,0,exactCanvas).fit;
  if(cmd==="canvas-fit"||cmd==="canvas-fit-exact"){zoom=0;exactCanvas=cmd==="canvas-fit-exact";panX=panY=0}
  else if(cmd==="canvas-actual"){zoom=1;exactCanvas=true;panX=panY=0}
  else if(cmd==="canvas-in"||cmd==="canvas-out")zoom=canvasZoomPercent((zoom||fit)*100+(cmd==="canvas-in"?5:-5))/100;
  layoutCanvas();
 }
 function setZoomPercent(value){
  if(!Number.isFinite(value))return;
  zoom=canvasZoomPercent(value)/100;
  layoutCanvas();
 }
 const zoomPanel=el("canvasZoomPanel"),zoomButton=el("canvasActual"),zoomValue=el("canvasZoomValue");
 function closeZoom(focus=false){zoomPanel.hidden=true;zoomButton.setAttribute("aria-expanded","false");if(focus)zoomButton.focus()}
 zoomButton.onclick=()=>{if(!zoomPanel.hidden){closeZoom();return}layoutCanvas();zoomPanel.hidden=false;zoomButton.setAttribute("aria-expanded","true")};
 el("canvasZoomDone").onclick=()=>closeZoom(true);
 el("canvasZoomSlider").oninput=()=>{setZoomPercent(Number(el("canvasZoomSlider").value));zoomValue.value=el("canvasZoomSlider").value};
 zoomValue.onchange=()=>{if(zoomValue.value.trim())setZoomPercent(Number(zoomValue.value));zoomValue.value=String(Math.round((zoom||canvasGeometry(well.clientWidth,well.clientHeight,0,exactCanvas).fit)*100))};
 zoomValue.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();zoomValue.onchange();closeZoom(true)}});
 el("canvasFitExact").onclick=()=>{setZoom("canvas-fit-exact");closeZoom(true)};
 el("canvasResetActual").onclick=()=>{setZoom("canvas-actual");closeZoom(true)};
 document.addEventListener("pointerdown",e=>{if(!zoomPanel.hidden&&!zoomPanel.contains(e.target)&&!zoomButton.contains(e.target))closeZoom()});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!zoomPanel.hidden){e.preventDefault();closeZoom(true)}});
 function showDock(name){
  dock=name==="effects"?"properties":name;collapsed=false;
  if(name==="effects")selectPropertyPage("effects");
  else if(name==="properties"&&isEffectPage())selectPropertyPage("overview");
  paintDock();persist();
 }
 function paintDock(){
  root.style.setProperty("--studio-dock-width",dockWidth+"px");
  edit.dataset.dockCollapsed=String(collapsed);
  el("materialDock").hidden=dock!=="materials";
  el("propertyDock").hidden=dock!=="properties";
  edit.dataset.inspector=dock;
  syncDockTabs();
  el("restoreDock").hidden=!collapsed;
  el("dockHandle").setAttribute("aria-valuenow",String(Math.round(dockWidth)));
  scheduleReflow();
 }
 const overviewGroups=["content","appearance","display","transitions"],effectGroups=["finish","depth","shadow","type"];
 function isEffectPage(){return ["effects",...effectGroups].includes(el("propertyPage").value)}
 function syncDockTabs(){
  el("showMaterials").setAttribute("aria-pressed",String(dock==="materials"));
  el("showProperties").setAttribute("aria-pressed",String(dock==="properties"&&!isEffectPage()));
  el("showEffects").setAttribute("aria-pressed",String(dock==="properties"&&isEffectPage()));
 }
 const groupNodes=()=>Array.from(el("propertyDock").querySelectorAll("[data-prop-page]"));
 function selectPropertyPage(name){
  if(!Array.from(el("propertyPage").options).some(o=>o.value===name))name="overview";
  el("propertyPage").value=name;
  materialPage=0;syncDockTabs();persist();scheduleReflow();
 }
 function scheduleReflow(){
  if(reflowFrame)return;
  reflowFrame=requestAnimationFrame(()=>{reflowFrame=0;reflowInspector();layoutCanvas()});
 }
 function reflowInspector(){
  if(edit.hidden||collapsed)return;
  const work=el("work"),props=el("propertyDock"),materials=el("materialDock"),tabs=work.querySelector(".dockTabs"),picker=el("propertyPage");
  const available=work.clientHeight-tabs.offsetHeight;
  if(available<=0)return;
  const nodes=groupNodes(),page=picker.value;
  const groups=page==="overview"?overviewGroups:page==="effects"?effectGroups:[page];
  props.dataset.page=page;
  materials.dataset.shelf="false";
  props.classList.remove("compactOverflow");
  if(dock==="properties"){
   // Fit the largest useful set of groups. Individual groups remain selectable
   // when the window is short or the interface is scaled up.
   materials.hidden=true;
   props.style.flex="1 1 0";props.style.height="";
   for(const node of nodes){node.hidden=!groups.includes(node.dataset.propPage);if(node.tagName==="DETAILS")node.open=true}
   let shown=[...groups];
   while(shown.length>1&&props.scrollHeight>props.clientHeight+2){
    const remove=shown.pop();
    for(const n of nodes)if(n.dataset.propPage===remove)n.hidden=true;
   }
   props.classList.toggle("compactOverflow",props.scrollHeight>props.clientHeight+2);
   const remaining=props.clientHeight-props.scrollHeight;
   // scrollHeight is at least clientHeight; measure the final visible group
   // to find the actual unused area inside the inspector.
   const visible=nodes.filter(n=>!n.hidden),last=visible.at(-1);
   const used=last?Math.ceil(last.getBoundingClientRect().bottom-props.getBoundingClientRect().top)+9:available;
   if(available-used>=118){
    props.style.flex="0 0 auto";props.style.height=used+"px";
    materials.hidden=false;materials.dataset.shelf="true";
   }
  }else{materials.hidden=false;props.hidden=true}
  if(!materials.hidden)layoutMaterials();
 }
 function layoutMaterials(){
  const materials=el("materialDock"),gallery=el("gallery"),tiles=Array.from(gallery.children),pager=materials.querySelector(".materialPager"),title=materials.querySelector(".materialShelfTitle");
  if(!tiles.length||!materials.clientHeight)return;
  const theme=el("themeTransfer"),shelf=materials.dataset.shelf==="true";
  // Measure real rows including the tallest named swatch. No page scroll.
  const top=gallery.getBoundingClientRect().top-materials.getBoundingClientRect().top;
  pager.hidden=false;
  const reserved=pager.offsetHeight+(shelf?0:theme.offsetHeight)+10;
  const columns=Math.max(1,getComputedStyle(gallery).gridTemplateColumns.split(" ").length);
  for(const tile of tiles)tile.hidden=false;
  const row=Math.max(22,...tiles.map(t=>t.offsetHeight))+3;
  materialCapacity=Math.max(1,Math.min(tiles.length,Math.floor((materials.clientHeight-top-reserved)/row)*columns));
  const allFit=Math.floor((materials.clientHeight-top-reserved+pager.offsetHeight)/row)*columns>=tiles.length;
  if(allFit)materialCapacity=tiles.length;
  const pages=Math.ceil(tiles.length/materialCapacity);pager.hidden=pages<=1;
  materialPage=clamp(materialPage,0,Math.max(0,pages-1));
  const start=materialPage*materialCapacity,end=Math.min(start+materialCapacity,tiles.length);
  tiles.forEach((t,i)=>t.hidden=i<start||i>=end);
  el("materialsRange").textContent=(start+1)+"–"+end+" of "+tiles.length;
  el("materialsPrev").disabled=materialPage===0;el("materialsNext").disabled=materialPage>=pages-1;
 }
 el("materialsPrev").onclick=()=>{materialPage--;layoutMaterials()};
 el("materialsNext").onclick=()=>{materialPage++;layoutMaterials()};
 el("expandMaterials").onclick=()=>showDock("materials");
 el("themeTransfer").addEventListener("toggle",scheduleReflow);
 function setDockWidth(n){dockWidth=clamp(n,275,Math.max(275,Math.min(560,edit.clientWidth-220)));paintDock();persist()}
 el("animateMessage").onclick=()=>{
  showDock("properties");selectPropertyPage("transitions");
  requestAnimationFrame(()=>el("enterEffect").focus());
 };
 el("showProperties").onclick=()=>showDock("properties");el("showMaterials").onclick=()=>showDock("materials");el("showEffects").onclick=()=>showDock("effects");
 el("hideDock").onclick=()=>{collapsed=true;paintDock();persist();el("restoreDock").focus()};el("restoreDock").onclick=()=>{collapsed=false;paintDock();persist();el("hideDock").focus()};
 el("propertyPage").onchange=()=>selectPropertyPage(el("propertyPage").value);
 el("dockHandle").addEventListener("pointerdown",e=>{if(e.button!==0)return;split={x:e.clientX,width:dockWidth};e.currentTarget.setPointerCapture(e.pointerId);e.preventDefault()});
 el("dockHandle").addEventListener("pointermove",e=>{if(split)setDockWidth(split.width+split.x-e.clientX)});
 for(const event of ["pointerup","pointercancel","lostpointercapture"])el("dockHandle").addEventListener(event,()=>{split=null});
 el("dockHandle").addEventListener("keydown",e=>{if(["ArrowLeft","ArrowRight"].includes(e.key)){e.preventDefault();setDockWidth(dockWidth+(e.key==="ArrowLeft"?20:-20))}});
 well.addEventListener("wheel",e=>{
  if(edit.hidden||!e.deltaY||drag)return;
  e.preventDefault();
  const r=well.getBoundingClientRect(),g=canvasGeometry(r.width,r.height,zoom,exactCanvas);
  zoom=StudioView.wheelScale(g.scale,e,r.height);
  const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
  panX=x-(x-panX)*zoom/g.scale;panY=y-(y-panY)*zoom/g.scale;
  layoutCanvas();
 },{passive:false});
 well.addEventListener("pointerdown",e=>{if(edit.hidden||![0,1].includes(e.button)||well.dataset.pannable!=="true")return;drag={x:e.clientX,y:e.clientY,px:panX,py:panY};well.setPointerCapture(e.pointerId);e.preventDefault()});
 well.addEventListener("pointermove",e=>{if(!edit.hidden&&drag){panX=drag.px+e.clientX-drag.x;panY=drag.py+e.clientY-drag.y;layoutCanvas()}});
 for(const event of ["pointerup","pointercancel","lostpointercapture"])well.addEventListener(event,()=>{drag=null});
 for(const [id,cmd] of [["canvasFit","canvas-fit"],["canvasZoomIn","canvas-in"],["canvasZoomOut","canvas-out"]])el(id).onclick=()=>setZoom(cmd);
 function prefTab(name){el("preferencesDialog").dataset.page=name;for(const k of ["Interface","Performance","Connections","Updates","About"]){el("prefs"+k).hidden=k!==name;el("pref"+k).setAttribute("aria-pressed",String(k===name))}if(name==="Performance")refreshGraphics()}
 let graphicsBusy=false,restartBusy=false;
 const backendLabels={auto:"Automatic",d3d11:"Direct3D 11",d3d11on12:"Direct3D 11-on-12",vulkan:"Vulkan",software:"Software rendering",opengl:"OpenGL",metal:"Metal",unknown:"Not reported"};
 const backendHints={auto:"Prefer ANGLE Vulkan on a detected single NVIDIA GeForce RTX 40/50-series GPU; otherwise use Chromium automatic selection. Startup recovery can fall back to Direct3D 11 or software. Studio only; OBS is unaffected.",d3d11:"Established Windows ANGLE backend for compatibility. Restart required.",d3d11on12:"Experimental: ANGLE translates Direct3D 11 to Direct3D 12. Restart required.",vulkan:"Experimental: request ANGLE Vulkan. This does not force Chromium's entire compositor to Vulkan. Restart required.",software:"Disable GPU hardware acceleration. Useful for flickering and driver troubleshooting. Restart required."};
 async function refreshGraphics(){
  if(graphicsBusy)return;graphicsBusy=true;el("refreshGraphics").disabled=true;
  try{
   const g=await native.graphicsInfo();
   el("graphicsEnabled").textContent=g.summary||(g.enabled?"Hardware acceleration enabled":"Software rendering · GPU acceleration off");
   el("graphicsRequested").textContent=g.preference==="auto"&&g.requested!=="auto"?"Automatic → "+(backendLabels[g.requested]||g.requested):backendLabels[g.requested]||g.requested;
   el("graphicsActive").textContent=backendLabels[g.active]||"Not reported";
   el("graphicsGPU").textContent=g.gpuName||"Not reported";
   el("graphicsGPU").dataset.vendor=["nvidia","amd","intel"].includes(g.gpuVendor)?g.gpuVendor:"unknown";
   if(g.recoveryMessage){el("graphicsRecovery").hidden=false;el("graphicsRecovery").textContent=g.recoveryMessage}
   for(const [id,key] of [["graphicsRenderer","renderer"],["graphicsDriver","driver"],["graphicsCompositing","compositing"],["graphicsWebGL","webgl"],["graphicsRaster","rasterization"],["graphicsElectron","electron"]])el(id).textContent=g[key]||"Not reported";
   el("graphicsNote").textContent=g.requested!=="software"&&!g.enabled?"Acceleration was requested but is not active.":g.requested!=="auto"&&g.requested!=="software"&&g.active!=="unknown"&&g.active!==g.requested?"Detected backend differs from request; Chromium may have fallen back.":"Individual features may use the CPU. OBS rendering is independent.";
  }catch{el("graphicsNote").textContent="Graphics diagnostics unavailable."}
  finally{graphicsBusy=false;el("refreshGraphics").disabled=false}
 }
 el("refreshGraphics").onclick=refreshGraphics;
 el("restartStudio").onclick=async()=>{
  if(restartBusy||prefBusy||!prefs.restartRequired)return;
  if(writing||loading||window.overlaySuite?.busy()){el("graphicsRestartNote").textContent="Wait for the current save or load to finish.";return}
  if(!confirm((dirtyProject()||window.overlaySuite?.dirty())?"Save your changes and restart Studio?":"Restart Studio to apply graphics settings?"))return;
  restartBusy=true;el("restartStudio").disabled=true;
  try{
   if(window.overlaySuite?.dirty()&&!await window.overlaySuite.export())throw Error("Overlay export cancelled. Restart postponed.");
   if(dirtyProject()&&!await saveLinked())throw Error("Could not save marquee. Restart postponed.");
   if(writing||loading||dirtyProject()||window.overlaySuite?.dirty()||window.overlaySuite?.busy())throw Error("Finish editing before restarting.");
   el("graphicsRestartNote").textContent="Restarting Studio…";
   await native.restart();
  }catch(e){restartBusy=false;paintPrefs();el("graphicsRestartNote").textContent=e.message||"Restart postponed."}
 };
 native.onRestartCancelled(()=>{restartBusy=false;paintPrefs();el("graphicsRestartNote").textContent="Restart cancelled. Your graphics preference will apply on the next launch."});
 function paintPrefs(){
  el("interfaceScale").value=String(prefs.scale);el("rememberWindow").checked=prefs.rememberWindow;el("showFullscreenClock").checked=prefs.showFullscreenClock!==false;window.studioUX?.clock();
  el("graphicsBackend").value=prefs.graphicsBackend||"auto";
  for(const option of el("graphicsBackend").options)if(["d3d11","d3d11on12"].includes(option.value))option.disabled=!!prefs.platform&&prefs.platform!=="win32";
  el("graphicsBackendHint").textContent=backendHints[prefs.graphicsBackend]||backendHints.auto;
  el("graphicsRecovery").hidden=!prefs.recoveryMessage;el("graphicsRecovery").textContent=prefs.recoveryMessage||"";
  el("graphicsRestartNote").textContent=prefs.restartRequired?"Restart required to apply graphics settings.":"Graphics preference is up to date.";
  el("restartStudio").disabled=!prefs.restartRequired||restartBusy||prefBusy;
 }
 async function savePrefs(value){
  if(prefBusy)return;prefBusy=true;
  el("showFullscreenClock").disabled=el("graphicsBackend").disabled=el("interfaceScale").disabled=el("rememberWindow").disabled=el("resetPreferences").disabled=true;
  try{prefs=await native.setPreferences(value);paintPrefs();el("preferencesStatus").textContent="Preferences saved.";requestAnimationFrame(layoutCanvas)}
  catch{paintPrefs();el("preferencesStatus").textContent="Could not save preferences."}
  finally{prefBusy=false;el("showFullscreenClock").disabled=el("graphicsBackend").disabled=el("interfaceScale").disabled=el("rememberWindow").disabled=el("resetPreferences").disabled=false;el("restartStudio").disabled=!prefs.restartRequired||restartBusy}
 }
 const connections=el("studioConnectionPanel");connections.removeAttribute("data-panel");connections.hidden=false;el("prefsConnections").append(connections);
 function openPrefs(name="Interface"){prefTab(name);if(!el("preferencesDialog").open)el("preferencesDialog").showModal();native.preferences().then(value=>{prefs=value;paintPrefs()}).catch(()=>{})}
 for(const k of ["Interface","Performance","Connections","Updates","About"])el("pref"+k).onclick=()=>prefTab(k);
 el("openPreferences").onclick=()=>openPrefs(el("openPreferences").dataset.updatePending==="true"||["available","downloading","ready","error"].includes(el("openPreferences").dataset.state)?"Updates":"Interface");el("closePreferences").onclick=()=>el("preferencesDialog").close();
 el("interfaceScale").onchange=()=>savePrefs({...prefs,scale:Number(el("interfaceScale").value)});
 el("rememberWindow").onchange=()=>savePrefs({...prefs,rememberWindow:el("rememberWindow").checked});
 el("resetPreferences").onclick=()=>savePrefs({...prefs,scale:1,rememberWindow:true,showFullscreenClock:true});
 el("showFullscreenClock").onchange=()=>savePrefs({...prefs,showFullscreenClock:el("showFullscreenClock").checked});
 el("graphicsBackend").onchange=()=>savePrefs({...prefs,graphicsBackend:el("graphicsBackend").value});
 el("resetWorkspace").onclick=()=>{dockWidth=350;dock="properties";collapsed=false;selectPropertyPage("overview");paintDock();if(activeWorkspace==="overlays")window.overlaySuite?.zoom("canvas-fit");else if(activeWorkspace==="design")setZoom("canvas-fit");persist()};
 for(const k of ["Twitch","Files","OBS","Approval","Source"])el("setup"+k).onclick=()=>selectSetupPage(k);
 native.onCommand(cmd=>{
  if(cmd==="undo"||cmd==="redo"){
   if(!window.overlaySuite?.historyCommand(cmd))document.execCommand(cmd);
   return;
  }
  if(cmd.startsWith("canvas-")){if(activeWorkspace==="overlays")window.overlaySuite?.zoom(cmd);else if(!["canvas-all","canvas-selection"].includes(cmd))setZoom(cmd);return}
  switch(cmd){
   case "import":if(activeWorkspace==="overlays")window.overlaySuite?.open();else el("linkSource").click();break;
   case "save":if(activeWorkspace==="overlays")el("suiteExport").click();else if(!el("saveProject").disabled)el("saveProject").click();break;
   case "discard":if(activeWorkspace==="overlays")el("suiteDiscard").click();else if(!el("discardProject").disabled)el("discardProject").click();break;
   case "notifications":el("openAlerts").click();break;
   case "overlays":case "design":switchWorkspace(cmd);break;
   case "source":if(activeWorkspace==="overlays")window.overlaySuite?.showSaved();else openSettings("Source");break;
   case "connect":openSettings("OBS");break;
   case "properties":case "materials":case "effects":if(activeWorkspace==="overlays")window.overlaySuite?.showTab(cmd);else showDock(cmd);break;
   case "toggle-dock":if(activeWorkspace==="overlays")window.overlaySuite?.toggleDock();else{collapsed=!collapsed;paintDock();persist()}break;
   case "preferences":el("openPreferences").click();break;
   case "updates":openPrefs("Updates");el("desktopUpdateCheck").click();break;
   case "notes":el("studioVersionLink").click();break;
   case "guide":el("studioGuide").click();break;
   case "test":switchWorkspace("design");el("obsTest-full").click();break;
   case "stop":el("obsTest-stop").click();break;
  }
 });
 function openSettings(page="Twitch"){openPrefs("Connections");selectSetupPage(page)}
 el("adInstallShortcut").onclick=()=>openSettings("Source");
 window.studioWorkspace={layoutCanvas,scheduleReflow,openSettings};
 selectPropertyPage(saved.page==="content"||!saved.page?"overview":saved.page);paintDock();selectSetupPage("Twitch");
 if(typeof ResizeObserver==="function"){const observer=new ResizeObserver(scheduleReflow);observer.observe(well);observer.observe(el("work"))}
 el("syncTransitions").addEventListener("change",scheduleReflow);
 window.addEventListener("resize",scheduleReflow);
 native.preferences().then(value=>{prefs=value;paintPrefs()}).catch(()=>{});
})();
