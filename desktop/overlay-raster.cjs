'use strict';
// Render a generated visual export in an isolated, network-disabled offscreen renderer.
const {encodeClip,isClip}=require('./overlay-media.cjs');
const {randomUUID}=require('node:crypto');
// Serve one document in a private session. Chromium limits navigation URL
// length, so keep the project bytes in the response body, off disk.
const renderURL='https://render.invalid/overlay.html';
async function loadArtwork(wc,html){
 const protocol=wc.session.protocol;
 protocol.handle('https',request=>request.url===renderURL&&request.method==='GET'
  ?new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})
  :Response.error());
 try{await wc.loadURL(renderURL)}finally{protocol.unhandle('https')}
}
function dimensions(o){
 const width=Number(o?.width),height=Number(o?.height);
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<160||width>7680||height<90||height>4320)throw Error('Unsupported output resolution.');
 return {width,height};
}
async function renderRaster(html,output,format,electron,destination){
 const {width,height}=dimensions(output);
 const clip=isClip(format),controller=new AbortController();
 if(!clip&&!['png','webp','jpg'].includes(format))throw Error('Unsupported image format.');
 const {BrowserWindow,session}=electron;
 const isolated=session.fromPartition('suite-raster-'+randomUUID(),{cache:false});
 isolated.setPermissionRequestHandler((_wc,_p,callback)=>callback(false));
 isolated.setPermissionCheckHandler(()=>false);
 isolated.webRequest.onBeforeRequest((details,callback)=>callback({cancel:details.url!==renderURL&&! /^(data:|about:blank$)/i.test(details.url)}));
 const win=new BrowserWindow({width,height,useContentSize:true,show:false,frame:false,transparent:true,backgroundColor:'#00000000',webPreferences:{session:isolated,offscreen:{deviceScaleFactor:1},contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true,backgroundThrottling:false}});
 let timer;
 try{
  const wc=win.webContents;
  wc.setWindowOpenHandler(()=>({action:'deny'}));
  wc.on('will-navigate',e=>e.preventDefault());
  wc.on('will-frame-navigate',(e,details)=>{if(details?.isMainFrame===false)e.preventDefault()});
  isolated.on('will-download',e=>e.preventDefault());
  const policy='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; media-src data:; font-src data:; connect-src \'none\'; frame-src \'none\'; form-action \'none\'; base-uri \'none\'">';
  const seekVideos=async ms=>{
   document.getElementById("suite-output")?.seekTimers?.(ms/1000);
   for(const svg of document.querySelectorAll("svg[data-suite-effect]")){
    if(svg.seekEffectTime)svg.seekEffectTime(ms/1000);
    else{svg.pauseAnimations();svg.setCurrentTime(ms/1000)}
   }
   await Promise.all([...document.querySelectorAll("video")].map(async video=>{
    video.pause();
    if(video.error)throw Error("Video decoding failed.");
    if(video.readyState<2)await new Promise((resolve,reject)=>{
     video.onloadeddata=resolve;
     video.onerror=()=>reject(Error("Video decoding failed."));
    });
    const time=ms/1000%(video.duration||Infinity);
    if(Math.abs(video.currentTime-time)<.0001)return;
    await new Promise((resolve,reject)=>{
     video.onseeked=resolve;
     video.onerror=()=>reject(Error("Video seeking failed."));
     video.currentTime=time;
    });
   }));
  };
  const src=html.replace(/<html\b/i,clip?'<html data-suite-still="motion"':'<html data-suite-still="true"').replace(/<head>/i,'<head>'+policy);
  const task=(async()=>{
   await loadArtwork(wc,src);
   wc.setZoomFactor(1);
   await wc.executeJavaScript("Promise.all([("+seekVideos+")(0),document.fonts.ready,...Array.from(document.images,i=>i.decode().catch(()=>{}))]).then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))");
   if(clip){
    // Seek every Web Animation to the same clock, independent of encoding speed.
    await wc.executeJavaScript("document.getAnimations().forEach(a=>a.pause())");
    return encodeClip(destination,format,output,async ms=>{
     await wc.executeJavaScript("document.getAnimations().forEach(a=>a.currentTime="+ms+");("+seekVideos+")("+ms+").then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))");
     const image=await wc.capturePage();
     if(image.isEmpty())throw Error('Could not capture animation frame.');
     return image.resize({width,height,quality:'best'}).toPNG();
    },controller.signal);
   }
   const raw=await wc.capturePage();
   if(format==='jpg')return raw.resize({width,height,quality:'best'}).toJPEG(95);
   if(raw.isEmpty())throw Error('Could not capture the overlay.');
   const png=raw.resize({width,height,quality:'best'}).toPNG();
   if(format==='png')return png;
   const data=await wc.executeJavaScript(`(async()=>{const img=new Image();img.src=${JSON.stringify('data:image/png;base64,'+png.toString('base64'))};await img.decode();const canvas=document.createElement('canvas');canvas.width=${width};canvas.height=${height};canvas.getContext('2d').drawImage(img,0,0,${width},${height});return canvas.toDataURL('image/webp',.95)})()`);
   if(!data.startsWith('data:image/webp;base64,'))throw Error('WebP encoding unavailable.');
   return Buffer.from(data.slice('data:image/webp;base64,'.length),'base64');
  })();
  return await Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Rendering timed out.')),clip?1200000:30000)})]);
 }finally{controller.abort();clearTimeout(timer);if(!win.isDestroyed())win.destroy();isolated.webRequest.onBeforeRequest(null);await isolated.clearStorageData().catch(()=>{})}
}
module.exports={dimensions,renderRaster,loadArtwork,renderURL};
