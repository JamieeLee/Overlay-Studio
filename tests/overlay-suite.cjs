const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const M=require("../js/overlay-model.js");
const view=vm.runInNewContext(read("js/editor-view.js")+";StudioView");
for(const [aw,ah] of [[1920,1080],[1280,720],[1080,1920],[7680,4320],[160,90],[1001,701]]){
 for(const [w,h] of [[1440,900],[920,214],[360,640],[3180,1620],[201,103]]){
  const minimum=Math.min(w/aw,h/ah);
  const fit=view.geometry(w,h,aw,ah);
  assert.equal(fit.scale,minimum);
  for(const request of [0,.001,minimum,view.wheelScale(minimum,{deltaY:120,deltaMode:1},h)]){
   const g=view.geometry(w,h,aw,ah,request);
   assert.equal(g.scale,minimum);assert.equal(g.w,w);assert.equal(g.h,h);
   const exact=view.geometry(w,h,aw,ah,request,false,true);
   assert.equal(exact.scale,minimum);assert(exact.w<=w+1e-6&&exact.h<=h+1e-6);
  }
  assert(view.geometry(w,h,aw,ah,minimum*1.1).scale>minimum);
 }
}
console.log("Canvas Fit floor passed for 30 combinations of viewport and document dimensions.");
const keys=["blank","camera","gaming","starting","brb","ending","lower","scoreboard","goal","chatframe","social","banner"];
for(const key of keys){const d=M.create(key);assert.equal(d.width,1920);assert.equal(d.height,1080);assert.equal(new Set(d.layers.map(l=>l.id)).size,d.layers.length);assert.deepEqual(M.normalize(d),d)}
assert.equal(M.create("camera").layers.find(l=>l.type==="camera").border,10);
assert.equal(M.create("gaming").layers.length,3);
const d=M.create("blank"),l=M.layer("text",{text:"</script><script>bad()</script>",size:9999,opacity:-1,fill:"bad"});
assert.equal(l.size,500);assert.equal(l.opacity,0);assert.equal(l.fill,"#24243b");
d.layers.push(l,M.layer("camera"),M.layer("rectangle"));assert(M.move(d,l.id,1));assert.equal(d.layers[1].id,l.id);
assert.equal(M.layer("image",{source:"javascript:evil()"}).source,"");
assert.equal(M.layer("image",{source:"data:image/png;base64,AAAA"}).source,"data:image/png;base64,AAAA");
const ctx=vm.createContext({console,crypto:globalThis.crypto});
vm.runInContext(["js/overlay-model.js","js/source-bundle.js","js/presets.js","js/overlay-render.js"].map(read).join("\n"),ctx);
const html=vm.runInContext('exportVisualOverlay(OverlayModel.create("gaming"))',ctx);
assert(M.decode(html));assert.equal(M.decode(html).layers.length,3);
assert(!html.includes("const ticket="));assert(!html.includes("KEY_ACTIVE_AD"));
assert(html.includes("function setType("));assert(html.includes("function renderOverlayLayer("));assert(html.includes("Liquid Chrome"));
{
 const d=M.create("blank");
 const layer=M.layer("text",{text:"Starting in {timer}",timer:{seconds:3661,finish:"message",message:"Live!"}});
 const label=(now,origin=0)=>ctx.timerLabel(layer,now,origin);
 assert.equal(label(0),"Starting in 01:01:01");
 assert.equal(label(1001),"Starting in 01:01:00");
 assert.equal(label(61000),"Starting in 01:00:00");
 assert.equal(label(62000),"Starting in 59:59");
 assert.equal(label(3661000),"Live!");
 layer.timer.target=9000;assert.equal(label(1000,250),"Starting in 00:08");
 layer.timer.finish="hide";assert.equal(label(9001),"");
 layer.timer.finish="zero";assert.equal(label(9001),"Starting in 00:00");
 assert.equal(M.layer("text",{timer:{seconds:-2}}).timer.seconds,1);
 assert.equal(M.layer("text",{timer:{seconds:999999}}).timer.seconds,359999);
 assert(!M.layer("arrow",{timer:{seconds:10}}).timer);
 d.layers.push(layer);ctx.clockProject=d;
 const saved=vm.runInContext("exportVisualOverlay(clockProject)",ctx);
 assert.deepEqual(M.decode(saved).layers[0].timer,layer.timer);
 assert(saved.includes("function timerLabel("));
 console.log("Countdown duration, deadline, finish modes, limits and export round trip passed.");
}
const script=html.split("<script>")[1].split("</script>")[0];new vm.Script(script);
ctx.project=d;const malicious=vm.runInContext("exportVisualOverlay(project)",ctx);
assert.deepEqual(M.decode(malicious),M.normalize(d));assert(!malicious.includes("</script><script>bad()"));
for(const kind of M.components){const l=M.component(kind);assert.equal(l.type,kind);assert.equal(M.normalizeLayer(l).style,l.style)}
const scene=M.create("gaming"),before=JSON.stringify(scene.layers);scene.output=M.output({width:2560,height:1440});ctx.project=scene;
const qhd=vm.runInContext("exportVisualOverlay(project)",ctx),restored=M.decode(qhd);
assert.equal(restored.output.width,2560);assert.equal(restored.output.height,1440);assert.equal(JSON.stringify(restored.layers),before);
scene.output=M.output({width:1925,height:1080});ctx.project=scene;assert.equal(M.decode(vm.runInContext("exportVisualOverlay(project)",ctx)).output.width,1925);
assert.equal(M.component("goal",{progress:130}).progress,100);assert.equal(M.component("scoreboard",{right:"BLUE",rightValue:"2"}).rightValue,"2");
const cam=M.component("camera",{parts:{border:{style:"gold",border:14},corners:{style:"chrome",visible:false},nameplate:{style:"carbon",opacity:60},title:{material:"neon",font:"Georgia",size:52},invalid:{style:"gold"}}});
assert.equal(cam.parts.border.style,"gold");assert.equal(cam.parts.nameplate.style,"carbon");assert.equal(cam.parts.title.font,"Georgia");assert(!cam.parts.invalid);assert.equal(cam.style,"neon");
const composite=M.create("blank");composite.layers.push(cam,M.layer("image",{imageFit:"cover",imageX:15,imageY:80}));ctx.project=composite;
const restoredParts=M.decode(vm.runInContext("exportVisualOverlay(project)",ctx));assert.deepEqual(restoredParts,composite);
const layerNode=()=>({style:{},dataset:{},children:[],append(...nodes){this.children.push(...nodes)},set textContent(v){this.text=v}});
const draw=vm.createContext({document:{createElement:layerNode},cssFontFamily:v=>v,looks:{classic:[null,null,{}],neon:[null,null,{fill:"tube"}]},setType(n,c){n.art=c}});
vm.runInContext(read("js/overlay-render.js"),draw);draw.cam=cam;
const rendered=vm.runInContext("renderOverlayLayer(cam,true)",draw);
function flatten(n){return [n,...n.children.flatMap(flatten)]}
const nodes=flatten(rendered),part=k=>nodes.find(n=>n.dataset.suitePart===k);
assert.equal(part("border").style.maskComposite,"exclude");assert.equal(part("nameplate").style.opacity,"0.6");assert.equal(part("corners").style.display,"none");assert.equal(part("title").children[0].art.fx.font,"Georgia");assert.equal(part("title").children[0].art.fx.fill,"tube");assert.equal(rendered.style.background,"transparent");
const setup=read("Setup.html");assert(setup.includes('id="suitePropertiesTab"'));assert(setup.includes('id="suiteMaterialsTab"'));assert(setup.includes('id="suiteFontDialog"'));assert(setup.includes('id="suiteDockResize"'));assert(setup.includes('id="suitePartPicker"'));
assert(setup.includes('id="suitePreview" sandbox=""'));assert(setup.includes('id="suiteCanvas"'));assert(setup.includes('id="suiteMaterials"'));assert(setup.includes('id="suiteComponents"'));assert(setup.includes('id="suiteExportDialog"'));
assert(setup.indexOf('data-workspace="overlays"')<setup.indexOf('id="openAlerts"'));assert(setup.indexOf('id="openPreferences"')<setup.indexOf('data-workspace="connect"'));assert(setup.includes('id="suiteDragSaved"'));assert(setup.includes('value="webp"'));assert(setup.includes('id="statusTwitch"'));
const {dimensions}=require("../desktop/overlay-raster.cjs");assert.deepEqual(dimensions({width:1925,height:1080}),{width:1925,height:1080});assert.throws(()=>dimensions({width:9000,height:1080}));
const pkg=require("../package.json");assert.equal(pkg.build.publish[0].repo,"Overlay-Studio");assert.equal(pkg.build.appId,"io.github.jamieelee.twitchoverlay");
console.log("Visual templates, layer ordering, validation, embedded project round-trip and shared material export passed.");

