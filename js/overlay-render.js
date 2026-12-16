function componentStyle(l){
 const a=l.accent||"#a970ff",b=l.fill||"#24243b";
 const styles={
 classic:{bg:b,edge:a,shadow:"none"},
 glass:{bg:"linear-gradient(135deg,"+b+"f2,"+a+"38)",edge:a+"b0",shadow:"0 8px 28px #0008"},
 neon:{bg:"linear-gradient(125deg,"+b+",#10101c)",edge:a,shadow:"0 0 14px "+a+"90,inset 0 0 12px "+a+"55"},
 gold:{bg:"linear-gradient(135deg,#41270b,#84602d 32%,#251707 75%)",edge:"#e9bd59",shadow:"0 4px 12px #000a"},
 carbon:{bg:"repeating-linear-gradient(135deg,#1c2027 0 6px,#272b33 6px 12px)",edge:a,shadow:"0 6px 18px #0009"},
 ice:{bg:"linear-gradient(135deg,#1c496b,#14243e)",edge:"#a7eaff",shadow:"0 0 16px #6bd5ff80"},
 ocean:{bg:"linear-gradient(135deg,#0a1c42,#12497a,#092a43)",edge:"#57e2e4",shadow:"0 0 18px #00baca66"},
 molten:{bg:"linear-gradient(135deg,#35150c,#6d2711,#1e1011)",edge:"#ff7839",shadow:"0 0 16px #ff4e2066"},
 chrome:{bg:"linear-gradient(135deg,#232b36,#68798b,#242b37)",edge:"#dcecff",shadow:"0 4px 16px #0009"},
 minimal:{bg:b+"d0",edge:a,shadow:"none"}};
 return styles[l.style]||styles.classic;
}
function renderStreamComponent(node,l,editing=false){
 const part=key=>({...l,...(l.parts?.[key]||{})}),finish=key=>componentStyle(part(key));
 const decorate=(n,key)=>{const p=l.parts?.[key]||{};n.dataset.suitePart=key;if(p.visible===false)n.style.display="none";if(p.opacity!==undefined)n.style.opacity=String(p.opacity/100);return n};
 const isFrame=l.type==="camera"||l.type==="chatframe",surface=part(isFrame?"border":"panel"),s=componentStyle(surface);
 Object.assign(node.style,{background:"transparent",border:"0",color:l.ink,overflow:"visible",fontFamily:cssFontFamily(l.font),fontWeight:l.weight,containerType:"size",flexDirection:"column",alignItems:"stretch",justifyContent:"center",gap:0});
 const make=(tag,text,css={})=>{const n=document.createElement(tag);n.textContent=text;Object.assign(n.style,css);return n};
 const surfaceNode=decorate(make("div","",{position:"absolute",inset:"0",boxSizing:"border-box",background:isFrame?"transparent":s.bg,border:(surface.border||0)+"px solid "+s.edge,borderRadius:(l.layout==="round"?Math.min(l.w,l.h)/2:surface.radius)+"px",boxShadow:s.shadow}),isFrame?"border":"panel");
 if(isFrame&&surface.style!=="classic"&&surface.border>0&&surface.style!=="minimal"&&surface.style!=="neon"){
  // Paint only the rim; the camera opening remains genuinely transparent.
  Object.assign(surfaceNode.style,{border:surface.border+"px solid transparent",background:s.bg+" border-box",mask:"linear-gradient(#fff 0 0) padding-box,linear-gradient(#fff 0 0)",maskComposite:"exclude",WebkitMaskComposite:"xor"});
 }
 node.append(surfaceNode);
 const label=(text,factor=1,css={},key="title")=>{
  const p=part(key),n=decorate(make("div","",{position:"relative",fontFamily:cssFontFamily(p.font),fontWeight:p.weight,color:p.ink,fontSize:"clamp(8px,"+(p.size/l.h*100*factor)+"cqh,"+(p.size*factor)+"px)",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",lineHeight:"1.12",...css}),key);
  if(p.material&&p.material!=="classic"){
   const look=looks[p.material]||looks.classic,span=document.createElement("span");
   setType(span,{message:text,textColor:p.ink,textSize:(p.size*factor)+"px",textWeight:p.weight,fx:{...look[2],font:p.font}},90,"channel");
   Object.assign(span.style,{position:"relative",fontSize:"inherit",maxWidth:"100%"});n.append(span);
  }else n.textContent=text;
  return n;
 };
 const sub=(text,css={})=>label(text,.5,{opacity:".78",letterSpacing:".08em",...css},"subtitle");
 const bar=()=>{const p=part("accent"),f=componentStyle(p);return decorate(make("div","",{position:"relative",height:"5%",minHeight:"3px",background:f.edge,borderRadius:p.radius+"px",flexShrink:0}),"accent")};
 if(isFrame){
  const cp=part("corners"),cs=componentStyle(cp);
  if(["neon","chrome","carbon"].includes(cp.style)||l.parts?.corners){
   for(const [x,y] of [["left","top"],["right","top"],["left","bottom"],["right","bottom"]]){
    const corner=decorate(make("div","",{position:"absolute",width:"17%",height:"20%",boxSizing:"border-box",borderStyle:"solid",borderColor:cs.edge,borderWidth:"0"}),"corners");
    corner.style[x]="-3px";corner.style[y]="-3px";corner.style["border"+x[0].toUpperCase()+x.slice(1)+"Width"]=(l.parts?.corners?.border??6)+"px";corner.style["border"+y[0].toUpperCase()+y.slice(1)+"Width"]=(l.parts?.corners?.border??6)+"px";node.append(corner);
   }
  }
  if(l.text&&l.text!=="Your text"){
   const p=part("nameplate"),f=componentStyle(p),tag=decorate(make("div","",{position:"absolute",left:"8%",right:"8%",bottom:l.type==="camera"?"-7%":"auto",top:l.type==="chatframe"?"0":"auto",textAlign:"center",background:f.bg,border:(l.parts?.nameplate?.border??1)+"px solid "+f.edge,borderRadius:(l.parts?.nameplate?.radius??5)+"px",padding:"1% 4%",boxShadow:f.shadow}),"nameplate");
   tag.append(label(l.text,.8,{overflow:"visible"},"title"));node.append(tag);
  }
  if(editing){const hint=make("div",l.type==="camera"?"CAMERA · TRANSPARENT":"CHAT · TRANSPARENT",{position:"absolute",inset:"0",display:"grid",placeItems:"center",color:"#c1b8d6",fontSize:"clamp(8px,6cqh,20px)",pointerEvents:"none"});node.append(hint)}
  return;
 }
 node.style.padding=l.type==="screen"?"6%":l.layout==="compact"?"1% 2%":l.layout==="wide"?"1% 6%":"2% 4%";
 if(l.type==="scoreboard"){
  const row=make("div","",{position:"relative",display:"grid",gridTemplateColumns:"1fr auto auto 1fr",alignItems:"center",gap:"3%",textAlign:"center",width:"100%"});
  const score=(text,key)=>label(text,1.25,{background:finish(key).bg,padding:"4px 14px",borderRadius:"5px"},key);
  row.append(label(l.text,.8),score(l.value,"leftScore"),score(l.rightValue,"rightScore"),label(l.right,.8,{},"rightTitle"));node.append(row,sub(l.subtitle,{textAlign:"center",marginTop:"2%"}),bar());
 }else if(l.type==="goal"){
  const row=make("div","",{position:"relative",display:"flex",justifyContent:"space-between",alignItems:"center",gap:"6px"});row.append(label(l.text,.8),label(l.value+" / "+l.target,.75,{},"value"));node.append(row);
  const p=part("track"),track=decorate(make("div","",{position:"relative",height:"18%",minHeight:"8px",background:l.parts?.track?finish("track").bg:"#0007",borderRadius:p.radius+"px",marginTop:"3%",overflow:"hidden"}),"track");
  track.append(decorate(make("div","",{width:l.progress+"%",height:"100%",background:l.parts?.progress?finish("progress").bg:"linear-gradient(90deg,"+finish("progress").edge+","+part("progress").accent+")",borderRadius:part("progress").radius+"px"}),"progress"));node.append(track);
 }else if(l.type==="screen"){
  node.append(label(l.text,1,{textAlign:"center",whiteSpace:"normal",overflow:"visible"}),sub(l.subtitle,{textAlign:"center",marginTop:"2%"}));const accent=bar();accent.style.width="36%";accent.style.height="0.7%";accent.style.margin="3% auto 0";node.append(accent);
 }else{
  const p=part("accent");node.append(decorate(make("div","",{position:"absolute",left:"0",top:"0",bottom:"0",width:Math.max(l.parts?.accent?.border??l.border,5)+"px",background:finish("accent").edge,borderRadius:p.radius+"px"}),"accent"));
  const align=l.layout==="compact"?"center":l.align||"left";node.append(label(l.text,1,{textAlign:align}));if(l.subtitle)node.append(sub(l.subtitle,{textAlign:align,marginTop:"1%"}));
 }
}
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
 }else if(["camera","lowerthird","social","scoreboard","goal","banner","chatframe","screen"].includes(layer.type)){
  renderStreamComponent(node,layer,editing);
 }else if(layer.type==="image"){
  if(layer.source){const img=document.createElement("img");img.src=layer.source;img.alt="";img.draggable=false;Object.assign(img.style,{width:"100%",height:"100%",objectFit:layer.imageFit||"contain",objectPosition:(layer.imageX??50)+"% "+(layer.imageY??50)+"%",pointerEvents:"none"});node.append(img)}
 }else{
  Object.assign(node.style,{background:layer.type==="camera"?"transparent":layer.style==="classic"?layer.fill:componentStyle(layer).bg,border:layer.border+"px solid "+(layer.style==="classic"?layer.stroke:componentStyle(layer).edge),boxShadow:layer.style==="classic"?"none":componentStyle(layer).shadow,borderRadius:layer.type==="ellipse"?"50%":layer.radius+"px"});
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
 const renderSource=componentStyle.toString()+"\n"+renderStreamComponent.toString()+"\n"+renderOverlayLayer.toString()+"\n"+renderOverlayDocument.toString();
 const runtime=engine+"\n"+presetSource+"\n"+renderSource+"\n"+`const doc=JSON.parse(document.getElementById("twitch-overlay-project").textContent);
 const stage=document.getElementById("suite-output");
 stage.style.width=doc.width+"px";stage.style.height=doc.height+"px";
 renderOverlayDocument(stage,doc);
 function fit(){const o=doc.output||{width:doc.width,height:doc.height,fit:"fit"}, ox=o.width/doc.width,oy=o.height/doc.height, a=o.fit==="stretch"?ox:Math.min(ox,oy),b=o.fit==="stretch"?oy:a;const sx=innerWidth/o.width,sy=innerHeight/o.height;stage.style.transform="translate("+((o.width-doc.width*a)/2*sx)+"px,"+((o.height-doc.height*b)/2*sy)+"px) scale("+(a*sx)+","+(b*sy)+")"}
 addEventListener("resize",fit);fit();`;
 return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Twitch Overlay</title><style>'+css+'\nhtml,body{margin:0;width:100%;height:100%;overflow:hidden;background:transparent}#suite-output{position:absolute;left:0;top:0;overflow:hidden;transform-origin:top left}.suite-layer{margin:0}.suite-layer img{display:block}</style></head><body><div id="suite-output"></div><script type="application/json" id="twitch-overlay-project">'+data+'</script><script>'+runtime.replace(/<\/script/gi,"<\\/script")+'</script></body></html>';
}
