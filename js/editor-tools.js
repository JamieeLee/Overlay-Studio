/* Persistent editor tool and transient gesture are separate state.
 * Drawing geometry uses midpoint quadratic smoothing adapted from Fabric.js
 * 7.2.0, src/util/path/index.ts (getSmoothPathFromPoints) and PencilBrush.ts.
 * MIT license: see vendor/Fabric-LICENSE.txt. The local adapter converts the
 * quadratic controls into exact cubic controls in Studio's saved format.
 */
const StudioTools=(()=>{
 const MAX=4094,clamp=n=>Math.max(-7680,Math.min(7680,n));
 const mid=(a,b)=>a.map((n,i)=>(n+b[i])/2);
 const same=(a,b)=>a.every((v,i)=>v===b[i]);
 const mix=(a,b,t)=>a.map((n,i)=>n+(b[i]-n)*t);
 function curve(samples,tool){
  if(!samples.length)return {points:[],handles:{}};
  if(tool!=="pencil")return {points:samples.map(p=>[...p]),handles:{}};
  // Fabric PencilBrush renders dots by extending identical endpoints slightly.
  if(samples.length===1){
   const [x,y]=samples[0];return {points:[[x,y],[clamp(x+(x===7680?-.2:.2)),y]],handles:{}};
  }
  const points=[samples[0]],handles={};
  let start=samples[0];
  const add=(end,control)=>{
   if(same(start,end))return;
   if(control){
    const i=points.length-1,j=i+1;
    handles[i]=[...(handles[i]?.slice(0,2)||start),...mix(start,control,2/3)];
    handles[j]=[...mix(end,control,2/3),...end];
   }
   points.push(end);start=end;
  };
  for(let i=0;i<samples.length-1;i++)add(mid(samples[i],samples[i+1]),samples[i]);
  add(samples.at(-1),null);
  return {points,handles};
 }
 function geometry(gesture){
  const {points,handles}=curve(gesture.points,gesture.tool);
  if(points.length<2)return null;
  const xs=gesture.points.map(p=>p[0]),ys=gesture.points.map(p=>p[1]);
  const x=Math.min(...xs,...points.map(p=>p[0])),y=Math.min(...ys,...points.map(p=>p[1]));
  const w=Math.max(8,Math.max(...xs,...points.map(p=>p[0]))-x),h=Math.max(8,Math.max(...ys,...points.map(p=>p[1]))-y);
  if(w>7680||h>7680)return null;
  const local=([a,b])=>[(a-x)*10000/w,(b-y)*10000/h];
  const normalized=Object.fromEntries(Object.entries(handles).map(([i,c])=>[i,[...local(c.slice(0,2)),...local(c.slice(2))]]));
  return {name:gesture.tool==="pencil"?"Freehand":"Path",x,y,w,h,border:gesture.width,stroke:gesture.color,points:points.map(local),handles:normalized};
 }
 // Native SVG hit testing uses the actual curve and a screen-pixel allowance.
 // The tolerance changes only the editor hit target, never the saved stroke.
 function selectionStrokeWidth(stroke,zoom){
  const width=Number.isFinite(stroke)?Math.max(0,stroke):0;
  const scale=Number.isFinite(zoom)&&zoom>0?Math.max(.0001,zoom):1;
  return width+10/scale;
 }
 function create(){
  let tool="selectTool",gesture=null;
  function cancel(){const old=gesture;gesture=null;return old}
  function activate(next){if(!["selectTool","pencil","pathTool"].includes(next))throw Error("Unknown editor tool");cancel();tool=next}
  function begin(pointer,scope,style){
   if(tool==="selectTool"||gesture)return false;
   gesture={tool,pointer,scope,points:[],color:style.color,width:style.width,spacing:1};return true;
  }
  function point(p,scale=1,force=false){
   if(!gesture||!p.every(Number.isFinite))return false;
   p=p.map(clamp);const list=gesture.points,last=list.at(-1);
   if(last&&(same(last,p)||!force&&Math.hypot(p[0]-last[0],p[1]-last[1])*scale<gesture.spacing))return false;
   if(list.length>=MAX){
    if(gesture.tool!=="pencil")return false;
    // Long strokes retain their endpoint instead of being silently cut off.
    gesture.points=list.filter((_,i)=>i%2===0||i===list.length-1);gesture.spacing*=2;
   }
   gesture.points.push(p);return true;
  }
  return {get tool(){return tool},get drawing(){return tool!=="selectTool"},get gesture(){return gesture},activate,begin,point,
   pop(){return gesture?.points.pop()},cancel,finish(scope){const old=cancel();return old?.scope===scope?geometry(old):null}};
 }
 return {create,curve,geometry,selectionStrokeWidth};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=StudioTools;