// Exercise the actual canvas gesture handlers without a native window.
const pointerSource=read("js/overlay-suite.js");
const pointerBlock=pointerSource.slice(pointerSource.indexOf("function artwork("),pointerSource.indexOf(' document.addEventListener("keydown"'));
const gesture=new Function("M","textLayer","step","targets","artFrames=new Map()",`
 const extras=new Set();
 ${read("js/editor-tools.js").split('if(typeof module!==')[0]}
 const toolState=StudioTools.create();
 const queueRecovery=()=>{};
 ${pointerSource.slice(pointerSource.indexOf("function pushUndo("),pointerSource.indexOf(" const drafts=createStudioDrafts"))}
 const pointLayer=null,current=()=>doc.layers[0];const selectionBox={getBoundingClientRect:()=>({left:0,top:0,width:100,height:100})};
 const l=textLayer||M.component("camera",{x:100,y:100}),node={dataset:{layerId:l.id},style:{}},stage={style:{setProperty(k,v){this[k]=v},removeProperty(k){delete this[k]}},dataset:{},children:[node],querySelectorAll(){return this.children},setPointerCapture(id){this.captured=id}};
 let doc={...M.create("blank"),layers:[l,...(targets||[])]},alignToggle={checked:!!targets},selected=l.id,selectedPart="title",drag=null,busy=false,mode="visual",scale=.5,undo=[],redo=[];
 const partsOf=l=>M.partMap[l?.type]||[],el=()=>({checked:!!step,value:String(step)}),select=(id,p="")=>{selected=id;selectedPart=p},paint=()=>{},paintSelection=()=>{},selectionGeometry=()=>{};
 ${pointerBlock}
 const event=(x,y,part="title",pointerId=1,resize=false)=>({button:0,pointerId,clientX:x,clientY:y,preventDefault(){},target:{closest(q){return q==="[data-layer-id]"?node:q==="[data-suite-part]"&&part?{dataset:{suitePart:part}}:q==="[data-resize]"&&resize?{dataset:{resize:l.id,side:typeof resize==="string"?resize:"se"}}:null}}});
 return {stage,event,state:()=>({layer:doc.layers[0],selectedPart,undo:undo.length,dragging:stage.dataset.dragging}),lock:v=>doc.layers[0].locked=v,zoom:v=>scale,tool:id=>toolState.activate(id)};
`);
const g=gesture(M);
g.tool("pencil");g.stage.onpointerdown(g.event(20,20));g.stage.onpointermove(g.event(60,60));g.stage.onpointerup(g.event(60,60));assert.equal(g.state().layer.x,100);g.tool("selectTool");
g.stage.onpointerdown(g.event(20,20));g.stage.onpointermove(g.event(21,21));assert.equal(g.state().layer.x,100);g.stage.onpointermove(g.event(40,35));assert.equal(g.state().selectedPart,"");assert.equal(g.state().dragging,"move");assert.equal(g.state().layer.x,140);assert.equal(g.state().layer.y,130);g.stage.onpointerup(g.event(40,35));assert.equal(g.state().undo,1);assert.equal(g.state().dragging,undefined);
g.stage.onpointerdown(g.event(20,20,"nameplate"));g.stage.onpointerup(g.event(20,20,"nameplate"));assert.equal(g.state().selectedPart,"nameplate");assert.equal(g.state().undo,1);
g.lock(true);g.stage.onpointerdown(g.event(20,20));g.stage.onpointermove(g.event(40,40));g.stage.onpointerup(g.event(40,40));assert.equal(g.state().layer.x,140);
g.lock(false);g.stage.onpointerdown(g.event(20,20));g.stage.onpointermove(g.event(50,20));g.stage.onpointerup(g.event(50,20));assert.equal(g.state().layer.x,200);assert.equal(g.state().undo,2);
g.stage.onpointerdown(g.event(20,20));g.stage.onpointermove(g.event(60,60));g.stage.onpointercancel(g.event(60,60));assert.equal(g.state().layer.x,200);assert.equal(g.state().undo,2);
const width=g.state().layer.w;g.stage.onpointerdown(g.event(20,20,"",1,true));g.stage.onpointermove(g.event(40,40,"",2,true));assert.equal(g.state().layer.w,width);g.stage.onpointermove(g.event(40,40,"",1,true));g.stage.onpointerup(g.event(40,40,"",1,true));assert.equal(g.state().layer.w,width+40);assert.equal(g.state().undo,3);
g.zoom(.1);g.stage.onpointerdown(g.event(20,20));g.stage.onpointermove(g.event(21,20));g.stage.onpointerup(g.event(21,20));assert.equal(g.state().undo,3);
console.log("Pointer gestures: drag from part, click select, locked/unlocked, cancel, resize, pointer identity and zoom threshold passed.");

