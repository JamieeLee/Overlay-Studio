// One conversion boundary for lossless PNG layers from external editors.
function studioLayerImport(file,M,width,height){
 const doc=M.normalize({...M.create("blank"),name:file.name.replace(/\.[^.]+$/,""),width,height,output:{width,height}});
 if(doc.output.width!==width||doc.output.height!==height)throw Error("Unsupported canvas dimensions.");
 const warnings=new Set();
 let pixels=0,encoded=0;
 function reserve(w,h){
  if(w<8||h<8||w>7680||h>7680||(pixels+=w*h)>128*1024*1024)throw Error("Unsupported layer dimensions or total pixel count.");
 }
 async function add(properties,blob,groups){
  const {name,x,y,blend}=properties;
  if(doc.layers.length>=100||groups.length>16||Math.abs(x)>7680||Math.abs(y)>7680)throw Error("Unsupported layer count, group depth or offset.");
  if(!blob||blob.size>M.imageBytes||(encoded+=Math.ceil(blob.size/3)*4+22)>M.projectBytes)throw Error("Embedded layer exceeds media budget.");
  const source=await new Promise((resolve,reject)=>{
   const reader=new FileReader();
   reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob);
  });
  const layer=M.layer("image",{...properties,source,radius:0,imageFit:"fill",group:groups[0],parents:groups.slice(1)});
  if(layer.source!==source||layer.blend!==blend)throw Error("Unsupported image or blend in "+name);
  if(layer.name!==name)warnings.add("Long layer names are shortened.");
  doc.layers.push(layer);
 }
 function finish({merged=false}={}){
  if(!doc.layers.length)throw Error("No supported raster layers.");
  warnings.add(merged?"Studio saves the merged image as an editable HTML image layer.":"Layers remain separate. Text in pixels stays rasterized. Studio saves editable HTML without original application metadata.");
  return {doc,warnings:[...warnings]};
 }
 return {doc,reserve,add,warnings,finish};
}
