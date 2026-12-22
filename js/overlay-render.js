// Filter the rendered alpha, including glyph holes, path strokes and masked video.
// The same function is serialized into the self-contained OBS document.
function applyOverlayEffects(node,layer,effects){
 const active=(effects||[]).filter(e=>e.enabled&&e.intensity>0);
 if(!active.length)return;
 const ns="http://www.w3.org/2000/svg";
 const make=(parent,tag,attrs={})=>{
  const n=document.createElementNS(ns,tag);
  for(const [key,value] of Object.entries(attrs))n.setAttribute(key,String(value));
  parent.append(n);return n;
 };
 const id="studioFx"+(applyOverlayEffects.serial=(applyOverlayEffects.serial||0)+1);
 const svg=make(node,"svg",{width:0,height:0,"aria-hidden":"true","data-suite-effect":"true"});
 Object.assign(svg.style,{position:"absolute",pointerEvents:"none"});
 const pad=Math.max(85,...active.map(e=>4*(e.softness||0)+20));
 const filter=make(make(svg,"defs"),"filter",{id,filterUnits:"userSpaceOnUse",x:-pad,y:-pad,width:layer.w+2*pad,height:layer.h+2*pad,"color-interpolation-filters":"sRGB"});
 const op=(tag,attrs)=>make(filter,"fe"+tag,attrs);
 // Separate the solid silhouette from the material's soft built-in shadow.
 // The original colors stay in SourceGraphic. Only effects use this mask.
 const alpha=op("ComponentTransfer",{in:"SourceAlpha",result:"inkMask"});
 make(alpha,"feFuncA",{type:"linear",slope:2,intercept:-.6});
 const back=[],front=[];
 const sweeps=[];
 let seekTime=null;
 // Explicitly place sweep bands on a sampled frame. SMIL filter primitive
 // animations may be painted a frame late when a hidden renderer is paused.
 // Only the scrub/export instance is sampled; live instances retain SMIL.
 function positionSweep(sweep){
  if(seekTime===null){
   sweep.band.setAttribute("x",sweep.from);
   sweep.move.setAttribute("values",[sweep.from,sweep.to].join(";"));
   return;
  }
  sweep.move.remove();
  const progress=(seekTime%sweep.seconds)/sweep.seconds;
  sweep.band.setAttribute("x",sweep.from+(sweep.to-sweep.from)*progress);
 }
 svg.seekEffectTime=seconds=>{
  if(!Number.isFinite(seconds)||seconds<0)return;
  seekTime=seconds;
  svg.pauseAnimations();svg.setCurrentTime(seconds);
  for(const sweep of sweeps)positionSweep(sweep);
 };
 node.fitEffects=(width,height,b)=>{
  const x=b?b.x*width:0,y=b?b.y*height:0,w=b?b.w*width:width,h=b?b.h*height:height;
  const padX=pad+Math.max(0,(layer.border||0)*(layer.stretchX||100)/200);
  const padY=pad+Math.max(0,(layer.border||0)*(layer.stretchY||100)/200);
  const left=Math.min(x,0)-padX,top=Math.min(y,0)-padY;
  filter.setAttribute("x",left);filter.setAttribute("y",top);
  filter.setAttribute("width",Math.max(width,x+w)+padX-left);
  filter.setAttribute("height",Math.max(height,y+h)+padY-top);
  for(const sweep of sweeps){
   const band=Math.max(6,w*.12);
   sweep.band.setAttribute("width",band);
   sweep.band.setAttribute("y",top);
   sweep.band.setAttribute("height",filter.getAttribute("height"));
   [sweep.from,sweep.to]=sweep.reverse?[x+w+band,x-band]:[x-band,x+w+band];
   positionSweep(sweep);
   sweep.blur.setAttribute("stdDeviation",Math.min(40,band*.32));
  }
 };
 function place(e,name){
  if(!e.area){(e.kind==="shimmer"?front:back).push(name);return}
  const result=name+"Placed";
  if(e.area==="outline"){
   op("Morphology",{in:"inkMask",operator:"dilate",radius:4,result:"outer"});
   op("Morphology",{in:"inkMask",operator:"erode",radius:2,result:"inner"});
   op("Composite",{in:"outer",in2:"inner",operator:"out",result:"contour"});
  }
  op("Composite",{in:name,in2:e.area==="outline"?"contour":"inkMask",operator:e.area==="ambient"?"out":"in",result});
  (e.area==="ambient"?back:front).push(result);
 }
 for(const [index,e] of active.entries()){
  const i=e.intensity/100,kind=e.kind,name="paint"+index;
  const cycle=(n,k,values,seconds=1)=>make(n,"animate",{attributeName:k,values,dur:seconds*100/e.speed+"s",repeatCount:"indefinite"});
  const tint=(input,color,result,opacity=1)=>{
   op("Flood",{"flood-color":color,"flood-opacity":opacity,result:"color"});
   op("Composite",{in:"color",in2:input,operator:"in",result});
  };
  if(kind==="shimmer"||kind==="wipe"){
   // Slide a narrow band across the artwork, then cut it to the actual ink.
   const w=Math.max(6,layer.w*.12);
   const [from,to]=e.reverse?[layer.w+w,-w]:[-w,layer.w+w];
   const band=op("Flood",{x:from,y:-pad,width:w,height:layer.h+2*pad,"flood-color":e.color,"flood-opacity":i,result:"band"});
   const move=cycle(band,"x",[from,to].join(";"),2.5);
   const blur=op("GaussianBlur",{in:"band",stdDeviation:w*.32,result:"shine"});
   sweeps.push({band,move,blur,from,to,reverse:e.reverse,seconds:2.5*100/e.speed});
   if(kind==="wipe"){
    // Cut the moving light down to the perimeter, including interior
    // counters in letters and holes in masks, before adding any bloom.
    op("Morphology",{in:"inkMask",operator:"dilate",radius:2,result:"expanded"});
    op("Morphology",{in:"inkMask",operator:"erode",radius:3,result:"contracted"});
    op("Composite",{in:"expanded",in2:"contracted",operator:"out",result:"rim"});
    op("Composite",{in:"shine",in2:"rim",operator:"in",result:name});
    op("GaussianBlur",{in:name,stdDeviation:e.softness||5,result:"bloom"});
    const gain=op("ComponentTransfer",{in:"bloom",result:name+"soft"});
    make(gain,"feFuncA",{type:"linear",slope:2.5});
    if(e.core)tint(name+"soft",e.core,name+"soft");
    if(e.area){
     place(e,name+"soft");place(e,name);
    }else{
     back.push(name+"soft");front.push(name);
    }
    continue;
   }
   if(e.area==="ambient"){
    op("GaussianBlur",{in:"inkMask",stdDeviation:10,result:"spread"});
    op("Composite",{in:"shine",in2:"spread",operator:"in",result:name});
   }else if(e.area==="outline"){
    // The outline mask already includes both sides of each edge.
    op("Offset",{in:"shine",dx:0,result:name});
   }else op("Composite",{in:"shine",in2:"inkMask",operator:"in",result:name});
   place(e,name);continue;
  }
  if(kind==="fire"||kind==="electric"){
   const fire=kind==="fire",rise=fire?5+19*i:1;
   op("Morphology",{in:"inkMask",operator:"dilate",radius:fire?"1 "+rise*.52:1+i,result:"rim"});
   const lifted=op("Offset",{in:"rim",dy:-rise*.58,result:"lift"});
   if(fire)cycle(lifted,"dy",[-rise*.55,-rise*.87,-rise*.55].join(";"),.72);
   const noise=op("Turbulence",{type:"fractalNoise",baseFrequency:fire?".072 .025":".12 .12",numOctaves:2,seed:7,result:"noise"});
   cycle(noise,"baseFrequency",fire?".072 .025;.055 .045;.072 .025":".12 .12;.23 .19;.12 .12",fire?1.1:.28);
   op("DisplacementMap",{in:"lift",in2:"noise",scale:(fire?34:13)*i,xChannelSelector:"R",yChannelSelector:"G",result:"edge"});
   op("GaussianBlur",{in:"edge",stdDeviation:e.softness||(fire?1.6:.65),result:"soft"});
   tint("soft",e.color,name,i);place(e,name);
   op("GaussianBlur",{in:"inkMask",stdDeviation:2+3*i,result:"hot"});
   tint("hot",e.core||(fire?"#ffce63":e.color),name+"core",i);place(e,name+"core");continue;
  }
  const shadow=kind==="shadow";
  const blur=op("GaussianBlur",{in:"inkMask",stdDeviation:e.softness||(shadow?3+9*i:3+13*i),result:"halo"});
  if(kind==="pulse")cycle(blur,"stdDeviation",[2,e.softness||5+20*i,2].join(";"),1.8);
  op("Offset",{in:"halo",dx:shadow?8*i:0,dy:shadow?10*i:0,result:"shift"});
  const transfer=op("ComponentTransfer",{in:"shift",result:"boost"});
  make(transfer,"feFuncA",{type:"linear",slope:i*(shadow?1.4:3.5)});
  tint("boost",e.color,name);place(e,name);
 }
 const merge=op("Merge");
 for(const input of [...back,"SourceGraphic",...front])make(merge,"feMergeNode",{in:input});
 node.style.filter=[node.style.filter,"url(#"+id+")"].filter(Boolean).join(" ");
}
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
 Object.assign(node.style,{background:"transparent",border:"0",color:l.ink,overflow:"visible",fontFamily:cssFontFamily(l.font),fontWeight:l.weight,fontStyle:l.slant||"normal",containerType:"size",flexDirection:"column",alignItems:"stretch",justifyContent:"center",gap:0});
 const make=(tag,text,css={})=>{const n=document.createElement(tag);n.textContent=text;Object.assign(n.style,css);return n};
 const surfaceNode=decorate(make("div","",{position:"absolute",inset:"0",boxSizing:"border-box",background:isFrame?"transparent":s.bg,border:(surface.border||0)+"px solid "+s.edge,borderRadius:(l.layout==="round"?Math.min(l.w,l.h)/2:surface.radius)+"px",boxShadow:s.shadow}),isFrame?"border":"panel");
 if(isFrame&&surface.style!=="classic"&&surface.border>0&&surface.style!=="minimal"&&surface.style!=="neon"){
  // Paint only the rim; the camera opening remains genuinely transparent.
  Object.assign(surfaceNode.style,{border:surface.border+"px solid transparent",background:s.bg+" border-box",mask:"linear-gradient(#fff 0 0) padding-box,linear-gradient(#fff 0 0)",maskComposite:"exclude",WebkitMaskComposite:"xor"});
 }
 node.append(surfaceNode);
 const label=(text,factor=1,css={},key="title")=>{
  const p=part(key),n=decorate(make("div","",{position:"relative",fontFamily:cssFontFamily(p.font),fontWeight:p.weight,fontStyle:p.slant||"normal",color:p.ink,fontSize:"clamp(8px,"+(p.size/l.h*100*factor)+"cqh,"+(p.size*factor)+"px)",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",lineHeight:"1.12",...css}),key);
  if(p.material&&p.material!=="classic"){
   const look=looks[p.material]||looks.classic,span=document.createElement("span");
   setType(span,{message:text,textColor:p.ink,textSize:(p.size*factor)+"px",textWeight:p.weight,fx:{...look[2],font:p.font,slant:p.slant||"normal"}},90,"channel");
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
 node.style.padding=l.type==="screen"?Math.round(Math.min(l.w,l.h)*.06)+"px":l.layout==="compact"?"1cqh 2cqw":l.layout==="wide"?"1cqh 6cqw":"2cqh 4cqw";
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
// All path consumers share the same cubic geometry in editor and exported HTML.
function studioCurve(layer,w,h){
 const {points,handles,closed}=layer;
 if(!points?.length)return "";
 const xy=p=>p[0]*w/10000+","+p[1]*h/10000;
 let d="M"+xy(points[0]);
 for(let i=1;i<points.length+(closed?1:0);i++){
  const j=i%points.length,a=handles?.[i-1],b=handles?.[j];
  d+=a||b?" C"+xy(a?a.slice(2):points[i-1])+" "+xy(b||points[j])+" "+xy(points[j]):" L"+xy(points[j]);
 }
 return d+(closed?" Z":"");
}
function renderOverlayLayer(layer,editing=false,existingVideo=null){
 const node=document.createElement("div");
 node.className="suite-layer"+(editing?" suite-edit-layer":"");
 node.dataset.layerId=layer.id;
 node.style.mixBlendMode=layer.blend||"normal";
 Object.assign(node.style,{position:"absolute",left:layer.x+"px",top:layer.y+"px",width:layer.w+"px",height:layer.h+"px",boxSizing:"border-box",transform:"rotate("+layer.rotation+"deg)",opacity:String(layer.opacity/100),display:layer.visible?"flex":"none",alignItems:"center",justifyContent:{left:"flex-start",center:"center",right:"flex-end"}[layer.align]||"center"});
 const gradient=layer.paint==="linear"?"linear-gradient("+layer.paintAngle+"deg,"+layer.fill+","+layer.endColor+")":
  layer.paint==="radial"?"radial-gradient("+layer.fill+","+layer.endColor+")":null;
 if(layer.type==="text"&&layer.marquee){
  Object.assign(node.style,{overflow:"hidden",background:"rgba(0,0,0,"+layer.marquee.dimOpacity+")"});
 }else if(layer.type==="text"){
  // Scale the lettering independently of the layer's rotation and animation.
  const look=looks[layer.material]||looks.classic;
  const config={textColor:layer.fill,textSize:layer.size+"px",textWeight:layer.weight,fx:{...look[2],...layer.finishSettings,font:layer.font,slant:layer.slant||"normal"}};
  function typeset(message,small=false){
   const line=document.createElement("span");
   if(layer.border)Object.assign(config.fx,{stroke:layer.border,outline:layer.stroke});
   if(gradient)config.fx.fill="solid";
   setType(line,{...config,message},90,"channel",small);
   if(gradient)line.style.setProperty("--paint",gradient);
   Object.assign(line.style,{position:"relative",whiteSpace:"pre",display:"inline-block",maxWidth:"none",flex:"none"});
   return line;
  }
  const warp=layer.warp||"none",amount=(layer.strength??55)/100;
  const arc=warp==="circle"?Math.PI*(1+amount):warp==="none"?(layer.arc||0)*Math.PI/180:0;
  let face;
  if(layer.points?.length>=2&&layer.text){
   // Use the SVG arc length to position styled graphemes along any open or closed curve.
   const route=document.createElementNS("http://www.w3.org/2000/svg","path");
   const w=layer.w*100/layer.stretchX,h=layer.h*100/layer.stretchY;
   route.setAttribute("d",studioCurve(layer,w,h));
   const distance=route.getTotalLength();
   const chars=Array.from(new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(layer.text.replace(/\s/g," ")),s=>s.segment);
   const ctx=document.createElement("canvas").getContext("2d");
   ctx.font=(layer.slant||"normal")+" "+layer.weight+" "+layer.size+"px "+cssFontFamily(layer.font);
   const widths=chars.map(c=>Math.max(1,ctx.measureText(c).width+(config.fx.tracking||0)));
   const length=widths.reduce((a,b)=>a+b,0),ratio=Math.min(1,distance/length);
   let advance=(distance-length*ratio)*({left:0,center:.5,right:1}[layer.align]??.5);
   face=document.createElement("span");face.className="suitePathText";
   Object.assign(face.style,{position:"relative",display:"block",flex:"none",width:w+"px",height:h+"px"});
   if(distance>0)chars.forEach((c,i)=>{
    const at=advance+widths[i]*ratio/2,p=route.getPointAtLength(at);
    const a=route.getPointAtLength(at-.5),b=route.getPointAtLength(at+.5);
    advance+=widths[i]*ratio;
    const letter=typeset(c,true);
    Object.assign(letter.style,{position:"absolute",left:p.x+"px",top:p.y+"px",transform:"translate(-50%,-50%) rotate("+Math.atan2(b.y-a.y,b.x-a.x)+"rad) scale("+ratio+")"});
    face.append(letter);
   });
  }else if((!arc&&warp==="none")||!layer.text)face=typeset(layer.text);
  else{
   // Use advances instead of equal angles so narrow letters and spaces keep their widths.
   const chars=Array.from(new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(layer.text.replace(/\r?\n/g," ")),s=>s.segment);
   const ctx=document.createElement("canvas").getContext("2d");
   ctx.font=(layer.slant||"normal")+" "+layer.weight+" "+layer.size+"px "+cssFontFamily(layer.font);
   const widths=chars.map(c=>Math.max(1,ctx.measureText(c).width+(config.fx.tracking||0)));
   const length=widths.reduce((a,b)=>a+b,0),radius=arc?length/arc:0;
   const width=!arc?length:arc>Math.PI?2*radius:2*radius*Math.sin(arc/2),rise=radius*(1-Math.cos(arc/2));
   face=document.createElement("span");face.className="suiteArc";
   Object.assign(face.style,{position:"relative",display:"block",flex:"none",width:width+"px",height:Math.abs(rise)+layer.size+"px"});
   let advance=0;
   chars.forEach((c,i)=>{
    const center=advance+widths[i]/2,t=center/length;
    const angle=(t-.5)*arc;
    advance+=widths[i];
    const place=document.createElement("span");
    Object.assign(place.style,{position:"absolute",left:width/2+radius*Math.sin(angle)+"px",top:layer.size/2+Math.max(0,-rise)+radius*(1-Math.cos(angle))+"px",transform:"translate(-50%,-50%) rotate("+angle+"rad)",display:"flex"});
    if(!arc){
     const wave=warp==="wave"||warp==="double",phase=t*Math.PI*(warp==="double"?4:2);
     const bulge=Math.sin(t*Math.PI)*amount;
     const sy=warp==="bulge"?1+bulge:warp==="pinch"?1-bulge*.75:warp==="perspective"?1+(2*t-1)*amount*.8:warp==="bubble"?1+amount*(i%2?.23:.7):1;
     const y=wave?Math.sin(phase)*layer.size*amount:warp==="bubble"?(i%2?1:-1)*amount*layer.size*.15:0;
     Object.assign(place.style,{left:center+"px",top:layer.size/2+y+"px",transform:"translate(-50%,-50%) scaleY("+sy+")"});
    }
    place.append(typeset(c,true));face.append(place);
   });
  }
  face.style.transformOrigin=layer.points?"center":layer.align+" center";
  face.style.scale=(layer.stretchX||100)/100+" "+(layer.stretchY||100)/100;
  if(editing){
   // The visible glyphs can extend past the layout frame on either side.
   if(face.matches?.(".suiteArc,.suitePathText")){
    for(const letter of face.children)letter.style.pointerEvents="auto";
   }else face.style.pointerEvents="auto";
  }
  node.append(face);
 }else if(["camera","lowerthird","social","scoreboard","goal","banner","chatframe","screen"].includes(layer.type)){
  renderStreamComponent(node,layer,editing);
 }else if(layer.type==="drawing"){
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg"),b=layer.inkBox;
  svg.setAttribute("viewBox",[b.x,b.y,b.w,b.h].join(" "));
  svg.setAttribute("preserveAspectRatio","none");
  Object.assign(svg.style,{width:"100%",height:"100%",overflow:"visible",pointerEvents:"none"});
  if(editing)node.style.pointerEvents="none";
  for(const stroke of layer.strokes){
   const path=document.createElementNS(svg.namespaceURI,"path");
   path.dataset.strokeId=stroke.id;
   path.setAttribute("d",studioCurve(stroke,stroke.w,stroke.h));
   path.setAttribute("transform","translate("+stroke.x+" "+stroke.y+")");
   path.setAttribute("fill",stroke.closed?stroke.fill:"none");path.setAttribute("stroke",stroke.stroke);
   path.setAttribute("stroke-width",stroke.border);path.setAttribute("stroke-linecap",stroke.cap);
   path.setAttribute("stroke-linejoin","round");
   if(stroke.dash!=="solid")path.setAttribute("stroke-dasharray",stroke.dash==="dotted"?stroke.border*.1+" "+stroke.border*2:stroke.border*3+" "+stroke.border*2);
   if(editing)path.style.pointerEvents="visiblePainted";
   svg.append(path);
  }
  node.append(svg);
 }else if(layer.type==="path"){
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
  const path=document.createElementNS(svg.namespaceURI,"path");
  svg.setAttribute("viewBox","0 0 10000 10000");svg.setAttribute("preserveAspectRatio","none");
  Object.assign(svg.style,{width:"100%",height:"100%",overflow:"visible",pointerEvents:"none"});
  if(layer.points.length>1)path.setAttribute("d",studioCurve(layer,10000,10000));
  path.setAttribute("fill",layer.closed?layer.fill:"none");
  path.setAttribute("stroke",layer.stroke);
  path.setAttribute("stroke-width",layer.border);
  path.setAttribute("vector-effect","non-scaling-stroke");
  path.setAttribute("stroke-linecap","round");path.setAttribute("stroke-linejoin","round");
  if(editing){node.style.pointerEvents="none";path.style.pointerEvents="visiblePainted"}
  svg.append(path);node.append(svg);
 }else if(layer.type==="image"||layer.type==="video"){
  const video=layer.type==="video";
  if(layer.source&&(!video||/^data:video\/(webm|mp4);base64,[a-z0-9+/=]+$/i.test(layer.source))){
   const img=video&&existingVideo||document.createElement(video?"video":"img");
   if(video){
    img.muted=img.defaultMuted=img.loop=img.playsInline=true;
    img.preload="auto";img.autoplay=!document.documentElement?.dataset?.suiteStill;
   }else img.alt="";
   // Assigning an identical src still resets Chromium playback. Retain the
   // decoded element only for a same-document/session, same-source edit.
   if(!video||!existingVideo)img.src=layer.source;img.draggable=false;
   node.style.overflow="hidden";
   const masks={oval:"ellipse(50% 50% at center)",rounded:"inset(0 round 12%)",diamond:"polygon(50% 0,100% 50%,50% 100%,0 50%)"};
   if(masks[layer.mask])node.style.clipPath=masks[layer.mask];
   if(layer.mask==="path"&&layer.maskPath?.points.length>=3)
    node.style.clipPath='path("'+studioCurve(layer.maskPath,layer.w,layer.h)+'")';
   const z=(layer.magnify||100)/100;
   img.style.transformOrigin=(layer.mirrorX?50:layer.imageX??50)+"% "+(layer.mirrorY?50:layer.imageY??50)+"%";
   img.style.transform="scale("+(layer.mirrorX?-z:z)+","+(layer.mirrorY?-z:z)+")";
   img.style.filter="brightness("+(layer.brightness??100)+"%) contrast("+(layer.contrast??100)+"%) saturate("+(layer.saturation??100)+"%) hue-rotate("+(layer.hue||0)+"deg) blur("+(layer.soften||0)+"px)";
   Object.assign(img.style,{width:"100%",height:"100%",objectFit:layer.imageFit||"contain",objectPosition:(layer.imageX??50)+"% "+(layer.imageY??50)+"%",pointerEvents:"none"});node.append(img)}
 }else{
  Object.assign(node.style,{background:layer.type==="camera"?"transparent":layer.style==="classic"?layer.fill:componentStyle(layer).bg,border:layer.border+"px solid "+(layer.style==="classic"?layer.stroke:componentStyle(layer).edge),boxShadow:layer.style==="classic"?"none":componentStyle(layer).shadow,borderRadius:layer.type==="ellipse"?"50%":layer.radius+"px"});
  if(gradient)node.style.background=gradient;
  if(layer.type==="ring"){node.style.background="transparent";node.style.borderRadius="50%";node.style.border=Math.max(1,layer.border)+"px solid "+(layer.style==="classic"?layer.stroke:componentStyle(layer).edge)}
  const polygons={triangle:"polygon(50% 0,100% 100%,0 100%)",diamond:"polygon(50% 0,100% 50%,50% 100%,0 50%)",hexagon:"polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)",arrow:"polygon(0 30%,65% 30%,65% 0,100% 50%,65% 100%,65% 70%,0 70%)"};if(polygons[layer.type])node.style.clipPath=polygons[layer.type];
  if(editing&&layer.type==="camera"){
   const tag=document.createElement("span");tag.className="suite-camera-label";tag.textContent="CAMERA · TRANSPARENT";node.append(tag);
  }
 }
 if(layer.parts&&typeof node.querySelectorAll==="function"){
  for(const n of node.querySelectorAll("[data-suite-part]")){
   const p=layer.parts[n.dataset.suitePart];if(!p?.effects?.length)continue;
   let target=n;
   if(n.style.mask){
    target=document.createElement("div");
    Object.assign(target.style,{position:"absolute",inset:"0"});
    n.replaceWith(target);target.append(n);
   }
   applyOverlayEffects(target,{...layer,...p},p.effects);
  }
 }
 // Clip on an inner surface so the outer silhouette filter can extend past it.
 if((node.style.clipPath||["image","video"].includes(layer.type))&&layer.effects?.some(e=>e.enabled&&e.intensity)){
  const face=document.createElement("div");
  Object.assign(face.style,{position:"absolute",inset:"0",boxSizing:"border-box"});
  for(const prop of ["clipPath","background","border","borderRadius","boxShadow","overflow"]){
   face.style[prop]=node.style[prop];node.style[prop]="";
  }
  face.append(...node.childNodes);node.append(face);
 }
 applyOverlayEffects(node,layer,layer.effects);
 return node;
}
function applyOverlayMotion(node,l,doc,preview=false){
 const m=l.motion||{},animations=[];if(typeof node.animate!=="function"||!l.visible)return animations;
 const animate=(frames,options)=>{const a=node.animate(frames,options);animations.push(a);return a},duration=Math.max(500,(m.seconds||12)*1000),transition=(m.transition||.6)*1000;
 if(m.frames?.length){
  const last=Math.max(.01,m.frames.at(-1).time);
  const frames=m.frames.map(f=>({offset:f.time/last,easing:f.ease||m.easing||"linear",translate:f.x+"px "+f.y+"px",scale:String(f.scale/100),rotate:f.angle+"deg",opacity:f.opacity/100*l.opacity/100}));
  if(frames[0].offset>0)frames.unshift({offset:0,easing:m.easing||"linear",translate:"0px 0px",scale:"1",rotate:"0deg",opacity:l.opacity/100});
  if(frames.length===1)frames.push({...frames[0],offset:1});
  const repeat=m.repeat&&!doc.alert&&!preview&&m.frames.at(-1).time>0;
  animate(frames,{duration:last*1000,fill:"both",easing:"linear",iterations:repeat?Infinity:1,direction:repeat&&m.repeat==="alternate"?"alternate":"normal"});
  return animations;
 }
 if(m.kind==="scroll"){
  const b=node.artBounds||{x:0,y:0,w:1,h:1};
  const a=l.rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const dx=(b.x+b.w/2-.5)*l.w,dy=(b.y+b.h/2-.5)*l.h;
  const cx=l.x+l.w/2+dx*c-dy*s,cy=l.y+l.h/2+dx*s+dy*c;
  const pad=node.fitEffects?85:0;
  const w=(Math.abs(c)*b.w*l.w+Math.abs(s)*b.h*l.h)/2+pad;
  const h=(Math.abs(s)*b.w*l.w+Math.abs(c)*b.h*l.h)/2+pad;
  const left=(-w-cx)+"px 0px",right=(doc.width+w-cx)+"px 0px";
  const top="0px "+(-h-cy)+"px",bottom="0px "+(doc.height+h-cy)+"px";
  const [from,to]=m.direction==="right"?[left,right]:m.direction==="up"?[bottom,top]:m.direction==="down"?[top,bottom]:[right,left];
  animate([{translate:from},{translate:to}],{duration,iterations:preview?1:Infinity,easing:"linear"});
 }else if(m.kind==="float"||m.kind==="sway"){
  const delta=m.kind==="float"?"0px -24px":"24px 0px";
  animate([{translate:"0px 0px"},{translate:delta},{translate:"0px 0px"}],{duration,iterations:preview?1:Infinity,easing:"ease-in-out"});
 }
 const opacity=l.opacity/100;
 if(m.entrance&&m.entrance!=="none"){
  const frames=m.entrance==="zoom"?[{scale:".65",opacity:0},{scale:"1",opacity}]:[{opacity:0},{opacity}];
  animate(frames,{duration:transition,easing:"ease-out",fill:"backwards"});
 }
 if(m.exit&&m.exit!=="none"&&(m.hold>0||preview)){
  const delay=(m.hold>0?m.hold:2)*1000+(m.entrance!=="none"?transition:0);
  const frames=m.exit==="zoom"?[{scale:"1",opacity},{scale:".65",opacity:0}]:[{opacity},{opacity:0}];
  animate(frames,{delay,duration:transition,easing:"ease-in",fill:preview?"none":"forwards"});
 }
 return animations;
}
// One clock per layer. Read elapsed wall time rather than counting ticks so
// hidden scenes and delayed frames resume at the correct second.
function timerLabel(layer,now,origin){
 const t=layer.timer;
 const left=Math.max(0,Math.ceil(((t.target||origin+t.seconds*1000)-now)/1000));
 if(!left&&t.finish==="hide")return "";
 if(!left&&t.finish==="message")return t.message;
 const pad=n=>String(n).padStart(2,"0");
 const hours=Math.floor(left/3600),minutes=Math.floor(left/60)%60;
 const time=(hours?pad(hours)+":":"")+pad(minutes)+":"+pad(left%60);
 return layer.text.includes("{timer}")?layer.text.replaceAll("{timer}",time):[layer.text,time].filter(Boolean).join(" ");
}
function renderOverlayDocument(stage,doc,editing=false,origins=new Map(),continueMedia=false){
 // Keep media identity scoped by document and event, never across real event
 // playback, explicit repeat, opening another design or changed source bytes.
 const mediaScope=JSON.stringify([doc.sourceId,doc.alert?.type||null]),previousVideos=new Map(),resume=[];
 if(continueMedia&&stage.mediaScope===mediaScope){
  for(const node of stage.querySelectorAll(".suite-layer")){
   const video=node.querySelector("video");if(video&&!video.error)previousVideos.set(node.dataset.layerId,{video,playing:!video.paused});
  }
 }
 stage.stopTickers?.();stage.mediaScope=mediaScope;
 const renderLayer=l=>{
  const previous=l.type==="video"?previousVideos.get(l.id):null;
  const retained=previous?.video.getAttribute("src")===l.source?previous:null;
  if(retained?.playing)resume.push(retained.video);
  return renderOverlayLayer(l,editing,retained?.video);
 };
 const clockStart=Date.now(),clocks=[];
 if(doc.layers.some(l=>l.timer&&l.visible)){
  doc={...doc,layers:doc.layers.map((layer,index)=>{
   if(!layer.timer||!layer.visible)return layer;
   const old=origins.get(layer.id),seconds=layer.timer.seconds;
   const origin=old?.seconds===seconds?old.origin:clockStart;
   origins.set(layer.id,{origin,seconds});
   const text=timerLabel(layer,clockStart,origin);
   clocks.push({index,origin,layer,text});
   return {...layer,text};
  })};
 }
 // Composite a shared stack once on consecutive group members. Interleaved
 // layers keep their z-order and per-member filters instead of being moved.
 const nodes=[],stack=[];
 for(let start=0;start<doc.layers.length;){
  const first=doc.layers[start];
  let end=start+1;
  if(first.group&&first.effects?.some(f=>f.enabled&&f.intensity)){
   const key=JSON.stringify(first.effects);
   while(end<doc.layers.length&&doc.layers[end].group===first.group&&JSON.stringify(doc.layers[end].effects)===key)end++;
  }
  if(end===start+1){
   const node=renderLayer(first);nodes.push(node);stack.push(node);
  }else{
   const group=document.createElement("div");
   group.dataset.effectGroup=first.group;
   Object.assign(group.style,{position:"absolute",left:"0",top:"0",width:doc.width+"px",height:doc.height+"px",pointerEvents:"none"});
   for(const l of doc.layers.slice(start,end)){
    const node=renderLayer({...l,effects:[]});
    if(editing)node.style.pointerEvents="auto";
    nodes.push(node);group.append(node);
   }
   applyOverlayEffects(group,{w:doc.width,h:doc.height},first.effects);
   stack.push(group);
  }
  start=end;
 }
 stage.replaceChildren(...stack);
 for(const video of resume)if(video.autoplay)video.play().catch(()=>{});
 // Measure in layer axes before starting motion. Batch writes and reads so
 // an entire scene needs one layout, independent of the number of letters.
 // Use local coordinates so zoom and rotation never inflate the handles.
 // Include each glyph on curves, cubic extrema on paths and projecting parts
 // such as a camera nameplate. Blur is paint, not a resize handle.
 function measure(node,l){
  const frame=node.getBoundingClientRect(),face=node.firstElementChild;
  if(!frame.width||!frame.height||!face)return;
  if(l.type==="drawing")return {x:0,y:0,w:1,h:1};
  const text=l.type==="text",path=l.type==="path";
  const parts=path?[node.querySelector("path")]:text?
   (face.matches(".suiteArc,.suitePathText")?face.children:[face]):node.querySelectorAll("[data-suite-part]");
  let x=text||path?Infinity:0,y=x,right=text||path?-Infinity:1,bottom=right;
  for(const part of parts){
   const r=part?.getBoundingClientRect();
   if(!r||(!path&&(!r.width||!r.height)))continue;
   const px=path?Math.max(.5,l.border/2)/l.w:0,py=path?Math.max(.5,l.border/2)/l.h:0;
   x=Math.min(x,(r.left-frame.left)/frame.width-px);
   y=Math.min(y,(r.top-frame.top)/frame.height-py);
   right=Math.max(right,(r.right-frame.left)/frame.width+px);
   bottom=Math.max(bottom,(r.bottom-frame.top)/frame.height+py);
  }
  if(right>x&&bottom>y)return {x,y,w:right-x,h:bottom-y};
 }
 function measureBatch(items){
  const labels=[];
  for(const {node,l} of items){
   if(!l.visible||l.marquee||!node.getBoundingClientRect)continue;
   if(!editing&&!node.fitEffects&&l.motion?.kind!=="scroll"&&!l.parts)continue;
   labels.push({node,l,transform:node.style.transform,rotate:node.style.rotate});
   node.style.transform="none";
   node.style.setProperty("rotate","none","important");
  }
  for(const {node,l} of labels){
   node.artBounds=measure(node,l);
   for(const part of node.querySelectorAll("[data-suite-part]")){
    const target=part.fitEffects?part:part.parentElement;
    if(target?.fitEffects&&target!==node)target.fitEffects(target.offsetWidth,target.offsetHeight);
   }
  }
  for(const {node,l,transform,rotate} of labels){
   node.style.transform=transform;
   node.style.setProperty("rotate",rotate);
   node.fitEffects?.(l.w,l.h,node.artBounds);
  }
 }
 const items=doc.layers.map((l,i)=>({l,node:nodes[i]}));
 measureBatch(items);
 // Web fonts can arrive after the first layout. Rebuild just the lettering
 // so curved advances, handles and sweep range use the resolved typeface.
 let disposed=false;
 if(document.fonts?.status==="loading")document.fonts.ready.then(()=>{
  if(disposed)return;
  const labels=items.filter(({l,node})=>l.visible&&l.type==="text"&&!l.marquee&&node.isConnected);
  for(const {l,node} of labels){
   const clock=clocks.find(c=>c.layer.id===l.id);
   const text=clock?clock.text:l.text;
   const next=renderOverlayLayer({...l,text,effects:[]},editing);
   node.firstElementChild.replaceWith(next.firstElementChild);
  }
  measureBatch(labels);
  stage.onArtworkMeasured?.();
 });
 const groups=[],layouts=[];
 const started=Date.now(),full=doc.breakLength||doc.alert?.seconds||90,elapsed=doc.breakElapsed||0;
 const still=document.documentElement?.dataset?.suiteStill;
 doc.layers.forEach((l,i)=>{
  if(!l.marquee||!l.visible)return;
  const m=l.marquee,line=document.createElement("span"),surface=nodes[i];
  const c={...placement(m),message:l.text,seconds:m.seconds,textColor:l.fill,textSize:l.size+"px",textWeight:l.weight,
   fx:{...(m.fx||looks[l.material]?.[2]),font:l.font,slant:l.slant}};
  if(editing||still==="true")Object.assign(c,{motion:"static",enterEffect:"none",exitEffect:"none"});
  surface.append(line);
  let bounds={width:l.w,height:l.h};
  const resize=()=>{
   if(!stage.tickerBounds||c.motion==="static")return;
   bounds=stage.tickerBounds(["up","down"].includes(c.direction)?"y":"x",l);
   for(const key of ["left","top","width","height"])surface.style[key]=bounds[key]+"px";
  };
  resize();
  const group=createTickerGroup(surface,line,c,m.channelDisplay||doc.breakChannel||"Overlay Studio",full,elapsed,!doc.alert,()=>bounds);
  if(stage.tickerBounds)layouts.push(()=>{resize();group.layout()});
  group.ink(full-elapsed);group.seek(elapsed);groups.push(group);
 });
 let clockInterval;
 if(clocks.length&&!editing){
  const update=now=>{
   let running=false;
   for(const clock of clocks){
    const {layer,origin,index}=clock,t=layer.timer;
    running||=(t.target||origin+t.seconds*1000)>now;
    const text=timerLabel(layer,now,origin);
    if(text===clock.text)continue;
    clock.text=text;
    // Keep the animated layer, keyframes and effect stack alive between ticks.
    const node=nodes[index];
    const face=renderOverlayLayer({...layer,text,effects:[]}).firstElementChild;
    node.firstElementChild.replaceWith(face);
    node.style.visibility=text?"":"hidden";
    if(node.fitEffects&&text)measureBatch([{node,l:layer}]);
   }
   if(!running&&clockInterval){clearInterval(clockInterval);clockInterval=null}
  };
  stage.seekTimers=seconds=>{
   clearInterval(clockInterval);clockInterval=null;
   update(clockStart+seconds*1000);
  };
  if(!still)clockInterval=setInterval(()=>update(Date.now()),200);
 }
 let timer;
 if(groups.length&&!editing){
  const seekClocks=stage.seekTimers;
  const sample=seconds=>{for(const g of groups)g.seek(elapsed+seconds)};
  stage.seekTimers=seconds=>{clearInterval(timer);timer=null;seekClocks?.(seconds);sample(seconds)};
  if(!still&&doc.layers.some(l=>l.marquee&&l.text.includes("{remaining}")))
   timer=setInterval(()=>sample((Date.now()-started)/1000),200);
 }
 if(layouts.length)stage.reflowTickers=()=>layouts.forEach(fn=>fn());
 stage.stopTickers=()=>{disposed=true;for(const video of stage.querySelectorAll?.("video")||[])video.pause();stage.seekTimers=null;if(clockInterval)clearInterval(clockInterval);stage.reflowTickers=null;if(timer)clearInterval(timer);for(const g of groups)g.dispose();stage.stopTickers=null};
 if(!editing&&document.documentElement?.dataset.suiteStill!=="true")nodes.forEach((node,i)=>applyOverlayMotion(node,doc.layers[i],doc));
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
 const renderSource=studioCurve.toString()+"\n"+applyOverlayEffects.toString()+"\n"+componentStyle.toString()+"\n"+renderStreamComponent.toString()+"\n"+renderOverlayLayer.toString()+"\n"+applyOverlayMotion.toString()+"\n"+renderOverlayDocument.toString();
 const helpers=[createOverlayModel,timerLabel,alertSample,eventDesign,afterAlert,runStudioOutput].map(fn=>fn.toString()).join("\n");
 const listener=doc.alert?listenForAlert.toString():"null";
 const runtime=helpers+"\n"+engine+"\n"+presetSource+"\n"+renderSource+"\n"+`const doc=JSON.parse(document.getElementById("twitch-overlay-project").textContent);
 const stage=document.getElementById("suite-output");
 stage.style.width=doc.width+"px";stage.style.height=doc.height+"px";
 let visible=doc;
 runStudioOutput(stage,doc,createOverlayModel(),${listener},design=>{visible=design;fit()});
 function fit(){const doc=visible,o=doc.output||{width:doc.width,height:doc.height,fit:"fit"}, ox=o.width/doc.width,oy=o.height/doc.height, a=o.fit==="stretch"?ox:Math.min(ox,oy),b=o.fit==="stretch"?oy:a;const sx=innerWidth/o.width,sy=innerHeight/o.height;stage.style.transform="translate("+((o.width-doc.width*a)/2*sx)+"px,"+((o.height-doc.height*b)/2*sy)+"px) scale("+(a*sx)+","+(b*sy)+")"}
 addEventListener("resize",fit);fit();`;
 return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Twitch Overlay</title><style>'+css+'\nhtml,body{margin:0;width:100%;height:100%;overflow:hidden;background:transparent}#suite-output{position:absolute;left:0;top:0;overflow:hidden;transform-origin:top left}.suite-layer{margin:0}.suite-layer img{display:block}</style></head><body><div id="suite-output"></div><script type="application/json" id="twitch-overlay-project">'+data+'</script><script>'+runtime.replace(/<\/script/gi,"<\\/script")+'</script></body></html>';
}

function alertSample(type){
 const name="Overlay Studio";
 return {user_name:name,broadcaster_user_name:name,message:{text:"Great stream!"},...({
  raid:{from_broadcaster_user_name:name,viewers:42},cheer:{bits:500},gift:{total:5},resub:{cumulative_months:12},ad:{duration_seconds:90}
 })[type]};
}
function eventDesign(project,event){
 if(!project.alert)return project;
 event=event&&typeof event==="object"&&!Array.isArray(event)?event:{};
 // A malformed EventSub value may not be a string; coercing an arbitrary
 // object (including one with a shadowed toString) must not stall playback.
 const scalar=(...values)=>values.find(v=>typeof v==="number"&&Number.isFinite(v)||typeof v==="string"&&v!=="");
 const fields={
  user:event.is_anonymous===true?"Anonymous":scalar(event.from_broadcaster_user_name,event.user_name,"Anonymous"),
  channel:scalar(event.to_broadcaster_user_name,event.broadcaster_user_name)||"",
  amount:scalar(event.bits,event.total,event.cumulative_months,event.viewers,event.duration_seconds,1),
  message:scalar(event.message?.text,event.message)||""
 };
 const layers=project.layers.map(layer=>{
  const copy={...layer};
  for(const key of ["text","subtitle","value","right","rightValue"])
   copy[key]=layer[key].replace(/\{(user|channel|amount|message)\}/g,(_,k)=>String(fields[k]).slice(0,160));
  return copy;
 });
 return {...project,layers,...(project.alert.type==="ad"?{breakChannel:fields.channel}:{})};
}
// Finite timelines own their end. Ambient loops never block the next notification.
function afterAlert(stage,design,advance){
 let active=true,timer;
 const finish=()=>{if(active){active=false;clearTimeout(timer);advance()}};
 const explicit=design.alert&&design.layers.some(l=>l.visible&&(
  l.motion.frames.at(-1)?.time>0||(l.motion.hold>0&&l.motion.exit!=="none")
 ));
 const finite=(stage.getAnimations?.({subtree:true})||[]).filter(a=>{
  const end=a.effect?.getComputedTiming().endTime;
  return Number.isFinite(end)&&end>0&&a.playbackRate>0;
 });
 const end=Math.max(0,...finite.map(a=>a.effect.getComputedTiming().endTime/a.playbackRate));
 if(explicit&&finite.length){
  timer=setTimeout(finish,end+1500);
  Promise.allSettled(finite.map(a=>a.finished)).then(finish);
 }else timer=setTimeout(finish,Math.max(end,(design.alert?.seconds||10)*1000));
 return ()=>{active=false;clearTimeout(timer)};
}
function runStudioOutput(stage,project,model,listen,fit=()=>{}){
 const still=document.documentElement.dataset.suiteStill;
 const designs=model.alertDesigns(project);
 const queue=[];
 let playing=false;
 const savedOrigins=new Map();
 let liveOrigins=new Map();
 function render(design,event,origins,continueMedia=false){
  stage.style.width=design.width+"px";stage.style.height=design.height+"px";
  fit(design);
  renderOverlayDocument(stage,eventDesign(design,event),false,origins,continueMedia);
 }
 // Rehearsal is a leased, independent visual state. The published event
 // queue always has priority and never receives synthetic endless events.
 let session=null,expiry,revision,rehearsal,cancelRepeat;
 function clearRehearsal(){cancelRepeat?.();cancelRepeat=null}
 function clearFrame(){stage.stopTickers?.();stage.replaceChildren()}
 function paintRehearsal(continueMedia=false){
  clearRehearsal();
  if(playing||!session||!rehearsal)return;
  const design=rehearsal;
  try{render(design,design.alert?alertSample(design.alert.type):null,liveOrigins,continueMedia)}catch{console.warn("Could not render Studio rehearsal");stopSession();return}
  if(design.alert){
   cancelRepeat=afterAlert(stage,design,()=>{
    if(!playing&&rehearsal===design){liveOrigins.clear();paintRehearsal()}
   });
  }else{
   const end=Math.max(0,...(stage.getAnimations?.({subtree:true})||[]).map(a=>a.effect?.getComputedTiming().endTime).filter(Number.isFinite));
   if(end&&design.layers.some(l=>l.motion.frames.length||l.motion.exit!=="none"&&l.motion.hold>0)){
    const timer=setTimeout(paintRehearsal,Math.max(500,end));
    cancelRepeat=()=>clearTimeout(timer);
   }
  }
 }
 function idle(){
  if(session&&rehearsal)paintRehearsal();
  else if(!project.alert)render(project,null,savedOrigins);
  else clearFrame();
 }
 function stopSession(){
  clearTimeout(expiry);clearRehearsal();session=null;rehearsal=null;media.clear();clearParts();liveOrigins.clear();
  if(!playing)idle();
 }
 // One staging buffer per receiver. No URLs, files or scripts are loaded
 // from transport packets. Incomplete transfers never replace the live frame.
 let incoming,discard,media=new Map();
 function clearParts(){clearTimeout(discard);incoming=null}
 if(!still)addEventListener("OverlayStudioPart",e=>{
  try{
   const d=typeof e.detail==="string"?JSON.parse(e.detail):e.detail;
   if(d?.target!==project.sourceId)return;
   const {id,i,total,part}=d,block=128*1024;
   if(typeof id!=="string"||id.length>64||!Number.isInteger(total)||total<1||
      total>Math.ceil(model.projectBytes/block)+4||typeof part!=="string"||part.length>block)return;
   if(i===0)incoming={id,total,parts:[]};
   if(!incoming||incoming.id!==id||incoming.total!==total||i!==incoming.parts.length)return;
   incoming.parts.push(part);
   clearTimeout(discard);
   if(i+1<total){discard=setTimeout(clearParts,20000);return}
   const wire=incoming.parts.join("");clearParts();
   const {name,json,added}=JSON.parse(wire);
   if(!["OverlayStudioLive","OverlayStudioPreview"].includes(name))return;
   const supplied=new Map(added),used=new Map();
   let bytes=json.length;
   const detail=JSON.parse(json,(key,v)=>{
    if(key!=="source"||!v||typeof v!=="object")return v;
    const value=supplied.get(v.asset)??media.get(v.asset);
    if(typeof value!=="string"||!value.startsWith("data:")||(bytes+=value.length)>model.projectBytes+block)
     throw Error("Missing or invalid asset");
    used.set(v.asset,value);return value;
   });
   if(!detail.design)return;
   dispatchEvent(new CustomEvent(name,{detail:{...detail,target:project.sourceId}}));
   if(name==="OverlayStudioLive"&&session===detail.session&&revision===detail.revision)media=used;
  }catch{clearParts();console.warn("Incomplete Studio preview")}
 });
 // Resolve references only inside the matching saved event. A missing
 // reference cancels the entire draft before playback or queue insertion.
 function restoreMedia(draft){
  const restore=design=>{
   const saved=designs.find(v=>v.alert?.type===design.alert?.type);
   const layers=design.layers.map(l=>{
    if(!l.savedMedia)return l;
    const original=saved?.layers.find(a=>a.id===l.id&&a.type===l.type);
    if(draft.sourceId!==project.sourceId||!original?.source)throw Error("Refresh saved media in OBS");
    return {...l,source:original.source};
   });
   return {...design,layers};
  };
  return model.normalize({...restore(draft),variants:(draft.variants||[]).map(restore)});
 }
 if(!still)addEventListener("OverlayStudioLive",e=>{
  try{
   const d=typeof e.detail==="string"?JSON.parse(e.detail):e.detail;
   if(d?.target!==project.sourceId||typeof d.session!=="string"||!d.session)return;
   if(d.stop){if(session===d.session)stopSession();return}
   if(d.design&&(session!==d.session||revision!==d.revision)){
    if(d.design.sourceId!==project.sourceId&&project.layers.length)return;
    const design=restoreMedia(d.design);
    const sameSession=session===d.session&&rehearsal?.alert?.type===design.alert?.type&&rehearsal?.sourceId===design.sourceId;
    if(!sameSession)liveOrigins.clear();
    for(const id of liveOrigins.keys())if(!design.layers.some(l=>l.id===id&&l.timer))liveOrigins.delete(id);
    session=d.session;revision=d.revision;rehearsal=design;
    if(!playing)paintRehearsal(sameSession);
   }
   if(session!==d.session)return;
   clearTimeout(expiry);expiry=setTimeout(stopSession,20000);
  }catch{console.warn("Invalid Studio live preview")}
 });
 function next(){
  playing=false;clearRehearsal();clearFrame();
  if(queue.length){
   const {design,event,expires,length}=queue.shift();
   if(expires){
    const remaining=Math.min(length,(expires-Date.now())/1000);
    if(remaining<=0)return next();
    playing=true;
    try{render({...design,breakLength:length,breakElapsed:length-remaining},event);setTimeout(next,remaining*1000)}
    catch{console.warn("Could not render Studio ad event");next()}
    return;
   }
   playing=true;
   try{render(design,event);afterAlert(stage,design,next)}
   catch{console.warn("Could not render Studio alert event");next()}
  }else if(!project.alert||session)idle();
 }
 function enqueue(design,event,live=false){
  if(!design||queue.length>=50||!event||typeof event!=="object"||Array.isArray(event))return;
  const timed=live&&design.alert?.type==="ad";
  const duration=event.duration_seconds;
  if(timed&&(!Number.isFinite(duration)||duration<=0))return;
  const length=timed?Math.min(3600,duration):0;
  const start=length?Date.parse(event.started_at):NaN;
  const expires=length?(Number.isFinite(start)?Math.min(Date.now(),start):Date.now())+length*1000:0;
  queue.push({design,event,expires,length});
  if(!playing)next();
 }
 if(still){render(project,alertSample(project.alert?.type));return}
 if(!project.alert)render(project,null,savedOrigins);
 else listen(project,model.triggers,(event,type)=>enqueue(designs.find(d=>d.alert.type===type),event,true));
 // Local automation and Twitch both route through the same in-memory FIFO.
 addEventListener("OverlayStudioTrigger",e=>{
  try{
   const d=typeof e.detail==="string"?JSON.parse(e.detail):e.detail;
   if(d?.target!==project.sourceId)return;
   if(!project.alert){
    if(d.type==="replay"&&!playing&&!session){savedOrigins.clear();render(project,null,savedOrigins)}
    return;
   }
   for(const design of designs){
    const type=design.alert.type;
    if(d.type==="all"||d.type===type)enqueue(design,d.event||alertSample(type));
   }
  }catch{console.warn("Invalid studio trigger")}
 });
 addEventListener("OverlayStudioPreview",e=>{
  try{
   const d=typeof e.detail==="string"?JSON.parse(e.detail):e.detail;
   if(session||d?.target!==project.sourceId||!d.design)return;
   const design=restoreMedia(d.design);
   if(design.sourceId!==project.sourceId&&project.layers.length)return;
   const batch=d.all===true?model.alertDesigns(design):[design];
   for(const item of batch)enqueue(item,alertSample(item.alert?.type));
  }catch{console.warn("Invalid studio preview")}
 });
}
