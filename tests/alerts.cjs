'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const M=require('../js/overlay-model.js');
const {assertDesignName}=require('../desktop/overlay-export.cjs');
const {encodeClip}=require('../desktop/overlay-media.cjs');
const read=file=>fs.readFileSync(require('node:path').join(__dirname,'..',file),'utf8');
const ctx=vm.createContext({console,crypto:globalThis.crypto});
for(const name of ['overlay-model','source-bundle','presets','alert-runtime','overlay-render'])vm.runInContext(read('js/'+name+'.js'),ctx);
for(const type of Object.keys(M.triggers)){
 const project=M.create('alert-'+type);ctx.project=project;
 assert.equal(project.alert.type,type);
 const example=ctx.eventDesign(project,ctx.alertSample(type));
 assert.equal(example.layers.find(l=>l.name==="Display name").text,"Overlay Studio");
 assert.equal(project.layers.find(l=>l.name==="Display name").text,type==="ad"?"{channel}":"{user}");
 const real=ctx.eventDesign(project,{user_name:"RealViewer",broadcaster_user_name:"RealChannel",from_broadcaster_user_name:type==="raid"?"RealRaider":undefined});
 assert.equal(real.layers.find(l=>l.name==="Display name").text,type==="ad"?"RealChannel":type==="raid"?"RealRaider":"RealViewer");
 const html=vm.runInContext('exportVisualOverlay(project)',ctx);
 assert.deepEqual(M.decode(html),project);new vm.Script(html.split('<script>')[1].split('</script>')[0]);
 assert(!html.includes('channel:edit:'));assert(!html.includes('const ticket='));
}
const project=M.create('alert-cheer');
project.layers[2].text='{user} {amount} {message}';
const sample=ctx.eventDesign(project,{is_anonymous:true,user_name:'hidden',bits:55,message:'<text>'});
assert.equal(sample.layers[2].text,'Anonymous 55 <text>');assert.equal(project.layers[2].text,'{user} {amount} {message}');
assert.equal(M.normalizeAlert({type:'constructor'}),null);
const motion=M.normalizeMotion({frames:[{time:2},{time:1},{time:2,x:25,scale:1200}]});
assert.deepEqual(motion.frames.map(f=>f.time),[1,2]);assert.equal(motion.frames[1].scale,500);
const [anim]=ctx.applyOverlayMotion({animate:(frames,options)=>({frames,options})},{...project.layers[0],motion},project);
assert.equal(anim.options.duration,2000);assert.equal(anim.frames[2].translate,'25px 0px');
for(const format of ['jpg','mov','webm','gif','mp4','avi','flv','ts','mkv'])assertDesignName('stream.'+format,format);
assert.throws(()=>assertDesignName('invalid.exe','exe'));
const events={},timers=new Map(),shown=[];
let clock=0,live;
Object.assign(ctx,{document:{documentElement:{dataset:{}}},addEventListener:(k,fn)=>events[k]=fn,
 setTimeout:fn=>{timers.set(++clock,fn);return clock},clearTimeout:id=>timers.delete(id),
 renderOverlayDocument:(_s,d)=>shown.push(d.layers[2]?.text)});
