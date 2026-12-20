// Convert a constrained, inert SVG document into Studio layers. Never append
// untrusted XML or attributes to a live document. Keep raster import separate.
function readStudioSVG(xml,name,M){
 if(xml.length>2*1024*1024||/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(xml))throw Error("Choose an SVG under 2 MiB without DTDs, entities or linked styles.");
 const root=new DOMParser().parseFromString(xml,"image/svg+xml").documentElement;
 const reject=detail=>{throw Error("SVG — "+detail+". Import media can create a flattened still instead.")};
 if(root.localName!=="svg"||root.namespaceURI!=="http://www.w3.org/2000/svg"||root.querySelector("parsererror"))reject("invalid document");
 if(root.querySelectorAll("*").length>500)reject("too many elements");
 function number(e,k,fallback=0){
  const raw=e.getAttribute(k);
  if(raw===null)return fallback;
  if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?(?:px)?$/i.test(raw.trim())||!Number.isFinite(parseFloat(raw)))reject("unsupported "+k);
  return parseFloat(raw);
 }
 const view=root.getAttribute("viewBox")?.trim().split(/[ ,\t\n]+/).map(Number);
 if(view&&(view.length!==4||!view.every(Number.isFinite)))reject("invalid viewBox");
 const [ox,oy,w,h]=view||[0,0,number(root,"width"),number(root,"height")];
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<160||h<90||w>7680||h>4320)reject("canvas outside 160 × 90 to 7680 × 4320");
 const doc=M.create(),warnings=new Set();
 Object.assign(doc,{width:w,height:h,name:name.slice(0,120),output:M.output({width:w,height:h})});
 if(view&&(number(root,"width",w)!==w||number(root,"height",h)!==h))warnings.add("Canvas uses viewBox dimensions.");
 function color(value){
  if(/^#[0-9a-f]{6}$/i.test(value))return value;
  if(/^#[0-9a-f]{3}$/i.test(value))return "#"+[...value.slice(1)].map(c=>c+c).join("");
  if(!/^([a-z]+|rgb\([0-9 ,.]+\))$/i.test(value)||!CSS.supports("color",value)||/currentcolor|inherit|revert|unset|transparent|initial/i.test(value))reject("unsupported paint");
  const ctx=document.createElement("canvas").getContext("2d");
  ctx.fillStyle=value;
  if(!/^#[0-9a-f]{6}$/i.test(ctx.fillStyle))reject("unsupported color");
  return ctx.fillStyle;
 }
 const accepted={svg:"width height viewBox xmlns version",g:"",rect:"x y width height rx ry",circle:"cx cy r",ellipse:"cx cy rx ry",text:"x y font-family font-size font-weight font-style text-anchor",line:"x1 y1 x2 y2",polygon:"points",polyline:"points"};
 function walk(e,base,groups){
  const kind=e.localName;
  if(groups.length>15)reject("nesting exceeds 15 groups");
  if(["metadata","title","desc"].includes(kind))return;
  if(!Object.hasOwn(accepted,kind)||kind==="svg"&&e!==root)reject("unsupported element "+kind.slice(0,40));
  const attrs=new Set(("id fill stroke stroke-width opacity visibility display "+accepted[kind]).split(" "));
  for(const a of e.attributes)if(!attrs.has(a.name))reject("unsupported "+a.name.slice(0,40));
  const paint={fill:e.getAttribute("fill")??base.fill,stroke:e.getAttribute("stroke")??base.stroke,
   border:number(e,"stroke-width",base.border),visible:base.visible&&e.getAttribute("visibility")!=="hidden"&&e.getAttribute("display")!=="none"};
  const opacity=number(e,"opacity",1);
  if(opacity<0||opacity>1)reject("invalid opacity");
  if(kind==="svg"||kind==="g"){
   if(opacity!==1)reject("group opacity");
   const ancestry=kind==="g"?[...groups,crypto.randomUUID()]:groups;
   for(const child of e.children)walk(child,paint,ancestry);
   return;
  }
  if(e.children.length||doc.layers.length>=100)reject("nested content or more than 100 layers");
  const stroke=paint.stroke!=="none"&&paint.border>0;
  let type=kind,x=number(e,"x"),y=number(e,"y"),width=0,height=0;
  const info={name:e.id||kind,opacity:opacity*100,visible:paint.visible,group:groups[0],parents:groups.slice(1),
   radius:0,border:stroke?paint.border:0,stroke:stroke?color(paint.stroke):"#000000"};
  if(info.border>100)reject("stroke exceeds 100 px");
  if(kind==="line"||kind==="polygon"||kind==="polyline"){
   const a=kind==="line"?["x1","y1","x2","y2"].map(k=>number(e,k)):e.getAttribute("points")?.trim().split(/[ ,\t\n]+/).map(Number);
   if(!a||a.length%2||a.length<4||a.length>8192||!a.every(Number.isFinite))reject("invalid points");
   const xs=a.filter((_,i)=>!(i%2)),ys=a.filter((_,i)=>i%2);
   x=Math.min(...xs);y=Math.min(...ys);
   width=Math.max(8,Math.max(...xs)-x);height=Math.max(8,Math.max(...ys)-y);
   type="path";info.closed=kind==="polygon";
   if(kind==="polyline"&&paint.fill!=="none"||!info.closed&&!stroke)reject("unsupported open path paint");
   info.points=xs.map((v,i)=>[10000*(v-x)/width,10000*(ys[i]-y)/height]);
   warnings.add("Path nodes use Studio precision and round stroke caps.");
  }else if(kind==="rect"){
   type="rectangle";width=number(e,"width");height=number(e,"height");
   info.radius=number(e,"rx",number(e,"ry"));
   if(info.radius!==number(e,"ry",info.radius)||info.radius<0||info.radius>1000)reject("unsupported corner radius");
  }else if(kind==="circle"||kind==="ellipse"){
   type="ellipse";width=2*number(e,kind==="circle"?"r":"rx");height=2*number(e,kind==="circle"?"r":"ry");
   x=number(e,"cx")-width/2;y=number(e,"cy")-height/2;
  }else{
   const anchor=e.getAttribute("text-anchor")||"start";
   info.text=e.textContent;info.font=e.getAttribute("font-family")||"Arial";
   info.size=number(e,"font-size",16);info.weight=e.getAttribute("font-weight")||"400";
   if(info.weight==="bold")info.weight="700";
   if(info.weight==="normal")info.weight="400";
   info.slant=e.getAttribute("font-style")||"normal";
   if(!["400","700","900"].includes(info.weight)||!["normal","italic"].includes(info.slant)||info.text.length>500||info.size<8||info.size>500||info.font.length>100||!["start","middle","end"].includes(anchor))reject("unsupported text attributes");
   width=w;height=info.size*1.4;info.align=anchor==="middle"?"center":anchor==="end"?"right":"left";
   x-=anchor==="middle"?w/2:anchor==="end"?w:0;y-=info.size*1.05;
   info.finishSettings={opacity:0};
   warnings.add("Text stays editable. Check font substitution, spacing, baseline and shadow.");
  }
  if(paint.fill==="none"&&type!=="path"||info.closed&&paint.fill==="none")reject("unfilled shape");
  if(stroke&&type!=="path")warnings.add("Check stroke placement against the original.");
  if(type!=="path"||info.closed)info.fill=color(paint.fill);
  if(width<8||height<8||width>7680||height>7680||Math.abs(x-ox)>7680||Math.abs(y-oy)>7680)reject("layer outside supported geometry");
  doc.layers.push(M.layer(type,{...info,x:x-ox,y:y-oy,w:width,h:height}));
 }
 walk(root,{fill:"#000000",stroke:"none",border:1,visible:true},[]);
 if(!doc.layers.length)reject("no editable graphics");
 return {doc,warnings:[...warnings]};
}
