'use strict';
// Standalone test producer for the experimental OBS source. Canonical clean
// renderer, synthetic model only; no installed Studio settings or saved HTML.
const {app,BrowserWindow,session}=require('electron');
const net=require('node:net'),fs=require('node:fs/promises'),path=require('node:path');
const {randomUUID}=require('node:crypto');
const {calibrate,LatestFrame,packet}=require('./frame.cjs');
const {loadArtwork,renderURL}=require('../../desktop/overlay-raster.cjs');
const W=1920,H=1080,port=Number(process.argv[2]||19987);
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid loopback port');
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('force-device-scale-factor','1');
app.on('window-all-closed',()=>{});
let win,server,peer,tick,format,current,closed=false;
const slot=new LatestFrame();
const probes=[[100,100,[255,0,0,255]],[320,100,[0,0,255,255]],[500,100,[128,64,32,128]],[1880,1040,[0,0,0,0]]];
async function close(code=0){
 if(closed)return;closed=true;clearInterval(tick);slot.close();
 if(peer)peer.socket.destroy();if(server)server.close();
 if(win&&!win.isDestroyed())win.destroy();app.exit(code);
}
function fatal(error){console.error(error);void close(1)}
process.on('SIGINT',()=>void close());
process.on('SIGTERM',()=>void close());
async function main(){
 const root=path.resolve(__dirname,'../..');
 const isolated=session.fromPartition('native-mirror-demo-'+randomUUID(),{cache:false});
 isolated.setPermissionRequestHandler((_wc,_p,cb)=>cb(false));
 isolated.setPermissionCheckHandler(()=>false);
 isolated.webRequest.onBeforeRequest((d,cb)=>cb({cancel:d.url!==renderURL&&!/^(data:|about:blank$)/i.test(d.url)}));
 isolated.on('will-download',e=>e.preventDefault());
 const read=f=>fs.readFile(path.join(root,f),'utf8');
 const scripts=(await Promise.all(['js/effects.js','js/presets.js','js/overlay-model.js','js/overlay-render.js','js/source-bundle.js'].map(read))).map(s=>'<script>'+s.replace(/<\/script/gi,'<\\/script')+'</script>').join('');
 const css=(await Promise.all(['css/effects.css','css/bundled-fonts.css'].map(read))).join('\n');
 const policy='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; media-src data:; font-src data:; connect-src \'none\'; frame-src \'none\'">';
 const html='<!doctype html><html><head>'+policy+'<style>'+css+'\nhtml,body{margin:0;background:transparent;width:100%;height:100%;overflow:hidden}#stage{position:absolute;inset:0}</style></head><body><div id="stage"></div>'+scripts+'</body></html>';
 win=new BrowserWindow({width:W,height:H,minWidth:W,minHeight:H,maxWidth:W,maxHeight:H,useContentSize:true,enableLargerThanScreen:true,show:false,frame:false,transparent:true,backgroundColor:'#00000000',
  webPreferences:{session:isolated,offscreen:{deviceScaleFactor:1},contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true,backgroundThrottling:false}});
 win.setContentSize(W,H);
 const wc=win.webContents;
 wc.setWindowOpenHandler(()=>({action:'deny'}));
 wc.on('will-navigate',e=>e.preventDefault());
 wc.on('render-process-gone',(_event,d)=>fatal(Error('Renderer exited '+d.reason)));
 wc.on('paint',(_event,_dirty,image)=>{
  try{
   const size=image.getSize(1);
   if(size.width!==W||size.height!==H)throw Error('Unexpected native paint size '+JSON.stringify(size));
   const frame={width:W,height:H,raw:image.toBitmap({scaleFactor:1})};
   if(!format){try{format=calibrate(frame,probes)}catch{return}}
   slot.offer(frame);
  }catch(error){fatal(error)}
 });
 await loadArtwork(wc,html);wc.setZoomFactor(1);wc.setFrameRate(30);
 await wc.executeJavaScript(`(async()=>{
  const M=OverlayModel,d=M.create('blank');
  d.layers=[
   M.layer('rectangle',{id:'red',x:64,y:64,w:160,h:160,fill:'#ff0000',radius:0}),
   M.layer('rectangle',{id:'blue',x:288,y:64,w:100,h:160,fill:'#0000ff',radius:0}),
   M.layer('rectangle',{id:'half',x:416,y:64,w:240,h:160,fill:'#804020',opacity:50,radius:0}),
   M.layer('rectangle',{id:'motion',x:80,y:400,w:200,h:100,fill:'#22dd99',radius:0})
  ];
  renderOverlayDocument(document.getElementById('stage'),M.normalize(d),false,new Map(),true);
  await document.fonts.ready;
  document.querySelector('[data-layer-id="motion"]').animate([{transform:'translateX(0px)'},{transform:'translateX(1300px)'}],{duration:2000,iterations:Infinity,direction:'alternate'});
 })()`);
 const deadline=Date.now()+10000;
 while(!format&&Date.now()<deadline){wc.invalidate();await new Promise(r=>setTimeout(r,100))}
 if(!format)throw Error('Native bitmap format not calibrated');
 server=net.createServer(socket=>{
  if(peer){socket.destroy();return}
  const p={socket,sequence:0,busy:false};peer=p;
  socket.setNoDelay(true);socket.on('error',()=>socket.destroy());
  socket.on('close',()=>{if(peer===p)peer=null});
 });
 server.on('error',fatal);
 await new Promise(resolve=>server.listen(port,'127.0.0.1',resolve));
 console.log('Native demo live: OBS experimental source port '+port+', canvas '+W+'x'+H+'; Ctrl+C stops. Loopback only.');
 tick=setInterval(()=>{
  try{
   current=slot.take()||current;
   const p=peer;if(!p||p.busy||!current)return;
   if(p.sequence===0xffffffff){p.socket.destroy();return}
   // At most one in-flight packet and one latest pending bitmap, no per-frame queue.
   const wire=packet(++p.sequence,current,format).wire;
   p.busy=true;p.socket.write(wire,error=>{p.busy=false;if(error)p.socket.destroy()});
  }catch(error){fatal(error)}
 },100);
}
app.whenReady().then(main).catch(fatal);
