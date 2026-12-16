// Versioned visual overlay document. No DOM or filesystem access in model helpers.
const OverlayModel=(()=>{
 const clamp=(n,min,max,fallback=min)=>Number.isFinite(Number(n))?Math.max(min,Math.min(max,Number(n))):fallback;
 const color=(v,f="#ffffff")=>/^#[0-9a-f]{6}$/i.test(v)?v:f;
 const str=(v,n=120)=>typeof v==="string"?v.slice(0,n):"";
 const types=["text","rectangle","ellipse","camera","image"];
 const materials=["classic","chrome","synth","gold","molten","aurora","comic","ice","vhs","neon","spectrum","toxic","carbon","vapor","ocean","contrast"];
 const image=v=>typeof v==="string"&&v.length<=1500000&&/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(v)?v:"";
 const id=()=>globalThis.crypto?.randomUUID?.()||"layer-"+Math.random().toString(36).slice(2);
 function layer(type,props={}){
  type=types.includes(type)?type:"rectangle";
  const a={id:id(),type,name:{text:"Text",rectangle:"Rectangle",ellipse:"Ellipse",camera:"Camera frame",image:"Image"}[type],x:100,y:100,w:type==="camera"?480:360,h:type==="text"?110:type==="camera"?270:160,rotation:0,opacity:100,visible:true,locked:false,fill:"#24243b",stroke:"#a970ff",border:type==="camera"?8:0,radius:type==="camera"?20:8,text:"Your text",font:"Arial",size:64,weight:"700",align:"center",material:"classic",source:""};
  return normalizeLayer({...a,...props,type});
 }
 function normalizeLayer(a){
  if(!a||!types.includes(a.type))throw Error("Unknown layer type");
  return {id:str(a.id,100)||id(),type:a.type,name:str(a.name)||"Layer",x:clamp(a.x,-7680,7680,0),y:clamp(a.y,-7680,7680,0),w:clamp(a.w,8,7680,360),h:clamp(a.h,8,7680,160),rotation:clamp(a.rotation,-360,360,0),opacity:clamp(a.opacity,0,100,100),visible:a.visible!==false,locked:a.locked===true,fill:color(a.fill,"#24243b"),stroke:color(a.stroke,"#a970ff"),border:clamp(a.border,0,100,0),radius:clamp(a.radius,0,1000,8),text:str(a.text,500),font:str(a.font,100)||"Arial",size:clamp(a.size,8,500,64),weight:["400","700","900"].includes(a.weight)?a.weight:"700",align:["left","center","right"].includes(a.align)?a.align:"center",material:materials.includes(a.material)?a.material:"classic",source:image(a.source)};
 }
 function normalize(doc){
  if(!doc||doc.version!==1||!Array.isArray(doc.layers)||doc.layers.length>100)throw Error("Unsupported overlay project");
  const seen=new Set(),layers=doc.layers.map(a=>{const l=normalizeLayer(a);if(seen.has(l.id))l.id=id();seen.add(l.id);return l});
  return {version:1,name:str(doc.name)||"Untitled overlay",width:clamp(doc.width,320,3840,1920),height:clamp(doc.height,180,2160,1080),layers};
 }
 function create(kind="blank"){
  const d={version:1,name:"Untitled overlay",width:1920,height:1080,layers:[]},add=(t,p)=>d.layers.push(layer(t,p));
  const bg=(fill="#131321")=>add("rectangle",{name:"Background",x:0,y:0,w:1920,h:1080,fill,radius:0,locked:true});
  const text=(text,x,y,w,h,size,extra={})=>add("text",{name:text,text,x,y,w,h,size,fill:"#ffffff",...extra});
  if(kind==="camera"||kind==="gaming"){
   if(kind==="gaming"){add("rectangle",{name:"Header",x:0,y:0,w:1920,h:76,fill:"#171425",radius:0});text("YOUR CHANNEL",36,8,500,60,38,{align:"left",material:"aurora"});}
   add("camera",{name:"Webcam border",x:kind==="gaming"?1390:80,y:kind==="gaming"?750:80,w:480,h:270,stroke:"#a970ff",border:10,radius:18});
   add("rectangle",{name:"Nameplate",x:kind==="gaming"?1390:80,y:kind==="gaming"?1020:350,w:480,h:48,fill:"#21183a",radius:4});text("YOUR CHANNEL",kind==="gaming"?1402:92,kind==="gaming"?1020:350,456,48,30);
   d.name=kind==="gaming"?"Gaming overlay":"Webcam frame";
  }else if(kind==="lower"){
   add("rectangle",{name:"Lower third panel",x:80,y:820,w:760,h:160,fill:"#21183a",stroke:"#a970ff",border:3,radius:16});add("rectangle",{name:"Accent",x:80,y:820,w:12,h:160,fill:"#a970ff",radius:0});
   text("YOUR CHANNEL",112,840,690,75,58,{align:"left"});text("Follow for more",114,918,690,45,30,{align:"left",fill:"#c8b9f5"});d.name="Lower third";
  }else if(["starting","brb","ending"].includes(kind)){
   const label={starting:"STARTING SOON",brb:"BE RIGHT BACK",ending:"THANKS FOR WATCHING"}[kind];bg();add("rectangle",{name:"Accent line",x:640,y:650,w:640,h:8,fill:"#a970ff",radius:4});text(label,160,360,1600,220,112,{material:"aurora"});text(kind==="ending"?"SEE YOU NEXT STREAM":"THE STREAM WILL RESUME SHORTLY",220,590,1480,60,38,{fill:"#c8b9f5"});d.name=label;
  }
  return normalize(d);
 }
 function move(doc,id,delta){const i=doc.layers.findIndex(l=>l.id===id),j=i+delta;if(i<0||j<0||j>=doc.layers.length)return false;const [l]=doc.layers.splice(i,1);doc.layers.splice(j,0,l);return true}
 function encode(doc){return JSON.stringify(normalize(doc)).replace(/</g,"\\u003c")}
 function decode(html){const m=html.match(/<script type="application\/json" id="twitch-overlay-project">([\s\S]*?)<\/script>/);if(!m)return null;try{return normalize(JSON.parse(m[1]))}catch{return null}}
 return {create,layer,normalize,normalizeLayer,move,encode,decode,materials};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=OverlayModel;
