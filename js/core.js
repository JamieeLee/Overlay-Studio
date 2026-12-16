// Allow embedded redistributable fonts while retaining a finite import limit.
const MAX_MARQUEE_BYTES=2*1024*1024;
const el=id=>document.getElementById(id);
const val=id=>el(id).value.trim();
function config(){
 const num=(id,min,max)=>Math.min(max,Math.max(min,Number(val(id))||min));
 return {...placement({position:val("position"),direction:val("direction"),motion:val("displayMotion"),mirrorHorizontal:el("mirrorHorizontal").checked,mirrorVertical:el("mirrorVertical").checked,syncTransitions:el("syncTransitions").checked,enterEffect:val("enterEffect"),enterSeconds:val("enterSeconds"),exitEffect:val("exitEffect"),exitSeconds:val("exitSeconds"),padding:val("paddingPx")===""?24:val("paddingPx")}),channelDisplay:val("channelDisplay").replace(/^@/,"").slice(0,25),customEnabled:el("cssEnabled").checked,customCSS:el("customCSS").value.slice(0,16000),fx:getEffects(),message:val("message")||"ADS IN PROGRESS",textSize:num("size",12,500)+"px",textWeight:val("weight"),textColor:val("color"),seconds:num("speed",2,300),dimBackground:true,dimOpacity:num("dim",0,100)/100};
}
function customStyle(c){return c?.customEnabled===true&&typeof c.customCSS==="string"?c.customCSS.slice(0,16000):""}
function previewCSS(c){
 const css=customStyle(c);
 el("customPreviewCSS").textContent=css?"@scope (#stage, #preview) {\n"+css+"\n}":"";
}
function loadCSS(c){el("cssEnabled").checked=c?.customEnabled===true;el("customCSS").value=typeof c?.customCSS==="string"?c.customCSS.slice(0,16000):""}
