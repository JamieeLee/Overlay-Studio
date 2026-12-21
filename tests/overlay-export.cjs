const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {visual,writeOverlay}=require('../desktop/overlay-export.cjs');
const hash=text=>require('node:crypto').createHash('sha256').update(text).digest('hex');
const html=(w)=>'<script type="application/json" id="twitch-overlay-project">'+JSON.stringify({version:1,width:1920,height:1080,layers:[],output:{width:w,height:1080}})+'</script><script>function renderOverlayDocument(){}</script>';
require("./async-completion.js")("overlay-export 1",async()=>{const dir=await fs.mkdtemp(path.join(os.tmpdir(),'suite-export-'));try{
 const f=path.join(dir,'overlay.html');assert(visual(html(1920)));assert(!visual('<!-- twitch-overlay-custom -->'+html(1920)));assert(!visual('const ticket=1;\n'+html(1920)));
 assert(await writeOverlay(f,html(1920),async()=>false));assert.equal(await writeOverlay(f,html(2560),async()=>false),false);assert.equal(await fs.readFile(f,'utf8'),html(1920));
 assert(await writeOverlay(f,html(2560),async()=>true));assert.equal(await fs.readFile(f,'utf8'),html(2560));
 // A stale opened snapshot cannot overwrite a newer external edit, even if
 // the renderer would accept the ordinary replacement confirmation.
 let asked=0;
 await assert.rejects(writeOverlay(f,html(1920),async()=>{asked++;return true},hash(html(1920))),/changed on disk/);
 assert.equal(asked,0);assert.equal(await fs.readFile(f,'utf8'),html(2560));
 const missing=path.join(dir,'missing.html');
 await assert.rejects(writeOverlay(missing,html(1920),async()=>true,hash(html(1920))),/changed on disk/);
 await assert.rejects(fs.stat(missing),{code:'ENOENT'});
 assert(await writeOverlay(f,html(2560),async()=>true,hash(html(2560))));
 await assert.rejects(writeOverlay(f,'<html>unrelated</html>',async()=>true));assert.equal(await fs.readFile(f,'utf8'),html(2560));
 await fs.writeFile(f,'unrelated');await assert.rejects(writeOverlay(f,html(1920),async()=>true));assert.equal(await fs.readFile(f,'utf8'),'unrelated');
 const {MAX,checkSize}=require('../desktop/overlay-export.cjs');
 const M=require('../js/overlay-model.js');
 const {FileStore}=require('../desktop/file-store.cjs');
 assert.equal(M.projectBytes,MAX);
 const large=html(1920)+' '.repeat(3*1024*1024);
 const design=path.join(dir,'Large.html');
 await writeOverlay(design,large,async()=>false);
 const store=new FileStore(path.join(dir,'state'));await store.init();
 const folder=await store.remember(dir,'directory');
 // Exercise the desktop IPC handler with the OS dialog replaced by a test double.
 const src=await fs.readFile(path.join(__dirname,'../desktop/main.cjs'),'utf8');
 const picker=src.slice(src.indexOf(" handler('pick',"),src.indexOf(" handler('default-folder',"))+src.slice(src.indexOf(' let picking=false'),src.indexOf(" handler('read',"));
 const dialog={},handlers={};
 const bind=new Function('handler','dialog','app','win','store','fs','path','randomUUID','savedSuiteFiles','isMarquee','visualLimit','fingerprint','checkSize','writeOverlay','visual','assertDesignName','isClip','dimensions','ipcMain','shell','assertName',picker);
 bind((name,fn)=>handlers[name]=fn,dialog,{getPath:()=>dir},{},store,fs,path,require('node:crypto').randomUUID,new Map(),require('../desktop/file-store.cjs').isMarquee,MAX,hash,checkSize,writeOverlay,visual,require('../desktop/overlay-export.cjs').assertDesignName,require('../desktop/overlay-media.cjs').isClip,require('../desktop/overlay-raster.cjs').dimensions,{on(){}},{},require('../desktop/file-store.cjs').assertName);
 const open=handlers['suite-open'],archive=handlers['workspace-archive'],readDesign=handlers['read-design'],save=handlers['suite-export'],designPath=handlers['design-path'];
 const backed=path.join(dir,"portable.osproj"),project=require("../js/scene-project.js")(M);
 const visualScene=M.create("brb");
 const backup=project.projectPack([visualScene],null,["matching","receiver"]);
 dialog.showSaveDialog=async()=>({filePath:backed});
 assert.equal(await archive(backup),true);
 dialog.showOpenDialog=async()=>({filePaths:[backed]});
 const clean=require("../js/scene-project.js")(M).projectRead(await archive());
 assert.deepEqual(clean.scenes,[visualScene]);
 assert.deepEqual(clean.report.targets,["design / matching","alerts / receiver"]);
 dialog.showSaveDialog=async()=>({canceled:true});assert.equal(await archive(backup),null);
 dialog.showSaveDialog=async()=>({filePath:f});await assert.rejects(archive(backup),/osproj/);
 assert.equal(await fs.readFile(f,"utf8"),"unrelated");
 assert.equal(await fs.readFile(backed,"utf8"),backup);
 console.log("Visual archive native handler, clean reader, cancellation and destination checks passed.");
 // A native picker owns the dialog across marquee, visual and archive paths.
 let finishOpen,openCalls=0,saveCalls=0;
 dialog.showOpenDialog=()=>{openCalls++;return openCalls===1?new Promise(resolve=>{finishOpen=resolve}):Promise.resolve({canceled:true})};
 dialog.showSaveDialog=async()=>{saveCalls++;return {canceled:true}};
 const opening=open(false,folder.id);
 try{
  assert.equal(await handlers.pick('directory'),null);
  assert.equal(await save('Other.html',html(1920)),null);
  assert.equal(await archive(),null);
  assert.equal(openCalls,1,'Linked marquee picker opened on top of visual picker');
  assert.equal(saveCalls,0,'Visual Save opened on top of a native picker');
 }finally{finishOpen({canceled:true});await opening}
 let finishSave,started;
 const began=new Promise(resolve=>{started=resolve});
 dialog.showSaveDialog=()=>{started();return new Promise(resolve=>{finishSave=resolve})};
 const saving=save('Other.html',html(1920));
 await began;
 try{
  assert.equal(await open(false),null);
  assert.equal(await handlers.pick('open'),null);
  assert.equal(await archive(),null);
  assert.equal(openCalls,1,'Save did not reserve native picker');
 }finally{finishSave({canceled:true});await saving}
 dialog.showOpenDialog=async()=>({canceled:true});
 assert.equal(await handlers.pick('directory'),null);
 assert.equal(await open(false),null);
 console.log('Shared native picker exclusion and cancellation release passed.');

 for(let i=0;i<20;i++){
  let release;
  dialog.showOpenDialog=()=>new Promise(resolve=>{release=resolve});
  const pending=open(false,folder.id);
  assert.equal(await open(false),null);release({canceled:true});assert.equal(await pending,null);
  dialog.showOpenDialog=async()=>({filePaths:[f]});
  assert.equal(Buffer.from((await open(false)).bytes).toString(),'unrelated');
  dialog.showOpenDialog=async()=>{throw Error('dialog closed')};
  await assert.rejects(open(false),/dialog closed/);
 }
 const images=path.join(dir,"images");await fs.mkdir(images);
 const assets=["1.png","2.png"].map(n=>path.join(images,n));
 for(const file of assets)await fs.writeFile(file,"sample");
 dialog.showOpenDialog=async(_,options)=>{
  assert(options.properties.includes("multiSelections"));
  return {filePaths:assets};
 };
 assert.deepEqual((await open(true,null,true)).map(a=>a.name),["1.png","2.png"]);
 dialog.showOpenDialog=async(_,options)=>{
  assert(!options.properties.includes("multiSelections"));
  assert.equal(options.defaultPath,dir);
  return {canceled:true};
 };
 assert.equal(await open(false),null);
 console.log('Native picker re-entry, cancellation and recovery passed.');
 const entry=(await store.list(folder.id)).find(e=>e.name==='Large.html');
 await assert.rejects(store.read(entry.id),/oversized/);
 assert.equal((await store.read(entry.id,MAX)).text,large);
 await writeOverlay(design,large+' ',async()=>true);
 assert.equal((await store.read(entry.id,MAX)).text,large+' ');
 const linked=await readDesign(entry.id);
 assert.equal(designPath(linked.id),design);
 dialog.showMessageBox=async()=>({response:1});
 dialog.showSaveDialog=async()=>{throw Error('Existing design opened through folder should not ask for a new path')};
 await fs.writeFile(design,large);
 await assert.rejects(save('Large.html',large+' changed','html',null,folder.id,linked.id),/changed on disk/);
 assert.equal(await fs.readFile(design,'utf8'),large);
 const reopened=await readDesign(entry.id);
 const saved=await save('Large.html',large+' changed','html',null,folder.id,reopened.id);
 assert.equal(saved.id,reopened.id,'Ordinary Save should retain the same reference');
 assert.equal(designPath(saved.id),design);
 assert.equal(await fs.readFile(design,'utf8'),large+' changed');
 const again=await save('Large.html',large+' again','html',null,folder.id,saved.id);
 assert.equal(again.id,saved.id);assert.equal(designPath(again.id),design);
 await assert.rejects(save('Large.html',large,'html',null,folder.id,linked.id),/changed on disk/);
 await assert.rejects(save('Large.html',large,'html',null,folder.id,'expired'),/reference expired/);
 console.log('Folder-open saved identity, repeated native save and stale external revision refusal passed.');
 assert.throws(()=>checkSize('x'.repeat(3*1024*1024)),/Custom HTML/);
 assert.throws(()=>checkSize('x'.repeat(MAX+1)),/128 MiB/);
 console.log('Large visual HTML save, project folder reopen, overwrite and separate size limits passed.');
 console.log('Visual export creation, explicit replacement and unrelated-file protection passed.');
 }finally{await fs.rm(dir,{recursive:true,force:true})}});

const {assertDesignName}=require('../desktop/overlay-export.cjs');
assert.equal(assertDesignName('Artwork.webp','webp'),'Artwork.webp');assert.equal(assertDesignName('Artwork.png','png'),'Artwork.png');assert.throws(()=>assertDesignName('CON.webp','webp'));assert.throws(()=>assertDesignName('Artwork.html','png'));assert.throws(()=>assertDesignName('../Artwork.png','png'));
require("./async-completion.js")("overlay-export 2",async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"recovery-"));
 try{
  const store=require("../desktop/recovery.cjs")(dir,64);
  assert.equal(await store("latest"),null);
  await Promise.all([store("store","first"),store("store","second")]);
  await assert.rejects(store("store","x".repeat(65)));
  assert.equal(await store("latest"),"second");
  assert.equal(await store("previous"),"first");
  await fs.unlink(path.join(dir,"studio-draft.osproj"));
  const restart=require("../desktop/recovery.cjs")(dir,64);
  assert.equal(await restart("previous"),"first");
  await restart("clear");assert.deepEqual(await fs.readdir(dir),[]);
 }finally{await fs.rm(dir,{recursive:true,force:true})}
});
