// Presentation geometry and shared editor chrome. These preferences never alter output files.
const StudioView=(()=>{
 const margin=0;
 function geometry(width,height,artWidth,artHeight,zoom=0,adaptive=false,exact=false){
  const vw=Math.max(1,width),vh=Math.max(1,height);
  const fit=adaptive?vw/artWidth:Math.min(vw/artWidth,vh/artHeight);
  const ceiling=Math.max(4,Math.ceil(fit*2));
  const scale=Math.max(fit,Math.min(ceiling,zoom)),logicalHeight=adaptive?vh/fit:artHeight;
  // The editable surface extends past the centered output when the dock aspect differs.
  // Keep one uniform transform for layers, handles and pointer coordinates.
  const fill=!exact&&(!adaptive||!zoom);
  const w=fill?vw:artWidth*scale,h=fill?vh:logicalHeight*scale;
  return {fit,ceiling,scale,w,h,x:(w/scale-artWidth)/2,y:(h/scale-logicalHeight)/2};
 }
 // Extend only the travel axis, and only when it spans the entire document.
 function travelBounds(view,axis,l){
  const x=axis==="x"&&!l.rotation&&!l.x&&l.w===view.width?view.extendX:0;
  const y=axis==="y"&&!l.rotation&&!l.y&&l.h===view.height?view.extendY:0;
  return {left:l.x-x,top:l.y-y,width:l.w+2*x,height:l.h+2*y};
 }
 function wheelScale(value,event,height){
  const pixels=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?height:1);
  return value*Math.exp(-Math.min(240,Math.max(-240,pixels))*.0015);
 }
 const dockKey="studio.editor.dock.v1",listeners=new Set();
 function readDock(){
  try{
   const common=JSON.parse(localStorage.getItem(dockKey)||"null");
   if(common)return normalizeDock(common);
   const marquee=JSON.parse(localStorage.getItem("jamie.overlay.layout.v2")||"{}");
   const visual=localStorage.getItem("twitch.overlay.inspectorWidth");
   const useMarquee=localStorage.getItem("jamie.overlay.workspace")==="design"||!visual;
   return normalizeDock(useMarquee?{width:marquee.width,hidden:marquee.collapsed}:{width:Number(visual),hidden:localStorage.getItem("twitch.overlay.inspectorHidden")==="true"});
  }catch{return normalizeDock({})}
 }
 function normalizeDock(d){return {width:Math.max(275,Math.min(560,Math.round(Number(d.width)||350))),hidden:d.hidden===true}}
 let dock=readDock();
 function setDock(width,hidden){
  const next=normalizeDock({width,hidden});
  if(next.width===dock.width&&next.hidden===dock.hidden)return;
  dock=next;try{localStorage.setItem(dockKey,JSON.stringify(dock))}catch{}
  for(const fn of listeners)fn(dock);
 }
 function subscribe(fn){listeners.add(fn)}
 let showCanvas=()=>{};
 function mount(){
  const root=document.documentElement;
  if(!root||root.dataset.editorChrome==="shared")return;
  const edit=el("edit"),live=el("live"),toolbar=el("marqueeToolbar"),type=live.querySelector(".typeToolbar");
  // Keep the existing controls and handlers, including save/import and Twitch pairing.
  edit.prepend(toolbar,type);
  toolbar.append(el("marqueeOpenHTML"),el("saveProject"),el("adInstallShortcut"),el("discardProject"));
  const header=el("marqueeCanvasBar");
  live.prepend(header);header.hidden=false;header.append(el("restoreDock"));
  el("studioStatus").prepend(el("suiteStatus"));
  document.querySelector("main").append(el("suiteFontDialog"));
  const viewport=el("suiteCanvasWell"),center=viewport.parentElement,footer=viewport.nextElementSibling;
  const slot=el("canvasWell"),ticker=el("stage"),layers=el("suiteCanvasSpace");
  const zoom=el("sharedZoom"),size=el("suiteCanvasSize"),guide=el("suiteGuides"),panel=el("suiteGuidePanel");
  const strip=live.querySelector(".canvasStrip");
  ticker.classList.add("suiteArtboard");
  // Reuse the viewport, including its resize observers. Keep inactive content mounted.
  showCanvas=name=>{
   const ad=name==="design";
   if(ad===(viewport.parentElement===slot))return;
   viewport.classList.toggle("canvasWell",ad);
   viewport.scrollLeft=viewport.scrollTop=0;
   el("suiteCanvas").hidden=ad;
   (ad?strip:footer).prepend(zoom);
   const history=[el("suiteUndo"),el("suiteRedo")];
   if(ad)toolbar.append(...history);else el("suiteMode").before(...history);
   (ad?el("messageMotionLabel"):el("suiteDocumentName")).after(size);
   (ad?el("animateMessage"):el("animateLayer")).after(guide,panel);
   for(const id of ["suiteSnap","suiteAlignGuides"])el(id).parentElement.hidden=ad;
   panel.querySelector("small").hidden=ad;
   if(ad){window.overlaySuite?.cancelDrawing();window.overlaySuite?.stopMotion()}
   if(ad){
    slot.append(viewport);
    layers.append(ticker);
    viewport.style.background=el("back").value;
   }else{
    slot.append(ticker);
    center.insertBefore(viewport,footer);
    viewport.style.background="";layers.style.background="";
    delete viewport.dataset.pannable;
   }
  };
  root.dataset.editorChrome="shared";
  showCanvas(activeWorkspace);
 }
 return {geometry,travelBounds,wheelScale,mount,showCanvas:name=>showCanvas(name),margin,getDock:()=>({...dock}),setDock,subscribe};
})();
