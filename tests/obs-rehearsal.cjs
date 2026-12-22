'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const M=require('../js/overlay-model.js');
const read=p=>fs.readFileSync(require('node:path').join(__dirname,'../js',p+'.js'),'utf8');
const events={},timers=new Map(),frames=[];
let sequence=0,real;
const context=vm.createContext({console,crypto:globalThis.crypto,document:{documentElement:{dataset:{}}},
 addEventListener:(name,fn)=>events[name]=fn,
 setTimeout:(fn,ms)=>{timers.set(++sequence,{fn,ms});return sequence},clearTimeout:id=>timers.delete(id),
 setInterval:(fn,ms)=>{timers.set(++sequence,{fn,ms});return sequence},clearInterval:id=>timers.delete(id)});
for(const f of ['overlay-model','source-bundle','presets','overlay-render'])
 vm.runInContext(f==='overlay-render'&&process.env.REHEARSAL_OLD_RENDERER?fs.readFileSync(process.env.REHEARSAL_OLD_RENDERER,'utf8'):read(f),context);
const stage={style:{},replaceChildren(){frames.push(null)}};
context.renderOverlayDocument=(_,design)=>frames.push(design);
const tick=ms=>{const entry=[...timers].find(([,t])=>t.ms===ms);assert(entry,'Missing timer '+ms);timers.delete(entry[0]);entry[1].fn()};
const send=(name,data,target)=>events[name]?.({detail:{...data,target}});
const project=M.activate(M.create('alert-ad'),'cheer',6,'');
const draft=M.normalize(project);draft.variants=[];draft.layers[0].x=123;
const last=()=>frames.at(-1),name=()=>last()?.layers.find(l=>l.name==='Display name')?.text;
context.runStudioOutput(stage,project,M,(_p,_t,fn)=>real=fn);
const live=(data,target=project.sourceId)=>send('OverlayStudioLive',{session:'rehearsal',...data},target);
live({design:draft,revision:1},'wrong');assert.equal(frames.length,0);
live({design:draft,revision:1});assert.equal(last()?.layers[0].x,123,'Matching alert must show rehearsal');
assert.equal(name(),'Overlay Studio');
tick(6000);assert.equal(name(),'Overlay Studio','Endless must repeat');
real({user_name:'RealOne',bits:42},'cheer');assert.equal(name(),'RealOne','Real events preempt rehearsal');
real({user_name:'RealTwo',bits:19},'cheer');
const changed=M.normalize(draft);changed.layers[0].x=456;
live({design:changed,revision:2});assert.equal(name(),'RealOne','Draft update interrupted real alert');
tick(6000);assert.equal(name(),'RealTwo','Real queue did not advance');
tick(6000);assert.equal(name(),'Overlay Studio');assert.equal(last().layers[0].x,456,'Latest rehearsal not restored');
real({user_name:'RealThree',bits:1},'cheer');
live({stop:true});assert.equal(name(),'RealThree','Stop interrupted real event');
tick(6000);assert.equal(last(),null,'Alert source must return to transparency');
live({design:draft,revision:1});tick(20000);assert.equal(last(),null,'Abandoned session must expire');
// The blank receiver accepts both ad and viewer events, but a different
// nonempty saved source does not. Saved ad events remain a real priority.
timers.clear();frames.length=0;
const receiver=M.create('blank');
context.runStudioOutput(stage,receiver,M,()=>{});
const ad=M.alertDesigns(project).find(d=>d.alert.type==='ad');
live({design:ad,revision:1},receiver.sourceId);assert.equal(last().alert.type,'ad');
live({stop:true},receiver.sourceId);assert.equal(last(),receiver);
timers.clear();frames.length=0;
context.runStudioOutput(stage,project,M,(_p,_t,fn)=>real=fn);
const adDraft={...ad,variants:[]};
live({design:adDraft,revision:1});assert.equal(last().alert.type,'ad');
real({broadcaster_user_name:'RealChannel',duration_seconds:30,started_at:new Date().toISOString()},'ad');
assert.equal(name(),'RealChannel');
live({design:changed,revision:2});assert.equal(name(),'RealChannel');
live({stop:true});assert.equal(name(),'RealChannel');
assert([...timers.values()].some(t=>t.ms>=29000&&t.ms<=30000),'Real ad timing changed');
// A malformed real notification must not crash or stall the FIFO.
timers.clear();frames.length=0;
context.runStudioOutput(stage,project,M,(_p,_t,fn)=>real=fn);
real(null,'cheer');real({duration_seconds:'bad'},'ad');assert.equal(frames.length,0);
real({user_name:{toString:null},message:{text:{toString:null}},bits:0},'cheer');
assert.equal(name(),'Anonymous');
real({user_name:'ValidAfterMalformed',bits:5},'cheer');tick(6000);assert.equal(name(),'ValidAfterMalformed');tick(6000);assert.equal(last(),null);
// Simulate one rendering failure; the following real notification must still play.
const render=context.renderOverlayDocument;
context.renderOverlayDocument=()=>{throw Error('Synthetic render error')};
real({user_name:'Broken'},'cheer');
context.renderOverlayDocument=render;
real({user_name:'AfterFailure'},'cheer');assert.equal(name(),'AfterFailure');tick(6000);
assert.equal(last(),null);
// Media continuation is scoped to the same session, source and event.
// Real events, repetitions, stop and session changes must restart media.
timers.clear();frames.length=0;
const continuation=[];context.renderOverlayDocument=(_stage,design,_edit,_origins,keep)=>{frames.push(design);continuation.push(keep)};
context.runStudioOutput(stage,project,M,(_p,_t,fn)=>real=fn);
live({design:draft,revision:1});assert.equal(continuation.at(-1),false);
live({design:changed,revision:2});assert.equal(continuation.at(-1),true);
tick(6000);assert.equal(continuation.at(-1),false);
live({design:adDraft,revision:3});assert.equal(continuation.at(-1),false);
live({design:adDraft,session:'another',revision:1});assert.equal(continuation.at(-1),false);
real({user_name:'RealNew',bits:1},'cheer');assert.equal(continuation.at(-1),false);
tick(6000);assert.equal(continuation.at(-1),false);
context.renderOverlayDocument=render;
console.log('OBS continuous alert and ad rehearsal: matching/receiver targeting, repeat, priority FIFO, live edits, stop and lease expiration passed.');

