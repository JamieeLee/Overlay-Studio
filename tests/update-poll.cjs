'use strict';
const assert=require('node:assert/strict');
const {createUpdatePoll,UPDATE_INTERVAL_MS}=require('../desktop/update-poll.cjs');
(async()=>{
 let calls=0,scheduled=0,cancelled=0,callback,allowed=true,release;
 const poll=createUpdatePoll(()=>{calls++;return new Promise(resolve=>{release=resolve})},{
  canCheck:()=>allowed,
  schedule:(fn,ms)=>{assert.equal(ms,1800000);scheduled++;callback=fn;return scheduled},
  cancel:id=>{assert.equal(id,scheduled);cancelled++}
 });
 assert.equal(UPDATE_INTERVAL_MS,1800000);
 assert.equal(scheduled,0);
 poll.start();poll.start();assert.equal(scheduled,1);assert.equal(calls,0);
 allowed=false;await callback();assert.equal(calls,0);
 allowed=true;const first=callback();assert.equal(calls,1);
 await callback();assert.equal(calls,1);release();await first;
 const stale=callback;poll.stop();poll.stop();assert.equal(cancelled,1);
 await stale();assert.equal(calls,1);
 poll.start();assert.equal(scheduled,2);
 await stale();assert.equal(calls,1);
 const second=callback();assert.equal(calls,2);release();await second;
 poll.stop();assert.equal(cancelled,2);
 let retryCalls=0,retry;
 const retryPoll=createUpdatePoll(async()=>{retryCalls++;throw Error('offline')},{schedule:fn=>{retry=fn;return 1},cancel:()=>{}});
 retryPoll.start();await retry();await retry();assert.equal(retryCalls,2);retryPoll.stop();
 console.log('30-minute window-scoped update polling, busy guard, stop, restart and retry passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