// Catalog and effects preserve the existing editable document format.
assert.equal(M.catalog.length,33);assert.equal(M.preset("brb").text,"BE RIGHT BACK");assert.equal(M.preset("ending").text,"THANKS FOR WATCHING");assert(M.shapes.includes("hexagon"));
for(const p of M.catalog){assert.equal(M.preset(p.key).type,p.type);assert.equal(M.preset(p.key).name,p.name)}
const fxDoc=M.create("blank");fxDoc.layers.push(M.layer("rectangle",{style:"carbon",effects:[{kind:"glow",color:"#ff22bb",intensity:75},{kind:"fire",speed:130}]}),M.preset("roundcam",{parts:{border:{effects:[{kind:"electric"}]},title:{effects:[{kind:"shadow"}]}}}));
ctx.project=fxDoc;const fxHtml=vm.runInContext("exportVisualOverlay(project)",ctx);assert.deepEqual(M.decode(fxHtml),fxDoc);assert(fxHtml.includes("function applyOverlayEffects"));new vm.Script(fxHtml.split("<script>")[1].split("</script>")[0]);
assert.equal(M.normalizeEffects([{kind:"fire",intensity:999},{kind:"fire"},{kind:"invalid"}]).length,1);
assert.equal(M.normalizeEffects([{kind:"fire",intensity:999}])[0].intensity,100);
assert(setup.includes('id="suiteEffectsTab"'));assert(setup.includes('id="suiteCategory"'));
console.log("Catalog, stacked effects, shape types and output round-trip passed.");
// Paused sweeps use the requested frame's coordinates, including after
// font/geometry reflow. Live filters keep their independently animated band.
{
 const makeNode=(tag)=>({tag,children:[],attrs:{},style:{},append(n){n.parent=this;this.children.push(n)},
  setAttribute(k,v){this.attrs[k]=String(v)},getAttribute(k){return this.attrs[k]},
  remove(){if(this.parent){this.parent.children=this.parent.children.filter(n=>n!==this);this.parent=null}},
  pauseAnimations(){this.paused=true},setCurrentTime(t){this.time=t}});
 const cx=vm.createContext({document:{createElementNS:(_,tag)=>makeNode(tag)}});
 vm.runInContext(read("js/overlay-render.js"),cx);
 for(const kind of ["wipe","shimmer"])for(const reverse of [false,true]){
  const layer=M.layer("image",{w:1000,h:500,effects:[{kind,area:"outline",reverse,speed:125}]});
  const root=makeNode("div");cx.applyOverlayEffects(root,layer,layer.effects);
  const svg=root.children[0],band=flatten(root).find(n=>n.attrs.result==="band");
  const move=band.children[0],start=reverse?1120:-120,end=reverse?-120:1120;
  assert.equal(move.attrs.values,start+";"+end);
  assert.equal(Number(band.attrs.x),start);
  assert.equal(move.attrs.dur,"2s");
  root.fitEffects(1000,500);
  assert.equal(band.children[0],move,"Live sweep must remain animated");
  const verify=t=>{
   svg.seekEffectTime(t);
   assert(svg.paused&&svg.time===t&&!band.children.includes(move));
   assert(Math.abs(Number(band.attrs.x)-(start+(end-start)*(t%2)/2))<1e-9);
  };
  for(const t of [0,.5,1.5,2,2.5,.25])verify(t);
  root.fitEffects(1000,500,{x:.1,y:0,w:.5,h:1});
  const resizedStart=reverse?660:40,resizedEnd=reverse?40:660;
  assert.equal(Number(band.attrs.x),resizedStart+(resizedEnd-resizedStart)*.125);
 }
 console.log("Forward/reverse wipe and sweep seek, loop, backward seek and reflow passed.");
}


