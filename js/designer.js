let current="chrome",demoTimer,cycle=0;
function messageMaterial(){return current}
function getEffects(){
 const values={};
 for(const k of Object.keys(defaults))values[k]=val(k);
 return effects(values);
}
function loadEffects(f){
 for(const [k,v] of Object.entries(effects(f)))el(k).value=String(v);
 sample();
}
let inlineGroup=null,inlineClock=null,inlineStarted=0,inlineShowcase=null;
function previewViewport(w,h){
 if(!(w>0&&h>0))return null;
 // Scale text uniformly against the nominal 1920px width. Adapt the logical
 // height to the actual box instead of letterboxing a fixed 16:9 canvas.
 const scale=w/1920;
 return {width:1920,height:h/scale,scale};
}
function inlineViewport(area){
 const d=area.dataset;
 if(!d?.artWidth)return previewViewport(area.clientWidth,area.clientHeight);
 // In Fit the travel axis spans the whole visible surface. Keep the orthogonal
 // placement and stationary messages anchored to the nominal OBS frame.
 const width=+d.artWidth,height=+d.artHeight;
 const box=StudioView.travelBounds({width,height,extendX:+d.extendX||0,extendY:+d.extendY||0},d.travel,{x:0,y:0,w:width,h:height});
 return {...box,left:+d.originX+box.left,top:+d.originY+box.top,scale:1};
}
function fitInlineCanvas(){
 const area=el("stage"),canvas=el("previewCanvas");
 const viewport=inlineViewport(area);
 if(!viewport)return null;
 const changed=canvas.style.width!==viewport.width+"px"||canvas.style.height!==viewport.height+"px";
 if(area.dataset?.artWidth){
  canvas.style.left=viewport.left+"px";canvas.style.top=viewport.top+"px";
 }
 canvas.style.width=viewport.width+"px";
 canvas.style.height=viewport.height+"px";
 canvas.style.transform=area.dataset?.artWidth?"none":"translate(-50%,-50%) scale("+viewport.scale+")";
 if(changed)inlineGroup?.layout();
 return viewport;
}
function resizeInlinePreview(){
 if(el("edit").hidden)return;
 if(!fitInlineCanvas())return;
 if(inlineGroup)inlineGroup.layout();
 else if(inlineShowcase)paintInlineShowcase(true);
 else playInlinePreview();
}
function stopInlinePreview(){
 clearInterval(inlineClock);inlineClock=null;
 if(inlineGroup){inlineGroup.dispose();inlineGroup=null}
 el("previewCanvas").style.animation="none";
}
function playInlinePreview(c=config(),elapsed=0){
 stopInlinePreview();
 const area=el("stage"),canvas=el("previewCanvas"),text=el("sample");
 if(area.dataset)area.dataset.travel=c.motion==="static"?"none":["up","down"].includes(c.direction)?"y":"x";
 if(!fitInlineCanvas())return;
 const full=c.seconds,channel=previewChannel(c);
 inlineGroup=createTickerGroup(canvas,text,c,channel,full,elapsed,false,()=>inlineViewport(area)||{width:1920,height:1080});
 inlineStarted=Date.now()-elapsed*1000;
 // Repeat the actual test length, not an arbitrary accelerated preview.
 canvas.style.animation="none";void canvas.offsetWidth;
 canvas.style.animation="studioPreviewClock "+full+"s linear "+(-elapsed)+"s 1";
 if(c.message.includes("{remaining}")&&typeof canvas.nodeType==="number"){
  let last=Math.max(0,Math.ceil(full-elapsed));
  if(elapsed)inlineGroup.ink(last);
  inlineClock=setInterval(()=>{
   const left=Math.max(0,Math.ceil(full-(Date.now()-inlineStarted)/1000));
   if(left!==last){inlineGroup?.ink(left);last=left}
  },200);
 }
}
// Showcase is a transient render, never a preset() call: no UI inputs,
 // saved configuration, dirty state or OBS live edits are changed.
