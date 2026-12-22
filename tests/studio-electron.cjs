'use strict';
// Offline integration test for the actual DOM, generated output and native capture.
const {app,BrowserWindow,session,ipcMain}=require('electron');
const assert=require('node:assert/strict');
const path=require('node:path');
const {renderRaster,loadArtwork,renderURL}=require('../desktop/overlay-raster.cjs');
app.disableHardwareAcceleration();
const timer=setTimeout(()=>{console.error("Studio desktop tests exceeded five minutes");app.exit(1)},300000);
app.whenReady().then(async()=>{
 const win=new BrowserWindow({show:false,width:1440,height:900,webPreferences:{partition:'studio-smoke',sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});
 const wc=win.webContents;
 wc.session.webRequest.onBeforeRequest((d,cb)=>cb({cancel:d.url!==renderURL&&/^https?:/.test(d.url)}));
 wc.on('console-message',event=>{if(event.level==='error')console.error(event.message);else if(event.message?.startsWith('Editor geometry'))console.log(event.message)});
 await win.loadFile(path.join(__dirname,'../Setup.html'));
 // Exit is a cross-document transaction. Run the real DOM controls against
 // each kind of dirty draft, not just the native close-gate unit test.
 await wc.executeJavaScript(`(async()=>{
  const check=(ok,msg)=>{if(!ok)throw Error(msg)};
  const wait=async test=>{for(let i=0;i<200;i++){if(test())return;await new Promise(r=>setTimeout(r,25))}throw Error("Exit workflow timed out")};
  document.documentElement.classList.add("studio-desktop");el("legacyEditorNotice").hidden=true;StudioView.mount();switchWorkspace("overlays");
  window.confirm=()=>true;
  let exits=0,writes=0,saveResult="ok",nativeResult=true;
  window.studioDesktop={
   confirmExit:async()=>{if(nativeResult===false)return false;exits++;return true},
   exportOverlay:async(name,html)=>{if(saveResult==="cancel")return null;if(saveResult==="error")throw Error("Disk fixture error");writes++;return {name,id:"finish-"+writes,kind:"html"}},
   workspaceArchive:async()=>{writes++;return true}
  };
  const load=async file=>{const t=new DataTransfer();t.items.add(file);el("suiteFile").files=t.files;return el("suiteFile").onchange({target:el("suiteFile")})};
  const psd=()=>new File([Uint8Array.from(atob("${require('./psd-import.cjs').styledFixture().toString('base64')}"),c=>c.charCodeAt(0))],"Styled.psd");
  for(const mode of ["Layers","Merged"]){
   const pending=load(psd());await wait(()=>el("psdImportDialog").open);el("psdOpen"+mode).click();await pending;
   check(window.overlaySuite.dirty(),"Imported PSD did not require saving");
   await discard("PSD "+mode);
  }
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="32" height="32" fill="blue"/></svg>';
  await load(new File([svg],"Artwork.svg"));await discard("editable SVG");
  await load(new File([Uint8Array.from(atob("${require('./open-raster.cjs')()}"),c=>c.charCodeAt(0))],"Artwork.ora"));await discard("OpenRaster");
  el("suiteNew").click();await discard("new blank");
  el("startThumbnail").click();await discard("thumbnail");
  const edit=()=>{document.querySelector('[data-suite-add="rectangle"]').click();check(window.overlaySuite.dirty(),"Edit not dirty")};
  await load(new File([exportVisualOverlay(OverlayModel.create("brb"))],"Saved.html"));check(!window.overlaySuite.dirty(),"HTML opened dirty");edit();await discard("editable HTML");
  await load(new File(["<p>original</p>"],"Custom.html"));
  el("suiteCode").value="<p>changed</p>";el("suiteCode").dispatchEvent(new Event("input"));await discard("custom HTML");
  el("suiteNew").click();switchWorkspace("notifications");el("alertType").value="cheer";el("alertType").dispatchEvent(new Event("change"));edit();
  switchWorkspace("overlays");await discard("inactive alert and active design");
  switchWorkspace("notifications");el("notificationEditor").value="ads";el("notificationEditor").dispatchEvent(new Event("change"));el("adTemplate").value="ad";el("adTemplate").dispatchEvent(new Event("change"));
  if(!window.overlaySuite.dirty())edit();await discard("layered Ads");
  switchWorkspace("overlays");el("suiteNew").click();edit();el("addScene").click();await discard("parked scene");
  // Linked marquee is a separate persistence system; both must be clean.
  const original=config(),source=render(newLocalTicket(),original);
  await readSource(new File([source],"Linked.html"));
  el("autoSave").checked=false;el("message").value="Unsaved linked marquee";projectChanged();
  check(dirtyProject(),"Linked marquee edit not dirty");el("suiteNew").click();
  await discard("simultaneous linked marquee and visual draft");check(config().message===original.message,"Linked marquee not restored");
  el("suiteNew").click();edit();
  requestFinish();check(el("finishDialog").open&&!el("finishDiscard").hidden,"Dirty dialog missing");
  const beforeCancel=exits;el("finishCancel").click();check(!el("finishDialog").open&&window.overlaySuite.dirty()&&exits===beforeCancel,"Keep editing discarded or exited");
  requestFinish();saveResult="cancel";await el("finishSave").onclick();
  check(el("finishDialog").open&&window.overlaySuite.dirty()&&exits===beforeCancel,"Cancelled Save & exit lost changes");
  saveResult="error";await el("finishSave").onclick();
  check(el("finishDialog").open&&window.overlaySuite.dirty()&&exits===beforeCancel,"Failed Save & exit lost changes");
  saveResult="ok";const previousWrites=writes;await el("finishSave").onclick();
  check(exits===beforeCancel+1&&writes===previousWrites+1&&!window.overlaySuite.dirty()&&!el("finishDialog").open,"Save & exit did not save once and exit");
  closing=false;
  requestFinish();check(!el("finishExit").hidden&&el("finishDiscard").hidden,"Clean exit offered discard");
  nativeResult=false;await finishEditor();check(el("finishDialog").open&&!closing&&el("finishNote").textContent.includes("Could not close"),"Rejected native exit could not retry");
  nativeResult=true;await finishEditor();check(exits===beforeCancel+2&&!el("finishDialog").open,"Clean exit retry failed");closing=false;
  // Native picker busy while X is clicked: refusal must clear when picker cancels.
  let release;
  window.studioDesktop.openArtwork=()=>new Promise(r=>release=r);
  const pending=window.overlaySuite.open();requestFinish();
  check(el("finishExit").disabled&&el("finishDiscard").disabled,"Exit enabled during native file picker");
  release(null);await pending;check(!el("finishExit").disabled,"Finish dialog remained disabled after picker returned");
  el("finishCancel").click();
  localStorage.clear();await projectRecord("readwrite",null);
  console.log("Editor geometry verified actual Finish dialog: PSD layers/merged, SVG, ORA, blank, thumbnail, editable/custom HTML, inactive alerts, ads, parked scenes, linked marquee, save/cancel/failure/busy and native refusal retry");
  async function discard(label){
   const before=exits,previous=writes;
   check(window.overlaySuite.dirty()||dirtyProject(),label+" not dirty");
   el("finishProject").click();
   check(el("finishDialog").open&&!el("finishDiscard").hidden&&!el("finishDiscard").disabled,label+" discard unavailable");
   el("finishDiscard").click();
   await new Promise(r=>setTimeout(r,20));
   check(exits===before+1&&!el("finishDialog").open&&!window.overlaySuite.dirty()&&!dirtyProject(),label+" refused exit after discard: "+el("finishNote").textContent);
   check(writes===previous,label+" discard modified an existing file");
   closing=false; // Test double did not destroy the native window.
  }
 })()`);
 await win.loadFile(path.join(__dirname,'../Setup.html'));

 // A complete user journey is separate from the geometry/unit cases below.
 // Route pointer events through actual hit targets, not a direct add-layer call.
 await wc.executeJavaScript(`(async()=>{
  const check=(ok,msg)=>{if(!ok)throw Error(msg)};
  const frames=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const wait=async test=>{for(let i=0;i<200;i++){if(test())return;await new Promise(r=>setTimeout(r,25))}throw Error("Workflow timed out")};
  document.documentElement.classList.add("studio-desktop");el("legacyEditorNotice").hidden=true;StudioView.mount();switchWorkspace("overlays");
  window.confirm=()=>true;
  await frames();
  const well=el("suiteCanvasWell"),canvas=el("suiteCanvas");
  well.setPointerCapture=()=>{};well.hasPointerCapture=()=>false;
  const layers=()=>[...canvas.querySelectorAll(".suite-layer")],armed=()=>el("pencil").getAttribute("aria-pressed")==="true";
  const point=(x,y)=>{const r=well.getBoundingClientRect();return [r.left+r.width*x,r.top+r.height*y]};
  const fire=(type,x,y)=>{const [clientX,clientY]=point(x,y);(document.elementFromPoint(clientX,clientY)||canvas).dispatchEvent(new PointerEvent(type,{pointerId:21,button:0,clientX,clientY,bubbles:true,cancelable:true}))};
  const stroke=(pts)=>{fire("pointerdown",...pts[0]);for(const p of pts.slice(1))fire("pointermove",...p);fire("pointerup",...pts.at(-1))};
  // A drawable is a real layer containing multiple independently editable
  // strokes, not a hidden collection of top-level Paths.
  const inkPaths=()=>[...canvas.querySelectorAll("path[data-stroke-id]:not([data-editor-hit])")];
  const row=id=>el("suiteLayers").querySelector('[data-layer-key="'+id+'"]').closest(".suiteLayerRow");
  const field=k=>document.querySelector('[data-suite-prop="'+k+'"]');
  const set=(k,v)=>{const f=field(k);check(f&&!f.disabled,"Transform unavailable: "+k);f.value=String(v);f.dispatchEvent(new Event("change",{bubbles:true}))};
  const anchor=()=>{const path=inkPaths()[0];const p=path.getPointAtLength(0).matrixTransform(path.getScreenCTM());return [p.x,p.y]};
  el("pencil").click();
  stroke([[.3,.3],[.4,.45],[.5,.3]]);
  const first=layers()[0]?.dataset.layerId,firstPath=inkPaths()[0]?.getAttribute("d"),start=anchor();
  check(layers().length===1&&inkPaths().length===1&&armed()&&!canvas.querySelector(".suiteSelection")&&firstPath?.includes("C"),"First freehand stroke unarmed tool or lacked curve");
  for(let i=1;i<20;i++){
   if(i===7){el("drawColor").value="#ff0000";el("drawWidth").value="13";el("drawDash").value="dashed"}
   stroke(i===4?[[.4,.35]]:[[.26+i*.013,.45],[.54,.29+i*.009],[.29+i*.016,.62]]);
  }
  check(layers().length===1&&inkPaths().length===20&&armed()&&!canvas.querySelector(".suiteSelection"),"20 pen releases must produce ONE drawing layer");
  check(inkPaths().every(path=>path.nextElementSibling?.dataset.drawingHit==="true"&&path.nextElementSibling.dataset.strokeId===path.dataset.strokeId&&path.nextElementSibling.getAttribute("d")===path.getAttribute("d")&&path.nextElementSibling.getAttribute("transform")===path.getAttribute("transform")&&Number(path.nextElementSibling.getAttribute("stroke-width"))>Number(path.getAttribute("stroke-width"))),"Drawing hit paths must map to their own geometry and width");
  check(layers()[0].dataset.layerId===first&&inkPaths()[0].getAttribute("d")===firstPath&&anchor().every((n,i)=>Math.abs(n-start[i])<.2),"Existing ink moved as layer bounds grew");
  el("suiteUndo").click();check(layers().length===1&&inkPaths().length===19&&armed(),"Undo removed the layer rather than one stroke");
  el("suiteRedo").click();check(layers().length===1&&inkPaths().length===20&&armed(),"Redo did not restore one stroke");
  fire("pointerdown",.5,.5);fire("pointermove",.6,.55);fire("pointercancel",.6,.55);
  check(inkPaths().length===20&&armed()&&!canvas.querySelector("[data-ink-preview]"),"Pointer cancellation committed a draft");
  let saved="";
  window.studioDesktop={exportOverlay:async(name,html)=>{saved=html;return {name:"Drawing.html",id:"drawing",kind:"html"}}};
  check(await window.overlaySuite.export()&&armed(),"Idle Draw blocked save");
  let drawing=OverlayModel.readVisual(saved).layers[0];
  check(drawing.type==="drawing"&&drawing.strokes.length===20&&drawing.strokes[0].border===5&&drawing.strokes[7].border===13&&drawing.strokes[7].stroke==="#ff0000"&&drawing.strokes[7].dash==="dashed","Saved drawing flattened or lost per-stroke style");
  el("selectTool").click();check(canvas.querySelector(".suiteSelection")&&!armed(),"Select did not restore layer transform handles");
  row(first).querySelector('[title="Lock position"]').click();el("pencil").click();stroke([[.4,.4],[.5,.5]]);
  check(inkPaths().length===20&&layers().length===1,"Locked drawing accepted ink or silently created a new layer");
  el("selectTool").click();row(first).querySelector('[title="Unlock position"]').click();row(first).querySelector('[title="Hide layer"]').click();el("pencil").click();stroke([[.4,.4],[.5,.5]]);
  check(layers().length===1&&inkPaths().length===20&&layers()[0].style.display==="none","Hidden drawing accepted ink or created a layer");
  el("selectTool").click();row(first).querySelector('[title="Show layer"]').click();
  set("x",Number(field("x").value)+80);set("rotation",31);set("w",Number(field("w").value)*1.25);set("h",Number(field("h").value)*.85);
  // Actual pointer drag must move the drawable and every child stroke.
  canvas.setPointerCapture=()=>{};const beforeDrag=anchor(),startX=Number(field("x").value);
  const target=inkPaths()[0],pt=target.getPointAtLength(target.getTotalLength()/2).matrixTransform(target.getScreenCTM());
  for(const [type,clientX,clientY] of [["pointerdown",pt.x,pt.y],["pointermove",pt.x+23,pt.y+17],["pointerup",pt.x+23,pt.y+17]])(type==="pointerdown"?target:canvas).dispatchEvent(new PointerEvent(type,{pointerId:52,button:0,clientX,clientY,bubbles:true,altKey:true}));
  check(Number(field("x").value)>startX&&anchor()[0]>beforeDrag[0]&&inkPaths().length===20,"Drag did not move entire drawing");
  const transformed=anchor();el("pencil").click();stroke([[.6,.48],[.65,.5],[.68,.6]]);
  check(inkPaths().length===21&&anchor().every((v,i)=>Math.abs(v-transformed[i])<.25),"New ink shifted existing transformed artwork: "+JSON.stringify({count:inkPaths().length,before:transformed,after:anchor(),status:el("suiteStatus").textContent,viewport:[innerWidth,innerHeight,devicePixelRatio],layer:layers()[0].style.cssText}));
  el("selectTool").click();
  el("inkStroke").value=drawing.strokes[1].id;el("inkStroke").dispatchEvent(new Event("change"));
  el("inkColor").value="#0044ff";el("inkColor").dispatchEvent(new Event("change"));
  el("inkWidth").value="19";el("inkWidth").dispatchEvent(new Event("change"));
  el("inkDash").value="dotted";el("inkDash").dispatchEvent(new Event("change"));
  el("editNodes").click();check(canvas.querySelector(".curveGrip"),"Stroke node editing unavailable");
  // Cancel a real node gesture before changing the selected stroke's geometry.
  const grip=canvas.querySelector(".curveGrip:not([data-handle])"),gripRect=grip.getBoundingClientRect();
  grip.setPointerCapture=()=>{};
  for(const [type,dx,dy] of [["pointerdown",0,0],["pointermove",10,14],["pointercancel",10,14]])grip.dispatchEvent(new PointerEvent(type,{pointerId:63,button:0,clientX:gripRect.x+dx,clientY:gripRect.y+dy,bubbles:true}));
  el("reverseCurve").click();el("editNodes").click();
  await window.overlaySuite.export();
  const edited=OverlayModel.readVisual(saved).layers[0];
  check(edited.strokes[1].stroke==="#0044ff"&&edited.strokes[1].border===19&&edited.strokes[1].dash==="dotted"&&JSON.stringify(edited.strokes[1].points)===JSON.stringify([...drawing.strokes[1].points].reverse())&&JSON.stringify(edited.strokes[0])===JSON.stringify(drawing.strokes[0]),"Stroke edits changed another stroke or lost geometry");
  el("eraseStroke").click();check(inkPaths().length===20,"Stroke eraser deleted wrong entity");
  el("suiteUndo").click();check(inkPaths().length===21,"Erase undo failed");
  el("suiteRedo").click();check(inkPaths().length===20,"Erase redo failed");
  el("suiteUndo").click();
  el("newDrawingLayer").click();stroke([[.2,.2],[.23,.25],[.25,.33]]);
  check(layers().length===2&&inkPaths().length===22&&armed(),"Explicit new layer failed");
  el("selectTool").click();const second=layers()[1].dataset.layerId;
  row(second).querySelector('[title="Hide layer"]').click();check(layers()[0].style.display!=="none"&&layers()[1].style.display==="none","Separate layer visibility not independent");
  row(second).querySelector('[title="Show layer"]').click();
  el("suiteDuplicate").click();check(layers().length===3&&inkPaths().length===23,"Duplicate did not retain whole ink layer");
  el("layersCopy").click();el("layersPaste").click();check(layers().length===4&&inkPaths().length===24,"Copy/paste split or lost strokes");
  el("suiteDown").click();check(layers().at(-1).dataset.layerId!==el("suiteLayers").querySelector('.suiteLayerRow[data-selected="true"] .suiteLayerName').dataset.layerKey,"Drawing layer order did not change");
  el("suiteDelete").click();el("suiteUndo").click();check(layers().length===4,"Drawing layer deletion undo failed");
  // Animate the original layer, not its individual strokes.
  row(first).querySelector(".suiteLayerName").click();el("animateLayer").click();
  const framesField=k=>document.querySelector('[data-frame="'+k+'"]');
  framesField("time").value="0";framesField("x").value="0";el("setFrame").click();
  framesField("time").value="1";framesField("x").value="100";el("setFrame").click();
  check(el("layerTimeline").querySelectorAll(".animationRow").length===4,"Strokes became animation tracks");
  el("suiteMotionStop").click();el("keyframeEditor").open=false;
  check(await window.overlaySuite.export(),"Multi-layer animated drawing save failed");
  const proof=OverlayModel.readVisual(saved);
  check(proof.layers.find(l=>l.id===first).motion.frames.length===2&&proof.layers.every(l=>l.type==="drawing"),"Whole-layer animation not saved");
  const drawingSaved=saved;
  const load=async (file)=>{const t=new DataTransfer();t.items.add(file);el("suiteFile").files=t.files;return el("suiteFile").onchange({target:el("suiteFile")})};
  await load(new File([drawingSaved],"Drawing.html"));
  check(layers().length===4&&inkPaths().length===24&&inkPaths()[0].getAttribute("d")===firstPath,"Saved drawing layer changed on reopen");
  switchWorkspace("notifications");el("alertType").value="cheer";el("alertType").dispatchEvent(new Event("change"));
  const before=layers().length;el("pencil").click();stroke([[.3,.3],[.4,.45]]);stroke([[.4,.3],[.3,.45]]);
  check(layers().length===before+1&&inkPaths().length===2&&armed(),"Alerts do not share genuine drawing layers");
  el("selectTool").click();el("notificationEditor").value="ads";el("notificationEditor").dispatchEvent(new Event("change"));el("adTemplate").value="ad";el("adTemplate").dispatchEvent(new Event("change"));
  const adBefore=layers().length;el("pencil").click();stroke([[.3,.3],[.4,.45]]);stroke([[.4,.3],[.3,.45]]);
  check(layers().length===adBefore+1&&inkPaths().length===2&&armed(),"Ads do not share genuine drawing layers");
  switchWorkspace("overlays");check(!armed()&&layers().length===4,"Tool or drawing leaked across workspaces");
  // A real PSD descriptor with raster cache, text and effects. No private artwork.
  const fixture=Uint8Array.from(atob("${require('./psd-import.cjs').styledFixture().toString('base64')}"),c=>c.charCodeAt(0));
  const openPSD=()=>load(new File([fixture],"Styled.psd"));
  let pending=openPSD();await wait(()=>el("psdImportDialog").open);
  check(!el("psdOpenLayers").disabled&&el("psdImportWarnings").textContent.includes("layer styles"),"PSD compatibility warning missing");
  el("psdOpenLayers").click();await pending;check(layers().length===2,"PSD layered Open design failed");
  pending=openPSD();await wait(()=>el("psdImportDialog").open);el("psdOpenMerged").click();await pending;
  check(layers().length===1,"PSD merged appearance Open design failed");
  pending=load(new File(["bad"],"Bad.psd"));await wait(()=>el("psdImportDialog").open);
  check(el("psdImportError").textContent.includes("PSD"),"PSD failure invisible");
  el("psdCancel").click();await pending;check(layers().length===1,"Failed import replaced existing design");
  // Complete layer-pose workflow: all layers, exact render sampling, mouse-equivalent
  // retime, history and serialized HTML in the new animation dock.
  document.querySelector('[data-suite-add="rectangle"]').click();
  el("animateLayer").click();await frames();
  const timeline=el("layerTimeline"),fields=k=>document.querySelector('[data-frame="'+k+'"]');
  check(el("keyframeEditor").closest(".suiteCanvasArea")||el("suiteCanvasWell").parentElement.contains(el("keyframeEditor")),"Timeline is not in the canvas workspace");
  check(timeline.querySelectorAll(".animationRow").length===2&&timeline.querySelector(".timelineRuler")?.getBoundingClientRect().height>0,"Static tracks or ruler missing");
  fields("time").value="0";fields("x").value="0";el("poseEase").value="ease-out";el("setFrame").click();
  fields("time").value="2";fields("x").value="100";el("poseEase").value="";el("setFrame").click();
  check(timeline.querySelectorAll(".poseMark").length===2&&+el("motionTime").max>2,"Cannot retime past last pose");
  const seek=t=>{el("motionTime").value=String(t);el("motionTime").dispatchEvent(new Event("input"))};
  seek(.5);await frames();
  let mark=timeline.querySelector('.poseMark[data-time="2"]'),id=mark.dataset.layer;
  const painted=[...el("suiteCanvasSpace").lastElementChild.querySelectorAll(".suite-layer")].find(l=>l.dataset.layerId===id);
  check(Math.abs(parseFloat(getComputedStyle(painted).translate)-+fields("x").value)<.025&&Math.abs(+fields("x").value-37.814)<.001,"Pose properties do not match eased rendered frame");
  const lane=mark.parentElement.getBoundingClientRect();mark.setPointerCapture=()=>{};
  for(const [type,clientX] of [["pointerdown",lane.left+lane.width*.8],["pointermove",lane.left+lane.width*.88],["pointerup",lane.left+lane.width*.88]])mark.dispatchEvent(new PointerEvent(type,{pointerId:33,button:0,clientX,bubbles:true}));
  const after=+timeline.querySelectorAll(".poseMark")[1].dataset.time;
  check(after>2&&+fields("time").value===after,"Last keyframe retime failed");
  el("suiteUndo").click();check(timeline.querySelector('.poseMark[data-time="2"]'),"Retime undo failed");
  el("suiteRedo").click();check(+timeline.querySelectorAll(".poseMark")[1].dataset.time===after,"Retime redo failed");
  seek(.5);timeline.querySelector('.animationRow[data-active="false"] button').click();
  check(+el("motionTime").value===.5&&+fields("x").value===0,"Switching static track lost time or retained another layer pose");
  el("suiteMotionStop").click();
  saved="";window.studioDesktop.exportOverlay=async(name,html)=>{if(OverlayModel.readVisual(html).layers.some(l=>l.id===id))saved=html;return {name,id:name,kind:"html"}};
  check(await window.overlaySuite.export()&&saved,"Animated design save failed");
  const savedPose=OverlayModel.readVisual(saved).layers.find(l=>l.id===id);
  check(savedPose?.motion.frames.length===2&&savedPose.motion.frames.at(-1).time===after,"Retime did not serialize");
  await load(new File([saved],"Motion.html"));
  check(!el("keyframeEditor").open,"Opening another design retained the previous timeline layout");
  el("animateLayer").click();await frames();
  check(timeline.querySelectorAll(".poseMark").length===2&&timeline.querySelectorAll(".animationRow").length===2,"Timeline did not round-trip");
  // Record a new pose from an already scrubbed preview, without silently
  // resetting its chosen time or segment easing when switching preview surfaces.
  seek(.5);timeline.querySelector(".poseMark").click();
  seek(.5);fields("time").value="1.5";el("poseEase").value="ease-in";
  el("capturePose").click();
  const recorded=el("suiteCanvasSpace").querySelector("[data-record]");
  check(recorded&&+fields("time").value===1.5,"Record pose lost time when leaving scrub");
  recorded.setPointerCapture=()=>{};
  for(const [type,clientX] of [["pointerdown",50],["pointermove",80],["pointerup",90]])recorded.dispatchEvent(new PointerEvent(type,{pointerId:44,button:0,clientX,clientY:40,bubbles:true}));
  check(timeline.querySelector('.poseMark[data-time="1.5"]'),"Capture did not create pose at requested time");
  el("suiteUndo").click();check(!timeline.querySelector('.poseMark[data-time="1.5"]'),"Capture undo failed");
  el("keyframeEditor").open=false;
  switchWorkspace("notifications");el("animateLayer").click();check(el("keyframeEditor").open,"Alerts timeline unavailable");
  switchWorkspace("overlays");check(!el("keyframeEditor").open,"Alert timeline leaked into the design");
  switchWorkspace("notifications");check(el("keyframeEditor").open,"Alerts timeline view lost on return");
  switchWorkspace("overlays");
  console.log("Editor geometry verified animation dock, static tracks, eased pose sample, retime, history and saved HTML");
  {
   // Thin-path selection is native SVG picking near the actual painted curve,
   // not a rectangular selection hitbox that obscures artwork underneath.
   const M=OverlayModel,d=M.create("blank");
   d.layers=[M.layer("rectangle",{id:"hit-plate",name:"Plate",x:700,y:430,w:520,h:220,fill:"#444466"}),
    M.layer("path",{id:"hit-hair",name:"Hairline",x:750,y:440,w:420,h:180,border:1,stroke:"#85f1d6",closed:false,points:[[0,5000],[10000,5000]]})];
   await load(new File([exportVisualOverlay(d)],"Hairline.html"));await frames();
   const stroke=()=>canvas.querySelector('[data-layer-id="hit-hair"] path:not([data-editor-hit])');
   const near=delta=>{const p=stroke(),len=p.getTotalLength(),m=p.getScreenCTM(),r=p.getPointAtLength(len/2).matrixTransform(m),a=p.getPointAtLength(len*.49).matrixTransform(m),b=p.getPointAtLength(len*.51).matrixTransform(m),n=Math.hypot(b.x-a.x,b.y-a.y);return [r.x-(b.y-a.y)/n*delta,r.y+(b.x-a.x)/n*delta]};
   const picked=delta=>document.elementFromPoint(...near(delta))?.closest("[data-layer-id]")?.dataset.layerId;
   const choose=()=>el("suiteLayers").querySelector('.suiteLayerRow[data-selected="true"] .suiteLayerName')?.textContent||"";
   const fireAt=(type,x,y,target)=>{(target||document.elementFromPoint(x,y)||canvas).dispatchEvent(new PointerEvent(type,{pointerId:71,button:0,clientX:x,clientY:y,bubbles:true,cancelable:true}))};
   canvas.setPointerCapture=()=>{};
   for(const zoom of [0,100,150,0]){
    if(zoom){el("suiteZoomValue").value=String(zoom);el("suiteZoomValue").dispatchEvent(new Event("change"))}else el("suiteZoomFit").click();
    await frames();
    check(picked(3.5)==="hit-hair"&&picked(13)==="hit-plate","Thin path pick tolerance or transparent rectangle at zoom "+zoom);
    const [x,y]=near(3.5);fireAt("pointerdown",x,y);fireAt("pointerup",x,y,canvas);
    check(choose().includes("Hairline"),"Click near hairline failed to select");
    el("layersNone").click();
   }
   el("suiteLayers").querySelector(".suiteLayerName").click();
   const angle=document.querySelector("[data-suite-prop=rotation]");angle.value="27";angle.dispatchEvent(new Event("input"));angle.dispatchEvent(new Event("change"));
   el("layersNone").click();await frames();
   check(picked(3.5)==="hit-hair","Rotated curve lost pick tolerance");
   const [x,y]=near(3.5);fireAt("pointerdown",x,y);fireAt("pointermove",x+35,y+18,canvas);fireAt("pointerup",x+35,y+18,canvas);
   const xf=document.querySelector("[data-suite-prop=x]");
   check(choose().includes("Hairline")&&+xf.value>750,"Rotated near-stroke drag failed");
   el("suiteUndo").click();check(+xf.value===750,"Undo near-stroke move failed");
   const row=()=>el("suiteLayers").querySelector('.suiteLayerRow[data-selected="true"]');
   row().querySelector(".suiteLayerToggle:last-child").click();await frames();
   const [lx,ly]=near(3.5);fireAt("pointerdown",lx,ly);fireAt("pointermove",lx+35,ly+18,canvas);fireAt("pointerup",lx+35,ly+18,canvas);
   check(+xf.value===750,"Locked hairline moved through hit target");
   row().querySelector(".suiteLayerToggle:last-child").click();
   row().querySelector('[title="Hide layer"]').click();
   check(!canvas.querySelector('[data-layer-id="hit-hair"] [data-editor-hit]'),"Hidden path retained pick target");
   row().querySelector('[title="Show layer"]').click();await frames();
   saved="";window.studioDesktop.exportOverlay=async(name,html)=>{if(OverlayModel.readVisual(html).layers.some(l=>l.id==="hit-hair"))saved=html;return {name,id:name,kind:"html"}};
   check(await window.overlaySuite.export()&&saved&&!saved.includes("data-editor-hit"),"Editor hit target leaked to published source");
   const data=OverlayModel.readVisual(saved).layers.find(l=>l.id==="hit-hair");
   check(data.border===1&&data.x===750&&data.rotation===27,"Hit tolerance changed saved artwork");
   await load(new File([saved],"Hairline.html"));await frames();
   check(picked(3.5)==="hit-hair","Reopened path lost picking");
   console.log("Editor geometry verified thin path near hit, transparent overlap, zoom, rotation, drag, undo, lock, visibility and source isolation");
  }
  localStorage.clear();
  console.log("Editor geometry verified genuine 20-stroke drawing layer, independent style/node/erase, transform, lock/hide, new layer, duplicate/clipboard/order/animation, save/reopen, Ads/Alerts and PSD layer/merged/error journeys");
 })()`);
 await win.loadFile(path.join(__dirname,'../Setup.html'));

 // Measure the composited grid, independent of its CSS values.
 const region=await wc.executeJavaScript(`(async()=>{
  document.documentElement.classList.add("studio-desktop");StudioView.mount();
  switchWorkspace("overlays");
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  el("suiteGrid").checked=true;el("suiteGrid").onchange();
  el("suiteBackdrop").value="black";el("suiteBackdrop").onchange();
  el("suiteCanvasSize").click();el("artWidth").value="7680";el("artHeight").value="4320";el("canvasApply").click();
  el("suiteCanvasWell").style.maxHeight="216px";
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  el("suiteZoomValue").value="1";el("suiteZoomValue").dispatchEvent(new Event("change"));
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const well=el("suiteCanvasWell"),floor=Math.min(well.clientWidth/7680,well.clientHeight/4320);
  const actual=new DOMMatrix(getComputedStyle(el("suiteCanvas")).transform).a;
  console.log("Editor geometry 8K",well.clientWidth,well.clientHeight,floor,actual);
  if(Math.abs(actual-floor)>.0001||floor>.0501)throw Error("8K Fit floor "+floor+" actual "+actual);
  const r=el("suiteCanvasWell").getBoundingClientRect();
  return {x:Math.round(r.left+r.width/2-32),y:Math.round(r.top+r.height/2-32),width:64,height:64};
 })()`);
 const grid=(await wc.capturePage(region)).getBitmap();
 let bright=0,dark=0;
 for(let i=0;i<grid.length;i+=4){if(grid[i]>13)bright++;if(grid[i]<6)dark++}
 assert(bright>50&&dark>200,"Grid at 5% or smaller not painted: "+bright+" bright, "+dark+" dark");
 await wc.executeJavaScript(`el("suiteCanvasWell").style.maxHeight="";el("suiteUndo").click();el("suiteGrid").click();el("suiteBackdrop").value="midnight";el("suiteBackdrop").onchange();el("suiteZoomFit").click();`);
 console.log("Editor geometry verified grid pixels at minimum zoom");
 const [html,thumbnail,clip,combined,artwork,glowProof,fireProof,titleProof,clockProof,drawingProof]=await wc.executeJavaScript(`(async()=>{
  const check=(ok,msg)=>{if(!ok)throw Error(msg)};
  const pick=(id,value)=>{el(id).value=value;el(id).dispatchEvent(new Event('change'))};
  document.documentElement.classList.add("studio-desktop");StudioView.mount();
  const rect=id=>el(id).getBoundingClientRect(),frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const verifyFit=(phase="initial")=>{
   const well=el("suiteCanvasWell"),w=rect("suiteCanvasWell"),a=rect("suiteCanvas");
   const detail=phase+" viewport "+w.width+"×"+w.height+" client "+well.clientWidth+"×"+well.clientHeight+" artboard "+a.width+"×"+a.height;
   for(const side of ["left","top","right","bottom"])check(Math.abs(a[side]-w[side])<1,"Inset "+side+": "+detail);
   check(getComputedStyle(well).overflow==="hidden","Fit exposed scrollbars: "+detail);
   check(getComputedStyle(el("suiteCanvasSpace")).outlineStyle==="none","Inset frame visible");
   for(const x of [w.left+2,w.right-2])for(const y of [w.top+2,w.bottom-2])
    check(el("suiteCanvas").contains(document.elementFromPoint(x,y)),"Canvas corner cannot receive input: "+detail);
  };
  const press=(key,ctrlKey=false,shiftKey=false)=>document.activeElement.dispatchEvent(new KeyboardEvent("keydown",{key,ctrlKey,shiftKey,bubbles:true,cancelable:true}));
  const visualScale=()=>new DOMMatrix(getComputedStyle(el("suiteCanvas")).transform).a;
  const checkWheel=phase=>{
   const a=rect("suiteCanvasWell"),node=el("suiteCanvas").querySelector(".suite-layer");
   const x=Math.round(a.left+a.width*.33),y=Math.round(a.top+a.height*.44);
   const point=()=>{
    const r=node.getBoundingClientRect();
    return [(x-r.left)/visualScale(),(y-r.top)/visualScale()];
   };
   el("suiteZoomFit").click();const before=point(),start=visualScale();
   const wheel=deltaY=>el("suiteCanvas").dispatchEvent(new WheelEvent("wheel",{clientX:x,clientY:y,deltaY,bubbles:true,cancelable:true}));
   check(!wheel(100)&&visualScale()===start,phase+" wheel below Fit");
   wheel(-100);check(visualScale()>start,phase+" wheel did not zoom in");
   verifyFit(phase+" zoomed in");
   check(point().every((v,i)=>Math.abs(v-before[i])<.5),phase+" zoom anchor moved");
   wheel(100);check(Math.abs(start-visualScale())<.001,phase+" wheel did not reverse");
   for(const change of [
    ()=>{el("suiteZoomIn").click();el("suiteZoomOut").click()},
    ()=>{el("suiteZoomIn").click();window.overlaySuite.zoom("canvas-out")},
    ()=>pick("suiteZoomValue","1"),
    ()=>{const slider=el("sharedZoomSlider");slider.value=slider.min;slider.dispatchEvent(new Event("input"))}
   ]){
    change();check(Math.abs(visualScale()-start)<.0001&&el("suiteZoomOut").disabled,phase+" did not stop at Fit");
   }
   el("suiteZoomFit").click();
  };
  const reorderLayers=phase=>{
   const list=el("suiteLayers"),names=()=>[...list.querySelectorAll(".suiteLayerName")];
   const order=()=>[...el("suiteCanvas").querySelectorAll(".suite-layer")].map(n=>n.dataset.layerId);
   const before=order(),last=before.at(-1);
   const drop=(button,y,side)=>{
    const dataTransfer=new DataTransfer();
    const fire=(target,type)=>target.dispatchEvent(new DragEvent(type,{dataTransfer,clientY:y,bubbles:true,cancelable:true}));
    check(button.draggable&&fire(button,"dragstart"),phase+" drag blocked");
    check(!fire(list,"dragover")&&list.querySelector("[data-insert]")?.dataset.insert===side,phase+" missing drop guide");
    fire(list,"drop");fire(button,"dragend");
    check(!list.querySelector("[data-insert],[data-sorting]"),phase+" stale guide");
   };
   drop(names()[0],list.lastElementChild.getBoundingClientRect().bottom+1,"after");
   check(order()[0]===last&&names().at(-1).getAttribute("aria-pressed")==="true",phase+" failed send to back");
   el("suiteDuplicate").focus();
   press("z",true);check(order().join()===before.join(),phase+" undo order");
   press("z",true,true);check(order()[0]===last,phase+" redo order");
   drop(names().at(-1),list.firstElementChild.getBoundingClientRect().top-1,"before");
   check(order().join()===before.join(),phase+" failed bring to front");
  };
  const fontWidth=id=>el(id).getBoundingClientRect().width;
  switchWorkspace("overlays");
  await frame();verifyFit();
  const viewport=el("suiteCanvasWell");
  const verifyTextEdge=async phase=>{
   await frame();
   viewport.style.maxHeight=Math.floor(viewport.clientWidth/2.2)+"px";
   await frame();verifyFit(phase);
   document.querySelector('[data-suite-add="text"]').click();
   const setPosition=(axis,n)=>{
    const input=document.querySelector('[data-suite-prop="'+axis+'"]');
    input.value=String(n);input.dispatchEvent(new Event("change"));
   };
   setPosition("y",256);setPosition("x",-80);
   const bounds=rect("suiteCanvas"),scale=bounds.height/1080;
   const inset=(bounds.width-1920*scale)/2;
   const hitText=x=>{
    const node=[...el("suiteCanvas").querySelectorAll(".suite-layer")].at(-1),r=node.getBoundingClientRect();
    check(Math.abs(r.left-x)<1&&Math.abs(r.top-bounds.top-256*scale)<1,phase+" incorrect text coordinates "+JSON.stringify(r)+" expected "+x+" in "+JSON.stringify(bounds));
    const target=document.elementFromPoint(x+2,r.top+r.height/2);
    check(node.contains(target)||target?.closest("[data-resize]")?.dataset.resize===node.dataset.layerId,"Text clipped inside the workspace");
    const face=node.firstElementChild.getBoundingClientRect(),selection=el("suiteCanvas").querySelector(".suiteSelection").getBoundingClientRect();
    for(const fraction of [.2,.5,.8]){
     const hit=document.elementFromPoint(face.left+face.width*fraction,face.top+face.height/2);
     check(node.contains(hit),"Text itself is not selectable at "+fraction+" in "+phase);
    }
    const handle=el("suiteCanvas").querySelector('[data-side="ne"]').getBoundingClientRect();
    check(document.elementFromPoint(handle.left+handle.width/2,handle.top+handle.height/2)?.dataset.side==="ne","Text grip inaccessible");
    check(Math.abs(selection.left-face.left)<1&&Math.abs(selection.right-face.right)<1,"Text handles must follow rendered width");
   };
   check(inset>80*scale,phase+" expected a wide viewport "+JSON.stringify(bounds));
   hitText(bounds.left+inset-80*scale);
   setPosition("x",-Math.round(inset/scale));hitText(bounds.left);
   el("suiteZoomOutput").click();await frame();
   check(Math.abs(rect("suiteCanvas").width/rect("suiteCanvas").height-16/9)<.002,"Output aspect changed");
   for(let i=0;i<4;i++)el("suiteUndo").click();
   viewport.style.maxHeight="";el("suiteZoomFit").click();await frame();verifyFit("after output");
  };
  await verifyTextEdge("Design Studio");
  const fontSize=fontWidth("suiteTopFont"),fontTop=rect("suiteTopFont").top,typeTop=rect("suiteTypeToolbar").top,toolbarTop=el("generalOverlayPanel").querySelector(".editorToolbar").getBoundingClientRect();
  const dockTop=rect("suiteVisual").top;
  const initialWidth=rect("suiteCanvasWell").width;
  el("suiteHideInspector").click();await frame();
  verifyFit();check(rect("suiteCanvasWell").width>initialWidth,"Inspector collapse did not expand canvas");
  check(StudioView.getDock().hidden,"Inspector preference was not shared");
  el("suiteShowInspector").click();await frame();
  const setting=el("openPreferences");
  const normal=getComputedStyle(setting).backgroundColor;
  setting.dataset.updatePending="true";
  check(getComputedStyle(setting).backgroundColor!==normal&&getComputedStyle(setting).boxShadow!=="none","Settings glow hidden by base button styling");
  delete setting.dataset.updatePending;

  check(fontSize>=185,"Collapsed design font control");
  el("suiteTemplate").value="chatpulse";el("suiteNew").click();
  const first=el("suiteCanvas").firstElementChild.dataset.layerId;
  check(el("suiteCanvas").querySelector('[data-suite-effect]'),"Animated chat frame missing");
  el("openAlerts").click();
  check(!el("alertBar").hidden&&el("notificationEditor").value==="alerts","Collection did not open in shared workspace");
  switchWorkspace("design");
  check(!el("edit").hidden&&el("notificationEditor").value==="ads","Linked ad unavailable");
  await frame();
  check(el("stage").parentElement===el("suiteCanvasSpace")&&viewport.contains(el("stage")),"Ad preview did not reuse the editor viewport");
  check(el("edit").contains(el("sharedZoom"))&&el("edit").contains(el("suiteGuides")),"Missing shared controls");
  const live=el("liveOBSTest"),originalLive=live.checked;
  live.checked=true;
  viewport.style.maxHeight="240px";await frame();
  const verifyPass=async exact=>{
   el(exact?"suiteZoomOutput":"suiteZoomFit").click();await frame();
   const edge=rect(exact?"stage":"suiteCanvasWell"),surface=rect("previewCanvas");
   check(Math.abs(surface.left-edge.left)<1&&Math.abs(surface.right-edge.right)<1,"Ticker clipped inside visible area "+JSON.stringify({surface,edge}));
   for(let pass=0;pass<2;pass++){
    playInlinePreview({...config(),motion:"scroll",direction:"rtl",position:"center",seconds:50});
    const anim=el("sample").getAnimations().find(a=>a.animationName==="crossScreen");
    check(anim&&anim.effect.getTiming().duration===50000,"Missing full speed pass");
    anim.pause();
    const at=t=>{anim.currentTime=t;return rect("sample")};
    check(at(0).left>=edge.right,"Ticker started inside preview");
    const entering=at(2500);
    check(entering.left<edge.right&&entering.left>edge.right-edge.width*.2&&entering.right>edge.right,"Ticker did not enter at right edge");
    check(at(50000).right<=edge.left,"Ticker did not clear left edge");
   }
  };
  await verifyPass(false);await verifyPass(true);live.checked=originalLive;playInlinePreview();
  el("sharedZoomSlider").value="50";el("sharedZoomSlider").dispatchEvent(new Event("input"));
  check(+el("suiteZoomValue").value===50&&Math.abs(rect("previewCanvas").width-960)<1,"Ad slider scaling");
  el("stage").dispatchEvent(new WheelEvent("wheel",{deltaY:100,bubbles:true,cancelable:true}));
  check(+el("suiteZoomValue").value<50,"Ad wheel zoom");
  viewport.style.maxHeight="100px";await frame();
  pick("suiteZoomValue","10");viewport.style.maxHeight="";await frame();
  const adFloor=Math.min(viewport.clientWidth/1920,viewport.clientHeight/1080);
  check(Math.abs(new DOMMatrix(getComputedStyle(el("stage")).transform).a-adFloor)<.001,"Ad resize floor");
  el("suiteZoomFit").click();
  el("suiteCanvasSize").click();pick("canvasPreset","1280x720");el("canvasApply").click();
  el("suiteZoomOutput").click();check(el("previewCanvas").style.width==="1280px","Marquee size ignored");
  el("suiteCanvasSize").click();pick("canvasPreset","1920x1080");el("canvasApply").click();
  check(Math.abs(fontWidth("font")-fontSize)<2,"Marquee font size differs");
  check(el("saveProject").parentElement===el("marqueeToolbar"),"Marquee save control stayed in navigation");
  const geometry=JSON.stringify({visual:{fontTop,typeTop,toolbarTop:toolbarTop.top,toolbarHeight:toolbarTop.height,dockTop},marquee:{fontTop:rect("font").top,typeTop:el("edit").querySelector(".editorTypography").getBoundingClientRect().top,toolbarTop:rect("marqueeToolbar").top,toolbarHeight:rect("marqueeToolbar").height,dockTop:rect("live").top}});console.log("Editor geometry",geometry);
  check(Math.abs(rect("font").top-fontTop)<=3,"Typography row jumped: "+fontTop+" vs "+rect("font").top);
  check(Math.abs(rect("live").top-dockTop)<=3,"Marquee dock and layered dock begin at different heights: "+geometry);
  el("marqueeFontBrowse").click();
  check(el("suiteFontDialog").open,"Marquee font browser did not open");
  el("suiteFontClose").click();
  check([...el("notificationEditor").options].map(o=>o.text).join("|")==="Alerts|Ads","Extra editor category");
  el("message").value="Back in {remaining}";
  el("displayMotion").value="static";el("displayMotion").dispatchEvent(new Event("input",{bubbles:true}));
  check(config().motion==="static"&&el("message").value==="Back in {remaining}","Stationary ad lost message");
  viewport.focus();press("z",true);
  check(config().motion==="scroll","Message keyboard undo");
  el("suiteRedo").click();check(config().motion==="static","Message button redo");
  el("displayMotion").value="scroll";el("displayMotion").dispatchEvent(new Event("input",{bubbles:true}));
  check(config().motion==="scroll"&&el("message").value==="Back in {remaining}","Marquee lost message");
  pick("notificationEditor","alerts");
  check(!el("alertType").value&&!el("alertType").querySelector('[value=ad]'),"Unexpected default event");
  pick("alertType","follow");
  check(el("alertType").value==="follow","Follower alert missing");
  await verifyTextEdge("Follower alert");
  el("suiteUndo").click();
  pick("alertType","cheer");
  check(!el("alertStart")&&el("alertType").value==="cheer"&&el("designTemplate").hidden,"Missing inline event picker");
  await frame();verifyFit("alerts");
  check(fontWidth("suiteTopFont")===fontSize,"Collapsed alert font control");
  check(!el("alertLibrary").hidden&&!el("suiteVisual").hidden&&el("suiteCanvas").querySelectorAll(".suite-layer").length===4,"Missing shared alert editor");
  const panel=el("generalOverlayPanel");
  const oldWidth=rect("suiteCanvasWell").width;
  panel.style.width="1000px";await frame();verifyFit("resized");
  check(rect("suiteCanvasWell").width<oldWidth,"Fit ignored resized editor");
  pick("suiteZoomValue","150");
  verifyFit("manual zoom");check(Math.abs(visualScale()-1.5)<.001,"Explicit zoom did not preserve the requested scale");
  el("suiteZoomFit").click();await frame();verifyFit("refit after zoom");
  panel.style.width="";await frame();verifyFit("restored");
  check(Math.abs(rect("suiteCanvasWell").width-oldWidth)<2,"Fit did not restore editor size");
  check(el("suiteCanvas").textContent.includes("Overlay Studio"),"Missing branded sample");
  checkWheel("channel alert");reorderLayers("channel alert");
  el("layerArt").click();check(!el("suiteComponents").hidden&&el("alertLibrary").hidden,"Shared components unavailable");
  el("suiteComponents").firstElementChild.click();check(el("suiteCanvas").querySelectorAll(".suite-layer").length===5,"Component insertion failed");
  el("suiteUndo").click();el("eventArt").click();el("suiteLayers").querySelector(".suiteLayerName").click();
  const quick=el("layerText");
  quick.value="Thanks for {amount} bits";quick.dispatchEvent(new Event("input"));quick.dispatchEvent(new Event("change"));
  document.querySelector('[data-look="signal"]').click();
  el("suiteMotionStop").click();
  check(quick.value==="Thanks for {amount} bits","Preset erased edited text");
  el("animateLayer").click();check(el("keyframeEditor").open,"Keyframe editor did not open");
  el("keyframeEditor").open=false;
  pick("notificationEditor","ads");pick("adTemplate","ad");
  await verifyTextEdge("Layered ad");
  checkWheel("layered ad");reorderLayers("layered ad");
  check(el("adTemplate").value==="ad"&&!el("alertBar").hidden&&fontWidth("suiteTopFont")>=185,"Ad editor not available");
  const adCount=el("suiteLayers").querySelectorAll(".suiteLayerName").length;
  pick("adTemplate","scroll");
  check(el("edit").hidden&&el("suiteCanvas").querySelector(".studioTicker"),"Marquee left layered editor");
  pick("adTemplate","static");check(el("adTemplate").value==="static","Stationary template did not update");
  check(el("suiteLayers").querySelectorAll(".suiteLayerName").length===adCount+1,"Changing motion replaced artwork or duplicated ticker");
  el("suiteUndo").click();el("suiteUndo").click();
  check(!el("suiteCanvas").querySelector(".studioTicker"),"Undo lost ad composition");
  pick("notificationEditor","alerts");check(el("alertType").value==="cheer","Failed to return to visual alerts");
  window.confirm=()=>true;
  el("alertRemove").click();
  pick("notificationEditor","alerts");
  check(!el("alertType").value&&el("suiteVisual").inert,"Ad leaked into empty alerts");
  pick("notificationEditor","ads");
  check(el("adTemplate").value==="ad"&&!el("suiteVisual").inert,"Ad was not restored");
  el("alertRemove").click();
  check(!el("suiteVisual").hidden&&!el("alertType").value&&!el("suiteCanvas").querySelector(".suite-layer"),"Last event left stale layers");
  document.querySelector('[data-workspace="overlays"]').click();
  check(el("suiteCanvas").firstElementChild.dataset.layerId===first&&el("alertBar").hidden,"Design draft was replaced");
  el("openAlerts").click();pick("alertType","cheer");
  el("animateLayer").click();
  document.querySelector('[data-frame=time]').value="1";
  document.querySelector('[data-frame=x]').value="100";el("setFrame").click();
  check(el("frameTrack").children.length,"Keyframe not applied");
  el("duplicatePose").click();check(el("layerTimeline").querySelectorAll(".poseMark").length===2,"Missing second pose");
  el("reversePoses").click();el("suiteUndo").click();el("suiteUndo").click();
  check(el("layerTimeline").querySelectorAll(".poseMark").length===1,"Timeline history");
  document.querySelector('[data-frame=time]').value="2";el("capturePose").click();
  const recording=el("suiteCanvasSpace").querySelector("[data-record]");
  check(recording,"Pose recording unavailable");recording.setPointerCapture=()=>{};
  for(const [type,x] of [["pointerdown",50],["pointermove",80],["pointerup",90]])recording.dispatchEvent(new PointerEvent(type,{pointerId:2,clientX:x,clientY:40,bubbles:true}));
  check(el("frameTrack").children.length===2,"Canvas recording failed");el("suiteUndo").click();
  const time=el("motionTime");
  check(!el("motionScrub").hidden,"Missing keyframe scrubber");
  time.value=".5";time.dispatchEvent(new Event("input"));
  check(el("motionReadout").textContent==="0.50 s","Wrong preview time");
  const paused=el("suiteCanvasSpace").lastElementChild.getAnimations({subtree:true});
  check(paused.some(a=>a.currentTime===500&&a.playState==="paused"),"Motion did not seek");
  el("previewRate").value="60";el("framePrevious").click();
  check(Math.abs(+time.value-29/60)<.00001,"Frame step rounded to hundredths");
  el("frameNext").click();check(+time.value===.5,"Frame steps drifted");
  el("workOut").click();el("framePrevious").click();el("workIn").click();
  el("workLoop").checked=true;el("posePlay").click();
  await new Promise(resolve=>setTimeout(resolve,90));
  check(+time.value>=29/60-.00001&&+time.value<=.5&&el("posePlay").textContent==="Pause","Range loop escaped");
  el("workLoop").checked=false;el("workClear").click();
  check(el("workTime").textContent==="Full"&&el("posePlay").textContent==="Play","Reset preview range");
  el("suiteMotionStop").click();
  check(el("suiteCanvasSpace").children.length===1,"Preview was not removed");
  {
   const active=el("layerTimeline").querySelector('.animationRow [aria-pressed="true"]')?.parentElement;
   check(active,"Selected animated layer has no track");
   const lane=active.querySelector(".animationLane"),rect=lane.getBoundingClientRect();
   check(rect.width>0,"Timeline lane not visible");
   const click=new MouseEvent("click",{bubbles:true,clientX:rect.left+rect.width*.64});
   const expected=OverlayModel.timelineTime(+time.max*(click.clientX-rect.left)/rect.width,60,+time.max);
   lane.dispatchEvent(click);
   check(Math.abs(+time.value-expected)<.000001&&Math.abs(expected*60-Math.round(expected*60))<.000001,"Timeline lane did not seek to selected frame rate: "+JSON.stringify({actual:+time.value,expected,fps:el("previewRate").value,duration:+time.max,hidden:el("motionScrub").hidden,width:rect.width}));
   el("suiteMotionStop").click();
   const mark=el("layerTimeline").querySelector('.animationRow [aria-pressed="true"]').parentElement.querySelector(".poseMark"),left=mark.style.left;
   mark.setPointerCapture=()=>{};
   for(const [type,clientX] of [["pointerdown",rect.left],["pointermove",rect.left+rect.width/2],["pointercancel",rect.left+rect.width/2]])mark.dispatchEvent(new PointerEvent(type,{pointerId:4,button:0,clientX,bubbles:true}));
   check(mark.style.left===left&&el("frameTrack").children.length===1,"Cancelled timeline drag moved a pose");
   console.log("Editor geometry verified frame-aligned timeline seek and cancelled retime");
  }
  el("suiteMotionPreview").click();
  check(el("suiteCanvasSpace").querySelector(".suiteArtboard:last-child .suite-layer"),"Local test missing");
  el("suiteMotionStop").click();
  pick("alertType","raid");
  pick("alertSeconds","1");
  check(!el("suiteTestAll").hidden,"Collection not retained");
  el("suiteTestAll").click();el("suiteMotionStop").click();
  const files=[];
  window.studioDesktop={exportOverlay:async(name,html)=>{files.push(html);return {name,kind:"html"}}};
  await window.overlaySuite.export();
  check(files.length===2&&!window.overlaySuite.dirty(),"Exit save missed an inactive draft");
  check(OverlayModel.decode(files[1]).layers[0].id===first,"Inactive draft saved incorrectly");
  switchWorkspace("overlays");
  check(!el("keyframeEditor").open,"Alert timeline stayed open in the other workspace");
  el("animateLayer").click();check(el("keyframeEditor").open&&el("suiteCanvasWell").clientHeight>0,"Opening timeline exhausted the artwork viewport");
  el("startThumbnail").click();
  check(!el("keyframeEditor").open&&el("suiteCanvasWell").clientHeight>0,"New thumbnail inherited animation dock or lost viewport");
  check(el("suiteCanvasSize").textContent.includes("1280"),"Thumbnail shortcut");
  el("suiteCanvasSize").click();el("artWidth").value="1440";el("canvasApply").click();
  check(el("suiteCanvasSize").textContent.includes("1440"),"Canvas resize");
  el("suiteUndo").click();
  check(el("suiteCanvasSize").textContent.includes("1280"),"Undo canvas resize");
  for(const b of document.querySelectorAll(".suiteLayerActions button"))check(b.scrollWidth<=b.clientWidth,"Clipped "+b.textContent);
  const lockTop=()=>el("suiteLayers").querySelector(".suiteLayerRow .suiteLayerToggle:last-child").click();
  lockTop();check(!el("suiteLayers").querySelector(".suiteLayerName").draggable,"Locked layer draggable");lockTop();
  {
   const emit=window.obsEmit,packets=[];
   window.obsEmit=async(event,data,target)=>packets.push({event,data,target});
   const settle=()=>new Promise(r=>setTimeout(r,450));
   el("designSettings").click();
   el("obsDesignMode").value="sync";el("testMatching").click();await settle();
   check(packets[0]?.event==="OverlayStudioLive"&&packets[0].target===packets[0].data.design.sourceId,"Live design target");
   lockTop();await settle();
   check(packets.length===2,"Missing live layer change");
   el("designSyncToggle").click();lockTop();await settle();
   check(packets.length===2,"Endless did not hold artwork");
   el("designSyncToggle").click();await settle();
   check(packets.length===3,"Live sync did not resume");
   el("designSyncStop").click();await settle();
   check(packets.at(-1).data.stop&&packets.at(-1).data.session===packets[0].data.session,"OBS stop missing");
   el("designEndless").click();await settle();
   check(!el("projectTestDialog").open&&packets.at(-1).data.design&&el("designEndless").getAttribute("aria-pressed")==="true","One-click Endless failed");
   el("designSyncStop").click();await settle();
   el("suiteProjectOBS").click();await settle();
   check(!el("projectTestDialog").open&&packets.at(-1).event==="OverlayStudioPreview","One-click test failed");
   let release,attempt=0;
   window.obsEmit=async(event,data,target)=>{
    packets.push({event,data,target});
    if(++attempt===1)throw Error("Simulated disconnect");
    if(attempt===2)await new Promise(r=>release=r);
   };
   el("designSyncToggle").click();await settle();
   check(el("designSyncToggle").textContent==="Retrying…","Missing reconnect indicator");
   for(let i=0;i<12&&!release;i++)await settle();
   check(release&&packets.at(-1).data.design,"Full preview missing on reconnect");
   const first=packets.at(-1).data.design.layers.at(-1).locked;
   lockTop();el("designSyncToggle").click();lockTop();
   release();await settle();
   check(attempt===3&&packets.at(-1).data.design.layers.at(-1).locked!==first,"In-flight update overwrote paused pose");
   el("designSyncStop").click();await settle();
   window.obsEmit=emit;
   console.log("Editor geometry verified OBS Live sync, Endless hold, resume and stop");
  }
  checkWheel("thumbnail");reorderLayers("thumbnail");
  const gridStyle=()=>getComputedStyle(el("suiteCanvas"),"::after");
  el("suiteGuides").click();await frame();
  check(el("suiteGuidePanel").matches(":popover-open")&&rect("suiteGuidePanel").right<=innerWidth,"Guides panel unavailable");
  el("suiteGrid").click();pick("suiteGridStep","32");el("suiteSnap").click();
  // At compact window sizes minor lines are thinned, without changing snap spacing.
  const visibleStep=32*2**Math.max(0,Math.ceil(Math.log2(8/(32*visualScale()))));
  check(gridStyle().pointerEvents==="none"&&parseFloat(gridStyle().backgroundSize)===visibleStep&&+el("suiteGridStep").value===32&&!el("suiteSnap").checked,"Grid cannot be used independently: "+gridStyle().backgroundSize+" at "+visualScale());
  el("gridOpacity").value="30";el("gridOpacity").oninput();
  check(Math.abs(+gridStyle().opacity-.3)<.01,"Grid opacity ignored");
  check(Math.abs(parseFloat(gridStyle().backgroundPosition)-parseFloat(getComputedStyle(el("suiteCanvasSpace")).getPropertyValue("--origin-x")))<.1,"Grid origin does not follow artwork");
  el("suiteAlignGuides").click();el("suiteGuidePanel").hidePopover();
  check(!el("suiteGuidePanel").matches(":popover-open")&&el("suiteAlignGuides").checked,"Alignment preference lost");
  pick("suiteZoomValue","5");
  check(gridStyle().zIndex==="-1"&&parseFloat(gridStyle().backgroundSize)*visualScale()>=8,"Low zoom grid density or stacking");
  el("suiteZoomFit").click();
  const grips=el("suiteCanvas").querySelectorAll("[data-side]");
  check(grips.length===9,"Missing text handles");
  const arcButton=document.querySelector('[data-arc="180"]');
  arcButton.click();
  const face=()=>el("suiteCanvas").querySelector(".suiteArc");
  check(face()?.children.length===6,"Expected six curved title letters");
  const stretch=document.querySelector('[data-suite-prop="stretchX"]');
  stretch.value="150";stretch.dispatchEvent(new Event("change"));
  check(face().style.scale==="1.5 1","Horizontal stretch failed");
  el("suiteUndo").click();el("suiteUndo").click();check(!face(),"Undo curve failed");
  el("suiteRedo").click();el("suiteRedo").click();
  await window.overlaySuite.export();
  check(!files[2].includes("--grid-step")&&!files[2].includes("suiteGrid"),"Editor grid leaked into output");
  const thumb=OverlayModel.decode(files[2]);
  check(thumb.output.width===1280&&thumb.output.height===720&&thumb.layers.at(-1).arc===180&&thumb.layers.at(-1).stretchX===150,"Thumbnail did not round trip");
  el("suiteTemplate").value="technical";el("suiteNew").click();await frame();
  const canvas=el("suiteCanvas"),layer=()=>canvas.querySelector(".suite-layer");
  check(canvas.querySelector('[data-side="rotate"]'),"Component missing rotation grip");
  const rotation=document.querySelector('[data-suite-prop="rotation"]');
  rotation.value="-21";rotation.dispatchEvent(new Event("input"));rotation.dispatchEvent(new Event("change"));
  checkWheel("rotated design");
  el("suiteZoomOut").click();verifyFit("minus button");
  viewport.focus();press("2");
  const outer=rect("suiteCanvasWell"),rotated=layer().getBoundingClientRect();
  check(Math.abs(visualScale()-Math.min(outer.width/1920,outer.height/1080))<.001&&el("suiteZoomOut").disabled,"Oversized selection bypassed Fit");
  const beforePan=rotated.left;
  // Synthetic events lack a hardware pointer, so emulate capture for this gesture only.
  viewport.setPointerCapture=()=>{};
  const panEvent=(type,x)=>viewport.dispatchEvent(new PointerEvent(type,{pointerId:4,clientX:x,clientY:50,button:1,bubbles:true}));
  panEvent("pointerdown",100);panEvent("pointermove",142);panEvent("pointerup",142);
  const freePan=(target,from,to)=>{
   for(const [type,x] of [["pointerdown",from],["pointermove",to],["pointerup",to]])target.dispatchEvent(new PointerEvent(type,{pointerId:5,clientX:x,clientY:70,button:0,bubbles:true}));
  };
  freePan(canvas,100,130);
  check(Math.abs(layer().getBoundingClientRect().left-beforePan-72)<1,"Empty space drag failed");
  el("panTool").click();freePan(layer(),130,100);el("panTool").click();
  delete viewport.setPointerCapture;
  check(Math.abs(layer().getBoundingClientRect().left-beforePan-42)<1,"Pan moved the wrong distance");
  viewport.focus();press("z",true);
  check(layer().style.transform==="rotate(0deg)","Navigation added an undo entry");
  press("y",true);check(layer().style.transform==="rotate(-21deg)","Redo lost rotation");
  press("d",true);check(canvas.querySelectorAll(".suite-layer").length===2,"Duplicate shortcut");
  press("ArrowRight",false,true);press("Delete");
  check(canvas.querySelectorAll(".suite-layer").length===1,"Delete shortcut");
  press("z",true);check(canvas.querySelectorAll(".suite-layer").length===2,"Undo delete");
  press("3");verifyFit("focus selection");
  await window.overlaySuite.export();
  const saved=OverlayModel.decode(files[3]);
  check(saved.layers[1].x===saved.layers[0].x+34&&saved.layers[1].rotation===-21,"View changed saved positions");
  const file=new File([files[3]],"rotated.html",{type:"text/html"});
  await el("suiteFile").onchange({target:{files:[file]}});
  verifyFit("reopen");
  check(!window.overlaySuite.dirty()&&layer().style.transform==="rotate(-21deg)"&&canvas.querySelectorAll(".suite-layer").length===2,"Failed to reopen rotated design");
  checkWheel("reopened design");check(!window.overlaySuite.dirty(),"View marked project dirty");
  console.log("Editor geometry verified wheel anchors, pan, rotated bounds, shortcuts, history, save and reopen");
  const layerNames=()=>[...el("suiteLayers").querySelectorAll(".suiteLayerName")];
  layerNames()[0].click();
  layerNames()[1].dispatchEvent(new MouseEvent("click",{shiftKey:true,bubbles:true}));
  check(!el("layersGroup").disabled,"Shift selection missing");
  el("layersGroup").click();el("layersNone").click();layerNames()[0].click();
  check(layerNames().filter(n=>n.getAttribute("aria-pressed")==="true").length===2,"Group reselect failed");
  const positions=()=>[...canvas.querySelectorAll(".suite-layer")].map(n=>parseFloat(n.style.left));
  const groupGesture=(side,dx,dy)=>{
   const grip=canvas.querySelector('[data-side="'+side+'"]'),r=grip.getBoundingClientRect();
   canvas.setPointerCapture=()=>{};
   for(const type of ["pointerdown","pointermove","pointerup"]){
    const start=type==="pointerdown";
    (start?grip:canvas).dispatchEvent(new PointerEvent(type,{pointerId:6,clientX:r.left+(start?0:dx),clientY:r.top+(start?0:dy),button:0,bubbles:true}));
   }
   delete canvas.setPointerCapture;
  };
  const widths=()=>[...canvas.querySelectorAll(".suite-layer")].map(n=>parseFloat(n.style.width));
  const originalWidths=widths();
  groupGesture("se",35,25);
  check(widths().every((w,i)=>w>originalWidths[i]),"Group scale missed a member");
  el("suiteUndo").click();layerNames()[0].click();
  groupGesture("rotate",70,25);
  const rotations=[...canvas.querySelectorAll(".suite-layer")].map(n=>n.style.transform);
  check(rotations[0]===rotations[1]&&rotations[0]!=="rotate(-21deg)","Group rotation failed");
  el("suiteUndo").click();layerNames()[0].click();
  {
   const before=positions(),groupBox=()=>canvas.querySelector(".suiteSelection").getBoundingClientRect();
   const b=groupBox(),padding=el("suiteEdgePadding");
   padding.value="20";
   document.querySelector('[data-suite-anchor="right-bottom"]').click();
   const moved=positions(),after=groupBox();
   check(Math.abs(moved[0]-before[0]-moved[1]+before[1])<.1,"Anchor broke group spacing");
   check(Math.abs(after.width-b.width)<1&&Math.abs(after.height-b.height)<1,"Anchor changed rotated group bounds");
   check(document.querySelector('[data-suite-anchor="right-bottom"]').getAttribute("aria-pressed")==="true","Anchor missed rotated group bounds");
   padding.value="0";el("suiteUndo").click();layerNames()[0].click();
  }
  const starts=positions();viewport.focus();press("ArrowLeft");
  check(positions().every((v,i)=>v===starts[i]-1),"Group nudge moved only one layer");
  press("z",true);check(positions().join()===starts.join(),"Group undo failed");
  el("layersAll").click();document.querySelector('[data-arrange="x0"]').click();
  check(Math.abs(positions()[0]-positions()[1])<.1,"Align left");
  el("myAssets").click();el("assetName").value="Reusable pair";el("saveAsset").click();
  check(el("assetList").children.length===2,"Reusable layers not saved");
  el("assetList").firstElementChild.click();
  check(layerNames().length===4&&!el("assetShelf").open,"Asset insertion failed");
  el("suiteUndo").click();el("layersAll").click();
  el("layersCopy").click();el("layersPaste").click();
  check(layerNames().length===4,"Group paste failed");
  el("layersAll").click();el("layersGroup").click();
  el("showGroupTree").click();check(el("groupBranches").querySelectorAll("details details").length===2,"Group tree did not retain both branches");
  const branches=el("groupBranches").querySelectorAll("details details");
  branches[0].querySelector(".artTools button:last-child").click();
  branches[1].querySelector(".artTools button:first-child").click();
  check(!el("groupTree").open,"Nested move did not close");
  el("showGroupTree").click();
  check([...el("groupBranches").querySelectorAll("details details")].some(d=>d.querySelectorAll(".artTools").length===3),"Wrong branch after move");
  el("closeTree").click();el("suiteUndo").click();layerNames()[0].click();el("innerGroup").click();
  check(layerNames().filter(n=>n.getAttribute("aria-pressed")==="true").length===2,"Inner group selection failed");
  el("outerGroup").click();check(layerNames().every(n=>n.getAttribute("aria-pressed")==="true"),"Outer group selection failed");
  el("layersUngroup").click();layerNames()[0].click();
  el("suiteDelete").click();check(layerNames().length===2,"Multi-delete failed");
  el("pathTool").click();
  for(const [x,y] of [[10,30],[60,70],[90,30]]){
   canvas.dispatchEvent(new PointerEvent("pointerdown",{button:0,clientX:rect("suiteCanvas").left+x,clientY:rect("suiteCanvas").top+y,bubbles:true}));
  }
  press("Enter");el("closePath").click();
  check(canvas.querySelector(".suite-layer svg path[d$='Z']"),"Closed path absent");
  el("smoothNodes").click();
  const curveD=()=>canvas.querySelector(".suite-layer svg path").getAttribute("d"),forward=curveD();
  el("reverseCurve").click();check(curveD()!==forward,"Reverse did not change direction");
  el("reverseCurve").click();check(curveD()===forward,"Reversing twice changed control points");
  el("editNodes").click();
  check(canvas.querySelector(".curveGrip[data-handle]")&&canvas.querySelector(".suite-layer svg path[d*='C']"),"Bézier handles missing");
  el("addNode").click();check(canvas.querySelectorAll(".curveGrip:not([data-handle])").length===4,"Split segment failed");
  el("removeNode").click();el("editNodes").click();el("typeOnPath").click();
  check(canvas.querySelector(".suitePathText")?.children.length===14,"Path text missing");
  await window.overlaySuite.export();
  const curveHtml=files.at(-1);
  const decodedCurve=OverlayModel.decode(curveHtml);
  check(decodedCurve.layers.at(-1).points.length===3&&decodedCurve.layers.at(-1).handles[0],"Saved path text missing geometry");
  await el("suiteFile").onchange({target:{files:[new File([curveHtml],"artwork.html",{type:"text/html"})]}});
  check(canvas.querySelector(".suitePathText"),"Path text lost on reopen");
  // Synthetic 32px blue VP8 swatch, no network or codecs installed on the runner.
  const bytes=Uint8Array.from(atob("GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAIXEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHWTbuMU6uEElTDZ1OsggEjTbuMU6uEHFO7a1OsggIB7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsCrXsYMPQkBNgIxMYXZmNjEuNy4xMDNXQYxMYXZmNjEuNy4xMDNEiYhAf0AAAAAAABZUrmvIrgEAAAAAAAA/14EBc8WIzVF1Qod3zSWcgQAitZyDdW5kiIEAhoVWX1ZQOIOBASPjg4QO5rKA4JCwgSC6gSCagQJVsIRVuYEBElTDZ/tzc59jwIBnyJlFo4dFTkNPREVSRIeMTGF2ZjYxLjcuMTAzc3PWY8CLY8WIzVF1Qod3zSVnyKFFo4dFTkNPREVSRIeUTGF2YzYxLjE5LjEwMSBsaWJ2cHhnyKFFo4hEVVJBVElPTkSHkzAwOjAwOjAwLjUwMDAwMDAwMAAfQ7Z12eeBAKO9gQAAgNACAJ0BKiAAIAAARwiFhYiFhIgCAgJ1qgP4AgghCD0A/v9NEv/8WFfxYV/FhX/xYV/8/M7txfzmAKOVgQD6ALEBAAUQrAAYABhYL/QACHAAHFO7a5G7j7OBALeK94EB8YIBo/CBAw=="),c=>c.charCodeAt(0));
  const smallVideo="data:video/webm;base64,"+btoa(String.fromCharCode(...bytes));
  // Extend the WebM segment with a valid 3 MiB EBML Void, retaining the VP8 frame.
  const padding=new Uint8Array(3*1024*1024);
  const header=new Uint8Array([0xec,0x10,0x30,0,0]);
  new DataView(bytes.buffer).setUint32(44,bytes.length-48+padding.length+header.length);
  const movie=new File([bytes,header,padding],"blue.webm",{type:"video/webm"});
  await el("suiteImageFile").onchange({target:{files:[movie]}});
  const video=canvas.querySelector("video");
  check(video&&video.muted&&video.loop&&video.autoplay,"Video layer import failed");
  const maskOption=[...el("mediaMask").options].find(o=>o.value.startsWith("layer"));
  check(maskOption,"Path mask unavailable");pick("mediaMask",maskOption.value);el("flipX").click();
  const brightness=document.querySelector('[data-suite-prop=brightness]');
  brightness.value="130";brightness.dispatchEvent(new Event("input"));brightness.dispatchEvent(new Event("change"));
  const edited=canvas.querySelector("video");
  check(edited===video,"Editing mask or colors recreated the active video element");
  check(edited.parentElement.style.clipPath.startsWith("path(")&&edited.style.filter.includes("130%")&&edited.style.transform.includes("-1"),"Video adjustments missing");
  await window.overlaySuite.export();
  const mediaHtml=files.at(-1);
  check(OverlayModel.decode(mediaHtml).layers.at(-1).mask==="path","Media mask missing from project");
  check(mediaHtml.length>4*1024*1024,"Large movie lost on save");
  check(!window.overlaySuite.dirty(),"Video save did not set a clean baseline");
  el("suiteUndo").click();
  check(window.overlaySuite.dirty()&&canvas.querySelector("video").src===video.src,"Undo failed to retain video or register edit");
  el("suiteRedo").click();
  check(canvas.querySelector("video").src===video.src,"Large video lost in history");
  check(!window.overlaySuite.dirty(),"Redo to saved video left pending edits");
  await el("suiteFile").onchange({target:{files:[new File([mediaHtml],"media.html",{type:"text/html"})]}});
  check(canvas.querySelector("video").src===video.src,"Large movie lost on reopen");
  {
   const emit=window.obsEmit,packets=[];
   window.obsEmit=async(event,data,target)=>packets.push({event,data,target});
   el("designSyncToggle").click();await new Promise(r=>setTimeout(r,450));
   const movieLayer=packets[0]?.data.design?.layers.find(l=>l.type==="video");
   check(movieLayer?.source===video.src&&!movieLayer.savedMedia,"Live sync must send current clip on first transmission; actual wire cache handles later deltas");
   const drawingWell=el("suiteCanvasWell"),drawingRect=drawingWell.getBoundingClientRect();
   const capture=drawingWell.setPointerCapture,has=drawingWell.hasPointerCapture;
   drawingWell.setPointerCapture=()=>{};drawingWell.hasPointerCapture=()=>false;
   const pen=(type,x,y)=>{const clientX=drawingRect.left+drawingRect.width*x,clientY=drawingRect.top+drawingRect.height*y;(document.elementFromPoint(clientX,clientY)||canvas).dispatchEvent(new PointerEvent(type,{pointerId:87,button:0,clientX,clientY,bubbles:true,cancelable:true}))};
   el("pencil").click();pen("pointerdown",.3,.3);pen("pointermove",.45,.45);await new Promise(r=>setTimeout(r,450));
   const provisional=packets.at(-1).data.design.layers.find(l=>l.type==="drawing");
   check(provisional?.strokes.length===1&&packets.at(-1).data.design.layers.find(l=>l.type==="video").source===video.src,"Live sync omitted provisional drawing or current video");
   pen("pointercancel",.45,.45);await new Promise(r=>setTimeout(r,450));
   check(!packets.at(-1).data.design.layers.some(l=>l.type==="drawing"),"Cancelled drawing remained on OBS");
   for(const points of [[[.3,.3],[.4,.4]],[[.5,.5],[.6,.6]]]){
    pen("pointerdown",...points[0]);pen("pointermove",...points[1]);pen("pointerup",...points[1]);
   }
   await new Promise(r=>setTimeout(r,450));
   check(packets.at(-1).data.design.layers.filter(l=>l.type==="drawing").length===1&&packets.at(-1).data.design.layers.find(l=>l.type==="drawing").strokes.length===2,"Live sync split strokes or lost committed ink");
   drawingWell.setPointerCapture=capture;drawingWell.hasPointerCapture=has;
   el("selectTool").click();
   el("designResend").click();await new Promise(r=>setTimeout(r,400));
   check(packets.at(-1).data.design.layers.find(l=>l.type==="video").source===video.src&&packets.at(-1).data.design.layers.find(l=>l.type==="drawing").strokes.length===2,"Full resend omitted video or drawing");
   el("designSyncStop").click();await new Promise(r=>setTimeout(r,200));
   lockTop();el("suiteProjectOBS").click();await new Promise(r=>setTimeout(r,250));
   const last=packets.at(-1);
   check(last.event==="OverlayStudioPreview"&&last.data.design.layers.some(l=>l.type==="video"&&l.source===video.src&&!l.savedMedia),"One-click test missed current clip");
   el("suiteUndo").click();el("suiteUndo").click();el("suiteUndo").click();
   window.obsEmit=emit;
  }
  console.log("Editor geometry verified 3 MiB WebM import, save, history, reopen and live provisional/cancelled/committed drawing with video");
  const sampleDoc=OverlayModel.create("blank");
  sampleDoc.layers.push(OverlayModel.layer("video",{x:0,y:0,w:1920,h:1080,source:video.src,imageFit:"fill"}));
  const swatch=document.createElement("canvas");swatch.width=swatch.height=100;
  swatch.getContext("2d").fillRect(0,0,100,100);
  const photo=new File([await new Promise(r=>swatch.toBlob(r))],"source.png",{type:"image/png"});
  {
   const before=canvas.querySelectorAll("img").length;
   await el("suiteImageFile").onchange({target:{files:[photo,new File(["bad"],"bad.png",{type:"image/png"})]}});
   check(canvas.querySelectorAll("img").length===before,"Partial import on invalid batch");
   await el("suiteImageFile").onchange({target:{files:[photo,photo]}});
   check(canvas.querySelectorAll("img").length===before+2,"Batch media import");
   el("suiteUndo").click();
   check(canvas.querySelectorAll("img").length===before,"Batch undo");
  }
  await el("suiteImageFile").onchange({target:{files:[photo]}});
  await el("retouchImage").onclick();
  const bitmap=el("retouchCanvas"),pixels=bitmap.getContext("2d");
  check(el("retouch").open&&pixels.getImageData(50,50,1,1).data[3]===255,"Image did not open");
  bitmap.setPointerCapture=()=>{};el("brushTool").value="erase";
  const bounds=bitmap.getBoundingClientRect();
  for(const pressure of [.1,1]){
   for(const type of ["pointerdown","pointerup"])bitmap.dispatchEvent(new PointerEvent(type,{pointerId:8,pointerType:"pen",pressure,button:0,clientX:bounds.left+bounds.width/2,clientY:bounds.top+bounds.height/2}));
   check((pixels.getImageData(64,50,1,1).data[3]===0)===(pressure===1),"Pressure did not vary the eraser radius");
   el("brushUndo").click();
  }
  for(const type of ["pointerdown","pointerup"])bitmap.dispatchEvent(new PointerEvent(type,{pointerId:1,button:0,clientX:bounds.left+bounds.width/2,clientY:bounds.top+bounds.height/2}));
  check(!pixels.getImageData(50,50,1,1).data[3],"Eraser did not create transparency");
  el("brushUndo").click();check(pixels.getImageData(50,50,1,1).data[3]===255,"Brush undo failed");
  el("brushRedo").click();el("applyRetouch").click();
  check(!el("retouch").open,"Apply left modal open");
  el("layersCut").click();check(!canvas.querySelector("img"),"Cut failed");
  el("layersPaste").click();check(canvas.querySelector("img"),"Paste failed");
  el("layersBack").click();check(canvas.firstElementChild.querySelector("img"),"Send to back failed");
  el("layersFront").click();check([...canvas.querySelectorAll(".suite-layer")].at(-1).querySelector("img"),"Bring to front failed");
  console.log("Editor geometry verified image retouch, cut, paste and layer stack");
  switchWorkspace("design");await frame();
  el("message").value="Back in {remaining}";
  const confirmCopy=window.confirm;
  window.confirm=()=>false;window.overlaySuite.fileCommand("export");
  check(activeWorkspace==="design"&&!el("suiteExportDialog").open,"Declined copy switched workspaces");
  window.confirm=confirmCopy;window.overlaySuite.fileCommand("export");await frame();
  check(el("suiteExportDialog").open,"File menu did not open layered ad export");
  el("suiteExportDialog").close();
  check(el("adTemplate").value==="scroll"&&canvas.querySelector(".studioTicker"),"Collection message missing");
  check(el("layerText").value==="Back in {remaining}","Lost editable countdown");
  el("suiteMotionPreview").click();await frame();
  check(el("suiteCanvasSpace").lastElementChild.querySelector(".studioTicker").dataset.ink.includes("Back in "),"Queued message preview");
  const tickerBounds=()=>el("suiteCanvasSpace").lastElementChild.querySelector(".studioTicker").parentElement.getBoundingClientRect();
  viewport.style.maxHeight="135px";el("suiteZoomFit").click();await frame();
  check(Math.abs(tickerBounds().width-rect("suiteCanvasWell").width)<1,"Layered message did not reach Fit edges");
  el("suiteZoomOutput").click();await frame();
  check(Math.abs(tickerBounds().width-rect("suiteCanvas").width)<1,"Layered ticker ignored Output frame");
  viewport.style.maxHeight="";el("suiteZoomFit").click();
  el("suiteMotionStop").click();
  await window.overlaySuite.export();
  const combined=files.findLast(f=>OverlayModel.decode(f)?.alert?.type==="ad");
  check(combined&&OverlayModel.decode(combined).variants.length===2,"Message replaced other events");
  switchWorkspace("overlays");await frame();
  const emptyDoc=OverlayModel.create("blank");
  const data=new TextEncoder().encode(exportVisualOverlay(emptyDoc));
  let calls=0;
  window.studioDesktop.openArtwork=async media=>{
   if(media)return {bytes:new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><circle cx="24" cy="24" r="24" fill="blue"/></svg>'),name:"test.svg",type:"image/svg+xml"};
   calls++;
   return calls%2?null:{bytes:data,name:"blank.html",id:"opened",type:"text/html"};
  };
  for(let i=0;i<6;i++)await window.overlaySuite.open();
  check(calls===6&&!canvas.querySelector(".suite-layer"),"Open after cancellation");
  await el("suiteImport").onclick();check(canvas.querySelector("img")?.src.startsWith("data:image/"),"SVG import");
  el("suiteUndo").click();
  document.querySelector('[data-suite-add="arrow"]').click();await frame();
  el("viewLock").click();
  const beforeZoom=visualScale();
  viewport.dispatchEvent(new WheelEvent("wheel",{deltaY:-300,bubbles:true,cancelable:true}));
  check(beforeZoom===visualScale(),"View lock failed");
  const box=()=>canvas.querySelector(".suiteSelection").getBoundingClientRect();
  const grip=canvas.querySelector('[data-side="rotate"]').getBoundingClientRect();
  const cx=grip.left+grip.width/2,cy=grip.top+grip.height/2;
  check(document.elementFromPoint(cx,cy)?.dataset.side==="rotate","Rotation grip unreachable");
  const moveFrom=(x,y,toX,toY)=>{
   const hit=document.elementFromPoint(x,y);
   for(const [type,target,X,Y] of [["pointerdown",hit,x,y],["pointermove",canvas,toX,toY],["pointerup",canvas,toX,toY]])
    target.dispatchEvent(new PointerEvent(type,{pointerId:1,button:0,clientX:X,clientY:Y,bubbles:true,cancelable:true}));
  };
  const capture=canvas.setPointerCapture;canvas.setPointerCapture=()=>{};
  const b=box();moveFrom(b.left+b.width*.25,b.top+b.height*.17,b.left+b.width*.25+44,b.top+b.height*.17);
  check(box().left>b.left+20,"Transparent arrow bounds did not move object");
  const rot=canvas.querySelector('[data-side="rotate"]').getBoundingClientRect();
  moveFrom(rot.left+rot.width/2,rot.top+rot.height/2,box().right+10,box().top+box().height/2);
  check(!layer().style.transform.includes("rotate(0deg)"),"Rotation drag had no effect");
  canvas.setPointerCapture=capture;el("viewLock").click();
  el("suiteEffectsTab").click();
  document.querySelector('#suiteEffectChoices [data-effect="glow"]').click();
  check(layer().querySelector("filter")&&layer().firstElementChild.style.clipPath.startsWith("polygon"),"Arrow filter clipped");
  el("animateLayer").click();document.querySelector('[data-pose="pop"]').click();await frame();
  check(!el("motionScrub").hidden&&el("layerTimeline").querySelectorAll(".poseMark").length===3,"Animate preset");
  el("suiteMotionStop").click();
  el("copyMotion").click();
  document.querySelector('[data-pose="bounce"]').click();el("suiteMotionStop").click();
  check(el("layerTimeline").querySelectorAll(".poseMark").length===6,"Bounce preset");
  el("pasteMotion").click();
  check(el("layerTimeline").querySelectorAll(".poseMark").length===3,"Motion copy lost poses");
  console.log("Editor geometry verified repeated picker cancellation, SVG import, locked view, arrow drag, rotation, effects and keyframes");
  let titleProof;
  {
   const title=OverlayModel.create("blank");
   title.layers=[OverlayModel.layer("text",{x:304,y:48,w:1264,h:272,text:"Welcome To The",font:"Trebuchet MS",size:64,weight:"700",arc:79,stretchX:351.12,stretchY:247.27,material:"aurora",effects:[{kind:"glow"}]})];
   title.layers[0].fill="#a7ffff";titleProof=exportVisualOverlay(title);
   const file=new File([titleProof],"title.html",{type:"text/html"});
   await viewport.ondrop({dataTransfer:{files:[file]},preventDefault(){}});await frame();
   const letters=[...canvas.querySelectorAll(".suiteArc>span")];
   check(letters.length===14,"Drop project with curved title");
   canvas.setPointerCapture=()=>{};
   for(const type of ["pointerdown","pointerup"])letters[0].dispatchEvent(new PointerEvent(type,{button:0,pointerId:1,bubbles:true}));
   canvas.setPointerCapture=capture;
   const bounds=box(),r=layer().getBoundingClientRect();
   check(bounds.width>r.width,"Curved title kept its smaller layout frame");
   for(const letter of letters){
    const b=letter.getBoundingClientRect();
    check(b.left>=bounds.left-1&&b.right<=bounds.right+1&&b.top>=bounds.top-1&&b.bottom<=bounds.bottom+1,"Letter missed by text handles");
   }
   check(+layer().querySelector("filter").getAttribute("width")>=bounds.width/visualScale(),"Filter clips title");
   letters[0].dispatchEvent(new MouseEvent("dblclick",{bubbles:true}));
   check(document.activeElement===el("layerText"),"Double click did not focus title");
   const field=el("layerText");
   field.value="I";field.dispatchEvent(new Event("input"));
   check(box().width<bounds.width/3,"Handles did not shrink during live typing");
   field.value="Welcome To The";field.dispatchEvent(new Event("input"));
   check(Math.abs(box().width-bounds.width)<1,"Handles did not follow the restored title");
   field.dispatchEvent(new Event("change"));field.blur();
   console.log("Editor geometry verified transformed title bounds, filter and project drop");
  }
  {
   const stack=OverlayModel.create("blank");
   stack.layers=Array.from({length:35},(_,i)=>OverlayModel.layer("rectangle",{name:"Card "+i,locked:i===20}));
   const html=new File([exportVisualOverlay(stack)],"stack.html",{type:"text/html"});
   await viewport.ondrop({dataTransfer:{files:[html]},preventDefault(){}});await frame();
   const list=el("suiteLayers"),dataTransfer=new DataTransfer();
   list.scrollTop=0;
   const button=layerNames()[0],y=list.getBoundingClientRect().bottom-2;
   button.dispatchEvent(new DragEvent("dragstart",{dataTransfer,bubbles:true,cancelable:true}));
   list.dispatchEvent(new DragEvent("dragover",{clientY:y,dataTransfer,bubbles:true,cancelable:true}));
   await frame();check(list.scrollTop>0,"No automatic layer scroll");
   button.dispatchEvent(new DragEvent("dragend",{dataTransfer,bubbles:true}));
   const stopped=list.scrollTop;await frame();
   check(stopped===list.scrollTop&&!list.querySelector("[data-insert]"),"Layer scroll continued after cancel");
   layerNames()[0].click();layerNames()[2].dispatchEvent(new MouseEvent("click",{shiftKey:true,bubbles:true}));
   el("suiteUp").click();
   check(layerNames()[0].textContent.includes("Card 34")&&layerNames()[1].textContent.includes("Card 32"),"Mixed selection failed at stack edge");
   el("suiteUndo").click();check(layerNames()[1].textContent.includes("Card 33"),"Mixed stack undo");
   console.log("Editor geometry verified long layer lists and mixed stack movement");
  }
  el("suiteTemplate").value="blank";el("suiteNew").click();await frame();
  el("addTimer").click();
  check(!el("timerTools").hidden&&canvas.querySelector(".ticker").dataset.ink==="05:00","Timer not added");
  pick("timerSeconds","5");pick("timerMinutes","0");
  pick("timerFinish","message");pick("timerMessage","Starting now");
  pick("timerMode","target");check(!el("timerWhen").hidden&&el("timerTarget").value,"Deadline field missing");
  el("suiteUndo").click();layerNames()[0].click();
  check(el("timerMode").value==="duration"&&+el("timerSeconds").value===5,"Timer undo");
  el("suiteEffectsTab").click();document.querySelector('#suiteEffectChoices [data-effect="glow"]').click();
  check(!el("motionScrub").hidden&&+el("motionTime").max===5,"Timer-only timeline");
  el("motionTime").value="3";el("motionTime").dispatchEvent(new Event("input"));
  check(el("suiteCanvasSpace").lastElementChild.querySelector(".ticker").dataset.ink==="00:02","Timer-only seek");
  el("suiteMotionStop").click();
  el("suiteMotionPreview").click();await frame();
  const clockStage=el("suiteCanvasSpace").lastElementChild;
  clockStage.seekTimers(2);
  check(clockStage.querySelector(".ticker").dataset.ink==="00:03"&&clockStage.querySelector("filter"),"Timer preview and glow");
  clockStage.seekTimers(5);check(clockStage.querySelector(".ticker").dataset.ink==="Starting now","Timer completion");
  el("suiteMotionStop").click();check(canvas.querySelector(".ticker").dataset.ink==="00:05","Timer preview changed document");
  await window.overlaySuite.export();
  const clockProof=files.at(-1);
  check(OverlayModel.decode(clockProof).layers[0].timer.seconds===5,"Timer save");
  const proof=OverlayModel.create("blank");
  proof.width=320;proof.height=180;
  proof.layers=[OverlayModel.layer("arrow",{x:40,y:40,w:240,h:100,fill:"#ffffff",effects:[{kind:"glow",intensity:95,color:"#00ff00"}]})];
  const glowProof=exportVisualOverlay(proof);
  const groupTest=document.createElement("div");
  const pair=[30,80].map(x=>OverlayModel.layer("rectangle",{x,group:"shared",effects:[{kind:"glow"}]}));
  renderOverlayDocument(groupTest,{...proof,layers:pair},true);
  check(groupTest.querySelectorAll("[data-effect-group] .suite-layer").length===2&&groupTest.querySelectorAll("filter").length===1,"Shared group filter");
  renderOverlayDocument(groupTest,{...proof,layers:[pair[0],OverlayModel.layer("text"),pair[1]]},true);
  check(groupTest.children.length===3&&!groupTest.querySelector("[data-effect-group]"),"Group reordered interleaved layer");
  proof.layers=[OverlayModel.layer("text",{x:0,y:35,w:320,h:110,text:"I",size:66,fill:"#ffffff",effects:[{kind:"fire",intensity:95,color:"#ff4500"}]})];
  const fireProof=exportVisualOverlay(proof);
  {
   el("titleStack").click();
   const row=()=>el("suiteLayers").querySelector(".suiteLayerRow");
   for(let i=0;i<2;i++)row().querySelector(".suiteLayerName").dispatchEvent(new MouseEvent("click",{detail:i+1,bubbles:true}));
   const rename=row().querySelector("input");
   check(rename,"Layer rename did not begin");
   rename.value="Caption";rename.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}));
   check(row().textContent.includes("Caption"),"Rename did not commit");
   row().querySelectorAll(".suiteLayerToggle")[1].click();
   check(!el("layerText").disabled&&document.querySelector('[data-suite-prop="x"]').disabled,"Lock scope");
   const warp=document.querySelector('[data-suite-prop="warp"]');
   for(const kind of ["wave","double","circle","bubble","bulge","pinch","perspective"]){
    warp.value=kind;warp.dispatchEvent(new Event("change"));await frame();
    check(canvas.querySelectorAll(".suiteArc > span").length>=20,"Warp glyph count "+kind);
   }
   const aura=el("finishControls").querySelector("[data-finish=light]");
   aura.value="#112233";aura.dispatchEvent(new Event("input"));aura.dispatchEvent(new Event("change"));
   check(el("finishControls").querySelector("[data-finish=light]").value==="#112233","Material edit lost");
   console.log("Editor geometry verified inline rename, lock scope, text art and finish control");
   let backup;
   window.studioDesktop.workspaceArchive=async text=>text===undefined?backup:!!(backup=text);
   window.studioDesktop.defaultFolder=async()=>({id:"mock"});
   window.studioDesktop.list=async()=>[];
   await el("folderOpen").onclick();
   el("addScene").click();
   check(!canvas.querySelector(".suite-layer"),"Blank design contains previous layers");
   el("myAssets").click();
   const menu=el("sharedSource");
   menu.selectedIndex=[...menu.options].findIndex(o=>o.textContent.endsWith("/ Caption"));
   check(menu.selectedIndex>=0,"Previous scene absent from sharing");
   el("linkCopy").click();
   check(canvas.querySelector(".suiteArc"),"Linked lettering was flattened");
   await el("folderOpen").onclick();
   check(await el("archiveSave").onclick(),"Project backup failed "+el("archiveNote").textContent);
   check(await el("archiveLoad").onclick(),"Project restore failed "+el("archiveNote").textContent);
   check(canvas.querySelector(".suiteArc")&&row().querySelector("button").draggable,"Restored copy cannot be edited");
   await el("folderOpen").onclick();el("sceneList").firstElementChild.click();
   check(row().textContent.includes("Caption"),"Lost original scene");
   await el("folderOpen").onclick();
   await el("importScenes").onclick();
   const picks=el("importSceneList").querySelectorAll("input");
   check(picks.length===2,"Selective scene list missing");
   picks[1].checked=true;el("insertScenes").click();
   check(el("sceneList").children.length===2,"Selective import lost parked scene");
   el("linkScene").click();await frame();
   check(canvas.querySelector(".suiteArc"),"Linked scene copy lost artwork");
   console.log("Editor geometry verified scene switching, linking, selective import and project restore");
   // Explicit linked component part through My assets. The source and copy
   // can occupy independent scenes without inheriting part visibility.
   el("suiteLibraryAction").value="insert";
   [...el("suiteComponents").children].find(b=>b.title==="Add Webcam frame").click();
   pick("suitePart","border");
   const accent=document.querySelector('[data-suite-part-prop="accent"]');
   const setAccent=value=>{accent.value=value;accent.dispatchEvent(new Event("input"));accent.dispatchEvent(new Event("change"))};
   setAccent("#224466");
   await el("folderOpen").onclick();pick("sceneName","Part source");
   el("sceneTemplate").value="blank";el("addScene").click();
   await el("folderOpen").onclick();pick("sceneName","Part receiver");el("folderClose").click();
   el("myAssets").click();
   menu.selectedIndex=[...menu.options].findIndex(o=>o.textContent==="Part source / Webcam frame");
   check(menu.selectedIndex>=0,"Component source absent");menu.dispatchEvent(new Event("change"));
   const sharedBorder=el("sharedFields").querySelector('input[value="part:border"]');
   check(sharedBorder,"Component border link option absent");sharedBorder.checked=true;
   el("linkCopy").click();
   const border=()=>canvas.querySelector('[data-suite-part="border"]');
   check(border()?.style.borderColor==="rgb(34, 68, 102)","Linked component border not rendered");
   await el("folderOpen").onclick();[...el("sceneList").children].find(b=>b.textContent.startsWith("Part source")).click();
   pick("suitePart","border");setAccent("#557799");
   await el("folderOpen").onclick();[...el("sceneList").children].find(b=>b.textContent.startsWith("Part receiver")).click();
   check(border()?.style.borderColor==="rgb(85, 119, 153)","Component border edit not inherited");
   console.log("Editor geometry verified linked component part appearance");

  }

  {
   const xml='<svg xmlns="http://www.w3.org/2000/svg" viewBox="10 20 640 360"><g><rect x="15" y="28" width="600" height="70" fill="#789"/><text x="50" y="68" fill="#fff">Studio</text></g><circle cx="50" cy="120" r="20" fill="blue"/></svg>';
   const art=readStudioSVG(xml,"Example",OverlayModel);
   check(art.doc.layers.length===3&&art.doc.layers[0].x===5&&art.doc.layers[0].fill==="#778899","SVG origin or solid fill");
   check(art.doc.layers[0].group===art.doc.layers[1].group&&art.doc.layers[2].group===undefined,"SVG grouping");
   check(art.warnings.length&&art.doc.layers[1].text==="Studio","SVG text report");
   const editable=OverlayModel.decode(exportVisualOverlay(art.doc));
   check(editable.layers[1].type==="text"&&editable.layers[2].type==="ellipse","SVG editable save");
   for(const invalid of ['<image href="external.png"/>','<foreignObject/>','<path d="M0 0"/>','<rect onclick="bad()"/>']){
    let rejected=false;
    try{readStudioSVG(xml.replace("</svg>",invalid+"</svg>"),"Invalid",OverlayModel)}catch{rejected=true}
    check(rejected,"Unsupported vector feature discarded");
   }
   window.studioDesktop.openArtwork=async()=>({name:"Scene.svg",type:"image/svg+xml",bytes:new TextEncoder().encode(xml)});
   await window.overlaySuite.open();
   check(canvas.querySelectorAll(".suite-layer").length===3,"Editable SVG picker");
   viewport.focus();el("suiteLayers").querySelector(".suiteLayerName").click();
   viewport.focus();press("F2");const input=el("suiteLayers").querySelector("input");
   check(input&&document.activeElement===input,"Rename shortcut");
   press("Escape");check(!el("suiteLayers").querySelector("input"),"Rename cancel");
   const oraFile=data=>new File([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],"Layers.ora");
   const ora=oraFile("${require('./open-raster.cjs')()}");
   const stack=await StudioORA.read(ora,OverlayModel);
   const restored=OverlayModel.decode(exportVisualOverlay(stack.doc));
   const [base,line,title]=restored.layers;
   check(base.name==="Backdrop"&&base.visible&&title.name==="Title"&&!line.visible&&!title.visible,"OpenRaster ordering or visibility");
   check(title.x===-12&&title.y===34&&title.opacity===43&&title.locked&&title.w===32&&title.h===16,"OpenRaster placement");
   check(line.group===title.group&&title.parents.length===1&&title.parents[0]===line.parents[0],"OpenRaster nesting");
   for(const data of ["${require('./open-raster.cjs')('mask')}","${require('./open-raster.cjs')('depth')}"]){
    let rejected=false;
    try{await StudioORA.read(oraFile(data),OverlayModel)}catch{rejected=true}
    check(rejected,"OpenRaster unsupported feature not reported");
   }
   window.studioDesktop.openArtwork=async()=>({name:ora.name,type:"image/openraster",bytes:new Uint8Array(await ora.arrayBuffer())});
   await window.overlaySuite.open();
   check(el("suiteLayers").textContent.includes("Backdrop"),"OpenRaster picker");
   const psd=new File([Uint8Array.from(atob("${require('./psd-import.cjs').toString('base64')}"),c=>c.charCodeAt(0))],"Sample.psd");
   const imported=await StudioPSD.read(psd,OverlayModel);
   const reopened=OverlayModel.decode(exportVisualOverlay(imported.doc));
   check(reopened.layers.length===2&&reopened.layers[1].x===40&&reopened.layers[1].y===30,"PSD layer placement");
   const img=new Image();img.src=reopened.layers[1].source;await img.decode();
   const verify=document.createElement("canvas").getContext("2d");verify.drawImage(img,0,0);
   check(verify.getImageData(0,0,1,1).data.join(",")==="0,0,255,255","PSD channel order");
   console.log("Editor geometry verified PSD layer positions and blue pixel after reopen");
   const folderPSD=new File([Uint8Array.from(atob("${require('./psd-import.cjs').folderFixture().toString('base64')}"),c=>c.charCodeAt(0))],"Folders.psd");
   const folderStack=OverlayModel.decode(exportVisualOverlay((await StudioPSD.read(folderPSD,OverlayModel)).doc));
   const [psBase,psOuter,psInner]=folderStack.layers;
   check(psBase.visible&&!psOuter.visible&&!psInner.visible&&!psOuter.locked&&psInner.locked,"PSD folder visibility or lock");
   check(psInner.group===psOuter.group&&psInner.parents.length===1&&psInner.x===-12&&psInner.y===30,"PSD nested folder or placement");
   console.log("Editor geometry verified synthetic nested PSD folders after reopen");
   console.log("Editor geometry verified OpenRaster editable groups and HTML round trip");
   console.log("Editor geometry verified editable SVG import, conversion refusal, save and scoped commands");
  }
  // Exact small compositor fixture: two strokes share one layer, another
  // drawing layer animates independently, video and alpha remain separate.
  const M=OverlayModel,drawingDoc=M.create("blank");M.resizeCanvas(drawingDoc,320,180,false,false);
  drawingDoc.output={width:320,height:180,fit:"fit"};
  const makeStroke=(id,x,y,w,color)=>({id,x,y,w,h:8,points:[[0,0],[10000,0]],handles:{},stroke:color,border:12,cap:"round",dash:"solid"});
  const ink=M.normalizeLayer(StudioTools.refitDrawing(M.layer("drawing",{id:"main-ink",w:8,h:8}),[makeStroke("red",30,30,120,"#ff0000"),makeStroke("green",30,65,120,"#00ff00")]));
  const animation=M.normalizeLayer({...StudioTools.refitDrawing(M.layer("drawing",{id:"animated-ink",w:8,h:8}),[makeStroke("yellow",30,125,38,"#ffff00")]),motion:{frames:[{time:0,x:0,y:0,scale:100,angle:0,opacity:100},{time:1,x:100,y:0,scale:100,angle:0,opacity:100}]}});
  drawingDoc.layers=[ink,animation,M.layer("video",{x:230,y:95,w:70,h:70,source:smallVideo,imageFit:"fill"})];
  check(M.readVisual(exportVisualOverlay(drawingDoc)).layers[0].strokes.length===2,"Drawing compositor source round trip");
  const testStage=document.createElement("div");
  Object.assign(testStage.style,{position:"fixed",left:"0",top:"0",width:"320px",height:"180px",zIndex:2147483647,background:"#000",overflow:"hidden"});
  document.body.append(testStage);renderOverlayDocument(testStage,drawingDoc,true);
  const small=testStage.querySelector("video");if(small.readyState<2)await new Promise((resolve,reject)=>{small.onloadeddata=resolve;small.onerror=reject});
  await frame();
  // Exact local media identity: a normal redraw keeps decoded video, a
  // different document renders a fresh element even with identical layer IDs.
  small.pause();small.currentTime=.15;
  renderOverlayDocument(testStage,drawingDoc,true,new Map(),true);
  check(testStage.querySelector("video")===small&&Math.abs(small.currentTime-.15)<.05,"Editor projection reset video on an unrelated edit");
  small.play().catch(()=>{});await frame();
  return [files[0],files[2],exportVisualOverlay(sampleDoc),combined,mediaHtml,glowProof,fireProof,titleProof,clockProof,exportVisualOverlay(drawingDoc)];
 })()`);
 {
 // Sample identical artwork in the actual editor render, standalone
 // output, native still export, and motion encoder (if installed).
 let editorDrawing;
 const pixelAt=(bytes,x,y)=>[...bytes.subarray((y*320+x)*4,(y*320+x)*4+4)];
 const red=p=>p[2]>180&&p[1]<60&&p[0]<60,green=p=>p[1]>180&&p[2]<60&&p[0]<60,blue=p=>p[0]>180&&p[1]<60&&p[2]<60,yellow=p=>p[1]>180&&p[2]>180&&p[0]<60;
 const samples=[[50,30,red],[50,65,green],[45,125,yellow],[260,120,blue]];
 for(let i=0;i<20;i++){editorDrawing=(await wc.capturePage({x:0,y:0,width:320,height:180})).getBitmap();if(samples.every(([x,y,passes])=>passes(pixelAt(editorDrawing,x,y))))break;await new Promise(r=>setTimeout(r,25))}
 for(const [x,y,passes] of samples)assert(passes(pixelAt(editorDrawing,x,y)),"Editor draw/video composite color at "+x+","+y+": "+pixelAt(editorDrawing,x,y));
 const drawingPNG=require("electron").nativeImage.createFromBuffer(await renderRaster(drawingProof,{width:320,height:180},"png",{BrowserWindow,session})).getBitmap();
 for(const [x,y,passes] of samples)assert(passes(pixelAt(drawingPNG,x,y))&&pixelAt(drawingPNG,x,y)[3]>240,"Native PNG drawing/video color differs at "+x+","+y);
 assert(pixelAt(drawingPNG,10,10)[3]===0,"Drawing PNG transparent area became opaque");
 await loadArtwork(wc,drawingProof);
 const exported=await wc.executeJavaScript(`(async()=>{
  const stage=document.getElementById("suite-output"),video=stage.querySelector("video");
  if(video.readyState<2)await new Promise((resolve,reject)=>{video.onloadeddata=resolve;video.onerror=reject});
  document.getAnimations().forEach(a=>{a.pause();a.currentTime=0});
  const layer=stage.querySelector('[data-layer-id="main-ink"]');
  return layer.querySelectorAll("path[data-stroke-id]").length===2&&stage.querySelectorAll(".suite-layer").length===3&&!stage.querySelector("[data-editor-hit]")&&getComputedStyle(document.body).backgroundColor==="rgba(0, 0, 0, 0)";
 })()`);
 assert(exported,"Self-contained HTML lost composition/alpha or leaked editor geometry");
 await wc.executeJavaScript(`(async()=>{
  const stage=document.getElementById("suite-output"),d=JSON.parse(document.getElementById("twitch-overlay-project").textContent);
  const check=(ok,text)=>{if(!ok)throw Error(text)};
  const emit=(session,revision,design=d,stop=false)=>dispatchEvent(new CustomEvent("OverlayStudioLive",{detail:{target:d.sourceId,session,revision,design,stop}}));
  const wait=async test=>{for(let i=0;i<100;i++){if(test())return;await new Promise(r=>setTimeout(r,25))}throw Error("Video readiness timed out")};
  const saved=stage.querySelector("video");emit("media-a",1);const v=stage.querySelector("video");check(v!==saved,"New live session reused published media");
  await wait(()=>v.readyState>=2);v.pause();v.currentTime=.15;
  const edit=structuredClone(d);edit.layers[0].x+=15;emit("media-a",2,edit);
  check(stage.querySelector("video")===v&&Math.abs(v.currentTime-.15)<.05,"Live edit recreated or reset video");
  await v.play();await wait(()=>!v.paused);emit("media-a",3,edit);await wait(()=>!v.paused);
  check(stage.querySelector("video")===v,"Playing live video replaced by edit");
  emit("media-b",1,edit);const next=stage.querySelector("video");check(next!==v,"New rehearsal reused previous video's element");
  const changed=structuredClone(edit),layer=changed.layers.find(l=>l.type==="video");
  // Different bytes, same source layer ID. A zero-length EBML Void is valid.
  const bytes=Uint8Array.from(atob(layer.source.split(",")[1]),c=>c.charCodeAt(0)),padded=new Uint8Array(bytes.length+2);
  padded.set(bytes);padded.set([0xec,0x80],bytes.length);new DataView(padded.buffer).setUint32(44,padded.length-48);
  layer.source="data:video/webm;base64,"+btoa(String.fromCharCode(...padded));emit("media-b",2,changed);
  const replaced=stage.querySelector("video");check(replaced!==next&&replaced.getAttribute("src")===layer.source,"Changed video bytes reused stale decoded media");
  emit("media-b",2,changed,true);check(stage.querySelector("video")!==replaced&&stage.querySelector("video").getAttribute("src")===d.layers.find(l=>l.type==="video").source,"Stop failed to restore published video independently");
 })()`);
 console.log("Editor and self-contained OBS receiver retain video playback across same-session edits; replacement, new session and Stop reset independently");
 const cp=require("node:child_process"),encoder=cp.spawnSync("ffmpeg",["-hide_banner","-encoders"],{encoding:"utf8",windowsHide:true});
 if(encoder.status===0&&encoder.stdout.includes("libvpx-vp9")){
  const fs=require("node:fs/promises"),tmp=await fs.mkdtemp(path.join(require("node:os").tmpdir(),"studio-ink-clip-")),file=path.join(tmp,"drawing.webm");
  try{
   await renderRaster(drawingProof,{width:320,height:180,seconds:1,fps:15},"webm",{BrowserWindow,session},file);
   const decoded=cp.spawnSync("ffmpeg",["-v","error","-c:v","libvpx-vp9","-i",file,"-f","rawvideo","-pix_fmt","bgra","-"],{maxBuffer:10*1024*1024,windowsHide:true});
   assert.equal(decoded.status,0,String(decoded.stderr));
   const size=320*180*4,first=decoded.stdout.subarray(0,size),last=decoded.stdout.subarray(-size);
   assert.equal(decoded.stdout.length,15*size,"Clip frame count");
   assert(red(pixelAt(first,50,30))&&green(pixelAt(last,50,65))&&yellow(pixelAt(first,45,125))&&yellow(pixelAt(last,138,125))&&blue(pixelAt(last,260,120)),"Clip motion or drawing/video colors differ");
   assert(pixelAt(last,10,10)[3]<10&&pixelAt(last,138,125)[3]>220,"Clip alpha not preserved");
   console.log("Drawing WebM motion, video, independent strokes and alpha verified");
  }finally{await fs.rm(tmp,{recursive:true,force:true})}
 }else console.log("Drawing WebM encoder unavailable (manual clip gate remains)");
 console.log("Drawing editor/PNG color, video and transparent alpha plus standalone HTML verified");
 }
 for(const [source,kind] of [[glowProof,"glow"],[fireProof,"fire"]]){
  const pixels=require('electron').nativeImage.createFromBuffer(await renderRaster(source,{width:320,height:180},"png",{BrowserWindow,session})).getBitmap();
  let ink=0,stray=0;
  for(let j=0;j<pixels.length;j+=4){
   const x=j/4%320;
   if(pixels[j+3]>12&&(kind==="glow"?pixels[j+1]>pixels[j+2]+10:pixels[j+2]>pixels[j]+10))ink++;
   if(kind==="fire"&&(x<60||x>260)&&pixels[j+3]>12)stray++;
  }
  console.log("Editor geometry",kind,ink,stray);
  assert(ink>50&&!stray,kind+" silhouette rendering failed");
 }
 // Exercise the same self-contained renderer used by a browser source.
 await loadArtwork(wc,titleProof);
 await wc.executeJavaScript(`
  (()=>{
  document.body.style.background="#000";
  // A hidden Windows compositor can still be presenting the previous
  // frame after rAF. Mark each paint outside the measured artwork.
  const stamp=document.createElement("div");
  Object.assign(stamp.style,{position:"fixed",top:0,left:"48%",width:"4%",height:"2%",zIndex:"999"});
  document.body.append(stamp);
  const sheet=document.createElement("canvas");
  sheet.width=160;sheet.height=60;
  const painter=sheet.getContext("2d");
  painter.fillStyle="white";painter.fillRect(0,0,160,60);
  painter.clearRect(56,13,48,34);
  const alphaImage=sheet.toDataURL();
  window.proofFrame=async (red,shape,kind,area,seconds)=>{
   const model=createOverlayModel();
   const original=doc.layers[0];
   const layer=shape==="arc"?{...original,y:370}:shape==="straight"?
    {...original,y:400,arc:0,stretchX:260,rotation:-12}:
    shape==="mask"?model.layer("image",{x:160,y:240,w:1600,h:600,source:alphaImage,mask:"oval",imageFit:"fill"}):
    shape==="typePath"?model.layer("text",{x:160,y:360,w:1600,h:360,points:[[0,8000],[5000,2000],[10000,8000]],text:"OVERLAY STUDIO",size:170,fill:"#ffffff",weight:"900"}):
    shape==="path"?model.layer("path",{x:160,y:420,w:1600,h:240,points:[[0,5000],[2500,0],[7500,10000],[10000,5000]],stroke:"#ffffff",border:48}):
    shape==="drawing"?model.layer("drawing",{x:160,y:300,w:1600,h:480,inkBox:{x:0,y:0,w:1600,h:480},strokes:[
     {id:"a",x:24,y:50,w:1552,h:130,points:[[0,5000],[2500,0],[7500,10000],[10000,5000]],stroke:"#ffffff",border:48},
     {id:"b",x:24,y:275,w:1552,h:130,points:[[0,5000],[2500,10000],[7500,0],[10000,5000]],stroke:"#ffffff",border:48}
    ]}):
    shape==="ring"?model.layer("ring",{x:160,y:240,w:1600,h:600,stroke:"#ffffff",border:55}):
    model.layer("arrow",{x:160,y:240,w:1600,h:600,fill:"#ffffff"});
   layer.effects=kind?model.normalizeEffects([{kind,area,intensity:100,color:"#ff2030"}]):[];
   renderOverlayDocument(stage,{...doc,layers:[layer]});
   await document.fonts.ready;
   await Promise.all([...stage.querySelectorAll("img")].map(img=>img.decode()));
   for(const a of document.getAnimations()){a.pause();a.currentTime=0}
   for(const svg of stage.querySelectorAll("svg[data-suite-effect]")){
    if(!svg.seekEffectTime)throw Error("Missing deterministic effect seek");
    svg.seekEffectTime(seconds);
    if(kind==="shimmer"||kind==="wipe"){
     const band=svg.querySelector('feFlood[result="band"]');
     if(!band||band.querySelector('animate')||!Number.isFinite(Number(band.getAttribute("x"))))throw Error("Sweep did not resolve to a fixed frame");
    }
   }
   // Mark only after the artwork has had a rendering opportunity; do
   // not accept a freshly painted stamp above a stale SVG filter.
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   stamp.style.background="rgb("+red+",0,0)";
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  };
  })();
 `);
 let red=0;
 const captureEffect=async (...args)=>{
  red=red===220?80:220;
  await wc.executeJavaScript('proofFrame(...'+JSON.stringify([red,...args])+')');
  for(let attempt=0;attempt<20;attempt++){
   const pixels=(await wc.capturePage()).resize({width:640,height:360,quality:'best'}).getBitmap();
   const offset=(640*3+320)*4;
   if(Math.abs(pixels[offset+2]-red)<8&&pixels[offset+1]<8)return pixels;
   await new Promise(resolve=>setTimeout(resolve,25));
  }
  throw Error("Missing compositor frame "+args);
 };
 const failures=[];
 for(const shape of ["arc","straight","arrow","path","ring","mask","typePath","drawing"]){
  const plain=await captureEffect(shape,null,null,0);
  let left=640,right=0;
  for(let k=0;k<plain.length;k+=4)if(plain[k+1]>150){
   const x=k/4%640;left=Math.min(left,x);right=Math.max(right,x);
  }
  assert(right-left>350,"Missing test artwork "+shape);
  const kinds=require("../js/overlay-model.js").effectKinds;
  for(const kind of kinds)for(const area of ["auto","surface","outline","ambient"]){
   const changes=[0,0],lost=[0,0],total=[0,0];
   for(const t of ["shimmer","wipe"].includes(kind)?[.36,1.97]:[.84]){
    const actual=await captureEffect(shape,kind,area,t);
    for(let k=0;k<plain.length;k+=4){
     const x=k/4%640,y=Math.floor(k/2560),pos=(x-left)/(right-left);
     const side=pos<.25?0:pos>.75?1:-1;
     if(side<0)continue;
     if(plain[k+1]>150){
      total[side]++;
      if(Math.max(actual[k],actual[k+1],actual[k+2])<65)lost[side]++;
     }
     const diff=Math.abs(plain[k]-actual[k])+Math.abs(plain[k+1]-actual[k+1])+Math.abs(plain[k+2]-actual[k+2]);
     if(diff>24)changes[side]++;
     if((y<8||y>352)&&diff>30)throw Error("Stray effect "+[shape,kind,area,x,y]);
    }
   }
   if(!changes.every(v=>v>5)||!lost.every((v,j)=>v<=.01*total[j])){
    console.error("Effect mismatch",JSON.stringify({shape,kind,area,changes,lost,total}));
    failures.push([shape,kind,area]);
   }
  }
  console.log("Editor geometry verified",shape,kinds.length,"effects × 4 placements at both ends");
 }
 // A bright rectangle crossing the clear center would pass a simple
 // "both edges changed" comparison. Sample the hole at peak brightness.
 for(const shape of ["mask","ring"])for(const kind of ["wipe","shimmer"]){
  const pixels=await captureEffect(shape,kind,"auto",1.25);
  for(let y=150;y<210;y+=5)for(let x=305;x<335;x+=5){
   const i=(y*640+x)*4;
   assert(Math.max(pixels[i],pixels[i+1],pixels[i+2])<15,kind+" painted the transparent opening");
  }
 }
 await loadArtwork(wc,clockProof);
 assert(await wc.executeJavaScript(`(()=>{
  const first=stage.firstElementChild;
  stage.seekTimers(3);if(first.querySelector(".ticker").dataset.ink!=="00:02")return false;
  stage.seekTimers(5);
  return first===stage.firstElementChild&&first.querySelector(".ticker").dataset.ink==="Starting now"&&!!first.querySelector("filter");
 })()`));
 const timerPixels=require("electron").nativeImage.createFromBuffer(await renderRaster(clockProof,{width:640,height:360},"png",{BrowserWindow,session})).getBitmap();
 let opaque=0;
 for(let j=3;j<timerPixels.length;j+=4)if(timerPixels[j]>150)opaque++;
 assert(timerPixels[3]===0&&opaque>100&&opaque<640*360/2,"Standalone countdown transparency");
 console.log("Editor geometry verified countdown, undo, playback, effects and transparent export");
 assert.equal(failures.length,0,JSON.stringify(failures));
 await loadArtwork(wc,artwork);
 assert(await wc.executeJavaScript(`document.querySelector(".suitePathText")?.children.length===14&&document.querySelector("video")?.parentElement.style.clipPath.startsWith("path(")`));
 console.log("Editor geometry verified nested groups, animation tracks, editable curves, text on path and masked video playback");
 assert(html&&html.includes('function listenForAlert'));
 await wc.loadURL('data:text/html;base64,'+Buffer.from(html).toString('base64'));
 const count=await wc.executeJavaScript(`(async()=>{
  const design=JSON.parse(document.getElementById('twitch-overlay-project').textContent);
  const stage=document.getElementById('suite-output');
  if(stage.children.length)throw Error("Alert visible before trigger");
  if(design.variants.length!==1)throw Error("Missing second alert");
  const waitFor=async predicate=>{
   const until=Date.now()+5000;
   while(!predicate()){
    if(Date.now()>until)throw Error("Timed out waiting for alert playback");
    await new Promise(resolve=>setTimeout(resolve,25));
   }
  };
  dispatchEvent(new CustomEvent("OverlayStudioTrigger",{detail:{target:design.sourceId,type:"all"}}));
  const first=stage.firstElementChild;
  if(!first)throw Error("First alert missing");
  await waitFor(()=>stage.firstElementChild&&stage.firstElementChild!==first);
  await waitFor(()=>!stage.children.length);
  dispatchEvent(new CustomEvent("OverlayStudioPreview",{detail:{target:design.sourceId,design}}));
  return stage.children.length;
 })()`);
 assert.equal(count,4);
 const png=await renderRaster(html,{width:640,height:360},'png',{BrowserWindow,session});
 assert(png.length>1500);
 await wc.loadURL('data:text/html;base64,'+Buffer.from(thumbnail).toString('base64'));
 assert(await wc.executeJavaScript(`document.querySelector('.suiteArc')?.children.length===6&&document.querySelector('.suiteArc').style.scale==="1.5 1"`));
 await wc.loadURL('data:text/html;base64,'+Buffer.from(combined).toString('base64'));
 assert(await wc.executeJavaScript(`(()=>{
  const saved=JSON.parse(document.getElementById("twitch-overlay-project").textContent);
  dispatchEvent(new CustomEvent("OverlayStudioTrigger",{detail:{target:saved.sourceId,type:"ad"}}));
  return document.querySelector("#suite-output .studioTicker")?.dataset.ink.startsWith("Back in ");
 })()`),"Saved marquee playback failed");
 const still=await renderRaster(clip,{width:320,height:180},'png',{BrowserWindow,session});
 const pixel=require('electron').nativeImage.createFromBuffer(still).getBitmap();
 assert(pixel[0]>180&&pixel[2]<60,"Video first frame missing in PNG");
 const image=await renderRaster(thumbnail,{width:1280,height:720},'png',{BrowserWindow,session});
 assert.equal(image.readUInt32BE(16),1280);assert.equal(image.readUInt32BE(20),720);
 console.log("Curved thumbnail text, stretch, undo, HTML playback and 1280x720 PNG passed.");
 await wc.loadURL('about:blank');console.log('Workspace switching, chat, presets, removal, save-all, sequential local playback, test event, export and native PNG capture passed.');
 // Fresh profile reproduces the maintainer's reported save -> Endless ->
 // live sync -> position editor sequence, independently of earlier fixtures.
 await wc.loadFile(path.join(__dirname,'../Setup.html'));
 const proof=await wc.executeJavaScript(`(async()=>{
  const check=(ok,msg)=>{if(!ok)throw Error(msg)},packets=[],files=[];
  document.documentElement.classList.add("studio-desktop");StudioView.mount();
  window.confirm=()=>true;
  window.studioDesktop={exportOverlay:async(name,html)=>{files.push(html);return {name,kind:"html"}}};
  window.obsEmit=async(event,data,target)=>packets.push({event,data,target});
  const pick=(id,value)=>{el(id).value=value;el(id).dispatchEvent(new Event("change"))};
  const settle=()=>new Promise(r=>setTimeout(r,450));
  const available=()=>["designEndless","designSyncToggle"].every(id=>!el(id).hidden&&!el(id).disabled&&el(id).getClientRects().length&&!el(id).closest("[inert]"));
  const anchor=(key)=>document.querySelector('[data-suite-anchor="'+key+'"]');
  const field=key=>document.querySelector('[data-suite-prop="'+key+'"]');
  switchWorkspace("notifications");pick("alertType","cheer");
  // Use the same editor Save path as the existing save-all fixture.
  await window.overlaySuite.export();
  const saved=files.at(-1);check(saved&&OverlayModel.decode(saved).alert.type==="cheer","Alert save failed");
  check(available(),"Saved alert lost continuous test controls");
  localStorage.removeItem("studio.previewReceiver");
  localStorage.removeItem("studio.obs.target.alerts");
  el("designSettings").click();
  const receiverExport=window.studioDesktop.exportOverlay;
  window.studioDesktop.exportOverlay=async()=>null;
  await el("createReceiver").onclick();
  check(!localStorage.getItem("studio.previewReceiver")&&el("testReceiver").disabled,"Cancelled preview receiver creation leaves a phantom target");
  window.studioDesktop.exportOverlay=receiverExport;
  el("closeProjectTest").click();
  el("designEndless").click();
  check(el("projectTestDialog").open&&!el("obsDesignModes").hidden&&el("obsDesignMode").value==="hold","Endless target picker failed");
  el("testMatching").click();await settle();
  check(packets.at(-1).data.design.alert.type==="cheer"&&packets.at(-1).data.design.alert.client==="","Alert rehearsal missing or contains pairing data");
  const first=packets.at(-1),x=field("x"),start=Number(x.value);
  check(!x.disabled&&!anchor("right-bottom").disabled,"Playing alert locked position controls");
  x.value=String(start+35);x.dispatchEvent(new Event("change"));await settle();
  check(packets.at(-1)===first&&Number(x.value)===start+35,"Hold should freeze OBS, not editing");
  el("designSyncToggle").click();await settle();
  const moved=packets.at(-1);
  check(moved.data.design.layers.some(l=>l.x===start+35),"Live sync did not transmit alert movement");
  const exportFn=window.studioDesktop.exportOverlay;
  let release;
  window.studioDesktop.exportOverlay=(...args)=>new Promise(resolve=>{release=()=>resolve(exportFn(...args))});
  const saving=window.overlaySuite.export();
  check(field("x").disabled&&release,"Inspector editable while native save was in flight");
  release();await saving;window.studioDesktop.exportOverlay=exportFn;
  check(!field("x").disabled&&available(),"Save while live locked controls");
  anchor("right-bottom").click();await settle();
  check(packets.at(-1)!==moved,"Alert anchor movement not transmitted");
  const rehearsal=packets.at(-1);
  el("designSyncStop").click();await settle();
  check(packets.at(-1).data.stop===true&&available(),"Stop did not restore controls");
  pick("notificationEditor","ads");pick("adTemplate","static");
  check(available()&&el("suiteCanvas").querySelector(".studioTicker"),"Layered ad not editable");
  await window.overlaySuite.export();check(available(),"Saved ad lost continuous controls");
  el("designSyncToggle").click();await settle();
  const initial=packets.at(-1);
  check(initial.data.design.alert.type==="ad"&&!anchor("left-top").disabled,"Ad preview or position controls missing");
  anchor("left-top").click();await settle();
  const ticker=packets.at(-1).data.design.layers.find(l=>l.marquee);
  check(ticker.marquee.position==="top-left"&&anchor("left-top").getAttribute("aria-pressed")==="true","Ticker position did not change");
  const pad=el("suiteEdgePadding");pad.value="48";pad.dispatchEvent(new Event("change"));await settle();
  check(packets.at(-1).data.design.layers.find(l=>l.marquee).marquee.padding===48,"Ticker padding did not sync");
  await window.overlaySuite.export();check(available()&&!anchor("left-top").disabled,"Ad save disabled position");
  const adSaved=files.at(-1),adPacket=packets.at(-1);
  pick("notificationEditor","alerts");await settle();
  check(packets.at(-1).data.stop===true&&el("alertType").value==="cheer","Event switch did not stop ad rehearsal");
  await el("suiteFile").onchange({target:{files:[new File([adSaved],"ad.html",{type:"text/html"})]}});
  check(available()&&el("suiteCanvas").querySelector(".studioTicker")&&!anchor("left-top").disabled,"Reopened ad lost transport/movement");
  const before=el("suiteCanvas").querySelectorAll(".suite-layer").length;
  await el("suiteFile").onchange({target:{files:[new File(['<script type="application/json" id="twitch-overlay-project">{"version":9}</scr'+'ipt>'],"broken.html",{type:"text/html"})]}});
  check(el("suiteStatus").textContent.includes("Import failed")&&available()&&el("suiteCanvas").querySelectorAll(".suite-layer").length===before,"Corrupt visual HTML replaced editor");
  await el("suiteImageFile").onchange({target:{files:[new File(["GIF89a0000000"],"wrong.png",{type:"image/png"})]}});
  check(el("suiteStatus").textContent.includes("signature")&&el("suiteCanvas").querySelectorAll(".suite-layer").length===before,"Mismatched media altered project");
  console.log("Editor geometry verified corrupt source and mismatched media rejection without replacing current artwork");
  // Folder reopen must keep the exact saved-file identity through toolbar
  // Save and native-menu/close Save all, without converting those to Save As.
  switchWorkspace("overlays");
  const persisted=exportVisualOverlay(OverlayModel.create("brb"));
  window.studioDesktop.defaultFolder=async()=>({id:"folder"});
  window.studioDesktop.list=async()=>[{id:"listed",name:"Saved.html"}];
  window.studioDesktop.readDesign=async()=>({id:"saved-file",text:persisted});
  const saveIDs=[];
  window.studioDesktop.exportOverlay=async(name,html,format,output,folder,id)=>{
   saveIDs.push(id);return {id:"saved-revision-"+saveIDs.length,name,kind:"html"};
  };
  await el("folderOpen").onclick();
  await el("folderItems").firstElementChild.onclick();
  check(!el("projectFolderDialog").open&&el("suiteCanvas").querySelector(".suite-layer"),"Folder reopen failed");
  await el("suiteExport").onclick();
  check(saveIDs[0]==="saved-file","Folder reopen discarded native identity: "+saveIDs[0]);
  el("suiteLayers").querySelector(".suiteLayerName").click();
  const edit=field("x");check(edit&&!edit.disabled,"Folder reopen layer not editable");
  edit.value=String(Number(edit.value)+19);edit.dispatchEvent(new Event("change"));
  await window.overlaySuite.export();
  check(saveIDs.includes("saved-revision-1"),"Save all bypassed existing file identity");
  console.log("Editor geometry verified Project folder reopen and Save all preserve native source identity");
  return {saved,rehearsal,adSaved,adPacket};
 })()`);
 for(const [source,packet] of [[proof.saved,proof.rehearsal],[proof.adSaved,proof.adPacket]]){
  await wc.loadURL('data:text/html;base64,'+Buffer.from(source).toString('base64'));
  const shown=await wc.executeJavaScript(`(()=>{
   const p=${JSON.stringify(packet)},stage=document.getElementById("suite-output");
   if(stage.children.length)throw Error("Unexpected alert before rehearsal");
   dispatchEvent(new CustomEvent(p.event,{detail:{...p.data,target:p.target}}));
   const painted=stage.querySelectorAll(".suite-layer").length===p.data.design.layers.length;
   const ticker=p.data.design.layers.find(l=>l.marquee);
   if(ticker&&!stage.querySelector(".studioTicker"))throw Error("Ad ticker did not render");
   dispatchEvent(new CustomEvent("OverlayStudioLive",{detail:{target:p.target,session:p.data.session,stop:true}}));
   return painted&&!stage.children.length;
  })()`);
  assert(shown,"Published alert/ad rehearsal did not render and restore transparency");
 }
 console.log("Editor geometry verified saved/reopened Ads and Alerts Live sync, Endless, numeric movement, anchor, padding, event switching and published playback");
 // Load actual files in a new renderer without a Studio window or WebSocket.
 const fs=require("node:fs/promises"),{sizes,publish}=require("./obs-size.cjs");
 const dir=await fs.mkdtemp(path.join(require("node:os").tmpdir(),"cold-output-"));
 try{
  for(const size of sizes){
   const file=await publish(dir,size);
   const cold=new BrowserWindow({show:false,width:640,height:360,webPreferences:{sandbox:true,nodeIntegration:false,contextIsolation:true}});
   try{
    await cold.loadFile(file);
    const ok=await cold.webContents.executeJavaScript(`(async()=>{
     const images=[...document.querySelectorAll("#suite-output img")];
     await Promise.all(images.map(img=>img.decode()));
     const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
     ctx.drawImage(images.at(-1),0,0);
     return ctx.getImageData(0,0,1,1).data.join(",")==="255,0,0,255"&&
      getComputedStyle(document.body).backgroundColor==="rgba(0, 0, 0, 0)"&&
      images.every(img=>img.getBoundingClientRect().width>0);
    })()`);
    assert(ok,"Cold browser source failed at "+size);
    console.log("Cold file verified",size,"MiB");
   }finally{cold.destroy()}
  }
 }finally{await fs.rm(dir,{recursive:true,force:true})}
 // Native X / Alt+F4: actual preload channel and production close gate,
 // with a native import response and no write permission/real file writes.
 const nativeWindow=new BrowserWindow({show:false,width:1280,height:800,webPreferences:{partition:'studio-finish-native',preload:path.join(__dirname,'../desktop/preload.cjs'),sandbox:true,nodeIntegration:false,contextIsolation:true,backgroundThrottling:false}});
 const nativeWC=nativeWindow.webContents;
 nativeWC.session.webRequest.onBeforeRequest((d,cb)=>cb({cancel:/^https?:/.test(d.url)}));
 require('../desktop/close-gate.cjs').installCloseGate(nativeWindow,()=>false);
 let approvals=0,nativeWrites=0;
 const handlers={
  'version':()=> '1.3.0-nightly.82',
  'fullscreen':()=>false,
  'preferences-get':()=>({scale:1,rememberWindow:true,graphicsBackend:'auto',platform:process.platform}),
  'font-families':()=>[], 'graphics-info':()=>({}),
  'update-status':()=>({kind:'idle',channel:'nightly'}), 'update-check':()=>true,
  'suite-open':()=>({name:'Styled.psd',type:'image/vnd.adobe.photoshop',bytes:require('./psd-import.cjs').styledFixture()}),
  'suite-export':()=>{nativeWrites++;throw Error('Discard must not save')},
  'confirm-exit':()=>{approvals++;setImmediate(()=>{if(!nativeWindow.isDestroyed())nativeWindow.confirmStudioExit()});return true}
 };
 try{
  for(const [name,fn] of Object.entries(handlers))ipcMain.handle('studio:'+name,fn);
  await nativeWindow.loadFile(path.join(__dirname,'../Setup.html'));
  await nativeWC.executeJavaScript('window.confirm=()=>true;switchWorkspace("overlays");el("suiteOpen").click()');
  const waitNative=async expr=>{for(let i=0;i<200;i++){if(await nativeWC.executeJavaScript(expr))return;await new Promise(r=>setTimeout(r,20))}throw Error("Native exit workflow timed out")};
  await waitNative('el("psdImportDialog").open');
  await nativeWC.executeJavaScript('el("psdOpenLayers").click()');
  await waitNative('!overlaySuite.busy()&&overlaySuite.dirty()');
  nativeWindow.close();
  await waitNative('el("finishDialog").open&&!el("finishDiscard").disabled');
  await nativeWC.executeJavaScript('el("finishCancel").click()');
  assert(!nativeWindow.isDestroyed()&&await nativeWC.executeJavaScript('overlaySuite.dirty()'),"Native close cancellation lost PSD draft");
  nativeWindow.close();
  await waitNative('el("finishDialog").open');
  const closed=new Promise(resolve=>nativeWindow.once('closed',resolve));
  await nativeWC.executeJavaScript('el("finishDiscard").click()').catch(e=>{if(!nativeWindow.isDestroyed())throw e});
  await closed;
  assert.equal(approvals,1,"Native exit approval must occur exactly once");assert.equal(nativeWrites,0);
  console.log("Native close gate, real preload IPC, cancel and PSD Discard & exit verified");
 }finally{
  for(const name of Object.keys(handlers))ipcMain.removeHandler('studio:'+name);
  if(!nativeWindow.isDestroyed())nativeWindow.destroy();
 }
 win.destroy();clearTimeout(timer);app.exit(0);
}).catch(error=>{console.error(error);app.exit(1)});