const stage={style:{setProperty(){}},replaceChildren:()=>shown.push('clear')};
ctx.runStudioOutput(stage,project,M,(_d,_trigger,fn)=>{live=fn});
const send=target=>events.OverlayStudioPreview({detail:JSON.stringify({target,design:project})});
send('other');assert.equal(shown.length,0);send(project.sourceId);assert.match(shown.at(-1),/^Overlay Studio 500/);
live({user_name:'first'},'cheer');live({user_name:'second'},'cheer');
assert.equal(timers.size,1);assert.match(shown.at(-1),/^Overlay Studio/);
const advance=()=>timers.get(clock)();
advance();assert.match(shown.at(-1),/^first/);advance();assert.match(shown.at(-1),/^second/);advance();assert.equal(shown.at(-1),'clear');
let collection=M.create('alert-follow');
for(const type of Object.keys(M.triggers))collection=M.activate(collection,type,5,'public123');
assert.equal(collection.variants.length,6);
ctx.collection=collection;
const output=vm.runInContext('exportVisualOverlay(collection)',ctx);
assert.deepEqual(M.decode(output),collection);
ctx.runStudioOutput(stage,collection,M,()=>{});
const triggerAll=target=>events.OverlayStudioTrigger({detail:{type:'all',target}});
triggerAll('wrong');assert.equal(shown.at(-1),'clear');
triggerAll(collection.sourceId);
for(let i=0;i<7;i++){assert.notEqual(shown.at(-1),'clear');advance()}
assert.equal(shown.at(-1),'clear');
(async()=>{
 let finished=0,resolve;
 const anim={effect:{getComputedTiming:()=>({endTime:1500})},playbackRate:1,finished:new Promise(r=>resolve=r)};
 const loop={...anim,effect:{getComputedTiming:()=>({endTime:Infinity})},finished:new Promise(()=>{})};
 const timed=M.create("alert-follow");timed.layers[0].motion=motion;
 ctx.afterAlert({getAnimations:()=>[anim,loop]},timed,()=>finished++);
 assert.equal(finished,0);resolve();await new Promise(r=>setImmediate(r));assert.equal(finished,1);
 await assert.rejects(encodeClip('invalid','mp4',{fps:30,seconds:1,width:301,height:100}),/even/);
 for(const [type,trigger] of Object.entries(M.triggers)){
  const d=M.create('alert-'+type);d.alert.client='public123';
  let socket,sub,received=0;
  Object.assign(ctx,{window:{obsstudio:{}},document:{createElement:()=>({style:{},remove(){}})},URL,AbortSignal,
   localStorage:{getItem:()=>JSON.stringify({access:'fake'})},
   fetch:async(url,options)=>{
    if(url.endsWith('/validate'))return {ok:true,json:async()=>({user_id:'42',client_id:'public123',scopes:[trigger[2]]})};
    sub=JSON.parse(options.body);return {ok:true};
   },WebSocket:class{constructor(){socket=this}close(){}}});
  ctx.listenForAlert(d,M.triggers,()=>received++);
  await new Promise(resolve=>setImmediate(resolve));
  const message=(kind,payload)=>socket.onmessage({data:JSON.stringify({metadata:{message_type:kind,message_id:'1',subscription_type:trigger[1]},payload})});
  await message('session_welcome',{session:{id:'sample'}});
  assert.equal(sub.type,trigger[1]);assert.equal(sub.version,type==='follow'?'2':'1');
  assert.equal(sub.condition[type==='raid'?'to_broadcaster_user_id':'broadcaster_user_id'],'42');
  if(type==='follow')assert.equal(sub.condition.moderator_user_id,'42');
  await message('notification',{event:{}});await message('notification',{event:{}});assert.equal(received,1);
 }
 let opened=0,shared;const subscriptions=[],played=[];
 ctx.WebSocket=class{constructor(){opened++;shared=this}close(){}};
 ctx.fetch=async(url,opts)=>{
  if(url.endsWith('/validate'))return {ok:true,json:async()=>({user_id:'42',client_id:'public123',scopes:Object.values(M.triggers).map(t=>t[2])})};
  subscriptions.push(JSON.parse(opts.body));return {ok:true};
 };
 ctx.listenForAlert(collection,M.triggers,(_e,type)=>played.push(type));
 await new Promise(r=>setImmediate(r));
 await shared.onmessage({data:JSON.stringify({metadata:{message_type:'session_welcome'},payload:{session:{id:'shared'}}})});
 assert.equal(opened,1);assert.equal(subscriptions.length,7);assert(subscriptions.every(s=>s.transport.session_id==='shared'));
 for(const [type,t] of Object.entries(M.triggers))await shared.onmessage({data:JSON.stringify({metadata:{message_type:'notification',subscription_type:t[1],message_id:type},payload:{event:{}}})});
 assert.deepEqual(played,Object.keys(M.triggers));
 console.log('Alert exports, sample fields, queue, OBS targeting, Twitch mocks, keyframes and media validation passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
for(const type of Object.keys(M.triggers)){
 let collection=M.create('alert-'+type);
 for(const [look] of M.alertLooks){
  collection.layers=M.alertPreset(type,look);
  assert.equal(collection.layers.length===0,look==='clear');
  if(look!=='clear'){
   assert(collection.layers.some(l=>l.motion.frames.length||l.motion.entrance!=='none'));
   assert(collection.layers.some(l=>l.text===M.triggers[type][3]));
   assert.equal(ctx.eventDesign(collection,ctx.alertSample(type)).layers.find(l=>l.name==='Display name').text,'Overlay Studio');
  }
  const alt=type==='ad'?'raid':'ad';
  const other=M.activate(collection,alt,7,'');
  const restored=M.activate(other,type,6,'');
  assert.deepEqual(restored.layers,collection.layers);
  assert.equal(restored.sourceId,collection.sourceId);
 }
}
for(const key of ['chatpulse','chatfrost','chatvolt']){
 const chat=M.create(key);
 assert.equal(chat.layers[0].type,'chatframe');assert(chat.layers[0].effects.length);
 assert.deepEqual(M.normalize(chat),chat);
}

// A message shares one event queue. Waiting must not restart the real ad clock.
{
 const scene=M.create("alert-ad");
 const ticker=M.layer("text",{marquee:{motion:"scroll",seconds:20,customCSS:"private",client:"private",fx:{font:"Arial",token:"private"}}});
 assert(!JSON.stringify(ticker).includes("private"));
 scene.layers=[ticker];
 let receive,shown,timeout;
 const env=vm.createContext({document:{documentElement:{dataset:{}}},addEventListener(){},setTimeout(fn,ms){timeout={fn,ms}}});
 vm.runInContext(read("js/overlay-render.js"),env);
 env.renderOverlayDocument=(_s,design)=>{shown=design};
 env.runStudioOutput({style:{},replaceChildren(){}},scene,M,(_p,_t,fn)=>receive=fn);
 receive({duration_seconds:90,started_at:new Date(Date.now()-30000).toISOString()},"ad");
 assert(timeout.ms>58000&&timeout.ms<=60001);
 assert.equal(shown.breakLength,90);
 const before=shown;
 receive({duration_seconds:30,started_at:new Date(Date.now()-60000).toISOString()},"ad");
 timeout.fn();assert.equal(shown,before);
 scene.layers.splice(0,1,M.layer("text",{text:"Break · {amount}"}));
 receive({duration_seconds:120,started_at:new Date(Date.now()-10000).toISOString()},"ad");
 assert(timeout.ms>108000&&timeout.ms<=110001);
 assert.equal(shown.layers[0].text,"Break · 120");
}

// Continuous design previews bypass the timed queue and restore on stop or loss.
{
 const handlers={},frames=[],pending=new Map();
 let serial=0;
 const sandbox=vm.createContext({console,document:{documentElement:{dataset:{}}},
  addEventListener:(key,fn)=>handlers[key]=fn,clearInterval(){},
  setTimeout:(fn,delay)=>{pending.set(++serial,{fn,delay});return serial},
  clearTimeout:key=>pending.delete(key)});
 vm.runInContext(read('js/overlay-render.js'),sandbox);
 sandbox.renderOverlayDocument=(_stage,d)=>frames.push(d);
 const saved=M.create("blank");
 saved.layers.push(M.layer("video",{source:"data:video/webm;base64,AAAA"}));
 sandbox.runStudioOutput({style:{},replaceChildren(){}},saved,M);
 const design={...saved,layers:[{...saved.layers[0],x:40,source:"",savedMedia:true}]};
 const send=data=>handlers.OverlayStudioLive({detail:{target:saved.sourceId,session:"a",...data}});
 send({design,target:"wrong"});assert.equal(frames.length,1);
 send({design,revision:1});assert.equal(frames.at(-1).layers[0].x,40);
 assert.equal(frames.at(-1).layers[0].source,saved.layers[0].source);
 send({});send({design,revision:1});send({session:"old",stop:true});
 assert.equal(frames.length,2);assert.equal(pending.size,1);
 handlers.OverlayStudioPreview({detail:{target:saved.sourceId,design:saved}});
 assert.equal(frames.length,2);
 send({stop:true});assert.equal(pending.size,0);assert.equal(frames.at(-1),saved);
 send({design,revision:2});assert.equal(pending.get(serial).delay,20000);
 pending.get(serial).fn();assert.equal(frames.at(-1),saved);
 handlers.OverlayStudioPreview({detail:{target:saved.sourceId,design}});
 assert.equal(frames.at(-1).layers[0].source,saved.layers[0].source);
 assert.equal(frames.at(-1).layers[0].x,40);
 console.log("OBS design targeting, media reuse, lease, stop and recovery passed.");
}

{
 const poses=M.normalizeMotion({repeat:"alternate",easing:"ease-in",frames:[{time:0,ease:"steps(1, end)"},{time:1,ease:"bad"},{time:2}]});
 const animate=(frames,options)=>({frames,options});
 for(const [doc,preview,loop] of [[M.create(),false,true],[M.create(),true,false],[M.create("alert-follow"),false,false]]){
  const [track]=ctx.applyOverlayMotion({animate},M.layer("text",{motion:poses}),doc,preview);
  assert.equal(track.frames[0].easing,"steps(1, end)");
  assert.equal(track.frames[1].easing,"ease-in");
  assert.equal(track.options.iterations,loop?Infinity:1);
  assert.equal(track.options.direction,loop?"alternate":"normal");
 }
 console.log("Segment easing fallback and finite event vs repeating design playback passed.");
}
