'use strict';
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {closeForUpdate}=require('../desktop/update-install.cjs');
class Window extends EventEmitter{
 constructor(cancel=false){super();this.cancel=cancel;this.destroyed=false;this.webContents=new EventEmitter()}
 isDestroyed(){return this.destroyed}
 close(){if(!this.cancel)setImmediate(()=>{this.destroyed=true;this.emit('closed')})}
}
require("./async-completion.js")("update-install 1",async()=>{
 const main=new Window(),preview=new Window();
 await closeForUpdate([main,preview],1000);
 assert(main.isDestroyed()&&preview.isDestroyed());
 const vetoed=new Window(true),untouched=new Window();
 vetoed.close=()=>vetoed.webContents.emit('will-prevent-unload',{});
 await assert.rejects(closeForUpdate([vetoed,untouched],1000),/pending changes/);
 assert(!vetoed.isDestroyed()&&!untouched.isDestroyed(),'A late editor veto must not close the preview');
 assert.equal(vetoed.webContents.listenerCount('will-prevent-unload'),0);
 const cancelled=new Window(true);
 await assert.rejects(closeForUpdate([cancelled],15),/did not close/);
 assert(!cancelled.isDestroyed());assert.equal(cancelled.listenerCount('closed'),0);
 const fs=require('node:fs'),vm=require('node:vm');
 const source=fs.readFileSync(require('node:path').join(__dirname,'../desktop/update-ui.js'),'utf8');
 const nodes=new Map();const el=id=>{if(!nodes.has(id))nodes.set(id,{dataset:{},removeAttribute(k){delete this[k]}});return nodes.get(id)};
 let paint,downloads=0,installs=0,checks=0,verifies=0,verifyResult='match',selected='ptr';
 const native={version:async()=> '1.1.0-ptr.7',onUpdate:f=>paint=f,updateStatus:async()=>({kind:'idle',channel:'ptr'}),updateCheck:async()=>{checks++;paint({kind:'available',channel:selected,version:selected==='nightly'?'nightly.58':selected==='ptr'?'1.2.0-ptr.8':'1.2.0',message:'Update available.'})},verifyInstallation:async()=>{verifies++;return {kind:verifyResult,version:'1.2.0-ptr.7',count:2,changed:1,expected:'a'.repeat(64),actual:(verifyResult==='mismatch'?'b':'a').repeat(64)}},updateChannel:async value=>{selected=value;paint({kind:'idle',channel:value});return value},updateDownload:async()=>{downloads++;paint({kind:'downloading',percent:50});assert.equal(el('desktopUpdateProgress').value,50);assert.equal(el('desktopUpdatePercent').textContent,'50%');assert.equal(el('desktopUpdateProgress').hidden,false);paint({kind:'ready',version:'1.2.0',integrity:{algorithm:'SHA-512',value:'a'.repeat(128)}})},updateInstall:async()=>{installs++;paint({kind:'installing'})}};
 let projectOpening=false;
 vm.runInNewContext(source,{window:{studioDesktop:native},el,writing:false,loading:false,projectBusy:()=>projectOpening,dirtyProject:()=>false,confirm:()=>true});
 await new Promise(r=>setImmediate(r));
 assert.equal(el('desktopUpdateAction').textContent,'Download update');assert.equal(el('desktopUpdateCheck').hidden,false);
 assert.match(el('desktopUpdateMessage').textContent,/v1\.2\.0-ptr\.8/);
 assert.equal(el('openPreferences').dataset.updatePending,'true');
 assert.equal(el('prefUpdates').dataset.updatePending,'true');
 paint({kind:'checking',channel:'ptr'});assert.equal(el('openPreferences').dataset.updatePending,'true');
 paint({kind:'current',channel:'ptr'});assert.equal(el('openPreferences').dataset.updatePending,'false');
 paint({kind:'available',channel:'ptr',version:'1.2.0-ptr.8',message:'Update available.'});
 assert.equal(checks,1);assert.equal(verifies,0,'Startup update check must not verify');
 await el('desktopUpdateCheck').onclick();assert.equal(checks,2);assert.equal(verifies,0,'Manual update check must not verify');
 await el('verifyInstalled').onclick();assert.equal(checks,2);assert.equal(verifies,1);assert.match(el('installedIntegrityStatus').textContent,/SHA-256 match/);assert.equal(el('installedActual').textContent,'Installed: '+'a'.repeat(64));
 const expectedLabel=el('installedExpected').textContent;
 await el('desktopUpdateCheck').onclick();assert.equal(verifies,1);assert.equal(el('installedExpected').textContent,expectedLabel);
 verifyResult='mismatch';await el('verifyInstalled').onclick();assert.match(el('installedIntegrityStatus').textContent,/SHA-256 mismatch/);
 verifyResult='unavailable';await el('verifyInstalled').onclick();assert.match(el('installedIntegrityStatus').textContent,/No official/);assert.equal(el('installedExpected').textContent,'');
 verifyResult='error';await el('verifyInstalled').onclick();assert.match(el('installedIntegrityStatus').textContent,/Could not verify/);
 assert.equal(checks,3,'Only update checks increment the update counter');
 await el('desktopUpdateAction').onclick();
 assert.equal(downloads,1);assert.equal(installs,0);assert.equal(el('openPreferences').dataset.updatePending,'true');assert.equal(el('desktopUpdateAction').textContent,'Close & update');assert.equal(el('desktopUpdateCheck').hidden,true);assert.equal(el('installerChecksum').hidden,false);assert.equal(el('installerChecksumValue').textContent,'a'.repeat(128));
 el('desktopChannel').value='release';await el('desktopChannel').onchange();assert.equal(selected,'release');assert.equal(el('desktopUpdateAction').textContent,'Download update');assert.equal(el('desktopUpdateCheck').hidden,false);assert.equal(installs,0);await el('desktopUpdateAction').onclick();assert.equal(downloads,2);
 projectOpening=true;await el('desktopUpdateAction').onclick();assert.equal(installs,0,'Updates must not start during a pending linked project open');assert.match(el('desktopUpdateMessage').textContent,/Finish saving or importing/);projectOpening=false;
 await el('desktopUpdateAction').onclick();assert.equal(installs,1);assert.equal(el('desktopUpdateCheck').hidden,true);assert.equal(el('desktopUpdateProgress').hidden,false);assert.equal(el('desktopUpdateProgress').value,undefined);
 const workspace=fs.readFileSync(require('node:path').join(__dirname,'../desktop/workspace.js'),'utf8');
 const restartCode=workspace.slice(workspace.indexOf(' el("restartStudio").onclick='),workspace.indexOf(' native.onRestartCancelled'));
 let restartCalls=0,lateOpen=false,suiteDirty=false,saveResult=true;
 const restartContext={el,prefs:{restartRequired:true},restartBusy:false,prefBusy:false,projectBusy:()=>projectOpening,writing:false,loading:false,dirtyProject:()=>false,confirm:()=>true,paintPrefs:()=>{},window:{overlaySuite:{busy:()=>false,dirty:()=>suiteDirty,export:async()=>{if(lateOpen)projectOpening=true;if(saveResult)suiteDirty=false;return saveResult}}},native:{restart:async()=>{restartCalls++;return true}}};
 vm.runInNewContext(restartCode,restartContext);
 projectOpening=true;await el('restartStudio').onclick();assert.equal(restartCalls,0);assert.match(el('graphicsRestartNote').textContent,/Wait/);
 projectOpening=false;suiteDirty=true;saveResult=false;await el('restartStudio').onclick();assert.equal(restartCalls,0);assert(suiteDirty);
 saveResult=true;lateOpen=true;await el('restartStudio').onclick();assert.equal(restartCalls,0);assert(projectOpening);assert.match(el('graphicsRestartNote').textContent,/Finish editing/);
 lateOpen=false;projectOpening=false;await el('restartStudio').onclick();assert.equal(restartCalls,1);
 // Run the actual native update-install IPC body. It has two asynchronous
 // boundaries: network recheck and installer hashing. Neither can close a
 // newly opened native picker or act on another channel's staged installer.
 const rawMain=fs.readFileSync(require('node:path').join(__dirname,'../desktop/main.cjs'),'utf8');
 function installerSource(raw){
  const mainSource=raw.replace(/\r\n/g,'\n'),start=mainSource.indexOf(" handler('update-install',"),end=mainSource.indexOf("\n}\nfunction configureUpdater",start);
  assert(start>=0&&end>start,"Missing native installer test boundary");return mainSource.slice(start,end);
 }
 const installCode=installerSource(rawMain);assert.equal(installerSource(rawMain.replace(/\r?\n/g,'\r\n')),installCode,"Windows CRLF extraction must match LF");
 let nativeInstall,closeScheduled=0,networkOpen=false,hashOpen=false;
 const nativeState={handler:(name,fn)=>nativeInstall=fn,ready:true,picking:false,checking:false,downloading:false,installing:false,restarting:false,changingChannel:false,installingCLI:false,status:{version:'1.2.0'},updateChannel:'release',lastCheckVerified:true,stagedVersion:'1.2.0',expectedReleaseVersion:'1.2.0',nightlyDownload:null,nightlyCandidate:null,releaseFile:'fixture.exe',releaseCandidate:{},canInstallStaged:()=>true,checkForUpdates:async()=>{if(networkOpen)nativeState.picking=true},verifyRelease:async()=>{if(hashOpen)nativeState.picking=true;return {}},releaseChecksum:()=>({}),publishReady:()=>{},publish:()=>{},stagedIntegrity:()=>({}),setImmediate:()=>closeScheduled++};
 vm.runInNewContext(installCode,nativeState);
 nativeState.picking=true;await assert.rejects(nativeInstall(),/No downloaded/);assert.equal(closeScheduled,0);
 nativeState.picking=false;networkOpen=true;await assert.rejects(nativeInstall(),/not ready/);assert.equal(closeScheduled,0);
 nativeState.picking=false;networkOpen=false;hashOpen=true;await assert.rejects(nativeInstall(),/file operation/);assert.equal(closeScheduled,0);assert(!nativeState.installing);
 nativeState.picking=false;hashOpen=false;assert.equal(await nativeInstall(),true);assert.equal(closeScheduled,1);assert(nativeState.installing);
 console.log('Two-stage update, progress, and graceful close tests passed.');
});
