'use strict';
// Actual Electron offscreen paint acceptance, independent of the installed
// editor and of any HTML filename. Only synthetic art is loaded.
const {app,BrowserWindow,session}=require('electron');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const {randomUUID}=require('node:crypto');
const {performance}=require('node:perf_hooks');
const {inflateSync,crc32}=require('node:zlib');
const {near,pixel,calibrate,LatestFrame,packet}=require('./frame.cjs');
const {loadArtwork,renderURL}=require('../../desktop/overlay-raster.cjs');
const root=path.resolve(__dirname,'../..');
const width=1920,height=1080;
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const probes=[[100,100,[255,0,0,255]],[320,100,[0,0,255,255]],[500,100,[128,64,32,128]],[1880,1040,[0,0,0,0]]];
const policy='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; media-src data:; font-src data:; connect-src \'none\'; frame-src \'none\'; form-action \'none\'; base-uri \'none\'">';
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('force-device-scale-factor','1');
// Only explicit proof completion is allowed to exit successfully. A window
// closing during startup/cleanup must not silently end the Electron process.
app.on('window-all-closed',()=>{});
console.log('Starting isolated Electron software offscreen paint proof');
const watchdog=setTimeout(()=>{console.error('Native presentation proof exceeded 120 seconds');app.exit(1)},120000);
async function createSurface(html){
 const isolated=session.fromPartition('presentation-proof-'+randomUUID(),{cache:false});
 isolated.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
 isolated.setPermissionCheckHandler(()=>false);
 isolated.webRequest.onBeforeRequest((details,callback)=>callback({cancel:details.url!==renderURL&&!/^(data:|about:blank$)/i.test(details.url)}));
 isolated.on('will-download',e=>e.preventDefault());
 const win=new BrowserWindow({width,height,minWidth:width,minHeight:height,maxWidth:width,maxHeight:height,useContentSize:true,enableLargerThanScreen:true,show:false,frame:false,transparent:true,backgroundColor:'#00000000',
  webPreferences:{session:isolated,offscreen:{deviceScaleFactor:1},contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true,backgroundThrottling:false}});
 // A hosted Windows session may clamp initial native-window bounds to its
 // display. Request the fixed document content size explicitly after creation.
 // Do not resize/stretch a smaller bitmap; the paint path below stays strict.
 win.setMinimumSize(width,height);win.setMaximumSize(width,height);
 win.setContentSize(width,height);
 const wc=win.webContents,slot=new LatestFrame(),metrics={paint:0,damagedPixels:0,copyMs:0},errors=[];
 const onPaint=(_event,dirty,image)=>{
  // Never call capturePage, export HTML or PNG encode in the mirror paint path.
  try{
   const start=performance.now(),size=image.getSize(1);
   if(size.width!==width||size.height!==height)throw Error('Unexpected paint size '+JSON.stringify(size));
   const raw=image.toBitmap({scaleFactor:1});
   slot.offer({width,height,raw,dirty,time:performance.now()});
   metrics.paint++;metrics.damagedPixels+=Math.max(0,dirty.width)*Math.max(0,dirty.height);metrics.copyMs+=performance.now()-start;
  }catch(error){errors.push(error)}
 };
 wc.on('paint',onPaint);
 wc.on('render-process-gone',(_event,details)=>errors.push(Error('Mirror renderer exited: '+details.reason)));
 wc.on('preload-error',(_event,_file,error)=>errors.push(error));
 wc.setWindowOpenHandler(()=>({action:'deny'}));
 wc.on('will-navigate',e=>e.preventDefault());
 wc.on('will-frame-navigate',(e,details)=>{if(details?.isMainFrame===false)e.preventDefault()});
 const surface={wc,slot,metrics,errors,
  async close(){
   slot.close();
   if(!win.isDestroyed()){wc.removeListener('paint',onPaint);wc.stopPainting();win.destroy()}
   isolated.webRequest.onBeforeRequest(null);
   await isolated.clearStorageData().catch(()=>{});
  }};
 try{
  await loadArtwork(wc,html.replace(/<head>/i,'<head>'+policy));
  wc.setZoomFactor(1);wc.setFrameRate(60);
  if(!wc.isPainting())wc.startPainting();
  return surface;
 }catch(error){await surface.close();throw error}
}
async function nextMatching(surface,label,accept){
 // Invalidate once to request a new *paint*, including on a static scene.
 // Painting itself is asynchronous; never rely on a sleep being one frame.
 surface.wc.invalidate();
 const end=performance.now()+10000;
 let last;
 while(performance.now()<end){
  if(surface.errors.length)throw surface.errors[0];
  const frame=surface.slot.take();
  if(frame){last=frame;const result=accept(frame);if(result)return {frame,result}}
  await pause(10);
 }
 const detail=last?JSON.stringify(probes.map(([x,y])=>[x,y,[...last.raw.subarray((y*width+x)*4,(y*width+x)*4+4)]])):'no paint';
 throw Error(label+' timed out: '+detail);
}
function formatFor(frame,expected){
 try{return calibrate(frame,expected)}catch{return null}
}
function checkPaint(frame,format,samples){return samples.every(([x,y,rgba,tolerance])=>near(pixel(frame,x,y,format),rgba,tolerance??3))}
async function run(){
 const surfaces=[],tmp=await fs.mkdtemp(path.join(os.tmpdir(),'overlay-native-paint-'));
 try{
  const read=p=>fs.readFile(path.join(root,p),'utf8');
  const css=(await Promise.all(['css/effects.css','css/bundled-fonts.css'].map(read))).join('\n');
  const files=['js/effects.js','js/presets.js','js/overlay-model.js','js/overlay-render.js','js/source-bundle.js'];
  const scripts=(await Promise.all(files.map(read))).map(s=>'<script>'+s.replace(/<\/script/gi,'<\\/script')+'</script>').join('\n');
  const fixture='data:video/webm;base64,'+(await fs.readFile(path.join(__dirname,'video-fixture.b64'),'utf8')).trim();
  const html='<!doctype html><html><head><meta charset="utf-8"><style>'+css+'\nhtml,body{margin:0;width:100%;height:100%;background:transparent;overflow:hidden}#stage{position:absolute;inset:0;overflow:hidden}</style></head><body><div id="stage"></div>'+scripts+'</body></html>';
  const live=await createSurface(html);surfaces.push(live);
  await live.wc.executeJavaScript(`(async()=>{
   const M=OverlayModel,d=M.create('blank');
   d.layers=[
    M.layer('rectangle',{id:'red',x:64,y:64,w:160,h:160,fill:'#ff0000',radius:0}),
    M.layer('rectangle',{id:'blue',x:288,y:64,w:100,h:160,fill:'#0000ff',radius:0}),
    M.layer('rectangle',{id:'half',x:416,y:64,w:240,h:160,fill:'#804020',opacity:50,radius:0}),
    M.layer('text',{id:'clock',x:80,y:400,w:640,h:100,text:'{timer}',fill:'#ffffff',size:64,timer:{seconds:60}}),
    M.layer('video',{id:'clip',x:1200,y:500,w:320,h:180,source:${JSON.stringify(fixture)},imageFit:'fill'})
   ];
   window.proofDoc=M.normalize(d);window.proofOrigins=new Map();
   window.proofRender=()=>renderOverlayDocument(document.getElementById('stage'),proofDoc,false,proofOrigins,true);
   proofRender();
   await document.fonts.ready;
   const v=document.querySelector('video');if(v.readyState<2)await new Promise((resolve,reject)=>{v.addEventListener('loadeddata',resolve,{once:true});v.addEventListener('error',reject,{once:true})});
   window.proofSeek=async time=>{const v=document.querySelector('video');v.pause();if(Math.abs(v.currentTime-time)<.01)return;await new Promise((resolve,reject)=>{v.addEventListener('seeked',resolve,{once:true});v.addEventListener('error',reject,{once:true});v.currentTime=time})};
   await proofSeek(.3);window.firstVideo=v;window.firstOrigin=proofOrigins.get('clock')?.origin;
   if(!Number.isFinite(firstOrigin))throw Error('Timer origin missing');
  })()`);
  assert.deepEqual(await live.wc.executeJavaScript('[innerWidth,innerHeight,devicePixelRatio]'),[width,height,1]);
  const initial=await nextMatching(live,'Initial clean alpha/color',f=>{
   const format=formatFor(f,probes);
   return format&&checkPaint(f,format,[[1250,550,[0,0,255,255],12]])?format:null;
  });
  const format=initial.result;
  // Publish baseline independently; later edits do not use this path or source name.
  const saved=path.join(tmp,'published.html');
  await fs.writeFile(saved,await live.wc.executeJavaScript('exportVisualOverlay(proofDoc)'));
  await live.wc.executeJavaScript(`(()=>{
   proofDoc.layers[0].x=800;proofRender();
   const v=document.querySelector('video');
   if(v!==firstVideo||Math.abs(v.currentTime-.3)>.05)throw Error('Unrelated draft edit reset decoded video');
   if(proofOrigins.get('clock')?.origin!==firstOrigin)throw Error('Unrelated draft edit reset timer origin');
   if(document.querySelector('[data-editor-hit]'))throw Error('Editor-only hit geometry leaked into mirror');
  })()`);
  const movedProbes=[[100,100,[0,0,0,0]],[850,100,[255,0,0,255]],...probes.slice(1)];
  const moved=await nextMatching(live,'Unsaved clean draft position',f=>checkPaint(f,format,movedProbes)&&checkPaint(f,format,[[1250,550,[0,0,255,255],12]]));
  await live.wc.executeJavaScript('proofSeek(1.3)');
  const decoded=await nextMatching(live,'Real decoded video advances',f=>checkPaint(f,format,movedProbes)&&checkPaint(f,format,[[1250,550,[255,0,0,255],12]]));
  const started=performance.now(),sizes=[];
  for(const [i,f] of [initial.frame,moved.frame,decoded.frame].entries()){
   const enc=packet(i+1,f,format);
   assert.equal(enc.wire.readUInt32BE(20),crc32(enc.rgba));
   assert.deepEqual(inflateSync(enc.wire.subarray(24)),enc.rgba);
   sizes.push(enc.wire.length);
  }
  console.log('Electron native paint layout '+format+'; three full RGBA OSP1 encode/inflate checks '+(performance.now()-started).toFixed(1)+' ms total, wire bytes '+sizes.join(', '));
  // Observe real offscreen painting under a running browser animation with
  // a stalled consumer. No buffer queue or paint-rate promise is inferred.
  const before={...live.metrics},drops=live.slot.dropped;
  await live.wc.executeJavaScript(`document.querySelector('[data-layer-id="red"]').animate([{transform:'translateX(0px)'},{transform:'translateX(300px)'}],{duration:500,iterations:Infinity})&&true`);
  await pause(1000);
  if(live.errors.length)throw live.errors[0];
  const n=live.metrics.paint-before.paint;
  assert(n>=2,'Expected multiple autonomous native paint callbacks, saw '+n);
  assert(live.slot.dropped>drops,'Stalled consumer did not drop older pending frame');
  assert(live.slot.take(),'Newest full frame not retained');
  assert.equal(live.slot.take(),null);
  await live.wc.executeJavaScript('document.getAnimations().forEach(a=>a.cancel())');
  console.log('Observed '+n+' paint callbacks in a 1s animation interval; mean bitmap acquisition '+((live.metrics.copyMs-before.copyMs)/n).toFixed(2)+' ms; reported mean dirty area '+((live.metrics.damagedPixels-before.damagedPixels)/n/(width*height)*100).toFixed(1)+'%; latest-only drops '+(live.slot.dropped-drops)+' (software renderer, not end-to-end fps)');
  // Old saved file remains autonomous and at its original coordinates.
  const old=await createSurface(await fs.readFile(saved,'utf8'));surfaces.push(old);
  const oldFrame=await nextMatching(old,'Independent last-published HTML',f=>formatFor(f,probes));
  assert(checkPaint(oldFrame.frame,oldFrame.result,probes));
  await old.close();surfaces.pop();
  // A new Save changes the published artifact only, not the live connection.
  const savedAs=path.join(tmp,'published-copy.html');
  await fs.writeFile(savedAs,await live.wc.executeJavaScript('exportVisualOverlay(proofDoc)'));
  assert.equal(await live.wc.executeJavaScript('document.querySelector("video")===firstVideo'),true);
  await nextMatching(live,'Mirror stays at unsaved draft position after export',f=>checkPaint(f,format,movedProbes));
  const current=await createSurface(await fs.readFile(savedAs,'utf8'));surfaces.push(current);
  const newFrame=await nextMatching(current,'Reopened newly published HTML',f=>formatFor(f,movedProbes));
  assert(checkPaint(newFrame.frame,newFrame.result,movedProbes));
  await live.close();surfaces.splice(surfaces.indexOf(live),1);
  await nextMatching(current,'Published art still independent after mirror closes',f=>checkPaint(f,newFrame.result,movedProbes));
  console.log('PASS: actual Electron offscreen paint, clean native coordinates, partial alpha, real video, timer origin, latest-only backpressure, independent export/reopen and mirror closure. No OBS input or LAN proof.');
 }finally{
  for(const surface of surfaces.reverse())await surface.close();
  await fs.rm(tmp,{recursive:true,force:true});
 }
}
app.whenReady().then(run).then(()=>{clearTimeout(watchdog);app.exit(0)},error=>{console.error(error);clearTimeout(watchdog);app.exit(1)});
