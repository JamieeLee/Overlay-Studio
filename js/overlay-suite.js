// Visual authoring workspace. Arbitrary imported HTML stays isolated in Custom HTML mode.
(()=>{
 // The legacy ad-editor VM regression harness has no real document root.
 if(!document.documentElement||!el("suiteCanvas"))return;
 const M=OverlayModel,field=el("suiteCode"),preview=el("suitePreview"),status=el("suiteStatus"),stage=el("suiteCanvas"),well=el("suiteCanvasWell"),space=el("suiteCanvasSpace"),limit=M.projectBytes,smallLimit=2*1024*1024;
 const toolState=StudioTools.create();
 const props=[...document.querySelectorAll("[data-suite-prop]")],alignButtons=[...document.querySelectorAll("[data-suite-align]")],addButtons=[...document.querySelectorAll("[data-suite-add]")];
 const policy='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data: blob:; font-src data:; media-src data:; form-action \'none\'; base-uri \'none\'; frame-src \'none\'; object-src \'none\'">';
 let alertTimer,testCanvas,cancelAlert,scrubbing=false;
 let doc=M.create(),mode="visual",selected=null,name="Overlay Studio.html",busy=false,newDraft=false,scale=1,drag=null,undo=[],redo=[],selectionBox=null;
 const documentSnapshot=(mode,doc,raw="")=>M.snapshot({mode,doc,raw:mode==="custom"?raw:""});
 const snap=()=>documentSnapshot(mode,doc,field.value);
 let baseline=snap(),savedFile=null,selectedPart="",inspectorTab="properties",motionPreview=[];
 const partNames={border:"Frame border",corners:"Corner accents",nameplate:"Nameplate",title:"Title text",panel:"Panel",subtitle:"Subtitle",leftScore:"Left score",rightScore:"Right score",rightTitle:"Right team",value:"Value",accent:"Accent",track:"Progress track",progress:"Progress fill"};
 const partTextKeys={title:"text",subtitle:"subtitle",leftScore:"value",rightScore:"rightValue",rightTitle:"right",value:"value"};
 const partProps=[...document.querySelectorAll("[data-suite-part-prop]")];
 const partsOf=l=>M.partMap[l?.type]||[];
 const partValue=l=>({...l,opacity:100,visible:true,...(selectedPart==="nameplate"?{border:1,radius:5}:selectedPart==="corners"?{border:6}:{}),...l?.parts?.[selectedPart]});
 function setPart(l,key,value){const p={...l.parts?.[selectedPart],[key]:value};l.parts=M.normalizeLayer({...l,parts:{...l.parts,[selectedPart]:p}}).parts}
 function setTab(tab){if(tab!=="properties"&&scrubbing)stopMotion();inspectorTab=tab;el("suitePropertiesPane").hidden=tab!=="properties";el("suiteMaterialsPane").hidden=tab!=="materials";el("suiteEffectsPane").hidden=tab!=="effects";el("suiteEffectsTab").setAttribute("aria-pressed",String(tab==="effects"));el("suitePropertiesTab").setAttribute("aria-pressed",String(tab==="properties"));el("suiteMaterialsTab").setAttribute("aria-pressed",String(tab==="materials"))}
 el("suitePropertiesTab").onclick=()=>setTab("properties");el("suiteMaterialsTab").onclick=()=>setTab("materials");el("suiteEffectsTab").onclick=()=>setTab("effects");
 const dirty=()=>newDraft||!M.sameSnapshot(snap(),baseline);
 const current=()=>doc.layers.find(l=>l.id===selected);
 const note=t=>{status.textContent=t};
 let inspectorBusy=false;
 function actions(){
  if(inspectorBusy!==busy){inspectorBusy=busy;if(mode==="visual"){paintLayers();paintInspector();paintTool()}}
  el("suiteProjectOBS").disabled=busy||onceInFlight||!previewAvailable();
  el("designSettings").disabled=!!liveDesign||busy||!previewAvailable();
  for(const id of ["designSyncToggle","designEndless"]){
   el(id).hidden=mode!=="visual";el(id).disabled=busy||!previewAvailable();
  }
  el("folderOpen").disabled=busy;
  el("suiteTestAll").hidden=!doc.variants.length;el("suiteTestAll").disabled=busy;
  eventControls();
  el("suiteMotionPreview").textContent=doc.alert?.type==="ad"?"Test ad":doc.alert?"Test alert":"Preview motion";
  const obsFile=!!savedFile&&savedFile.purpose==="stream";el("suiteDragQuick").hidden=!obsFile;el("suiteRevealQuick").hidden=!savedFile;el("suiteRevealQuick").disabled=busy||!savedFile;el("suiteDragQuick").disabled=!obsFile||busy;el("suiteDragSaved").disabled=!obsFile||busy;el("suiteRevealSaved").disabled=!obsFile||busy; el("suiteInstallNote").textContent=obsFile?(savedFile.name+" · "+(savedFile.kind==="html"?"Browser source":isClip(savedFile.kind)?"Media source":"Image source")+(savedFile.width?" · "+savedFile.width+" × "+savedFile.height:"")+(dirty()?" · Unsaved changes are not in this file.":"")+". Drag into the OBS Sources panel."):"Design and save an overlay first, then drag the saved file into OBS.";
  el("suiteExport").dataset.ready=String(dirty()&&!busy);el("suiteDiscard").disabled=!dirty()||busy;el("suiteExport").disabled=busy||(notifications&&!doc.alert&&!dirty())||(mode==="custom"&&!field.value.trim());
  el("suiteSaveAs").disabled=el("suiteExport").disabled;
  el("suiteMediaExport").disabled=mode!=="visual"||el("suiteExport").disabled;
  el("addTimer").disabled=busy||mode!=="visual"||doc.layers.length>=100||(notifications&&(!doc.alert||waitingForViewer));
  el("suiteImport").disabled=busy||mode!=="visual"||(notifications&&!doc.alert);
  for(const id of ["startThumbnail","suiteNew","suiteOpen","suiteMode","suiteTemplate","suiteAddImage"])el(id).disabled=busy;for(const card of el("suiteComponents").children)card.disabled=busy;
  field.readOnly=busy;paintHistory();if(el("finishDialog").open)paintFinishDialog();
 }
 function pushUndo(before){queueRecovery();undo.push(before);if(undo.length>25)undo.shift();redo=[]}
 const drafts=createStudioDrafts(M,()=>({doc,target:current(),part:selectedPart,history:undo,revision:undo.at(-1)}),
  pushUndo,previous=>{doc=previous;paint("Edit cancelled.")});
 function remember(){drafts.flush();pushUndo(M.snapshot(doc))}
 function liveField(input,write,message){
  input.oninput=()=>{
   if(busy||input.disabled||!current())return;
   drafts.begin(input);write();paintCanvas();actions();
  };
  input.onchange=()=>{if(drafts.finish(input))paint(message)};
  input.addEventListener("keydown",e=>{
   if(e.key==="Escape"&&!e.isComposing&&drafts.finish(input,true)){e.preventDefault();e.stopPropagation()}
  });
 }
 // The active layer drives the inspector. Additional IDs are view state, never output.
 let extras=new Set(),clipboard=[];
 function selection(){return doc.layers.filter(l=>l.id===selected||extras.has(l.id))}
 function chooseLayers(items,lead=items.at(-1)){
  extras=new Set(items.map(l=>l.id));extras.delete(lead?.id);
  select(lead?.id||null,"",true);
 }
 function pickLayer(l,event){
  const items=l.group&&!event.ctrlKey&&!event.metaKey?doc.layers.filter(t=>t.group===l.group):[l];
  if(!event.shiftKey){chooseLayers(items,l);return}
  const old=selection(),remove=old.includes(l);
  const next=old.filter(t=>!items.includes(t));
  if(remove)chooseLayers(next);else chooseLayers([...next,...items],l);
 }
 function select(id,part="",keep=false){if(toolState.drawing)cancelDrawing();drafts.flush();if(testCanvas)stopMotion();if(!keep)extras.clear();selected=id;selectedPart=partsOf(current()).includes(part)?part:"";paintSelection();paintLayers();paintInspector()}
 const gridToggle=el("suiteGrid"),gridStep=el("suiteGridStep"),snapToggle=el("suiteSnap"),alignToggle=el("suiteAlignGuides");
 const gridKey="studio.editor.grid.v1";
 try{
  const prefs=JSON.parse(localStorage.getItem(gridKey)||"{}");
  alignToggle.checked=prefs.align===true;gridToggle.checked=prefs.show===true;snapToggle.checked=prefs.snap!==false;
  if(Number(prefs.step)>=8&&Number(prefs.step)<=96)gridStep.value=prefs.step;
 }catch{}
 const guidePanel=el("suiteGuidePanel"),guideButton=el("suiteGuides");
 function positionGuides(){
  if(!guidePanel.matches(":popover-open"))return;
  const r=guideButton.getBoundingClientRect();
  guidePanel.style.left=Math.max(6,Math.min(innerWidth-guidePanel.offsetWidth-6,r.right-guidePanel.offsetWidth))+"px";
  guidePanel.style.top=Math.max(6,Math.min(innerHeight-guidePanel.offsetHeight-6,r.bottom+5))+"px";
 }
 guidePanel.addEventListener("toggle",positionGuides);
 window.addEventListener("resize",positionGuides);
 const isMessage=()=>activeWorkspace==="design"&&document.documentElement.dataset.editorChrome==="shared";
 const navigable=()=>isMessage()||(activeWorkspace==="overlays"&&mode==="visual"&&!el("suiteVisual").inert);
 const freshView=()=>({zoomChoice:0,exactFrame:false,viewX:0,viewY:0});
 let layerView=freshView(),adSize=M.output();
 const adView=freshView(),camera=()=>isMessage()?adView:layerView;
 try{adSize=M.output(JSON.parse(localStorage.getItem("studio.ad.previewSize")))}catch{}
 function canvasLabel(){
  const art=isMessage()?adSize:doc,o=art.output;
  el("suiteCanvasSize").textContent="Canvas "+art.width+" × "+art.height+
   (o&&(o.width!==art.width||o.height!==art.height)?" · Output "+o.width+" × "+o.height:"");
 }
 function paintGrid(){
  const surface=isMessage()?el("stage"):stage;
  const step=Number(gridStep.value)||16;
  // Retain the lattice and snap interval. Thin out minor lines at low magnification.
  let shown=step;
  while(shown*scale<8)shown*=2;
  el("suiteStepLabel").textContent=step+" px";
  gridStep.setAttribute("aria-valuetext",step+" pixels");
  const active=[gridToggle.checked&&"Grid",!isMessage()&&snapToggle.checked&&"Snap",!isMessage()&&alignToggle.checked&&"Align"].filter(Boolean);
  guideButton.title=active.length?active.join(" · ")+(shown>step&&gridToggle.checked?" · Showing every "+shown/step+" lines":""):"Guides";
  guideButton.dataset.active=String(active.length>0);
  surface.dataset.grid=String(gridToggle.checked);
  surface.style.setProperty("--grid-step",shown+"px");
  surface.style.setProperty("--grid-line",1/scale+"px");
  surface.style.setProperty("--grid-color",["daylight","forest","neutral","transparent"].includes(surface.dataset.backdrop)?"#10223b":"#bbe7ff");
 }
 gridStep.oninput=paintGrid;
 alignToggle.onchange=gridToggle.onchange=gridStep.onchange=snapToggle.onchange=()=>{
  paintGrid();
  try{localStorage.setItem(gridKey,JSON.stringify({align:alignToggle.checked,show:gridToggle.checked,snap:snapToggle.checked,step:gridStep.value}))}catch{}
 };
 // Only the view moves. Keep the center offset in document units, separate from undo and export.
 let frozen=false;
 let originX=0,originY=0,pan=null,hand=false,panTool=false;
 function resetView(exact=false){camera().exactFrame=exact;camera().zoomChoice=camera().viewX=camera().viewY=0}

 function fit(){
  if((!isMessage()&&mode!=="visual")||!well.clientWidth||!well.clientHeight)return;
  const ad=isMessage(),target=ad?el("stage"):stage,art=ad?adSize:doc;
  const view=camera();
  const g=StudioView.geometry(well.clientWidth,well.clientHeight,art.width,art.height,view.zoomChoice,false,view.exactFrame);
  // Re-evaluate manual views on dock changes, window resize and document restore.
  if(view.zoomChoice && view.zoomChoice<g.fit)resetView();
  if(view.zoomChoice>g.ceiling)view.zoomChoice=g.ceiling;
  const {zoomChoice,exactFrame,viewX,viewY}=view;
  well.dataset.fit=String(!zoomChoice);
  well.scrollLeft=well.scrollTop=0;
  originX=g.x+viewX;originY=g.y+viewY;
  space.style.setProperty("--origin-x",originX+"px");
  space.style.setProperty("--origin-y",originY+"px");
  el("suiteZoomOutput").setAttribute("aria-pressed",String(exactFrame));
  well.dataset.output=String(exactFrame);
  scale=g.scale;paintGrid();canvasLabel();if(!ad)sizePathHits();
  el("suiteZoomReadout").textContent=zoomChoice?"":exactFrame?"Output":"Fit";
  const percent=Math.max(1,Math.round(scale*100));
  for(const control of [el("sharedZoomSlider"),el("suiteZoomValue")]){
   control.min=String(Math.max(1,Math.round(g.fit*100)));
   control.max=String(g.ceiling*100);
   if(control.type==="range"||document.activeElement!==control)control.value=String(percent);
  }
  el("suiteZoomOut").disabled=frozen||scale<=g.fit;
  el("suiteZoomIn").disabled=frozen||scale>=g.ceiling;
  target.style.width=g.w/scale+"px";target.style.height=g.h/scale+"px";target.style.transform="scale("+scale+")";
  space.style.width=g.w+"px";space.style.height=g.h+"px";
  if(ad){
   target.dataset.artWidth=art.width;target.dataset.artHeight=art.height;
   target.dataset.extendX=String(Math.max(0,g.x));
   target.dataset.extendY=String(Math.max(0,g.y));
   target.dataset.originX=originX;target.dataset.originY=originY;
   fitInlineCanvas();
   return;
  }
  if(testCanvas){
   Object.assign(testCanvas.style,{width:stage.style.width,height:stage.style.height,transform:stage.style.transform});
   const view={width:doc.width,height:doc.height,extendX:Math.max(0,g.x),extendY:Math.max(0,g.y)};
   testCanvas.tickerBounds=(axis,l)=>StudioView.travelBounds(view,axis,l);
   testCanvas.reflowTickers?.();
  }
  if(selectionBox)selectionGeometry();
 }
 function selectionGeometry(){
  const l=extras.size?selectionBounds(selection()):pointLayer?curveFrame(current()):artwork(current());if(!l||!selectionBox)return;
  Object.assign(selectionBox.style,{left:l.x+"px",top:l.y+"px",width:l.w+"px",height:l.h+"px",transform:"rotate("+l.rotation+"deg)",borderWidth:(1.5/scale)+"px"});
  selectionBox.style.setProperty("--unit",1/scale+"px");
  const turn=selectionBox.querySelector('[data-side="rotate"]');
  if(turn){
   const v=well.getBoundingClientRect();
   if(!drag){
    turn.style.top="calc(-30 * var(--unit))";
    const b=turn.getBoundingClientRect();
    if(b.top<v.top||b.left<v.left||b.right>v.right||b.bottom>v.bottom)
     turn.style.top="calc(28 * var(--unit))";
   }
  }
  selectionBox.classList.toggle("compact",Math.min(l.w,l.h)*scale<24);
 }
 // Curve data belongs to each layer. A template path can be hidden or deleted after use.
 let pointLayer=null,pointIndex=0,pointDrag=null,inkSelection=null;
 const chosenStroke=l=>l?.type==="drawing"?(l.strokes.find(s=>inkSelection?.layer===l.id&&inkSelection.id===s.id)||l.strokes.at(-1)):null;
 const curveTarget=l=>l?.type==="drawing"?chosenStroke(l):l;
 const curveFrame=l=>l?.type==="drawing"&&chosenStroke(l)?StudioTools.strokeFrame(l,chosenStroke(l)):l;
 function paintDrawingInspector(l){
  const ink=l?.type==="drawing",stroke=chosenStroke(l),blocked=!ink||!stroke||l.locked||!l.visible||busy||extras.size>0;
  el("drawingProps").hidden=!ink;
  el("inkStroke").replaceChildren(...(ink?l.strokes.map((s,i)=>new Option("Stroke "+(i+1),s.id)):[]));
  el("inkStroke").value=stroke?.id||"";
  for(const id of ["inkStroke","inkColor","inkWidth","inkDash","eraseStroke"])el(id).disabled=!!blocked;
  if(stroke){el("inkColor").value=stroke.stroke;el("inkWidth").value=String(stroke.border);el("inkDash").value=stroke.dash}
 }
 function updateInk(mut,msg){
  const l=current(),stroke=chosenStroke(l);
  if(!stroke||l.locked||!l.visible||busy||drag||pointDrag||extras.size)return;
  try{
   const copies=structuredClone(l.strokes),i=copies.findIndex(s=>s.id===stroke.id);
   mut(copies,i);
   const next=M.normalizeLayer(StudioTools.refitDrawing(l,copies));
   change(()=>Object.assign(l,next),msg);
  }catch(e){note(e.message);paintDrawingInspector(l)}
 }
 el("inkStroke").onchange=e=>{
  const l=current();if(l?.type!=="drawing"||l.locked||busy)return;
  pointLayer=null;pointIndex=0;inkSelection={layer:l.id,id:e.target.value};paintSelection();paintInspector();
 };
 el("inkColor").onchange=e=>updateInk((strokes,i)=>strokes[i].stroke=e.target.value,"Stroke color updated.");
 el("inkWidth").onchange=e=>{if(e.target.reportValidity())updateInk((strokes,i)=>strokes[i].border=Number(e.target.value),"Stroke width updated.")};
 el("inkDash").onchange=e=>updateInk((strokes,i)=>strokes[i].dash=e.target.value,"Stroke style updated.");
 el("eraseStroke").onclick=()=>{pointLayer=null;updateInk((strokes,i)=>strokes.splice(i,1),"Stroke erased. Undo restores it.")};
 function curveCopy(l){
  return {points:structuredClone(l.points),handles:structuredClone(l.handles||{}),closed:l.closed};
 }
 function updateArtTools(l){
  const curve=curveTarget(l),hasPoints=curve?.points?.length>=2;
  const locked=!l||busy||l.locked||!l.visible||extras.size>0;
  if(!hasPoints||locked||pointLayer!==l.id)pointLayer=null;
  el("nodeTools").hidden=!hasPoints||!!l?.marquee;
  el("pointActions").hidden=!pointLayer;
  el("editNodes").setAttribute("aria-pressed",String(!!pointLayer));
  for(const b of el("nodeTools").querySelectorAll("button"))b.disabled=locked;
  el("closeCurve").hidden=!["text","drawing"].includes(l?.type);
  el("closeCurve").textContent=curve?.closed?"Open path":"Close path";
  el("closeCurve").disabled=locked||!hasPoints||curve.points.length<3;
  el("removeNode").disabled=locked||curve?.points?.length<=2;
  el("addNode").disabled=locked||curve?.points?.length>=4096;
  el("typeOnPath").disabled=locked||!hasPoints||doc.layers.length>=100;
  el("arcPanel").hidden=!!hasPoints;
  const media=["image","video"].includes(l?.type);
  if(!media&&l?.type!=="text")return;
  const menu=el(media?"mediaMask":"textPath");
  menu.disabled=locked;menu.replaceChildren();
  const option=(value,label)=>menu.append(new Option(label,value));
  if(media){
   const size=Math.max(0,l.source.length-l.source.indexOf(",")-1)*.75;
   el("mediaSize").textContent=(size/1048576).toFixed(2)+" MiB embedded"+(l.type==="video"?" · 16 MiB per clip":"");
   el("retouchImage").hidden=l.type!=="image";
   el("retouchImage").disabled=el("replaceMedia").disabled=locked;
   for(const [key,label] of [["none","None"],["oval","Oval"],["rounded","Rounded"],["diamond","Diamond"]])option(key,label);
   if(l.mask==="path")option("path","Custom mask");
   for(const [id,key] of [["flipX","mirrorX"],["flipY","mirrorY"]]){
    el(id).setAttribute("aria-pressed",String(!!l[key]));el(id).disabled=locked;
   }
   el("resetMedia").disabled=locked;
  }else{
   option("","Free text");if(hasPoints)option("path","Custom curve");
  }
  for(const [i,p] of doc.layers.entries())if(p.type==="path"&&p.points.length>=(media?3:2))option("layer"+i,"Use "+p.name+" · "+(i+1));
  menu.value=media?l.mask:hasPoints?"path":"";
 }
 function modifyArt(fn){
  const l=current();
  if(l&&!l.locked&&!busy&&!drag&&!pointDrag&&!extras.size)change(()=>fn(l));
 }
 el("typeOnPath").onclick=()=>{
  const l=current();if(!l||l.locked||!l.points?.length)return;
  add("text",{...curveCopy(l),name:"Path text",text:"Overlay Studio",x:l.x,y:l.y,w:l.w,h:l.h,rotation:l.rotation});
 };
 el("textPath").onchange=e=>modifyArt(l=>{
  const value=e.target.value;
  if(!value){delete l.points;delete l.handles;delete l.closed;return}
  const path=doc.layers[Number(value.slice(5))];
  if(path?.type==="path")Object.assign(l,curveCopy(path),{arc:0,stretchX:100,stretchY:100,x:path.x,y:path.y,w:path.w,h:path.h,rotation:path.rotation});
 });
 el("mediaMask").onchange=e=>modifyArt(l=>{
  const value=e.target.value;
  if(value==="path")return;
  delete l.maskPath;
  if(value.startsWith("layer")){
   l.mask="path";l.maskPath=curveCopy(doc.layers[Number(value.slice(5))]);l.maskPath.closed=true;
  }else l.mask=value;
 });
 el("flipX").onclick=()=>modifyArt(l=>l.mirrorX=!l.mirrorX);
 el("flipY").onclick=()=>modifyArt(l=>l.mirrorY=!l.mirrorY);
 el("resetMedia").onclick=()=>modifyArt(l=>{
  delete l.maskPath;
  Object.assign(l,{mask:"none",mirrorX:false,mirrorY:false,magnify:100,brightness:100,contrast:100,saturation:100,hue:0,soften:0,imageX:50,imageY:50,imageFit:"contain"});
 });
 function tangent(l,i){
  const pts=l.points,p=pts[i],n=pts.length;
  const prev=pts[i-1]||(l.closed?pts[n-1]:p),next=pts[i+1]||(l.closed?pts[0]:p);
  const dx=Math.round((next[0]-prev[0])/6),dy=Math.round((next[1]-prev[1])/6);
  return [p[0]-dx,p[1]-dy,p[0]+dx,p[1]+dy];
 }
 function modifyCurve(fn){
  if(current()?.type==="drawing")return updateInk((strokes,i)=>fn(strokes[i]),"Stroke geometry updated.");
  modifyArt(fn);
 }
 el("closeCurve").onclick=()=>modifyCurve(l=>{if(l.points.length>=3)l.closed=!l.closed});
 el("reverseCurve").onclick=()=>modifyCurve(l=>{
  const last=l.points.length-1,handles={};
  for(const [index,h] of Object.entries(l.handles||{}))handles[last-index]=[...h.slice(2),...h.slice(0,2)];
  l.points.reverse();l.handles=handles;
  pointIndex=last-pointIndex;
 });
 el("smoothNodes").onclick=()=>modifyCurve(l=>{l.points.forEach((_,i)=>l.handles[i]=tangent(l,i))});
 el("cornerNodes").onclick=()=>modifyCurve(l=>l.handles={});
 el("smoothNode").onclick=()=>modifyCurve(l=>l.handles[pointIndex]=tangent(l,pointIndex));
 el("cornerNode").onclick=()=>modifyCurve(l=>delete l.handles[pointIndex]);
 el("editNodes").onclick=()=>{
  cancelDrawing();
  pointLayer=pointLayer?null:selected;pointIndex=0;paintSelection();updateArtTools(current());
 };
 function splitSegment(l,i){
  const j=(i+1)%l.points.length,a=l.points[i],b=l.points[j];
  const mid=(p,q)=>[Math.round((p[0]+q[0])/2),Math.round((p[1]+q[1])/2)];
  if(!l.handles[i]&&!l.handles[j])return [mid(a,b),null];
  const start=l.handles[i]??[...a,...a],end=l.handles[j]??[...b,...b];
  const r=mid(a,start.slice(2)),s=mid(start.slice(2),end),t=mid(end,b),u=mid(r,s),v=mid(s,t);
  l.handles[i]=[...start.slice(0,2),...r];l.handles[j]=[...t,...end.slice(2)];
  return [mid(u,v),[...u,...v]];
 }
 function insertPoint(l,insert){
  let i=pointIndex;
  if(insert&&!l.closed&&i===l.points.length-1)i--;
  const [p,h]=insert?splitSegment(l,i):[];
  const handles=l.points.map((_,j)=>l.handles[j]);
  if(insert){i++;l.points.splice(i,0,p);handles.splice(i,0,h)}
  else{l.points.splice(i,1);handles.splice(i,1)}
  l.handles={};handles.forEach((item,j)=>{if(item)l.handles[j]=item});
  pointIndex=Math.min(i,l.points.length-1);
 }
 el("addNode").onclick=()=>modifyCurve(l=>insertPoint(l,true));
 el("removeNode").onclick=()=>modifyCurve(l=>insertPoint(l,false));
 function pointControls(l){
  const curve=curveTarget(l),frame=curveFrame(l),box=selectionBox;
  box.dataset.points="true";
  pointIndex=Math.min(pointIndex,curve.points.length-1);
  function grip(p,index,offset){
   const g=document.createElement("span");
   g.className="curveGrip";g.dataset.resize=l.id;g.dataset.active=String(index===pointIndex);
   g.style.left=p[0]/100+"%";g.style.top=p[1]/100+"%";
   g.title=offset==null?"Point "+(index+1):"Bézier control";
   if(offset!=null)g.dataset.handle=String(offset);
   box.append(g);
   g.onpointerdown=e=>{
    if(e.button!==0||pointDrag||pan||busy)return;
    e.preventDefault();e.stopPropagation();pointIndex=index;
    pointDrag={before:M.snapshot(doc),pointer:e.pointerId,layer:l,grip:g};
    g.setPointerCapture(e.pointerId);
    const a=frame.rotation*Math.PI/180,original=[...curve.points[index]],h=curve.handles[index]?.slice();
    const startX=e.clientX,startY=e.clientY;
    g.onpointermove=ev=>{
     if(pointDrag?.pointer!==ev.pointerId)return;
     const dx=(ev.clientX-startX)/scale,dy=(ev.clientY-startY)/scale;
     const delta=[Math.round((dx*Math.cos(a)+dy*Math.sin(a))*10000/frame.w),Math.round((-dx*Math.sin(a)+dy*Math.cos(a))*10000/frame.h)];
     if(offset==null){
      curve.points[index]=original.map((n,j)=>Math.min(10000,Math.max(0,n+delta[j])));
      if(h)curve.handles[index]=h.map((n,j)=>n+curve.points[index][j%2]-original[j%2]);
     }else{
      const out=h.slice();
      for(let j=0;j<2;j++){
       out[offset+j]=Math.max(-20000,Math.min(30000,h[offset+j]+delta[j]));
       if(!ev.altKey)out[2-offset+j]=2*original[j]-out[offset+j];
      }
      curve.handles[index]=out;
     }
     const pos=offset==null?curve.points[index]:curve.handles[index].slice(offset);
     g.style.left=pos[0]/100+"%";g.style.top=pos[1]/100+"%";
     const node=[...stage.querySelectorAll(".suite-layer")].find(n=>n.dataset.layerId===l.id);
     const next=renderOverlayLayer(eventDesign(doc,alertSample(doc.alert?.type)).layers[doc.layers.indexOf(l)],true);
     next.dataset.locked="false";node.replaceWith(next);
    };
    g.onpointerup=ev=>{if(ev.pointerId===pointDrag?.pointer)endPoint(false)};
    g.onpointercancel=g.onlostpointercapture=ev=>{if(ev.pointerId===pointDrag?.pointer)endPoint(true)};
   };
  }
  // Freehand strokes can contain thousands of samples. Show a navigable subset.
  const stride=Math.ceil(curve.points.length/256);
  curve.points.forEach((p,i)=>{if(i%stride===0||i===pointIndex||i===curve.points.length-1)grip(p,i)});
  const p=curve.points[pointIndex],handles=curve.handles[pointIndex];
  if(handles)for(const off of [0,2]){
   const q=handles.slice(off),dx=(q[0]-p[0])*frame.w/10000,dy=(q[1]-p[1])*frame.h/10000;
   const arm=document.createElement("span");arm.className="curveArm";
   Object.assign(arm.style,{left:p[0]/100+"%",top:p[1]/100+"%",width:Math.hypot(dx,dy)+"px",transform:"rotate("+Math.atan2(dy,dx)+"rad)"});
   box.prepend(arm);grip(q,pointIndex,off);
  }
 }
 function endPoint(cancel){
  const d=pointDrag;if(!d)return;
  pointDrag=null;
  if(cancel)doc=M.restore(d.before);
  else if(!M.sameSnapshot(d.before,M.snapshot(doc))){
   if(d.layer.type==="drawing"){try{Object.assign(d.layer,M.normalizeLayer(StudioTools.refitDrawing(d.layer,d.layer.strokes)))}catch(e){doc=M.restore(d.before);paint(e.message);return}}
   pushUndo(d.before);
  }
  paint();
 }
 function paintSelection(){
  for(const node of stage.querySelectorAll(".suite-layer")){
   if(!toolState.drawing&&extras.has(node.dataset.layerId))node.dataset.secondary="true";else delete node.dataset.secondary;
  }
  selectionBox?.remove();selectionBox=null;for(const n of stage.querySelectorAll("[data-part-selected]"))delete n.dataset.partSelected;const l=current();if(toolState.drawing||!l||!l.visible)return;
  if(selectedPart){const node=[...stage.querySelectorAll(".suite-layer")].find(n=>n.dataset.layerId===l.id);for(const n of node?.querySelectorAll("[data-suite-part]")||[])if(n.dataset.suitePart===selectedPart)n.dataset.partSelected="true";return}
  selectionBox=document.createElement("div");selectionBox.className="suiteSelection";
  if(!selection().some(t=>t.locked)&&!busy&&!stage.dataset.dragging){
   if(pointLayer===l.id&&!extras.size&&curveTarget(l)?.points?.length>=2){
    pointControls(l);stage.append(selectionBox);selectionGeometry();return;
   }
   const handles=extras.size?["se","sw","ne","nw","rotate"]:["se","sw","ne","nw","n","s","w","e","rotate"];
   for(const side of handles){
    const h=document.createElement("div"),turn=side==="rotate";
    if(turn){h.textContent="↻";h.setAttribute("aria-label","Rotate selection")}h.className="suiteResize";h.dataset.resize=l.id;h.dataset.side=side;
    h.style.left=turn?"50%":side.includes("w")?"0":side.includes("e")?"100%":"50%";
    h.style.top=turn?"calc(-26 * var(--unit))":side.includes("n")?"0":side.includes("s")?"100%":"50%";
    h.style.cursor=turn?"grab":side.length===1?("ns".includes(side)?"ns-resize":"ew-resize"):["se","nw"].includes(side)?"nwse-resize":"nesw-resize";
    h.title=turn?"Rotate · Shift snaps to 15°":extras.size?"Scale selection":l.type!=="text"?"Resize · Shift preserves proportions":side.length===1?"Stretch text":"Scale text · Shift stretches freely";
    selectionBox.append(h);
   }
  }
  stage.append(selectionBox);selectionGeometry();
 }
 const artFrames=new Map();
 // Use native SVG curve picking with a fixed 5-screen-pixel margin, like the
 // distinction between painted outline and pointer tolerance in mature editors.
 // Install only after the editor has rendered/measured the canonical artwork.
 // Transparent hit paths never enter model snapshots, previews or OBS exports.
 function sizePathHits(){
  for(const hit of stage.querySelectorAll("[data-editor-hit]")){
   const width=String(StudioTools.selectionStrokeWidth(+hit.dataset.stroke,scale*(+hit.dataset.drawingScale||1)));
   if(hit.getAttribute("stroke-width")!==width)hit.setAttribute("stroke-width",width);
  }
 }
 function installPathHit(node,l){
  // Group effect wrappers can make the layer box pointer-active. For paths,
  // keep picking on actual curve/fill geometry, not the transparent rectangle.
  node.style.pointerEvents="none";
  const path=node.querySelector("svg:not([data-suite-effect]) > path:not([data-editor-hit])");
  if(!path||!l.visible||!l.opacity||!(l.border||l.closed))return;
  let hit=path.parentElement.querySelector("[data-editor-hit]");
  if(!hit){
   hit=path.cloneNode(false);hit.dataset.editorHit="true";
   hit.setAttribute("aria-hidden","true");hit.setAttribute("fill","none");
   hit.setAttribute("stroke","transparent");hit.setAttribute("stroke-opacity","0");
   hit.style.pointerEvents="stroke";path.after(hit);
  }
  hit.dataset.stroke=String(l.border);
  hit.setAttribute("d",path.getAttribute("d")||"");
  hit.setAttribute("stroke-width",StudioTools.selectionStrokeWidth(l.border,scale));
 }
 function installDrawingHits(node,l){
  node.style.pointerEvents="none";
  if(!l.visible||!l.opacity)return;
  // A drawable can contain hundreds of strokes. Index once, not a linear
  // search for every visible/hit path on each paint.
  const strokes=new Map(l.strokes.map(s=>[s.id,s]));
  for(const path of node.querySelectorAll("path[data-stroke-id]:not([data-editor-hit])")){
   const stroke=strokes.get(path.dataset.strokeId);
   if(!stroke)continue;
   let hit=path.nextElementSibling;
   if(!hit?.dataset.drawingHit){hit=path.cloneNode(false);path.after(hit)}
   hit.dataset.editorHit="true";hit.dataset.drawingHit="true";
   // Keep the stroke's native local geometry (and dash gaps). Convert
   // picking tolerance to the intrinsic plane, not to the layer rectangle.
   hit.dataset.stroke=String(stroke.border);
   hit.dataset.drawingScale=String(Math.min(l.w/l.inkBox.w,l.h/l.inkBox.h));
   hit.setAttribute("aria-hidden","true");hit.setAttribute("fill","none");
   hit.setAttribute("stroke","transparent");hit.setAttribute("stroke-opacity","0");
   hit.style.pointerEvents="stroke";
  }
 }
 function collectBounds(){
  artFrames.clear();
  for(const node of stage.querySelectorAll(".suite-layer")){
   const l=doc.layers.find(a=>a.id===node.dataset.layerId);
   if(l){node.dataset.locked=String(l.locked);if(l.type==="path")installPathHit(node,l);else if(l.type==="drawing")installDrawingHits(node,l)}
   if(node.artBounds&&(l?.type==="text"||node.artBounds.x||node.artBounds.y||node.artBounds.w!==1||node.artBounds.h!==1))artFrames.set(node.dataset.layerId,node.artBounds);
  }
 }
 stage.onArtworkMeasured=()=>{
  if(drag||pointDrag||toolState.gesture||testCanvas||mode!=="visual"||isMessage())return;
  collectBounds();selectionGeometry();
 };
 function paintCanvas(){
  project.resolve(doc,documents());
  clearStroke();
  stopMotion();renderOverlayDocument(stage,eventDesign(doc,alertSample(doc.alert?.type)),true,new Map(),true);
  collectBounds();
  selectionBox=null;paintTool();paintSelection();fit();
 }
 function button(text,cls,handler,title){const b=document.createElement("button");b.type="button";b.className=cls;b.textContent=text;b.title=title||text;b.onclick=handler;return b}
 const layerList=el("suiteLayers");
 let sorting=null,marker=null;
 let scrollFrame=0;
 function stopLayerScroll(){
  cancelAnimationFrame(scrollFrame);scrollFrame=0;
 }
 function clearMarker(){
  if(marker)delete marker.dataset.insert;
  marker=null;
 }
 function endSort(){
  stopLayerScroll();clearMarker();
  if(sorting)delete sorting.row.dataset.sorting;
  sorting=null;
 }
 function layerSlot(y){
  // The list is front first, while the document paints back to front.
  // Only parents define insertion points. Expanded parts travel with their layer.
  const rows=[...layerList.querySelectorAll(".suiteLayerRow")];
  const next=rows.findIndex(row=>{
   const box=row.getBoundingClientRect();
   return y<box.top+box.height/2;
  });
  const slot=next<0?rows.length:next;
  const from=rows.indexOf(sorting.row);
  const to=slot>from?slot-1:slot;
  return {slot,delta:from-to,edge:rows[slot]||layerList.lastElementChild,side:next<0?"after":"before"};
 }
 function canSort(){
  return sorting&&!busy&&!drag&&mode==="visual"&&layerList.contains(sorting.row)&&
   doc.layers.includes(sorting.item)&&!sorting.items.some(l=>l.locked);
 }
 layerList.ondragover=e=>{
  if(!canSort())return;
  e.preventDefault();e.dataTransfer.dropEffect="move";
  sorting.y=e.clientY;
  markSlot();
  if(!scrollFrame)scrollFrame=requestAnimationFrame(scrollLayers);
 };
 function markSlot(){
  const {edge,side,delta}=layerSlot(sorting.y);
  clearMarker();
  if(delta){marker=edge;marker.dataset.insert=side}
 }
 function scrollLayers(){
  scrollFrame=0;
  if(!canSort())return;
  const r=layerList.getBoundingClientRect(),y=sorting.y;
  const band=Math.min(30,r.height/3);
  const offset=y<r.top+band?y-r.top-band:y>r.bottom-band?y-r.bottom+band:0;
  if(!offset)return;
  const before=layerList.scrollTop;
  layerList.scrollTop+=Math.sign(offset)*Math.min(12,Math.ceil(Math.abs(offset)/3));
  if(layerList.scrollTop===before)return;
  markSlot();
  scrollFrame=requestAnimationFrame(scrollLayers);
 }
 layerList.ondragleave=e=>{
  if(!layerList.contains(e.relatedTarget)){stopLayerScroll();clearMarker()}
 };
 layerList.ondrop=e=>{
  if(!canSort())return;
  e.preventDefault();
  const {item,items}=sorting,{delta,slot}=layerSlot(e.clientY);
  endSort();
  if(!delta)return;
  change(()=>{
   const edge=doc.layers.length-slot;
   const start=doc.layers.slice(0,edge).filter(l=>!items.includes(l));
   const end=doc.layers.slice(edge).filter(l=>!items.includes(l));
   doc.layers=[...start,...items,...end];
   selected=item.id;extras=new Set(items.filter(l=>l!==item).map(l=>l.id));selectedPart="";
  },"Layer order updated.");
  layerList.querySelector('.suiteLayerRow[data-selected="true"]')?.scrollIntoView({block:"nearest"});
 };
 let lastLabel=null;
 function labelClick(item,event){
  if(busy||drag)return;
  const now=performance.now();
  if(!event.detail||event.ctrlKey||event.metaKey||event.shiftKey||lastLabel?.item!==item||now-lastLabel.at>520){
   lastLabel=event.detail?{item,at:now}:null;
   pickLayer(item,event);return;
  }
  lastLabel=null;
  beginRename(item,event.currentTarget);
 }
 function beginRename(item,label){
  const input=document.createElement("input");
  input.type="text";input.maxLength=120;input.value=item.name;input.style.minWidth="0";
  input.setAttribute("aria-label","Rename layer");
  let done=false;
  function finish(cancel){
   if(done)return;
   done=true;
   const name=input.value.trim();
   if(!cancel&&name&&name!==item.name&&doc.layers.includes(item))change(()=>item.name=name,"Layer renamed.");
   else paintLayers();
  }
  input.onkeydown=e=>{
   e.stopPropagation();
   if(!e.isComposing&&["Enter","Escape"].includes(e.key)){e.preventDefault();finish(e.key==="Escape")}
  };
  input.onblur=()=>finish(false);
  label.replaceWith(input);input.focus();input.select();
 }
 function paintLayers(){
  endSort();
  for(const id of extras)if(!doc.layers.some(l=>l.id===id)||id===selected)extras.delete(id);
  if(!current())extras.clear();
  const count=selection().length;
  const l=current(),list=el("suiteLayers");list.replaceChildren();el("suiteLayerCount").textContent=count>1?count+"/"+doc.layers.length:doc.layers.length;
  for(const item of [...doc.layers].reverse()){
   const row=document.createElement("div");row.className="suiteLayerRow";row.dataset.selected=String(item.id===selected||extras.has(item.id));row.dataset.visible=String(item.visible);row.setAttribute("role","listitem");
   const names={text:"T",rectangle:"▭",ellipse:"○",line:"―",triangle:"△",diamond:"◇",hexagon:"⬡",arrow:"➜",ring:"◉",camera:"▣",image:"▧",video:"▶",path:"◇",drawing:"✎",lowerthird:"▰",social:"@",scoreboard:"▥",goal:"▤",banner:"▱",chatframe:"▯",screen:"▣"};
   const nameButton=button((item.group?"⛓ ":"")+names[item.type]+"  "+item.name,"suiteLayerName",e=>labelClick(item,e),item.name);
   if(item.parents?.length){
    nameButton.style.paddingInlineStart=Math.min(36,10+item.parents.length*7)+"px";
    nameButton.textContent="↳ "+nameButton.textContent;
   }
   nameButton.dataset.layerKey=item.id;
   nameButton.draggable=!busy&&!item.locked;
   nameButton.title=item.name+(item.locked?" · Position locked · Double-click to rename":" · Drag to reorder · Double-click to rename");
   nameButton.ondragstart=e=>{
    if(busy||drag||item.locked||!e.dataTransfer){e.preventDefault();return}
    const items=selection().includes(item)?selection():item.group&&!e.ctrlKey?doc.layers.filter(t=>t.group===item.group):[item];
    if(items.some(l=>l.locked)){e.preventDefault();return}
    endSort();sorting={item,row,items};
    e.dataTransfer.effectAllowed="move";
    e.dataTransfer.setData("application/x-overlay-studio-layer",item.id);
    row.dataset.sorting="true";
   };
   nameButton.ondragend=endSort;
   const eye=button(item.visible?"◉":"○","suiteLayerToggle",()=>{if(busy)return;remember();item.visible=!item.visible;paint("Layer visibility changed.")},item.visible?"Hide layer":"Show layer");
   const lock=button(item.locked?"🔒":"◇","suiteLayerToggle",()=>{if(busy)return;remember();item.locked=!item.locked;paint("Layer lock changed.")},item.locked?"Unlock position":"Lock position");
   eye.disabled=lock.disabled=busy;nameButton.setAttribute("aria-pressed",row.dataset.selected);row.append(nameButton,eye,lock);list.append(row);
   if(item.id===selected&&!extras.size)for(const part of partsOf(item)){const child=document.createElement("div");child.className="suitePartRow";child.dataset.selected=String(part===selectedPart);child.append(button("↳ "+partNames[part],"alt",()=>select(item.id,part),partNames[part]));list.append(child)}
  }
  el("suiteDelete").disabled=busy||!l||l.locked;el("suiteDelete").textContent=selectedPart?"Hide part":"Delete";el("suiteDuplicate").disabled=busy||!l||doc.layers.length+count>100;
  const locked=selection().some(a=>a.locked);
  el("suiteDelete").disabled||=locked;
  const chosen=new Set(selection());
  const canShift=dir=>doc.layers.some((item,i)=>chosen.has(item)&&doc.layers[i+dir]&&!chosen.has(doc.layers[i+dir]));
  el("suiteUp").disabled=busy||locked||!canShift(1);
  el("suiteDown").disabled=busy||locked||!canShift(-1);
  el("showGroupTree").disabled=busy||!doc.layers.length;
  el("layersFront").disabled=busy||locked||!l;
  el("layersBack").disabled=busy||locked||!l;
  el("layersCut").disabled=busy||locked||!l||!!selectedPart;
  const ids=new Set(selection().map(t=>t.group||t.id));
  const incomplete=doc.layers.some(t=>t.group&&ids.has(t.group)&&!selection().includes(t));
  el("layersGroup").disabled=busy||count<2||locked||incomplete||ids.size<2||selection().some(t=>t.parents?.length>=15);
  el("innerGroup").disabled=busy||!l?.parents?.length;
  el("outerGroup").disabled=busy||!l?.group;
  el("layersUngroup").disabled=busy||locked||!selection().some(t=>t.group)||doc.layers.some(t=>t.group&&ids.has(t.group)&&t.locked);
  el("layersCopy").disabled=busy||!count;
  el("layersPaste").disabled=busy||!clipboard.length;
  for(const b of document.querySelectorAll("[data-arrange]"))b.disabled=busy||locked||count<(Number(b.dataset.arrange[1])>=3?3:2);
 }
 function paintInspector(){
  const l=current();if(!partsOf(l).includes(selectedPart))selectedPart="";el("suiteProperties").hidden=!l;el("suiteNoSelection").hidden=!!l;
  el("suiteOutputSettings").disabled=busy;
  el("paintOptions").hidden=!l||!!l.marquee||!(l.type==="text"||M.shapes.includes(l.type)&&l.type!=="ring");
  paintTimer(l);
  el("textEdge").hidden=l?.type!=="text";
  el("tickerProps").hidden=!l?.marquee;
  if(notifications&&doc.alert?.type==="ad"&&!waitingForViewer&&activeWorkspace==="overlays")template.value=l?.marquee?.motion||"ad";
  for(const b of document.querySelectorAll("[data-mirror]")){
   b.disabled=busy||!l?.marquee;
   b.setAttribute("aria-pressed",String(!!l?.marquee?.[b.dataset.mirror]));
  }
  for(const b of el("eventFields").querySelectorAll("[data-countdown]"))b.hidden=!l?.marquee;
  for(const input of document.querySelectorAll("[data-ticker]")){
   input.disabled=busy||!l?.marquee;
   if(l?.marquee)input.value=l.marquee[input.dataset.ticker];
  }
  updateArtTools(l);paintDrawingInspector(l);
  el("pathProps").hidden=l?.type!=="path";
  el("closePath").checked=!!l?.closed;el("closePath").disabled=busy||!l||l.locked;
  canvasLabel();el("suiteDocumentName").textContent=doc.name;
  const component=!!l&&M.components.includes(l.type);
  el("suitePartPicker").hidden=!component;el("suiteMaterialTarget").hidden=!component;el("suiteWholeProps").hidden=!!selectedPart;el("suitePartProps").hidden=!selectedPart;el("suiteImageProps").hidden=!["image","video"].includes(l?.type);
  for(const picker of [el("suitePart"),el("suiteMaterialPart")]){picker.replaceChildren(...["",...partsOf(l)].map(k=>{const o=document.createElement("option");o.value=k;o.textContent=k?partNames[k]:"Entire component";return o}));picker.value=selectedPart;picker.disabled=busy||!l}
  el("suiteResetPart").disabled=busy||!l||!selectedPart||!l.parts?.[selectedPart];
  const pv=partValue(l),isText=M.textParts.includes(selectedPart);el("suitePartTextControls").hidden=!isText;el("suitePartSurfaceControls").hidden=isText;el("suitePartTextRow").hidden=!isText;el("suitePartText").disabled=busy||!l;el("suitePartText").value=l?.[partTextKeys[selectedPart]]||"";
  for(const p of partProps){p.disabled=busy||!l||!selectedPart;const key=p.dataset.suitePartProp;if(["fill","accent","border","radius"].includes(key)){const show=selectedPart==="corners"?["accent","border"].includes(key):["track","progress"].includes(selectedPart)?["fill","accent","radius"].includes(key):selectedPart==="accent"?["accent","border","radius"].includes(key):true;p.closest("label").hidden=!show}if(p.type==="checkbox")p.checked=pv.visible!==false;else p.value=String(pv[p.dataset.suitePartProp]??"")}
  for(const o of document.querySelectorAll("[data-suite-part-value]"))o.textContent=String(pv[o.dataset.suitePartValue]??"");
  el("suiteComponentProps").hidden=!component;el("suiteTextProps").hidden=l?.type!=="text"||!!l?.marquee;el("suiteShapeProps").hidden=!l||!M.shapes.includes(l.type);
  el("suiteScoreFields").hidden=l?.type!=="scoreboard";el("suiteGoalFields").hidden=l?.type!=="goal";el("suiteSubLabel").hidden=!!l&&["camera","chatframe","goal"].includes(l.type);el("suitePrimaryLabel").textContent=l?.type==="scoreboard"?"Left team":l?.type==="camera"?"Nameplate":"Title";
  for(const b of document.querySelectorAll("[data-arc]")){b.disabled=busy||!l;b.setAttribute("aria-pressed",String(l?.warp==="none"&&l?.arc===Number(b.dataset.arc)))}
  const warped=l?.warp&&l.warp!=="none";
  el("artStrength").hidden=!warped;
  el("arcPanel").querySelector("[data-suite-prop=arc]").closest("label").hidden=!!warped;
  for(const p of props){p.disabled=busy||!l||!!(l.locked&&["x","y","w","h","rotation","stretchX","stretchY"].includes(p.dataset.suiteProp));if(l){const k=p.dataset.suiteProp;if(p.type==="range"&&["w","h"].includes(k))p.max=Math.max(k==="w"?doc.width:doc.height,l[k]);p.value=String(l[k]??"")}}
  for(const o of document.querySelectorAll("[data-suite-value]"))o.textContent=l?String(l[o.dataset.suiteValue]??""):"";
  for(const b of alignButtons)b.disabled=busy||!l||l.locked;for(const b of document.querySelectorAll("#generalOverlayPanel .suiteFontBrowse"))b.disabled=busy||!l;
  const textTarget=!!l&&(l.type==="text"||component&&(!selectedPart||isText)),surfaceTarget=!!l&&(M.shapes.includes(l.type)||component&&(!selectedPart||!isText));
  const use=textTarget&&!busy, surfaceUse=surfaceTarget&&!busy;
  el("suiteMaterials").hidden=!textTarget;el("suiteComponentMaterials").hidden=!surfaceTarget;
  el("suiteMaterialHint").textContent=!l?"Select an object to view available materials.":selectedPart?"Apply to "+partNames[selectedPart]+".":component?"Apply a finish to the component or text art to its lettering.":l.type==="image"?"Images use crop and fit controls in Properties.":"Choose a material for the selected layer.";
  const chosenStyle=selectedPart?pv.style:partsOf(l).some(k=>!M.textParts.includes(k)&&l.parts?.[k]?.style&&l.parts[k].style!==l.style)?"":l?.style,chosenText=selectedPart?pv.material:partsOf(l).some(k=>M.textParts.includes(k)&&l.parts?.[k]?.material&&l.parts[k].material!==l.material)?"":l?.material;
  for(const b of el("suiteComponentMaterials").children){b.disabled=!surfaceUse;b.dataset.selected=String(surfaceUse&&chosenStyle===b.dataset.style)}
  for(const b of el("suiteMaterials").children){b.disabled=!use;b.dataset.selected=String(use&&chosenText===b.dataset.material)}
  paintFinish(l);paintEffects();paintContext();paintPropertyGroup();paintQuickMaterials();
 }
 function paint(msg){
  if(doc.alert?.type!=="ad")waitingForViewer=false;
  if(liveDesign&&!previewScope(liveDesign))stopDesign();
  if(notifications&&doc.alert&&doc.layers.length&&selected&&!current())focusEvent();
  setTab(inspectorTab);
  el("suiteTypeToolbar").hidden=mode!=="visual";el("suiteVisual").hidden=mode!=="visual";el("suiteCustom").hidden=mode!=="custom";el("suiteMode").textContent=mode==="visual"?"Custom HTML":"Visual editor";
  if(mode==="visual"){paintCanvas();paintLayers();paintInspector()}
  else preview.srcdoc="<!doctype html>"+policy+field.value;
  actions();if(msg)note(msg);
  if(mode==="visual")fit();
 }
 function change(mut,msg){if(busy||mode!=="visual")return;remember();mut();paint(msg||"Unsaved changes.")}
 function replaceAllowed(){return !busy&&(!dirty()||confirm("Replace the current unsaved overlay?"))}
 let picking=false;
 async function chooseArtwork(media=false,replace=null){
  if(busy||picking)return;
  if(!window.studioDesktop?.openArtwork){
   replacement=replace;el("suiteImageFile").multiple=media&&!replace;el(media?"suiteImageFile":"suiteFile").click();return;
  }
  const original=doc,workspace=activeWorkspace;
  picking=true;
  try{
   const item=await window.studioDesktop.openArtwork(media,projectFolder?.id,media&&!replace);
   if(!item)return;
   if(original!==doc||workspace!==activeWorkspace)return note("Workspace changed while opening a file. Open it again in the intended editor.");
   const files=[item].flat().map(a=>new File([a.bytes],a.name,{type:a.type}));
   if(media)await importMedia(files,null,replace);
   else await importFile(files[0],item.id);
  }catch(error){note("Could not open file. "+error.message)}
  finally{picking=false;if(el("finishDialog").open)paintFinishDialog()}
 }
 function open(){return chooseArtwork()}
 function fileCommand(cmd){
  if(busy||picking||drag||pan||document.querySelector("dialog[open]"))return;
  if(cmd==="import")return open();
  const button=el({media:"suiteImport","save-as":"suiteSaveAs",export:"suiteMediaExport"}[cmd]);
  if(isMessage()){
   if(projectBusy())return;
   if(!confirm("Copy this message into the ad collection to continue? The linked file, Twitch pairing and custom CSS stay with the original. You can undo the copy."))return;
   el("messageToLayers").click();
   if(isMessage()||!notifications||!current()?.marquee)return;
  }
  if(button.disabled||waitingForViewer){
   note(mode==="custom"?"Return to Visual editor for media tools.":"Choose an event first.");
   return;
  }
  return button.click();
 }
 function restoreSnapshot(s){cancelDrawing();const v=M.restore(s);mode=v.mode;doc=v.doc;field.value=v.raw||"";extras.clear();pointLayer=null;selected=null;selectedPart="";undo=[];redo=[];if(notifications&&doc.alert)focusEvent()}
 function discard(){if(busy)return;restoreSnapshot(baseline);newDraft=false;paint("Edits discarded. Original files were not modified.")}
 function newOverlay(kind=el("suiteTemplate").value){
  if(typeof kind!=="string")kind=el("suiteTemplate").value;if(!replaceAllowed())return;cancelDrawing();el("keyframeEditor").open=false;
  savedFile=null;extras.clear();pointLayer=null;selectedPart="";layerView=freshView();mode="visual";doc=M.create(kind);el("suiteTemplate").value=kind;selected=[...doc.layers].reverse().find(l=>!l.locked)?.id||null;undo=[];redo=[];name=(doc.name==="Untitled overlay"?"Overlay Studio":doc.name)+".html";baseline=snap();newDraft=true;paint("New design · Save when ready.");
 }
 function add(type,extra={},ink=false){
  if(busy||(notifications&&!doc.alert)||doc.layers.length>=100)return;
  if(!ink)cancelDrawing();
  change(()=>{const l=M.layer(type,{x:Math.round(doc.width*.16),y:Math.round(doc.height*.16),...extra});if(type==="text")l.fill="#ffffff";else if(["arrow","line","triangle","diamond","hexagon","rectangle","ellipse"].includes(type))l.fill="#a3b8f5";doc.layers.push(l);extras.clear();selected=l.id;selectedPart=""},"Layer added.");
 }
 async function openPSD(file){
  const dialog=el("psdImportDialog"),summary=el("psdImportSummary"),warnings=el("psdImportWarnings"),error=el("psdImportError"),
   layers=el("psdOpenLayers"),merged=el("psdOpenMerged"),cancel=el("psdCancel");
  let info=null;
  summary.textContent="Reading Photoshop document…";warnings.replaceChildren();error.textContent="";
  layers.disabled=merged.disabled=true;cancel.textContent="Cancel";
  try{info=await StudioPSD.inspect(file)}
  catch(e){summary.textContent="The Photoshop document could not be opened.";error.textContent=e.message;cancel.textContent="Close"}
  if(info){
   summary.textContent=info.width+" × "+info.height+" · "+info.layers.length+" separated pixel layers";
   for(const message of [...info.blockers,...info.warnings]){
    const item=document.createElement("li");item.textContent=message;warnings.append(item);
   }
  }
  layers.hidden=!info;merged.hidden=!info;
  layers.disabled=!info||!!info.blockers.length;merged.disabled=!info;
  return new Promise(resolve=>{
   let result=null,closed=false,converting=false;
   const choose=async mode=>{
    if(closed||converting||!info)return;
    converting=true;layers.disabled=merged.disabled=true;error.textContent="Converting…";
    try{
     const converted=await StudioPSD.convert(file,M,info,mode);
     if(new Blob([exportVisualOverlay(converted.doc)]).size>limit)throw Error("Imported layers exceed the visual HTML budget.");
     if(!closed){result=converted;dialog.close()}
    }catch(e){if(!closed)error.textContent=e.message}
    finally{converting=false;if(!closed){layers.disabled=!!info.blockers.length;merged.disabled=false}}
   };
   layers.onclick=()=>void choose("layers");merged.onclick=()=>void choose("merged");cancel.onclick=()=>dialog.close();
   dialog.addEventListener("close",()=>{closed=true;layers.onclick=merged.onclick=cancel.onclick=null;resolve(result)},{once:true});
   dialog.showModal();
  });
 }
 async function importFile(file,openedId=null){
  if(!file||busy||drag||pan)return;
  if(/\.(svg|ora|psd)$/i.test(file.name)){
   const ora=/\.ora$/i.test(file.name),psd=/\.psd$/i.test(file.name);
   if(!ora&&!psd&&file.size>smallLimit)return note("Editable SVG is limited to 2 MiB. Use Import media for a flattened still.");
   busy=true;actions();
   try{
    const imported=ora?await StudioORA.read(file,M):psd?await openPSD(file):readStudioSVG(await file.text(),file.name,M);
    if(!imported){note("Open cancelled. Current design unchanged.");return}
    const {doc:art,warnings}=imported;
    if(new Blob([exportVisualOverlay(art)]).size>limit)throw Error("Imported layers exceed the visual HTML budget.");
    if(!psd&&warnings.length&&!confirm(warnings.join("\n")+"\nOpen this editable conversion?"))return;
    if((notifications?other?.dirty:dirty())&&!confirm("Replace the unsaved design with these layers?"))return;
    busy=false;switchWorkspace("overlays");loadState(stateFor(art));
    note("Opened "+art.layers.length+(ora?" OpenRaster":psd?" PSD":" SVG")+" layers. Save as editable HTML to keep changes.");
   }catch(error){note(error.message)}finally{busy=false;actions()}
   return;
  }
  if(!/\.html?$/i.test(file.name)||file.size>limit){note("Choose a visual project up to 128 MiB.");return}
  busy=true;actions();note("Reading HTML…");
  try{
   const html=await file.text();if(!html.trim())throw Error("File is empty.");
   if(/^const ticket=/m.test(html)&&/^const CONFIG=/m.test(html))throw Error("Open linked marquees from Ads to preserve pairing.");
   const project=html.includes("<!-- twitch-overlay-custom -->")?null:M.readVisual(html);
   if(!project&&file.size>smallLimit)throw Error("Custom HTML is limited to 2 MiB.");
   const target=!!(project?.alert||project?.collection);
   if((target===notifications?dirty():other?.dirty)&&!confirm("Replace the unsaved "+(target?"alert collection":"design")+"?"))return;
   stopDesign();cancelDrawing();busy=false;switchWorkspace(target?"notifications":"overlays");busy=true;stage.mediaScope=null;
   layerView=freshView();extras.clear();selectedPart="";pointLayer=null;el("keyframeEditor").open=false;
   if(project){waitingForViewer=false;mode="visual";doc=project;field.value="";selected=null;if(target)focusEvent();note("Visual overlay opened. All editable layers restored.")}
   else{mode="custom";doc=M.create();field.value=html;selected=null;note("Custom HTML opened. Export a new copy to preserve the original.")}
   savedFile=project&&openedId?{id:openedId,name:file.name,kind:"html",purpose:doc.purpose}:null;baseline=snap();newDraft=false;undo=[];redo=[];name=project?file.name:file.name.replace(/\.html?$/i,"-edited.html");
  }catch(e){note("Import failed: "+e.message)}
  finally{busy=false;paint()}
 }
 function source(){return mode==="visual"?exportVisualOverlay(doc):field.value}
 async function exportHTML(format="html",update=false){
  if(busy||drag||pan||pointDrag||toolState.gesture)return false;
  drafts.flush();
  let html;try{html=source()}catch(e){note("Export failed: "+e.message);return false}
  if(!html.trim()||new Blob([html]).size>(mode==="visual"?limit:smallLimit)){
   note(mode==="visual"?"This project exceeds 128 MiB. Remove media or choose a smaller clip.":"Choose nonempty custom HTML up to 2 MiB.");return false
  }
  busy=true;paint("Exporting…");
  try{
   if(window.studioDesktop?.exportOverlay){const saved=await window.studioDesktop.exportOverlay(name,html,format,mode==="visual"?{...doc.output,seconds:Number(el("clipSeconds").value),fps:Number(el("clipRate").value)}:null,projectFolder?.id,update&&mode==="visual"&&savedFile?.kind==="html"?savedFile.id:null);if(!saved){note("Save cancelled.");return false}
    if(format==="html"){savedFile={...saved,purpose:doc.purpose};baseline=snap();newDraft=false;name=mode==="visual"?saved.name:saved.name.replace(/\.html?$/i,"-edited.html")}
    note("Saved "+saved.name+(doc.purpose==="stream"?" · Drag to OBS":"")+(format!=="html"?" · Save HTML separately to retain editable layers.":""));return format==="html"}
   const a=document.createElement("a"),url=URL.createObjectURL(new Blob([html],{type:"text/html"}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);note("Download requested. Verify the file before closing.");return false;
  }catch(e){note("Export failed: "+e.message);return false}
  finally{busy=false;paint()}
 }
 function toggleMode(){
  if(busy)return;cancelDrawing();
  if(mode==="visual"){
   if(!confirm("Open generated HTML in custom-code mode? Visual layers will be retained separately until you return to the visual editor."))return;
   try{const generated="<!-- twitch-overlay-custom -->\n"+exportVisualOverlay(doc);
    if(new Blob([generated]).size>smallLimit)return note("Keep this project in the visual editor. Custom HTML is limited to 2 MiB.");
    field.value=generated;mode="custom";paint("Custom HTML mode · Preview does not run scripts.");}catch(e){note(e.message)}
  }else{
   if(!confirm("Return to the visual editor? Custom-code changes will not be converted to visual layers."))return;
   mode="visual";field.value="";paint("Visual editor.");
  }
 }
 const timerFields=["timerHours","timerMinutes","timerSeconds"].map(id=>el(id));
 function localDate(ms){
  const d=new Date(ms);
  return new Date(ms-d.getTimezoneOffset()*60000).toISOString().slice(0,19);
 }
 function paintTimer(l){
  const t=l?.timer;
  el("timerTools").hidden=!t;
  if(!t)return;
  for(const field of el("timerTools").querySelectorAll("input,select"))field.disabled=busy;
  el("timerMode").value=t.target?"target":"duration";
  el("timerDuration").hidden=!!t.target;
  el("timerWhen").hidden=!t.target;
  el("timerTarget").value=t.target?localDate(t.target):"";
  timerFields.forEach((field,i)=>field.value=Math.floor(t.seconds/[3600,60,1][i])%(i?60:100));
  el("timerFinish").value=t.finish;
  el("timerMessage").hidden=t.finish!=="message";
  el("timerMessage").value=t.message;
 }
 el("addTimer").onclick=()=>{
  const w=Math.round(doc.width*.55),h=Math.round(doc.height*.22);
  inspectorTab="properties";
  add("text",{name:"Countdown",text:"{timer}",timer:{seconds:300,message:"Starting now"},
   w,h,x:(doc.width-w)/2,y:(doc.height-h)/2,size:Math.min(500,Math.round(Math.min(h*.74,w/5)))});
  el("suitePropertiesPane").scrollTop=0;
 };
 for(const field of el("timerTools").querySelectorAll("input,select"))field.onchange=()=>{
  const l=current();if(!l?.timer||busy)return;
  const t={...l.timer};
  if(field.id==="timerMode")t.target=field.value==="target"?Math.ceil(Date.now()/1000)*1000+t.seconds*1000:0;
  else if(field.id==="timerTarget"){
   const ms=new Date(field.value).getTime();
   if(!field.reportValidity()||!Number.isFinite(ms)){paintTimer(l);return}
   t.target=ms;
  }else if(field.id==="timerFinish")t.finish=field.value;
  else if(field.id==="timerMessage")t.message=field.value;
  else{
   if(!timerFields.every(input=>input.reportValidity())){paintTimer(l);return}
   t.seconds=timerFields.reduce((n,input)=>n*60+Number(input.value),0);
   if(!t.seconds){paintTimer(l);note("Choose at least one second.");return}
  }
  change(()=>l.timer=M.normalizeLayer({...l,timer:t}).timer,"Countdown updated.");
 };
 for(const b of addButtons)b.onclick=()=>add(b.dataset.suiteAdd);
 for(const b of alignButtons)b.onclick=()=>{const l=current();if(!l||l.locked)return;change(()=>{const a=b.dataset.suiteAlign;const {x,y}=snapBounds(l);
   if(a==="left")l.x-=x[0];if(a==="center")l.x+=doc.width/2-x[1];if(a==="right")l.x+=doc.width-x[2];
   if(a==="top")l.y-=y[0];if(a==="middle")l.y+=doc.height/2-y[1];if(a==="bottom")l.y+=doc.height-y[2]})};
 for(const picker of [el("suitePart"),el("suiteMaterialPart")])picker.onchange=()=>select(selected,picker.value);
 el("suiteResetPart").onclick=()=>{const l=current();if(l&&selectedPart)change(()=>{delete l.parts[selectedPart]},"Part restored to component defaults.")};
 el("suitePartText").onchange=()=>{const l=current(),k=partTextKeys[selectedPart];if(l&&k)change(()=>{l[k]=el("suitePartText").value.slice(0,k==="text"?500:160)},"Text updated.")};
 for(const p of partProps){
  const key=p.dataset.suitePartProp;
  const write=()=>{const l=current();if(!l||busy||!selectedPart)return false;const value=p.type==="checkbox"?p.checked:p.type==="range"?Number(p.value):p.value;setPart(l,key,value);return true};
  if(p.type==="range"||p.type==="color"){
   liveField(p,()=>{
    if(write())for(const o of document.querySelectorAll("[data-suite-part-value]"))if(o.dataset.suitePartValue===key)o.textContent=p.value;
   },"Part updated.");
  }else p.onchange=()=>{const l=current();if(l&&!busy&&selectedPart)change(()=>write(),"Part updated.")};
 }
 for(const b of document.querySelectorAll("[data-arc]"))b.onclick=()=>{
  const l=current();if(l?.type==="text"&&(l.warp!=="none"||l.arc!==Number(b.dataset.arc)))change(()=>{l.warp="none";l.arc=Number(b.dataset.arc)});
 };
 function propertyChange(l,k,value){
  const next=M.normalizeLayer({...l,[k]:value});
  if(k==="rotation"){
    const old=artwork(l),now=artwork(next);
    next.x+=old.x-now.x;next.y+=old.y-now.y;
  }
  if(l.type==="text"){
   for(const [dim,stretch] of [["w","stretchX"],["h","stretchY"]]){
    if(k===dim)next[stretch]=l[stretch]*next[dim]/l[dim];
    if(k===stretch)next[dim]=l[dim]*next[stretch]/l[stretch];
   }
  }
  Object.assign(l,M.normalizeLayer(next));
 }
 for(const p of props){
  if(p.type==="range"||p.type==="color"||p.tagName==="TEXTAREA"||(p.tagName==="INPUT"&&["text","subtitle","value","target","right","rightValue"].includes(p.dataset.suiteProp))){
   liveField(p,()=>{
    propertyChange(current(),p.dataset.suiteProp,p.value);
    for(const o of document.querySelectorAll("[data-suite-value]"))if(o.dataset.suiteValue===p.dataset.suiteProp)o.textContent=p.value;
    for(const other of props)if(other!==p&&other.dataset.suiteProp===p.dataset.suiteProp)other.value=p.value;
    note("Unsaved changes.");
   },"Property updated.");
  }else p.onchange=()=>{const l=current();if(!l||busy||p.disabled)return;const k=p.dataset.suiteProp;change(()=>propertyChange(l,k,p.value))};
 }
 const category=el("suiteCategory"),librarySearch=el("suiteLibrarySearch");
 function addPreset(key){if(busy)return;if(!notifications&&el("suiteLibraryAction").value==="new"){newOverlay(key);return}if(doc.layers.length>=100)return;change(()=>{const l=M.preset(key);const s=Math.min(1,doc.width/l.w,doc.height/l.h);l.w=Math.round(l.w*s);l.h=Math.round(l.h*s);M.place(l,doc.width,doc.height,"center-middle");doc.layers.push(l);extras.clear();selected=l.id;selectedPart=""},"Component added.")}
 function filterLibrary(){const q=librarySearch.value.trim().toLowerCase();for(const card of el("suiteComponents").children)card.hidden=(category.value!=="All"&&card.dataset.category!==category.value)||!card.dataset.search.includes(q)}
 for(const config of M.catalog){
  const card=document.createElement("button");card.type="button";card.className="suiteComponentCard alt";card.title="Add "+config.name;card.dataset.category=config.category;card.dataset.search=(config.name+" "+config.category).toLowerCase();
  const thumb=document.createElement("div");thumb.className="suiteComponentPreview";
  const mini=M.preset(config.key,{x:0,y:0}),item=renderOverlayLayer(mini,false);item.style.setProperty("transform","scale("+Math.min(70/mini.w,36/mini.h)+")","important");thumb.append(item);
  const label=document.createElement("span");label.textContent=config.name;card.append(thumb,label);card.onclick=()=>addPreset(config.key);el("suiteComponents").append(card);
 }
 category.onchange=librarySearch.oninput=filterLibrary;
 const effectLabels={glow:"Neon glow",pulse:"Pulsing glow",fire:"Fire",electric:"Electric edge",shimmer:"Light sweep",shadow:"Drop shadow",wipe:"Neon wipe"};
 function effectList(l){return selectedPart?(l.parts?.[selectedPart]?.effects||[]):(l.effects||[])}
 function setEffects(l,list){
  if(selectedPart)return setPart(l,"effects",M.normalizeEffects(list));
  const next=M.normalizeEffects(list);
  // A selection edit changes only the targeted effects. Keep unrelated stacks.
  if(extras.size){
   const changed=next.filter(f=>JSON.stringify(f)!==JSON.stringify(l.effects.find(old=>old.kind===f.kind)));
   const removed=l.effects.filter(f=>!next.some(n=>n.kind===f.kind));
   for(const other of selection())if(other!==l){
    other.effects=M.normalizeEffects([...other.effects.filter(f=>![...changed,...removed].some(n=>n.kind===f.kind)),...changed]);
   }
  }
  l.effects=next;
 }
 function paintFinish(l){
  const panel=el("finishPanel"),controls=el("finishControls");
  panel.hidden=!l||l.type!=="text"||!!l.marquee;
  if(panel.hidden)return;
  controls.replaceChildren();
  const values=effects({...looks[l.material][2],...l.finishSettings});
  for(const [key,label,max] of [["mid","Middle"],["end","End"],["light","Aura"],["glow","Glow",36],["side","Depth color"],["depth","Depth",16],["shadow","Shadow"],["opacity","Shadow opacity",100],["blur","Softness",32],["rimColor","Rim color"],["rim","Rim",6],["outline","Outline"],["stroke","Stroke",12],["angle","Angle",360],["pace","Period",20]]){
   if(["mid","end","angle"].includes(key)&&(["solid","sign","tube","spectrum"].includes(values.fill)||l.paint!=="material"))continue;
   if(key==="angle"&&values.fill!=="gradient")continue;
   if(["outline","stroke"].includes(key)&&l.border)continue;
   if(key==="pace"&&values.finish==="none"&&values.pulse==="off"&&values.fill!=="flow")continue;
   const row=document.createElement("label"),input=document.createElement("input");
   row.textContent=label;input.type=max?"range":"color";input.disabled=busy;
   if(max){input.min=key==="pace"?1:0;input.max=max}
   input.value=values[key];input.dataset.finish=key;
   liveField(input,()=>{l.finishSettings[key]=max?Number(input.value):input.value},"Material updated.");
   row.append(input);controls.append(row);
  }
  controls.append(button("Reset finish","alt",()=>change(()=>l.finishSettings={})));
 }
 function paintEffects(){
  const l=current(),target=el("suiteEffectTarget"),has=!!l&&M.components.includes(l.type),enabled=!!l&&!busy;
  el("suiteEffectTargetRow").hidden=!has;target.replaceChildren(...["",...partsOf(l)].map(k=>{const o=document.createElement("option");o.value=k;o.textContent=k?partNames[k]:"Entire component";return o}));target.value=selectedPart;target.disabled=!enabled;
  const list=l?effectList(l):[],stack=el("suiteEffectStack");stack.replaceChildren();el("suiteEffectHint").textContent=!l?"Select an object first.":list.length?"Applied effects · "+list.length:"No effects applied.";
  if(extras.size)el("suiteEffectHint").textContent="Editing "+selection().length+" layers";
  for(const b of el("suiteEffectChoices").children){b.disabled=!enabled||list.some(e=>e.kind===b.dataset.effect);b.dataset.selected=String(list.some(e=>e.kind===b.dataset.effect))}
  for(const fx of list){
   const box=document.createElement("section");box.className="suiteEffectItem";const top=document.createElement("div");top.className="suiteEffectHead";const title=document.createElement("strong");title.textContent=effectLabels[fx.kind];const toggle=button(fx.enabled?"On":"Off","alt",()=>change(()=>setEffects(l,list.map(e=>e.kind===fx.kind?{...e,enabled:!e.enabled}:e))),"Toggle effect");toggle.setAttribute("aria-pressed",String(fx.enabled));const remove=button("×","alt",()=>change(()=>setEffects(l,list.filter(e=>e.kind!==fx.kind))),"Remove effect");toggle.disabled=remove.disabled=!enabled;top.append(title,toggle,remove);box.append(top);
   const placement=document.createElement("label"),area=document.createElement("select");
   placement.textContent="Apply to";
   for(const [key,title] of [["auto","Automatic"],["surface","Surface"],["outline","Outline"],["ambient","Ambient"]])area.add(new Option(title,key));
   area.value=fx.area||"auto";area.disabled=!enabled;
   area.onchange=()=>change(()=>setEffects(l,list.map(f=>f===fx?{...f,area:area.value}:f)),"Effect placement changed.");
   placement.append(area);box.append(placement);
   const extra=[],fallback={core:fx.kind==="fire"?"#ffce63":fx.color,softness:({fire:1.6,electric:.65,wipe:5,pulse:5+fx.intensity*.2,shadow:3+fx.intensity*.09})[fx.kind]??3+fx.intensity*.13};
   if(["wipe","fire","electric"].includes(fx.kind))extra.push(["core",fx.kind==="wipe"?"Bloom":"Core","color"]);
   if(fx.kind!=="shimmer")extra.push(["softness","Softness","range",1,24]);
   if(["wipe","shimmer"].includes(fx.kind)){
    const reverse=button(fx.reverse?"← Left":"Right →","alt",()=>change(()=>setEffects(l,list.map(f=>f===fx?{...f,reverse:!f.reverse}:f))),"Reverse sweep direction");
    reverse.disabled=!enabled;box.append(reverse);
   }
   for(const [key,label,type,min,max] of [["color","Color","color"],...extra,["intensity","Intensity","range",0,100],["speed","Speed","range",10,200]]){
    if(key==="speed"&&["glow","shadow"].includes(fx.kind))continue;
    const row=document.createElement("label");row.textContent=label;const input=document.createElement("input");input.type=type;if(min!==undefined){input.min=min;input.max=max}input.value=fx[key]??fallback[key];input.disabled=!enabled;const val=document.createElement("output");val.textContent=type==="range"?input.value:"";row.append(input,val);box.append(row);
    liveField(input,()=>{
     const next=effectList(l).map(e=>e.kind===fx.kind?{...e,[key]:type==="range"?Number(input.value):input.value}:e);
     setEffects(l,next);val.textContent=type==="range"?input.value:"";
    },"Effect updated.");
   }stack.append(box);
  }
 }
 el("suiteEffectTarget").onchange=e=>select(selected,e.target.value);
 for(const kind of M.effectKinds){const b=button(effectLabels[kind],"alt",()=>{const l=current();if(!l||busy||effectList(l).some(e=>e.kind===kind))return;change(()=>setEffects(l,[...effectList(l),{kind}]),"Effect added.")},effectLabels[kind]);b.dataset.effect=kind;el("suiteEffectChoices").append(b)}
 const finishes={classic:"Solid",glass:"Glass",neon:"Neon",gold:"Gold",carbon:"Carbon",ice:"Frost",ocean:"Ocean",molten:"Molten",chrome:"Chrome",minimal:"Minimal"};
 for(const [key,label] of Object.entries(finishes)){
  const b=document.createElement("button");b.type="button";b.className="suiteMaterial alt";b.dataset.style=key;const sw=document.createElement("div");sw.className="suiteMaterialSample";
  const s=componentStyle(M.component("banner",{style:key}));Object.assign(sw.style,{background:s.bg,borderColor:s.edge,boxShadow:s.shadow});
  const txt=document.createElement("span");txt.textContent=label;b.append(sw,txt);b.onclick=()=>{const l=current();if(!l)return;change(()=>{if(selectedPart)setPart(l,"style",key);else{l.style=key;if(l.paint)l.paint="material";for(const p of Object.values(l.parts||{}))delete p.style}},"Finish applied: "+label)};el("suiteComponentMaterials").append(b);
 }
 for(const [k,look] of Object.entries(looks)){
  const b=document.createElement("button");b.type="button";b.className="suiteMaterial alt";b.dataset.material=k;
  const chip=document.createElement("b");setType(chip,{message:"Aa",textSize:"23px",textWeight:look[3]||"700",textColor:look[1],fx:look[2]},90,"channel",true);
  const label=document.createElement("span");label.textContent=look[0];b.append(chip,label);
  b.onclick=()=>{const l=current();if(!l)return;change(()=>{if(l.type==="text"){if(l.marquee)delete l.marquee.fx;l.finishSettings={};l.paint="material";l.material=k;l.fill=look[1];l.font=look[2].font||"Arial";l.weight=look[3]||"700"}else if(selectedPart){setPart(l,"material",k);setPart(l,"ink",look[1]);setPart(l,"font",look[2].font||"Arial");setPart(l,"weight",look[3]||"700")}else{l.material=k;l.ink=look[1];l.font=look[2].font||"Arial";l.weight=look[3]||"700";for(const p of Object.values(l.parts||{})){delete p.material;delete p.ink;delete p.font;delete p.weight}}},"Material applied: "+look[0])};
  el("suiteMaterials").append(b);
 }
 // Edit the source image in isolation. Keep vector transforms, masks and timing intact.
 const retouch=el("retouch"),pixels=el("retouchCanvas"),ctx=pixels.getContext("2d");
 let bitmap=null,brush=null,strokes=[],undone=[],retouchId=null;
 function applyStroke(s){
  ctx.save();
  ctx.globalCompositeOperation=s.tool==="erase"?"destination-out":"source-over";
  ctx.globalAlpha=s.opacity;
  ctx.lineCap=ctx.lineJoin="round";ctx.lineWidth=s.size;
  ctx.strokeStyle=s.tool==="restore"?ctx.createPattern(bitmap,"no-repeat"):s.color;
  if(s.pressure){
   // Paint one continuous shape. Overlapping samples must not build up
   // opacity in erase, restore or translucent paint strokes.
   ctx.fillStyle=ctx.strokeStyle;ctx.beginPath();
   for(let i=0;i<s.pts.length;i++){
    const [x,y,r]=s.pts[i];
    ctx.moveTo(x+r,y);ctx.arc(x,y,r,0,Math.PI*2);ctx.closePath();
    if(!i)continue;
    const [a,b,q]=s.pts[i-1],length=Math.hypot(x-a,y-b);
    if(!length)continue;
    const u=(b-y)/length,v=(x-a)/length;
    ctx.moveTo(a-u*q,b-v*q);ctx.lineTo(x-u*r,y-v*r);
    ctx.lineTo(x+u*r,y+v*r);ctx.lineTo(a+u*q,b+v*q);ctx.closePath();
   }
   ctx.fill();ctx.restore();return;
  }
  ctx.beginPath();ctx.moveTo(...s.pts[0]);
  for(const p of s.pts)ctx.lineTo(...p);
  if(s.pts.length===1)ctx.lineTo(s.pts[0][0]+.01,s.pts[0][1]);
  ctx.stroke();ctx.restore();
 }
 function redrawBitmap(){
  ctx.clearRect(0,0,pixels.width,pixels.height);ctx.drawImage(bitmap,0,0);
  strokes.forEach(applyStroke);if(brush)applyStroke(brush);
  el("brushUndo").disabled=!strokes.length;el("brushRedo").disabled=!undone.length;
  el("applyRetouch").disabled=!strokes.length||!!brush;
 }
 function paintPoint(e){
  const r=pixels.getBoundingClientRect();
  const samples=e.getCoalescedEvents?.();
  for(const point of samples?.length?samples:[e]){
   const p=[(point.clientX-r.left)*pixels.width/r.width,(point.clientY-r.top)*pixels.height/r.height];
   if(brush.pressure)p.push(Math.max(.5,brush.size*.5*(.1+.9*point.pressure)));
   brush.pts.push(p);
  }
  redrawBitmap();
 }
 pixels.onpointerdown=e=>{
  if(brush||e.button!==0)return;
  pixels.setPointerCapture(e.pointerId);
  brush={id:e.pointerId,pressure:e.pointerType==="pen"&&el("brushPressure").checked,tool:el("brushTool").value,size:+el("brushWidth").value,color:el("brushColor").value,opacity:+el("brushAlpha").value/100,pts:[]};
  paintPoint(e);
 };
 pixels.onpointermove=e=>{if(brush?.id===e.pointerId)paintPoint(e)};
 pixels.onpointerup=e=>{
  if(brush?.id!==e.pointerId)return;
  strokes.push(brush);brush=null;undone=[];redrawBitmap();
 };
 pixels.onlostpointercapture=e=>{if(brush?.id===e.pointerId){brush=null;redrawBitmap()}};
 el("brushUndo").onclick=()=>{if(!brush&&strokes.length){undone.push(strokes.pop());redrawBitmap()}};
 el("brushRedo").onclick=()=>{if(!brush&&undone.length){strokes.push(undone.pop());redrawBitmap()}};
 retouch.onkeydown=e=>{
  if(!(e.ctrlKey||e.metaKey)||!["z","y"].includes(e.key.toLowerCase()))return;
  e.preventDefault();e.stopPropagation();el(e.shiftKey||e.key.toLowerCase()==="y"?"brushRedo":"brushUndo").click();
 };
 retouch.onclose=()=>{bitmap=brush=retouchId=null;strokes=[];undone=[];pixels.width=pixels.height=1};
 el("cancelRetouch").onclick=()=>retouch.close();
 el("retouchImage").onclick=async()=>{
  const l=current();if(!l||busy||l.type!=="image"||l.locked)return;
  const img=new Image();img.src=l.source;
  try{await img.decode()}catch{return note("Cannot read this image.")}
  if(current()!==l||busy||l.locked)return;
  if(img.naturalWidth*img.naturalHeight>16777216)return note("Use a still image up to 16 megapixels for brush editing.");
  bitmap=img;retouchId=l.id;pixels.width=img.naturalWidth;pixels.height=img.naturalHeight;
  el("brushHint").textContent="Apply replaces this layer with a still image. The original file stays unchanged.";
  redrawBitmap();retouch.showModal();
 };
 function stillSource(canvas){
  const fits=url=>{
   if(!url.startsWith("data:image/"))return false;
   const padding=url.endsWith("==")?2:url.endsWith("=")?1:0;
   return (url.length-url.indexOf(",")-1)*.75-padding<=M.imageBytes;
  };
  let src=canvas.toDataURL("image/png");
  if(fits(src))return src;
  for(const q of [.94,.85,.7,.5]){
   src=canvas.toDataURL("image/webp",q);
   if(fits(src))return src;
  }
  return null;
 }
 el("applyRetouch").onclick=()=>{
  const l=current();if(!l||l.id!==retouchId||l.locked||busy||brush)return;
  const src=stillSource(pixels);
  if(!src||new Blob([exportVisualOverlay({...doc,layers:doc.layers.map(t=>t===l?{...t,source:src}:t)})]).size>limit){
   el("brushHint").textContent="Edited image exceeds the project limit. Undo strokes or use a smaller image.";return;
  }
  retouch.close();change(()=>l.source=src,"Image updated. Undo restores the previous image.");
 };
 let replacement=null;
 el("suiteImport").onclick=el("suiteAddImage").onclick=()=>chooseArtwork(true);
 el("replaceMedia").onclick=()=>chooseArtwork(true,current());
 async function importMedia(input,point,replace){
  if(!input||busy||mode!=="visual"||(notifications&&(!doc.alert||waitingForViewer)))return;
  if(replace&&(replace.locked||!doc.layers.includes(replace)))return;
  const files=[input].flat();
  if(!files.length)return;
  if(files.length+(replace?0:doc.layers.length)>100)return note("Import would exceed 100 layers.");
  if(files.reduce((total,f)=>total+f.size,0)>limit)return note("Import up to 128 MiB at a time.");
  busy=true;actions();
  const layers=[];
  try{
   for(const f of files){
    const offset=layers.length*18;
    const at=point?{x:point.x+offset,y:point.y+offset}:files.length>1?{x:doc.width/2+offset,y:doc.height/2+offset}:null;
    const layer=await readMedia(f,at,replace);
    if(!layer)return note("Import cancelled. No layers changed.");
    layers.push(layer);
   }
   const candidate={...doc,layers:replace?doc.layers.map(t=>t===replace?layers[0]:t):[...doc.layers,...layers]};
   if(new Blob([exportVisualOverlay(candidate)]).size>limit)throw Error("Import would exceed the 128 MiB project limit. Use smaller assets.");
   busy=false;
   change(()=>{
    doc.layers=candidate.layers;
    if(!replace){selected=layers.at(-1).id;selectedPart="";extras=new Set(layers.slice(0,-1).map(l=>l.id))}
   },replace?"Media replaced. Placement and motion retained.":layers.length===1?"Media layer added.":layers.length+" media layers added.");
  }catch(e){note("Import stopped. No layers changed. "+e.message)}finally{busy=false;actions()}
 }
 async function readMedia(f,point,replace){
  if(!f.type||f.type==="application/octet-stream"){
   const ext=f.name.split(".").pop().toLowerCase();
   const type=new Map(Object.entries({png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",gif:"image/gif",avif:"image/avif",bmp:"image/bmp",svg:"image/svg+xml",mp4:"video/mp4",webm:"video/webm"})).get(ext);
   if(type)f=new File([f],f.name,{type});
  }
  const video=/^video\/(webm|mp4)$/.test(f.type);
  const still=/^image\/(png|jpeg|webp|avif|bmp|svg\+xml)$/.test(f.type);
  if((!video&&!still&&f.type!=="image/gif")||f.size>(video?M.videoBytes:still?32000000:M.imageBytes)){
   throw Error(f.name+" — use WebM or MP4 up to 16 MiB, GIF up to 8 MiB or a still image up to 32 MB.");
  }
  if(!video&&f.type!=="image/svg+xml")StudioMedia.inspect(new Uint8Array(await f.arrayBuffer()),f.type);
  if(f.type==="image/svg+xml"){
   const xml=await f.text();
   if(/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(xml))throw Error("SVG contains unsupported external declarations.");
   const root=new DOMParser().parseFromString(xml,"image/svg+xml").documentElement;
   if(root.localName!=="svg"||root.namespaceURI!=="http://www.w3.org/2000/svg"||root.querySelector("parsererror"))throw Error("Invalid SVG.");
  }
  const optimize=still&&(f.size>M.imageBytes||["image/avif","image/bmp","image/svg+xml"].includes(f.type));
  if(optimize&&!confirm("Create an optimized still copy for this project? Large images will be resized and animations will be flattened. Your original file stays unchanged."))return;
  let source=await new Promise((resolve,reject)=>{
   const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error("Could not read media"));r.readAsDataURL(f);
  });
  let width,height;
  if(video){
   const v=document.createElement("video");v.muted=true;v.preload="auto";
   let timer;
   try{
    await new Promise((resolve,reject)=>{
     timer=setTimeout(()=>reject(Error("Video load timed out.")),10000);
     v.onloadeddata=resolve;v.onerror=()=>reject(Error("Cannot decode this clip. Try VP9 WebM."));
     v.src=source;
    });
    width=v.videoWidth;height=v.videoHeight;
    if(!width||!height)throw Error("Choose a clip with a video track.");
    StudioMedia.dimensions(width,height);
   }finally{clearTimeout(timer);v.onloadeddata=v.onerror=null;v.pause();v.removeAttribute("src");v.load()}
  }else{
   const img=new Image();img.src=source;await img.decode();width=img.naturalWidth;height=img.naturalHeight;
   StudioMedia.dimensions(width,height);
   if(optimize){
    const temp=document.createElement("canvas");
    let factor=Math.min(1,3840/width,3840/height);
    for(let i=0;i<6;i++,factor*=.75){
     temp.width=Math.max(1,Math.round(width*factor));temp.height=Math.max(1,Math.round(height*factor));
     temp.getContext("2d").drawImage(img,0,0,temp.width,temp.height);
     source=stillSource(temp);if(source)break;
    }
    if(!source)throw Error("Use a smaller image.");
   }
  }
  const factor=Math.min(1,doc.width*.6/width,doc.height*.6/height);
  const w=Math.max(8,Math.round(width*factor)),h=Math.max(8,Math.round(height*factor));
  const type=video?"video":"image",props={name:f.name,source,w,h};
  if(point)Object.assign(props,{x:Math.round(point.x-w/2),y:Math.round(point.y-h/2)});
  if(!point)Object.assign(props,{x:Math.round(doc.width*.16),y:Math.round(doc.height*.16)});
  return replace?M.layer(type,{...replace,type,source}):M.layer(type,props);
 }
 el("suiteImageFile").onchange=e=>{
  const files=Array.from(e.target.files||[]);e.target.value="";
  const target=replacement;replacement=null;
  return importMedia(files,null,target);
 };
 document.addEventListener("paste",e=>{
  if(!navigable()||isMessage()||typing(e.target)||document.querySelector("dialog[open]"))return;
  const image=[...(e.clipboardData?.files||[])].find(f=>f.type.startsWith("image/"));
  if(image){e.preventDefault();void importMedia(image)}
 });
 well.ondragover=e=>{if(!isMessage()&&!space.hidden&&[...e.dataTransfer.types].includes("Files")){e.preventDefault();e.dataTransfer.dropEffect="copy";well.classList.add("suiteFileHover")}};
 well.ondragleave=()=>well.classList.remove("suiteFileHover");
 well.ondrop=e=>{
  if(isMessage()||space.hidden||!e.dataTransfer.files.length)return;
  e.preventDefault();well.classList.remove("suiteFileHover");
  const files=Array.from(e.dataTransfer.files);
  if(files.some(f=>/\.(html?|ora|psd)$/i.test(f.name))){
   if(files.length!==1)return note("Drop one project separately from media.");
   return importFile(files[0]);
  }
  const r=stage.getBoundingClientRect();
  return importMedia(files,{x:(e.clientX-r.left)/scale-originX,y:(e.clientY-r.top)/scale-originY});
 };
 function moveSelection(direction,edge=false){
  const chosen=new Set(selection());
  if(busy||!chosen.size||[...chosen].some(l=>l.locked))return;
  change(()=>{
   const stack=doc.layers;
   if(edge){
    const other=stack.filter(l=>!chosen.has(l));
    doc.layers=direction>0?[...other,...chosen]:[...chosen,...other];
   }else{
    for(const l of direction>0?[...chosen].reverse():chosen){
     if(!chosen.has(stack[stack.indexOf(l)+direction]))M.move(doc,l.id,direction);
    }
   }
  },"Layer order updated.");
 }
 el("suiteUp").onclick=()=>moveSelection(1);
 el("suiteDown").onclick=()=>moveSelection(-1);
 el("layersFront").onclick=()=>moveSelection(1,true);
 el("layersBack").onclick=()=>moveSelection(-1,true);
 el("layersCut").onclick=()=>{el("layersCopy").click();el("suiteDelete").click()};
 const arrangeMenu=el("arrangeMenu");
 arrangeMenu.addEventListener("toggle",()=>{
  if(!arrangeMenu.matches(":popover-open"))return;
  const r=el("arrange").getBoundingClientRect();
  arrangeMenu.style.left=Math.max(5,Math.min(innerWidth-arrangeMenu.offsetWidth-5,r.left))+"px";
  arrangeMenu.style.top=Math.max(5,Math.min(innerHeight-arrangeMenu.offsetHeight-5,r.top))+"px";
 });
 arrangeMenu.addEventListener("click",e=>{if(e.target.closest("button"))arrangeMenu.hidePopover()});
 el("layersAll").onclick=()=>chooseLayers(doc.layers.filter(l=>l.visible&&!l.locked));
 el("layersNone").onclick=()=>select(null);
 el("layersGroup").onclick=()=>change(()=>{
  const group=crypto.randomUUID();
  for(const item of selection()){
   if(item.group)item.parents=[item.group,...(item.parents||[])];
   item.group=group;
  }
 },"Layers grouped. Ctrl-click a member to edit it alone.");
 el("layersUngroup").onclick=()=>change(()=>{
  const groups=new Set(selection().map(l=>l.group));
  for(const item of doc.layers)if(item.group&&groups.has(item.group)){
   if(item.parents?.length)item.group=item.parents.shift();else delete item.group;
   if(!item.parents?.length)delete item.parents;
  }
 },"Layers ungrouped.");
 el("closeTree").onclick=()=>el("groupTree").close();
 el("showGroupTree").onclick=()=>{
  const root=el("groupBranches");root.replaceChildren();
  const tree=project.tree(doc.layers),hint=el("treeHint");
  let pending=null;
  hint.textContent="Drop above or below a layer to join its parent. Or choose Move, then choose a destination.";
  function destination(child,above){
   const apply=pending&&project.relocate(doc.layers,pending,child.leaf,above);
   if(!apply){hint.textContent="Choose another destination outside the moving group.";return}
   const moving=pending.leaf?[pending.leaf]:pending.items.slice().reverse();
   el("groupTree").close();
   change(()=>{apply();selected=moving[0].id;extras=new Set(moving.slice(1).map(l=>l.id));selectedPart=""},"Layer order and group updated.");
  }
  function movable(child,handle,host){
   const move=button("Move","alt",()=>{
    pending=child;hint.textContent="Choose a layer to place this selection above, or close to cancel.";
   },"Move "+handle.textContent);
   move.disabled=busy||(child.leaf?[child.leaf]:child.items).some(l=>l.locked);
   host.append(move);
   handle.draggable=!move.disabled;
   handle.ondragstart=e=>{
    pending=child;e.dataTransfer.setData("application/x-studio-branch","move");e.dataTransfer.effectAllowed="move";
   };
   handle.ondragend=()=>{pending=null};
   if(child.leaf){
    handle.ondragover=e=>{
     if(!pending)return;
     e.preventDefault();const r=handle.getBoundingClientRect();
     handle.dataset.edge=e.clientY<r.top+r.height/2?"above":"below";
    };
    handle.ondragleave=()=>delete handle.dataset.edge;
    handle.ondrop=e=>{
     if(!pending)return;
     e.preventDefault();e.stopPropagation();
     const r=handle.getBoundingClientRect();delete handle.dataset.edge;destination(child,e.clientY<r.top+r.height/2);
    };
   }
  }
  function populate(host,branch){
   for(const child of branch.branches.values()){
    if(child.leaf){
     const item=child.leaf;
     const row=document.createElement("div");row.className="artTools";
     const handle=button(item.name,"alt",()=>{
      if(pending)return destination(child,true);
      el("groupTree").close();select(item.id);
     },item.name);
     row.append(handle);movable(child,handle,row);host.append(row);
     continue;
    }
    const panel=document.createElement("details"),title=document.createElement("summary");
    title.textContent=child.items[0].name+" · "+child.items.length+" layers";
    panel.open=true;panel.append(title,button("Select group","alt",()=>{
     el("groupTree").close();chooseLayers(child.items.slice().reverse());
    }));
    movable(child,title,panel);populate(panel,child);host.append(panel);
   }
  }
  populate(root,tree);el("groupTree").showModal();
 };
 el("innerGroup").onclick=()=>{
  const l=current(),id=l?.parents?.at(-1);
  if(id)chooseLayers(doc.layers.filter(t=>t.group===l.group&&t.parents?.at(-1)===id),l);
 };
 el("outerGroup").onclick=()=>{if(current()?.group)pickLayer(current(),{})};
 el("titleStack").onclick=()=>{
  if(doc.layers.length>97||notifications&&!doc.alert){note("Choose a design with space for three layers.");return}
  const layers=M.titleStack(doc.width,doc.height);
  change(()=>{doc.layers.push(...layers);selected=layers[1].id;selectedPart="";extras.clear()},"Title added. Ctrl-click a line to select it independently.");
 };
 function pasteLayers(items){
  if(!items.length||busy)return false;
  if(items.length+doc.layers.length>100){note("A design can contain up to 100 layers.");return}
  const groups=new Map(),copies=items.map(l=>{
   for(const key of [l.group,...(l.parents||[])])if(key&&!groups.has(key))groups.set(key,crypto.randomUUID());
   return M.layer(l.type,{...l,id:undefined,inherit:undefined,group:groups.get(l.group),parents:l.parents?.map(k=>groups.get(k)),name:l.name+" copy",x:l.x+24,y:l.y+24,locked:false});
  });
  try{if(new Blob([exportVisualOverlay({...doc,layers:[...doc.layers,...copies]})]).size>limit){note("Copies would exceed the 128 MiB project limit.");return false}}catch(e){note("Could not insert layers. "+e.message);return false}
  change(()=>{
   doc.layers.push(...copies);selected=copies.at(-1).id;selectedPart="";
   extras=new Set(copies.slice(0,-1).map(l=>l.id));
  },"Layers inserted.");return true;
 }
 // Store opt-in, reusable artwork locally. Document metadata and account settings are excluded.
 const shelf=el("assetShelf"),shelfKey="studio.layerAssets.v1",assetNote=el("assetNote");
 let assets=[];
 function saveShelf(next){
  try{
   const data=JSON.stringify(next);
   if(new Blob([data]).size>2*1024*1024)throw Error("Asset limit");
   localStorage.setItem(shelfKey,data);
  }catch{assetNote.textContent="Local storage full or unavailable. Keep the shelf under 2 MB.";return}
  assets=next;paintShelf();
 }
 function paintShelf(){
  const list=el("assetList");list.replaceChildren();
  assetNote.textContent=assets.length?"Choose an asset to insert a copy.":"No assets yet. Select one or more layers to save.";
  for(const entry of assets){
   const insert=button(entry.name+" · "+entry.layers.length,"alt",()=>{
    if(pasteLayers(entry.layers))shelf.close();
    else assetNote.textContent=status.textContent;
   });
   const remove=button("Remove","alt",()=>{
    if(confirm("Remove "+entry.name+" from My assets?"))saveShelf(assets.filter(a=>a!==entry));
   });
   list.append(insert,remove);
  }
 }
 el("myAssets").onclick=()=>{
  try{
   const stored=JSON.parse(localStorage.getItem(shelfKey)||"[]");
   assets=stored.map(a=>({name:String(a.name).slice(0,60),layers:a.layers.map(l=>M.normalizeLayer(l))}));
  }catch{note("Could not read My assets. Existing data left untouched.");return}
  el("assetName").value=current()?.name||"";
  el("saveAsset").disabled=!current()||busy;
  showLinks();paintShelf();arrangeMenu.hidePopover();shelf.showModal();
 };
 el("closeShelf").onclick=()=>shelf.close();
 el("saveAsset").onclick=()=>{
  const name=el("assetName").value.trim();
  if(!name){el("assetName").focus();return}
  saveShelf([...assets,{name,layers:structuredClone(selection())}]);
 };
 el("layersCopy").onclick=()=>{clipboard=structuredClone(selection());el("layersPaste").disabled=false;note("Copied "+clipboard.length+" layers.")};
 el("layersPaste").onclick=()=>pasteLayers(clipboard);
 el("suiteDuplicate").onclick=()=>pasteLayers(selection());
 el("suiteDelete").onclick=()=>{
  const items=selection();
  if(!items.length||items.some(l=>l.locked))return;
  if(selectedPart)change(()=>setPart(current(),"visible",false),"Element hidden.");
  else change(()=>{doc.layers=doc.layers.filter(a=>!items.includes(a));extras.clear();selected=null;selectedPart=""},"Selection deleted.");
 };
 for(const button of document.querySelectorAll("[data-arrange]"))button.onclick=()=>{
  const [axis,kind]=button.dataset.arrange;
  const items=selection().map(l=>({l,b:snapBounds(l)[axis]})).sort((a,b)=>a.b[1]-b.b[1]);
  const low=Math.min(...items.map(i=>i.b[0])),high=Math.max(...items.map(i=>i.b[2]));
  if(items.length<(Number(kind)>=3?3:2)||items.some(i=>i.l.locked)||busy)return;
  const first=items[0].b[1],last=items.at(-1).b[1];
  if(kind==="4"){
   const gap=(high-low-items.reduce((n,{b})=>n+b[2]-b[0],0))/(items.length-1);
   let edge=low;
   const targets=items.map(({l,b})=>{
    const pos=l[axis]+edge-b[0];
    edge+=b[2]-b[0]+gap;
    return pos;
   });
   if(targets.some(n=>Math.abs(n)>7680))return note("Selection would leave the editable range.");
   return change(()=>items.forEach(({l},i)=>l[axis]=targets[i]),"Spacing equalized.");
  }
  const moves=items.map(({l,b},i)=>l[axis]+(kind==="3"?first+(last-first)*i/(items.length-1)-b[1]:[low,(low+high)/2,high][kind]-b[kind]));
  if(moves.some(n=>Math.abs(n)>7680)){note("Selection would leave the editable range.");return}
  change(()=>items.forEach(({l},i)=>l[axis]=moves[i]),"Layers arranged.");
 };
 function travel(from,to){
  if(busy||drag||pan||mode!=="visual"||!from.length)return;
  extras.clear();
  const previous=doc;
  // Internal snapshots already contain editor state. Import normalization can change defaults and mark a redo dirty.
  to.push(M.snapshot(doc));doc=M.restore(from.pop());
  const restored=doc.layers.find(l=>!previous.layers.some(old=>old.id===l.id));
  if(restored||!current()){selected=restored?.id||null;selectedPart=""}
  if(doc.alert)waitingForViewer=false;
  paint("History restored.");if(el("keyframeEditor").open)loadPoseAt(+el("motionTime").value);queueRecovery();
 }
 // Linked messages keep only style snapshots. Never put file handles or tickets in history.
 const messageState=()=>({design:config(),material:messageMaterial()});
 let messageNow=messageState(),replaying=false,lastField=null,lastEdit=0;
 const messageUndo=[],messageRedo=[];
 function paintHistory(){
  const ad=isMessage();
  el("suiteUndo").disabled=busy||(ad?!messageUndo.length:mode!=="visual"||!undo.length);
  el("suiteRedo").disabled=busy||(ad?!messageRedo.length:mode!=="visual"||!redo.length);
 }
 function resetMessages(){
  messageNow=messageState();messageUndo.length=messageRedo.length=0;lastField=null;paintHistory();
 }
 function recordMessage(){
  if(replaying)return;
  const next=messageState();
  if(JSON.stringify(next.design)===JSON.stringify(messageNow.design))return;
  const field=document.activeElement,now=Date.now();
  if(!field.matches("textarea,input")||field!==lastField||now-lastEdit>600){
   messageUndo.push(messageNow);if(messageUndo.length>25)messageUndo.shift();
  }
  lastField=field;lastEdit=now;messageNow=next;messageRedo.length=0;paintHistory();
 }
 function stepHistory(back){
  if(busy||drag||pan||toolState.gesture||pointDrag)return;
  drafts.flush();
  if(!isMessage())return back?travel(undo,redo):travel(redo,undo);
  const from=back?messageUndo:messageRedo,to=back?messageRedo:messageUndo;
  if(!from.length||busy||projectBusy())return;
  to.push(messageNow);messageNow=from.pop();lastField=null;replaying=true;
  try{applyDesign(messageNow.design);selectLook(messageNow.material)}
  finally{replaying=false;paintHistory()}
 }
 el("suiteUndo").onclick=()=>stepHistory(true);el("suiteRedo").onclick=()=>stepHistory(false);
 // Use the projected bounds of rotated layers, in document coordinates.
 // Text layout remains editable. Its visible center may differ from the
 // frame center, particularly for aligned text and asymmetric paths.
 function artwork(l){
  const b=l&&artFrames.get(l.id);
  if(!b)return l;
  const a=l.rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const u=(b.x+b.w/2-.5)*l.w,v=(b.y+b.h/2-.5)*l.h;
  const w=b.w*l.w,h=b.h*l.h;
  return {x:l.x+(l.w-w)/2+u*c-v*s,y:l.y+(l.h-h)/2+u*s+v*c,w,h,rotation:l.rotation};
 }
 function snapBounds(l){
  l=artwork(l);
  const angle=(l.rotation||0)*Math.PI/180,c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
  const x=l.x+l.w/2,y=l.y+l.h/2,w=(l.w*c+l.h*s)/2,h=(l.h*c+l.w*s)/2;
  return {x:[x-w,x,x+w],y:[y-h,y,y+h]};
 }
 function selectionBounds(items){
  const boxes=items.map(snapBounds),xs=boxes.flatMap(b=>b.x),ys=boxes.flatMap(b=>b.y);
  const x=Math.min(...xs),y=Math.min(...ys);
  return {x,y,w:Math.max(...xs)-x,h:Math.max(...ys)-y,rotation:0};
 }
 // Rotate around the common center, or scale uniformly about the opposite corner.
 function transformSelection(d,dx,dy,e){
  const b=d.bounds,rotate=d.side==="rotate",left=d.side.includes("w"),top=d.side.includes("n");
  const x=b.x+(rotate?b.w/2:left?b.w:0),y=b.y+(rotate?b.h/2:top?b.h:0);
  const angle=(x,y)=>Math.atan2(y-d.cy,x-d.cx)*180/Math.PI;
  const step=e.shiftKey?15:1;
  const degrees=rotate?Math.round((angle(e.clientX,e.clientY)-angle(d.x,d.y))/step)*step:0;
  const radians=degrees*Math.PI/180,c=Math.cos(radians),s=Math.sin(radians);
  const factor=rotate?1:1+((left?-dx:dx)*b.w+(top?-dy:dy)*b.h)/(b.w*b.w+b.h*b.h);
  const changes=d.items.map(({start:a})=>{
   const u=(a.x+a.w/2-x)*factor,v=(a.y+a.h/2-y)*factor,w=a.w*factor,h=a.h*factor;
   const next={x:x+u*c-v*s-w/2,y:y+u*s+v*c-h/2,w,h,rotation:((a.rotation+degrees+1260)%360)-180};
   if(!rotate){
    for(const key of ["size","radius","border"])next[key]=a[key]*factor;
    next.motion={...a.motion,frames:a.motion.frames.map(f=>({...f,x:f.x*factor,y:f.y*factor}))};
   }
   return next;
  });
  if(changes.some(a=>Math.min(a.w,a.h)<8||Math.max(a.w,a.h,Math.abs(a.x),Math.abs(a.y))>7680))return;
  d.items.forEach(({item,start,node},i)=>{
   const next=changes[i];
   Object.assign(item,next);
   if(node)Object.assign(node.style,{left:next.x+(next.w-start.w)/2+"px",top:next.y+(next.h-start.h)/2+"px",transform:"rotate("+next.rotation+"deg) scale("+factor+")"});
  });
  selectionGeometry();
 }
 function alignMove(l,x,y,round,enabled){
  const group=drag?.moveBounds;
  const moving=group?snapBounds({...group,x:group.x+x-drag.original.x,y:group.y+y-drag.original.y}):snapBounds({...l,x,y});
  const best={x:null,y:null};
  if(enabled){
   const targets=doc.layers.filter(t=>t.id!==l.id&&!extras.has(t.id)&&t.visible&&t.opacity>0);
   targets.push({x:0,y:0,w:doc.width,h:doc.height});
   for(const target of targets){
    const fixed=snapBounds(target);
    for(const axis of ["x","y"]){
     for(const mark of fixed[axis])for(const point of moving[axis]){
      const delta=mark-point;
      if(Math.abs(delta)*scale<=6&&(!best[axis]||Math.abs(delta)<Math.abs(best[axis].delta)))best[axis]={mark,delta};
     }
    }
   }
  }
  for(const axis of ["x","y"]){
   const match=best[axis],value=axis==="x"?x:y;
   const mark=moving[axis][0];
   const next=match?value+match.delta:group||artFrames.has(l.id)?value+(round(mark)-mark):round(value);
   l[axis]=Math.max(-7680,Math.min(7680,next));
   if(match&&next===l[axis])stage.style.setProperty("--guide-"+axis,match.mark+"px");
   else stage.style.removeProperty("--guide-"+axis);
  }
  if(best.x||best.y){
   stage.style.setProperty("--guide-weight",1.5/scale+"px");
   stage.dataset.guides="true";
  }else delete stage.dataset.guides;
 }
 // Use the selected rectangle in its own axes, even on clear pixels of a
 // clipped polygon. Modifier clicks still reach overlapping layers.
 function selectedHit(e){
  if(!selectionBox||e.ctrlKey||e.shiftKey||e.metaKey||pointLayer||selectedPart||current()?.locked)return false;
  const l=extras.size?selectionBounds(selection()):artwork(current());
  if(!l)return false;
  const r=selectionBox.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
  const a=(l.rotation||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  return Math.abs(x*c+y*s)<=l.w*scale/2&&Math.abs(y*c-x*s)<=l.h*scale/2;
 }
 stage.onpointerdown=e=>{
  if(busy||mode!=="visual"||e.button!==0||drag||toolState.drawing)return;
  if(typeof stopMotion==="function")stopMotion();
  const resize=e.target.closest("[data-resize]"),hit=e.target.closest("[data-layer-id]"),id=resize?.dataset.resize||(selectedHit(e)?selected:hit?.dataset.layerId);
  if(!id){select(null);return}
  const l=doc.layers.find(item=>item.id===id);if(!l||!l.visible)return;
  if(!resize&&(e.shiftKey||e.ctrlKey||e.metaKey)){e.preventDefault();pickLayer(l,e);return}
  if(!resize&&extras.has(id)){extras.delete(id);extras.add(selected);select(id,"",true)}
  else if(!resize&&l.group&&!extras.size)pickLayer(l,e);
  const hitPart=hit?.dataset.layerId===id?e.target.closest("[data-suite-part]")?.dataset.suitePart:null;
  const clickPart=!resize&&id===selected&&partsOf(l).includes(hitPart)?hitPart:"";
  const previous={id:selected,part:selectedPart};
  // Select a new object immediately, but defer part selection until a stationary click ends.
  // This allows a press on ANY visible part to become a whole-component drag.
  if(id!==selected)pickLayer(l,e);
  e.preventDefault();
  if(l.locked){select(id,clickPart);return}
  const side=resize?.dataset.side||"se";
  const bounds=side==="rotate"?selectionBox.getBoundingClientRect():null;
  const peers=doc.layers.filter(t=>extras.has(t.id)).map(t=>({item:t,x:t.x,y:t.y}));
  if(peers.some(p=>p.item.locked))return;
  stage.setPointerCapture(e.pointerId);
  const items=peers.length&&resize?selection().map(item=>({item,start:{...item},node:[...stage.querySelectorAll(".suite-layer")].find(n=>n.dataset.layerId===item.id)})):null;
  drag={peers,items,moveBounds:peers.length&&!resize?selectionBounds(selection()):null,bounds:items&&selectionBounds(selection()),id,side,cx:bounds&&bounds.left+bounds.width/2,cy:bounds&&bounds.top+bounds.height/2,pointerId:e.pointerId,resize:!!resize,clickPart,previous,x:e.clientX,y:e.clientY,original:{...l},before:M.snapshot(doc),moved:false};
 };
 stage.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.pointerId)return;
  const l=doc.layers.find(item=>item.id===drag.id);if(!l||l.locked||!l.visible)return;
  const sx=e.clientX-drag.x,sy=e.clientY-drag.y;
  // Use screen pixels, not artboard units: the click/drag threshold stays the same at every zoom.
  if(!drag.moved&&Math.hypot(sx,sy)<3)return;
  if(!drag.moved){
   drag.moved=true;
   if(selected!==l.id||selectedPart)select(l.id);
   stage.dataset.dragging=drag.resize?"resize":"move";
   paintSelection();
  }
  const dx=sx/scale,dy=sy/scale,grid=el("suiteSnap").checked&&!e.altKey?Number(el("suiteGridStep").value):1,round=n=>Math.round(n/grid)*grid;
  if(drag.items)return transformSelection(drag,dx,dy,e);
  const o=drag.original,side=drag.side;
  if(side==="rotate"){
   const angle=(x,y)=>Math.atan2(y-drag.cy,x-drag.cx)*180/Math.PI;
   const step=e.shiftKey?15:1;
   const value=Math.round((o.rotation+angle(e.clientX,e.clientY)-angle(drag.x,drag.y))/step)*step;
   l.rotation=((value+900)%360)-180;
   const old=artwork(o),now=artwork({...o,rotation:l.rotation});
   l.x=o.x+old.x-now.x;l.y=o.y+old.y-now.y;
  }else if(drag.resize){
   const a=o.rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
   const u=side.includes("w")?-1:side.includes("e")?1:0,v=side.includes("n")?-1:side.includes("s")?1:0;
   const bound=n=>Math.max(8,Math.min(7680,n));
   // Align the dragged edge to the same origin as the guides, even for an off-grid start.
   const dimension=(start,size,dir,delta)=>{
    if(!dir)return size;
    if(o.rotation||grid===1)return bound(round(size+dir*delta));
    const edge=start+(dir>0?size:0);
    return bound(size+dir*(round(edge+delta)-edge));
   };
   const frame=artwork(o);
   const width=dimension(frame.x,frame.w,u,dx*c+dy*s);
   const height=dimension(frame.y,frame.h,v,dy*c-dx*s);
   l.w=u?bound(Math.round(o.w*width/frame.w)):o.w;
   l.h=v?bound(Math.round(o.h*height/frame.h)):o.h;
   if(u&&v&&(l.type==="text"?!e.shiftKey:e.shiftKey)){
    const ratio=(width*frame.w+height*frame.h)/(frame.w*frame.w+frame.h*frame.h);
    const factor=Math.max(8/Math.min(o.w,o.h),Math.min(7680/Math.max(o.w,o.h),ratio));
    l.w=Math.round(o.w*factor);l.h=Math.round(o.h*factor);
   }
   // Move the center in rotated local axes so the opposite grip stays fixed.
   const next=artwork({...o,w:l.w,h:l.h});
   const mx=u*(next.w-frame.w)/2,my=v*(next.h-frame.h)/2;
   l.x=o.x+frame.x-next.x+(frame.w-next.w)/2+mx*c-my*s;
   l.y=o.y+frame.y-next.y+(frame.h-next.h)/2+mx*s+my*c;
   if(l.type==="text"){
    const pct=n=>Math.max(1,Math.min(10000,Math.round(n*100)/100));
    l.stretchX=pct(o.stretchX*l.w/o.w);l.stretchY=pct(o.stretchY*l.h/o.h);
   }
  }
  else{
   alignMove(l,o.x+dx,o.y+dy,round,alignToggle.checked&&!e.altKey);
   if(drag.peers.length){
    const group=[o,...drag.peers];
    for(const axis of ["x","y"]){
     const coords=group.map(a=>a[axis]);
     const delta=Math.max(-7680-Math.min(...coords),Math.min(7680-Math.max(...coords),l[axis]-o[axis]));
     l[axis]=o[axis]+delta;
     for(const p of drag.peers)p.item[axis]=p[axis]+delta;
    }
    for(const p of drag.peers){
     const peer=[...stage.querySelectorAll(".suite-layer")].find(n=>n.dataset.layerId===p.item.id);
     if(peer)Object.assign(peer.style,{left:p.item.x+"px",top:p.item.y+"px"});
    }
   }
  }
  const node=[...stage.querySelectorAll(".suite-layer")].find(n=>n.dataset.layerId===l.id);if(node){
   Object.assign(node.style,{left:l.x+"px",top:l.y+"px",width:l.w+"px",height:l.h+"px",transform:"rotate("+l.rotation+"deg)"});
   if(drag.resize&&side!=="rotate")node.fitEffects?.(l.w,l.h,node.artBounds);
   if(l.type==="text"&&node.firstElementChild)node.firstElementChild.style.scale=l.stretchX/100+" "+l.stretchY/100;
  }
  selectionGeometry();
 };
 function finishDrag(e,cancel=false){
  if(!drag||e&&e.pointerId!==drag.pointerId)return;
  const d=drag;drag=null;delete stage.dataset.dragging;delete stage.dataset.guides;
  if(cancel){doc=M.restore(d.before);selected=d.previous.id;selectedPart=d.previous.part;paint();return}
  if(!d.moved){if(!extras.size)select(d.id,d.resize?"":d.clickPart);return}
  if(d.items)for(const {item} of d.items)Object.assign(item,M.normalizeLayer(item));
  if(!M.sameSnapshot(d.before,M.snapshot(doc))){pushUndo(d.before)}
  paint(d.side==="rotate"?"Layer rotated.":d.resize?"Layer resized.":"Layer moved.");
 }
 stage.onpointerup=e=>finishDrag(e);stage.onpointercancel=e=>finishDrag(e,true);stage.onlostpointercapture=e=>finishDrag(e,true);
 document.addEventListener("keydown",e=>{
  if(e.defaultPrevented||e.isComposing||!navigable()||busy||document.querySelector("dialog[open]"))return;
  if(pointDrag){if(e.key==="Escape")endPoint(true);return}
  if(pointLayer&&e.key==="Escape"){el("editNodes").click();return}
  if(toolState.drawing&&!typing(e.target)){
   if(e.key==="Escape"){e.preventDefault();if(toolState.gesture)clearStroke();else cancelDrawing();return}
   if(toolState.tool==="pathTool"&&toolState.gesture&&["Enter","Backspace"].includes(e.key)){
    e.preventDefault();if(e.key==="Enter")finishDrawing();else{toolState.pop();showStroke()}return;
   }
   if(toolState.gesture)return;
  }
  if(e.key==="Escape"){
   if(guidePanel.matches(":popover-open"))return;
   if(pan)endPan(true);
   else if(panTool)el("panTool").click();
   else if(isMessage())return;
   else if(drag){
    const id=drag.pointerId;finishDrag(null,true);
    if(stage.hasPointerCapture(id))stage.releasePointerCapture(id);
   }
   else if(testCanvas||motionPreview.length)stopMotion();
   else if(!typing(e.target))select(null);
   return;
  }
  if(drag||pan||typing(e.target)||e.altKey)return;
  const mod=e.ctrlKey||e.metaKey,key=e.key.toLowerCase();
  if(mod&&(key==="z"||key==="y")){
   e.preventDefault();historyCommand(key==="y"||e.shiftKey?"redo":"undo");return;
  }
  if(e.target.closest?.("input,select,textarea,[contenteditable],[role=separator]"))return;
  if(e.code==="Space"&&!mod){
   if(e.target.closest?.("button")&&!well.matches(":hover"))return;
   e.preventDefault();hand=true;handCursor();return;
  }
  const view={"+":"canvas-in","=":"canvas-in","-":"canvas-out","0":"canvas-fit","1":"canvas-actual","2":"canvas-all","3":"canvas-selection"}[key];
  if(view){e.preventDefault();zoom(view);return}
  if(isMessage())return;
  if(!mod&&!e.shiftKey&&["v","p","b"].includes(key)){e.preventDefault();beginDrawing({v:"selectTool",p:"pencil",b:"pathTool"}[key]);return}
  if(toolState.drawing)return;
  const action=StudioCommands.match(e);
  if(action){
   if(layerCommand(action.id))e.preventDefault();
   return;
  }
  const l=current();if(!l||l.locked||mod||selectedPart)return;
  const offset={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(offset){
   e.preventDefault();
   const step=e.shiftKey?10:1;
   const items=selection();
   if(items.some(t=>t.locked||Math.abs(t.x+offset[0]*step)>7680||Math.abs(t.y+offset[1]*step)>7680))return;
   change(()=>items.forEach(t=>{t.x+=offset[0]*step;t.y+=offset[1]*step}));
  }
 });
 function layerCommand(id){
  if(!navigable()||isMessage()||busy||drag||pan||toolState.gesture||pointDrag||typing(document.activeElement)||document.querySelector("dialog[open]"))return false;
  const action=StudioCommands.commands.find(c=>c.id===id);
  if(!action||id==="paste"&&!clipboard.length)return false;
  if(id==="rename"){
   const label=[...el("suiteLayers").querySelectorAll(".suiteLayerName")].find(b=>b.dataset.layerKey===selected);
   if(!label)return false;
   beginRename(current(),label);return true;
  }
  if(selectedPart&&["raise","lower","front","back"].includes(id))return false;
  const button=el(action.button);
  if(button.disabled)return false;
  button.click();return true;
 }
 function typing(target){
  return target?.isContentEditable||target?.matches?.("textarea,input:is([type=text],[type=number],[type=password],[type=search],[type=url],[type=email],:not([type]))");
 }
 function historyCommand(cmd){
  if(!navigable()||busy||drag||pan||toolState.gesture||pointDrag||typing(document.activeElement)||document.querySelector("dialog[open]"))return false;
  stepHistory(cmd==="undo");
  return true;
 }
 field.oninput=()=>{preview.srcdoc="<!doctype html>"+policy+field.value;actions();note("Unsaved custom-code edits.")};
 el("startThumbnail").onclick=()=>newOverlay("thumbnail");
 el("suiteNew").onclick=newOverlay;el("suiteOpen").onclick=open;el("suiteFile").onchange=async e=>{try{await importFile(e.target.files?.[0])}finally{e.target.value=""}};
 const fmt=el("suiteFormat");
 const fontDialog=el("suiteFontDialog"),fontSearch=el("suiteFontSearch"),fontList=el("suiteFontList");let fontTarget=null;
 function paintFonts(){const q=fontSearch.value.trim().toLowerCase(),all=window.studioFontFamilies?.()||[],matches=all.filter(n=>n.toLowerCase().includes(q));fontList.replaceChildren();el("suiteFontCount").textContent=matches.length+" of "+all.length+" available font families";for(const name of matches){const b=button(name,"alt suiteFontOption",()=>{if(!fontTarget||fontTarget.disabled)return;fontTarget.value=name;fontTarget.dispatchEvent(new Event("change",{bubbles:true}));fontDialog.close()},name);b.style.fontFamily=cssFontFamily(name);b.dataset.selected=String(name===fontTarget?.value);fontList.append(b)}}
 for(const b of document.querySelectorAll(".suiteFontBrowse"))b.onclick=async()=>{fontTarget=b.parentElement.querySelector("input");if(fontTarget.disabled||busy)return;fontSearch.value="";paintFonts();fontDialog.showModal();fontSearch.focus();await refreshFontFamilies();paintFonts()};
 fontSearch.oninput=paintFonts;el("suiteFontRefresh").onclick=async()=>{el("suiteFontCount").textContent="Reading installed fonts…";await refreshFontFamilies();paintFonts()};el("suiteFontClose").onclick=()=>fontDialog.close();
 const outputDialog=el("suiteExportDialog"),purpose=el("suitePurpose"),res=el("suiteResolution"),ow=el("suiteOutputWidth"),oh=el("suiteOutputHeight"),of=el("suiteOutputFit");
 // Each tab owns a document, a save target and its own undo history.
 const trigger=el("alertType"),client=el("alertClient"),seconds=el("alertSeconds"),editor=el("notificationEditor"),template=el("adTemplate");
 let notifications=false,other=null;
 function capture(){
  drafts.flush();
  return {doc,mode,selected,name,newDraft,undo,redo,baseline,savedFile,selectedPart,inspectorTab,layerView,multi:[...extras],
   raw:field.value,group:el("suitePropertyPage").value,timelineOpen:el("keyframeEditor").open,status:status.textContent,dirty:dirty()};
 }
 function switchDocument(on){
  if(busy||drag||pan)return false;
  cancelDrawing();
  if(notifications!==on){
   stopDesign();
   waitingForViewer=false;
   const previous=capture(),next=other;
   extras=new Set(next?.multi||[]);
   stopMotion();notifications=on;
   if(next){
    ({doc,mode,selected,name,newDraft,undo,redo,baseline,savedFile,selectedPart,inspectorTab,layerView}=next);
    field.value=next.raw;el("suitePropertyPage").value=next.group;
   }else{
    doc=M.normalize({...M.create(),collection:true,name:"Stream alerts"});mode="visual";selected=null;name="Stream alerts.html";
    newDraft=false;undo=[];redo=[];savedFile=null;selectedPart="";inspectorTab="properties";layerView=freshView();
    field.value="";el("suitePropertyPage").value="overview";baseline=snap();
   }
   el("keyframeEditor").open=!!next?.timelineOpen;
   other=previous;paint(next?.status||"Select an event to begin.");
  }
  syncNav();return true;
 }
 async function saveAll(){
  if(busy||drag)return false;
  if(parkedDirty()&&!await archive())return false;
  if(dirty()&&!await exportHTML("html",true))return false;
  if(!other?.dirty)return true;
  const home=notifications;switchDocument(!home);
  try{return await exportHTML("html",true)}finally{switchDocument(home)}
 }
 function discardAll(){
  if(busy||drag)return;
  parked.length=0;
  if(dirty())discard();
  if(other?.dirty){const home=notifications;switchDocument(!home);discard();switchDocument(home)}
 }
 const configured=()=>{
  const collection=notifications?doc:other?.doc;
  return collection?.alert?M.alertDesigns(collection):[];
 };
 let lastNotification=null,lastAd=null,waitingForViewer=false;
 function fillEvents(){
  const available=new Set(configured().map(d=>d.alert.type));
  const current=doc.alert?.type==="ad"?"":doc.alert?.type||"";
  const signature=[current,...available].join("|");
  if(trigger.dataset.events!==signature){
   trigger.dataset.events=signature;
   trigger.replaceChildren();
   if(!current)trigger.add(new Option("Choose an event…",""));
   for(const [type,[label]] of Object.entries(M.triggers)){
    if(type!=="ad")trigger.add(new Option((available.has(type)?"":"＋ ")+label,type));
   }
  }
  trigger.value=current;
 }
 function syncNav(){
  paintHistory();
  const message=activeWorkspace==="design",visual=activeWorkspace==="overlays"&&notifications;
  const tab=el("openAlerts");
  tab.setAttribute("aria-pressed",String(message||visual));
  if(message||visual)tab.setAttribute("aria-current","page");else tab.removeAttribute("aria-current");
  document.querySelector('[data-workspace="overlays"]').setAttribute("aria-pressed",String(!notifications&&activeWorkspace==="overlays"));
  if(!message&&!visual)return;
  if(message)stopDesign();
  lastNotification=message?"design":"notifications";
  const ads=message||(!waitingForViewer&&doc.alert?.type==="ad");
  if(ads)lastAd=lastNotification;
  const host=el(message?"marqueeToolbar":"alertBar"),tools=el("notificationTools");
  if(tools.parentNode!==host)host.prepend(tools);
  editor.value=ads?"ads":"alerts";
  template.parentNode.hidden=!ads;
  trigger.parentNode.hidden=ads;
  if(ads)template.value=message?"linked":current()?.marquee?.motion||"ad";
  else fillEvents();
 }
 function focusEvent(){
  extras.clear();
  selected=doc.layers.findLast(l=>l.type==="text"&&!l.locked)?.id||doc.layers.at(-1)?.id||null;
  selectedPart="";inspectorTab="properties";el("suitePropertyPage").value="overview";
  el("suitePropertiesPane").scrollTop=0;
 }
 function chooseEvent(type){
  if(busy||!notifications||!Object.hasOwn(M.triggers,type))return;
  cancelDrawing();
  waitingForViewer=false;
  const found=configured().find(d=>d.alert.type===type);
  if(found&&found.alert.type===doc.alert.type){paint();return}
  const replace=()=>{
   doc=M.activate(doc,type,found?.alert.seconds||6,doc.alert?.client||"");
   doc.collection=true;doc.name="Stream alerts";focusEvent();
  };
  if(found){
   const clean=!dirty();replace();if(clean)baseline=snap();
   paint("Editing "+M.triggers[type][0]+".");
  }else change(replace,"Added "+M.triggers[type][0]+". Pick a preset or customize the layers.");
 }
 function removeEvent(){
  if(busy||!doc.alert)return;
  cancelDrawing();
  const type=doc.alert.type;
  if(!confirm("Remove "+M.triggers[type][0]+" and its layers from this collection? You can undo this change."))return;
  change(()=>{
   const next=doc.variants[0];
   if(next){
    doc=M.activate(doc,next.alert.type,next.alert.seconds,doc.alert.client);
    doc.variants=doc.variants.filter(v=>v.alert.type!==type);
   }else{doc.alert=null;doc.layers=[];doc.variants=[]}
   doc.collection=true;focusEvent();
  },"Event removed. The saved file is unchanged until you save.");
 }
 let showComponents=false;
 function updateLibrary(){
  const presets=notifications&&!showComponents;
  el("assetTabs").hidden=!notifications;
  el("eventArt").setAttribute("aria-pressed",String(presets));
  el("layerArt").setAttribute("aria-pressed",String(!presets));
  el("alertLibrary").hidden=!presets;
  el("suiteLibraryAction").closest("label").hidden=notifications;
  el("suiteLibrarySection").hidden=presets;
  for(const node of [el("streamLibraryTitle"),category.closest(".suiteLibraryFilters"),el("suiteComponents")])node.hidden=presets;
 }
 el("eventArt").onclick=()=>{showComponents=false;updateLibrary()};
 el("layerArt").onclick=()=>{showComponents=true;updateLibrary();el("suiteLibrarySection").open=true};
 function eventControls(){
  syncNav();
  const empty=notifications&&(!doc.alert||waitingForViewer);
  el("alertBar").hidden=!notifications;
  el("designTemplate").hidden=notifications;el("suiteNew").hidden=notifications;el("startThumbnail").hidden=notifications;
  el("suiteMode").hidden=notifications;
  updateLibrary();
  el("suiteVisual").inert=empty;el("suiteTypeToolbar").inert=empty;
  el("suiteVisual").dataset.waiting=String(empty);
  el("suiteMotionPreview").disabled=busy||empty;
  el("collectionHeading").hidden=empty;
  el("eventFields").hidden=!notifications;
  for(const b of el("eventFields").querySelectorAll("[data-countdown]"))b.hidden=!current()?.marquee;

  el("openAlerts").disabled=editor.disabled=template.disabled=trigger.disabled=el("marqueeOpenHTML").disabled=busy;
  if(!notifications)return;
  const events=configured(),list=el("alertList");list.replaceChildren();
  for(const {alert} of events){
   if(empty)break;
   const item=button(M.triggers[alert.type][0],"alt",()=>chooseEvent(alert.type));
   item.setAttribute("aria-pressed",String(alert.type===doc.alert.type));item.disabled=busy;list.append(item);
  }
  seconds.value=doc.alert?.seconds||6;seconds.disabled=busy||empty;
  el("alertRemove").disabled=el("alertLink").disabled=busy||empty;
  el("alertLink").textContent=doc.alert?.client?"Twitch settings":"Connect Twitch";
  el("copyDesign").hidden=other?.mode!=="visual"||!other.doc.layers.length;
  el("copyDesign").disabled=busy||empty;
  for(const b of el("alertPresets").children)b.disabled=busy||empty;
  el("suiteDocumentName").textContent=!empty?M.triggers[doc.alert.type][0]:"Stream alerts";
  canvasLabel();
 }
 el("openAlerts").onclick=()=>switchWorkspace(lastNotification||(imported?"design":"notifications"));
 for(const input of document.querySelectorAll("select[data-ticker]")){
  const key=input.dataset.ticker;
  if(!["position","enterEffect","exitEffect"].includes(key))continue;
  for(const value of key==="position"?screenAnchors:transitionNames)
   input.add(new Option(value[0].toUpperCase()+value.slice(1).replace("-"," "),value));
 }
 for(const b of document.querySelectorAll("[data-mirror]"))b.onclick=()=>modifyArt(l=>{
  if(l.marquee)l.marquee[b.dataset.mirror]=!l.marquee[b.dataset.mirror];
 });
 for(const input of document.querySelectorAll("[data-ticker]"))input.onchange=()=>{
  const l=current();
  if(!l?.marquee||busy||!input.reportValidity())return;
  change(()=>{
   l.marquee[input.dataset.ticker]=["number","range"].includes(input.type)?+input.value:input.value;
   if(/^(enter|exit)/.test(input.dataset.ticker))l.marquee.syncTransitions=false;
  });
 };
 function messageLayer(c,material){
   return M.layer("text",{name:c.motion==="static"?"Ad message":"Scrolling marquee",
    x:0,y:0,w:doc.width,h:doc.height,text:c.message,material,fill:c.textColor,
    size:parseFloat(c.textSize),weight:c.textWeight,font:c.fx.font,slant:c.fx.slant,marquee:c});
 }
 el("messageToLayers").onclick=()=>{
  if(busy||drag||pan)return;
  const c=config(),material=messageMaterial(),existing=configured().find(d=>d.alert.type==="ad");
  if(existing?.layers.length>=100){note("Remove a layer from your ad before adding a message.");return}
  switchWorkspace("notifications");
  if(!notifications)return;
  change(()=>{
   waitingForViewer=false;
   if(!existing&&!doc.alert)M.resizeCanvas(doc,adSize.width,adSize.height);
   doc=M.activate(doc,"ad",existing?.alert.seconds||10,doc.alert?.client||"");
   if(!existing)doc.layers=[];
   doc.layers.push(messageLayer(c,material));doc.collection=true;doc.name="Stream alerts";focusEvent();
  },"Message copied into the ad event. Save HTML for one queued OBS source. Custom CSS stays with the original.");
 };
 el("marqueeOpenHTML").onclick=()=>el("linkSource").click();
 function showTemplate(type){
  if(busy||drag){syncNav();return}
  stopMotion();
  if(type==="linked"){switchWorkspace("design");return}
  switchWorkspace("notifications");
  if(!notifications)return;
  const existing=configured().find(d=>d.alert.type==="ad");
  if(type==="ad"){
   chooseEvent("ad");
   // Keep custom layers and select the artwork rather than erasing the ticker.
   const art=doc.layers.findLast(l=>!l.marquee);
   if(art)select(art.id);
   else if(doc.layers.length){
    const card=M.alertPreset("ad","orbit",doc.alert.seconds,doc.width,doc.height);
    if(card.length+doc.layers.length>100){note("Remove layers to make room for the card.");return}
    change(()=>{
     doc.layers.unshift(...card);
     selected=card.at(-1).id;selectedPart="";extras.clear();
    },"Ad artwork added behind the message.");
   }
   return;
  }
  const motion=type==="static"?"static":"scroll";
  if(existing){
   chooseEvent("ad");
   const ticker=current()?.marquee?current():doc.layers.findLast(l=>l.marquee);
   if(ticker){
    select(ticker.id);
    if(ticker.locked){note("Unlock this message to change its motion.");return}
    if(ticker.marquee.motion!==motion)change(()=>{ticker.marquee.motion=motion},"Message motion updated.");
    return;
   }
  }
  if(existing?.layers.length>=100){note("Remove a layer before adding a message.");syncNav();return}
  // Use the same editable layer as imported timed messages without copying linked credentials.
  const c={...config(),motion};
  change(()=>{
   waitingForViewer=false;
   if(!existing&&!doc.alert)M.resizeCanvas(doc,adSize.width,adSize.height);
   if(!existing){doc=M.activate(doc,"ad",c.seconds,doc.alert?.client||"");doc.layers=[]}
   doc.collection=true;doc.name="Stream alerts";
   doc.layers.push(messageLayer(c,messageMaterial()));
   focusEvent();
  },"Ad message added. Layer artwork above or below it, then test the ad.");
 }
 template.onchange=()=>showTemplate(template.value);
 editor.onchange=()=>{
  if(busy||drag){syncNav();return}
  if(editor.value==="ads"){
   if(lastAd==="design")showTemplate("linked");
   else if(configured().some(d=>d.alert.type==="ad")){switchWorkspace("notifications");chooseEvent("ad")}
   else showTemplate("scroll");
   return;
  }
  stopMotion();switchWorkspace("notifications");
  const viewer=configured().find(d=>d.alert.type!=="ad");
  if(viewer)chooseEvent(viewer.alert.type);
  else{
   // Keep a sole ad in the collection without adding a viewer event on navigation.
   waitingForViewer=!!doc.alert;
   paint("Choose an event from the Event dropdown.");
   trigger.focus();
  }
 };
 trigger.onchange=()=>{if(!busy&&!drag&&trigger.value)chooseEvent(trigger.value);else syncNav()};
 el("alertRemove").onclick=removeEvent;
 el("copyDesign").onclick=()=>{
  if(!doc.alert||!other?.doc.layers.length||busy)return;
  if(!confirm("Replace this event’s layers with a copy of your Design Studio canvas?"))return;
  change(()=>{
   const source=other.doc,k=Math.min(doc.width/source.width,doc.height/source.height);
   doc.layers=source.layers.map(l=>M.normalizeLayer({...l,x:l.x*k+(doc.width-source.width*k)/2,y:l.y*k+(doc.height-source.height*k)/2,w:l.w*k,h:l.h*k,size:l.size*k}));
   focusEvent();
  },"Copied layers. Your original design is unchanged.");
 };
 seconds.onchange=()=>{
  if(!doc.alert||busy)return;
  if(!seconds.checkValidity()){seconds.value=doc.alert.seconds;return}
  change(()=>{doc.alert.seconds=Number(seconds.value)},"Static and looping alert duration updated. Timed exits and keyframes determine their own end.");
 };
 const connection=el("alertConnection");
 el("alertLink").onclick=()=>{
  client.value=doc.alert?.client||imported?.client||el("client").value||"";
  const scopes=[...new Set(configured().map(d=>M.triggers[d.alert.type][2]).filter(Boolean))];
  el("alertScope").textContent=scopes.length?"Shared permissions · "+scopes.join(", "):"Live raids require a signed-in broadcaster.";
  connection.showModal();
 };
 el("alertsClose").onclick=()=>connection.close();
 el("applyConnection").onclick=()=>{
  const value=client.value.trim();
  client.setCustomValidity(value&&!/^[a-z0-9]{5,100}$/i.test(value)?"Enter a public Client ID or leave this blank.":"");
  if(!client.reportValidity())return;
  change(()=>{doc.alert.client=value;doc=M.normalize(doc)},"Save HTML to update the connection.");
  connection.close();
 };
 for(const [key,label,animation] of M.alertLooks){
  const b=button("","alt alertLook",()=>{
   if(!doc.alert||busy)return;
   const messages=doc.layers.filter(l=>l.marquee);
   const preset=M.alertPreset(doc.alert.type,key,doc.alert.seconds,doc.width,doc.height);
   if(messages.length+preset.length>100)return note("Remove layers to make room for this preset.");
   change(()=>{
    const prior=doc.layers;
    doc.layers=preset;
    for(const l of doc.layers.filter(a=>a.type==="text")){
     const existing=prior.find(a=>a.type==="text"&&a.name===l.name);
     if(existing)l.text=existing.text;
    }
    doc.layers.push(...messages);
    focusEvent();
   },label+" applied. Undo restores the previous layers.");
   if(doc.layers.length)el("suiteMotionPreview").click();
  });
  const sample=document.createElement("div");sample.className="alertMini";
  const mini=document.createElement("div");
  const example=M.create("alert-follow");example.layers=M.alertPreset("follow",key);
  if(key==="clear")sample.textContent="＋";
  else{
   renderOverlayDocument(mini,eventDesign(example,alertSample("follow")),true);
   sample.append(mini);
  }
  const title=document.createElement("span");title.textContent=label;
  const subtitle=document.createElement("small");subtitle.textContent=animation;
  b.dataset.look=key;b.append(sample,title,subtitle);b.title="Replace event layers · "+label+" · "+animation;el("alertPresets").append(b);
 }
 for(const token of ["user","channel","amount","message","remaining","duration"]){
  el("eventFields").append(button("{"+token+"}","alt",()=>{
   const input=el("layerText");
   if(!current()||input.disabled)return;
   input.setRangeText("{"+token+"}",input.selectionStart,input.selectionEnd,"end");
   input.dispatchEvent(new Event("input"));input.dispatchEvent(new Event("change"));input.focus();
  },"Insert "+token));
  if(["remaining","duration"].includes(token))el("eventFields").lastElementChild.dataset.countdown="true";
 }
 function openTimeline(){
  if(busy||!doc.layers.length)return;
  if(toolState.drawing)cancelDrawing();
  el("keyframeEditor").open=true;el("animateLayer").setAttribute("aria-expanded","true");
  paintFrames(current());fit();
 }
 el("animateLayer").onclick=openTimeline;
 el("openTimeline").onclick=openTimeline;
 let projectFolder=null;
 try{projectFolder=JSON.parse(localStorage.getItem("studio.designFolder")||"null")}catch{}
 const folders=el("projectFolderDialog"),folderList=el("folderItems");
 // Inactive scenes keep their own undo stack, selection, file handle and view.
 const parked=[],project=createSceneProject(M);
 const parkedDirty=()=>parked.some(s=>s.dirty);
 function documents(){
  return [doc,...parked.map(s=>s.doc),...(other?.mode==="visual"?[other.doc]:[])];
 }
 function stateFor(d){
  return {doc:d,mode:"visual",selected:null,name:d.name+".html",newDraft:true,undo:[],redo:[],
   baseline:documentSnapshot("visual",d),savedFile:null,selectedPart:"",inspectorTab:"properties",
   layerView:freshView(),raw:"",group:"overview",timelineOpen:false,status:"Unpublished scene.",dirty:true};
 }
 function loadState(state){
  stage.mediaScope=null;stopDesign();stopMotion();cancelDrawing();extras.clear();pointLayer=null;waitingForViewer=false;
  ({doc,mode,selected,name,newDraft,undo,redo,baseline,savedFile,selectedPart,inspectorTab,layerView}=state);
  extras=new Set(state.multi||[]);
  field.value=state.raw;el("suitePropertyPage").value=state.group;el("keyframeEditor").open=!!state.timelineOpen;
  paint(state.status);syncNav();
 }
 function sceneControls(){
  const list=el("sceneList");list.replaceChildren();
  el("sceneManager").hidden=notifications||mode!=="visual";
  el("sceneName").value=doc.name;
  for(const state of parked){
   list.append(button(state.doc.name+(state.dirty?" •":""),"alt",()=>{
    if(busy||drag||notifications)return;
    parked.splice(parked.indexOf(state),1,capture());folders.close();loadState(state);
   }));
  }
 }
 for(const [id,linked] of [["copyScene",false],["linkScene",true]]){
  el(id).onclick=()=>{
   if(busy||notifications||mode!=="visual"||parked.length>=23){el("archiveNote").textContent="Up to 24 visual scenes.";return}
   const state=capture(),next=project.duplicate(doc,linked);
   parked.push(state);folders.close();loadState(stateFor(next));queueRecovery();
   note(linked?"Scene linked. Edit a property to override its category. Placement stays independent.":"Independent scene copy created.");
  };
 }
 el("sceneName").onchange=e=>{
  if(!notifications&&e.target.value.trim())change(()=>doc.name=e.target.value.trim().slice(0,120));
 };
 el("addScene").onclick=()=>{
  if(busy||notifications||mode!=="visual"||parked.length>=23){el("archiveNote").textContent="Up to 24 visual scenes.";return}
  const next=M.create(el("sceneTemplate").value);
  next.name=el("sceneTemplate").selectedOptions[0].textContent+" "+(parked.length+2);
  parked.push(capture());folders.close();loadState(stateFor(next));
 };
 const recovery=el("autoRecovery"),recoveryStatus=el("recoveryStatus");
 recovery.checked=localStorage.getItem("studio.recovery")==="yes";
 el("recoveryTools").hidden=!window.studioDesktop?.recovery;
 let recoveryTimer,recovering=false;
 function packWorkspace(includeShelf=false){
  if(mode!=="visual"||other&&other.mode!=="visual")throw Error("Save Custom HTML separately and switch to visual mode first.");
  const design=notifications?other?.doc:doc,events=notifications?doc:other?.doc;
  return project.projectPack([design||M.create(),...parked.map(s=>s.doc)],events,["design","alerts"].map(key=>localStorage.getItem("studio.obs.target."+key)),includeShelf?JSON.parse(localStorage.getItem(shelfKey)||"[]"):[]);
 }
 function queueRecovery(){
  clearTimeout(recoveryTimer);
  if(!recovery.checked||!window.studioDesktop?.recovery)return;
  recoveryTimer=setTimeout(async()=>{
   if(busy||drag||pan||pointDrag||toolState.gesture||recovering)return queueRecovery();
   if(!dirty()&&!parkedDirty()&&!other?.dirty)return;
   recovering=true;
   try{
    await window.studioDesktop.recovery("store",packWorkspace());
    recoveryStatus.textContent="Recovery copy saved at "+new Date().toLocaleTimeString();
   }catch(e){recoveryStatus.textContent="Recovery skipped. "+e.message;note(recoveryStatus.textContent)}
   finally{recovering=false}
  },5000);
 }
 recovery.onchange=()=>{
  localStorage.setItem("studio.recovery",recovery.checked?"yes":"no");
  queueRecovery();
 };
 el("recoverScene").onclick=()=>archive(true,true);
 el("clearRecovery").onclick=async()=>{
  if(!confirm("Delete both local recovery copies? Published files and manual backups stay unchanged."))return;
  clearTimeout(recoveryTimer);
  try{await window.studioDesktop.recovery("clear");recoveryStatus.textContent="Local recovery copies cleared."}
  catch(e){recoveryStatus.textContent=e.message}
 };
 async function readRecovery(){
  let reason="No local recovery copies found.";
  for(const key of ["latest","previous"]){
   try{
    const text=await window.studioDesktop.recovery(key);
    if(!text)continue;
    const result=project.projectRead(text);
    if(key==="previous")result.fallback=true;
    return result;
   }catch(e){reason=e.message}
  }
  throw Error(reason);
 }
 async function archive(restore=false,local=false){
  if(busy||drag)return false;
  const msg=el("archiveNote");
  busy=true;
  try{
   if(!restore){
    const text=packWorkspace(el("archiveAssets").checked);
    const saved=await window.studioDesktop.workspaceArchive(text);
    if(saved){
     for(const state of parked)state.dirty=false;
     msg.textContent="Project backed up. Publish each scene separately to update OBS.";
    }
    return !!saved;
   }
   const text=local?null:await window.studioDesktop.workspaceArchive();
   if(!local&&!text)return false;
   const {scenes,collection,report,fallback,assets:restoredAssets}=local?await readRecovery():project.projectRead(text);
   await refreshFontFamilies();
   const installed=window.studioFontFamilies?.()||[];
   const missing=report.fonts.filter(font=>!installed.some(name=>name.toLowerCase()===font.toLowerCase()));
   const warnings=[report.legacy?"Earlier backup without an integrity check.":"",fallback?"Latest draft unavailable. Using previous recovery copy.":"",report.unresolved.length?"Unresolved links will keep their last appearance.":"",missing.length?"Verify fonts — "+missing.join(", "):"",report.targets.length?"Previous OBS targets — "+report.targets.join(", "):""].filter(Boolean);
   if(!confirm(["Restore "+scenes.length+" design scene(s) and "+(collection?.alert?1+collection.variants.length:0)+" event(s)?",...warnings,"This replaces all open visual scenes and events. Reconnect Twitch and remap OBS sources before publishing."].join("\n")))return false;
   if(restoredAssets.length&&confirm("Merge "+restoredAssets.length+" saved entries into My assets? Cancel keeps your shelf unchanged.")){
    const existing=JSON.parse(localStorage.getItem(shelfKey)||"[]");
    const seen=new Set(existing.map(item=>JSON.stringify(item)));
    const merged=[...existing,...restoredAssets.filter(item=>!seen.has(JSON.stringify(item)))];
    project.cleanShelf(merged);
    localStorage.setItem(shelfKey,JSON.stringify(merged));
   }
   clearTimeout(recoveryTimer);
   const states=scenes.map(stateFor),events=collection?stateFor(collection):null;
   if(notifications){busy=false;switchWorkspace("overlays");busy=true}
   other=events;parked.splice(0,parked.length,...states.slice(1));folders.close();
   busy=false;loadState(states[0]);note("Restored. Check fonts, reconnect Twitch and choose OBS sources before publishing.");
   return true;
  }catch(e){msg.textContent=e.message;note(e.message);return false}
  finally{busy=false;actions();if(restore)paintInspector()}
 }
 const imports=el("chooseScenes"),importList=el("importSceneList");
 let candidates=[];
 function clearImports(){imports.hidden=true;candidates=[];importList.replaceChildren()}
 folders.addEventListener("close",clearImports);
 el("cancelScenes").onclick=clearImports;
 el("importScenes").onclick=async()=>{
  if(busy)return;
  clearImports();
  const msg=el("archiveNote");
  if(notifications||mode!=="visual"){msg.textContent="Open Design Studio to import scenes.";return}
  busy=true;
  try{
   const text=await window.studioDesktop.workspaceArchive();
   if(!text||!folders.open)return;
   const {scenes,report}=project.projectRead(text);
   candidates=scenes;imports.hidden=false;
   for(const scene of scenes){
    const row=document.createElement("label"),check=document.createElement("input");
    check.type="checkbox";row.append(check,scene.name+" · "+scene.width+" × "+scene.height);importList.append(row);
   }
   msg.textContent=report.unresolved.length?"Unresolved links keep their last saved appearance.":"Choose the designs to import.";
  }catch(e){msg.textContent=e.message}finally{busy=false}
 };
 el("insertScenes").onclick=()=>{
  const chosen=candidates.filter((_,i)=>importList.children[i].firstChild.checked);
  if(!chosen.length||parked.length+chosen.length>=24){el("archiveNote").textContent="Choose at least one scene, up to 24 scenes total.";return}
  parked.push(...chosen.map(d=>stateFor(project.duplicate(d,false))));
  clearImports();sceneControls();queueRecovery();el("sceneManager").open=true;
  el("archiveNote").textContent="Added "+chosen.length+" independent scene(s). Back up the project to keep them together.";
 };
 el("archiveSave").onclick=()=>archive();
 el("archiveLoad").onclick=()=>archive(true);
 const linksMenu=el("sharedSource"),families=el("sharedFields");
 let available=[];
 function showLinks(){
  const target=current();
  const docs=documents(),graph=project.index(docs);
  const broken=project.brokenLinks(graph,doc),repairs=el("repairLinks");
  repairs.hidden=!broken.length;
  repairs.replaceChildren(...broken.map(item=>button("Repair "+item.name,"alt",()=>{
   select(item.id);showLinks();el("sharingDetails").open=true;linksMenu.focus();
  })));
  const repair=broken.includes(target);
  available=graph.items.filter(({l})=>l!==target);
  linksMenu.replaceChildren(...available.map(({d,l,event},i)=>new Option(d.name+" / "+(event?event+" / ":"")+l.name,i)));
  const link=target?.inherit;
  const match=available.findIndex(({l})=>l===graph.find(link));
  if(repair){
   linksMenu.prepend(new Option("Choose replacement…",""));linksMenu.selectedIndex=0;
  }else if(match>=0)linksMenu.selectedIndex=match;
  const selectedKeys=link?link.keys:M.linkKeys(target?.type).filter(k=>!["content","motion","drawing"].includes(k));
  function paintSharedFields(keys){
   const source=linksMenu.value===""?null:available[Number(linksMenu.value)]?.l;
   const options=new Set([...M.linkKeys(target?.type),...M.linkKeys(source?.type)]);
   families.replaceChildren();
   for(const k of options){
    const label=document.createElement("label"),box=document.createElement("input");
    box.type="checkbox";box.value=k;box.checked=keys.includes(k);
    label.append(box,k.startsWith("part:")?(partNames[k.slice(5)]||k.slice(5))+" appearance":k==="drawing"?"Drawing strokes":k);
    families.append(label);
   }
  }
  paintSharedFields(selectedKeys);
  linksMenu.onchange=()=>paintSharedFields([...families.querySelectorAll("input:checked")].map(b=>b.value));
  el("linkApply").disabled=!target||!available.length;
  el("linkRemove").disabled=!link;
  el("linkCopy").disabled=!available.length||doc.layers.length>=100;
  el("linkApply").textContent=repair?"Repair link":"Link selected";
  el("linkHint").textContent=repair?"Source unavailable or drawing exceeds the project limit. Keeping the last appearance. Reduce drawing detail, unlink or choose another source.":"Edit a linked property to make its category local. Each part’s appearance is independent; position, size, part visibility and opacity stay local.";
 }
 function connectLayer(copy){
  const source=linksMenu.value===""?null:available[Number(linksMenu.value)],keys=[...families.querySelectorAll("input:checked")].map(b=>b.value);
  if(!source||!keys.length){assetNote.textContent="Select a source and properties to share.";return}
  const {d,l}=source;
  const target=copy?M.layer(l.type,{...l,id:undefined,group:undefined,parents:undefined,locked:false,x:l.x+24,y:l.y+24}):current();
  if(!target)return;
  if(keys.some(key=>!project.canShare(target,l,key))){assetNote.textContent="Content, drawing strokes and component appearance need matching layer types and parts.";return}
  if(!project.canLink(documents(),target,l)){
   assetNote.textContent="Choose a different source to avoid a circular link.";return;
  }
  if((copy||keys.includes("drawing"))&&!project.canFitDrawing(doc,target,keys.includes("drawing")?l:target)){assetNote.textContent="Linked drawing would exceed the project point limit. Reduce drawing detail or create a separate scene.";return}
  try{if(copy&&new Blob([exportVisualOverlay({...doc,layers:[...doc.layers,target]})]).size>limit){assetNote.textContent="Copy exceeds 128 MiB.";return}}catch(e){assetNote.textContent="Cannot copy this layer: "+e.message;return}
  shelf.close();
  change(()=>{
   if(copy)doc.layers.push(target);
   selected=target.id;extras.clear();selectedPart="";project.relink(target);
   target.inherit={scene:d.sourceId,layer:l.id,...(source.event?{event:source.event}:{}),keys};
  },"Linked properties updated.");
 }
 el("linkCopy").onclick=()=>connectLayer(true);
 el("linkApply").onclick=()=>connectLayer(false);
 el("linkRemove").onclick=()=>{shelf.close();change(()=>delete current().inherit,"Layer independent.")};
 async function showFolder(){
  sceneControls();
  if(!folders.open)folders.showModal();
  folderList.replaceChildren();
  const folder=projectFolder;
  el("folderLocation").textContent=folder?.path||"Default export folder";
  try{
   const files=await window.studioDesktop.list((folder||await window.studioDesktop.defaultFolder()).id);
   if(projectFolder!==folder)return;
   for(const file of files.sort((a,b)=>a.name.localeCompare(b.name))){
    folderList.append(button(file.name,"alt",async()=>{
     if(busy||picking)return;
     picking=true;const original=doc,workspace=activeWorkspace;
     try{
      const {text,id}=await window.studioDesktop.readDesign(file.id);
      if(original!==doc||workspace!==activeWorkspace||!folders.open||projectFolder!==folder)return;
      if(!M.readVisual(text))throw Error("Choose a visual design. Open saved ad messages through Settings → Overlay file.");
      folders.close();await importFile(new File([text],file.name,{type:"text/html"}),id);
     }catch(e){el("folderLocation").textContent=e.message}
     finally{picking=false;if(el("finishDialog").open)paintFinishDialog()}
    }));
   }
   if(!files.length)folderList.textContent="No HTML designs yet.";
  }catch(e){el("folderLocation").textContent=e.message}
 }
 el("folderOpen").hidden=!window.studioDesktop;
 el("folderOpen").onclick=showFolder;el("folderClose").onclick=()=>folders.close();
 el("folderChoose").onclick=async()=>{
  try{
   const folder=await window.studioDesktop.pick("directory",projectFolder?.id);
   if(folder){projectFolder=folder;localStorage.setItem("studio.designFolder",JSON.stringify(folder));await showFolder()}
  }catch(e){el("folderLocation").textContent=e.message}
 };
 el("folderReset").onclick=()=>{projectFolder=null;localStorage.removeItem("studio.designFolder");void showFolder()};

 const frameInputs=[...document.querySelectorAll("[data-frame]")];
 let frameLayer=null,playingTrack=0,contentDuration=0;
 function pauseTrack(){
  const wasPlaying=!!playingTrack;cancelAnimationFrame(playingTrack);playingTrack=0;el("posePlay").textContent="Play";
  if(wasPlaying)loadPoseAt(+el("motionTime").value);
 }
 for(const b of el("posePresets").children)b.onclick=()=>{
  const l=current();if(!l||busy||l.locked||selectedPart)return;
  if(l.motion.frames.length&&!confirm("Replace keyframes on "+l.name+"? You can undo this change."))return;
  const frames={slide:[{time:0,x:-Math.min(360,doc.width*.25),opacity:0},{time:.8}],
   pop:[{time:0,scale:30,opacity:0},{time:.38,scale:115},{time:.6}],
   rise:[{time:0,y:140,opacity:0},{time:.65}],
   bounce:[{time:0,y:-180,opacity:0},{time:.36},{time:.57,y:-46},{time:.75},{time:.86,y:-12},{time:1}],
   swing:[{time:0,angle:-24,opacity:0},{time:.3,angle:14},{time:.58,angle:-7},{time:.8,angle:3},{time:1}],
   turn:[{time:0,angle:-360,scale:60},{time:1}]}[b.dataset.pose];
  change(()=>{l.motion=M.normalizeMotion({...l.motion,easing:"ease-out",frames})},"Motion applied. Drag diamonds to retime.");
  loadFrame(l.motion.frames[0]);el("motionTime").value=0;el("posePlay").click();
 };
 for(const [id,direction] of [["poseBack",-1],["poseNext",1]])el(id).onclick=()=>{
  pauseTrack();const l=current(),frames=l?.motion.frames;if(!frames?.length)return;
  const here=Number(el("motionTime").value);
  const f=direction<0?frames.findLast(f=>f.time<here)||frames[0]:frames.find(f=>f.time>here)||frames.at(-1);
  loadFrame(f);seekMotion(f.time);
 };
 const previewRate=el("previewRate");
 const storedRate=localStorage.getItem("studio.previewFps");
 if([...previewRate.options].some(o=>o.value===storedRate))previewRate.value=storedRate;
 previewRate.onchange=()=>localStorage.setItem("studio.previewFps",previewRate.value);
 for(const [key,delta] of [["frameNext",1],["framePrevious",-1]])el(key).onclick=()=>{
  pauseTrack();
  const slider=el("motionTime");
  const time=M.stepFrame(+slider.value,+previewRate.value,delta,+slider.max);
  loadPoseAt(time);seekMotion(time);
  el("motionReadout").textContent=time.toFixed(4)+" s · "+Math.floor(time*previewRate.value+1e-7)+"f";
 };
 // Rehearsal ranges belong to a view, never the published animation.
 const workRanges=new Map();
 const workKey=()=>project.layerKey(doc.sourceId,"",doc.alert?.type);
 const timelineKey=l=>project.layerKey(doc.sourceId,l?.id||"",doc.alert?.type);
 function updateWorkRange(){
  const slider=el("motionTime"),key=workKey(),duration=+slider.max;
  const stored=workRanges.get(key),fullEnd=Math.min(duration,contentDuration||duration);
  const {start,end}=stored&&stored.start<stored.end&&stored.end<=duration?M.previewRange(stored,duration):{start:0,end:fullEnd};
  el("workTime").textContent=stored&&(start||end!==fullEnd)?start.toFixed(4)+"–"+end.toFixed(4)+" s":"Full";
  return {start,end};
 }
 for(const id of ["workIn","workOut","workClear"])el(id).onclick=()=>{
  pauseTrack();
  const key=workKey(),t=M.poseTime(el("motionTime").value),range=updateWorkRange();
  if(id==="workClear")workRanges.delete(key);
  else{
   if(id==="workIn")range.start=t;else range.end=t;
   if(range.start>=range.end){el("workTime").textContent="Set in before out";return}
   workRanges.set(key,range);
  }
  updateWorkRange();
 };
 el("posePlay").onclick=()=>{
  if(playingTrack)return pauseTrack();
  const slider=el("motionTime"),{start:low,end}=updateWorkRange();if(!end||busy||drag||el("motionScrub").hidden)return;
  const start=+slider.value>=end||+slider.value<low?low:+slider.value;
  loadPoseAt(start);seekMotion(start);const epoch=performance.now();el("posePlay").textContent="Pause";
  function play(now){
   const elapsed=start+Math.max(0,now-epoch)/1000;
   const t=el("workLoop").checked?low+(elapsed-low)%(end-low):Math.min(end,elapsed);
   seekMotion(t);frameInputs[0].value=M.poseTime(t);
   if(t<end)playingTrack=requestAnimationFrame(play);else pauseTrack();
  }
  playingTrack=requestAnimationFrame(play);
 };
 function loadFrame(f){
  el("poseEase").value=f?.ease||"";
  for(const input of frameInputs)input.value=f?.[input.dataset.frame]??input.defaultValue;
 }
 function loadPoseAt(time){
  const l=current();
  loadFrame(StudioTimeline.sample(l?.motion,time));
  updateTimelineStatus(time);
 }
 function updateTimelineStatus(time){
  const l=current(),existing=l?.motion.frames.some(f=>f.time===M.poseTime(time));
  el("timelineSelected").textContent=l?l.name+(l.locked?" · locked":""):"Select a layer";
  el("timelineStatus").textContent=!l?"Choose a layer track to edit its poses.":l.locked?"Layer locked · playback is still available.":existing?"Keyframe at this time · edit or delete.":"No keyframe at this time · set the displayed pose to add one.";
  el("setFrame").textContent=existing?"Update keyframe":"Set keyframe";
 }
 function timelineCursor(time){
  const lane=el("layerTimeline"),end=+el("motionTime").max||1;
  lane.style.setProperty("--playhead",Math.max(0,Math.min(100,time/end*100))+"%");
  for(const mark of lane.querySelectorAll(".poseMark"))mark.setAttribute("aria-current",String(mark.dataset.layer===selected&&Number(mark.dataset.time)===M.poseTime(time)));
 }
 function selectPose(layer,f){
  select(layer.id);loadFrame(f);el("keyframeEditor").open=true;
  seekMotion(f.time);updateTimelineStatus(f.time);
 }
 function drawTimeline(duration){
  const timeline=el("layerTimeline"),scroll=timeline.scrollTop;timeline.replaceChildren();
  const ruler=document.createElement("div"),label=document.createElement("span"),line=document.createElement("div");
  ruler.className="timelineRuler";label.textContent="Layers";line.className="timelineLine";line.title="Click to seek";
  ruler.append(label,line);timeline.append(ruler);
  for(const t of StudioTimeline.ticks(duration)){
   const tick=document.createElement("span");tick.className="timeTick";tick.style.left=t/duration*100+"%";tick.textContent=t+"s";line.append(tick);
  }
  const timeAt=(lane,e)=>{const r=lane.getBoundingClientRect();return r.width?M.timelineTime(duration*(e.clientX-r.left)/r.width,+previewRate.value,duration):0};
  line.onclick=e=>{if(busy)return;pauseTrack();const t=timeAt(line,e);loadPoseAt(t);seekMotion(t)};
  for(const l of [...doc.layers].reverse()){
   const row=document.createElement("div"),lane=document.createElement("div");
   row.className="animationRow";row.dataset.active=String(l===current());row.dataset.hidden=String(!l.visible);lane.className="animationLane";
   const name=button(l.name,"alt",()=>{const t=+el("motionTime").value;select(l.id);loadPoseAt(t);seekMotion(t)},l.name+(l.locked?" · Locked":""));
   name.setAttribute("aria-pressed",String(l===current()));
   row.append(name,lane);timeline.append(row);
   lane.onclick=e=>{
    if(e.target!==lane||busy)return;
    const time=timeAt(lane,e);pauseTrack();select(l.id);loadPoseAt(time);seekMotion(time);
   };
   for(const f of l.motion.frames){
    const mark=button("","poseMark",e=>{if(l.locked||!e.detail)selectPose(l,f)},l.name+" · "+f.time+"s"+(l.locked?" · Locked":" · Drag to change time"));
    mark.setAttribute("aria-label",mark.title);
    mark.disabled=busy;mark.dataset.locked=String(l.locked);mark.dataset.layer=l.id;mark.dataset.time=String(f.time);
    const end=Math.max(.01,duration);
    mark.style.left=f.time/end*100+"%";lane.append(mark);
    mark.onpointerdown=e=>{
     if(e.button!==0||l.locked)return;
     const start=e.clientX,w=lane.getBoundingClientRect().width;
     if(!w)return;
     const identity=timelineKey(l);
     let time=f.time;
     mark.setPointerCapture(e.pointerId);
     mark.onpointermove=ev=>{
      if(ev.pointerId!==e.pointerId)return;
      const delta=(ev.clientX-start)*end/w;
      time=delta===0?f.time:M.timelineTime(f.time+delta,+previewRate.value,end);
      mark.style.left=time/end*100+"%";mark.title=time+"s";el("motionReadout").textContent=time.toFixed(2)+" s";
     };
     const cancel=()=>{
      mark.onpointermove=mark.onpointerup=mark.onpointercancel=mark.onlostpointercapture=null;
      mark.style.left=f.time/end*100+"%";mark.title=l.name+" · "+f.time+"s · Drag to change time";
      el("motionReadout").textContent=Number(el("motionTime").value).toFixed(2)+" s";
     };
     mark.onpointercancel=mark.onlostpointercapture=ev=>{if(ev.pointerId===e.pointerId)cancel()};
     mark.onpointerup=ev=>{
      if(ev.pointerId!==e.pointerId)return;
      cancel();
      if(identity!==timelineKey(l)||!doc.layers.includes(l)||busy||l.locked)return;
      if(l.motion.frames.some(k=>k!==f&&k.time===time)){note("That time already has a keyframe.");paintFrames(current());return}
      if(time!==f.time)change(()=>{f.time=time;l.motion.frames.sort((a,b)=>a.time-b.time)},"Keyframe moved.");
      selectPose(l,f);
     };
    };
   }
  }
  timeline.scrollTop=scroll;timelineCursor(+el("motionTime").value);
 }
 let motionCopy=null;
 el("copyMotion").onclick=()=>{
  const l=current();if(!l||busy||selectedPart)return;
  motionCopy=structuredClone(l.motion);
  paintFrames(l);note("Motion copied. Select one or more layers and choose Paste motion.");
 };
 el("pasteMotion").onclick=()=>{
  const items=selection();
  if(!motionCopy||busy||selectedPart||!items.length||items.some(l=>l.locked||l.marquee))return;
  change(()=>{for(const item of items)item.motion=structuredClone(motionCopy)},"Motion applied to "+items.length+" layer(s).");
  loadFrame(current().motion.frames[0]);
 };
 el("duplicatePose").onclick=()=>{
  const l=current(),frames=l?.motion.frames;if(!frames?.length||l.locked||busy)return;
  const f=frames.find(k=>k.time===+frameInputs[0].value)||frames.at(-1);
  const time=M.poseTime(f.time+1);
  if(time>60||frames.some(k=>k.time===time)||frames.length>=60)return note("Choose a free time under 60 seconds.");
  loadFrame({...f,time});editFrame(false);
 };
 el("reversePoses").onclick=()=>{
  const l=current(),frames=l?.motion.frames;if(!frames?.length||l.locked||busy)return;
  const total=frames[0].time+frames.at(-1).time;
  change(()=>{
   l.motion=M.normalizeMotion({...l.motion,frames:frames.map(f=>({...f,time:total-f.time}))});
   loadFrame(l.motion.frames[0]);
  },"Keyframe order reversed.");
 };
 // Record movement against the original layer pose without editing its base position.
 el("capturePose").onclick=()=>{
  const l=current();if(!l||l.locked||busy||extras.size||drag||pan)return;
  if(panTool)el("panTool").click();
  if(toolState.drawing)cancelDrawing();
  const time=+frameInputs[0].value;
  if(time<0||time>60||!frameInputs[0].reportValidity())return;
  if(!l.motion.frames.some(f=>f.time===time)&&l.motion.frames.length>=60)return note("Use up to 60 keyframes per layer.");
  const pose={ease:el("poseEase").value,...Object.fromEntries(frameInputs.map(input=>[input.dataset.frame,+input.value]))};
  stopMotion();loadFrame(pose);
  const preview=structuredClone(eventDesign(doc,alertSample(doc.alert?.type)));
  const item=preview.layers.find(a=>a.id===l.id);
  item.motion=M.normalizeMotion({kind:"static"});
  item.x+=pose.x;item.y+=pose.y;item.rotation+=pose.angle;item.opacity*=pose.opacity/100;
  previewSurface();renderOverlayDocument(testCanvas,preview,true);
  const node=[...testCanvas.querySelectorAll(".suite-layer")].find(a=>a.dataset.layerId===l.id);
  node.style.scale=String(pose.scale/100);node.style.outline=2/scale+"px solid #85f1d6";
  testCanvas.dataset.record="true";testCanvas.style.cursor="move";testCanvas.onclick=null;
  testCanvas.onpointerdown=e=>{
   if(e.button!==0)return;
   const surface=testCanvas;
   surface.setPointerCapture(e.pointerId);
   const move=ev=>{
    if(ev.pointerId!==e.pointerId)return;
    const dx=Math.round((ev.clientX-e.clientX)/scale),dy=Math.round((ev.clientY-e.clientY)/scale);
    const x=Math.max(-7680,Math.min(7680,pose.x+dx)),y=Math.max(-4320,Math.min(4320,pose.y+dy));
    node.style.left=l.x+x+"px";node.style.top=l.y+y+"px";loadFrame({...pose,x,y});
   };
   surface.onpointermove=move;
   const end=()=>{surface.onpointermove=surface.onpointercancel=surface.onlostpointercapture=surface.onpointerup=null};
   surface.onpointercancel=surface.onlostpointercapture=ev=>{if(ev.pointerId===e.pointerId){end();loadFrame(pose);stopMotion()}};
   surface.onpointerup=ev=>{if(ev.pointerId!==e.pointerId)return;move(ev);end();stopMotion();editFrame(false)};
  };
  well.focus({preventScroll:true});note("Drag anywhere on the canvas to record the selected layer at "+time+"s. Esc cancels.");
 };
 function paintFrames(l){
  const locked=busy||!l||l.locked||!!selectedPart;
  const identity=timelineKey(l);
  if(identity!==frameLayer){frameLayer=identity;loadFrame(null)}
  // Without keyframes, make the time ruler available for standalone
  // countdowns, entrance/exit timing and one cycle of ambient motion.
  const framesEnd=Math.max(0,...doc.layers.map(layer=>layer.motion.frames.at(-1)?.time||0));
  contentDuration=Math.max(framesEnd,...doc.layers.filter(layer=>layer.visible).map(layer=>{
   const t=layer.timer,m=layer.motion;
   const clock=t?.target?Math.max(0,Math.ceil((t.target-Date.now())/1000)):t?.seconds||0;
   const start=m.entrance==="none"?0:m.transition;
   return Math.min(60,Math.max(clock,m.kind==="static"||m.frames.length?0:m.seconds,start+(m.exit!=="none"&&m.hold?m.hold+m.transition:0)));
  }));
  const duration=StudioTimeline.extent(contentDuration,framesEnd>0);
  for(const b of el("posePresets").children)b.disabled=locked;
  el("motionScrub").hidden=busy||!doc.layers.length||waitingForViewer;
  el("motionTime").max=String(duration);updateWorkRange();
  el("poseBack").disabled=el("poseNext").disabled=busy||!l?.motion.frames.length;
  updateTimelineStatus(+frameInputs[0].value);
  el("capturePose").disabled=locked||!l?.visible||!!extras.size;
  el("copyMotion").disabled=busy||!l||!!selectedPart||!!l?.marquee;
  el("pasteMotion").disabled=locked||!motionCopy||selection().some(item=>item.locked||item.marquee);
  el("duplicatePose").disabled=locked||!l?.motion.frames.length;
  el("reversePoses").disabled=locked||l?.motion.frames.length<2;
  drawTimeline(duration);
  const track=el("frameTrack");track.replaceChildren();
  for(const f of l?.motion.frames||[])track.append(button(Number(f.time.toFixed(4))+"s","alt",()=>{if(!busy&&duration){loadFrame(f);seekMotion(f.time);updateTimelineStatus(f.time)}},"Load keyframe at "+f.time+" seconds"));
  el("poseEase").disabled=locked;
  for(const input of frameInputs)input.disabled=locked;
  el("setFrame").disabled=locked;el("removeFrame").disabled=locked||!l.motion.frames.length;
 }
 function editFrame(remove){
  const l=current();if(!l||busy||l.locked||selectedPart)return;
  const frame={ease:el("poseEase").value};
  for(const input of frameInputs){input.required=true;if(!input.reportValidity())return;frame[input.dataset.frame]=Number(input.value)}
  frame.time=M.poseTime(frame.time);
  const frames=l.motion.frames.filter(f=>f.time!==frame.time);
  if(remove&&frames.length===l.motion.frames.length)return note("Select an existing keyframe time to delete.");
  if(!remove&&frames.length>=60)return note("Use up to 60 keyframes per layer.");
  if(!remove)frames.push(frame);
  change(()=>{l.motion=M.normalizeMotion({...l.motion,frames})},remove?"Keyframe deleted.":"Keyframe saved at "+frame.time+"s.");
  const time=Math.min(frame.time,+el("motionTime").max);
  loadPoseAt(time);
  if(el("keyframeEditor").open)seekMotion(time);
  else{el("motionTime").value=String(time);el("motionReadout").textContent=time.toFixed(2)+" s";timelineCursor(time)}
 }
 el("setFrame").onclick=()=>editFrame(false);el("removeFrame").onclick=()=>editFrame(true);
 const testSheet=el("projectTestDialog"),result=el("testResult");
 // Sample only while explicitly enabled. One in-flight request bounds the queue
 // during drags and a missed connection never backlogs stale canvas states.
 let liveDesign=null,onceInFlight=false;
 const syncButton=el("designSyncToggle"),syncStop=el("designSyncStop"),choice=el("obsDesignMode");
 function previewAvailable(){return mode==="visual"&&!!doc.layers.length&&(!notifications||!!doc.alert&&!waitingForViewer)}
 function previewScope(s){return previewAvailable()&&doc.sourceId===s.source&&(doc.alert?.type||"")===s.event&&activeWorkspace==="overlays"}
 function rehearsalDoc(){
  const draft=previewDoc();
  return {...draft,variants:[],alert:draft.alert?{...draft.alert,client:""}:null};
 }
 function rehearsalMode(){
  const continuous=choice.value!=="once";
  el("batchLabel").hidden=continuous||!doc.variants.length;
  if(continuous)el("testBatch").value="one";
  const label=continuous?"Start preview":"Test in OBS";
  el("testMatching").textContent=label+" · Saved design";
  el("testReceiver").textContent=label+" · Preview source";
 }
 choice.onchange=rehearsalMode;
 function stopDesign(){
  const s=liveDesign;if(!s)return;
  s.cancelled=true;liveDesign=null;clearInterval(s.timer);
  el("designResend").hidden=syncStop.hidden=true;
  syncButton.textContent="Live sync";syncButton.title="Send edits continuously to OBS";
  el("designEndless").title="Keep the current version on screen";
  syncButton.setAttribute("aria-pressed","false");
  el("designEndless").setAttribute("aria-pressed","false");
  el("designSettings").disabled=false;
  el("suiteProjectOBS").hidden=false;
  note("OBS preview stopped.");
  enqueueOBS(()=>{if(s.connection!==obsConnectionRevision)throw Error("OBS connection changed");return obsEmit("OverlayStudioLive",{session:s.id,stop:true},s.target)})
   .catch(()=>{if(!liveDesign)note("Stop could not reach OBS. Preview expires within 20 seconds of the last update.")});
 }
 function syncLabel(s){
  syncButton.setAttribute("aria-pressed",String(s.sync));
  syncButton.textContent=s.retry?"Retrying…":s.sync?"Live sync":"Resume sync";
  syncStop.title="Stop OBS preview and restore saved artwork";
  el("designEndless").title=s.sync?"Live edits are enabled. Click to stop the preview.":"Holding the current artwork. Click to stop the preview.";
  el("designEndless").setAttribute("aria-pressed","true");
  syncButton.title=s.sync?"Pause edits and keep the current OBS preview":"Resume live edits in OBS";
 }
 let hostSources=[],listedHost="",listedRevision=-1;
 const endpoint=()=>val("host")+":"+val("port");
 const sourceList=el("publishedSources"),refreshSelected=el("refreshPublished");
 el("listPublished").onclick=async()=>{
  const host=endpoint(),revision=obsConnectionRevision;
  el("listPublished").disabled=true;refreshSelected.disabled=true;sourceList.replaceChildren();hostSources=[];
  try{
   const rows=await enqueueOBS(()=>withOBSRequests(visualInputs));
   if(host!==endpoint()||revision!==obsConnectionRevision)throw Error("Connection changed. List sources again.");
   listedHost=host;listedRevision=revision;hostSources=rows;
   for(const row of rows)sourceList.add(new Option(row.inputName+" — "+row.file));
   refreshSelected.disabled=!rows.length;
   result.textContent=rows.length?"Select the file on the OBS machine after it has synchronized.":"No local HTML browser sources on this OBS host.";
  }catch(e){result.textContent=e.message}
  finally{el("listPublished").disabled=false}
 };
 refreshSelected.onclick=async()=>{
  const choice=hostSources[sourceList.selectedIndex],host=listedHost,revision=listedRevision;
  if(!choice)return;
  refreshSelected.disabled=true;
  try{
   await enqueueOBS(()=>{
    if(host!==endpoint()||revision!==obsConnectionRevision)throw Error("Connection changed. List sources again.");
    return withOBSRequests(request=>refreshVisualInput(request,choice));
   });
   result.textContent="OBS accepted refresh for "+choice.inputName+". Check the preview.";
  }catch(e){result.textContent=e.message}finally{refreshSelected.disabled=false}
 };
 el("designResend").onclick=()=>{
  if(!liveDesign)return;
  liveDesign.resend=true;
  note("Resending the full preview, including saved media…");
  tickDesign(liveDesign);
 };
 syncStop.onclick=stopDesign;
 syncButton.onclick=()=>{
  if(!liveDesign)return quickTest("sync");
  const s=liveDesign;
  s.sync=!s.sync;
  if(!s.sync)s.held=M.snapshot(rehearsalDoc());
  syncLabel(s);tickDesign(s);
 };
 el("designEndless").onclick=()=>liveDesign?stopDesign():quickTest("hold");
 function previewDoc(){
  const g=toolState.gesture;if(!g)return doc;
  const geometry=StudioTools.geometry(g);
  if(!geometry)return doc;
  if(g.tool!=="pencil")return doc.layers.length<100?{...doc,layers:[...doc.layers,M.layer("path",{...geometry,id:"draft-stroke"})]}:doc;
  try{
   const layer=drawingDraft(g,geometry);
   return {...doc,layers:g.target?doc.layers.map(l=>l===g.target?layer:l):[...doc.layers,layer]};
  }catch{return doc}
 }
 async function tickDesign(s){
  if(s!==liveDesign||s.pending||Date.now()<s.retry)return;
  if(!previewScope(s)||s.connection!==obsConnectionRevision){stopDesign();return}
  const state=s.sync?M.snapshot(rehearsalDoc()):s.held;
  const resend=s.resend;
  const changed=resend||!s.sent||!M.sameSnapshot(s.sent,state);
  // Measure recovery from the last complete asset transmission, not the
  // last delta. Continuous edits must not postpone refreshing receiver state.
  const fullDue=!!s.sent&&Date.now()-s.full>=(s.media?.size?120000:15000);
  const full=!s.sent||!!resend||!!s.retry||fullDue;
  if(!changed&&!s.retry&&!fullDue&&Date.now()-s.last<5000)return;
  s.pending=true;
  try{
   if(full)s.media=null;
   if(resend||s.retry)s.resend=false;
   const packet={session:s.id};
   if(changed||s.retry||fullDue){
    const draft=M.restore(state);
    draft.variants=[];
    // The independent OBS source may still contain an older saved file.
    // Include current media; transport deduplicates only what this session sent.
    packet.design=draft;
    packet.revision=changed?s.revision+1:s.revision;
   }
   await enqueueOBS(()=>s===liveDesign&&s.connection===obsConnectionRevision&&obsEmit("OverlayStudioLive",packet,s.target,s));
   if(s!==liveDesign)return;
   if(!s.sent)localStorage.setItem(targetKey(),s.target===s.source?"matching":"receiver");
   if(packet.design){if(full)s.full=Date.now();s.revision=packet.revision}
   if(resend||!s.sent||s.retry)note((s.retry?"OBS connection restored. ":"")+(s.sync?"Live edits sent. ":"Endless preview sent. ")+"Check the selected browser source for visibility.");
   // A request started before Pause must not replace the pose frozen by the user.
   s.sent=state;s.last=Date.now();s.retry=0;syncLabel(s);
  }catch(e){
   if(s!==liveDesign)return;
   s.retry=Date.now()+3000;syncLabel(s);note("OBS preview retrying in 3 seconds. "+e.message);
  }finally{s.pending=false}
 }
 function startDesign(target){
  const s=liveDesign={target,source:doc.sourceId,id:crypto.randomUUID(),event:doc.alert?.type||"",connection:obsConnectionRevision,sync:choice.value==="sync",held:M.snapshot(rehearsalDoc()),retry:0,revision:0};
  if(testSheet.open)testSheet.close();el("designSettings").disabled=true;syncButton.hidden=el("designResend").hidden=syncStop.hidden=false;el("suiteProjectOBS").hidden=true;
  syncLabel(s);s.timer=setInterval(()=>tickDesign(s),160);tickDesign(s);
 }
 let receiverFile=null,creatingReceiver=false;
 const receiverKey="studio.previewReceiver";
 const receiverId=()=>localStorage.getItem(receiverKey);
 const targetKey=()=>"studio.obs.target."+(notifications?"alerts":"design");
 function quickTest(play){
  if(!previewAvailable()||busy||onceInFlight||creatingReceiver)return;
  const target=localStorage.getItem(targetKey());
  if(!target||target==="receiver"&&!localStorage.getItem(receiverKey))return settings(play);
  if(liveDesign)return;
  choice.value=play;el("testBatch").value="one";
  return sendDraft(target==="receiver"?receiverId():doc.sourceId);
 }
 el("suiteProjectOBS").onclick=()=>quickTest("once");
 el("designSettings").onclick=()=>settings("once");
 function settings(play){
  if(!previewAvailable()||busy||onceInFlight||creatingReceiver)return;
  el("obsDesignModes").hidden=false;
  choice.value=play;
  el("testBatch").value="one";rehearsalMode();
  result.textContent="";el("testReceiver").disabled=!localStorage.getItem(receiverKey);
  testSheet.showModal();
 };
 el("closeProjectTest").onclick=()=>testSheet.close();
 el("createReceiver").onclick=async()=>{
  if(creatingReceiver)return;
  creatingReceiver=true;el("createReceiver").disabled=true;
  try{
   const receiver=M.create();receiver.name="OBS draft preview";receiver.sourceId=receiverId()||crypto.randomUUID();
   const file=await window.studioDesktop.exportOverlay(receiver.name+".html",exportVisualOverlay(receiver),"html",receiver.output,projectFolder?.id);
   if(!file)return;
   localStorage.setItem(receiverKey,receiver.sourceId);
   receiverFile=file;el("dragReceiver").hidden=false;el("testReceiver").disabled=false;
   result.textContent="Drag "+file.name+" to OBS as a Browser source.";
  }catch(e){result.textContent=e.message}
  finally{creatingReceiver=false;el("createReceiver").disabled=false;if(el("finishDialog").open)paintFinishDialog()}
 };
 el("dragReceiver").ondragstart=e=>{e.preventDefault();if(receiverFile)window.studioDesktop.dragOverlay(receiverFile.id)};
 el("testReceiver").onclick=()=>sendDraft(receiverId());
 el("testMatching").onclick=()=>sendDraft(doc.sourceId);
 async function sendDraft(target){
  if(!target||busy||!previewAvailable()||liveDesign||onceInFlight||creatingReceiver)return;
  try{
   const key=targetKey(),preference=target===doc.sourceId?"matching":"receiver";
   if(choice.value!=="once")return startDesign(target);
   onceInFlight=true;
   const scope={source:doc.sourceId,event:doc.alert?.type||""};
   el("suiteProjectOBS").disabled=el("testMatching").disabled=el("testReceiver").disabled=true;
   const draft=M.normalize(doc);
   const all=el("testBatch").value==="all"&&draft.variants.length>0;
   if(!all)draft.variants=[];
   if(draft.alert)draft.alert.client="";
   for(const v of draft.variants)v.alert.client="";
   // Saving Studio's copy does not prove OBS has loaded that revision.
   // Rehearse the current draft even when it is clean and IDs match.
   result.textContent="Sending…";
   await enqueueOBS(()=>{
    if(!previewScope(scope))throw Error("Design or event changed before the test started.");
    return obsEmit("OverlayStudioPreview",{design:draft,all},target);
   });
   localStorage.setItem(key,preference);
   result.textContent=(all?"Sequence sent.":"Test sent.")+" OBS does not confirm visibility.";
   if(testSheet.open)testSheet.close();
   note(result.textContent);
  }catch(e){result.textContent="OBS test failed: "+e.message;note(result.textContent)}
  finally{
   onceInFlight=false;el("testMatching").disabled=false;
   el("testReceiver").disabled=!localStorage.getItem(receiverKey);
   el("suiteProjectOBS").disabled=busy||!previewAvailable();
  }
 }
 const isClip=format=>["webm","mov","gif","mp4","mkv","avi","flv","ts"].includes(format);
 function formatChanged(){
  el("clipOptions").hidden=!isClip(fmt.value);
  el("formatHint").textContent=fmt.value==="html"?"":(doc.alert?"Renders a sample alert. Live events require HTML. ":"")+"Save HTML separately to retain editable layers.";
 }
 fmt.onchange=formatChanged;
 function paintOutputNote(){const x=Number(ow.value),y=Number(oh.value);el("suiteOutputNote").textContent=Math.abs(x/y-doc.width/doc.height)>.01?"Different aspect ratio: Fit preserves proportions with transparent margins; Stretch fills the output and may distort artwork.":"Same aspect ratio: artwork scales proportionally without rebuilding."}
 const canvasDialog=el("canvasSettings"),preset=el("canvasPreset"),aw=el("artWidth"),ah=el("artHeight");
 preset.replaceChildren(...Array.from(res.options,o=>o.cloneNode(true)));
 function syncPreset(){
  const v=aw.value+"x"+ah.value;
  preset.value=[...preset.options].some(o=>o.value===v)?v:"custom";
 }
 aw.oninput=ah.oninput=syncPreset;
 preset.onchange=()=>{if(preset.value!=="custom")[aw.value,ah.value]=preset.value.split("x")};
 el("suiteCanvasSize").onclick=()=>{
  if(busy||!navigable())return;
  const ad=isMessage(),art=ad?adSize:doc;
  aw.value=art.width;ah.value=art.height;syncPreset();
  el("canvasAnchor").value="center";
  el("canvasMatch").checked=ad||doc.width===doc.output.width&&doc.height===doc.output.height;
  el("canvasAnchorLabel").hidden=el("canvasMatchLabel").hidden=ad;
  el("canvasHelp").textContent=ad?"Preview size only. Set the same dimensions on your responsive OBS browser source.":(notifications?"Applies to every event. ":"")+"Layers keep their size. Output frame shows the canvas edges.";
  canvasDialog.showModal();
 };
 el("canvasCancel").onclick=()=>canvasDialog.close();
 el("canvasApply").onclick=()=>{
  if(!aw.reportValidity()||!ah.reportValidity())return;
  const width=+aw.value,height=+ah.value;
  if(isMessage()){
   adSize=M.output({width,height});
   try{localStorage.setItem("studio.ad.previewSize",JSON.stringify(adSize))}catch{}
   resetView();fit();resizeInlinePreview();
  }else{
   const next=structuredClone(doc);
   try{M.resizeCanvas(next,width,height,el("canvasAnchor").value==="center",el("canvasMatch").checked)}
   catch(e){el("canvasHelp").textContent=e.message;return}
   change(()=>{doc=next;resetView()},"Canvas resized.");
  }
  canvasDialog.close();
 };
 function showOutput(){if(busy)return;purpose.disabled=notifications;purpose.value=doc.purpose;fmt.value=doc.purpose==="stream"||!window.studioDesktop?"html":"png";fmt.disabled=!window.studioDesktop;const o=doc.output;ow.value=o.width;oh.value=o.height;of.value=o.fit;const v=o.width+"x"+o.height;res.value=[...res.options].some(a=>a.value===v)?v:"custom";el("clipSeconds").value=doc.alert?.seconds||6;formatChanged();paintOutputNote();outputDialog.showModal()}
 function applyOutput(){const x=Number(ow.value),y=Number(oh.value);if(!Number.isInteger(x)||!Number.isInteger(y)||x<160||x>7680||y<90||y>4320){el("suiteOutputNote").textContent="Enter a supported integer resolution (160–7680 × 90–4320).";return false}const next=M.output({width:x,height:y,fit:of.value});if(JSON.stringify(next)!==JSON.stringify(doc.output)||purpose.value!==doc.purpose){remember();doc.output=next;doc.purpose=purpose.value;paint("Output settings updated.")}return true}
 purpose.onchange=()=>{if(window.studioDesktop)fmt.value=purpose.value==="stream"?"html":"png";formatChanged()};res.onchange=()=>{if(res.value!=="custom"){const [x,y]=res.value.split("x");ow.value=x;oh.value=y}paintOutputNote()};ow.oninput=oh.oninput=()=>{res.value="custom";paintOutputNote()};of.onchange=paintOutputNote;
 el("suiteOutputSettings").onclick=showOutput;el("suiteOutputCancel").onclick=()=>outputDialog.close();el("suiteOutputApply").onclick=()=>{if(applyOutput())outputDialog.close()};el("suiteExportConfirm").onclick=()=>{if(isClip(fmt.value)&&!el("clipSeconds").reportValidity())return;if(applyOutput()){const format=fmt.value;outputDialog.close();void exportHTML(format)}};
 el("suiteExport").onclick=()=>exportHTML("html",true);
 el("suiteSaveAs").onclick=()=>exportHTML();
 el("suiteMediaExport").onclick=showOutput;el("suiteDiscard").onclick=()=>{if(confirm("Discard unsaved overlay edits?"))discard()};el("suiteMode").onclick=toggleMode;
 const workspace=el("suiteVisual"),handle=el("suiteDockResize");let {width:dockWidth,hidden:dockHidden}=StudioView.getDock(),dockDrag=null;
 function paintDock(){workspace.style.setProperty("--suite-inspector-width",dockWidth+"px");workspace.dataset.inspectorHidden=String(dockHidden);handle.setAttribute("aria-valuenow",String(dockWidth));el("suiteShowInspector").hidden=!dockHidden;fit()}
 function saveDock(){StudioView.setDock(dockWidth,dockHidden)}
 StudioView.subscribe(d=>{dockWidth=d.width;dockHidden=d.hidden;paintDock()});
 handle.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();handle.setPointerCapture(e.pointerId);dockDrag={x:e.clientX,w:dockWidth}};
 handle.onpointermove=e=>{if(!dockDrag)return;dockWidth=Math.max(275,Math.min(560,Math.round(dockDrag.w+dockDrag.x-e.clientX)));paintDock()};
 handle.onpointerup=handle.onlostpointercapture=()=>{dockDrag=null;saveDock()};
 handle.onkeydown=e=>{if(!["ArrowLeft","ArrowRight"].includes(e.key))return;e.preventDefault();dockWidth=Math.max(275,Math.min(560,dockWidth+(e.key==="ArrowLeft"?10:-10)));paintDock();saveDock()};
 el("suiteHideInspector").onclick=()=>{dockHidden=true;paintDock();saveDock()};el("suiteShowInspector").onclick=()=>{dockHidden=false;paintDock();saveDock()};
 if(typeof ResizeObserver==="function")new ResizeObserver(fit).observe(well);paintDock();
 const addSaved=el("suiteDragQuick");
 addSaved.title="Drag to OBS or click to add or refresh saved visual HTML in local OBS";
 let adding=false;
 addSaved.onclick=async()=>{
  if(adding||busy||!savedFile)return;
  if(mode!=="visual"||savedFile.kind!=="html"||!window.studioDesktop?.designPath)return note("Drag this file to the OBS Sources panel.");
  if(val("host")!=="127.0.0.1")return note("Use the synchronized file on the OBS PC. Test in OBS sends edits to that source.");
  if(dirty())return note("Save changes before adding the design. Test in OBS previews unsaved edits.");
  adding=true;
  try{
   const output=doc.output,id=savedFile.id,source=doc.sourceId,connection=obsConnectionRevision,file=await window.studioDesktop.designPath(id);
   if(savedFile?.id!==id||doc.sourceId!==source||dirty()||connection!==obsConnectionRevision)throw Error("Source or OBS connection changed. Try again.");
   note(await enqueueOBS(()=>withOBSRequests(request=>{
    if(val("host")!=="127.0.0.1")throw Error("Local OBS required.");
    if(savedFile?.id!==id||doc.sourceId!==source||dirty())throw Error("Source changed before Add to OBS. Try again.");
    return installVisualSource(request,file,output);
   })));
  }catch(e){note("OBS source: "+e.message)}finally{adding=false}
 };
 function beginDrag(e){if(!savedFile||busy){e.preventDefault();return}e.preventDefault();window.studioDesktop?.dragOverlay(savedFile.id)}
 for(const id of ["suiteDragQuick","suiteDragSaved"])el(id).ondragstart=beginDrag;
 el("suiteRevealSaved").onclick=el("suiteRevealQuick").onclick=()=>{if(savedFile)void window.studioDesktop?.revealOverlay(savedFile.id)};
 el("suiteAddToOBS").onclick=()=>window.studioWorkspace?.openSettings("Source");el("suiteInstallDesign").onclick=()=>switchWorkspace("overlays");
 el("statusTwitch").onclick=()=>{switchWorkspace("connect");selectSetupPage("Twitch")};
 const twitchState=el("navTwitchState"),syncTwitch=()=>{el("statusTwitch").textContent="Twitch · "+twitchState.textContent};syncTwitch();if(typeof MutationObserver==="function")new MutationObserver(syncTwitch).observe(twitchState,{childList:true,characterData:true,subtree:true});
 el("suiteZoomOutput").onclick=()=>zoom("canvas-fit-exact");

 el("viewLock").onclick=()=>{
  if(drag||pan)return;
  frozen=!frozen;
  if(frozen&&panTool)el("panTool").click();
  el("viewLock").setAttribute("aria-pressed",String(frozen));
  el("viewLock").textContent=frozen?"Unlock view":"Lock view";
  for(const id of ["panTool","suiteZoomOut","suiteZoomIn","suiteZoomFit","suiteZoomOutput","suiteZoomValue","sharedZoomSlider"])el(id).disabled=frozen;
  fit();
 };
 function zoomAt(next,x=0,y=0){
  if(frozen)return;
  if(pointDrag||drag||pan||busy||!Number.isFinite(next))return;
  const art=isMessage()?adSize:doc;
  const {fit:minimum,scale:value}=StudioView.geometry(well.clientWidth,well.clientHeight,art.width,art.height,next);
  if(value<=minimum+1e-9){
   resetView(camera().exactFrame);fit();return;
  }
  // Keep the document point under the pointer fixed relative to the viewport center.
  camera().viewX+=x*(1/value-1/scale);camera().viewY+=y*(1/value-1/scale);
  camera().exactFrame=false;camera().zoomChoice=value;fit();
 }
 function frameLayers(layers){
  const boxes=layers.filter(l=>l.visible).map(snapBounds);
  if(!boxes.length){resetView();fit();return}
  const xs=boxes.flatMap(b=>b.x),ys=boxes.flatMap(b=>b.y);
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
  camera().viewX=(doc.width-left-right)/2;camera().viewY=(doc.height-top-bottom)/2;
  zoomAt(Math.min((well.clientWidth-64)/(right-left),(well.clientHeight-64)/(bottom-top)));
 }
 function zoom(cmd){
  if(frozen)return;
  if(drag||pan||busy||!navigable())return;
  if(isMessage()&&["canvas-all","canvas-selection"].includes(cmd))cmd="canvas-fit";
  if(cmd==="canvas-fit"||cmd==="canvas-fit-exact"){resetView(cmd==="canvas-fit-exact");fit();return}
  if(cmd==="canvas-all")return frameLayers(doc.layers);
  if(cmd==="canvas-selection")return frameLayers(current()?selection():doc.layers);
  if(cmd==="canvas-actual")return zoomAt(1);
  if(cmd==="canvas-in"||cmd==="canvas-out")zoomAt(scale+(cmd==="canvas-in"?.05:-.05));
 }
 // The first whole-percent tick represents the exact fractional Fit scale.
 function zoomPercent(control){
  if(control.value==="")return;
  zoomAt(+control.value<=+control.min?0:+control.value/100);
 }
 el("sharedZoomSlider").oninput=e=>zoomPercent(e.target);
 el("suiteZoomOut").onclick=()=>zoom("canvas-out");
 el("suiteZoomIn").onclick=()=>zoom("canvas-in");
 el("suiteZoomFit").onclick=()=>zoom("canvas-fit");
 el("suiteZoomValue").onchange=e=>{
  zoomPercent(e.target);
  e.target.value=String(Math.max(1,Math.round(scale*100)));
 };
 well.addEventListener("wheel",e=>{
  if(!navigable()||!e.deltaY)return;
  e.preventDefault();
  const r=well.getBoundingClientRect();
  zoomAt(StudioView.wheelScale(scale,e,r.height),e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2);
 },{passive:false});
 // Drawing mode persists; only an actual pointer/path transaction is provisional.
 let inkPreview=null;
 el("closePath").onchange=e=>{
  const l=current();if(l?.type==="path"&&!l.locked)change(()=>l.closed=e.target.checked);
 };
 function paintTool(){
  const armed=toolState.drawing;
  for(const id of ["selectTool","pencil","pathTool"])el(id).setAttribute("aria-pressed",String(toolState.tool===id));
  el("strokeOptions").hidden=!armed;
  el("newDrawingLayer").disabled=busy||mode!=="visual"||isMessage()||waitingForViewer||(notifications&&!doc.alert)||doc.layers.length>=100;
  el("drawDash").disabled=toolState.tool!=="pencil";
  el("drawHint").textContent=toolState.tool==="pencil"?"Draw on one layer. New drawing layer starts another. V selects; Esc cancels.":"Click points; Enter finishes; Backspace removes a point.";
  if(armed)stage.dataset.drawing=toolState.tool;else delete stage.dataset.drawing;
 }
 function clearStroke(){
  const old=toolState.cancel();
  inkPreview?.remove();inkPreview=null;
  if(old?.pointer!=null&&well.hasPointerCapture(old.pointer))well.releasePointerCapture(old.pointer);
 }
 function cancelDrawing(){
  clearStroke();toolState.activate("selectTool");paintTool();paintSelection();
 }
 function beginDrawing(tool){
  if(busy||pan||drag||pointDrag||!navigable()||isMessage()||waitingForViewer)return;
  if(panTool)el("panTool").click();
  clearStroke();stopMotion();pointLayer=null;toolState.activate(tool);
  paintTool();paintSelection();paintInspector();
  well.focus({preventScroll:true});
  note(tool==="pencil"?"Draw on the selected drawing layer. Switch to Select (V) to transform the layer.":tool==="pathTool"?"Click points; Enter or double-click finishes. Esc cancels.":"Select and transform layers.");
 }
 for(const id of ["selectTool","pencil","pathTool"])el(id).onclick=()=>beginDrawing(id);
 const strokeStyle=()=>({color:el("drawColor").value,width:Math.max(1,Math.min(100,Number(el("drawWidth").value)||5)),dash:toolState.tool==="pencil"?el("drawDash").value:"solid"});
 el("drawWidth").onchange=()=>el("drawWidth").value=strokeStyle().width;
 const drawingTarget=()=>current()?.type==="drawing"?current():doc.layers.findLast(l=>l.type==="drawing");
 el("newDrawingLayer").onclick=()=>{
  if(busy||drag||pan||pointDrag||mode!=="visual"||isMessage()||waitingForViewer||(notifications&&!doc.alert)||doc.layers.length>=100)return;
  add("drawing",{x:Math.round(doc.width/2),y:Math.round(doc.height/2),w:8,h:8},true);
  beginDrawing("pencil");note("New drawing layer selected. Draw here.");
 };
 function drawingDraft(g,props){
  const target=g.target||M.layer("drawing",{id:g.drawingId,name:"Drawing layer",w:8,h:8});
  if(g.target&&!doc.layers.includes(g.target)||target.locked||!target.visible||target.strokes.length>=M.strokeLimit)throw Error("Select or create an unlocked drawing layer with room for more ink.");
  const strokes=[...target.strokes,{...props,id:g.strokeId,cap:g.cap,dash:g.dash}];
  const layer=M.normalizeLayer(StudioTools.refitDrawing(target,strokes));
  // Count the other layers / event variants before mutating the document.
  if(M.drawingPointsIn(doc,g.target)+M.drawingPointCount(layer)>M.drawingProjectPointLimit)throw Error("Project drawing point budget exceeded.");
  return layer;
 }
 function startStroke(pointer){
  const pencil=toolState.tool==="pencil",target=pencil?drawingTarget():null,style=strokeStyle();
  if(target&&(target.locked||!target.visible)){note("This drawing layer is locked or hidden. Unlock/show it or create a new drawing layer.");return false}
  if(target&&target.strokes.length>=M.strokeLimit){note("Drawing layer stroke limit reached. Create a new drawing layer.");return false}
  if(!target&&doc.layers.length>=100){note("Remove a layer before creating a new layer (100 layer limit).");return false}
  const transformed=!!target?.strokes.length;
  if(transformed){style.width=StudioTools.inkWidth(target,style.width);style.limit=30720;if(style.width>1000||style.width<=0){note("Drawing scale is too extreme for this brush. Adjust the layer size.");return false}}
  if(notifications&&!doc.alert||!toolState.begin(pointer,doc,style))return false;
  drafts.flush();
  const g=toolState.gesture;
  if(pencil){
   g.target=target;g.transformed=transformed;g.drawingId=target?.id||crypto.randomUUID();g.strokeId=crypto.randomUUID();
   if(target){selected=target.id;selectedPart="";extras.clear();paintLayers();paintInspector()}
  }
  inkPreview=document.createElementNS("http://www.w3.org/2000/svg","svg");
  inkPreview.dataset.inkPreview="true";
  const line=document.createElementNS(inkPreview.namespaceURI,"path");
  line.setAttribute("fill","none");line.setAttribute("stroke",g.color);
  line.setAttribute("stroke-width",g.width);
  line.setAttribute("stroke-linejoin","round");line.setAttribute("stroke-linecap",g.cap);
  if(g.dash!=="solid")line.setAttribute("stroke-dasharray",g.dash==="dotted"?g.width*.1+" "+g.width*2:g.width*3+" "+g.width*2);
  if(transformed)line.setAttribute("transform","matrix("+StudioTools.inkTransform(target).join(" ")+")");
  inkPreview.append(line);stage.append(inkPreview);return true;
 }
 function strokePoint(e){
  const r=stage.getBoundingClientRect(),g=toolState.gesture;
  const grid=toolState.tool==="pathTool"&&snapToggle.checked&&!e.altKey?+gridStep.value:1;
  const p=[(e.clientX-r.left)/scale-originX,(e.clientY-r.top)/scale-originY].map(v=>Math.max(-7680,Math.min(7680,Math.round(v/grid)*grid)));
  return g?.transformed?StudioTools.inkPoint(g.target,p,true):p;
 }
 function showStroke(cursor){
  const g=toolState.gesture;if(!g||!inkPreview)return;
  const points=cursor?[...g.points,cursor]:g.points;
  const curve=StudioTools.curve(points,g.tool,g.limit);
  // Preview and published geometry use the same curve interpolation and transform.
  inkPreview.firstElementChild.setAttribute("d",curve.points.length>1?studioCurve(curve,10000,10000):"");
 }
 function addPoint(e,refresh=true,force=false){
  const g=toolState.gesture;
  const localScale=g?.transformed?scale*Math.min(g.target.w/g.target.inkBox.w,g.target.h/g.target.inkBox.h):scale;
  toolState.point(strokePoint(e),localScale,force);
  if(refresh)showStroke();
 }
 function finishDrawing(){
  const g=toolState.gesture;if(!g)return;
  const props=toolState.finish(doc);
  inkPreview?.remove();inkPreview=null;
  if(g.pointer!=null&&well.hasPointerCapture(g.pointer))well.releasePointerCapture(g.pointer);
  if(g.tool==="pathTool"){toolState.activate("selectTool");paintTool();paintSelection()}
  if(!props){note("Draw at least two distinct path points within the supported layer size.");return}
  if(g.tool!=="pencil")return add("path",props,true);
  try{
   const layer=drawingDraft(g,props);
   change(()=>{
    if(g.target)Object.assign(g.target,layer);else doc.layers.push(layer);
    selected=layer.id;selectedPart="";extras.clear();inkSelection={layer:layer.id,id:g.strokeId};
   },"Stroke added to "+layer.name+".");
  }catch(e){note(e.message)}
 }
 el("panTool").onclick=()=>{
  cancelDrawing();
  panTool=!panTool;el("panTool").setAttribute("aria-pressed",String(panTool));handCursor();well.focus({preventScroll:true});
 };
 function handCursor(){
  if(pan||hand||panTool)well.dataset.hand=pan?"drag":"ready";else delete well.dataset.hand;
 }
 well.addEventListener("pointerdown",e=>{
  if(!navigable()||pointDrag||drag||pan||busy)return;
  if(e.button!==0&&e.button!==1)return;
  well.focus({preventScroll:true});
  const plain=e.button===0&&!hand&&!panTool;
  if(plain&&toolState.drawing&&!isMessage()){
   e.preventDefault();e.stopPropagation();
   if(toolState.tool==="pencil"){
    if(!startStroke(e.pointerId))return;
    well.setPointerCapture(e.pointerId);
   }else if(!toolState.gesture&&!startStroke(null))return;
   addPoint(e,true,true);return;
  }
  if(testCanvas?.dataset.record||plain&&testCanvas)return;
  if((plain||frozen)&&(e.target.closest("[data-layer-id],[data-resize],.curveGrip")||!isMessage()&&selectedHit(e)))return;
  if(frozen){e.preventDefault();e.stopPropagation();return}
  e.stopPropagation();e.preventDefault();
  pan={plain,moved:false,id:e.pointerId,x:e.clientX,y:e.clientY,startX:camera().viewX,startY:camera().viewY,startZoom:camera().zoomChoice,exact:camera().exactFrame};
  well.setPointerCapture(e.pointerId);handCursor();
 },true);
 well.addEventListener("dblclick",e=>{
  if(toolState.tool==="pathTool")return finishDrawing();
  if(busy||toolState.drawing||drag||pointDrag||panTool||isMessage()||testCanvas||e.target.closest("[data-resize]"))return;
  const l=current();
  if(!l||extras.size||e.target.closest("[data-layer-id]")?.dataset.layerId!==l.id)return;
  const input=l.type==="text"?el("layerText"):partTextKeys[selectedPart]?el("suitePartText"):null;
  if(!input)return;
  if(dockHidden)el("suiteShowInspector").click();
  setTab("properties");
  input.focus();input.select();
 });
 well.addEventListener("pointermove",e=>{
  if(toolState.gesture&&!pan){
   if(toolState.gesture.pointer===e.pointerId){
    const samples=e.getCoalescedEvents?.();
    if(samples?.length)for(const sample of samples)addPoint(sample,false);
    addPoint(e);
   }
   else if(toolState.tool==="pathTool")showStroke(strokePoint(e));
   return;
  }
  if(!pan||pan.id!==e.pointerId)return;
  if(!pan.moved&&Math.hypot(e.clientX-pan.x,e.clientY-pan.y)<3)return;
  pan.moved=true;
  camera().viewX=pan.startX+(e.clientX-pan.x)/scale;camera().viewY=pan.startY+(e.clientY-pan.y)/scale;
  camera().zoomChoice=scale;camera().exactFrame=false;fit();
 });
 function endPan(cancel=false){
  if(!pan)return;
  const p=pan;pan=null;
  if(well.hasPointerCapture(p.id))well.releasePointerCapture(p.id);
  if(!cancel&&p.plain&&!p.moved&&!isMessage())select(null);
  if(cancel){camera().viewX=p.startX;camera().viewY=p.startY;camera().zoomChoice=p.startZoom;camera().exactFrame=p.exact;fit()}
  handCursor();
 }
 for(const type of ["pointerup","pointercancel","lostpointercapture"])well.addEventListener(type,e=>{
  if(toolState.gesture?.pointer===e.pointerId){
   if(type==="pointerup"){addPoint(e,true,true);finishDrawing()}else clearStroke();
  }
  if(pan?.id===e.pointerId)endPan(type==="pointercancel");
 });
 window.addEventListener("keyup",e=>{if(e.code==="Space"){hand=false;handCursor()}});
 window.addEventListener("blur",()=>{hand=false;clearStroke();endPan();handCursor()});
 // Background is an editing preference. It never enters the design model.
 const backgrounds={charcoal:"#303030",daylight:"#eeeeec",transparent:"repeating-conic-gradient(#ddd 0 25%,#aaa 0 50%) 0 0 / 28px 28px",midnight:"radial-gradient(ellipse at 40% 70%,#252446,#0a0c17)",forest:"#5d7057",neutral:"#777",black:"#000",custom:"#303030"};
 const labels={charcoal:"Dark gray",daylight:"Light gray",transparent:"Checkerboard",midnight:"Midnight",forest:"Forest",neutral:"Neutral",black:"Black",custom:"Custom"};
 const back=el("back"),visualBack=el("suiteBackdrop"),custom=el("customBackdrop"),density=el("gridOpacity");
 custom.value=localStorage.getItem("studio.back.color")||"#303030";
 density.value=localStorage.getItem("studio.grid.opacity")||"18";
 function backdrop(key){
  if(!Object.hasOwn(labels,key))key="charcoal";
  backgrounds.custom=custom.value;
  visualBack.replaceChildren();back.replaceChildren();
  for(const [k,label] of Object.entries(labels)){
   visualBack.add(new Option(label,k,false,key===k));back.add(new Option(label,backgrounds[k],false,key===k));
  }
  for(const surface of [stage,well,el("stage"),testCanvas].filter(Boolean)){
   surface.dataset.backdrop=key;surface.style.background=backgrounds[key];
  }
  space.style.background=backgrounds[key];
  localStorage.setItem("studio.back",key);paintGrid();
 }
 visualBack.onchange=()=>backdrop(visualBack.value);
 back.addEventListener("change",()=>backdrop(Object.keys(labels)[back.selectedIndex]));
 custom.oninput=()=>{localStorage.setItem("studio.back.color",custom.value);backdrop("custom")};
 density.oninput=()=>{well.style.setProperty("--grid-opacity",density.value/100);localStorage.setItem("studio.grid.opacity",density.value)};
 density.oninput();backdrop(localStorage.getItem("studio.back"));

 function stopMotion(){
  const wasScrubbing=scrubbing;
  pauseTrack();
  testCanvas?.stopTickers?.();
  scrubbing=false;
  el("motionTime").value="0";el("motionReadout").textContent="0.00 s";timelineCursor(0);
  if(wasScrubbing)loadPoseAt(0);
  cancelAlert?.();cancelAlert=null;clearTimeout(alertTimer);testCanvas?.remove();testCanvas=null;stage.style.visibility="";for(const a of motionPreview)a?.cancel?.();motionPreview=[];el("suiteMotionStop").disabled=true}
 function previewSurface(){
  stopMotion();
  testCanvas=document.createElement("div");testCanvas.className="suiteArtboard";testCanvas.dataset.backdrop=stage.dataset.backdrop;testCanvas.style.background=stage.style.background;
  testCanvas.title="Click to return to editing";testCanvas.onclick=stopMotion;
  stage.style.visibility="hidden";space.append(testCanvas);fit();
  el("suiteMotionStop").disabled=false;
 }
 // Use the same layer animations as playback. Seeking never edits the document
 // or sends a trigger to OBS, and leaves the selected layer's handles at rest.
 function seekMotion(time){
  if(busy||drag||el("motionScrub").hidden)return;
  if(toolState.drawing)cancelDrawing();
  time=Math.max(0,Math.min(+el("motionTime").max||0,time));
  if(!scrubbing){
   previewSurface();
   renderOverlayDocument(testCanvas,eventDesign(doc,alertSample(doc.alert?.type)));
   motionPreview=testCanvas.getAnimations({subtree:true});
   for(const animation of motionPreview)animation.pause();
   scrubbing=true;
  }
  testCanvas.seekTimers?.(time);
  for(const animation of motionPreview)animation.currentTime=time*1000;
  for(const svg of testCanvas.querySelectorAll("svg[data-suite-effect]")){
   if(svg.seekEffectTime)svg.seekEffectTime(time);
   else{svg.pauseAnimations();svg.setCurrentTime(time)}
  }
  for(const video of testCanvas.querySelectorAll("video")){
   video.pause();
   const seek=()=>{if(Number.isFinite(video.duration)&&video.duration>0)video.currentTime=time%video.duration};
   if(video.readyState)seek();else video.onloadedmetadata=seek;
  }
  el("motionTime").value=String(time);
  el("motionReadout").textContent=time.toFixed(2)+" s";timelineCursor(time);
 }
 el("motionTime").oninput=e=>{
  pauseTrack();const time=M.poseTime(e.target.value);loadPoseAt(time);seekMotion(time);
 };
 frameInputs[0].addEventListener("input",()=>updateTimelineStatus(+frameInputs[0].value));
 el("keyframeEditor").ontoggle=()=>{
  el("animateLayer").setAttribute("aria-expanded",String(el("keyframeEditor").open));
  if(!el("keyframeEditor").open&&scrubbing)stopMotion();
  fit();
 };
 function previewAlerts(designs){
  if(busy)return;
  previewSurface();
  function play(i){
   const d=designs[i];
   if(!d){
    testCanvas.stopTickers?.();testCanvas.replaceChildren();
    alertTimer=setTimeout(()=>{stopMotion();note("Test finished.")},450);return;
   }
   renderOverlayDocument(testCanvas,eventDesign(d,alertSample(d.alert.type)));
   note("Testing "+(i+1)+" of "+designs.length+" · "+M.triggers[d.alert.type][0]);
   cancelAlert=afterAlert(testCanvas,d,()=>play(i+1));
  }
  play(0);
 }
 el("suiteTestAll").onclick=()=>previewAlerts(configured());
 el("suiteMotionPreview").onclick=()=>{
  if(busy)return;
  if(doc.alert)return previewAlerts([doc]);
  if(doc.layers.some(l=>l.visible&&l.timer)){
   previewSurface();renderOverlayDocument(testCanvas,doc);
   note("Countdown preview running. Stop preview returns to editing.");return;
  }
  stopMotion();
  for(const node of stage.querySelectorAll(".suite-layer")){
   const l=doc.layers.find(a=>a.id===node.dataset.layerId);
   if(l)motionPreview.push(...applyOverlayMotion(node,l,doc,true));
  }
  el("suiteMotionStop").disabled=!motionPreview.length;
 };
 el("suiteMotionStop").onclick=stopMotion;
 let objectPadding=0;
 const tickerAnchor=anchor=>{const [x,y]=anchor.split("-");return y==="middle"?x:y+(x==="center"?"":"-"+x)};
 const topFields=[...document.querySelectorAll("[data-suite-type]")],motionFields=[...document.querySelectorAll("[data-suite-motion]")],anchorButtons=[...document.querySelectorAll("[data-suite-anchor]")];
 function paintContext(){
  el("animateLayer").disabled=busy||!doc.layers.length||waitingForViewer;el("openTimeline").disabled=el("animateLayer").disabled;
  el("quickMessage").hidden=current()?.type!=="text";
  paintFrames(current());
  const l=current(),isText=!!l&&(l.type==="text"||M.components.includes(l.type)&&(!selectedPart||M.textParts.includes(selectedPart))),v=selectedPart?partValue(l):l;
  for(const p of topFields){p.disabled=busy||!isText;if(v)p.value=String(p.dataset.suiteType==="ink"&&l.type==="text"?l.fill:v[p.dataset.suiteType]??"")}
  el("suiteTypeMaterial").textContent=isText?(looks[v.material]?.[0]||"Original"):"Select text to edit typography";
  for(const p of motionFields){p.disabled=busy||!l||l.locked||!!selectedPart;if(p.dataset.suiteMotion==="repeat")p.closest("label").hidden=!!doc.alert;if(l)p.value=String(l.motion[p.dataset.suiteMotion]??"")}
  const items=selection(),bounds=items.length?selectionBounds(items):null;
  const disabled=busy||!bounds||items.some(a=>a.locked)||!!selectedPart;
  const ticker=items.length===1&&l?.marquee;
  el("suiteEdgePadding").max=ticker?500:1000;el("suiteEdgePadding").value=ticker?placement(ticker).padding:objectPadding;
  for(const b of anchorButtons){
   b.disabled=disabled;
   const target=bounds&&anchorTarget(bounds,b.dataset.suiteAnchor);
   b.setAttribute("aria-pressed",String(ticker?placement(ticker).position===tickerAnchor(b.dataset.suiteAnchor):!!target&&Math.abs(target.x-bounds.x)<.5&&Math.abs(target.y-bounds.y)<.5));
  }
  el("suiteEdgePadding").disabled=disabled;
 }
 function anchorTarget(bounds,anchor){
  const pad=Math.max(0,Math.min(1000,Number(el("suiteEdgePadding").value)||0));
  return M.place({...bounds},doc.width,doc.height,anchor,pad);
 }
 for(const p of topFields)p.onchange=()=>{const l=current();if(!l||p.disabled||busy)return;const k=p.dataset.suiteType,value=k==="size"?Number(p.value):p.value;change(()=>{if(selectedPart)setPart(l,k,value);else Object.assign(l,M.normalizeLayer({...l,[k==="ink"&&l.type==="text"?"fill":k]:value}))},"Typography updated.")};
 for(const p of motionFields)p.onchange=()=>{const l=current();if(l&&!l.locked&&!selectedPart)change(()=>{l.motion=M.normalizeMotion({...l.motion,[p.dataset.suiteMotion]:p.value})},"Motion updated.")};
 for(const b of anchorButtons)b.onclick=()=>{
  const items=selection();
  if(b.disabled||!items.length||items.some(l=>l.locked))return;
  if(items.length===1&&items[0].marquee)return change(()=>{items[0].marquee.position=tickerAnchor(b.dataset.suiteAnchor)},"Message position updated.");
  objectPadding=Math.max(0,Math.min(1000,Number(el("suiteEdgePadding").value)||0));
  const bounds=selectionBounds(items),target=anchorTarget(bounds,b.dataset.suiteAnchor);
  const dx=target.x-bounds.x,dy=target.y-bounds.y;
  if(items.some(l=>Math.abs(l.x+dx)>7680||Math.abs(l.y+dy)>7680))return note("This position exceeds the layer coordinate range.");
  change(()=>{for(const l of items){l.x+=dx;l.y+=dy}},"Position updated.");
 };
 el("suiteEdgePadding").onchange=()=>{
  const input=el("suiteEdgePadding"),items=selection();
  if(input.disabled)return;
  const value=Math.max(0,Math.min(Number(input.max),Number(input.value)||0));
  if(items.length===1&&items[0].marquee)return change(()=>{items[0].marquee.padding=value},"Message padding updated.");
  objectPadding=value;paintContext();
 };
 function paintPropertyGroup(){const p=el("suitePropertyPage").value;if(scrubbing&&!["overview","motion"].includes(p))stopMotion();el("suiteTransformGroup").hidden=p!=="overview"&&p!=="transform";el("suiteMotionGroup").hidden=p!=="overview"&&p!=="motion";el("suiteContentGroup").hidden=p!=="overview"&&p!=="content"}el("suitePropertyPage").onchange=paintPropertyGroup;
 function paintQuickMaterials(){const l=current(),g=el("suiteQuickGallery"),q=el("suiteQuickMaterials");g.replaceChildren();const source=[...el("suiteComponentMaterials").children,...el("suiteMaterials").children].filter(b=>!b.parentElement.hidden&&!b.disabled);q.hidden=!l||!source.length;for(const card of source.slice(0,16)){const b=button(card.lastElementChild?.textContent||card.title,"alt",()=>card.click());b.dataset.selected=card.dataset.selected;const chip=document.createElement("i");const sample=card.querySelector(".suiteMaterialSample");chip.style.background=sample?.style.background||card.firstElementChild?.style.color||"#bbb";b.prepend(chip);g.append(b)}}
 el("suiteAllMaterials").onclick=()=>setTab("materials");
 window.overlaySuite={layerCommand,fileCommand,recordMessage,resetMessages,cancelDrawing,stopMotion,historyCommand,syncNav,workspace:switchDocument,dirty:()=>dirty()||!!other?.dirty||parkedDirty(),busy:()=>busy||picking||creatingReceiver||!!drag||!!pan||!!pointDrag||!!toolState.gesture,open,discard:discardAll,export:saveAll,fit,zoom,showTab:tab=>{dockHidden=false;paintDock();saveDock();setTab(tab)},toggleDock:()=>{dockHidden=!dockHidden;paintDock();saveDock()},showSaved:()=>{if(savedFile?.purpose==="stream")window.studioWorkspace?.openSettings("Source");else if(savedFile)void window.studioDesktop?.revealOverlay(savedFile.id);else note("Save a design first.")}};paint("Ready · Create or open an overlay.");
})();
