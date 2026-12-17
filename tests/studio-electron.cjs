'use strict';
// Offline integration test for the actual DOM, generated output and native capture.
const {app,BrowserWindow,session}=require('electron');
const assert=require('node:assert/strict');
const path=require('node:path');
const {renderRaster}=require('../desktop/overlay-raster.cjs');
app.disableHardwareAcceleration();
const timer=setTimeout(()=>app.exit(1),60000);
app.whenReady().then(async()=>{
 const win=new BrowserWindow({show:false,width:1440,height:900,webPreferences:{partition:'studio-smoke',sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});
 const wc=win.webContents;
 wc.session.webRequest.onBeforeRequest((d,cb)=>cb({cancel:/^https?:/.test(d.url)}));
 wc.on('console-message',(_e,info)=>{if(info.level==='error')console.error(info.message)});
 await win.loadFile(path.join(__dirname,'../Setup.html'));
 const html=await wc.executeJavaScript(`(async()=>{
  switchWorkspace("overlays");
  el("openAlerts").click();el("alertType").value="cheer";el("alertNew").click();
  if(el("editAlert").hidden||el("alertsDialog").open)throw Error("Could not open alert editor");
  document.querySelector('[data-frame=time]').value="1";
  document.querySelector('[data-frame=x]').value="100";el("setFrame").click();
  if(!el("frameTrack").children.length)throw Error("Keyframe not applied");
  el("suiteMotionPreview").click();
  if(!el("suiteCanvasSpace").querySelector(".suiteArtboard:last-child .suite-layer"))throw Error("Local test missing");
  el("suiteMotionStop").click();
  el("openAlerts").click();el("alertType").value="raid";el("alertType").onchange();
  el("alertSeconds").value="1";el("alertNew").click();
  if(el("suiteTestAll").hidden)throw Error("Collection not retained");
  el("suiteTestAll").click();el("suiteMotionStop").click();
  let result;
  window.studioDesktop={exportOverlay:async(name,html)=>{result=html;return {name,kind:"html"}}};
  await window.overlaySuite.export();
  return result;
 })()`);
 assert(html&&html.includes('function listenForAlert'));
 await wc.loadURL('data:text/html;base64,'+Buffer.from(html).toString('base64'));
 const count=await wc.executeJavaScript(`(async()=>{
  const design=JSON.parse(document.getElementById('twitch-overlay-project').textContent);
  const stage=document.getElementById('suite-output');
  if(stage.children.length)throw Error("Alert visible before trigger");
  if(design.variants.length!==1)throw Error("Missing second alert");
  const waitFor=async predicate=>{
   const until=Date.now()+5000;
   while(!predicate()){
    if(Date.now()>until)throw Error("Timed out waiting for alert playback");
    await new Promise(resolve=>setTimeout(resolve,25));
   }
  };
  dispatchEvent(new CustomEvent("OverlayStudioTrigger",{detail:{target:design.sourceId,type:"all"}}));
  const first=stage.firstElementChild;
  if(!first)throw Error("First alert missing");
  await waitFor(()=>stage.firstElementChild&&stage.firstElementChild!==first);
  await waitFor(()=>!stage.children.length);
  dispatchEvent(new CustomEvent("OverlayStudioPreview",{detail:{target:design.sourceId,design}}));
  return stage.children.length;
 })()`);
 assert.equal(count,4);
 const png=await renderRaster(html,{width:640,height:360},'png',{BrowserWindow,session});
 assert(png.length>1500);
 win.destroy();console.log('Electron alert collection editing, sequential local playback, test event, export and native PNG capture passed.');
 clearTimeout(timer);app.exit(0);
}).catch(error=>{console.error(error);app.exit(1)});