// Purpose-specific projects use their own artboard and export dimensions.
for(const p of M.catalog){const scene=M.create(p.key);ctx.project=scene;assert.deepEqual(M.decode(vm.runInContext("exportVisualOverlay(project)",ctx)),scene)}
assert.equal(M.create("channelpanel").purpose,"channel");assert.equal(M.create("channelpanel").width,320);assert.equal(M.create("channelpanel").height,100);
assert.equal(M.create("socialsquare").purpose,"social");assert.deepEqual(M.create("socialsquare").output,{width:1080,height:1080,fit:"fit"});
assert.equal(M.preset("live").w,320);
const pos=M.layer("rectangle",{w:200,h:100});M.place(pos,1920,1080,"right-bottom",24);assert.equal(pos.x,1696);assert.equal(pos.y,956);
assert.equal(M.normalizeMotion({kind:"scroll",direction:"up",seconds:-5}).seconds,.5);
const motionLayer=M.layer("rectangle",{x:100,y:100,w:360,h:100,rotation:25,motion:{kind:"scroll",direction:"left",seconds:10,entrance:"fade",exit:"zoom",hold:5}});
const motions=[];draw.motionLayer=motionLayer;draw.mockMotionNode={animate(frames,options){motions.push({frames,options});return {cancel(){}}}};
vm.runInContext("applyOverlayMotion(mockMotionNode,motionLayer,{width:1920,height:1080})",draw);
assert.equal(motions.length,3);const rotatedHalf=180*Math.cos(25*Math.PI/180)+50*Math.sin(25*Math.PI/180);
assert(Math.abs(parseFloat(motions[0].frames[0].translate)+280-rotatedHalf-1920)<1e-6);
assert(Math.abs(parseFloat(motions[0].frames[1].translate)+280+rotatedHalf)<1e-6);
assert.equal(motions[2].options.delay,5600);
for(const id of ["suiteTypeToolbar","suitePropertyPage","suiteQuickGallery","suiteZoomValue","suiteMotionPreview","suitePurpose","prefConnections","updateChoiceYes","updateChoiceNo","updateChoiceCancel"])assert(setup.includes('id="'+id+'"'));
assert(setup.includes('data-workspace="connect" hidden'));assert(setup.includes('id="suiteAddToOBS" class="alt" hidden'));
const updateSource=read("desktop/update-ui.js"),updateBlock=updateSource.slice(updateSource.indexOf(" async function install(){"),updateSource.indexOf(" action.onclick="));
const runUpdate=new Function("choice","state",`
 const projectBusy=()=>!!state.opening;const message={textContent:""},el=()=>({textContent:""}),dirtyProject=()=>state.ad;
 const window={overlaySuite:{busy:()=>false,dirty:()=>state.design,export:async()=>{state.saves++;if(state.fail)return false;state.design=false;return true},discard:()=>{state.discards++;state.design=false}}};
 const askUpdateChoice=async()=>{state.prompts++;if(state.openDuringChoice)state.opening=true;return choice},saveLinked=async()=>{state.saves++;state.ad=false;return true},discardEdits=()=>{state.discards++;state.ad=false},native={updateInstall:async()=>{state.installs++}};
 ${updateBlock}
 return install().then(()=>state);
`);
require("./async-completion.js")("overlay-suite 1",async()=>{const fresh=(design=true,ad=true,fail=false)=>({design,ad,fail,saves:0,discards:0,installs:0,prompts:0});let s=await runUpdate("cancel",fresh());assert.equal(s.installs,0);assert.equal(s.design,true);assert.equal(s.ad,true);
s=await runUpdate("discard",fresh());assert.equal(s.installs,1);assert.equal(s.discards,2);assert.equal(s.saves,0);
s=await runUpdate("save",fresh());assert.equal(s.installs,1);assert.equal(s.saves,2);
s=await runUpdate("save",fresh(true,true,true));assert.equal(s.installs,0);assert.equal(s.ad,true);
s=await runUpdate("discard",{...fresh(),openDuringChoice:true});assert.equal(s.installs,0);assert.equal(s.discards,0);assert(s.design&&s.ad);
s=await runUpdate("cancel",fresh(false,false));assert.equal(s.installs,1);assert.equal(s.prompts,0);console.log("Purpose-specific projects, motion, positioning and three-way update confirmation passed.")});

assert(!setup.includes('id="notificationMode"')&&!setup.includes('id="alertStart"'));
assert(setup.includes('id="notificationEditor"')&&setup.includes('id="alertType"'));

