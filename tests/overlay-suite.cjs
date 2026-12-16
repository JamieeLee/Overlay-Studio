const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const nodes=new Map(),el=id=>{if(!nodes.has(id))nodes.set(id,{value:"",click(){this.clicked=true}});return nodes.get(id)};
 let written,answer="export.html";
 const window={studioDesktop:{exportOverlay:async(name,html)=>{written={name,html};return answer}}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../js/overlay-suite.js"),"utf8"),{el,window,Blob,URL,confirm:()=>true,setTimeout});
 const suite=window.overlaySuite;
 assert(!suite.dirty());el("suiteTemplate").value="brb";el("suiteNew").onclick();assert(suite.dirty());assert.match(el("suiteCode").value,/BE RIGHT BACK/);
 el("suiteCode").value="<h1>Hello</h1><script>throw Error('not executed')</script>";el("suiteCode").oninput();
 assert.match(el("suitePreview").srcdoc,/default-src 'none'/);
 answer=null;assert.equal(await suite.export(),false);assert(suite.dirty());
 answer="export.html";assert.equal(await suite.export(),true);assert.equal(written.html,el("suiteCode").value);assert(!suite.dirty());
 await el("suiteFile").onchange({target:{files:[{name:"existing.html",size:15,text:async()=>"<h1>Old</h1>"}],value:"x"}});
 assert.equal(el("suiteCode").value,"<h1>Old</h1>");assert(!suite.dirty());
 el("suiteCode").value="changed";suite.discard();assert.equal(el("suiteCode").value,"<h1>Old</h1>");
 const setup=fs.readFileSync(path.join(__dirname,"../Setup.html"),"utf8");assert.match(setup,/id="suitePreview" sandbox=""/);
 const pkg=require("../package.json");assert.equal(pkg.build.publish[0].repo,"Twitch-Overlay");assert.equal(pkg.build.appId,"io.github.jamieelee.twitchoverlay");
 console.log("General overlay import, draft, safe preview and export tests passed.");
})().catch(e=>{console.error(e);process.exitCode=1});
