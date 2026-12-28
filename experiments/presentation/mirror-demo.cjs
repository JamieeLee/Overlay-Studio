'use strict';
// Standalone test producer for the experimental OBS source. Canonical clean
// renderer, synthetic model only; no installed Studio settings or saved HTML.
const {app,BrowserWindow,session}=require('electron');
const net=require('node:net'),fs=require('node:fs/promises'),path=require('node:path');
const {randomUUID}=require('node:crypto');
const {calibrate,LatestFrame,packet,paintBitmap}=require('./frame.cjs');
const {loadArtwork,renderURL}=require('../../desktop/overlay-raster.cjs');
const W=1920,H=1080,port=Number(process.argv[2]||19987),triangleX=Number(process.argv[3]||0);
if(![0,-80].includes(triangleX))throw Error("Triangle test X must be 0 or -80");
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid loopback port');
const userData=path.join(app.getPath('temp'),'overlay-native-mirror-demo-'+randomUUID());
require('node:fs').mkdirSync(userData,{recursive:true});app.setPath('userData',userData);
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('force-device-scale-factor','1');
app.on('window-all-closed',()=>{});
let win,server,peer,tick,format,current,closed=false;
const slot=new LatestFrame();
const probes=[[450,100,[255,0,0,255]],[670,100,[0,0,255,255]],[880,100,[128,64,32,128]],[1880,1040,[0,0,0,0]]];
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
 win.setMinimumSize(W,H);win.setMaximumSize(W,H);win.setContentSize(W,H);
 const wc=win.webContents;
 wc.setWindowOpenHandler(()=>({action:'deny'}));
 wc.on('will-navigate',e=>e.preventDefault());
 wc.on('render-process-gone',(_event,d)=>fatal(Error('Renderer exited '+d.reason)));
 wc.on('paint',(_event,_dirty,image)=>{
  try{
   const frame=paintBitmap(image,W,H);if(!frame)return;
   if(!format){try{format=calibrate(frame,probes)}catch{return}}
   slot.offer(frame);
  }catch(error){fatal(error)}
 });
 await loadArtwork(wc,html);wc.setZoomFactor(1);wc.setFrameRate(30);
 await wc.executeJavaScript(`(async()=>{
  const M=OverlayModel,d=M.create('blank');
  d.layers=[
   M.layer('triangle',{id:'origin',x:${triangleX},y:0,w:360,h:160,fill:'#b4b4ff',radius:0}),
   M.layer('rectangle',{id:'red',x:400,y:64,w:160,h:160,fill:'#ff0000',radius:0}),
   M.layer('rectangle',{id:'blue',x:640,y:64,w:100,h:160,fill:'#0000ff',radius:0}),
   M.layer('rectangle',{id:'half',x:820,y:64,w:240,h:160,fill:'#804020',opacity:50,radius:0}),
   M.layer('rectangle',{id:'motion',x:80,y:400,w:200,h:100,fill:'#22dd99',radius:0}),
   ...[[0,0],[1904,0],[0,1064],[1904,1064]].map(([x,y],i)=>M.layer('rectangle',{id:'corner-'+i,x,y,w:16,h:16,fill:'#ff8800',radius:0}))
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
 console.log('Native demo live: OBS experimental source port '+port+', canvas '+W+'x'+H+', triangle X '+triangleX+'; Ctrl+C stops. Loopback only.');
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
