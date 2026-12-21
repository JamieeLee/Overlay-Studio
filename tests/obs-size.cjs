'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),os=require('node:os'),z=require('node:zlib');
const M=require('../js/overlay-model.js'),{writeOverlay}=require('../desktop/overlay-export.cjs');
const read=p=>fs.readFileSync(path.join(__dirname,'../js',p+'.js'),'utf8');
const ctx=vm.createContext({el:()=>({}),console,crypto:globalThis.crypto,clearTimeout,setTimeout,clearInterval,document:{documentElement:{dataset:{}}}});
for(const f of ['overlay-model','source-bundle','presets','overlay-render','obs-refresh','obs-test'])vm.runInContext(read(f),ctx);
const originalRender=ctx.renderOverlayDocument;
const sizes=[1,2,5,10,25,50,100],MiB=1048576;
// Valid red pixel with a private ancillary chunk to vary encoded size losslessly.
function chunk(type,body){
 const b=Buffer.alloc(body.length+12);b.writeUInt32BE(body.length);b.write(type,4);body.copy(b,8);
 b.writeUInt32BE(z.crc32(b.subarray(4,-4)),b.length-4);return b;
}
function fixture(size){
 const d=M.create('blank');
 const count=Math.ceil(size/9);
 const head=Buffer.from('00000001000000010806000000','hex');
 const bytes=Math.floor((size*MiB-ctx.exportVisualOverlay(d).length)*.75/count)-1600;
 for(let i=0;i<count;i++){
  const png=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',head),chunk('ptSt',Buffer.alloc(bytes,i)),chunk('IDAT',z.deflateSync(Buffer.from([0,255,0,0,255]))),chunk('IEND',Buffer.alloc(0))]);
  d.layers.push(M.layer('image',{source:'data:image/png;base64,'+png.toString('base64'),x:i*10,y:0,w:100,h:100}));
 }
 return d;
}
async function publish(dir,size){
 ctx.renderOverlayDocument=originalRender;
 const d=fixture(size),file=path.join(dir,size+'.html'),html=ctx.exportVisualOverlay(d);
 assert(Math.abs(Buffer.byteLength(html)/MiB-size)<.25);
 await writeOverlay(file,html,async()=>true);
 return file;
}
async function run(size,dir){
 const file=await publish(dir,size);
 const design=M.decode(fs.readFileSync(file,'utf8'));
 assert(design.layers.every(l=>l.source.length>10000));
 const requests=[],inputs=[];
 async function obs(op,arg){
  requests.push(op);
  if(op==='GetInputList')return {inputs};
  if(op==='GetInputSettings')return inputs[0];
  if(op==='CreateInput'){assert.equal(arg.inputSettings.local_file,file);assert.equal(arg.inputSettings.is_local_file,true);assert.equal(arg.inputSettings.width,1920);inputs.push(arg)}
  return {outputActive:false,currentProgramSceneName:'Preview'};
 }
 await ctx.installVisualSource(obs,file,design.output);
 await ctx.installVisualSource(obs,file,design.output);
 assert.equal(inputs.length,1);assert.equal(requests.at(-1),'PressInputPropertiesButton');
 const events={},saved=M.create('blank'),live={};
 let frame,bytes=0,drop=true;
 ctx.addEventListener=(name,fn)=>events[name]=fn;
 ctx.CustomEvent=class{constructor(type,{detail}){Object.assign(this,{type,detail})}};
 ctx.dispatchEvent=e=>events[e.type](e);
 ctx.renderOverlayDocument=(_,d)=>frame=d;
 ctx.runStudioOutput({style:{},replaceChildren(){}},saved,M);
 async function deliver(op,p){
  assert.equal(op,'CallVendorRequest');
  const raw=JSON.stringify(p);bytes+=raw.length;assert(raw.length<160000);
  const {event_name,event_data}=JSON.parse(raw).requestData;
  if(drop&&event_data.i===1)return;
  events[event_name]({detail:event_data});
 }
 const send=revision=>ctx.sendStudioEvent(deliver,'OverlayStudioLive',{session:'test',revision,design},saved.sourceId,live);
 if(size===2){await send(1);assert.equal(frame,saved)}
 drop=false;await send(1);assert.equal(frame.layers.at(-1).source,design.layers.at(-1).source);
 live.sent=true;live.revision=1;bytes=0;design.layers[0].x=321;
 await send(2);assert.equal(frame.layers[0].x,321);assert(bytes<100000);const editBytes=bytes;
 if(size===10){
  events.OverlayStudioLive({detail:{target:saved.sourceId,session:'test',stop:true}});
  assert.equal(frame,saved);
  live.media=null;live.revision=2;bytes=0;
  await send(3);assert(bytes>1000000);assert.equal(frame.layers[0].source,design.layers[0].source);
  // Exercise the real Live sync scheduler while a receiver silently loses
  // its cache. Edits continue every five seconds; they may not reset the
  // periodic full-snapshot clock or prevent resynchronization.
  const source=read("overlay-suite"),tick=source.slice(source.indexOf(" async function tickDesign("),source.indexOf(" function startDesign("));
  const session={id:"periodic",target:saved.sourceId,source:design.sourceId,connection:0,saved:new Map(),retry:0,revision:0,sync:true};
  let now=1000,full;
  const clock=vm.createContext({
   M,Date:{now:()=>now},liveDesign:session,doc:design,mode:"visual",notifications:false,activeWorkspace:"overlays",
   previewScope:()=>true,obsConnectionRevision:0,rehearsalDoc:()=>({...design,variants:[],alert:null}),enqueueOBS:fn=>fn(),obsEmit:(name,packet,target,live)=>ctx.sendStudioEvent(deliver,name,packet,target,live),
   localStorage:{setItem(){}},targetKey:()=>"target",syncLabel(){},note(){},stopDesign(){throw Error("Unexpected stop")}
  });
  vm.runInContext(tick,clock);
  await clock.tickDesign(session);assert.equal(session.full,now);full=session.full;
  assert.equal(frame.layers[0].source,design.layers[0].source);
  events.OverlayStudioLive({detail:{target:saved.sourceId,session:"periodic",stop:true}});assert.equal(frame,saved);
  let incomplete=0;
  const originalConsole=ctx.console;
  ctx.console={...console,warn:(message,...args)=>{if(message==="Incomplete Studio preview")incomplete++;else console.warn(message,...args)}};
  try{
   for(let i=1;i<=24;i++){
    now=full+i*5000;design.layers[0].x=100+i;bytes=0;
    await clock.tickDesign(session);
    if(i<24){assert.equal(session.full,full);assert(bytes<100000);assert.equal(frame,saved)}
    else{assert.equal(session.full,now);assert(bytes>1000000);assert.equal(frame.layers[0].x,124);assert.equal(frame.layers[0].source,design.layers[0].source)}
   }
   assert.equal(incomplete,23);
  }finally{ctx.console=originalConsole}
  events.OverlayStudioLive({detail:{target:saved.sourceId,session:"periodic",stop:true}});
  console.log("Periodic full OBS recovery survived continuous edits after receiver cache loss.");
  // The editor has saved a replacement media asset, but the matching OBS
  // source is still loaded from the older file revision with the same IDs.
  const stale=M.normalize(design);
  stale.layers[0].source=design.layers[1].source;
  assert.notEqual(stale.layers[0].source,design.layers[0].source);
  ctx.runStudioOutput({style:{},replaceChildren(){}},stale,M);
  const latest={id:"new-revision",target:design.sourceId,source:design.sourceId,connection:0,
   saved:new Map(design.layers.map(l=>[l.id,l.source])),retry:0,revision:0,sync:true};
  clock.liveDesign=latest;
  await clock.tickDesign(latest);
  assert.equal(frame.layers[0].source,design.layers[0].source,"Preview must transmit current media when OBS still has the previous saved revision");
  bytes=0;design.layers[0].x=198;now+=1000;
  await clock.tickDesign(latest);assert.equal(frame.layers[0].x,198);assert(bytes<100000,"Follow-up edit must reuse the transmitted assets");
  events.OverlayStudioLive({detail:{target:design.sourceId,session:latest.id,stop:true}});
  assert.equal(frame,stale,"Stop restores the actual independently loaded file");
  // Restore original fixture target for the remaining checks.
  ctx.runStudioOutput({style:{},replaceChildren(){}},saved,M);
  console.log("Fresh live sessions transmit the correct media despite an older loaded matching file and still reuse small deltas.");

 }
 events.OverlayStudioLive({detail:{target:saved.sourceId,session:'test',stop:true}});assert.equal(frame,saved);
 if(size===5){
  await ctx.sendStudioEvent(deliver,'OverlayStudioPreview',{design},saved.sourceId);
  assert.equal(frame.layers[0].x,321);
 }
 console.log(size+' MiB published, decoded, created/refreshed and synchronized with simulated OBS. Edit bytes '+editBytes);
}
module.exports={sizes,publish};
if(require.main===module)(async()=>{
 if(process.argv[2]==="--fixtures"){
  const dir=process.argv[3];if(!dir)throw Error("Choose a QA fixture directory");
  fs.mkdirSync(dir,{recursive:true});
  for(const size of sizes){
   const file=await publish(dir,size);
   console.log("QA fixture",path.basename(file),fs.statSync(file).size,"bytes");
  }
  return;
 }
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'studio-size-'));
 try{for(const size of sizes)await run(size,dir)}
 finally{fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
(async()=>{
 if(require.main!==module||process.argv[2]==="--fixtures")return;
 const choice={inputName:"Stream",file:"D:\\Shared\\Studio.html"};
 let presses=0,active=false;
 const remote=async(op,data)=>{
  if(op==="GetInputList")return {inputs:[{inputName:"Stream"},{inputName:"Web"}]};
  if(op==="GetInputSettings")return {inputSettings:data.inputName==="Web"?{url:"https://example.invalid/page.html"}:{is_local_file:true,local_file:choice.file}};
  if(op==="PressInputPropertiesButton"){assert.equal(data.inputName,choice.inputName);presses++}
  return {outputActive:active};
 };
 assert.deepEqual(Array.from(await ctx.visualInputs(remote),v=>({...v})),[choice]);
 await ctx.refreshVisualInput(remote,choice);
 await assert.rejects(ctx.refreshVisualInput(remote,{...choice,file:"C:\\Studio.html"}),/changed/);
 active=true;await assert.rejects(ctx.refreshVisualInput(remote,choice),/unavailable/);
 assert.equal(presses,1);
 // The stream can start after the initial check while inputs are enumerated.
 active=false;let checks=0;
 const changing=async(op,data)=>{
  if(op==="GetStreamStatus"&&++checks===2)return {outputActive:true};
  return remote(op,data);
 };
 await assert.rejects(ctx.refreshVisualInput(changing,choice),/Stop streaming/);
 assert.equal(presses,1,"Refresh ran after stream started");
})().catch(e=>{console.error(e);process.exitCode=1});
