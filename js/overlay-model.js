// Versioned visual overlay document. No DOM or filesystem access in model helpers.
const OverlayModel=(()=>{
 const clamp=(n,min,max,fallback=min)=>Number.isFinite(Number(n))?Math.max(min,Math.min(max,Number(n))):fallback;
 const color=(v,f="#ffffff")=>/^#[0-9a-f]{6}$/i.test(v)?v:f;
 const str=(v,n=120)=>typeof v==="string"?v.slice(0,n):"";
 const components=["camera","lowerthird","social","scoreboard","goal","banner","chatframe","screen"];
 const types=["text","rectangle","ellipse","image",...components];
 const materials=["classic","chrome","synth","gold","molten","aurora","comic","ice","vhs","neon","spectrum","toxic","carbon","vapor","ocean","contrast"];
 const image=v=>typeof v==="string"&&v.length<=1500000&&/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(v)?v:"";
 const id=()=>globalThis.crypto?.randomUUID?.()||"layer-"+Math.random().toString(36).slice(2);
 function layer(type,props={}){
  type=types.includes(type)?type:"rectangle";
  const a={id:id(),type,name:{text:"Text",rectangle:"Rectangle",ellipse:"Ellipse",camera:"Camera frame",image:"Image",lowerthird:"Lower third",social:"Social card",scoreboard:"Scoreboard",goal:"Goal bar",banner:"Stream banner",chatframe:"Chat frame",screen:"Stream screen"}[type],x:100,y:100,w:type==="camera"?480:360,h:type==="text"?110:type==="camera"?270:160,rotation:0,opacity:100,visible:true,locked:false,fill:"#24243b",stroke:"#a970ff",border:type==="camera"?8:0,radius:type==="camera"?20:8,text:"Your text",font:"Arial",size:64,weight:"700",align:"center",material:"classic",source:"",subtitle:"",value:"0",target:"100",right:"AWAY",rightValue:"0",accent:"#a970ff",ink:"#ffffff",style:"classic",progress:50,layout:"standard"};
  return normalizeLayer({...a,...props,type});
 }
 const finishes=["classic","glass","neon","gold","carbon","ice","ocean","molten","chrome","minimal"];
 const partMap={camera:["border","corners","nameplate","title"],chatframe:["border","corners","nameplate","title"],scoreboard:["panel","title","leftScore","rightScore","rightTitle","subtitle","accent"],goal:["panel","title","value","track","progress"],screen:["panel","title","subtitle","accent"],lowerthird:["panel","title","subtitle","accent"],social:["panel","title","subtitle","accent"],banner:["panel","title","subtitle","accent"]};
 const textParts=["title","subtitle","leftScore","rightScore","rightTitle","value"];
 function normalizeParts(type,raw){
  const out={};for(const key of partMap[type]||[]){
   const p=raw?.[key];if(!p||typeof p!=="object")continue;
   const v={};
   if(finishes.includes(p.style))v.style=p.style;
   if(materials.includes(p.material))v.material=p.material;
   for(const k of ["fill","accent","ink"])if(/^#[0-9a-f]{6}$/i.test(p[k]))v[k]=p[k];
   if(typeof p.font==="string"&&p.font.trim())v.font=str(p.font,100);
   if(["400","700","900"].includes(p.weight))v.weight=p.weight;
   if(Number.isFinite(p.size))v.size=clamp(p.size,8,500);
   if(Number.isFinite(p.border))v.border=clamp(p.border,0,100);
   if(Number.isFinite(p.radius))v.radius=clamp(p.radius,0,1000);
   if(Number.isFinite(p.opacity))v.opacity=clamp(p.opacity,0,100);
   if(typeof p.visible==="boolean")v.visible=p.visible;
   if(Object.keys(v).length)out[key]=v;
  }return out;
 }
 function normalizeLayer(a){
  if(!a||!types.includes(a.type))throw Error("Unknown layer type");
  return {id:str(a.id,100)||id(),type:a.type,name:str(a.name)||"Layer",x:clamp(a.x,-7680,7680,0),y:clamp(a.y,-7680,7680,0),w:clamp(a.w,8,7680,360),h:clamp(a.h,8,7680,160),rotation:clamp(a.rotation,-360,360,0),opacity:clamp(a.opacity,0,100,100),visible:a.visible!==false,locked:a.locked===true,fill:color(a.fill,"#24243b"),stroke:color(a.stroke,"#a970ff"),border:clamp(a.border,0,100,0),radius:clamp(a.radius,0,1000,8),text:str(a.text,500),font:str(a.font,100)||"Arial",size:clamp(a.size,8,500,64),weight:["400","700","900"].includes(a.weight)?a.weight:"700",align:["left","center","right"].includes(a.align)?a.align:"center",material:materials.includes(a.material)?a.material:"classic",source:image(a.source),subtitle:str(a.subtitle,160),value:str(a.value,40),target:str(a.target,40),right:str(a.right,80),rightValue:str(a.rightValue,40),accent:color(a.accent,color(a.stroke,"#a970ff")),ink:color(a.ink,"#ffffff"),style:["classic","glass","neon","gold","carbon","ice","ocean","molten","chrome","minimal"].includes(a.style)?a.style:"classic",progress:clamp(a.progress,0,100,50),layout:["standard","compact","round","wide"].includes(a.layout)?a.layout:"standard",parts:normalizeParts(a.type,a.parts),imageFit:["contain","cover","fill"].includes(a.imageFit)?a.imageFit:"contain",imageX:clamp(a.imageX,0,100,50),imageY:clamp(a.imageY,0,100,50)};
 }
 function normalize(doc){
  if(!doc||doc.version!==1||!Array.isArray(doc.layers)||doc.layers.length>100)throw Error("Unsupported overlay project");
  const seen=new Set(),layers=doc.layers.map(a=>{const l=normalizeLayer(a);if(seen.has(l.id))l.id=id();seen.add(l.id);return l});
  return {version:1,name:str(doc.name)||"Untitled overlay",width:clamp(doc.width,320,3840,1920),height:clamp(doc.height,180,2160,1080),output:output(doc.output),layers};
 }
 function output(o={}){
  return {width:Math.round(clamp(o?.width,160,7680,1920)),height:Math.round(clamp(o?.height,90,4320,1080)),fit:o?.fit==="stretch"?"stretch":"fit"};
 }
 const library={
  camera:{name:"Webcam frame",w:480,h:270,border:10,radius:16,text:"YOUR CHANNEL",subtitle:"",style:"neon"},
  lowerthird:{name:"Lower third",w:760,h:160,text:"YOUR CHANNEL",subtitle:"FOLLOW FOR MORE",size:58,style:"glass",border:3,radius:16},
  social:{name:"Social handle",w:540,h:100,text:"@YourChannel",subtitle:"FOLLOW ON TWITCH",size:38,style:"minimal",radius:14},
  scoreboard:{name:"Scoreboard",w:900,h:150,text:"HOME",right:"AWAY",value:"0",rightValue:"0",subtitle:"MATCH 01",size:44,style:"carbon",radius:10},
  goal:{name:"Goal / progress",w:650,h:130,text:"SUBSCRIBER GOAL",value:"50",target:"100",progress:50,size:34,style:"neon",radius:14},
  banner:{name:"Stream banner",w:1120,h:105,text:"WELCOME TO THE STREAM",subtitle:"",size:42,style:"glass",radius:12},
  chatframe:{name:"Chat frame",w:430,h:740,text:"LIVE CHAT",subtitle:"",size:30,border:5,radius:18,style:"neon"},
  screen:{name:"Stream screen",w:1920,h:1080,text:"STARTING SOON",subtitle:"THE STREAM WILL BEGIN SHORTLY",size:112,style:"ocean",radius:0}
 };
 function component(kind,props={}){if(!library[kind])throw Error("Unknown component");return layer(kind,{...library[kind],...props})}
 function create(kind="blank"){
  const d={version:1,name:"Untitled overlay",width:1920,height:1080,layers:[]},add=(t,p)=>d.layers.push(layer(t,p));
  const bg=(fill="#131321")=>add("rectangle",{name:"Background",x:0,y:0,w:1920,h:1080,fill,radius:0,locked:true});
  const text=(text,x,y,w,h,size,extra={})=>add("text",{name:text,text,x,y,w,h,size,fill:"#ffffff",...extra});
  if(kind==="gaming"){
   d.layers.push(component("banner",{x:400,y:20,w:1120,h:76,text:"YOUR CHANNEL",style:"carbon",size:36}),component("camera",{x:1390,y:760,w:480,h:270}),component("social",{x:1390,y:1030,w:480,h:42,text:"@YourChannel",subtitle:"",size:25}));
   d.name="Gaming overlay";
  }else if(kind==="lower"){d.layers.push(component("lowerthird",{x:80,y:820}));d.name="Lower third"}
  else if(["starting","brb","ending"].includes(kind)){
   const title={starting:"STARTING SOON",brb:"BE RIGHT BACK",ending:"THANKS FOR WATCHING"}[kind];
   d.layers.push(component("screen",{x:0,y:0,text:title,subtitle:kind==="ending"?"SEE YOU NEXT STREAM":"THE STREAM WILL RESUME SHORTLY"}));d.name=title;
  }else if(library[kind]){
   const l=component(kind);l.x=(1920-l.w)/2;l.y=(1080-l.h)/2;d.layers.push(l);d.name=l.name;
  }
  return normalize(d);
 }
 function move(doc,id,delta){const i=doc.layers.findIndex(l=>l.id===id),j=i+delta;if(i<0||j<0||j>=doc.layers.length)return false;const [l]=doc.layers.splice(i,1);doc.layers.splice(j,0,l);return true}
 function encode(doc){return JSON.stringify(normalize(doc)).replace(/</g,"\\u003c")}
 function decode(html){const m=html.match(/<script type="application\/json" id="twitch-overlay-project">([\s\S]*?)<\/script>/);if(!m)return null;try{return normalize(JSON.parse(m[1]))}catch{return null}}
 return {create,layer,normalize,normalizeLayer,move,encode,decode,materials,component,library,components,output,partMap,textParts,finishes};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=OverlayModel;
