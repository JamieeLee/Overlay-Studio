'use strict';
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {closeForUpdate}=require('../desktop/update-install.cjs');
class Window extends EventEmitter{
 constructor(cancel=false){super();this.cancel=cancel;this.destroyed=false}
 isDestroyed(){return this.destroyed}
 close(){if(!this.cancel)setImmediate(()=>{this.destroyed=true;this.emit('closed')})}
}
require("./async-completion.js")("update-install 1",async()=>{
 const main=new Window(),preview=new Window();
 await closeForUpdate([main,preview],1000);
 assert(main.isDestroyed()&&preview.isDestroyed());
 const cancelled=new Window(true);
 await assert.rejects(closeForUpdate([cancelled],15),/did not close/);
 assert(!cancelled.isDestroyed());assert.equal(cancelled.listenerCount('closed'),0);
 const fs=require('node:fs'),vm=require('node:vm');
 const source=fs.readFileSync(require('node:path').join(__dirname,'../desktop/update-ui.js'),'utf8');
 const nodes=new Map();const el=id=>{if(!nodes.has(id))nodes.set(id,{dataset:{},removeAttribute(k){delete this[k]}});return nodes.get(id)};
 let paint,downloads=0,installs=0,selected='ptr';
 const native={version:async()=> '1.1.0-ptr.7',onUpdate:f=>paint=f,updateStatus:async()=>({kind:'idle',channel:'ptr'}),updateCheck:async()=>paint({kind:'available',channel:selected,version:selected==='nightly'?'nightly.58':selected==='ptr'?'1.2.0-ptr.8':'1.2.0',message:'Update available.'}),verifyInstallation:async()=>({kind:'match',version:'1.2.0-ptr.7',count:2,expected:'a'.repeat(64),actual:'a'.repeat(64)}),updateChannel:async value=>{selected=value;paint({kind:'idle',channel:value});return value},updateDownload:async()=>{downloads++;paint({kind:'downloading',percent:50});assert.equal(el('desktopUpdateProgress').value,50);assert.equal(el('desktopUpdatePercent').textContent,'50%');assert.equal(el('desktopUpdateProgress').hidden,false);paint({kind:'ready',version:'1.2.0',integrity:{algorithm:'SHA-512',value:'a'.repeat(128)}})},updateInstall:async()=>{installs++;paint({kind:'installing'})}};
 vm.runInNewContext(source,{window:{studioDesktop:native},el,writing:false,loading:false,dirtyProject:()=>false,confirm:()=>true});
 await new Promise(r=>setImmediate(r));
 assert.equal(el('desktopUpdateAction').textContent,'Download update');assert.equal(el('desktopUpdateCheck').hidden,false);
 assert.match(el('desktopUpdateMessage').textContent,/v1\.2\.0-ptr\.8/);
 assert.equal(el('openPreferences').dataset.updatePending,'true');
 assert.equal(el('prefUpdates').dataset.updatePending,'true');
 paint({kind:'checking',channel:'ptr'});assert.equal(el('openPreferences').dataset.updatePending,'true');
 paint({kind:'current',channel:'ptr'});assert.equal(el('openPreferences').dataset.updatePending,'false');
 paint({kind:'available',channel:'ptr',version:'1.2.0-ptr.8',message:'Update available.'});
 await el('verifyInstalled').onclick();assert.match(el('installedIntegrityStatus').textContent,/SHA-256 match/);assert.equal(el('installedActual').textContent,'Installed: '+'a'.repeat(64));
 await el('desktopUpdateAction').onclick();
 assert.equal(downloads,1);assert.equal(installs,0);assert.equal(el('openPreferences').dataset.updatePending,'true');assert.equal(el('desktopUpdateAction').textContent,'Close & update');assert.equal(el('desktopUpdateCheck').hidden,true);assert.equal(el('installerChecksum').hidden,false);assert.equal(el('installerChecksumValue').textContent,'a'.repeat(128));
 el('desktopChannel').value='release';await el('desktopChannel').onchange();assert.equal(selected,'release');assert.equal(el('desktopUpdateAction').textContent,'Download update');assert.equal(el('desktopUpdateCheck').hidden,false);assert.equal(installs,0);await el('desktopUpdateAction').onclick();assert.equal(downloads,2);
 await el('desktopUpdateAction').onclick();assert.equal(installs,1);assert.equal(el('desktopUpdateCheck').hidden,true);assert.equal(el('desktopUpdateProgress').hidden,false);assert.equal(el('desktopUpdateProgress').value,undefined);
 console.log('Two-stage update, progress, and graceful close tests passed.');
});
