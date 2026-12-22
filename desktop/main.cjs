'use strict';
const {app,BrowserWindow,ipcMain,dialog,shell,session,Menu,screen,nativeImage}=require('electron');
const path=require('node:path');
const fs=require('node:fs/promises');
const {pathToFileURL}=require('node:url');
const {FileStore,assertName,isMarquee}=require('./file-store.cjs');
const {MAX:visualLimit,checkSize,writeOverlay,visual,assertDesignName,fingerprint}=require('./overlay-export.cjs');
const {isClip}=require('./overlay-media.cjs');
const {renderRaster,dimensions}=require('./overlay-raster.cjs');
const {randomUUID}=require('node:crypto');
const savedSuiteFiles=new Map();
const {mkdirSync}=require('node:fs');
const {autoUpdater}=require('electron-updater');
const nightly=require('./nightly-update.cjs');
let nightlyCandidate=null,nightlyDownload=null;
const {feedFor,installedChannel,validChannel,channelAllowsDowngrade,expectedFeedVersion,canInstallStaged}=require('./update-channel.cjs');
let stagedVersion=null,releaseCandidate=null,expectedReleaseVersion=null,lastCheckVerified=false,releaseFile=null,releaseIntegrity=null;
const {verifyInstalled,fetchReleaseManifest,fetchNightlyManifest,releaseChecksum,verifyRelease}=require('./install-integrity.cjs');
const {createUpdatePoll}=require('./update-poll.cjs');
const {installZoom}=require('./zoom.cjs');
const {buildStudioMenu}=require('./menu.cjs');
const {normalizePreferences,restoreBounds,loadPreferences,savePreferences}=require('./preferences.cjs');
// GPU settings must be applied before Electron's ready event. Acquire the
// single-instance lock first so a second launch cannot modify startup recovery.
const {modes,supportedBackend,applyBackend,startupGuard,activeBackend,detectWindowsAdapters,automaticBackend,startupSelection,gpuIdentity,featureLabel,renderingSummary}=require('./graphics.cjs');
// Explicitly isolate application settings, browser storage and single-instance lock
// from the standalone Ad Overlay Studio, even when running from source.
app.setName('Overlay Studio');
const suiteProfile=path.join(app.getPath('appData'),'Twitch Overlay');
mkdirSync(suiteProfile,{recursive:true});
app.setPath('userData',suiteProfile);
app.setPath('sessionData',suiteProfile);
const ownsInstance=app.requestSingleInstanceLock();
let studioPrefs=loadPreferences(app.getPath('userData'));
const guard=startupGuard(app.getPath('userData'));
const safeGraphics=process.argv.includes('--studio-safe-graphics');
const requestedAtStartup=studioPrefs.graphicsBackend;
const adapters=ownsInstance&&requestedAtStartup==='auto'&&!safeGraphics?detectWindowsAdapters():[];
const autoPreferred=automaticBackend(adapters,process.platform);
const unfinishedBackend=guard.read();
let startupBackend=startupSelection(requestedAtStartup,unfinishedBackend,process.platform,safeGraphics,adapters,studioPrefs.autoGraphicsFallback);
let startupPreference=requestedAtStartup;
let recoveryMessage='',startupTimer=null,startupStable=false,startupGPUFailure=false;
if(ownsInstance){
 if(requestedAtStartup==='auto'&&!safeGraphics){
  if(autoPreferred==='vulkan'&&startupBackend!=='vulkan'){
   recoveryMessage='Automatic graphics recovery: using '+startupBackend+' instead of Vulkan.';
   studioPrefs=normalizePreferences({...studioPrefs,autoGraphicsFallback:startupBackend});
   try{savePreferences(app.getPath('userData'),studioPrefs)}catch{}
  }
 }else if(startupBackend!==requestedAtStartup){
  recoveryMessage=safeGraphics?'Safe graphics launch: software rendering.':'Previous graphics startup did not complete or the backend is unsupported. Using '+startupBackend+' instead.';
  studioPrefs=normalizePreferences({...studioPrefs,graphicsBackend:startupBackend});startupPreference=studioPrefs.graphicsBackend;
  try{savePreferences(app.getPath('userData'),studioPrefs)}catch{}
 }
 if(startupBackend!=='auto'&&startupBackend!=='software'&&!guard.begin(startupBackend)){
  startupBackend='software';
  recoveryMessage='Could not write graphics startup protection. Using software rendering for this launch.';
 }else if(startupBackend==='auto'||startupBackend==='software')guard.clear();
 applyBackend(app,startupBackend);
}
const publicPrefs=()=>({scale:studioPrefs.scale,rememberWindow:studioPrefs.rememberWindow,showFullscreenClock:studioPrefs.showFullscreenClock,hardwareAcceleration:studioPrefs.hardwareAcceleration,graphicsBackend:studioPrefs.graphicsBackend,activeRequest:startupBackend,recoveryMessage,platform:process.platform,restartRequired:studioPrefs.graphicsBackend!==startupPreference});
let restarting=false;
const persistPrefs=()=>savePreferences(app.getPath('userData'),studioPrefs);
const {installedFonts}=require('./font-catalog.cjs');
const ROOT=path.join(__dirname,'..'),PAGE=pathToFileURL(path.join(ROOT,'Setup.html')).href;
let win,store,checking=false,downloading=false,ready=false,installing=false,changingChannel=false;
const {closeForUpdate}=require('./update-install.cjs');
let updateChannel=installedChannel(app.getVersion()),installingCLI=false;
const channelFile=()=>path.join(app.getPath('userData'),'update-channel.json');
async function loadChannel(){try{const v=JSON.parse(await fs.readFile(channelFile(),'utf8'));if(validChannel(v))updateChannel=v}catch{}}
let status={kind:'idle',message:'Check GitHub for updates.'};
const publish=s=>{status={...s,channel:updateChannel};if(win&&!win.isDestroyed())win.webContents.send('studio:update',status)};
const safeError=()=>{if(installing){installing=false;ready=false;if(!win||win.isDestroyed())createWindow();}publish({kind:'error',message:'Could not complete the desktop update. Try again later or open GitHub Releases.'})};
function allowedLink(raw){try{const u=new URL(raw);return u.protocol==='https:'&&['github.com','www.twitch.tv','twitch.tv','dev.twitch.tv','streamlabs.com'].includes(u.hostname)&&!u.username&&!u.password}catch{return false}}
function handler(name,fn){ipcMain.handle('studio:'+name,async(e,...args)=>{
 if(!win||e.sender!==win.webContents||e.senderFrame!==win.webContents.mainFrame||e.senderFrame.url!==PAGE)throw Error('Untrusted renderer.');
 return fn(...args)
})}
function stagedIntegrity(){return updateChannel==='nightly'&&nightlyDownload?{algorithm:'SHA-256',value:nightlyDownload.sha256}:releaseIntegrity}
function publishReady(message='Update downloaded. Click Close & update when ready.'){
 ready=true;publish({kind:'ready',version:stagedVersion,message,integrity:stagedIntegrity()});
}
async function downloadSelected(){
 const version=updateChannel==='nightly'?'nightly.'+nightlyCandidate?.number:releaseCandidate?.version;
 downloading=true;publish({kind:'downloading',version,percent:0,message:'Downloading update…'});
 try{
  if(updateChannel==='nightly'){
   publish({kind:'downloading',version,message:'Downloading nightly artifact…'});
   nightlyDownload=await nightly.replaceNightly(nightlyCandidate,nightlyDownload);
   stagedVersion='nightly.'+nightlyDownload.run.number;publishReady();
  }else{
   // electron-updater validates and manages its pending cache. Never invoke
   // installation using an old downloaded event after changing the feed.
   if(!releaseCandidate||releaseCandidate.version!==expectedReleaseVersion)throw Error('Release manifest does not match the selected version.');
   ready=false;stagedVersion=null;releaseFile=null;releaseIntegrity=null;
   const expected=releaseChecksum(releaseCandidate);
   const files=await autoUpdater.downloadUpdate();
   const name='Twitch_Overlay_Setup_'+version+'.exe';
   const file=Array.isArray(files)?files.find(p=>path.basename(p)===name):null;
   releaseIntegrity=await verifyRelease(file,expected);releaseFile=file;stagedVersion=version;publishReady();
  }
 }catch{
  if(updateChannel==='nightly'&&nightlyDownload)publishReady('Could not replace the staged update. Check again to retry.');
  else safeError();
 }finally{downloading=false}
 return status;
}
async function checkForUpdates(){
 if(!app.isPackaged||process.platform!=='win32'){publish({kind:'unavailable',message:'Automatic installation is available in the packaged Windows edition.'});return status}
 if(checking||downloading||installing||restarting||changingChannel||installingCLI)return status;
 checking=true;lastCheckVerified=false;const wasReady=ready;
 if(!wasReady)publish({kind:'checking',message:'Checking GitHub…'});
 try{
  if(updateChannel==='nightly'){
   const dependency=await nightly.prerequisites();
   if(dependency!=='ready'){
    if(wasReady)publishReady('Nightly staged; GitHub CLI is not ready for another check.');
    else publish({kind:'nightly-setup',dependency,message:dependency==='missing'?'Nightly requires GitHub CLI (gh). Install it, then sign in to GitHub.':'Sign in with gh auth login in a terminal, then check again.'});
    return status;
   }
   await nightly.cleanNightlyCache(nightlyDownload?.dir);
   const found=await nightly.findNightly(app.getVersion());
   nightlyCandidate=found;
   if(wasReady){
    if(found&&found.number>nightlyDownload.run.number){await downloadSelected()}
    else if(found&&found.id===nightlyDownload.run.id)publishReady();
    else{ready=false;stagedVersion=null;nightlyDownload=null;await nightly.cleanNightlyCache();publish(found?{kind:'available',message:'Nightly artifact changed. Download the selected build again.',version:'nightly.'+found.number}:{kind:'current',message:'The staged nightly is no longer available. Check again for a new build.'})}
   }else{nightlyCandidate=found;publish(found?{kind:'available',message:'Update available.',version:'nightly.'+found.number}:{kind:'current',message:'Nightly is up to date.'})}
  }else{
   const feed=await feedFor(updateChannel);
   if(!feed){ready=false;stagedVersion=null;expectedReleaseVersion=null;releaseCandidate=null;publish({kind:'current',message:'No desktop releases on this channel yet.'});return status}
   releaseCandidate=null;expectedReleaseVersion=expectedFeedVersion(feed);if(!expectedReleaseVersion)throw Error('Invalid release feed.');autoUpdater.setFeedURL(feed);autoUpdater.channel='latest';autoUpdater.allowDowngrade=channelAllowsDowngrade(app.getVersion(),updateChannel);autoUpdater.allowPrerelease=updateChannel==='ptr';
   const result=await autoUpdater.checkForUpdates();
   if(result?.updateInfo?.version&&result.updateInfo.version!==expectedReleaseVersion)throw Error('Release manifest version mismatch.');
   if(result?.updateInfo?.version===expectedReleaseVersion)releaseCandidate=result.updateInfo;
   if(wasReady){
    if(releaseCandidate&&releaseCandidate.version!==stagedVersion)await downloadSelected();
    else if(stagedVersion===expectedReleaseVersion)publishReady();
    else{ready=false;stagedVersion=null;publish({kind:'current',message:'The staged release is no longer available.'})}
   }
  }
  lastCheckVerified=true;
 }catch{
  if(wasReady&&ready)publishReady('Could not verify the staged update. Check again to retry.');
  else if(updateChannel==='nightly')publish({kind:'error',message:'Could not check Nightly. Verify GitHub CLI authentication and try again.'});
  else safeError();
 }finally{checking=false}
 return status;
}
// The renderer keeps its existing startup check; this timer only runs while
// the main Studio window exists, even if it is minimized.
const updatePoll=createUpdatePoll(checkForUpdates,{canCheck:()=>app.isPackaged&&process.platform==='win32'&&!!win&&!win.isDestroyed()&&!checking&&!downloading&&!installing&&!restarting&&!changingChannel&&!installingCLI});
function register(){
 handler('version',()=>app.getVersion());
 handler('font-families',installedFonts);
 handler('preferences-get',publicPrefs);
 handler('fullscreen',()=>!!win?.isFullScreen());
 handler('preferences-set',value=>{
  const changingGraphics=modes.includes(value?.graphicsBackend)&&value.graphicsBackend!==studioPrefs.graphicsBackend;
  const next=normalizePreferences({...studioPrefs,autoGraphicsFallback:changingGraphics?null:studioPrefs.autoGraphicsFallback,scale:value?.scale,rememberWindow:value?.rememberWindow,showFullscreenClock:typeof value?.showFullscreenClock==='boolean'?value.showFullscreenClock:studioPrefs.showFullscreenClock,graphicsBackend:modes.includes(value?.graphicsBackend)?supportedBackend(value.graphicsBackend,process.platform):studioPrefs.graphicsBackend});
  if(!next.rememberWindow){next.bounds=null;next.maximized=false}
  const previous=studioPrefs;studioPrefs=next;
  try{persistPrefs()}catch(e){studioPrefs=previous;throw e}
  win.webContents.setZoomFactor(studioPrefs.scale);
  return publicPrefs();
 });
 handler('graphics-info',async()=>{
  const features=app.getGPUFeatureStatus();
  let info={};try{info=await app.getGPUInfo('complete')}catch{}
  const attributes=info.auxAttributes||{};
  const gpu=(info.gpuDevice||[]).find(g=>g.active)||(info.gpuDevice||[])[0]||{};
  const glRenderer=String(attributes.glRenderer||'');
  const active=activeBackend(glRenderer),enabled=app.isHardwareAccelerationEnabled();
  const identity=gpuIdentity(gpu,glRenderer,adapters.length===1?adapters[0]:{});
  return {requested:startupBackend,preference:startupPreference,gpuName:identity.name,gpuVendor:identity.vendor,active,recoveryMessage,enabled,summary:renderingSummary(enabled,active,features),renderer:String(glRenderer||gpu.deviceString||'Not reported').slice(0,500),driver:String(gpu.driverVersion||attributes.driverVersion||'Not reported').slice(0,120),compositing:featureLabel(features.gpu_compositing),webgl:featureLabel(features.webgl),rasterization:featureLabel(features.rasterization),electron:process.versions.electron};
 });
 handler('restart',()=>{
  if(picking||restarting||installing||checking||downloading||changingChannel||installingCLI)throw Error('Finish the current update or operation before restarting.');
  restarting=true;
  setImmediate(async()=>{
   try{if(picking)throw Error("File operation in progress");await closeForUpdate([win,...BrowserWindow.getAllWindows().filter(w=>w!==win)]);app.relaunch({args:process.argv.slice(1).filter(arg=>arg!=='--studio-safe-graphics')});app.quit()}
   catch{restarting=false;if(!win||win.isDestroyed())createWindow();else win.webContents.send('studio:restart-cancelled')}
  });
  return true;
 });
 handler('confirm-exit',()=>{const target=win;setImmediate(()=>{if(target&&!target.isDestroyed())target.confirmStudioExit()});return true});
 handler('pick',async(kind,start,name)=>{
  if(picking)return null;
  picking=true;
  try{
   if(!['open','save','directory'].includes(kind))throw Error('Invalid picker.');
   let base=app.getPath('documents');
   if(start){try{const e=store.get(start);base=e.kind==='directory'?e.path:path.dirname(e.path)}catch{}}
   if(kind==='save'){
    const chosen=await dialog.showSaveDialog(win,{title:'Save Twitch ad marquee',defaultPath:path.join(base,assertName(name||'Twitch Ad Marquee.html')),filters:[{name:'HTML',extensions:['html','htm']}]});
    if(chosen.canceled||!chosen.filePath)return null;
    let p=chosen.filePath;if(!/\.html?$/i.test(p))p+='.html';
    const d=await store.remember(p,'file');try{await store.read(d.id)}catch(e){if(e.code!=='ENOENT')throw e;await fs.writeFile(p,'',{flag:'wx',mode:0o600})}return d
   }
   const chosen=await dialog.showOpenDialog(win,{title:kind==='directory'?'Choose project folder':'Link existing marquee',defaultPath:base,properties:[kind==='directory'?'openDirectory':'openFile',...(kind==='directory'?['createDirectory']:[])],...(kind==='open'?{filters:[{name:'HTML',extensions:['html','htm']}]}:{})});
   if(chosen.canceled||!chosen.filePaths.length)return null;
   const p=chosen.filePaths[0];await store.stat(p);return store.remember(p,kind==='directory'?'directory':'file')
  }finally{picking=false}
 });
 handler('default-folder',async()=>{const folder=path.join(app.getPath('documents'),'Twitch Overlay');await fs.mkdir(folder,{recursive:true});return store.remember(folder,'directory')});
 handler('copy-marquee',async id=>{
  const original=store.get(id,'file'),{text}=await store.read(id);
  if(!isMarquee(text))throw Error('Select a generated ad marquee HTML file.');
  const folder=path.join(app.getPath('documents'),'Twitch Overlay');
  await fs.mkdir(folder,{recursive:true});
  const stem=path.basename(original.path,path.extname(original.path)).slice(0,100);
  for(let i=1;i<=100;i++){
   const name=assertName(stem+' - Suite copy'+(i===1?'':' '+i)+'.html'),dest=path.join(folder,name);
   try{await fs.writeFile(dest,text,{flag:'wx',mode:0o600})}
   catch(e){if(e.code==='EEXIST')continue;throw e}
   return store.remember(dest,'file');
  }
  throw Error('Too many copies. Rename or move an existing copy and retry.');
 });
 handler('recovery',require('./recovery.cjs')(app.getPath('userData'),visualLimit));
 let picking=false,lastFolder,mediaFolder;
 const types={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',svg:'image/svg+xml',webp:'image/webp',gif:'image/gif',avif:'image/avif',bmp:'image/bmp',mp4:'video/mp4',webm:'video/webm'};
 function rememberDesign(file,hash=null,id=randomUUID()){
  savedSuiteFiles.delete(id);savedSuiteFiles.set(id,{path:file,hash});
  if(savedSuiteFiles.size>64)savedSuiteFiles.delete(savedSuiteFiles.keys().next().value);
  return id;
 }
 handler('workspace-archive',async text=>{
  if(picking)return null;
  picking=true;
  const filters=[{name:'Overlay Studio project',extensions:['osproj']}],max=128*1024*1024;
  try{
   if(text===undefined){
    const result=await dialog.showOpenDialog(win,{title:'Restore visual project',filters,properties:['openFile']});
    if(result.canceled)return null;
    const file=result.filePaths[0];
    if(!file.toLowerCase().endsWith('.osproj'))throw Error('Choose a project up to 128 MiB.');
    return (await store.readPath(file,max)).bytes.toString('utf8');
   }
   if(typeof text!=='string'||Buffer.byteLength(text)>max)throw Error('Invalid project size.');
   const result=await dialog.showSaveDialog(win,{title:'Back up visual project',filters,defaultPath:'Overlay Studio.osproj'});
   if(result.canceled)return null;
   const file=result.filePath;
   if(!file.toLowerCase().endsWith('.osproj'))throw Error('Use an .osproj filename.');
   const temp=file+'.'+randomUUID()+'.tmp';
   try{await fs.writeFile(temp,text,{flag:'wx'});await fs.rename(temp,file)}
   finally{await fs.rm(temp,{force:true})}
   return true;
  }finally{picking=false}
 });
 handler('suite-open',async(media,folderId,multiple=false)=>{
  if(picking)return null;
  picking=true;
  try{
   const folder=(media&&mediaFolder)||(folderId&&store.get(folderId,'directory').path)||lastFolder||app.getPath('documents');
   const chosen=await dialog.showOpenDialog(win,{title:media?'Import media':'Open design',defaultPath:folder,properties:media&&multiple?['openFile','multiSelections']:['openFile'],
    filters:[{name:media?'Artwork and video':'Editable HTML, SVG, OpenRaster or PSD',extensions:media?Object.keys(types):['html','htm','svg','ora','psd']}]});
   if(chosen.canceled||!chosen.filePaths?.length)return null;
   const paths=media&&multiple?chosen.filePaths:chosen.filePaths.slice(0,1);
   if(paths.length>100)throw Error('Select up to 100 files.');
   const items=[];
   let total=0;
   for(const file of paths){
    const ext=path.extname(file).slice(1).toLowerCase();
    if(media?!Object.hasOwn(types,ext):!['html','htm','svg','ora','psd'].includes(ext))throw Error('Unsupported file type.');
    const {bytes}=await store.readPath(file,visualLimit-total);
    total+=bytes.length;
    if(!media&&!['ora','psd'].includes(ext)&&isMarquee(bytes.toString('utf8')))throw Error('Open linked marquees from Ads to preserve pairing.');
    items.push({name:path.basename(file),type:media?types[ext]:'text/html',bytes:new Uint8Array(bytes),id:media||['svg','ora','psd'].includes(ext)?null:rememberDesign(file,fingerprint(bytes))});
   }
   if(media)mediaFolder=path.dirname(paths[0]);else lastFolder=path.dirname(paths[0]);
   return items.length===1?items[0]:items;
  }finally{picking=false}
 });
 handler('suite-export',async(name,html,format='html',outputSize=null,folderId=null,existingId=null)=>{
  if(picking)return null;
  picking=true;
  try{
   checkSize(html);
   if(!isClip(format)&&!['html','png','webp','jpg'].includes(format))throw Error('Unsupported format.');
   const raster=format!=='html';
   if(raster&&!visual(html))throw Error('Image export requires a visual overlay project.');
   const size=outputSize?dimensions(outputSize):null;
   if(raster&&!size)throw Error('Choose an image resolution.');
   const safe=assertDesignName((name||'Overlay Studio.html').replace(/\.(html?|png|webp)$/i,'')+'.'+format,format);
   const folder=folderId?store.get(folderId,'directory').path:lastFolder||path.join(app.getPath('documents'),'Twitch Overlay');
   if(folderId){if(!(await store.stat(folder)).isDirectory())throw Error('Choose an available project folder.')}
   else await fs.mkdir(folder,{recursive:true});
   const existing=format==='html'&&existingId?savedSuiteFiles.get(existingId):null;
   if(existingId&&format==='html'&&!existing?.hash)throw Error('Saved design reference expired. Reopen the file or Save As.');
   const chosen=existing?{filePath:existing.path}:await dialog.showSaveDialog(win,{title:raster?'Export media':'Save design',defaultPath:path.join(folder,safe),filters:[{name:format.toUpperCase(),extensions:format==='html'?['html','htm']:[format]}]});
   if(chosen.canceled||!chosen.filePath)return null;
   const ext=path.extname(chosen.filePath).toLowerCase();
   const output=(format==='html'?['.html','.htm'].includes(ext):ext==='.'+format)?chosen.filePath:chosen.filePath+'.'+format;
   assertDesignName(path.basename(output),format);
   let saved;
   if(isClip(format)){
    try{await fs.lstat(output);throw Error('Media already exists. Choose a new filename.')}catch(e){if(e.code!=='ENOENT')throw e}
    await renderRaster(html,{...size,fps:outputSize.fps,seconds:outputSize.seconds},format,{BrowserWindow,session},output);
    saved=true;
   }else if(raster){
    const image=await renderRaster(html,size,format,{BrowserWindow,session});
    // Do not overwrite an unrelated file when exporting a still image.
    try{await fs.writeFile(output,image,{flag:'wx',mode:0o600});saved=true}catch(e){if(e.code==='EEXIST')throw Error('Image already exists. Choose a new filename.');throw e}
   }else saved=await writeOverlay(output,html,async()=>{
    const r=await dialog.showMessageBox(win,{type:'warning',buttons:['Cancel','Replace visual overlay'],defaultId:0,cancelId:0,message:'Replace '+path.basename(output)+'?',detail:'This updates the existing editable HTML file with the current design and output settings. Only Overlay Studio visual exports can be replaced.'});
    return r.response===1;
   },existing?.hash??null);
   if(!saved)return null;
   lastFolder=path.dirname(output);
   const id=rememberDesign(output,format==='html'?fingerprint(html):null,existing?existingId:undefined);
   return {id,name:path.basename(output),kind:format,...(size||{})};
  }finally{picking=false}
 });
 handler('design-path',id=>savedSuiteFiles.get(id)?.path||null);
 handler('reveal-overlay',id=>{const file=savedSuiteFiles.get(id)?.path;if(file)shell.showItemInFolder(file)});
 ipcMain.on('studio:drag-overlay',(event,id)=>{
  if(!win||event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame||event.senderFrame.url!==PAGE)return;
  const file=savedSuiteFiles.get(id)?.path;if(!file)return;
  try{
   const pixels=Buffer.alloc(32*32*4);for(let y=0;y<32;y++)for(let x=0;x<32;x++){const i=(y*32+x)*4,edge=x<3||x>28||y<3||y>28;pixels[i]=edge?214:56;pixels[i+1]=edge?241:52;pixels[i+2]=edge?133:48;pixels[i+3]=255}const icon=nativeImage.createFromBitmap(pixels,{width:32,height:32});
   event.sender.startDrag({file,icon});
  }catch{}
 });
 handler('read-design',async id=>{
  const {path:file}=store.get(id,'file');
  const {bytes,lastModified}=await store.readPath(file,visualLimit),text=bytes.toString('utf8');
  if(!visual(text))throw Error('Select a saved visual design. Open linked messages in Settings.');
  return {text,lastModified,id:rememberDesign(file,fingerprint(bytes))};
 });
 handler('read',id=>store.read(id));handler('write',(id,t,expected)=>store.write(id,t,expected));
 handler('child',(id,n,c)=>store.child(id,n,c===true));handler('list',id=>store.list(id));
 handler('same',(a,b)=>store.same(a,b));handler('relative',(a,b)=>store.relative(a,b));
 handler('verify-installation',async()=>{
  const version=app.getVersion();
  if(!app.isPackaged||process.platform!=='win32')return {kind:'unavailable',version};
  try{
   const manifest=installedChannel(version)==='nightly'?await fetchNightlyManifest(version,nightly.gh):await fetchReleaseManifest(version);
   return manifest?await verifyInstalled(path.dirname(process.execPath),version,manifest):{kind:'unavailable',version};
  }catch{return {kind:'error',version}}
 });
 handler('update-status',()=>({...status,channel:updateChannel}));
 handler('update-channel',async channel=>{
  if(!validChannel(channel))throw Error('Invalid update channel.');
  if(channel===updateChannel)return updateChannel;
  if(checking||downloading||installing||changingChannel||installingCLI||restarting)throw Error('Finish the current update operation first.');
  changingChannel=true;
  try{
   await fs.writeFile(channelFile(),JSON.stringify(channel),{mode:0o600});updateChannel=channel;ready=false;lastCheckVerified=false;nightlyCandidate=null;nightlyDownload=null;releaseCandidate=null;expectedReleaseVersion=null;stagedVersion=null;releaseFile=null;releaseIntegrity=null;
   await nightly.cleanNightlyCache();
   publish({kind:'idle',message:'Update channel changed.'});return updateChannel;
  }finally{changingChannel=false}
 });
 handler('install-github-cli',async()=>{
  if(process.platform!=='win32'||updateChannel!=='nightly'||installingCLI||checking||downloading||installing||restarting||ready||changingChannel||status.dependency!=='missing')throw Error('GitHub CLI setup unavailable.');
  installingCLI=true;
  try{
   const choice=await dialog.showMessageBox(win,{type:'question',buttons:['Install GitHub CLI','Cancel'],defaultId:1,cancelId:1,message:'Install GitHub CLI (gh) using Windows Package Manager?',detail:'This installs the official GitHub CLI package and accepts its package/source agreements. You still sign in yourself. Studio does not receive your GitHub credentials.'});
   if(choice.response!==0)return false;
   publish({kind:'nightly-setup',dependency:'installing',message:'Installing GitHub CLI with WinGet…'});await nightly.installCLI();return true
  }catch{publish({kind:'nightly-setup',dependency:'missing',message:'WinGet could not install GitHub CLI. Use the official installation guide or try again.'});return false}
  finally{installingCLI=false}
 });
 handler('update-check',checkForUpdates);
 handler('update-download',async()=>{if(status.kind!=='available'||checking||downloading||ready||installing||changingChannel||restarting||installingCLI)return status;return downloadSelected()});
 handler('update-install',async()=>{
  if(!ready||picking||checking||downloading||installing||restarting||changingChannel||installingCLI)throw Error('No downloaded update available or update check in progress.');
  // Refresh immediately before installation as well as on the regular poll.
  // Never close Studio while a newer installer is still downloading.
  await checkForUpdates();
  if(!ready||picking||checking||downloading||installing||restarting||changingChannel||installingCLI)throw Error('Update not ready. Check for updates and retry.');
  if(!canInstallStaged({channel:updateChannel,verified:lastCheckVerified,stagedVersion,expectedReleaseVersion,nightlyDownload,nightlyCandidate}))throw Error('Staged update could not be verified. Check again to retry.');
  // Lock the selected channel and installer before asynchronous file verification.
  installing=true;
  if(updateChannel!=='nightly'){
   try{releaseIntegrity=await verifyRelease(releaseFile,releaseChecksum(releaseCandidate))}catch{ready=false;releaseFile=null;releaseIntegrity=null;safeError();throw Error('Installer verification failed. Download the update again.')}
  }
  // A dialog can start while the staged installer is being hashed. Do not close it.
  if(picking){installing=false;publishReady('Finish the current save or import, then retry.');throw Error('A file operation is in progress.')}
  const version=status.version;
  publish({kind:'installing',version,integrity:stagedIntegrity(),message:'Closing Studio. The Windows installer will show installation progress.'});
  // Let IPC acknowledge the click before destroying its renderer.
  setImmediate(async()=>{
   try{
    if(picking)throw Error("File operation in progress");
    await closeForUpdate([win,...BrowserWindow.getAllWindows().filter(w=>w!==win)]);
    if(updateChannel==='nightly'){await nightly.installNightly(nightlyDownload,path.dirname(process.execPath));app.quit()}
    else autoUpdater.quitAndInstall(false,true);
   }catch{
    installing=false;
    if(!win||win.isDestroyed())createWindow();
    publish({kind:'ready',version,integrity:stagedIntegrity(),message:'Studio could not close. Save any changes and click Close & update again.'});
   }
  });
  return true;
 });
}
function configureUpdater(){
 autoUpdater.autoDownload=false;autoUpdater.autoInstallOnAppQuit=false;autoUpdater.allowPrerelease=false;autoUpdater.allowDowngrade=false;
 autoUpdater.on('update-available',info=>{if(updateChannel==='nightly'||info.version!==expectedReleaseVersion)return;releaseCandidate=info;if(!ready)publish({kind:'available',version:info.version,message:'Update available.'})});
 autoUpdater.on('update-not-available',()=>{if(!ready)publish({kind:'current',message:'Studio is up to date.'})});
 autoUpdater.on('download-progress',p=>publish({kind:'downloading',version:releaseCandidate?.version,percent:Math.round(p.percent),message:'Downloading update… '+Math.round(p.percent)+'%'}));
 // The awaited download result is independently hashed before publishing Ready.
 autoUpdater.on('error',()=>{if(!checking&&!downloading)safeError()});
}
const {installCloseGate}=require('./close-gate.cjs');
function createWindow(){
 win=new BrowserWindow({width:1260,height:920,...restoreBounds(studioPrefs,screen.getAllDisplays()),minWidth:770,minHeight:620,title:'Overlay Studio',backgroundColor:'#161321',autoHideMenuBar:false,webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true}});
 const send=command=>{if(win&&!win.isDestroyed())win.webContents.send('studio:command',command)};
 Menu.setApplicationMenu(Menu.buildFromTemplate(buildStudioMenu(send,()=>win?.close())));
 installZoom(win.webContents,send);
 for(const event of ['enter-full-screen','leave-full-screen'])win.on(event,()=>{if(!win.isDestroyed())win.webContents.send('studio:fullscreen',win.isFullScreen())});
 win.webContents.setZoomFactor(studioPrefs.scale);
 win.webContents.on('did-finish-load',()=>{
  if(win&&!win.isDestroyed())win.webContents.setZoomFactor(studioPrefs.scale);
  if(!startupStable&&!startupTimer)startupTimer=setTimeout(()=>{
   startupTimer=null;
   if(startupGPUFailure)return;
   startupStable=true;guard.clear();
  },15000);
 });
 if(studioPrefs.rememberWindow&&studioPrefs.maximized)win.maximize();
 win.on('close',()=>{
  if(!studioPrefs.rememberWindow)return;
  studioPrefs=normalizePreferences({...studioPrefs,bounds:win.getNormalBounds(),maximized:win.isMaximized()});
  try{persistPrefs()}catch{}
 });
 installCloseGate(win,()=>installing||restarting);
 win.webContents.on('will-frame-navigate',(e,details)=>{if(details?.isMainFrame===false&&details.url!=='about:srcdoc')e.preventDefault()});
 win.webContents.on('will-navigate',(e,u)=>{if(u!==PAGE){e.preventDefault();if(allowedLink(u))void shell.openExternal(u)}});
 win.webContents.setWindowOpenHandler(({url})=>{if(url==='about:blank'||url===''){return {action:'allow',overrideBrowserWindowOptions:{autoHideMenuBar:true,webPreferences:{contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true}}}}if(allowedLink(url))void shell.openExternal(url);return {action:'deny'}});
 win.webContents.on('did-create-window',child=>{child.webContents.on('will-navigate',e=>e.preventDefault());child.webContents.setWindowOpenHandler(()=>({action:'deny'}))});
 win.webContents.on('will-prevent-unload',e=>{if(installing||restarting)return;const choice=dialog.showMessageBoxSync(win,{type:'warning',buttons:['Keep editing','Discard unsaved changes'],defaultId:0,cancelId:0,message:'There are unsaved overlay changes.'});if(choice===1)e.preventDefault()});
 win.on('closed',()=>{updatePoll.stop();win=null});
 win.loadFile(path.join(ROOT,'Setup.html'));
 if(app.isPackaged&&process.platform==='win32')updatePoll.start();
}
if(!ownsInstance)app.quit();else{
 app.on('child-process-gone',(_event,details)=>{
  if(details.type==='GPU'&&!['clean-exit','normal-exit'].includes(details.reason)&&!startupStable&&startupBackend!=='auto'&&startupBackend!=='software'){
   startupGPUFailure=true;
   recoveryMessage='Graphics process failed during startup. The next launch will try a safer backend.';
  }
 });
 // A normal quit is not a crash, unless GPU startup itself failed.
 app.on('will-quit',()=>{if(!startupGPUFailure)guard.clear();if(startupTimer)clearTimeout(startupTimer)});

 app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});
 app.whenReady().then(async()=>{
  app.setAppUserModelId('io.github.jamieelee.twitchoverlay');
  session.defaultSession.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
  store=new FileStore(app.getPath('userData'));await store.init();await loadChannel();await nightly.cleanNightlyCache();register();configureUpdater();createWindow();
 }).catch(()=>{dialog.showErrorBox('Overlay Studio','Unable to start Studio.');app.quit()});
 app.on('window-all-closed',()=>{if(!installing&&!restarting)app.quit()});
}