// An off-center, stretched title spans x=-50..350 with its pivot at 150.
{
 const layer=M.layer("text",{x:0,y:0,w:200,h:100});
 const t=gesture(M,layer,0,null,new Map([[layer.id,{x:-.25,y:0,w:2,h:1}]]));
 const move=(side,x,y,xx,yy)=>{
  t.stage.onpointerdown(t.event(x,y,"",1,side));
  t.stage.onpointermove(t.event(xx,yy));t.stage.onpointerup(t.event(xx,yy));
 };
 move("e",0,0,50,0);
 assert.equal(layer.w,250);assert.equal(layer.x-layer.w*.25,-50);
 const center=layer.x+layer.w*.75;
 move("rotate",50,0,100,50);
 assert.equal(layer.rotation,90);
 assert.equal(layer.x+layer.w/2,center);
 assert.equal(layer.y+layer.h/2+layer.w*.25,50);
}
const textGesture=gesture(M,M.layer("text",{x:0,y:0,w:200,h:100}));
function grip(side,x,y,xx,yy){
 const t=textGesture;
 t.stage.onpointerdown(t.event(x,y,"",1,side));
 t.stage.onpointermove(t.event(xx,yy));
 t.stage.onpointerup(t.event(xx,yy));
 return t.state().layer;
}
assert.equal(grip("e",0,0,50,0).stretchX,150);
assert.equal(textGesture.state().layer.stretchY,100);
assert.equal(grip("se",0,0,150,50).stretchY,200);
assert.equal(textGesture.state().layer.stretchX,300);
assert.equal(grip("rotate",50,0,100,50).rotation,90);
const rotated=grip("w",0,0,0,50);
assert.equal(rotated.w,500);assert.equal(rotated.stretchX,250);
assert.equal(rotated.x,50);assert.equal(rotated.y,50);
assert.equal(M.layer("text",{arc:400}).arc,180);
assert.equal(M.layer("text",{arc:-400}).arc,-180);
assert.equal(M.layer("text").stretchX,100);
console.log("Text scale, stretch, rotation and anchored rotated resize passed.");

const gridTest=gesture(M,M.layer("rectangle",{x:5,y:7,w:100,h:80}),32);
const pull=(altKey,side=false)=>{
 const t=gridTest;
 t.stage.onpointerdown(t.event(0,0,"",1,side));
 t.stage.onpointermove({...t.event(20,30),altKey});
 t.stage.onpointerup(t.event(20,30));
 return t.state().layer;
};
assert.equal(pull(false).x,32);assert.equal(gridTest.state().layer.y,64);
assert.equal(pull(true).x,72);assert.equal(gridTest.state().layer.y,124);
const resized=pull(false,"se");
assert.equal((resized.x+resized.w)%32,0);assert.equal((resized.y+resized.h)%32,0);
console.log("Grid snapping, Alt override and off-grid resizing passed.");

const guideTest=gesture(M,M.layer("rectangle",{x:0,y:0,w:100,h:80}),32,[
 M.layer("rectangle",{x:209,y:154,w:60,h:100,rotation:90,locked:true}),
 M.layer("rectangle",{x:193,y:176,w:100,h:20,visible:false})
]);
guideTest.stage.onpointerdown(guideTest.event(0,0));
guideTest.stage.onpointermove(guideTest.event(46,48));
assert.equal(guideTest.state().layer.x,89); // right edge meets rotated left edge at 189
assert.equal(guideTest.state().layer.y,94); // bottom meets top at 174
assert.equal(guideTest.stage.dataset.guides,"true");
assert.equal(guideTest.stage.style["--guide-x"],"189px");
guideTest.stage.onpointermove({...guideTest.event(46,48),altKey:true});
assert.equal(guideTest.state().layer.x,92);assert.equal(guideTest.stage.dataset.guides,undefined);
guideTest.stage.onpointermove(guideTest.event(455,250));
assert.equal(guideTest.state().layer.x,910);assert.equal(guideTest.state().layer.y,500);
guideTest.stage.onpointerup(guideTest.event(455,250));
assert.equal(guideTest.stage.dataset.guides,undefined);
console.log("Layer guides, rotated edges, frame centers, hidden layers and Alt bypass passed.");

{
 const project=M.create("gaming"),first=project.layers[0],x=first.x,y=first.y;
 project.variants.push({layers:[{x:10,y:20}]});
 M.resizeCanvas(project,1080,1920);
 assert.equal(first.x,x-420);assert.equal(first.y,y+420);
 assert.deepEqual(project.variants[0].layers[0],{x:-410,y:440});
 M.resizeCanvas(project,160,90,false,false);
 assert.equal(project.output.width,1080);assert.equal(first.x,x-420);
 assert.throws(()=>M.resizeCanvas(project,159,90));
 assert.equal(M.layer("video",{source:"https://example.org/demo.webm"}).source,"");
 assert.equal(M.layer("video",{source:"data:video/webm;base64,AAAA"}).source,"data:video/webm;base64,AAAA");
}
{
 const art=M.create("blank");
 art.layers.push(M.layer("path",{points:[[0,0],[10000,10000],[0,5000]],closed:true,group:"first"}),M.layer("text",{group:"first"}));
 ctx.project=art;
 assert.deepEqual(M.decode(vm.runInContext("exportVisualOverlay(project)",ctx)),art);
 assert.deepEqual(M.layer("path",{points:[[12345,-50],null,"bad"]}).points,[[10000,0]]);
}

