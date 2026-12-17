// Presentation geometry and shared editor chrome. These preferences never alter output files.
const StudioView=(()=>{
 const margin=4;
 function geometry(width,height,artWidth,artHeight,zoom=0,adaptive=false,padding=margin){
  const vw=Math.max(1,width-2*padding),vh=Math.max(1,height-2*padding);
  const fit=adaptive?vw/artWidth:Math.min(vw/artWidth,vh/artHeight);
  const scale=zoom||fit,logicalHeight=adaptive?vh/fit:artHeight;
  return {fit,scale,w:artWidth*scale,h:logicalHeight*scale};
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
  root.dataset.editorChrome="shared";
 }
 return {geometry,mount,margin,getDock:()=>({...dock}),setDock,subscribe};
})();