function startInlineShowcase(design,startedAt){
 inlineShowcase={design,startedAt,index:-1};
 paintInlineShowcase(true);
}
function paintInlineShowcase(force=false){
 const run=inlineShowcase;if(!run||el("edit").hidden)return;
 const elapsed=Math.max(0,(Date.now()-run.startedAt)/1000);
 const index=Math.floor(elapsed/6);if(index>=names.length)return;
 if(!force&&index===run.index&&inlineGroup)return;
 run.index=index;
 const [,textColor,fx,textWeight="700"]=looks[names[index]];
 const c={...run.design,customEnabled:false,textColor,fx,textWeight,seconds:6};
 previewCSS(c);
 el("sampleDim").style.background="rgba(0,0,0,"+c.dimOpacity+")";
 playInlinePreview(c,elapsed-index*6);
}
function clearInlineShowcase(){
 if(!inlineShowcase)return;
 inlineShowcase=null;
 const c=config();previewCSS(c);
 el("sampleDim").style.background="rgba(0,0,0,"+c.dimOpacity+")";
 if(!el("edit").hidden)playInlinePreview(c);else stopInlinePreview();
}
el("previewCanvas").addEventListener("animationend",e=>{
 if(e.target===el("previewCanvas")&&e.animationName==="studioPreviewClock"&&!el("edit").hidden){if(inlineShowcase)paintInlineShowcase();else playInlinePreview()}
});
el("replayInline").onclick=()=>inlineShowcase?paintInlineShowcase(true):playInlinePreview();
function sample(){
 const c=config(),area=el("stage");
 syncVars();
 area.style.background=val("back");
 if(document.documentElement)el("stage").parentElement.style.background=val("back");
 if(inlineShowcase){if(!el("edit").hidden)paintInlineShowcase(true);else stopInlinePreview()}
 else{previewCSS(c);el("sampleDim").style.background="rgba(0,0,0,"+c.dimOpacity+")";if(!el("edit").hidden)playInlinePreview(c);else stopInlinePreview()}
 el("paddingPx").disabled=el("paddingRange").disabled=c.position==="center";
 el("passLength").textContent="("+c.seconds+"s)";
 syncDisplayControls(c);
 queueLiveOBS();
 if(imported)prepareSave(false);
 if(latest)attach("save",latest);
 projectChanged();
}
function selectLook(name){
 current=name;
 for(const k of names)el("look-"+k).setAttribute("aria-pressed",String(k===name));
 el("lookTitle").textContent=looks[name]?.[0]||"Custom";
}
function preset(name){
 const [,color,fx,weight="700"]=looks[name];
 selectLook(name);
 el("color").value=color;el("weight").value=weight;loadEffects(fx);
}
function shuffle(){
 const rest=names.filter(n=>n!==current);
 preset(rest[Math.floor(Math.random()*rest.length)]);
}
const messageVars={remaining:"Time left",duration:"Duration",channel:"Channel"};
function syncVars(){
 const text=el("message").value;
 for(const [key,label] of Object.entries(messageVars)){
  const active=text.includes("{"+key+"}"),button=el("var-"+key);
  button.setAttribute("aria-pressed",String(active));
  button.textContent=(active?"✓ ":"+ ")+label;
 }
 el("clearVars").disabled=!Object.keys(messageVars).some(key=>text.includes("{"+key+"}"));
}
function removeVar(text,key){
 const token="{"+key+"}";
 // Remove only the selected placeholder and the separator attached to it.
 while(text.includes(token)){
  const i=text.indexOf(token), before=text.slice(0,i),after=text.slice(i+token.length);
  if(/\s*•\s*$/.test(before))text=before.replace(/\s*•\s*$/,"")+after;
  else if(!before.trim())text=after.replace(/^\s*•\s*/,"");
  else text=before+after;
 }
 return text.trim();
}
function toggleVar(key){
 if(!Object.hasOwn(messageVars,key))return;
 const input=el("message"),token="{"+key+"}";
 if(input.value.includes(token))input.value=removeVar(input.value,key);
 else{
  const next=input.value.trimEnd()+(input.value.trim()?"  •  ":"")+token;
  if(next.length>180){el("varsNote").dataset.state="error";el("varsNote").textContent="Message is too long to add this extra (180 characters max).";window.studioWorkspace?.scheduleReflow();return}
  input.value=next;
 }
 el("varsNote").dataset.state="idle";el("varsNote").textContent="Click to add or remove an extra.";window.studioWorkspace?.scheduleReflow();sample();
}
function clearVars(){
 const input=el("message");
 for(const key of Object.keys(messageVars))input.value=removeVar(input.value,key);
 el("varsNote").dataset.state="idle";el("varsNote").textContent="Extras cleared. Your message is unchanged.";window.studioWorkspace?.scheduleReflow();sample();
}
function exportLook(){
 const data=JSON.stringify({version:1,style:config()},null,2);
 const a=el("export");
 if(a.href)URL.revokeObjectURL(a.href);
 a.href=URL.createObjectURL(new Blob([data],{type:"application/json"}));
}
el("theme").onchange=async e=>{
 try{
 const file=e.target.files[0];if(!file||file.size>32000)throw Error();
 const {style:c,version}=JSON.parse(await file.text());
 if(version!==1||typeof c.message!=="string"||!/^#[0-9a-f]{6}$/i.test(c.textColor)||!/^\d{1,3}px$/.test(c.textSize)||!Number.isFinite(c.seconds)||!Number.isFinite(c.dimOpacity)||!["400","700","900"].includes(c.textWeight))throw Error();
 for(const [id,v] of Object.entries({message:c.message.slice(0,180),size:parseInt(c.textSize),speed:c.seconds,color:c.textColor,weight:c.textWeight,dim:c.dimOpacity*100}))el(id).value=String(v);
 selectLook("");loadPlacement(c);el("channelDisplay").value=typeof c.channelDisplay==="string"?c.channelDisplay.slice(0,25):"";loadCSS(c);loadEffects(c.fx);el("themeNote").textContent="Theme loaded. Save your source to keep it.";
 }catch{el("themeNote").textContent="Choose a theme JSON exported from this editor."}
};
for(const name of names){
 const [title,textColor,fx]=looks[name];
 const b=document.createElement("button");b.id="look-"+name;b.className="tile";b.title=title;b.setAttribute("aria-label",title);b.onclick=()=>preset(name);
 const chip=document.createElement("span");chip.style.background="linear-gradient(115deg,"+textColor+","+(fx.mid||fx.light||fx.outline||"#a3aab8")+","+(fx.end||fx.side||fx.shadow||"#555b6a")+")";
 const label=document.createElement("strong");label.className="materialName";label.textContent=title;b.append(chip,label);el("gallery").append(b);
}
document.addEventListener("input",e=>{
 if(e.target.closest?.("[data-ui-only]"))return;
 if(e.target.closest("#edit")){
  const id=e.target.id;
  if(id==="font")return;
  if(["position","displayMotion","direction","mirrorHorizontal","mirrorVertical","syncTransitions","enterEffect","enterSeconds","exitEffect","exitSeconds"].includes(id)){syncDisplayControls(config())}
  if(id==="paddingRange")el("paddingPx").value=el("paddingRange").value;
  if(id==="paddingPx")el("paddingRange").value=String(placement({padding:val("paddingPx")}).padding);
  if(!["message","channelDisplay","back","speed","size","dim","position","direction","paddingRange","paddingPx","liveOBSTest","displayMotion","mirrorHorizontal","mirrorVertical","syncTransitions","enterEffect","enterSeconds","exitEffect","exitSeconds"].includes(id))selectLook("");
  sample()
 }
});
el("font").addEventListener("change",()=>{el("font").value=validFontFamily(el("font").value)||defaults.font;selectLook("");sample()});
el("cssExample").onclick=()=>{el("cssEnabled").checked=true;el("customCSS").value=".ticker { letter-spacing: 6px !important; }\n.ticker::before { filter: saturate(1.6); }";selectLook("");sample()};
el("cssClear").onclick=()=>{el("customCSS").value="";el("cssEnabled").checked=false;sample()};
function syncDisplayControls(c){
 if(!el("edit").hidden){
  el("adTemplate").value=c.motion;
  el("messageMotionLabel").textContent=c.motion==="static"?"Stationary message":"Scrolling marquee";
 }
 el("direction").disabled=false;
 el("scrollDirectionRow").hidden=false;
 el("directionLabel").textContent=c.motion==="static"?"Text orientation":"Scroll direction";
 // Preserve the saved direction across motion changes. Stationary text has
 // one readable horizontal orientation and two vertical orientations.
 const options=el("direction").options;
 if(options){
  options[0].textContent=c.motion==="static"?"Horizontal":"Right to left";
  options[1].textContent=c.motion==="static"?"Horizontal":"Left to right";
  options[0].hidden=c.motion==="static"&&c.direction==="ltr";
  options[1].hidden=c.motion==="static"&&c.direction!=="ltr";
 }
 el("speedLabel").textContent=c.motion==="static"?"Test duration (seconds)":"Seconds per full pass";
 el("fullPassLabel").textContent=c.motion==="static"?"Full test":"Full pass";
 el("exitControls").hidden=c.syncTransitions;
 el("enterLabel").textContent=c.syncTransitions?"Entrance & exit effect":"Entrance effect";
 el("enterSeconds").disabled=c.enterEffect==="none";
 el("exitSeconds").disabled=c.exitEffect==="none";
 for(const pos of screenAnchors)el("anchor-"+pos).setAttribute("aria-pressed",String(pos===c.position));
 el("anchorLabel").textContent=({top:"Top center",bottom:"Bottom center",left:"Center left",right:"Center right",center:"Center","top-left":"Top left","top-right":"Top right","bottom-left":"Bottom left","bottom-right":"Bottom right"})[c.position];
}
function loadPlacement(c){
 const p=placement(c);
 for(const [id,v] of Object.entries({position:p.position,direction:p.direction,displayMotion:p.motion,enterEffect:p.enterEffect,enterSeconds:p.enterSeconds,exitEffect:p.exitEffect,exitSeconds:p.exitSeconds,paddingPx:p.padding,paddingRange:p.padding}))el(id).value=String(v);
 el("syncTransitions").checked=p.syncTransitions;
 el("mirrorHorizontal").checked=p.mirrorHorizontal;
 el("mirrorVertical").checked=p.mirrorVertical;
 syncDisplayControls(p);
}
for(const pos of screenAnchors)el("anchor-"+pos).onclick=()=>{el("position").value=pos;sample()};
el("paddingPx").onchange=()=>{el("paddingPx").value=el("paddingRange").value=String(placement({padding:val("paddingPx")}).padding);sample()};
loadPlacement({});
window.addEventListener("resize",resizeInlinePreview);
if(typeof ResizeObserver==="function"){
 const previewResizeObserver=new ResizeObserver(resizeInlinePreview);
 previewResizeObserver.observe(el("stage"));
}
preset("chrome");
