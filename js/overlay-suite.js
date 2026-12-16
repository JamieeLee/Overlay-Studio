// Visual authoring workspace. Arbitrary imported HTML stays isolated in Custom HTML mode.
(()=>{
 // The legacy ad-editor VM regression harness has no real document root.
 if(!document.documentElement||!el("suiteCanvas"))return;
 const M=OverlayModel,field=el("suiteCode"),preview=el("suitePreview"),status=el("suiteStatus"),stage=el("suiteCanvas"),well=el("suiteCanvasWell"),space=el("suiteCanvasSpace"),limit=2*1024*1024;
 const props=[...document.querySelectorAll("[data-suite-prop]")],alignButtons=[...document.querySelectorAll("[data-suite-align]")],addButtons=[...document.querySelectorAll("[data-suite-add]")];
 const policy='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data: blob:; font-src data:; media-src data:; form-action \'none\'; base-uri \'none\'; frame-src \'none\'; object-src \'none\'">';
 let doc=M.create(),mode="visual",selected=null,name="Twitch Overlay.html",busy=false,newDraft=false,scale=1,drag=null,undo=[],redo=[],selectionBox=null,resizeBox=null;
 const snap=()=>JSON.stringify({mode,doc,raw:mode==="custom"?field.value:""});
 let baseline=snap(),savedFile=null;
 const dirty=()=>newDraft||snap()!==baseline;
 const current=()=>doc.layers.find(l=>l.id===selected);
 const note=t=>{status.textContent=t};
 function actions(){
  for(const id of ["suiteDragQuick","suiteDragSaved","suiteRevealSaved"]){el(id).disabled=!savedFile||busy} el("suiteInstallNote").textContent=savedFile?(savedFile.name+" · "+(savedFile.kind==="html"?"Browser source":"Image source")+(savedFile.width?" · "+savedFile.width+" × "+savedFile.height:"")+(dirty()?" · Unsaved changes are not in this file.":"")+". Drag into the OBS Sources panel."):"Design and save an overlay first, then drag the saved file into OBS.";
  el("suiteDiscard").disabled=!dirty()||busy;el("suiteExport").disabled=busy||(mode==="custom"&&!field.value.trim());
  for(const id of ["suiteNew","suiteOpen","suiteMode","suiteTemplate","suiteAddImage"])el(id).disabled=busy;for(const card of el("suiteComponents").children)card.disabled=busy;
  field.readOnly=busy;el("suiteUndo").disabled=busy||mode!=="visual"||!undo.length;el("suiteRedo").disabled=busy||mode!=="visual"||!redo.length;
 }
 function remember(){undo.push(JSON.stringify(doc));if(undo.length>25)undo.shift();redo=[]}
 function select(id){selected=id;paintSelection();paintLayers();paintInspector()}
 function fit(){
  if(mode!=="visual"||!well.clientWidth||!well.clientHeight)return;
  const choice=el("suiteZoom").value;
  scale=choice==="fit"?Math.max(.02,Math.min((well.clientWidth-48)/doc.width,(well.clientHeight-48)/doc.height)):Number(choice)||.5;
  stage.style.width=doc.width+"px";stage.style.height=doc.height+"px";stage.style.transform="scale("+scale+")";
  space.style.width=(doc.width*scale)+"px";space.style.height=(doc.height*scale)+"px";
  if(selectionBox)selectionGeometry();
 }
 function selectionGeometry(){
  const l=current();if(!l||!selectionBox)return;
  Object.assign(selectionBox.style,{left:l.x+"px",top:l.y+"px",width:l.w+"px",height:l.h+"px",transform:"rotate("+l.rotation+"deg)",borderWidth:(1.5/scale)+"px"});
  if(resizeBox){const size=12/scale;Object.assign(resizeBox.style,{width:size+"px",height:size+"px",right:-size/2+"px",bottom:-size/2+"px",borderWidth:(1.5/scale)+"px"})}
 }
 function paintSelection(){
  selectionBox?.remove();selectionBox=null;resizeBox=null;const l=current();if(!l||!l.visible)return;
  selectionBox=document.createElement("div");selectionBox.className="suiteSelection";
  if(!l.locked&&!busy){resizeBox=document.createElement("div");resizeBox.className="suiteResize";resizeBox.dataset.resize=l.id;resizeBox.title="Drag to resize";selectionBox.append(resizeBox)}
  stage.append(selectionBox);selectionGeometry();
 }
 function paintCanvas(){
  renderOverlayDocument(stage,doc,true);
  for(const node of stage.children){const l=doc.layers.find(a=>a.id===node.dataset.layerId);if(l)node.dataset.locked=String(l.locked)}
  selectionBox=null;resizeBox=null;paintSelection();fit();
 }
 function button(text,cls,handler,title){const b=document.createElement("button");b.type="button";b.className=cls;b.textContent=text;b.title=title||text;b.onclick=handler;return b}
 function paintLayers(){
  const l=current(),list=el("suiteLayers");list.replaceChildren();el("suiteLayerCount").textContent=doc.layers.length;
  for(const item of [...doc.layers].reverse()){
   const row=document.createElement("div");row.className="suiteLayerRow";row.dataset.selected=String(item.id===selected);row.dataset.visible=String(item.visible);row.setAttribute("role","listitem");
   const names={text:"T",rectangle:"▭",ellipse:"○",camera:"▣",image:"▧",lowerthird:"▰",social:"@",scoreboard:"▥",goal:"▤",banner:"▱",chatframe:"▯",screen:"▣"};
   const nameButton=button(names[item.type]+"  "+item.name,"suiteLayerName",()=>select(item.id),item.name);
   const eye=button(item.visible?"◉":"○","suiteLayerToggle",()=>{if(busy)return;remember();item.visible=!item.visible;paint("Layer visibility changed.")},item.visible?"Hide layer":"Show layer");
   const lock=button(item.locked?"🔒":"◇","suiteLayerToggle",()=>{if(busy)return;remember();item.locked=!item.locked;paint("Layer lock changed.")},item.locked?"Unlock layer":"Lock layer");
   eye.disabled=lock.disabled=busy;row.append(nameButton,eye,lock);list.append(row);
  }
  const index=doc.layers.indexOf(l);
  el("suiteUp").disabled=busy||!l||l.locked||index===doc.layers.length-1;el("suiteDown").disabled=busy||!l||l.locked||index===0;
  el("suiteDelete").disabled=busy||!l||l.locked;el("suiteDuplicate").disabled=busy||!l||doc.layers.length>=100;
 }
 function paintInspector(){
  const l=current();el("suiteProperties").hidden=!l;el("suiteNoSelection").hidden=!!l;
  el("suiteOutputSettings").disabled=busy;
  el("suiteCanvasSize").textContent="Scalable artboard · Output "+doc.output.width+" × "+doc.output.height;el("suiteDocumentName").textContent=doc.name;
  const component=!!l&&M.components.includes(l.type);
  el("suiteComponentProps").hidden=!component;el("suiteTextProps").hidden=l?.type!=="text";el("suiteShapeProps").hidden=!l||!["rectangle","ellipse"].includes(l.type);
  el("suiteScoreFields").hidden=l?.type!=="scoreboard";el("suiteGoalFields").hidden=l?.type!=="goal";el("suiteSubLabel").hidden=!!l&&["camera","chatframe","goal"].includes(l.type);el("suitePrimaryLabel").textContent=l?.type==="scoreboard"?"Left team":l?.type==="camera"?"Nameplate":"Title";
  for(const p of props){p.disabled=busy||!l||l.locked;if(l)p.value=String(l[p.dataset.suiteProp]??"")}
  for(const o of document.querySelectorAll("[data-suite-value]"))o.textContent=l?String(l[o.dataset.suiteValue]??""):"";
  for(const b of alignButtons)b.disabled=busy||!l||l.locked;
  const use=!!l&&l.type==="text"&&!l.locked&&!busy;
  el("suiteMaterials").hidden=component;el("suiteComponentMaterials").hidden=!component;
  el("suiteMaterialHint").textContent=component?"Choose a finish for the entire component.":use?"Apply a material to the selected text.":"Select an unlocked text layer to apply a material.";
  for(const b of el("suiteComponentMaterials").children){b.disabled=busy||!component||l.locked;b.dataset.selected=String(component&&l.style===b.dataset.style)}
  for(const b of el("suiteMaterials").children){b.disabled=!use;b.dataset.selected=String(use&&l.material===b.dataset.material)}
 }
 function paint(msg){
  el("suiteVisual").hidden=mode!=="visual";el("suiteCustom").hidden=mode!=="custom";el("suiteMode").textContent=mode==="visual"?"Custom HTML":"Visual editor";
  if(mode==="visual"){paintCanvas();paintLayers();paintInspector()}
  else preview.srcdoc="<!doctype html>"+policy+field.value;
  actions();if(msg)note(msg);
 }
 function change(mut,msg){if(busy||mode!=="visual")return;remember();mut();paint(msg||"Unsaved changes.")}
 function replaceAllowed(){return !busy&&(!dirty()||confirm("Replace the current unsaved overlay?"))}
 function open(){if(replaceAllowed())el("suiteFile").click()}
 function restoreSnapshot(s){const v=JSON.parse(s);mode=v.mode;doc=M.normalize(v.doc);field.value=v.raw||"";selected=null;undo=[];redo=[]}
 function discard(){if(busy)return;restoreSnapshot(baseline);newDraft=false;paint("Edits discarded. Original files were not modified.")}
 function newOverlay(){
  if(!replaceAllowed())return;
  savedFile=null;mode="visual";doc=M.create(el("suiteTemplate").value);selected=[...doc.layers].reverse().find(l=>!l.locked)?.id||null;undo=[];redo=[];name="Twitch Overlay.html";baseline=snap();newDraft=true;paint("New overlay · Export HTML when ready.");
 }
 function add(type,extra={}){
  if(busy||doc.layers.length>=100)return;
  change(()=>{const l=M.layer(type,{x:Math.round(doc.width*.16),y:Math.round(doc.height*.16),...extra});if(type==="text")l.fill="#ffffff";doc.layers.push(l);selected=l.id},"Layer added.");
 }
 async function importFile(file){
  if(!file||busy)return;
  if(!/\.html?$/i.test(file.name)||file.size>limit){note("Choose an HTML file up to 2 MB.");return}
  busy=true;actions();note("Reading HTML…");
  try{
   const html=await file.text();if(!html.trim())throw Error("File is empty.");
   const project=html.includes("<!-- twitch-overlay-custom -->")?null:M.decode(html);
   if(project){mode="visual";doc=project;field.value="";selected=null;note("Visual overlay opened. All editable layers restored.")}
   else{mode="custom";doc=M.create();field.value=html;selected=null;note("Custom HTML opened. Export a new copy to preserve the original.")}
   savedFile=null;baseline=snap();newDraft=false;undo=[];redo=[];name=project?file.name:file.name.replace(/\.html?$/i,"-edited.html");
  }catch(e){note("Import failed: "+e.message)}
  finally{busy=false;paint()}
 }
 function source(){return mode==="visual"?exportVisualOverlay(doc):field.value}
 async function exportHTML(format="html"){
  if(busy)return false;
  let html;try{html=source()}catch(e){note("Export failed: "+e.message);return false}
  if(!html.trim()||new Blob([html]).size>limit){note("Choose nonempty HTML under 2 MB. Reduce embedded image sizes if needed.");return false}
  busy=true;paint("Exporting…");
  try{
   if(window.studioDesktop?.exportOverlay){const saved=await window.studioDesktop.exportOverlay(name,html,format,mode==="visual"?doc.output:null);if(!saved){note("Save cancelled.");return false}
    savedFile=saved;if(format==="html"){baseline=snap();newDraft=false;name=mode==="visual"?saved.name:saved.name.replace(/\.html?$/i,"-edited.html")}
    note("Saved "+saved.name+" · Drag to OBS"+(format!=="html"?" · Save HTML separately to retain editable layers.":""));return format==="html"}
   const a=document.createElement("a"),url=URL.createObjectURL(new Blob([html],{type:"text/html"}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);note("Download requested. Verify the file before closing.");return false;
  }catch(e){note("Export failed: "+e.message);return false}
  finally{busy=false;paint()}
 }
 function toggleMode(){
  if(busy)return;
  if(mode==="visual"){
   if(!confirm("Open generated HTML in custom-code mode? Visual layers will be retained separately until you return to the visual editor."))return;
   try{field.value="<!-- twitch-overlay-custom -->\n"+exportVisualOverlay(doc);mode="custom";paint("Custom HTML mode · Preview does not run scripts.");}catch(e){note(e.message)}
  }else{
   if(!confirm("Return to the visual editor? Custom-code changes will not be converted to visual layers."))return;
   mode="visual";field.value="";paint("Visual editor.");
  }
 }
 for(const b of addButtons)b.onclick=()=>add(b.dataset.suiteAdd);
 for(const b of alignButtons)b.onclick=()=>{const l=current();if(!l||l.locked)return;change(()=>{const a=b.dataset.suiteAlign;if(a==="left")l.x=0;if(a==="center")l.x=(doc.width-l.w)/2;if(a==="right")l.x=doc.width-l.w;if(a==="top")l.y=0;if(a==="middle")l.y=(doc.height-l.h)/2;if(a==="bottom")l.y=doc.height-l.h})};
 for(const p of props){
  let before=null;
  if(p.type==="range"||p.type==="color"||(p.tagName==="INPUT"&&["text","subtitle","value","target","right","rightValue"].includes(p.dataset.suiteProp))){
   p.oninput=()=>{const l=current();if(!l||l.locked||busy)return;if(before===null)before=JSON.stringify(doc);Object.assign(l,M.normalizeLayer({...l,[p.dataset.suiteProp]:p.value}));paintCanvas();actions();for(const o of document.querySelectorAll("[data-suite-value]"))if(o.dataset.suiteValue===p.dataset.suiteProp)o.textContent=p.value;note("Unsaved changes.")};
   p.onchange=()=>{if(before!==null){undo.push(before);if(undo.length>25)undo.shift();redo=[];before=null;paint("Property updated.")}};
  }else p.onchange=()=>{const l=current();if(!l||l.locked||busy)return;const k=p.dataset.suiteProp;change(()=>Object.assign(l,M.normalizeLayer({...l,[k]:p.value})))};
 }
 for(const [key,config] of Object.entries(M.library)){
  const card=document.createElement("button");card.type="button";card.className="suiteComponentCard";card.title="Add "+config.name;
  const thumb=document.createElement("div");thumb.className="suiteComponentPreview";
  const mini=M.component(key,{x:0,y:0});const item=renderOverlayLayer(mini,false);item.style.setProperty("transform","scale("+Math.min(65/mini.w,30/mini.h)+")","important");thumb.append(item);
  const label=document.createElement("span");label.textContent=config.name;card.append(thumb,label);
  card.onclick=()=>{if(busy||doc.layers.length>=100)return;change(()=>{const l=M.component(key);l.x=(doc.width-l.w)/2;l.y=(doc.height-l.h)/2;doc.layers.push(l);selected=l.id},"Component added: "+config.name)};
  el("suiteComponents").append(card);
 }
 const finishes={classic:"Solid",glass:"Glass",neon:"Neon",gold:"Gold",carbon:"Carbon",ice:"Frost",ocean:"Ocean",molten:"Molten",chrome:"Chrome",minimal:"Minimal"};
 for(const [key,label] of Object.entries(finishes)){
  const b=document.createElement("button");b.type="button";b.className="suiteMaterial";b.dataset.style=key;const sw=document.createElement("div");sw.className="suiteMaterialSample";
  const s=componentStyle(M.component("banner",{style:key}));Object.assign(sw.style,{background:s.bg,borderColor:s.edge,boxShadow:s.shadow});
  const txt=document.createElement("span");txt.textContent=label;b.append(sw,txt);b.onclick=()=>{const l=current();if(!l||l.locked||!M.components.includes(l.type))return;change(()=>{l.style=key},"Finish applied: "+label)};el("suiteComponentMaterials").append(b);
 }
 for(const [k,look] of Object.entries(looks)){
  const b=document.createElement("button");b.type="button";b.className="suiteMaterial";b.dataset.material=k;
  const chip=document.createElement("b");setType(chip,{message:"Aa",textSize:"23px",textWeight:look[3]||"700",textColor:look[1],fx:look[2]},90,"channel",true);
  const label=document.createElement("span");label.textContent=look[0];b.append(chip,label);
  b.onclick=()=>{const l=current();if(!l||l.type!=="text"||l.locked)return;change(()=>{l.material=k;l.fill=look[1];l.font=look[2].font||"Arial";l.weight=look[3]||"700"},"Material applied: "+look[0])};
  el("suiteMaterials").append(b);
 }
 el("suiteAddImage").onclick=()=>{if(!busy)el("suiteImageFile").click()};
 el("suiteImageFile").onchange=async e=>{
  const f=e.target.files?.[0];e.target.value="";if(!f||busy)return;
  if(!/^image\/(png|jpeg|webp|gif)$/.test(f.type)||f.size>1000000){note("Use PNG, JPEG, WebP or GIF up to 1 MB.");return}
  busy=true;actions();try{const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error("Could not read image"));r.readAsDataURL(f)});busy=false;add("image",{name:f.name,source:data,w:480,h:270})}catch(e){note(e.message)}finally{busy=false;actions()}
 };
 el("suiteUp").onclick=()=>{const l=current();if(l&&!l.locked)change(()=>M.move(doc,l.id,1))};
 el("suiteDown").onclick=()=>{const l=current();if(l&&!l.locked)change(()=>M.move(doc,l.id,-1))};
 el("suiteDelete").onclick=()=>{const l=current();if(l&&!l.locked)change(()=>{doc.layers=doc.layers.filter(a=>a.id!==selected);selected=null},"Layer deleted.")};
 el("suiteDuplicate").onclick=()=>{const l=current();if(l&&doc.layers.length<100)change(()=>{const copy=M.layer(l.type,{...l,id:undefined,name:l.name+" copy",x:l.x+24,y:l.y+24,locked:false});doc.layers.push(copy);selected=copy.id},"Layer duplicated.")};
 function travel(from,to){if(busy||mode!=="visual"||!from.length)return;to.push(JSON.stringify(doc));doc=M.normalize(JSON.parse(from.pop()));if(!current())selected=null;paint("History restored.")}
 el("suiteUndo").onclick=()=>travel(undo,redo);el("suiteRedo").onclick=()=>travel(redo,undo);el("suiteZoom").onchange=fit;
 stage.onpointerdown=e=>{
  if(busy||mode!=="visual"||e.button!==0)return;
  const resize=e.target.closest("[data-resize]"),hit=e.target.closest("[data-layer-id]"),id=resize?.dataset.resize||hit?.dataset.layerId;
  if(!id){select(null);return}select(id);const l=current();if(!l||l.locked||!l.visible)return;
  e.preventDefault();stage.setPointerCapture(e.pointerId);drag={id,resize:!!resize,x:e.clientX,y:e.clientY,original:{...l},before:JSON.stringify(doc),moved:false};
 };
 stage.onpointermove=e=>{
  if(!drag)return;const l=current();if(!l||l.id!==drag.id)return;
  let dx=(e.clientX-drag.x)/scale,dy=(e.clientY-drag.y)/scale;if(Math.abs(dx)+Math.abs(dy)<1&&!drag.moved)return;
  drag.moved=true;const grid=el("suiteSnap").checked&&!e.altKey?8:1,round=n=>Math.round(n/grid)*grid;
  if(drag.resize){const a=-l.rotation*Math.PI/180;const localX=dx*Math.cos(a)-dy*Math.sin(a),localY=dx*Math.sin(a)+dy*Math.cos(a);l.w=Math.max(8,Math.min(7680,round(drag.original.w+localX)));l.h=Math.max(8,Math.min(7680,round(drag.original.h+localY)));if(e.shiftKey){l.h=Math.min(7680,Math.max(8,Math.round(l.w*drag.original.h/drag.original.w)))}}
  else{l.x=Math.max(-7680,Math.min(7680,round(drag.original.x+dx)));l.y=Math.max(-7680,Math.min(7680,round(drag.original.y+dy)))}
  const node=[...stage.children].find(n=>n.dataset.layerId===l.id);if(node)Object.assign(node.style,{left:l.x+"px",top:l.y+"px",width:l.w+"px",height:l.h+"px"});selectionGeometry();
 };
 function finishDrag(cancel=false){if(!drag)return;const d=drag;drag=null;if(cancel){doc=M.normalize(JSON.parse(d.before));paint();return}if(d.moved){undo.push(d.before);if(undo.length>25)undo.shift();redo=[];paint("Layer transformed.")}}
 stage.onpointerup=()=>finishDrag();stage.onpointercancel=()=>finishDrag(true);stage.onlostpointercapture=()=>finishDrag();
 document.addEventListener("keydown",e=>{if(mode!=="visual"||busy||typeof activeWorkspace==="undefined"||activeWorkspace!=="overlays"||e.target.closest?.("input,textarea,select,button,[contenteditable]"))return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="z"){e.preventDefault();travel(e.shiftKey?redo:undo,e.shiftKey?undo:redo);return}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="y"){e.preventDefault();travel(redo,undo);return}const l=current();if(!l||l.locked)return;if(e.key==="Delete"){e.preventDefault();el("suiteDelete").click()}const offsets={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(offsets[e.key]){e.preventDefault();const [x,y]=offsets[e.key];change(()=>{Object.assign(l,M.normalizeLayer({...l,x:l.x+x*(e.shiftKey?10:1),y:l.y+y*(e.shiftKey?10:1)}))})}});
 field.oninput=()=>{preview.srcdoc="<!doctype html>"+policy+field.value;actions();note("Unsaved custom-code edits.")};
 el("suiteNew").onclick=newOverlay;el("suiteOpen").onclick=open;el("suiteFile").onchange=async e=>{try{await importFile(e.target.files?.[0])}finally{e.target.value=""}};
 const fmt=el("suiteFormat");
 const outputDialog=el("suiteExportDialog"),res=el("suiteResolution"),ow=el("suiteOutputWidth"),oh=el("suiteOutputHeight"),of=el("suiteOutputFit");
 function paintOutputNote(){const x=Number(ow.value),y=Number(oh.value);el("suiteOutputNote").textContent=Math.abs(x/y-doc.width/doc.height)>.01?"Different aspect ratio: Fit preserves proportions with transparent margins; Stretch fills the output and may distort artwork.":"Same aspect ratio: artwork scales proportionally without rebuilding."}
 function showOutput(){if(busy)return;fmt.value="html";fmt.disabled=!window.studioDesktop;const o=doc.output;ow.value=o.width;oh.value=o.height;of.value=o.fit;const v=o.width+"x"+o.height;res.value=[...res.options].some(a=>a.value===v)?v:"custom";paintOutputNote();outputDialog.showModal()}
 function applyOutput(){const x=Number(ow.value),y=Number(oh.value);if(!Number.isInteger(x)||!Number.isInteger(y)||x<160||x>7680||y<90||y>4320){el("suiteOutputNote").textContent="Enter a supported integer resolution (160–7680 × 90–4320).";return false}const next=M.output({width:x,height:y,fit:of.value});if(JSON.stringify(next)!==JSON.stringify(doc.output)){remember();doc.output=next;paint("Output settings updated.")}return true}
 res.onchange=()=>{if(res.value!=="custom"){const [x,y]=res.value.split("x");ow.value=x;oh.value=y}paintOutputNote()};ow.oninput=oh.oninput=()=>{res.value="custom";paintOutputNote()};of.onchange=paintOutputNote;
 el("suiteOutputSettings").onclick=showOutput;el("suiteOutputCancel").onclick=()=>outputDialog.close();el("suiteOutputApply").onclick=()=>{if(applyOutput())outputDialog.close()};el("suiteExportConfirm").onclick=()=>{if(applyOutput()){const format=fmt.value;outputDialog.close();void exportHTML(format)}};
 el("suiteExport").onclick=()=>{if(mode==="visual")showOutput();else void exportHTML()};el("suiteDiscard").onclick=()=>{if(confirm("Discard unsaved overlay edits?"))discard()};el("suiteMode").onclick=toggleMode;
 if(typeof ResizeObserver==="function")new ResizeObserver(fit).observe(well);
 function beginDrag(e){if(!savedFile||busy){e.preventDefault();return}e.preventDefault();window.studioDesktop?.dragOverlay(savedFile.id)}
 for(const id of ["suiteDragQuick","suiteDragSaved"])el(id).ondragstart=beginDrag;
 el("suiteRevealSaved").onclick=()=>{if(savedFile)void window.studioDesktop?.revealOverlay(savedFile.id)};
 el("suiteAddToOBS").onclick=()=>switchWorkspace("source");el("suiteInstallDesign").onclick=()=>switchWorkspace("overlays");
 el("statusTwitch").onclick=()=>{switchWorkspace("connect");selectSetupPage("Twitch")};
 const twitchState=el("navTwitchState"),syncTwitch=()=>{el("statusTwitch").textContent="Twitch · "+twitchState.textContent};syncTwitch();if(typeof MutationObserver==="function")new MutationObserver(syncTwitch).observe(twitchState,{childList:true,characterData:true,subtree:true});
 window.overlaySuite={dirty,busy:()=>busy,open,discard,export:()=>exportHTML(),fit};paint("Ready · Create or open an overlay.");
})();
