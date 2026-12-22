/* Persistent editor tool and transient gesture are separate state.
 * Drawing geometry uses midpoint quadratic smoothing adapted from Fabric.js
 * 7.2.0, src/util/path/index.ts (getSmoothPathFromPoints) and PencilBrush.ts.
 * MIT license: see vendor/Fabric-LICENSE.txt. The local adapter converts the
 * quadratic controls into exact cubic controls in Studio's saved format.
 */
const StudioTools=(()=>{
 const MAX=4094;
 const mid=(a,b)=>a.map((n,i)=>(n+b[i])/2);
 const same=(a,b)=>a.every((v,i)=>v===b[i]);
 const mix=(a,b,t)=>a.map((n,i)=>n+(b[i]-n)*t);
 function curve(samples,tool,limit=7680){
  if(!samples.length)return {points:[],handles:{}};
  if(tool!=="pencil")return {points:samples.map(p=>[...p]),handles:{}};
  // Fabric PencilBrush renders dots by extending identical endpoints slightly.
  if(samples.length===1){
   const [x,y]=samples[0];return {points:[[x,y],[Math.max(-limit,Math.min(limit,x+(x===limit?-.2:.2))),y]],handles:{}};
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
  const {points,handles}=curve(gesture.points,gesture.tool,gesture.limit);
  if(points.length<2)return null;
  const xs=gesture.points.map(p=>p[0]),ys=gesture.points.map(p=>p[1]);
  const x=Math.min(...xs,...points.map(p=>p[0])),y=Math.min(...ys,...points.map(p=>p[1]));
  const w=Math.max(8,Math.max(...xs,...points.map(p=>p[0]))-x),h=Math.max(8,Math.max(...ys,...points.map(p=>p[1]))-y);
  if(w>(gesture.limit||7680)||h>(gesture.limit||7680))return null;
  // Divide first so the maximum endpoint is exactly 1, even for fractional
  // inverse-transformed samples. Bound endpoints, not arbitrary Bézier handles.
  const local=([a,b])=>[(a-x)/w*10000,(b-y)/h*10000];
  const endpoint=p=>local(p).map(v=>Math.max(0,Math.min(10000,v)));
  const normalized=Object.fromEntries(Object.entries(handles).map(([i,c])=>[i,[...local(c.slice(0,2)),...local(c.slice(2))]]));
  return {name:gesture.tool==="pencil"?"Freehand":"Path",x,y,w,h,border:gesture.width,stroke:gesture.color,points:points.map(endpoint),handles:normalized};
 }
 // Map the drawable's intrinsic SVG coordinate plane into the existing
 // layer frame. Refit around new ink without moving any existing stroke,
 // including after a nonuniform resize or rotation.
 function inkTransform(l){
  const b=l.inkBox,a=l.rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a),
   sx=l.w/b.w,sy=l.h/b.h,u=b.x+b.w/2,v=b.y+b.h/2,
   A=c*sx,B=s*sx,C=-s*sy,D=c*sy;
  return [A,B,C,D,l.x+l.w/2-A*u-C*v,l.y+l.h/2-B*u-D*v];
 }
 function inkPoint(l,p,inverse=false){
  const [a,b,c,d,e,f]=inkTransform(l),[x,y]=p;
  if(!inverse)return [a*x+c*y+e,b*x+d*y+f];
  const det=a*d-b*c;return [(d*(x-e)-c*(y-f))/det,(-b*(x-e)+a*(y-f))/det];
 }
 function inkWidth(l,width){return Math.round(width/Math.sqrt(l.w/l.inkBox.w*l.h/l.inkBox.h)*1e6)/1e6}
 function inkBounds(strokes){
  if(!strokes.length)return null;
  let x=Infinity,y=Infinity,right=-Infinity,bottom=-Infinity;
  for(const s of strokes){
   // Endpoints and cubic controls bound the entire curve; account for
   // square/round caps and joins without depending on screen measurements.
   const points=s.points.concat(Object.values(s.handles||{}).flatMap(h=>[h.slice(0,2),h.slice(2)]));
   const pad=s.border*Math.SQRT1_2;
   for(const p of points){
    const u=s.x+p[0]*s.w/10000,v=s.y+p[1]*s.h/10000;
    x=Math.min(x,u-pad);y=Math.min(y,v-pad);right=Math.max(right,u+pad);bottom=Math.max(bottom,v+pad);
   }
  }
  const w=Math.max(8,right-x),h=Math.max(8,bottom-y);
  return {x:x-(w-(right-x))/2,y:y-(h-(bottom-y))/2,w,h};
 }
 function refitDrawing(l,strokes){
  const inkBox=inkBounds(strokes);
  if(!inkBox)return {...l,strokes};
  const existing=l.strokes.length>0;
  if(existing){
   const minW=8*l.inkBox.w/l.w,minH=8*l.inkBox.h/l.h;
   if(inkBox.w<minW){inkBox.x-=(minW-inkBox.w)/2;inkBox.w=minW}
   if(inkBox.h<minH){inkBox.y-=(minH-inkBox.h)/2;inkBox.h=minH}
  }
  // Padding above established the minimum in intrinsic units. Clamp the
  // converted dimensions against floating-point undershoot at that boundary.
  const w=existing?Math.max(8,l.w*inkBox.w/l.inkBox.w):inkBox.w,h=existing?Math.max(8,l.h*inkBox.h/l.inkBox.h):inkBox.h;
  const [cx,cy]=existing?inkPoint(l,[inkBox.x+inkBox.w/2,inkBox.y+inkBox.h/2]):[inkBox.x+w/2,inkBox.y+h/2];
  const x=cx-w/2,y=cy-h/2;
  if(w<8||h<8||w>7680||h>7680||Math.abs(x)>7680||Math.abs(y)>7680)throw Error("Drawing would exceed the supported layer bounds.");
  return {...l,strokes,inkBox,x,y,w,h,rotation:existing?l.rotation:0};
 }
 function strokeFrame(l,s){
  const [cx,cy]=inkPoint(l,[s.x+s.w/2,s.y+s.h/2]),w=s.w*l.w/l.inkBox.w,h=s.h*l.h/l.inkBox.h;
  return {x:cx-w/2,y:cy-h/2,w,h,rotation:l.rotation};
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
   gesture={tool,pointer,scope,points:[],color:style.color,width:style.width,spacing:1,limit:style.limit||7680,cap:style.cap||"round",dash:style.dash||"solid"};return true;
  }
  function point(p,scale=1,force=false){
   if(!gesture||!p.every(Number.isFinite))return false;
   p=p.map(n=>Math.max(-gesture.limit,Math.min(gesture.limit,n)));const list=gesture.points,last=list.at(-1);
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
 return {create,curve,geometry,selectionStrokeWidth,inkTransform,inkPoint,inkWidth,inkBounds,refitDrawing,strokeFrame};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=StudioTools;
