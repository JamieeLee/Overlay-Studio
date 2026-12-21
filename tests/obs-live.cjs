'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
(async()=>{
 let design={message:'first'},requestResolve,block=false,showcase=null,showcaseTicks=0,failure=null;
 const sent=[],timers=new Map();let next=0;
 const nodes=new Map(),el=id=>{if(!nodes.has(id))nodes.set(id,{checked:true,attributes:{},setAttribute(k,v){this.attributes[k]=v}});return nodes.get(id)};
 let now=1e12;const Clock=class extends Date{static now(){return now}};
 const ctx=vm.createContext({el,startInlineShowcase:(d,t)=>{showcase={d,t}},paintInlineShowcase:()=>{if(showcase)showcaseTicks++},clearInlineShowcase:()=>{showcase=null},names:Array(16).fill("preset"),config:()=>({...design}),imported:{id:'source'},obsConnectionRevision:0,loading:false,crypto:{randomUUID:()=>'test-id'},val:()=>'',Date:Clock,JSON,Promise,
 setTimeout:fn=>{timers.set(++next,fn);return next},clearTimeout:id=>timers.delete(id),setInterval:()=>++next,clearInterval(){},
 withOBSRequests:async fn=>{if(failure)throw failure;return fn(async(_type,data)=>{sent.push(data.requestData);if(block){block=false;await new Promise(r=>requestResolve=r)}return {responseData:{success:true}}})}
 });
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/obs-test.js'),'utf8'),ctx);
 const run=s=>vm.runInContext(s,ctx),flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve()};
 const fire=()=>{const pending=[...timers.values()];timers.clear();pending.forEach(f=>f())};
 // Stop must work on first use, even if the preview was started before Studio reopened.
 await run('sendOBS(0)');
 assert.equal(sent.at(-1)?.event_name,'JamieLinuxOverlayTestV1_0');
 sent.length=0;fire();el("liveOBSTest").checked=true;
 block=true;const starting=run('sendOBS(60)');await flush();
 assert.equal(sent.length,1);design={message:'edited during start'};requestResolve();await starting;fire();await flush();
 assert.equal(sent.at(-1).event_data.design.message,'edited during start');
 block=true;design={message:'second'};const live=run('updateLiveOBS()');await flush();
 assert.equal(sent.at(-1).event_data.design.message,'second');
 design={message:'latest'};await run('updateLiveOBS()');requestResolve();await live;fire();await flush();
 assert.equal(sent.at(-1).event_data.design.message,'latest');
 assert.equal(sent[0].event_data.startedAt,sent.at(-1).event_data.startedAt);
 assert.equal(sent.at(-1).event_data.id,'test-id');
 assert.equal(el('obsTest-60').attributes['aria-pressed'],'true');
 now+=59000;run('paintTestIndicator()');assert.match(el('obsState').textContent,/1s remaining/);
 now+=1000;run('paintTestIndicator()');assert.equal(el('obsTest-60').attributes['aria-pressed'],'false');
 await run('sendOBS(96)');assert.equal(el('obsTest-showcase').attributes['aria-pressed'],'true');assert.equal(showcase.d.message,design.message);assert.equal(showcase.t,now);const ticksBefore=showcaseTicks;now+=6000;run('paintTestIndicator()');assert.equal(showcaseTicks,ticksBefore+1);now+=90000;run('paintTestIndicator()');assert.equal(el('obsTest-showcase').attributes['aria-pressed'],'false');assert.equal(showcase,null);await run('sendOBS(96)');assert(showcase);await run('sendOBS(0)');assert.equal(showcase,null);
 await run('sendOBS("endless")');assert.equal(el('obsTest-endless').attributes['aria-pressed'],'true');
 await run('sendOBS(null)');assert.equal(el('obsTest-endless').attributes['aria-pressed'],'true');assert.match(el('obsTestConnection').textContent,/OBS authenticated/);
 await run('sendOBS(0)');assert.equal(el('obsTest-endless').attributes['aria-pressed'],'false');assert.equal(el('obsTest-stop').attributes['data-flash'],'true');fire();assert.equal(el('obsTest-stop').attributes['data-flash'],'false');
 assert.equal(el('liveOBSTest').checked,false);
 el('liveOBSTest').checked=true;await el('liveOBSTest').onchange();assert.equal(el('obsTest-endless').attributes['aria-pressed'],'true');assert.equal(sent.at(-1).event_data.endless,true);
 design={message:'live sync edit'};await run('updateLiveOBS()');assert.equal(sent.at(-1).event_data.design.message,'live sync edit');
 el('liveOBSTest').checked=false;await el('liveOBSTest').onchange();assert.equal(el('obsTest-endless').attributes['aria-pressed'],'false');assert.equal(sent.at(-1).event_name,'JamieLinuxOverlayTestV1_0');
 el('liveOBSTest').checked=true;block=true;const rapid=el('liveOBSTest').onchange();await flush();el('liveOBSTest').checked=false;const stopped=el('liveOBSTest').onchange();requestResolve();await rapid;await stopped;assert.equal(el('obsTest-endless').attributes['aria-pressed'],'false');assert.equal(sent.at(-1).event_name,'JamieLinuxOverlayTestV1_0');
 el('liveOBSTest').checked=true;await el('liveOBSTest').onchange();await run('sendOBS(0)');assert.equal(el('liveOBSTest').checked,false);
 const stopCount=sent.length;run('obsConnectionRevision++');await run('sendOBS(0)');assert.equal(sent.length,stopCount+1,'Completed Stop must not retain an obsolete connection');
 const count=sent.length;run('imported=null');await run('sendOBS(60)');assert.equal(sent.length,count);assert.match(el('obsState').textContent,/Link or create/);run('imported={id:"source"}');await run('sendOBS("endless")');run('imported={id:"other"}');await run('sendOBS(0)');assert.equal(sent.at(-1).event_data.target,'source');run('imported={id:"source"}');
 failure=Object.assign(Error('Could not connect to OBS.'),{code:'OBS_CONNECTION'});await run('sendOBS(10)');assert.equal(run('obsTestFailure'),'connection');assert.equal(el('obsTestConnection').textContent,'OBS disconnected.');assert.equal(el('liveOBSTest').checked,false);
 failure=Error('OBS rejected the request.');await run('sendOBS(10)');assert.equal(run('obsTestFailure'),'test');assert.match(el('obsTestConnection').textContent,/OBS authenticated/);
 console.log('Live OBS updates, timed indications, explicit endless live sync and rapid toggle Stop passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