// A clean editor document may be newer than the HTML already loaded in OBS.
// Test once must rehearse the editor's current version, not trigger an
// unrelated old snapshot just because its sourceId matches.
require("./async-completion.js")("obs-rehearsal 1",async()=>{
 timers.clear();frames.length=0;
 context.runStudioOutput(stage,project,M,()=>{});
 const latest=M.normalize(project);
 latest.layers[0].x=654;
 const nodes=new Map(),el=id=>{if(!nodes.has(id))nodes.set(id,{value:"one"});return nodes.get(id)};
 const editor=vm.createContext({M,doc:latest,busy:false,previewAvailable:()=>true,liveDesign:null,onceInFlight:false,creatingReceiver:false,
  choice:{value:"once"},targetKey:()=>"test",el,dirty:()=>false,Blob,smallLimit:2*1024*1024,
  result:{},testSheet:{open:false},localStorage:{setItem(){},getItem(){return null}},receiverKey:"receiver",
  enqueueOBS:fn=>fn(),previewScope:()=>true,obsEmit:(name,data,target)=>send(name,data,target),note(){}});
 const source=read("overlay-suite");
 vm.runInContext(source.slice(source.indexOf(" async function sendDraft("),source.indexOf(" const isClip=format",source.indexOf(" async function sendDraft("))),editor);
 await editor.sendDraft(latest.sourceId);
 assert.equal(last()?.layers[0].x,654,"One-shot test must send the current draft even after Save");
 console.log("One-shot rehearsal sends the current draft when the published source still holds an older revision.");
});
