// Shared visual-layer renderer: the editor and exported OBS document use the same DOM and material engine.
function renderOverlayLayer(layer,editing=false){
 const node=document.createElement("div");
 node.className="suite-layer"+(editing?" suite-edit-layer":"");
 node.dataset.layerId=layer.id;
 Object.assign(node.style,{position:"absolute",left:layer.x+"px",top:layer.y+"px",width:layer.w+"px",height:layer.h+"px",boxSizing:"border-box",transform:"rotate("+layer.rotation+"deg)",opacity:String(layer.opacity/100),display:layer.visible?"flex":"none",alignItems:"center",justifyContent:{left:"flex-start",center:"center",right:"flex-end"}[layer.align]||"center"});
 if(layer.type==="text"){
  const line=document.createElement("span"),look=looks[layer.material]||looks.classic;
  setType(line,{message:layer.text,textColor:layer.fill,textSize:layer.size+"px",textWeight:layer.weight,fx:{...look[2],font:layer.font}},90,"channel");
  Object.assign(line.style,{position:"relative",whiteSpace:"pre",display:"inline-block",maxWidth:"none"});
  node.append(line);
 }else if(layer.type==="image"){
  if(layer.source){const img=document.createElement("img");img.src=layer.source;img.alt="";img.draggable=false;Object.assign(img.style,{width:"100%",height:"100%",objectFit:"contain",pointerEvents:"none"});node.append(img)}
 }else{
  Object.assign(node.style,{background:layer.type==="camera"?"transparent":layer.fill,border:layer.border+"px solid "+layer.stroke,borderRadius:layer.type==="ellipse"?"50%":layer.radius+"px"});
  if(editing&&layer.type==="camera"){
   const tag=document.createElement("span");tag.className="suite-camera-label";tag.textContent="CAMERA · TRANSPARENT";node.append(tag);
  }
 }
 return node;
}
function renderOverlayDocument(stage,doc,editing=false){
 stage.replaceChildren(...doc.layers.map(l=>renderOverlayLayer(l,editing)));
}
function exportVisualOverlay(doc){
 const data=OverlayModel.encode(doc);
 // The existing offline source bundle contains the identical fonts and material engine.
 // Pull only the shared CSS/effect definitions, never Twitch pairing or ad runtime.
 const css=template.match(/<style>([\s\S]*?)<\/style>/)?.[1];
 const begin=template.indexOf("const defaults=");
 const end=template.indexOf("let counter,tickerGroup=null;",begin);
 if(!css||begin<0||end<=begin)throw Error("Shared material bundle unavailable. Rebuild the application.");
 const engine=template.slice(begin,end);
 const presetSource="const looks="+JSON.stringify(looks)+";";
 const renderSource=renderOverlayLayer.toString()+"\n"+renderOverlayDocument.toString();
 const runtime=engine+"\n"+presetSource+"\n"+renderSource+"\n"+`const doc=JSON.parse(document.getElementById("twitch-overlay-project").textContent);
 const stage=document.getElementById("suite-output");
 stage.style.width=doc.width+"px";stage.style.height=doc.height+"px";
 renderOverlayDocument(stage,doc);
 function fit(){const s=Math.min(innerWidth/doc.width,innerHeight/doc.height);stage.style.transform="translate("+((innerWidth-doc.width*s)/2)+"px,"+((innerHeight-doc.height*s)/2)+"px) scale("+s+")"}
 addEventListener("resize",fit);fit();`;
 return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Twitch Overlay</title><style>'+css+'\nhtml,body{margin:0;width:100%;height:100%;overflow:hidden;background:transparent}#suite-output{position:absolute;left:0;top:0;overflow:hidden;transform-origin:top left}.suite-layer{margin:0}.suite-layer img{display:block}</style></head><body><div id="suite-output"></div><script type="application/json" id="twitch-overlay-project">'+data+'</script><script>'+runtime.replace(/<\/script/gi,"<\\/script")+'</script></body></html>';
}
