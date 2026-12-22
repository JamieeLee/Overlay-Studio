// Versioned visual overlay document. No DOM or filesystem access in model helpers.
function createOverlayModel(){
 const clamp=(n,min,max,fallback=min)=>Number.isFinite(Number(n))?Math.max(min,Math.min(max,Number(n))):fallback;
 const color=(v,f="#ffffff")=>typeof v==="string"&&/^#[0-9a-f]{6}$/i.test(v)?v:f;
 const str=(v,n=120)=>typeof v==="string"?v.slice(0,n):"";
 const components=["camera","lowerthird","social","scoreboard","goal","banner","chatframe","screen"];
 const shapes=["rectangle","ellipse","line","triangle","diamond","hexagon","arrow","ring"];
 const types=["text","image","video","path","drawing",...shapes,...components];
 const materials=["classic","chrome","synth","gold","molten","aurora","comic","ice","vhs","neon","spectrum","toxic","carbon","vapor","ocean","contrast"];
 const imageBytes=8*1024*1024,videoBytes=16*1024*1024,projectBytes=128*1024*1024;
 function video(v){
  if(typeof v!=="string"||v.length>Math.ceil(videoBytes/3)*4+24)return "";
  const prefix=/^data:video\/(?:webm|mp4);base64,/i.exec(v)?.[0];
  if(!prefix)return "";
  const n=v.length-prefix.length,padding=v.endsWith("==")?2:v.endsWith("=")?1:0;
  if(!n||n%4||n/4*3-padding>videoBytes)return "";
  return /^[a-z0-9+/]+={0,2}$/i.test(v.slice(prefix.length))?v:"";
 }
 // History retains immutable source strings by reference. Dropping a snapshot
 // also releases its references, including replaced or deleted media.
 function snapshot(value){
  const sources=[];
  const json=JSON.stringify(value,(key,v)=>key==="source"&&typeof v==="string"&&v.length?sources.push(v)-1:v);
  return {json,sources};
 }
 function restore({json,sources}){
  return JSON.parse(json,(key,v)=>key==="source"&&Number.isInteger(v)?sources[v]:v);
 }
 function sameSnapshot(a,b){
  return a.json===b.json&&a.sources.length===b.sources.length&&a.sources.every((s,i)=>s===b.sources[i]);
 }
 function image(v){
  if(typeof v!=="string"||v.length>Math.ceil(imageBytes/3)*4+24)return "";
  const prefix=/^data:image\/(png|jpeg|webp|gif);base64,/i.exec(v)?.[0];
  if(!prefix)return "";
  const raw=v.slice(prefix.length),padding=raw.endsWith("==")?2:raw.endsWith("=")?1:0;
  return raw.length>0&&raw.length%4===0&&raw.length*3/4-padding<=imageBytes&&/^[a-z0-9+/]+={0,2}$/i.test(raw)?v:"";
 }
 const id=()=>globalThis.crypto?.randomUUID?.()||"layer-"+Math.random().toString(36).slice(2);
 function layer(type,props={}){
  type=types.includes(type)?type:"rectangle";
  const a={id:id(),type,name:{text:"Text",rectangle:"Rectangle",ellipse:"Ellipse",line:"Divider",triangle:"Triangle",diamond:"Diamond",hexagon:"Hexagon",arrow:"Arrow",ring:"Ring",camera:"Camera frame",image:"Image",video:"Video",path:"Path",drawing:"Drawing layer",lowerthird:"Lower third",social:"Social card",scoreboard:"Scoreboard",goal:"Goal bar",banner:"Stream banner",chatframe:"Chat frame",screen:"Stream screen"}[type],x:100,y:100,w:type==="camera"?480:type==="line"?480:type==="ring"?160:360,h:type==="text"?110:type==="camera"?270:type==="line"?12:160,rotation:0,opacity:100,visible:true,locked:false,fill:"#24243b",stroke:"#a970ff",border:type==="camera"?8:type==="ring"?8:0,radius:type==="camera"?20:8,text:"Your text",font:"Arial",size:64,weight:"700",align:"center",material:"classic",source:"",subtitle:"",value:"0",target:"100",right:"AWAY",rightValue:"0",accent:"#a970ff",ink:"#ffffff",style:"classic",progress:50,layout:"standard"};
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
   if(["400","700","900"].includes(p.weight))v.weight=p.weight;if(["normal","italic"].includes(p.slant))v.slant=p.slant;
   if(Number.isFinite(p.size))v.size=clamp(p.size,8,500);
   if(Number.isFinite(p.border))v.border=clamp(p.border,0,100);
   if(Number.isFinite(p.radius))v.radius=clamp(p.radius,0,1000);
   if(Number.isFinite(p.opacity))v.opacity=clamp(p.opacity,0,100);
   if(typeof p.visible==="boolean")v.visible=p.visible;
   if(Array.isArray(p.effects))v.effects=normalizeEffects(p.effects);
   if(Object.keys(v).length)out[key]=v;
  }return out;
 }
 // Keep portable presentation settings only. Pairing, paths and custom CSS stay outside the collection.
 function messageStyle(m){
  const out={};
  for(const k of ["position","motion","direction","enterEffect","exitEffect","channelDisplay"])
   out[k]=str(m[k],50);
  for(const k of ["mirrorHorizontal","mirrorVertical","syncTransitions"])out[k]=m[k]===true;
  for(const k of ["padding","enterSeconds","exitSeconds","seconds"])out[k]=clamp(m[k],0,500,0);
  out.dimOpacity=clamp(m.dimOpacity,0,1,0);
  if(m.fx&&typeof m.fx==="object"){
   out.fx={};
   for(const k of ["font","slant","tracking","shadow","opacity","dx","dy","blur","outline","stroke","light","glow","fill","mid","end","angle","pace","depth","side","rimColor","rim","finish","particles","pulse"]){
    if(typeof m.fx[k]==="string"||Number.isFinite(m.fx[k]))out.fx[k]=typeof m.fx[k]==="string"?str(m.fx[k],100):m.fx[k];
   }
  }
  return out;
 }
 // Geometry is local to the layer. Copies and reusable assets own their curves.
 function geometryData(a){
  const points=(Array.isArray(a.points)?a.points:[]).slice(0,4096)
   .filter(p=>Array.isArray(p)&&p.length===2).map(p=>p.map(v=>Math.round(clamp(v,0,10000,0))));
  const handles={};
  for(let i=0;i<points.length;i++){
   const h=a.handles?.[i];
   if(Array.isArray(h)&&h.length===4)handles[i]=h.map(v=>Math.round(clamp(v,-20000,30000,0)));
  }
  return {points,closed:a.closed===true,handles};
 }
 // One drawing layer owns its strokes. No child stroke is a top-level
 // layer, event, animation track or scene identity.
 const strokeLimit=1024,drawingPointLimit=100000,drawingProjectPointLimit=200000;
 const drawingPointCount=l=>l?.type==="drawing"?l.strokes.reduce((n,s)=>n+s.points.length,0):0;
 function drawingPointsIn(doc,except){return [doc,...doc.variants].reduce((n,d)=>n+d.layers.reduce((sum,l)=>sum+(l===except?0:drawingPointCount(l)),0),0)}
 function drawingData(a){
  const raw=a.strokes??[];
  if(!Array.isArray(raw)||raw.length>strokeLimit)throw Error("Drawing layer exceeds its stroke limit.");
  const b=a.inkBox??(raw.length?null:{x:0,y:0,w:8,h:8});
  if(!b||!["x","y","w","h"].every(k=>typeof b[k]==="number"&&Number.isFinite(b[k]))||Math.abs(b.x)>30720||Math.abs(b.y)>30720||b.w<8||b.h<8||b.w>30720||b.h>30720)throw Error("Invalid drawing coordinate frame.");
  const seen=new Set();let total=0;
  const strokes=raw.map(s=>{
   if(!s||typeof s.id!=="string"||!s.id||s.id.length>100||seen.has(s.id))throw Error("Invalid or duplicate drawing stroke identity.");
   seen.add(s.id);
   if(!["x","y","w","h","border"].every(k=>typeof s[k]==="number"&&Number.isFinite(s[k]))||Math.abs(s.x)>30720||Math.abs(s.y)>30720||s.w<=0||s.h<=0||s.w>30720||s.h>30720||s.border<=0||s.border>1000)throw Error("Invalid drawing stroke geometry.");
   if(!Array.isArray(s.points)||s.points.length<2||s.points.length>4096||(total+=s.points.length)>drawingPointLimit||s.points.some(p=>!Array.isArray(p)||p.length!==2||p.some(v=>typeof v!=="number"||!Number.isFinite(v)||v<0||v>10000)))throw Error("Invalid or oversized drawing stroke.");
   if(s.handles!==undefined&&(!s.handles||typeof s.handles!=="object"||Object.entries(s.handles).some(([k,h])=>!/^\d+$/.test(k)||String(Number(k))!==k||Number(k)>=s.points.length||!Array.isArray(h)||h.length!==4||h.some(v=>typeof v!=="number"||!Number.isFinite(v)||v< -20000||v>30000))))throw Error("Invalid drawing stroke controls.");
   return {id:s.id,x:s.x,y:s.y,w:s.w,h:s.h,...geometryData(s),stroke:color(s.stroke),border:s.border,fill:color(s.fill,"#24243b"),
    cap:["round","square","butt"].includes(s.cap)?s.cap:"round",dash:["solid","dashed","dotted"].includes(s.dash)?s.dash:"solid"};
  });
  return {inkBox:{x:b.x,y:b.y,w:b.w,h:b.h},strokes};
 }
 function mediaData(a){
  return {
   mask:["oval","rounded","diamond","path"].includes(a.mask)?a.mask:"none",
   ...(a.mask==="path"&&a.maskPath?.points?{maskPath:geometryData(a.maskPath)}:{}),
   mirrorX:a.mirrorX===true,mirrorY:a.mirrorY===true,
   magnify:clamp(a.magnify,100,500,100),brightness:clamp(a.brightness,0,200,100),
   contrast:clamp(a.contrast,0,200,100),saturation:clamp(a.saturation,0,300,100),
   hue:clamp(a.hue,-180,180,0),soften:clamp(a.soften,0,30,0)
  };
 }
 function normalizeTimer(value){
  const seconds=Math.round(clamp(value.seconds,1,359999,300));
  const target=Number(value.target);
  return {seconds,target:Number.isSafeInteger(target)&&target>0&&target<8640000000000000?target:0,
   finish:["hide","message"].includes(value.finish)?value.finish:"zero",message:str(value.message,160)};
 }
 function materialSettings(raw){
  const result={};
  for(const k of ["mid","end","light","side","outline","shadow","rimColor"])if(/^#[0-9a-f]{6}$/i.test(raw?.[k]))result[k]=raw[k];
  for(const [k,max] of Object.entries({glow:36,opacity:100,depth:16,stroke:12,blur:32,rim:6,angle:360,pace:20})){
   if(Number.isFinite(raw?.[k]))result[k]=clamp(raw[k],k==="pace"?1:0,max);
  }
  return result;
 }
 function titleStack(width,height){
  const group=id(),size=Math.max(8,Math.floor(Math.min(width/13,height/8)));
  return ["WELCOME","Overlay Studio","TO THE STREAM"].map((text,i)=>layer("text",{
   text,group,name:["Top arch","Center title","Bottom bowl"][i],size:i===1?size:Math.round(size*.63),
   x:width*.05,w:width*.9,y:height*(.1+i*.29),h:height*.22,arc:(1-i)*72,fill:i===1?"#90f3db":"#ffffff"
  }));
 }
 // Shared values are copied into the destination. Published documents never
 // need the source project. Geometry, masks, identity and locks stay local.
 const families={
  palette:["fill","stroke","accent","ink","endColor","paint","paintAngle"],
  typography:["font","size","weight","slant","align","arc","warp","strength"],
  finish:["style","material","finishSettings","effects","border","radius"],
  motion:["motion"],
  drawing:["strokes","inkBox"],
  content:["text","subtitle","value","right","rightValue","progress","target","timer","marquee"]
 };
 // Component-part appearance can be shared independently; its local
 // visibility and opacity are always kept in the receiving scene.
 const partFields=["style","material","fill","accent","ink","font","weight","slant","size","border","radius","effects"];
 const linkKeys=type=>[...Object.keys(families).filter(k=>k!=="drawing"||type==="drawing"),...(partMap[type]||[]).map(k=>"part:"+k)];
 function inheritance(raw,type){
  if(!raw||!str(raw.scene,80)||!str(raw.layer,100)||!Array.isArray(raw.keys))return {};
  const keys=linkKeys(type).filter(k=>raw.keys.includes(k));
  return keys.length?{inherit:{scene:str(raw.scene,80),layer:str(raw.layer,100),...(str(raw.event,80)?{event:str(raw.event,80)}:{}),keys}}:{};
 }
 function normalizeLayer(a){
  if(!a||!types.includes(a.type))throw Error("Unknown layer type");
  const lettering=a.type==="text"?{
   stretchX:clamp(a.stretchX,1,10000,100),stretchY:clamp(a.stretchY,1,10000,100),
   ...(a.timer&&typeof a.timer==="object"&&!a.marquee?{timer:normalizeTimer(a.timer)}:{}),
   warp:["wave","double","bubble","bulge","pinch","perspective","circle"].includes(a.warp)?a.warp:"none",
   strength:clamp(a.strength,0,100,55),finishSettings:materialSettings(a.finishSettings),
   arc:clamp(a.arc,-180,180,0)
  }:{};
  const drawing=a.type==="drawing"?drawingData(a):a.type==="path"||a.type==="text"&&a.points?.length>=2?geometryData(a):{};
  const media=["image","video"].includes(a.type)?mediaData(a):{};
  const parents=a.group&&Array.isArray(a.parents)?[...new Set(a.parents.map(k=>str(k,80)).filter(k=>k&&k!==a.group))].slice(0,15):[];
  const paint=a.type==="text"||shapes.includes(a.type)?{
   paint:["linear","radial"].includes(a.paint)?a.paint:"material",endColor:color(a.endColor,"#8969fb"),paintAngle:clamp(a.paintAngle,0,360,90)
  }:{};
  return {...(["multiply","screen","overlay","darken","lighten","difference","soft-light","hard-light"].includes(a.blend)?{blend:a.blend}:{blend:"normal"}),...inheritance(a.inherit,a.type),...paint,...drawing,...media,...lettering,...(parents.length?{parents}:{}),...(a.type==="text"&&a.marquee?{marquee:messageStyle(a.marquee)}:{}),...(str(a.group,80)?{group:str(a.group,80)}:{}),id:str(a.id,100)||id(),type:a.type,name:str(a.name)||"Layer",x:clamp(a.x,-7680,7680,0),y:clamp(a.y,-7680,7680,0),w:clamp(a.w,8,7680,360),h:clamp(a.h,8,7680,160),rotation:clamp(a.rotation,-360,360,0),opacity:clamp(a.opacity,0,100,100),visible:a.visible!==false,locked:a.locked===true,fill:color(a.fill,"#24243b"),stroke:color(a.stroke,"#a970ff"),border:clamp(a.border,0,100,0),radius:clamp(a.radius,0,1000,8),text:str(a.text,500),font:str(a.font,100)||"Arial",size:clamp(a.size,8,500,64),weight:["400","700","900"].includes(a.weight)?a.weight:"700",align:["left","center","right"].includes(a.align)?a.align:"center",material:materials.includes(a.material)?a.material:"classic",source:a.type==="video"?video(a.source):image(a.source),subtitle:str(a.subtitle,160),value:str(a.value,40),target:str(a.target,40),right:str(a.right,80),rightValue:str(a.rightValue,40),accent:color(a.accent,color(a.stroke,"#a970ff")),ink:color(a.ink,"#ffffff"),style:["classic","glass","neon","gold","carbon","ice","ocean","molten","chrome","minimal"].includes(a.style)?a.style:"classic",progress:clamp(a.progress,0,100,50),layout:["standard","compact","round","wide"].includes(a.layout)?a.layout:"standard",parts:normalizeParts(a.type,a.parts),imageFit:["contain","cover","fill"].includes(a.imageFit)?a.imageFit:"contain",imageX:clamp(a.imageX,0,100,50),imageY:clamp(a.imageY,0,100,50),effects:normalizeEffects(a.effects),slant:a.slant==="italic"?"italic":"normal",motion:normalizeMotion(a.motion)};
 }
 const triggers={
  follow:["New follower","channel.follow","moderator:read:followers","followed!"],
  subscribe:["New subscriber","channel.subscribe","channel:read:subscriptions","subscribed!"],
  resub:["Resubscription message","channel.subscription.message","channel:read:subscriptions","subscribed for {amount} months!"],
  gift:["Gift subscriptions","channel.subscription.gift","channel:read:subscriptions","gifted {amount} subs!"],
  cheer:["Bits","channel.cheer","bits:read","cheered {amount} bits!"],
  raid:["Incoming raid","channel.raid","","raided with {amount} viewers!"],
  ad:["Twitch ad break","channel.ad_break.begin","channel:read:ads","Ad break · {amount} seconds"]
 };
 function normalizeAlert(a){
  if(!a||!Object.hasOwn(triggers,a.type))return null;
  return {type:a.type,seconds:clamp(a.seconds,1,60,6),client:/^[a-z0-9]{5,100}$/i.test(str(a.client))?a.client:""};
 }
 // Integral ticks cover millisecond input, 24/25/30/50/60 and 1001-based rates.
 const ticks=120000;
 const poseTime=t=>Math.round(clamp(t,0,60,0)*ticks)/ticks;
 function previewRange(range,duration){
  const total=poseTime(duration),start=poseTime(range?.start),end=Math.min(total,poseTime(range?.end??total));
  return start<end?{start,end}:{start:0,end:total};
 }
 const frameRate=rate=>[24,25,30,50,60].includes(rate)?rate:30;
 function timelineTime(time,rate,duration){
  const end=poseTime(duration),t=Math.min(end,poseTime(time));
  if(t===end)return end;
  const fps=frameRate(rate);
  return poseTime(Math.min(end,Math.round(t*fps)/fps));
 }
 function stepFrame(time,rate,delta,end){
  const period=ticks/frameRate(rate);
  const position=Math.round(poseTime(time)*ticks)/period;
  const frame=delta>0?Math.floor(position)+1:Math.ceil(position)-1;
  return poseTime(Math.min(end,frame*period/ticks));
 }
 function frames(raw){
  const unique=new Map();
  if(Array.isArray(raw))for(const f of raw.slice(0,60)){
   if(!f)continue;
   const time=poseTime(f.time);
   unique.set(time,{time,...(["linear","ease-in","ease-out","ease-in-out","steps(1, end)"].includes(f.ease)?{ease:f.ease}:{}),x:clamp(f.x,-7680,7680,0),y:clamp(f.y,-4320,4320,0),scale:clamp(f.scale,0,500,100),angle:clamp(f.angle,-1080,1080,0),opacity:clamp(f.opacity,0,100,100)});
  }
  return [...unique.values()].sort((a,b)=>a.time-b.time);
 }
 function alertDesigns(doc){
  if(!doc.alert)return [doc];
  const {variants,...current}=doc;
  const designs=[current,...(variants||[]).map(v=>({...current,alert:{...v.alert,client:doc.alert.client},layers:v.layers}))];
  const order=Object.keys(triggers);
  return designs.sort((a,b)=>order.indexOf(a.alert.type)-order.indexOf(b.alert.type));
 }
 function activate(doc,type,seconds,client,copy=false){
  const all=doc.alert?alertDesigns(doc):[];
  const existing=all.find(a=>a.alert.type===type);
  const layers=existing?.layers||(copy?doc.layers:alertPreset(type,"orbit",seconds,doc.width,doc.height));
  return normalize({...doc,layers,purpose:"stream",alert:{type,seconds,client},variants:all.filter(a=>a!==existing)});
 }
 function normalize(doc){
  if(!doc||doc.version!==1||!Array.isArray(doc.layers)||doc.layers.length>100)throw Error("Unsupported overlay project");
  let drawingPoints=0;
  const normalizeLayers=items=>{
   if(!Array.isArray(items)||items.length>100)throw Error("Unsupported alert layers");
   const seen=new Set();
   return items.map(a=>{const l=normalizeLayer(a);if(l.type==="drawing"&&(drawingPoints+=drawingPointCount(l))>drawingProjectPointLimit)throw Error("Project drawing point budget exceeded.");if(seen.has(l.id))l.id=id();seen.add(l.id);return l});
  };
  const layers=normalizeLayers(doc.layers),alert=normalizeAlert(doc.alert),variants=[];
  if(alert&&Array.isArray(doc.variants)){
   const types=new Set([alert.type]);
   for(const item of doc.variants.slice(0,Object.keys(triggers).length-1)){
    const next=normalizeAlert(item?.alert);
    if(!next||types.has(next.type))continue;
    types.add(next.type);
    variants.push({alert:{...next,client:alert.client},layers:normalizeLayers(item.layers)});
   }
  }
  return {version:1,...(doc.collection===true?{collection:true}:{}),sourceId:/^[a-z0-9-]{8,80}$/i.test(str(doc.sourceId))?doc.sourceId:id(),alert,variants,name:str(doc.name)||"Untitled overlay",width:clamp(doc.width,160,7680,1920),height:clamp(doc.height,90,4320,1080),purpose:["stream","channel","social"].includes(doc.purpose)?doc.purpose:"stream",output:output(doc.output),layers};
 }
 function resizeCanvas(doc,width,height,center=true,match=true){
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<160||height<90||width>7680||height>4320)throw Error("Invalid canvas dimensions");
  const dx=center?(width-doc.width)/2:0,dy=center?(height-doc.height)/2:0;
  const layers=[doc,...doc.variants].flatMap(d=>d.layers);
  if(layers.some(l=>Math.abs(l.x+dx)>7680||Math.abs(l.y+dy)>7680))throw Error("Choose Keep X and Y positions to keep distant layers in range.");
  for(const l of layers){l.x+=dx;l.y+=dy}
  doc.width=width;doc.height=height;
  if(match)doc.output=output({...doc.output,width,height});
 }
 function output(o={}){
  return {width:Math.round(clamp(o?.width,160,7680,1920)),height:Math.round(clamp(o?.height,90,4320,1080)),fit:o?.fit==="stretch"?"stretch":"fit"};
 }
 const library={
  camera:{name:"Webcam frame",w:480,h:270,border:10,radius:16,text:"Overlay Studio",subtitle:"",style:"neon"},
  lowerthird:{name:"Lower third",w:760,h:160,text:"Overlay Studio",subtitle:"FOLLOW FOR MORE",size:58,style:"glass",border:3,radius:16},
  social:{name:"Social handle",w:540,h:100,text:"Overlay Studio",subtitle:"FOLLOW ON TWITCH",size:38,style:"minimal",radius:14},
  scoreboard:{name:"Scoreboard",w:900,h:150,text:"HOME",right:"AWAY",value:"0",rightValue:"0",subtitle:"MATCH 01",size:44,style:"carbon",radius:10},
  goal:{name:"Goal / progress",w:650,h:130,text:"SUBSCRIBER GOAL",value:"50",target:"100",progress:50,size:34,style:"neon",radius:14},
  banner:{name:"Stream banner",w:1120,h:105,text:"WELCOME TO THE STREAM",subtitle:"",size:42,style:"glass",radius:12},
  chatframe:{name:"Chat frame",w:430,h:740,text:"LIVE CHAT",subtitle:"",size:30,border:5,radius:18,style:"neon"},
  screen:{name:"Stream screen",w:1920,h:1080,text:"STARTING SOON",subtitle:"THE STREAM WILL BEGIN SHORTLY",size:112,style:"ocean",radius:0}
 };
 function component(kind,props={}){if(!library[kind])throw Error("Unknown component");return layer(kind,{...library[kind],...props})}
 const catalog=[
  ["starting","Screens","screen","Starting soon",{text:"STARTING SOON",subtitle:"THE STREAM WILL BEGIN SHORTLY"}],
  ["brb","Screens","screen","Be right back",{text:"BE RIGHT BACK",subtitle:"THE STREAM WILL RESUME SHORTLY"}],
  ["ending","Screens","screen","Stream ending",{text:"THANKS FOR WATCHING",subtitle:"SEE YOU NEXT STREAM"}],
  ["offline","Screens","screen","Offline screen",{text:"OFFLINE",subtitle:"FOLLOW TO CATCH THE NEXT STREAM"}],
  ["technical","Screens","screen","Technical difficulties",{text:"TECHNICAL DIFFICULTIES",subtitle:"WE WILL BE BACK SHORTLY",style:"carbon",accent:"#f5a64d"}],
  ["camera","Frames","camera","Webcam frame",{}],
  ["roundcam","Frames","camera","Round webcam",{w:320,h:320,layout:"round",style:"glass"}],
  ["portraitcam","Frames","camera","Portrait webcam",{w:300,h:450,style:"glass"}],
  ["gameframe","Frames","camera","Gameplay frame",{w:1280,h:720,text:"",border:6,radius:10,style:"carbon"}],
  ["chatframe","Frames","chatframe","Chat frame",{}],
  ["chatpulse","Frames","chatframe","Chat · Pulse",{text:"STREAM CHAT",style:"neon",stroke:"#32f1c4",accent:"#32f1c4",motion:{entrance:"zoom",transition:.4},effects:[{kind:"pulse",color:"#32f1c4",intensity:75}]}],
  ["chatfrost","Frames","chatframe","Chat · Frost",{text:"LIVE CHAT",style:"ice",radius:34,border:10,motion:{entrance:"fade",transition:.7},effects:[{kind:"shimmer",color:"#93eaff",intensity:90,speed:65}]}],
  ["chatvolt","Frames","chatframe","Chat · Voltage",{text:"CHAT",style:"carbon",accent:"#ffdb4f",radius:3,border:8,motion:{entrance:"fade",transition:.3},effects:[{kind:"electric",color:"#ffdb4f",intensity:80,speed:80}]}],
  ["lowerthird","Labels","lowerthird","Lower third",{}],
  ["social","Labels","social","Social handle",{}],
  ["banner","Labels","banner","Stream banner",{}],
  ["section","Labels","banner","Section header",{w:420,h:78,text:"LIVE NOW",size:38,style:"minimal"}],
  ["guest","Labels","lowerthird","Guest nameplate",{w:540,h:110,text:"GUEST NAME",subtitle:"SPECIAL GUEST",size:42}],
  ["nowplaying","Labels","lowerthird","Now playing",{w:600,h:110,text:"NOW PLAYING",subtitle:"ARTIST / TRACK",size:42,style:"carbon"}],
  ["live","Labels","banner","Live badge",{w:320,h:100,text:"● LIVE",size:58,fill:"#7d2435",accent:"#ff6262",style:"classic"}],
  ["scoreboard","Widgets","scoreboard","Scoreboard",{}],
  ["goal","Widgets","goal","Goal bar",{}],
  ["event","Widgets","lowerthird","Event / alert card",{w:620,h:180,text:"THANK YOU!",subtitle:"NEW FOLLOWER / SUBSCRIBER",style:"neon"}],
  ["schedule","Widgets","lowerthird","Schedule card",{w:640,h:190,text:"NEXT STREAM",subtitle:"FRIDAY · 7 PM",style:"glass"}],
  ["info","Widgets","lowerthird","Information panel",{w:720,h:170,text:"STREAM RULES",subtitle:"BE KIND · HAVE FUN",style:"minimal"}],
  ["channelpanel","Channel graphics","screen","Channel panel",{w:320,h:100,text:"ABOUT ME",subtitle:"WELCOME TO THE CHANNEL",size:30,style:"glass"}],
  ["channelbanner","Channel graphics","screen","Channel banner",{w:1200,h:480,text:"Overlay Studio",subtitle:"STREAMS · COMMUNITY · GAMES",size:90,style:"carbon"}],
  ["schedulegraphic","Channel graphics","screen","Schedule graphic",{w:1200,h:675,text:"STREAM SCHEDULE",subtitle:"MON · WED · FRI  |  7 PM",size:82,style:"ocean"}],
  ["socialsquare","Social media","screen","Square announcement",{w:1080,h:1080,text:"GOING LIVE",subtitle:"JOIN ME ON TWITCH",size:100,style:"neon"}],
  ["socialwide","Social media","screen","Wide announcement",{w:1200,h:675,text:"LIVE TONIGHT",subtitle:"JOIN ME ON TWITCH",size:90,style:"chrome"}],
  ["socialstory","Social media","screen","Vertical announcement",{w:1080,h:1920,text:"LIVE NOW",subtitle:"JOIN THE STREAM",size:110,style:"ocean"}],
  ["socialheader","Social media","screen","Wide profile header",{w:1500,h:500,text:"Overlay Studio",subtitle:"FOLLOW FOR STREAM UPDATES",size:95,style:"glass"}],
  ["thumbnail","Social media","screen","Video thumbnail",{w:1280,h:720,text:"STREAM HIGHLIGHTS",subtitle:"Overlay Studio",size:96,style:"carbon"}]
 ].map(([key,category,type,name,props])=>({key,category:category==="Screens"?"Stream screens":["Frames","Labels","Widgets"].includes(category)?"Live stream":category,type,name,props,purpose:category==="Channel graphics"?"channel":category==="Social media"?"social":"stream"}));
 function preset(key,props={}){const p=catalog.find(x=>x.key===key);if(!p)throw Error("Unknown preset");return component(p.type,{...p.props,name:p.name,...props})}
 function normalizeMotion(m={}){
  return {...(["loop","alternate"].includes(m?.repeat)?{repeat:m.repeat}:{}),frames:frames(m?.frames),easing:["ease-in","ease-out","ease-in-out","steps(1, end)"].includes(m?.easing)?m.easing:"linear",kind:["static","scroll","float","sway"].includes(m?.kind)?m.kind:"static",direction:["left","right","up","down"].includes(m?.direction)?m.direction:"left",seconds:clamp(m?.seconds,.5,300,12),entrance:["none","fade","zoom"].includes(m?.entrance)?m.entrance:"none",exit:["none","fade","zoom"].includes(m?.exit)?m.exit:"none",transition:clamp(m?.transition,.1,10,.6),hold:clamp(m?.hold,0,3600,0)};
 }
 function place(l,width,height,anchor,padding=0){
  const [x,y]=anchor.split("-");if(!["left","center","right"].includes(x)||!["top","middle","bottom"].includes(y))return l;
  l.x=x==="left"?padding:x==="right"?width-l.w-padding:(width-l.w)/2;l.y=y==="top"?padding:y==="bottom"?height-l.h-padding:(height-l.h)/2;return l;
 }
 const effectKinds=["glow","pulse","fire","electric","shimmer","shadow","wipe"];
 function normalizeEffects(raw){
  if(!Array.isArray(raw))return [];
  const seen=new Set(),out=[];
  for(const e of raw){if(!e||!effectKinds.includes(e.kind)||seen.has(e.kind))continue;seen.add(e.kind);out.push({kind:e.kind,
   ...(e.core&&/^#[0-9a-f]{6}$/i.test(e.core)?{core:e.core}:{}),
   ...(Number.isFinite(e.softness)?{softness:clamp(e.softness,1,24)}:{}),
   ...(e.reverse===true?{reverse:true}:{}),...(["surface","outline","ambient"].includes(e.area)?{area:e.area}:{}),color:color(e.color,e.kind==="fire"?"#ff762c":"#85f1d6"),intensity:clamp(e.intensity,0,100,60),speed:clamp(e.speed,10,200,100),enabled:e.enabled!==false});}
  return out;
 }
 const alertLooks=[
  ["orbit","Orbit","Zoom"],["signal","Signal","Slide in"],
  ["ticket","Encore","Bounce"],["neon","Afterglow","Float"],
  ["line","Broadcast","Sweep"],["halo","Halo","Orbit rings"],["clear","Blank","Start empty"]
 ];
 function alertPreset(type,key="orbit",seconds=6,width=1920,height=1080){
  if(!Object.hasOwn(triggers,type)||!alertLooks.some(a=>a[0]===key))throw Error("Unknown event preset");
  const layers=[],user=type==="ad"?"{channel}":"{user}",event=triggers[type][3];
  const add=(kind,name,x,y,w,h,fill,props={})=>layers.push(layer(kind,{name,x,y,w,h,fill,...props}));
  const box=(name,x,y,w,h,color,props={})=>add("rectangle",name,x,y,w,h,color,props);
  const text=(name,value,x,y,w,h,size,fill,props={})=>add("text",name,x,y,w,h,fill,{size,text:value,weight:"900",...props});
  const fx=(kind,color)=>[{kind,color,intensity:65,speed:90}];
  const timeline=(start,overshoot,exit)=>({frames:[
   {time:0,...start,opacity:0},{time:.08*seconds,...overshoot},{time:.14*seconds},
   {time:.89*seconds},{time:seconds,...exit,opacity:0}
  ]});
  let motion={entrance:"zoom",transition:.35};
  if(key==="orbit"){
   box("Panel",490,393,940,294,"#171629",{radius:32,border:3,stroke:"#8475ff"});
   box("Accent",540,447,9,186,"#72f5cf",{effects:fx("pulse","#72f5cf")});
   text("Display name",user,565,433,825,106,70,"#72f5cf");
   text("Event text",event,565,545,825,86,42,"#ffffff");
  }else if(key==="signal"){
   motion=timeline({x:-600},{x:22},{x:600});
   box("Lower third",115,816,1010,166,"#0b1d34",{radius:4,border:2,stroke:"#40c8ff"});
   add("diamond","Signal",80,848,100,100,"#40c8ff",{effects:fx("glow","#268af6")});
   text("Display name",user,208,823,858,83,59,"#ffffff",{align:"left"});
   text("Event text",event,208,906,870,58,36,"#71dbff",{align:"left"});
  }else if(key==="ticket"){
   motion=timeline({scale:35,y:190,angle:-9},{scale:108,y:-14,angle:3},{y:-190,scale:75});
   add("ellipse","Sun",738,245,444,444,"#ffd05c",{effects:fx("glow","#f58b36")});
   add("ring","Orbit",708,215,504,504,"#ffce59",{border:8,stroke:"#fff4c4"});
   box("Nameplate",480,382,960,120,"#ffd05c",{radius:60});
   text("Display name",user,460,377,1000,130,78,"#431725");
   box("Ribbon",460,554,1000,112,"#a42d46",{radius:56});
   text("Event text",event,480,564,960,92,43,"#fff8df");
  }else if(key==="neon"){
   motion={entrance:"fade",transition:.5,kind:"float",seconds:3};
   text("Display name",user,270,358,1380,173,104,"#ff91ea",{effects:fx("glow","#d936ef"),slant:"italic"});
   box("Light bar",628,540,664,6,"#9af5ff",{effects:fx("pulse","#64eaff")});
   text("Event text",event,360,572,1200,95,50,"#f4eaff");
  }else if(key==="halo"){
   motion=timeline({scale:45,angle:-12},{scale:106,angle:2},{scale:80,y:-60});
   add("ring","Outer halo",704,284,512,512,"#151022",{border:6,stroke:"#ffc866",effects:fx("glow","#ff7b36")});
   add("ring","Inner halo",731,311,458,458,"#151022",{border:2,stroke:"#ffe5c3"});
   box("Ribbon",404,466,1112,148,"#241533",{radius:74,border:3,stroke:"#ffbd77"});
   text("Display name",user,444,478,1032,72,58,"#fff7ec");
   text("Event text",event,444,552,1032,50,32,"#ffca85");
  }else if(key==="line"){
   motion=timeline({y:-160},{y:10},{y:-165});
   box("Top strip",0,0,1920,118,"#13151d",{radius:0});
   box("Sweep",0,112,1920,6,"#ff6335",{radius:0,effects:fx("shimmer","#ffda81")});
   text("Display name",user,70,13,679,82,52,"#ff9460",{align:"right"});
   text("Event text",event,800,13,1070,82,43,"#ffffff",{align:"left"});
  }
  const k=Math.min(width/1920,height/1080);
  return layers.map(l=>normalizeLayer({...l,x:(width-1920*k)/2+l.x*k,y:(height-1080*k)/2+l.y*k,w:l.w*k,h:l.h*k,size:l.size*k,motion}));
 }
 function create(kind="blank"){
  const d={version:1,name:"Untitled overlay",width:1920,height:1080,layers:[]},add=(t,p)=>d.layers.push(layer(t,p));
  const text=(text,x,y,w,h,size,extra={})=>add("text",{name:text,text,x,y,w,h,size,fill:"#ffffff",...extra});
  if(kind.startsWith("alert-")&&Object.hasOwn(triggers,kind.slice(6))){
   const type=kind.slice(6);
   d.alert=normalizeAlert({type});d.name=triggers[type][0];
   d.layers=alertPreset(type);
  }else if(kind==="thumbnail"){
   Object.assign(d,{name:"Video thumbnail",width:1280,height:720,purpose:"social",output:output({width:1280,height:720})});
   add("rectangle",{name:"Background",x:0,y:0,w:1280,h:720,radius:0,fill:"#14132b"});
   add("rectangle",{name:"Accent",x:85,y:189,w:12,h:343,radius:6,fill:"#7df1d0"});
   text("Overlay Studio",140,175,950,74,46,{align:"left",fill:"#7df1d0",name:"Channel"});
   text("HIGHLIGHTS",132,359,1090,192,152,{align:"left",weight:"900",slant:"italic",name:"Headline"});
   text("STREAM",136,240,950,140,114,{align:"left",weight:"900",name:"Title"});
  }else if(kind==="gaming"){
   d.layers.push(component("banner",{x:400,y:20,w:1120,h:76,text:"Overlay Studio",style:"carbon",size:36}),component("camera",{x:1390,y:760,w:480,h:270}),component("social",{x:1390,y:1030,w:480,h:42,text:"Overlay Studio",subtitle:"",size:25}));
   d.name="Gaming overlay";
  }else if(kind==="lower"){d.layers.push(component("lowerthird",{x:80,y:820}));d.name="Lower third"}
  else if(["starting","brb","ending"].includes(kind)){
   const title={starting:"STARTING SOON",brb:"BE RIGHT BACK",ending:"THANKS FOR WATCHING"}[kind];
   d.layers.push(component("screen",{x:0,y:0,text:title,subtitle:catalog.find(item=>item.key===kind).props.subtitle}));d.name=title;
  }else if(catalog.some(p=>p.key===kind)){
   const p=catalog.find(p=>p.key===kind),l=preset(kind);d.purpose=p.purpose;if(p.purpose!=="stream"){d.width=l.w;d.height=l.h;d.output=output({width:l.w,height:l.h});}place(l,d.width,d.height,"center-middle");d.layers.push(l);d.name=l.name;
  }else if(library[kind]){
   const l=component(kind);l.x=(1920-l.w)/2;l.y=(1080-l.h)/2;d.layers.push(l);d.name=l.name;
  }
  return normalize(d);
 }
 function move(doc,id,delta){const i=doc.layers.findIndex(l=>l.id===id),j=i+delta;if(i<0||j<0||j>=doc.layers.length)return false;const [l]=doc.layers.splice(i,1);doc.layers.splice(j,0,l);return true}
 function encode(doc){return JSON.stringify(normalize(doc)).replace(/</g,"\\u003c")}
 function readVisual(html){
  const marker=/<script type="application\/json" id="twitch-overlay-project">/;
  if(!marker.test(html))return null;
  const m=html.match(/<script type="application\/json" id="twitch-overlay-project">([\s\S]*?)<\/script>/);
  if(!m)throw Error("Incomplete visual project. Open an intact copy or recovery backup.");
  let input;
  try{input=JSON.parse(m[1])}catch{throw Error("Corrupted visual project. Open an intact copy or recovery backup.")}
  const result=normalize(input);
  if(input.sourceId!=null&&input.sourceId!==""&&input.sourceId!==result.sourceId)throw Error("Invalid source identity.");
  if(input.alert&&!result.alert||(input.variants?.length||0)!==result.variants.length)throw Error("Unsupported or duplicate alert variant.");
  for(const [i,raw] of [input,...(input.variants||[])].entries()){
   const current=[result,...result.variants][i];
   const ids=new Set();
   for(const [j,l] of raw.layers.entries()){
    if(l.id&&ids.has(l.id))throw Error("Duplicate layer identity.");
    if(l.id)ids.add(l.id);
    if(l.id!=null&&l.id!==""&&l.id!==current.layers[j].id)throw Error("Invalid layer identity.");
    if(["image","video"].includes(l.type)&&l.source&&current.layers[j].source!==l.source)throw Error("Invalid or oversized embedded media in "+current.layers[j].name+".");
   }
  }
  return result;
 }
 function decode(html){try{return readVisual(html)}catch{return null}}
 return {strokeLimit,drawingPointLimit,drawingProjectPointLimit,drawingPointCount,drawingPointsIn,poseTime,previewRange,stepFrame,timelineTime,families,linkKeys,partFields,titleStack,imageBytes,videoBytes,projectBytes,snapshot,restore,sameSnapshot,resizeCanvas,alertLooks,alertPreset,triggers,normalizeAlert,activate,alertDesigns,create,layer,normalize,normalizeLayer,move,encode,decode,readVisual,materials,component,library,components,output,partMap,textParts,finishes,shapes,catalog,preset,effectKinds,normalizeEffects,normalizeMotion,place};
}
const OverlayModel=createOverlayModel();
if(typeof module!=="undefined"&&module.exports)module.exports=OverlayModel;
