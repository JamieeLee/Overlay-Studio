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
send('other');assert.equal(shown.length,0);send(project.sourceId);assert.match(shown.at(-1),/^River 500/);
live({user_name:'first'});live({user_name:'second'});send(project.sourceId);
assert.equal(timers.size,1);assert.match(shown.at(-1),/^first/);timers.get(clock)();assert.match(shown.at(-1),/^second/);timers.get(clock)();assert.equal(shown.at(-1),'clear');
(async()=>{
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
  ctx.listenForAlert(d,trigger,()=>received++);
  await new Promise(resolve=>setImmediate(resolve));
  const message=(kind,payload)=>socket.onmessage({data:JSON.stringify({metadata:{message_type:kind,message_id:'1',subscription_type:trigger[1]},payload})});
  await message('session_welcome',{session:{id:'sample'}});
  assert.equal(sub.type,trigger[1]);assert.equal(sub.version,type==='follow'?'2':'1');
  assert.equal(sub.condition[type==='raid'?'to_broadcaster_user_id':'broadcaster_user_id'],'42');
  if(type==='follow')assert.equal(sub.condition.moderator_user_id,'42');
  await message('notification',{event:{}});await message('notification',{event:{}});assert.equal(received,1);
 }
 console.log('Alert exports, sample fields, queue, OBS targeting, Twitch mocks, keyframes and media validation passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
