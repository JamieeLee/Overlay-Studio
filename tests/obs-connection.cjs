'use strict';
// Exercise the actual queue, WebSocket authentication state machine and
// mutation targeting with a protocol peer, not a stubbed obsEmit call.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{createHash}=require('node:crypto');
const read=name=>fs.readFileSync(require('node:path').join(__dirname,'../js',name+'.js'),'utf8');
require("./async-completion.js")("obs-connection 1",async()=>{
 const fields={host:{value:'127.0.0.1'},port:{value:'4455'},password:{value:'fake-test-password'}};
 const digest=s=>createHash('sha256').update(s).digest('base64');
 const transcript=[];let ctx,behavior='normal',sockets=0,requestCount=0;
 class Peer{
  constructor(url){this.url=url;sockets++;queueMicrotask(()=>this.message(0,{authentication:behavior==='noauth'?undefined:{salt:'salt',challenge:'challenge'}}))}
  message(op,d){this.onmessage?.({data:JSON.stringify({op,d})})}
  send(raw){
   const {op,d}=JSON.parse(raw);transcript.push([op,d.requestType]);
   if(op===1){
    assert.equal(d.authentication,digest(digest(fields.password.value+'salt')+'challenge'));
    queueMicrotask(()=>this.message(2,{negotiatedRpcVersion:1}));
   }else if(op===6){
    requestCount++;
    if(behavior==='disconnect'){queueMicrotask(()=>this.onclose?.());return}
    queueMicrotask(()=>this.message(7,{requestId:d.requestId,requestStatus:{result:behavior!=='reject',comment:'mock refusal'},responseData:{ok:true}}));
   }
  }
  close(){this.closed=true}
 }
 ctx=vm.createContext({console,el:id=>fields[id]||=( {}),val:id=>fields[id].value,obsConnectionRevision:0,crypto:globalThis.crypto,TextEncoder,btoa,WebSocket:Peer,setTimeout,clearTimeout,setInterval,clearInterval});
 vm.runInContext(read('obs-refresh'),ctx);vm.runInContext(read('obs-test'),ctx);
 const run=source=>vm.runInContext(source,ctx);
 assert.deepEqual({...await run('withOBSRequests(request=>request("GetVersion"))')},{ok:true});
 assert.deepEqual(transcript,[[1,undefined],[6,'GetVersion']]);
 behavior='noauth';await assert.rejects(run('withOBSRequests(request=>request("GetVersion"))'),/authentication/);
 behavior='reject';await assert.rejects(run('withOBSRequests(request=>request("GetVersion"))'),/mock refusal/);
 behavior='disconnect';await assert.rejects(run('withOBSRequests(request=>request("GetVersion"))'),/closed/);
 behavior='normal';
 const old=requestCount;
 await assert.rejects(run('withOBSRequests(async request=>{await request("GetVersion");obsConnectionRevision++;await request("CreateInput")})'),/settings changed/);
 assert.equal(requestCount,old+1,"Changed connection must not send next request");
 let release,entered=false;
 ctx.block=()=>new Promise(r=>{release=r;entered=true});
 const first=run('enqueueOBS(block)');while(!entered)await Promise.resolve();
 const queued=run('enqueueOBS(()=>withOBSRequests(r=>r("CreateInput")))');
 // Attach rejection handler before freeing the queue.
 const rejected=assert.rejects(queued,/settings changed/);
 const before=sockets;run('obsConnectionRevision++');release();await first;await rejected;
 assert.equal(sockets,before,"Queued job opened a connection after settings changed");
 await run('enqueueOBS(()=>withOBSRequests(r=>r("GetVersion")))');assert.equal(sockets,before+1,"Queue did not recover");
 for(const host of ['0.0.0.0','8.8.8.8','192.168.001.1','192.168.1.999']){
  fields.host.value=host;await assert.rejects(run('withOBSRequests(()=>{})'),/Configure OBS/);
 }
 fields.host.value='192.168.1.10';await run('withOBSRequests(r=>r("GetVersion"))');
 // Legacy refresh: the input name may be reused with another file while
 // discovery is running. A stale source must not be refreshed.
 let reads=0,presses=0;
 ctx.imported={id:"marquee"};ctx.savedHTML="fixture";ctx.linkedName="Marquee.html";
 ctx.dragURL=()=>"C:/Stream/Marquee.html";ctx.confirm=()=>true;
 ctx.mockRefresh=async request=>{
  return request(async(type)=>{
   if(type==="GetInputList")return {inputs:[{inputName:"Ad"}]};
   if(type==="GetInputSettings")return {inputSettings:{is_local_file:true,local_file:++reads===1?"C:/Stream/Marquee.html":"C:/Stream/Other.html"}};
   if(type==="PressInputPropertiesButton"){presses++;return {}}
   return {outputActive:false};
  });
 };
 run("withOBSRequests=mockRefresh");
 assert.equal(await run("refreshMarquee()"),false,"Refresh incorrectly succeeded after the source changed");
 assert.equal(presses,0);
 console.log('OBS authentication, refusal, disconnect, stale host queue cancellation and local/LAN validation passed.');
});