{
 const project=M.create("blank");
 const curve={points:[[0,0],[5000,9000],[10000,0]],handles:{1:[4000,9000,6000,9000]},closed:true};
 project.layers.push(M.layer("path",curve),M.layer("text",{...curve,text:"Overlay Studio",group:"outer",parents:["inner"]}),
  M.layer("image",{mask:"path",maskPath:curve,mirrorX:true,brightness:120,contrast:90,hue:45,magnify:125}));
 ctx.artwork=project;
 const saved=vm.runInContext("exportVisualOverlay(artwork)",ctx);
 assert.deepEqual(M.decode(saved),project);
 assert(saved.includes("function studioCurve("));
 assert.equal(vm.runInContext("studioCurve(artwork.layers[0],100,100)",ctx),"M0,0 C0,0 40,90 50,90 C60,90 100,0 100,0 L0,0 Z");
 const malformed=M.layer("video",{mask:"garbage",saturation:900,mirrorX:"false",brightness:-1});
 assert.equal(malformed.mask,"none");assert.equal(malformed.saturation,300);assert.equal(malformed.brightness,0);assert(!malformed.mirrorX);
 assert.deepEqual(M.layer("path",{points:[[1,1]],handles:{0:[0,0,0,Infinity],1:["evil"]}}).handles,{0:[0,0,0,0]});
 console.log("Nested groups, cubic geometry, path text, mask data and color adjustment validation passed.");
}

for(const [w,h] of [[2200,1040],[1760,830],[990,990],[777,310],[360,620]]){
 for(const [width,height] of [[1920,1080],[1080,1920],[1280,720],[701,551]]){
  for(const exact of [false,true])for(const axis of ["none","x","y"]){
   const {scale,x,y}=view.geometry(w,h,width,height,0,false,exact);
   const viewport={width,height,extendX:Math.max(x,0),extendY:Math.max(y,0)};
   const l={x:0,y:0,w:width,h:height};
   const box=view.travelBounds(viewport,axis,l);
   assert(Math.abs(box.width*scale-(!exact&&axis==="x"?w:width*scale))<.0001);
   assert(Math.abs(box.height*scale-(!exact&&axis==="y"?h:height*scale))<.0001);
   assert(Math.abs(box.left+box.width/2-width/2)<.0001);
   assert(Math.abs(box.top+box.height/2-height/2)<.0001);
   assert.equal(view.travelBounds(viewport,axis,{...l,rotation:10}).width,width);
   assert.equal(view.travelBounds(viewport,axis,{...l,w:120}).width,120);
  }
 }
}
console.log("120 shared preview bounds covering timed layers and linked messages passed.");

{
 const src="data:video/webm;base64,"+Buffer.alloc(M.videoBytes).toString("base64");
 const video=M.layer("video",{source:src});
 assert.equal(video.source.length,src.length);
 const oversize="data:video/mp4;base64,"+Buffer.alloc(M.videoBytes+1).toString("base64");
 assert.equal(M.layer("video",{source:oversize}).source.length,0);
 const project=M.create("blank");project.layers.push(video);
 const previous=M.snapshot(project);
 assert(previous.json.length<10000);
 const history=[];
 for(let i=0;i<25;i++){video.x++;history.push(M.snapshot(project))}
 assert(history.every(h=>h.sources[0]===src&&h.json.length<10000));
 assert(!M.sameSnapshot(previous,history.at(-1)));
 assert(M.sameSnapshot(previous,M.snapshot(M.restore(previous))));
 const swapped=M.restore(previous);swapped.layers[0].source="data:video/mp4;base64,AAAA";
 assert(!M.sameSnapshot(previous,M.snapshot(swapped)));
 assert.equal(M.restore(previous).layers[0].source.length,src.length);
 ctx.bigClip=project;
 const html=vm.runInContext("exportVisualOverlay(bigClip)",ctx);
 assert(Buffer.byteLength(html)<M.projectBytes);
 assert.equal(M.decode(html).layers[0].source.length,src.length);
 console.log("16 MiB video boundary, 25 compact history states and HTML round trip passed.");
}

{
 const payload=n=>"data:image/gif;base64,"+Buffer.alloc(n,7).toString("base64");
 const src=payload(M.imageBytes);
 assert.equal(M.layer("image",{source:src}).source.length,src.length);
 assert.equal(M.layer("image",{source:payload(M.imageBytes+1)}).source,"");
 console.log("Embedded GIF and image size boundary passed.");
}

