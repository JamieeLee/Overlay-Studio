// File System Access grants access to handles, not absolute paths. Keep the
// approved directory separately and only infer a path when explicitly identified.
let marqueeFolder=null, folderBesideStudio=false;
const DEFAULT_MARQUEE='Twitch Ad Marquee.html';
function siblingURL(name){return location.protocol==='file:'?new URL(encodeURIComponent(name),location.href).href:''}
async function folderRecord(){try{const r=await projectRecord('readonly',undefined,'folder');if(r?.handle){marqueeFolder=r.handle;folderBesideStudio=!!r.beside}else if(window.desktopHandles){marqueeFolder=await window.desktopHandles.defaultFolder();folderBesideStudio=false}}catch{}}
async function rememberFolder(handle,beside){marqueeFolder=handle;folderBesideStudio=beside;try{await projectRecord('readwrite',{handle,beside},'folder')}catch{}}
function setKnownPath(path){el('dragPath').value=path||'';storeProjectPrefs();updateDrag()}
async function folderContains(handle){if(!marqueeFolder||!handle)return false;try{const relative=await marqueeFolder.resolve(handle);return relative?.length===1}catch{return false}}
async function inferLinkedPath(handle){if(handle?.desktopRef?.path){setKnownPath(handle.desktopRef.path);return}if(folderBesideStudio&&await folderContains(handle))setKnownPath(siblingURL(handle.name))}
async function discoverMarquee(ask=false){
 if(!marqueeFolder)await folderRecord();if(!marqueeFolder)return false;
 try{
  if(await marqueeFolder.queryPermission({mode:'read'})!=='granted'&&(!ask||await marqueeFolder.requestPermission({mode:'read'})!=='granted'))return false;
  const preferred=[...new Set([rememberedPairing()?.name,DEFAULT_MARQUEE,'Twitch_Ad_Source.html'].filter(Boolean))];
  const candidates=[];
  for(const name of preferred){try{const h=await marqueeFolder.getFileHandle(name);const f=await h.getFile();if(f.size<=MAX_MARQUEE_BYTES){parseSource(await f.text());candidates.push(h)}}catch{}}
  // If there is no conventional name, search the approved folder only, not subfolders.
  if(!candidates.length){let checked=0;for await(const h of marqueeFolder.values()){if(h.kind!=='file'||! /\.html?$/i.test(h.name)||++checked>100)continue;try{const f=await h.getFile();if(f.size<=MAX_MARQUEE_BYTES){parseSource(await f.text());candidates.push(h)}}catch{}}}
  const remembered=preferred[0]===rememberedPairing()?.name?candidates.find(h=>h.name===preferred[0]):null;
  const match=remembered||(candidates.length===1?candidates[0]:null);
  if(!match){projectStatus(candidates.length?'Multiple marquees found. Choose the intended HTML.':'No existing marquee found. Create & save a marquee, or connect Twitch when ready.');return false}
  const prior=linkedHandle||rememberedHandle;let same=false;try{same=!!prior&&await match.isSameEntry(prior)}catch{}
  await readSource(await match.getFile(),match);if(!same)setKnownPath("");await inferLinkedPath(match);return true;
 }catch(e){projectStatus('Folder search unavailable. Use Import existing marquee.');return false}
}
// Obtain browser permission while the pairing button's user gesture is still active.
async function prepareFirstMarqueeFolder(){
 if(window.desktopHandles){
  if(!marqueeFolder)marqueeFolder=await window.desktopHandles.defaultFolder();
  return !!marqueeFolder;
 }
 if(marqueeFolder){
  if(await marqueeFolder.queryPermission({mode:'readwrite'})==='granted')return true;
  return await marqueeFolder.requestPermission({mode:'readwrite'})==='granted';
 }
 if(!window.showDirectoryPicker)return false;
 const h=await window.showDirectoryPicker({id:'marquee-files',mode:'readwrite'});
 // File System Access does not expose an absolute path. Never infer one without confirmation.
 const beside=location.protocol==='file:'&&confirm('Did you select the folder containing Setup.html? This enables automatic drag-and-drop.');
 await rememberFolder(h,beside);
 return await h.queryPermission({mode:'readwrite'})==='granted';
}
async function createFreshMarqueeHandle(){
 if(!marqueeFolder||await marqueeFolder.queryPermission({mode:'readwrite'})!=='granted')return null;
 // Refuse to replace an existing file, including an unrelated or older pairing.
 try{await marqueeFolder.getFileHandle(DEFAULT_MARQUEE);throw Error('A marquee file already exists in this folder. Use Import existing marquee to keep its pairing, or choose another folder.');}
 catch(e){if(e.name!=='NotFoundError')throw e;}
 return marqueeFolder.getFileHandle(DEFAULT_MARQUEE,{create:true});
}
async function chooseMarqueeFolder(){
 if(!window.showDirectoryPicker){projectStatus('Folder access is not supported. Use Link existing HTML.');return}
 if(dirtyProject()&&!confirm('Search another folder and discard unsaved edits?'))return;
 try{const options={id:'marquee-files',mode:'readwrite'};if(marqueeFolder)options.startIn=marqueeFolder;else if(linkedHandle||rememberedHandle)options.startIn=linkedHandle||rememberedHandle;
 const h=await showDirectoryPicker(options);
 const beside=!window.desktopHandles&&location.protocol==='file:'&&confirm('Is this the folder containing the Setup.html you are running now? This lets Studio prepare the drag-and-drop path automatically.');
 await rememberFolder(h,beside);if(linkedHandle&&await folderContains(linkedHandle)){await inferLinkedPath(linkedHandle);projectStatus('Marquee folder remembered.');return}
 await discoverMarquee(true);
 }catch(e){if(e.name!=='AbortError')projectStatus('Folder access unavailable. '+e.message)}
}

