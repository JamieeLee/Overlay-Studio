'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {FileStore,isMarquee,assertName}=require('../desktop/file-store.cjs');
(async()=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-test-'));
 try{
  const store=new FileStore(path.join(tmp,'state'));await store.init();
  const folder=await store.remember(tmp,'directory');
  assert.throws(()=>assertName('../other.html'));assert.throws(()=>assertName('CON.html'));assert.throws(()=>assertName('x.exe'));
  const src='const ticket='+JSON.stringify({id:'11111111-1111-1111-1111-111111111111',client:'dummy',device:'',channel:'demo'})+';\nconst CONFIG='+JSON.stringify({message:'ADS IN PROGRESS',seconds:50})+';';
  assert(isMarquee(src));assert(!isMarquee('<html>unrelated</html>'));
  const f=await store.child(folder.id,'Custom Marquee.html',true);await store.write(f.id,src);assert.equal((await store.read(f.id)).text,src);assert.deepEqual(store.relative(folder.id,f.id),['Custom Marquee.html']);
  // A font-bearing overlay must round-trip, while oversized and unrelated files remain blocked.
  const fontSource=src+'\n<!--'+ 'x'.repeat(300000) +'-->';
  assert(isMarquee(fontSource));await store.write(f.id,fontSource);assert.equal((await store.read(f.id)).text,fontSource);
  const oversized=src+'\n<!--'+ 'x'.repeat(2*1024*1024) +'-->';
  assert(!isMarquee(oversized));await assert.rejects(store.write(f.id,oversized));
  // Another PC may replace a marquee between the editor check and native write.
  const newer=src.replace("ADS IN PROGRESS","NEWER ON DISK");
  await store.write(f.id,newer,fontSource);
  await assert.rejects(store.write(f.id,src,fontSource),/changed on disk/);
  assert.equal((await store.read(f.id)).text,newer);
  // Even after native approval, refuse a file changed while writing the temp.
  const originalRead=store.read.bind(store);let reads=0;
  store.read=async(...args)=>{
   if(++reads===2)await fs.writeFile(path.join(tmp,f.name),fontSource);
   return originalRead(...args);
  };
  await assert.rejects(store.write(f.id,src,newer),/changed on disk/);
  store.read=originalRead;
  assert.equal((await store.read(f.id)).text,fontSource);
  await assert.rejects(store.readPath(path.join(tmp,f.name),10),/oversized/);
  await store.write(f.id,src,fontSource);
  await assert.rejects(store.write(f.id,'unrelated'));await assert.rejects(store.read('unknown'));
  await fs.writeFile(path.join(tmp,'unrelated.html'),'keep me');const unrelated=await store.child(folder.id,'unrelated.html');await assert.rejects(store.write(unrelated.id,src));assert.equal(await fs.readFile(path.join(tmp,'unrelated.html'),'utf8'),'keep me');
  const reopened=new FileStore(path.join(tmp,'state'));await reopened.init();assert.equal((await reopened.read(f.id)).text,src);assert.equal((await reopened.list(folder.id)).length,2);
  console.log('Desktop file permissions, overwrite protection and persistence passed.');
 }finally{await fs.rm(tmp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});

const {zoomCommand,installZoom}=require('../desktop/zoom.cjs');
const key=(key,extra={})=>({type:'keyDown',control:true,key,...extra});
for(const k of ['+','='])assert.equal(zoomCommand(key(k)),1);
assert.equal(zoomCommand(key('Add',{code:'NumpadAdd'})),1);
assert.equal(zoomCommand(key('-')),-1);
assert.equal(zoomCommand(key('Subtract',{code:'NumpadSubtract'})),-1);
assert.equal(zoomCommand(key('0')),0);
assert.equal(zoomCommand(key('Insert',{code:'Numpad0'})),0);
assert.equal(zoomCommand(key('+',{control:false})),null);
assert.equal(zoomCommand(key('+',{alt:true})),null);
assert.equal(zoomCommand(key('+',{type:'keyUp'})),null);
let handle,prevented=0;const commands=[];
installZoom({on(name,fn){assert.equal(name,'before-input-event');handle=fn}},cmd=>commands.push(cmd));
const press=input=>handle({preventDefault(){prevented++}},input);
press(key('-'));press(key('+'));press(key('0'));press(key('a'));
assert.deepEqual(commands,['canvas-out','canvas-in','canvas-fit']);assert.equal(prevented,3);
const {normalizePreferences,restoreBounds}=require('../desktop/preferences.cjs');
assert.equal(normalizePreferences({scale:99}).scale,1);
assert.equal(normalizePreferences().showFullscreenClock,true);
assert.equal(normalizePreferences({showFullscreenClock:false}).showFullscreenClock,false);
assert.equal(normalizePreferences().hardwareAcceleration,true);
assert.equal(normalizePreferences({hardwareAcceleration:false}).hardwareAcceleration,false);
assert.equal(normalizePreferences({hardwareAcceleration:'false'}).hardwareAcceleration,true);
assert.equal(normalizePreferences({scale:1.25}).scale,1.25);
const pref=normalizePreferences({bounds:{x:10,y:10,width:900,height:700},maximized:true});
assert.deepEqual(restoreBounds(pref,[{workArea:{x:0,y:0,width:1920,height:1080}}]),pref.bounds);
assert.deepEqual(restoreBounds(pref,[{workArea:{x:9000,y:0,width:1920,height:1080}}]),{});
const {buildStudioMenu}=require('../desktop/menu.cjs');
const menus=buildStudioMenu(cmd=>commands.push(cmd),()=>commands.push('close'));
for(const [index,key] of ['import','media','save','save-as','export'].entries()){menus[0].submenu[index].click();assert.equal(commands.at(-1),key)}
for(const [index,key] of ["undo","redo"].entries()){
 menus[1].submenu[index].click();assert.equal(commands.at(-1),key);
}
menus[0].submenu.find(item=>item.label==="Open linked marquee…").click();
assert.equal(commands.at(-1),"linked-open");
console.log('Native menu commands, interface preferences and canvas shortcuts passed.');
const {installCloseGate}=require('../desktop/close-gate.cjs');
let closeHook,closeRequests=0,closed=0,installing=false;
const fakeWindow={webContents:{isDestroyed:()=>false,send:name=>{assert.equal(name,'studio:close-requested');closeRequests++}},on(name,fn){assert.equal(name,'close');closeHook=fn},close(){let prevented=false;closeHook({preventDefault(){prevented=true}});if(!prevented)closed++}};
installCloseGate(fakeWindow,()=>installing);
fakeWindow.close();assert.equal(closed,0);assert.equal(closeRequests,1);
fakeWindow.close();assert.equal(closed,0);assert.equal(closeRequests,2);
fakeWindow.confirmStudioExit();assert.equal(closed,1);
fakeWindow.close();assert.equal(closed,1);assert.equal(closeRequests,3);
installing=true;fakeWindow.close();assert.equal(closed,2);
console.log('Native window close requires confirmation, explicit update remains supported.');

const {normalizeFamilies}=require('../desktop/font-catalog.cjs');
assert.deepEqual(normalizeFamilies([' Arial ','arial','Coiny','',null,'Bad\nName']),['Arial','Coiny']);

const {normalizeBackend,supportedBackend,nextBackend,applyBackend,startupGuard,activeBackend,detectWindowsAdapters,automaticBackend,startupSelection,gpuIdentity,featureLabel,renderingSummary}=require('../desktop/graphics.cjs');
assert.equal(normalizePreferences({hardwareAcceleration:false}).graphicsBackend,'software');
assert.equal(normalizePreferences({graphicsBackend:'vulkan',hardwareAcceleration:false}).hardwareAcceleration,true);
assert.equal(normalizeBackend('bogus'), 'auto');
assert.equal(supportedBackend('d3d11','linux'),'auto');
assert.equal(nextBackend('vulkan','vulkan','win32'),'d3d11');
assert.equal(nextBackend('d3d11','d3d11','win32'),'software');
assert.equal(nextBackend('vulkan','d3d11','win32'),'vulkan');
assert.equal(nextBackend('auto',null,'win32',true),'software');
const gpu=name=>({Name:name,PNPDeviceID:'PCI\\VEN_10DE&DEV_1234',ConfigManagerErrorCode:0});
const modern=gpu('NVIDIA GeForce RTX 4070 SUPER'),modern50=gpu('NVIDIA GeForce RTX 5090');
assert.equal(automaticBackend([modern],'win32'),'vulkan');
assert.equal(automaticBackend([modern50],'win32'),'vulkan');
assert.equal(automaticBackend([gpu('NVIDIA GeForce RTX 3090')],'win32'),'auto');
assert.equal(automaticBackend([modern,{Name:'Intel UHD Graphics',PNPDeviceID:'PCI\\VEN_8086'}],'win32'),'auto');
assert.equal(automaticBackend([{...modern,PNPDeviceID:'PCI\\VEN_1002'}],'win32'),'auto');
assert.equal(automaticBackend([modern],'linux'),'auto');
assert.equal(automaticBackend([],'win32'),'auto');
assert.deepEqual(detectWindowsAdapters('win32',()=>JSON.stringify([modern,{...modern,ConfigManagerErrorCode:22}])),[modern]);
assert.deepEqual(detectWindowsAdapters('win32',()=>{throw Error('timeout')}),[]);
assert.equal(startupSelection('auto',null,'win32',false,[modern]),'vulkan');
assert.equal(startupSelection('auto','vulkan','win32',false,[modern]),'d3d11');
assert.equal(startupSelection('auto','d3d11','win32',false,[modern],'d3d11'),'software');
assert.equal(startupSelection('auto',null,'win32',false,[modern],'software'),'software');
assert.equal(startupSelection('auto',null,'win32',true,[modern]),'software');
assert.equal(startupSelection('d3d11',null,'win32',false,[modern]),'d3d11');
assert.equal(normalizePreferences({graphicsBackend:'auto',autoGraphicsFallback:'d3d11'}).autoGraphicsFallback,'d3d11');
assert.equal(normalizePreferences({graphicsBackend:'vulkan',autoGraphicsFallback:'d3d11'}).autoGraphicsFallback,null);
const flags=[];const fakeApp={disableHardwareAcceleration(){flags.push('software')},commandLine:{appendSwitch:(k,v)=>flags.push([k,v])}};
applyBackend(fakeApp,'auto');assert.deepEqual(flags,[]);
applyBackend(fakeApp,'d3d11on12');assert.deepEqual(flags,[['use-gl','angle'],['use-angle','d3d11on12']]);
applyBackend(fakeApp,'software');assert.equal(flags.at(-1),'software');
assert.equal(activeBackend('ANGLE (NVIDIA, Direct3D11 vs_5_0)'),'d3d11');
assert.equal(activeBackend('ANGLE (Google, Vulkan SwiftShader)'),'software');
assert.equal(activeBackend('ANGLE (NVIDIA, Vulkan 1.3)'),'vulkan');
assert.equal(activeBackend('ANGLE (NVIDIA, D3D11on12)'),'d3d11on12');
assert.equal(activeBackend('NVIDIA GeForce'),'unknown');
assert.deepEqual(gpuIdentity({vendorId:0x10de},'ANGLE (NVIDIA, Vulkan 1.4.357 (NVIDIA NVIDIA GeForce RTX 4070 SUPER (0x00002783)), NVIDIA-621.47.0.0)'),{name:'NVIDIA GeForce RTX 4070 SUPER',vendor:'nvidia'});
assert.deepEqual(gpuIdentity({deviceString:'AMD Radeon RX 9070 XT',vendorId:0x1002}),{name:'AMD Radeon RX 9070 XT',vendor:'amd'});
assert.deepEqual(gpuIdentity({deviceString:'Intel Arc B580',vendorId:0x8086}),{name:'Intel Arc B580',vendor:'intel'});
assert.deepEqual(gpuIdentity(),{name:'Not reported',vendor:'unknown'});
assert.equal(featureLabel('disabled_software'),'Software fallback · CPU');
assert.equal(featureLabel('enabled_readback'),'Hardware accelerated · CPU readback');
assert.equal(featureLabel('unavailable_off'),'Unavailable / off');
assert.equal(featureLabel('new_future_status'),'Not reported');
assert.equal(renderingSummary(true,'vulkan',{gpu_compositing:'disabled_software',webgl:'enabled_readback',rasterization:'unavailable_off'}),'Hardware acceleration active · mixed GPU/CPU rendering');
assert.equal(renderingSummary(false,'unknown',{}),'Software rendering · GPU acceleration off');
assert.equal(renderingSummary(true,'software',{}),'Software renderer detected · GPU acceleration requested');
assert.equal(renderingSummary(true,'unknown',{}),'Hardware acceleration enabled · active renderer not confirmed');
assert.equal(renderingSummary(true,'d3d11',{webgl:'enabled'}),'Hardware acceleration active');
const syncfs=require('node:fs'),guardRoot=syncfs.mkdtempSync(path.join(require('node:os').tmpdir(),'studio-gpu-'));
try{const guard=startupGuard(guardRoot);assert.equal(guard.read(),null);assert(guard.begin('vulkan'));assert.equal(guard.read(),'vulkan');guard.clear();assert.equal(guard.read(),null)}finally{syncfs.rmSync(guardRoot,{recursive:true,force:true})}
console.log('Graphics backend migration, launch flags, recovery and detection passed.');

{
 const {match,commands:specs}=require("../js/editor-commands.js");
 assert.equal(new Set(specs.map(c=>c.shortcut)).size,specs.length);
 for(const spec of specs){
  const pieces=spec.shortcut.split("+");
  assert.equal(match({key:pieces.at(-1),metaKey:pieces.includes("CmdOrCtrl"),shiftKey:pieces.includes("Shift")})?.id,spec.id);
 }
 assert.equal(match({key:"z",ctrlKey:true}),undefined);
 assert.equal(match({key:"d",ctrlKey:true,isComposing:true}),undefined);
 const sent=[];
 const edit=buildStudioMenu(cmd=>sent.push(cmd),()=>{})[1];
 edit.submenu.find(item=>item.label?.startsWith("Rename layer")).click();
 assert.deepEqual(sent,["layer-rename"]);
}
for(const cmd of ['copy','paste','cut','selectAll']){
 const edit=buildStudioMenu(id=>commands.push(id),()=>{})[1];
 edit.submenu.find(item=>item.label===({selectAll:"Select all"}[cmd]||cmd[0].toUpperCase()+cmd.slice(1))).click();
 assert.equal(commands.at(-1),'layer-'+cmd);
}