{
 const project=require("../js/scene-project.js")(M);
 const main=M.create(),brb=M.create("brb"),events=M.activate(M.create(),"follow",6,"private123");
 main.layers=M.titleStack(1920,1080);
 assert.equal(new Set(main.layers.map(a=>a.group)).size,1);
 const origin=main.layers[0];
 const linked=()=>M.layer("text",{x:87,y:117,w:214,inherit:{scene:main.sourceId,layer:origin.id,keys:["palette","motion","finish","typography"]}});
 brb.layers.push(linked());events.layers.push(linked());
 origin.fill="#123456";origin.warp="wave";origin.finishSettings={light:"#224466",glow:12};
 origin.motion=M.normalizeMotion({repeat:"alternate",frames:[{time:0,ease:"ease-in"},{time:2,x:50}]});
 origin.effects=M.normalizeEffects([{kind:"fire",core:"#333333",softness:11}]);
 assert.deepEqual(project.synchronize([main,brb,events]),[]);
 const local=brb.layers.at(-1);
 project.resolve(brb,[main,brb]);
 local.font="Example";
 project.resolve(brb,[main,brb]);
 assert(!local.inherit.keys.includes("typography"));
 assert(local.inherit.keys.includes("palette"));
 assert.deepEqual(project.resolve(brb,[brb]),[local.name]);
 assert.equal(local.font,"Example");
 assert.equal(local.fill,origin.fill);assert.equal(local.x,87);assert.equal(local.w,214);
 local.inherit.keys=local.inherit.keys.filter(k=>k!=="palette");
 origin.fill="#abcdef";local.motion.frames[0].x=48;
 assert.equal(origin.motion.frames[0].x,0);
 const source="data:image/png;base64,AAAA";
 for(const d of [main,brb])d.layers.unshift(M.layer("image",{source}));
 const text=project.projectPack([main,brb],events),data=JSON.parse(text);
 assert.equal(data.sources.length,1);assert(!text.includes("private123"));
 const restored=project.projectRead(text);
 const target=restored.scenes[1].layers.at(-1);
 assert.equal(target.fill,"#123456");assert.equal(target.motion.repeat,"alternate");
 assert.equal(target.motion.frames[0].ease,"ease-in");
 assert.equal(target.finishSettings.light,"#224466");assert.equal(target.effects[0].core,"#333333");
 assert.equal(restored.collection.layers.at(-1).fill,"#abcdef");
 assert.equal(restored.scenes[1].layers[0].source,source);
 assert.throws(()=>project.projectPack([main,main],events));
 assert.throws(()=>project.projectRead(text.slice(0,-2)));
 for(const mutate of [p=>p.data.version++,p=>p.sources.length=0,p=>p.sources.push(source),p=>p.sources[0]="file:///wrong",p=>p.data.scenes[0].layers[0].source=-1]){
  const bad=JSON.parse(text);mutate(bad);assert.throws(()=>project.projectRead(JSON.stringify(bad)));
 }
 for(const warp of ["wave","double","circle","perspective","bulge","pinch","bubble"]){
  origin.warp=warp;origin.blend="screen";
  const title=M.decode('<script type="application/json" id="twitch-overlay-project">'+M.encode(main)+'</script>').layers[1];
  assert.equal(title.warp,warp);assert.equal(title.blend,"screen");
 }
 console.log("Scene links, independent overrides, portable archive, corruption rejection and typography round trips passed.");
}

{
 const context={doc:M.create(),history:[],target:"a",part:"",revision:0},field={};
 const drafts=require("../js/edit-session.js")(M,()=>({...context}),before=>context.history.push(before),old=>context.doc=old);
 for(let i=0;i<50;i++){drafts.begin(field);context.doc.width=200+i}
 assert(drafts.finish(field));assert.equal(context.history.length,1);
 assert.equal(M.restore(context.history[0]).width,1920);
 drafts.begin(field);context.doc.width=900;assert(drafts.finish(field,true));assert.equal(context.doc.width,249);
 drafts.begin(field);assert.equal(drafts.finish(field),false);
 drafts.begin(field);context.doc.width=1000;context.revision++;assert.equal(drafts.finish(field),false);
 drafts.begin(field);context.doc=M.create("thumbnail");assert.equal(drafts.finish(field,true),false);
 assert.equal(context.doc.width,1280);assert.equal(context.history.length,1);
 console.log("Inspector previews coalesce, cancel, skip no-ops and reject stale commits across documents.");
}
{
 const project=require("../js/scene-project.js")(M),main=M.create("blank");
 main.layers.push(M.layer("text",{text:"Main",fill:"#111111",x:17}));
 const intermission=project.duplicate(main,true),ending=project.duplicate(intermission,true);
 const docs=[ending,intermission,main];
 project.resolve(intermission,docs);
 intermission.layers[0].font="Local";project.resolve(intermission,docs);
 main.layers[0].fill="#abcabc";main.layers[0].font="Source";main.layers[0].x=125;
 assert.deepEqual(project.resolve(ending,docs),[]);
 assert.equal(ending.layers[0].font,"Local");assert.equal(ending.layers[0].fill,"#abcabc");assert.equal(ending.layers[0].x,17);
 assert(!project.canLink(docs,main.layers[0],ending.layers[0]));
 const detached=project.duplicate(ending,false);
 assert(!detached.layers[0].inherit);
 const events=M.activate(M.create(),"follow",6,"");
 const second=M.activate(events,"ad",6,"",true);
 second.layers[0].fill="#00ffaa";second.variants[0].layers[0].fill="#ff1100";
 detached.layers[0].inherit={scene:second.sourceId,layer:second.layers[0].id,event:"ad",keys:["palette"]};
 const pack=project.projectRead(project.projectPack([...docs,detached],second));
 assert.equal(pack.scenes[3].layers[0].fill,"#00ffaa");
 delete detached.layers[0].inherit.event;
 assert.equal(project.synchronize([detached,second]).length,1);
 main.layers[0].inherit={scene:ending.sourceId,layer:ending.layers[0].id,keys:["palette"]};
 assert.equal(project.synchronize(docs).length,3);
 console.log("Scene chains, overrides, independent copies, ambiguous IDs and cycles passed.");
}
{
 const p=require("../js/scene-project.js")(M),main=M.create("blank");
 const source=M.component("camera",{parts:{border:{style:"gold",border:12},title:{font:"Georgia",ink:"#115599",opacity:60}}});
 main.layers.push(source);const linked=p.duplicate(main,true),third=p.duplicate(linked,true);
 const dest=linked.layers[0],last=third.layers[0],docs=[main,linked,third];
 assert(M.normalize(linked).layers[0].inherit.keys.includes("part:border"));
 assert(!p.canShare(M.layer("text"),source,"part:title"));
 assert(!p.canShare(M.component("screen"),source,"part:title"));
 p.resolve(linked,docs);
 source.parts.border.style="carbon";source.parts.title.font="Verdana";source.parts.title.opacity=25;
 p.resolve(linked,docs);
 assert.equal(dest.parts.border.style,"carbon");assert.equal(dest.parts.title.font,"Verdana");
 assert.equal(dest.parts.title.opacity,60,"Part opacity is local");
 dest.parts.title.font="Local";dest.parts.border.visible=false;
 p.resolve(linked,docs);assert(!dest.inherit.keys.includes("part:title"));assert(dest.inherit.keys.includes("part:border"));
 source.parts.border.style="ice";source.parts.title.font="Arial";
 assert.deepEqual(p.resolve(third,docs),[]);
 assert.equal(last.parts.border.style,"ice");assert.equal(last.parts.title.font,"Local");
 assert.equal(dest.parts.border.visible,false);assert.notEqual(last.parts.border.visible,false);
 delete source.parts.border;
 p.resolve(linked,docs);assert.deepEqual(dest.parts.border,{visible:false});
 p.resolve(third,docs);assert.equal(last.parts.border,undefined);
 const restored=p.projectRead(p.projectPack(docs,null));
 assert.equal(restored.scenes[2].layers[0].parts.title.font,"Local");
 assert.deepEqual(restored.scenes[1].layers[0].parts.border,{visible:false});
 const hostile=M.normalizeLayer({...dest,inherit:{...dest.inherit,keys:["part:__proto__","part:value","part:title"]}});
 assert.deepEqual(hostile.inherit.keys,["part:title"]);
 console.log("Component appearance links, per-part overrides, chained resolution, local visibility, opacity and backup passed.");
}

