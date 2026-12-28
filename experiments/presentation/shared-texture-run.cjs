'use strict';
// A hosted GPU can terminate Chromium before JavaScript gets control. Classify
// only the observed, explicit Chromium fatal GPU-unavailable exit, never an
// arbitrary nonzero exit or a missing proof marker. Software paint remains gated.
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const PASS='PASS: accelerated shared texture static import experiment';
const UNAVAILABLE='UNAVAILABLE: accelerated shared texture import not proven on this host';
function classify(result){
 const out=result.stdout||'',err=result.stderr||'';
 const has=line=>out.split(/\r?\n/).includes(line);
 if(result.error||result.signal)return 'failed';
 if(result.status===0&&has(PASS)&&!has(UNAVAILABLE))return 'verified';
 if(result.status===0&&has(UNAVAILABLE)&&!has(PASS))return 'unavailable';
 // Exact known Chromium fatal from the hosted GPU startup crash. Preserve
 // all original logs and the exit status, and explicitly mark NOT verified.
 if([3,0x80000003,-2147483645].includes(result.status)&&!has(PASS)&&err.includes("GPU process isn't usable. Goodbye."))return 'gpu-unavailable';
 return 'failed';
}
if(process.argv[2]==='--self-test'){
 assert.equal(classify({status:0,stdout:PASS+'\r\n'}),'verified');
 assert.equal(classify({status:0,stdout:UNAVAILABLE}),'unavailable');
 assert.equal(classify({status:3,stderr:"FATAL: GPU process isn't usable. Goodbye."}),'gpu-unavailable');
 assert.equal(classify({status:0x80000003,stderr:"FATAL: GPU process isn't usable. Goodbye."}),'gpu-unavailable');
 assert.equal(classify({status:-2147483645,stderr:"FATAL: GPU process isn't usable. Goodbye."}),'gpu-unavailable');
 assert.equal(classify({status:0x80000003,stderr:"unrelated breakpoint"}),'failed');
 assert.equal(classify({status:3,stderr:"other process failure"}),'failed');
 assert.equal(classify({status:1,stderr:"GPU process isn't usable. Goodbye."}),'failed');
 assert.equal(classify({status:0,stdout:'no explicit outcome'}),'failed');
 assert.equal(classify({status:0,stdout:PASS+'\n'+UNAVAILABLE}),'failed');
 assert.equal(classify({status:3,stdout:PASS,stderr:"GPU process isn't usable. Goodbye."}),'failed');
 assert.equal(classify({status:null,signal:'SIGTERM'}),'failed');
 console.log('PASS: GPU diagnostic distinguishes verified import, explicit host unavailability, and failed probe');
}else{
 const helper=process.argv[2];
 if(!helper)throw Error('Usage: shared-texture-run.cjs D3D11_HELPER');
 const result=spawnSync(require('electron'),[path.join(__dirname,'shared-texture.cjs'),helper],{encoding:'utf8',timeout:40000,windowsHide:true,maxBuffer:1024*1024});
 if(result.stdout)process.stdout.write(result.stdout);
 if(result.stderr)process.stderr.write(result.stderr);
 const outcome=classify(result);
 console.log('Shared texture diagnostic outcome: '+outcome+' (Electron exit '+result.status+')');
 if(outcome==='gpu-unavailable')console.log(UNAVAILABLE);
 if(outcome==='failed'){if(result.error)console.error(result.error);process.exitCode=1}
}
