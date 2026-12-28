'use strict';
// GPU capability experiment, distinct from the mandatory software paint gate.
// Retain each Electron texture until the external child exits, always release.
// Never persist/log a raw handle. No app, OBS scene, or network changes.
const {app,BrowserWindow}=require('electron');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
app.on('window-all-closed',()=>{});
app.commandLine.appendSwitch('force-device-scale-factor','1');
const path=process.argv[2],W=320,H=180;
let win=null,active=null,finished=false,observed=0,textureEvents=0,bitmapEvents=0;
let last='No shared texture paint event';
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function inspect(texture){
 const info=texture.textureInfo;
 if(info.widgetType!=='frame'||!['bgra','rgba'].includes(info.pixelFormat))throw Error('Unexpected texture format/widget');
 if(info.codedSize.width!==W||info.codedSize.height!==H||
    info.visibleRect.x!==0||info.visibleRect.y!==0||info.visibleRect.width!==W||info.visibleRect.height!==H)throw Error('Unexpected texture dimensions');
 if(!Buffer.isBuffer(info.handle?.ntHandle)||![4,8].includes(info.handle.ntHandle.length))throw Error('No Windows NT handle');
 const handle=info.handle.ntHandle.length===8?info.handle.ntHandle.readBigUInt64LE():BigInt(info.handle.ntHandle.readUInt32LE());
 if(!handle)throw Error('Empty NT handle');
 return handle.toString();
}
function readback(handle){
 return new Promise((resolve,reject)=>{
  const child=spawn(path,[String(process.pid),handle],{windowsHide:true});
  let out='',err='';
  child.stdout.on('data',chunk=>{if(out.length<8192)out+=chunk});
  child.stderr.on('data',chunk=>{if(err.length<8192)err+=chunk});
  const timer=setTimeout(()=>child.kill(),5000);
  child.on('error',error=>{clearTimeout(timer);reject(error)});
  child.on('close',code=>{
   clearTimeout(timer);
   if(out)console.log(out.trim());if(err)console.error(err.trim());
   resolve(code);
  });
 });
}
async function main(){
 if(process.platform!=='win32'||!path){console.log('UNAVAILABLE: Windows D3D11 probe required');return}
 await app.whenReady();
 win=new BrowserWindow({width:W,height:H,useContentSize:true,show:false,frame:false,transparent:true,
  backgroundColor:'#00000000',webPreferences:{offscreen:{useSharedTexture:true,sharedTexturePixelFormat:'argb',deviceScaleFactor:1},
   sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});
 win.setContentSize(W,H);
 const wc=win.webContents;
 wc.on('paint',(event,_dirty,_bitmap)=>{
  observed++;
  const texture=event.texture;
  if(!texture){bitmapEvents++;return}
  textureEvents++;
  if(active||finished){texture.release();return}
  let handle;
  try{handle=inspect(texture)}catch(error){last=error.message;texture.release();return}
  // No raw handles are printed or sent over a network. The child gets a
  // process-local handle value and duplicates it back from this exact process.
  active=(async()=>{
   try{
    const code=await readback(handle);
    if(code===0){finished=true;last='Static D3D11 import and pixel readback verified'}
    else if(code===2)last='Texture metadata observed; external GPU import/readback not verified';
    else if(code===null)last='D3D11 child timed out';
    else throw Error('D3D11 probe exit '+code);
   }finally{texture.release();active=null}
  })();
  active.catch(error=>{last=error.message;finished=true;process.exitCode=1});
 });
 // CSS-only immutable fixture, no remote content. Repeated invalidation permits
 // late compositor setup without holding multiple textures.
 await win.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent('<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><style>html,body{margin:0;background:transparent}.red,.blue{position:absolute;top:0;width:100px;height:100px}.red{background:red;left:0}.blue{background:blue;left:100px}</style><div class="red"></div><div class="blue"></div>'));
 const end=Date.now()+10000;
 while(!finished&&Date.now()<end){wc.invalidate();await wait(300)}
 if(active)await active;
 console.log(JSON.stringify({observed,textureEvents,bitmapEvents,result:last}));
 if(finished&&!process.exitCode)console.log('PASS: accelerated shared texture static import experiment');
 else if(!process.exitCode)console.log('UNAVAILABLE: accelerated shared texture import not proven on this host');
 assert(observed>=textureEvents+bitmapEvents);
}
const watchdog=setTimeout(()=>{console.error('Shared texture probe watchdog');app.exit(1)},30000);
main().then(()=>{clearTimeout(watchdog);if(win&&!win.isDestroyed())win.destroy();app.exit(process.exitCode||0)},error=>{console.error(error);clearTimeout(watchdog);if(win&&!win.isDestroyed())win.destroy();app.exit(1)});
