'use strict';
// A bare async IIFE can let Node exit successfully when it awaits an
// unresolved promise with no live handles. Every async test entry uses this
// wrapper so reaching the actual end (or reporting failure) is mandatory.
function runAsyncTest(label,fn,timeout=5*60*1000){
 const fail=()=>{console.error(label+' did not complete');process.exitCode=1};
 const timer=setTimeout(()=>{fail();process.exit(1)},timeout);
 timer.unref();
 process.once('beforeExit',fail);
 return Promise.resolve().then(fn).catch(error=>{console.error(error);process.exitCode=1}).finally(()=>{
  clearTimeout(timer);process.removeListener('beforeExit',fail);
 });
}
module.exports=runAsyncTest;
