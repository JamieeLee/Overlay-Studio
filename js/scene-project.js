// Editor-only project service. No storage, pairing, DOM, or OBS transport.
// Published HTML retains resolved values and never needs this module.
function createSceneProject(M){
 const {normalize,projectBytes,families,partFields,linkKeys}=M;
 const lastResolved=new WeakMap();
 const partOf=key=>key.startsWith("part:")?key.slice(5):null;
 const requiresType=key=>["content","drawing"].includes(key)||!!partOf(key);
 const canShare=(target,origin,key)=>linkKeys(target.type).includes(key)&&(!requiresType(key)||target.type===origin.type);
 function follow(target,origin,keys){
  for(const key of keys){
   if(!canShare(target,origin,key))continue;
   const part=partOf(key);
   if(part){
    const next={...target.parts[part]},source=origin.parts[part]||{};
    for(const prop of partFields){
     if(Object.hasOwn(source,prop))next[prop]=structuredClone(source[prop]);
     else delete next[prop];
    }
    if(Object.keys(next).length)target.parts[part]=next;else delete target.parts[part];
   }else for(const prop of families[key]){
    if(prop in origin)target[prop]=structuredClone(origin[prop]);
    else if(key==="content")delete target[prop];
   }
  }
 }
 // Index by document, event and layer. A legacy unqualified reference may
 // resolve only when it identifies one layer across all event variants.
 const key=(scene,id,event)=>JSON.stringify([scene,id,event||""]);
 function index(docs){
  const map=new Map(),items=[];
  function put(k,l){map.set(k,map.has(k)?null:l)}
  for(const d of docs)for(const scene of [d,...d.variants]){
   for(const l of scene.layers){
    items.push({d,l,event:scene.alert?.type});
    put(key(d.sourceId,l.id),l);
    if(scene.alert)put(key(d.sourceId,l.id,scene.alert.type),l);
   }
  }
  return {items,find:ref=>ref&&map.get(key(ref.scene,ref.layer,ref.event))};
 }
 // The paint stack stores parent paths from outermost to innermost.
 // Reparent a leaf or a complete branch in one history operation.
 const pathOf=l=>l.group?[l.group,...(l.parents||[])]:[];
 function tree(layers){
  const root={items:[],branches:new Map(),path:[]};
  for(const l of [...layers].reverse()){
   let branch=root;
   for(const id of pathOf(l)){
    if(!branch.branches.has(id))branch.branches.set(id,{items:[],branches:new Map(),path:[...branch.path,id]});
    branch=branch.branches.get(id);branch.items.push(l);
   }
   branch.branches.set(l,{leaf:l});
  }
  return root;
 }
 function relocate(layers,branch,anchor,above){
  const items=branch.leaf?[branch.leaf]:branch.items;
  if(!layers.includes(anchor)||!items?.length||items.includes(anchor)||items.some(l=>l.locked||!layers.includes(l)))return null;
  const target=pathOf(anchor),prefix=branch.leaf?null:branch.path;
  if(prefix&&target.includes(prefix.at(-1)))return null;
  const moving=layers.filter(l=>items.includes(l)),rest=layers.filter(l=>!items.includes(l));
  const paths=moving.map(l=>target.concat(prefix?pathOf(l).slice(prefix.length-1):[]));
  if(paths.some(path=>path.length>16||new Set(path).size!==path.length))return null;
  rest.splice(rest.indexOf(anchor)+(above?1:0),0,...moving);
  return ()=>{
   moving.forEach((l,i)=>{
    const [group,...parents]=paths[i];
    if(group)l.group=group;else delete l.group;
    if(parents.length)l.parents=parents;else delete l.parents;
   });
   layers.splice(0,layers.length,...rest);
  };
 }
 function sourceFor(l,family,find){
  const seen=new Set([l]);
  let origin=find(l.inherit);
  while(origin&&!seen.has(origin)&&origin.inherit?.keys.includes(family)){
   if(!canShare(l,origin,family))return null;
   seen.add(origin);origin=find(origin.inherit);
  }
  if(!origin||seen.has(origin)||!canShare(l,origin,family))return null;
  return origin;
 }
 function canFitDrawing(doc,target,origin){
  return M.drawingPointsIn(doc,target)+M.drawingPointCount(origin)<=M.drawingProjectPointLimit;
 }
 function brokenLinks(graph,active){
  return active.layers.filter(l=>l.inherit?.keys.some(k=>{
   const origin=sourceFor(l,k,graph.find);return !origin||k==="drawing"&&!canFitDrawing(active,l,origin);
  }));
 }
 function canLink(docs,target,source){
  const {find}=index(docs),seen=new Set([target]);
  for(let l=source;l;l=find(l.inherit)){
   if(seen.has(l))return false;
   seen.add(l);
  }
  return true;
 }
 function synchronize(docs,only){
  const {items,find}=index(docs),unresolved=[],points=new Map();
  // Resolve independently per family. An intermediate scene may override
  // typography while continuing to inherit its palette. Never edit parked
  // scenes when evaluating the active one. Cycles retain the baked values.
  for(const {d,l} of items){
   if(!l.inherit||only&&d!==only)continue;
   let missing=false;
   for(const family of l.inherit.keys){
    const origin=sourceFor(l,family,find);
    if(!origin){missing=true;continue}
    // A source may grow after the link was created. Do not let inherited
    // ink invalidate the receiver's otherwise valid project/save boundary.
    if(family==="drawing"){
     const total=(points.has(d)?points.get(d):M.drawingPointsIn(d))-M.drawingPointCount(l)+M.drawingPointCount(origin);
     if(total>M.drawingProjectPointLimit){missing=true;continue}
     points.set(d,total);
    }
    follow(l,origin,[family]);
   }
   if(missing)unresolved.push(l.name);
  }
  return unresolved;
 }
 function duplicate(scene,linked){
  const copy=M.normalize({...scene,sourceId:null,name:scene.name.slice(0,100)+(linked?" linked":" copy")});
  for(const l of copy.layers){
   if(linked)l.inherit={scene:scene.sourceId,layer:l.id,keys:linkKeys(l.type)};
   else delete l.inherit;
  }
  return copy;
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
 const crc=typeof module!=="undefined"&&module.exports?require("./archive-check.js"):StudioCRC;
 function cleanShelf(entries){
  if(!Array.isArray(entries)||new TextEncoder().encode(JSON.stringify(entries)).length>2*1024*1024)throw Error("My assets exceeds the local shelf budget.");
  return entries.map(item=>{
   if(!item?.name||typeof item.name!=="string"||!Array.isArray(item.layers)||!item.layers.length||item.layers.length>100)throw Error("Invalid asset.");
   return {name:item.name.slice(0,60),layers:item.layers.map(raw=>{
    const layer=M.normalizeLayer(raw);
    if(["image","video"].includes(layer.type)&&!layer.source)throw Error("Invalid shelf media.");
    delete layer.inherit;
    return layer;
   })};
  });
 }
 function projectPack(designs,events,targets=[],assets=[]){
  const {scenes,collection}=validated(designs,events);
  const sources=[],index=new Map();
  const data=JSON.stringify({format:"Overlay Studio",version:1,scenes,collection,targets:mapping(targets)},(key,v)=>{
   if(key!=="source"||!v)return v;
   if(!index.has(v)){index.set(v,sources.length);sources.push(v)}
   return index.get(v);
  });
  const body=JSON.stringify({data:JSON.parse(data),sources,assets:cleanShelf(assets)});
  const sum=crc(new TextEncoder().encode(body));
  const text=body.slice(0,-1)+',"crc32":'+sum+'}';
  if(new TextEncoder().encode(text).length>128*1024*1024)throw Error("Backup exceeds 128 MiB.");
  return text;
 }
 function projectRead(text){
  if(typeof text!=="string"||new TextEncoder().encode(text).length>128*1024*1024)throw Error("Invalid backup size.");
  const {crc32,...body}=JSON.parse(text);
  if(crc32!==undefined&&crc32!==crc(new TextEncoder().encode(JSON.stringify(body))))throw Error("Damaged project. Try a previous backup.");
  const {data,sources,assets=[]}=body;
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
  result.report.legacy=crc32===undefined;
  result.assets=cleanShelf(assets);
  result.report.targets=mapping(data.targets).map((v,i)=>v&&["design","alerts"][i]+" / "+v).filter(Boolean);
  return result;
 }
 function resolve(doc,docs){
  const links=doc.layers.filter(l=>l.inherit);
  if(!links.length)return [];
  // A direct edit makes only that property family local.
  const value=(l,k)=>{const part=partOf(k);return JSON.stringify(part?partFields.map(p=>l.parts[part]?.[p]):families[k].map(p=>l[p]))};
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
 return {projectPack,projectRead,cleanShelf,layerKey:key,canShare,canFitDrawing,index,tree,relocate,brokenLinks,canLink,duplicate,synchronize,resolve,relink:layer=>lastResolved.delete(layer)};
}
if(typeof module!=="undefined"&&module.exports)module.exports=createSceneProject;
