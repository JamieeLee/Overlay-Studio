// Editor-only project service. No storage, pairing, DOM, or OBS transport.
// Published HTML retains resolved values and never needs this module.
function createSceneProject(M){
 const {normalize,projectBytes,families}=M;
 const lastResolved=new WeakMap();
 function follow(target,origin,keys){
  for(const key of keys)for(const prop of families[key]){
   if(key==="content"&&target.type!==origin.type)continue;
   if(prop in origin)target[prop]=structuredClone(origin[prop]);
   else if(key==="content")delete target[prop];
  }
 }
 function synchronize(docs,only){
  const roots=new Map(),pending=[],unresolved=[];
  for(const d of docs)for(const scene of [d,...d.variants]){
   for(const layer of scene.layers){
    const id=JSON.stringify([d.sourceId,layer.id]);
    if(layer.inherit){if(!only||only===d)pending.push(layer)}
    else roots.set(id,layer);
   }
  }
  for(const layer of pending){
   const {scene,layer:id,keys}=layer.inherit,origin=roots.get(JSON.stringify([scene,id]));
   if(origin)follow(layer,origin,keys);
   else unresolved.push(layer.name);
  }
  return unresolved;
 }
 function validated(designs,events){
  if(!Array.isArray(designs)||!designs.length||designs.length>24)throw Error("Choose 1–24 visual scenes.");
  const seen=new Set();
  function clean(input,isEvent){
   if(!input||!Array.isArray(input.layers)||!Array.isArray(input.variants)||input.variants.length>7)throw Error("Invalid project scene.");
   const doc=normalize(input);
   if(!input.sourceId||doc.sourceId!==input.sourceId||seen.has(doc.sourceId)||!!(doc.collection||doc.alert)!==isEvent||input.variants.length!==doc.variants.length)throw Error("Invalid or duplicate scene.");
   seen.add(doc.sourceId);
   for(const [i,item] of [doc,...doc.variants].entries()){
    if(item.alert)item.alert.client="";
    const original=i?input.variants[i-1]:input;
    if(original.alert?.type!==item.alert?.type)throw Error("Unknown event.");
    item.layers.forEach((l,j)=>{
     if(l.id!==original.layers[j].id)throw Error("Duplicate or invalid layer identity.");
     if(["image","video"].includes(l.type)&&(!l.source||l.source!==original.layers[j].source))throw Error("Missing or unsupported media in "+l.name);
    });
   }
   return doc;
  }
  const scenes=designs.map(d=>clean(d,false)),collection=events?clean(events,true):null;
  const docs=collection?[...scenes,collection]:scenes;
  const unresolved=synchronize(docs);
  const fonts=new Set();
  for(const d of docs){
   let bytes=0;
   for(const part of [d,...d.variants])for(const l of part.layers){
    bytes+=l.source.length;
    if(l.type==="text"||M.components.includes(l.type))fonts.add(l.font);
    for(const p of Object.values(l.parts))if(p.font)fonts.add(p.font);
   }
   if(bytes>projectBytes)throw Error("Media exceeds the visual scene limit.");
  }
  return {scenes,collection,report:{unresolved,fonts:[...fonts].sort()}};
 }
 function mapping(raw){
  return ["design","alerts"].map((_,i)=>["matching","receiver"].includes(raw?.[i])?raw[i]:null);
 }
 function projectPack(designs,events,targets=[]){
  const {scenes,collection}=validated(designs,events);
  const sources=[],index=new Map();
  const data=JSON.stringify({format:"Overlay Studio",version:1,scenes,collection,targets:mapping(targets)},(key,v)=>{
   if(key!=="source"||!v)return v;
   if(!index.has(v)){index.set(v,sources.length);sources.push(v)}
   return index.get(v);
  });
  const text=JSON.stringify({data:JSON.parse(data),sources});
  if(new TextEncoder().encode(text).length>128*1024*1024)throw Error("Backup exceeds 128 MiB.");
  return text;
 }
 function projectRead(text){
  if(typeof text!=="string"||new TextEncoder().encode(text).length>128*1024*1024)throw Error("Invalid backup size.");
  const {data,sources}=JSON.parse(text);
  if(!Array.isArray(sources)||sources.length>3200||data?.format!=="Overlay Studio"||data.version!==1||!Array.isArray(data.scenes)||data.scenes.length>24)throw Error("Unsupported project version.");
  const used=new Set();
  for(const doc of [...data.scenes,...(data.collection?[data.collection]:[])]){
   let budget=projectBytes;
   for(const scene of [doc,...doc.variants])for(const l of scene.layers){
    if(l.source==="")continue;
    const id=l.source;
    if(!Number.isInteger(id)||id<0||typeof sources[id]!=="string"||!sources[id]||(budget-=sources[id].length)<0)throw Error("Invalid media reference or oversized scene.");
    l.source=sources[id];used.add(id);
   }
  }
  if(used.size!==sources.length)throw Error("Unreferenced media.");
  // Reapply the allowlist before any document reaches the editor.
  const result=validated(data.scenes,data.collection);
  result.report.targets=mapping(data.targets).map((v,i)=>v&&["design","alerts"][i]+" / "+v).filter(Boolean);
  return result;
 }
 function resolve(doc,docs){
  const links=doc.layers.filter(l=>l.inherit);
  if(!links.length)return [];
  // A direct edit makes only that property family local.
  const value=(l,k)=>JSON.stringify(families[k].map(p=>l[p]));
  for(const l of links){
   const old=lastResolved.get(l);
   if(!old)continue;
   l.inherit.keys=l.inherit.keys.filter(k=>!old.has(k)||old.get(k)===value(l,k));
   if(!l.inherit.keys.length)delete l.inherit;
  }
  const missing=synchronize(docs,doc);
  for(const l of links)if(l.inherit)lastResolved.set(l,new Map(l.inherit.keys.map(k=>[k,value(l,k)])));
  return missing;
 }
 return {projectPack,projectRead,synchronize,resolve,relink:layer=>lastResolved.delete(layer)};
}
if(typeof module!=="undefined"&&module.exports)module.exports=createSceneProject;