{
 const project=require("../js/scene-project.js")(M),scene=M.create("blank");
 const shelf=[{name:"Banner",layers:[M.layer("text",{text:"Channel"})],secret:"omit me"}];
 const packed=project.projectPack([scene],null,[],shelf);
 assert(!packed.includes("omit me"));
 const result=project.projectRead(packed);
 assert.equal(result.report.legacy,false);
 assert.equal(result.assets[0].layers[0].text,"Channel");
 assert.throws(()=>project.projectRead(packed.replace("Channel","Changed")),/Damaged/);
 const old=JSON.parse(packed);delete old.crc32;delete old.assets;
 assert(project.projectRead(JSON.stringify(old)).report.legacy);
 assert.throws(()=>project.cleanShelf([{name:"Bad",layers:[{type:"image",source:"file:///path"}]}]));
 console.log("Backup integrity, legacy compatibility and portable shelf checks passed.");
}
for(const rate of [24,25,30,50,60]){
 let t=0;
 for(let i=1;i<=rate*60;i++){
  t=M.stepFrame(t,rate,1,60);
  assert.equal(t,i/rate);
 }
 for(let i=rate*60-1;i>=0;i--)t=M.stepFrame(t,rate,-1,60);
 assert.equal(t,0);
 for(let f=0;f<rate;f++){
  assert.equal(M.timelineTime((f+.2)/rate,rate,1),f/rate);
  assert.equal(M.timelineTime((f+.8)/rate,rate,1),(f+1)/rate);
 }
 assert.equal(M.timelineTime(-1,rate,1),0);
 assert.equal(M.timelineTime(3,rate,1.011),1.011);
 const pose=M.normalizeMotion({frames:[{time:1/rate},{time:2/rate}]}).frames;
 assert.equal(pose[0].time,1/rate);
}
console.log("Frame-accurate stepping and pose storage passed at 24/25/30/50/60 fps.");
assert.deepEqual(M.previewRange({start:1/30,end:4},2),{start:1/30,end:2});
assert.deepEqual(M.previewRange({start:2,end:3},1),{start:0,end:1});
assert.deepEqual(M.previewRange(null,0),{start:0,end:0});
{
 const p=require("../js/scene-project.js")(M);
 assert.notEqual(p.layerKey("project","same","follow"),p.layerKey("project","same","raid"));
 assert.notEqual(p.layerKey("project","same","follow"),p.layerKey("other-project","same","follow"));
 assert.equal(p.layerKey("project","same",null),p.layerKey("project","same",""));
 const layers=["a","b","c","d"].map((name,i)=>M.layer("text",{name,group:i<3?"A":"B",parents:i<2?["inner"]:[],visible:i!==1}));
 const [a,b,c,d]=layers;
 const inner=p.tree(layers).branches.get("A").branches.get("inner");
 assert.equal(p.relocate(layers,inner,a,true),null);
 b.locked=true;assert.equal(p.relocate(layers,inner,d,true),null);b.locked=false;
 p.relocate(layers,inner,d,true)();
 assert.deepEqual(layers,[c,d,a,b]);assert.equal(a.group,"B");assert.equal(b.visible,false);assert.deepEqual(a.parents,["inner"]);
 p.relocate(layers,{leaf:b},c,false)();
 assert.deepEqual(layers,[b,c,d,a]);assert.equal(b.group,"A");assert(!b.parents);
 const scene=M.create("blank");scene.layers=layers;
 const copy=p.duplicate(scene,true),link=copy.layers[0];
 scene.layers.shift();
 assert.deepEqual(p.brokenLinks(p.index([scene,copy]),copy),[link]);
 link.inherit.layer=c.id;p.relink(link);
 assert.deepEqual(p.brokenLinks(p.index([scene,copy]),copy),[]);
 assert.deepEqual(p.resolve(copy,[scene,copy]),[]);
 console.log("Nested branch reorder, hidden layers, lock rejection and link repair passed.");
}
