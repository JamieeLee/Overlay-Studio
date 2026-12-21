// Only loaded when running in the desktop shell. HTML edition keeps its browser APIs.
(()=>{
 const native=window.studioDesktop;if(!native)return;
 document.documentElement.classList.add('studio-desktop');
 const fail=e=>{const m=String(e?.message||e);if(/ENOENT|not found/i.test(m))throw new DOMException('File not found','NotFoundError');throw e};
 const wrap=d=>{
  if(!d)return null;
  const h={name:d.name,kind:d.kind,desktopRef:d,queryPermission:async()=> 'granted',requestPermission:async()=> 'granted',
   isSameEntry:other=>other?.desktopRef?native.same(d.id,other.desktopRef.id):false};
  if(d.kind==='file'){
   h.getFile=async()=>{try{const r=await native.read(d.id);return new File([r.text],d.name,{type:'text/html',lastModified:r.lastModified})}catch(e){return fail(e)}};
   h.createWritable=async(options={})=>{let value,closed=false;return {write:async t=>{if(closed||typeof t!=='string')throw Error('Invalid write');value=t},close:async()=>{if(closed)throw Error('Already closed');closed=true;await native.write(d.id,value,options.expectedHTML)},abort:async()=>{closed=true;value=null}}};
  }else{
   h.resolve=other=>other?.desktopRef?native.relative(d.id,other.desktopRef.id):null;
   h.getFileHandle=async(name,options={})=>{try{return wrap(await native.child(d.id,name,options.create===true))}catch(e){return fail(e)}};
   h.values=async function*(){for(const e of await native.list(d.id))yield wrap(e)};
  }
  return h;
 };
 const pick=async(kind,o={})=>{const d=await native.pick(kind,o.startIn?.desktopRef?.id||null,o.suggestedName||null);if(!d)throw new DOMException('Cancelled','AbortError');return wrap(d)};
 window.showOpenFilePicker=async o=>[await pick('open',o)];
 window.showSaveFilePicker=o=>pick('save',o);
 window.showDirectoryPicker=o=>pick('directory',o);
 window.desktopHandles={
  pack(v){if(v?.desktopRef)return {desktopRef:v.desktopRef};if(v?.handle?.desktopRef)return {...v,handle:{desktopRef:v.handle.desktopRef}};return v},
  unpack(v){if(v?.desktopRef)return wrap(v.desktopRef);if(v?.handle?.desktopRef)return {...v,handle:wrap(v.handle.desktopRef)};return v},
  copyMarquee:async h=>wrap(await native.copyMarquee(h.desktopRef.id)),
  defaultFolder:async()=>wrap(await native.defaultFolder())
 };
})();
