let timer,latest;
let popupPreview,localPreviewRun=null,localPreviewClock;
const localPreviewButtons=["popout","10","60","full"];
function clearLocalPreview(message){
 clearInterval(localPreviewClock);localPreviewClock=null;localPreviewRun=null;
 for(const id of localPreviewButtons)el("localPreview-"+id).setAttribute("aria-pressed","false");
 if(message!==undefined)el("previewState").textContent=message;
}
function paintLocalPreview(){
 const run=localPreviewRun;if(!run)return;
 if(run.window.closed){clearLocalPreview("Local preview closed. OBS is not affected.");return}
 const left=Math.max(0,Math.ceil((run.endsAt-Date.now())/1000));
 if(!left){clearLocalPreview("Local preview complete. OBS is not affected.");return}
 const label=({"popout":"Pop-out preview","10":"10s local preview","60":"60s local preview","full":"Full local preview"})[run.id];
 const msg=label+" · "+left+"s remaining · OBS is not affected.";
 if(el("previewState").textContent!==msg)el("previewState").textContent=msg;
}
function startLocalPreview(w,id,duration,startedAt=Date.now()){
 clearLocalPreview();
 if(!localPreviewButtons.includes(id))id="popout";
 localPreviewRun={window:w,id,endsAt:startedAt+duration*1000};
 el("localPreview-"+id).setAttribute("aria-pressed","true");
 paintLocalPreview();
 if(localPreviewRun)localPreviewClock=setInterval(paintLocalPreview,250);
}
// Preview-only fallback. Never persist a demo name in a paired ad source.
function previewChannel(c){
 return displayChannel(c,{channel:val("channel")||"Overlay Studio"});
}
function openPreview(duration,id="popout"){
 const report=msg=>{el("previewState").textContent=msg};
 const c=config();duration=Math.min(300,Math.max(2,Number(duration)||c.seconds));
 clearLocalPreview();
 if(popupPreview&&!popupPreview.closed)popupPreview.close();
 popupPreview=null;
 const w=window.open("","TwitchAdMarqueePreview","popup,width=1000,height=580,resizable=yes");
 if(!w){report("Pop-up blocked. Allow pop-ups for this page and try again.");if(activeWorkspace!=="design")switchWorkspace("design");return}
 try{
  const marker={duration,background:val("back")};
  const ticket={id:"studio-local-preview",client:"preview",channel:previewChannel(c),device:"",expires:0,interval:5};
  const html=render(ticket,c).replace("if(window.__studioPreview){",()=>"window.__studioPreview="+JSON.stringify(marker).replaceAll("<","\\u003c")+";\nif(window.__studioPreview){");
  w.document.open();w.document.write(html);w.document.close();w.focus();popupPreview=w;startLocalPreview(w,id,duration);
 }catch(e){w.close();report("Could not open preview: "+e.message);if(activeWorkspace!=="design")switchWorkspace("design")}
}
// Independent from public release numbering: identifies the exported OBS runtime.
// Fingerprint the actual exported template, not the desktop build number.
// This is a change detector, not an authentication or integrity check.
function rendererRevision(source){
 let hash=2166136261;
 for(let i=0;i<source.length;i++)hash=Math.imul(hash^source.charCodeAt(i),16777619);
 return (hash>>>0).toString(16).padStart(8,"0");
}
const RENDERER_MARKER="<!-- Studio renderer: "+rendererRevision(template)+" -->";
function render(ticket,c){
 const safe=o=>JSON.stringify(o).replaceAll("<","\\u003c");
 return template.replace("__TICKET__",()=>safe(ticket)).replace("__CONFIG__",()=>safe(c)).replace("<!doctype html>","<!doctype html>\n<!-- Twitch Ad Overlay Studio 1.1 -->\n"+RENDERER_MARKER);
}
function attach(id,ticket){
 const link=el(id);
 if(link.href)URL.revokeObjectURL(link.href);
 link.href=URL.createObjectURL(new Blob([render(ticket,config())],{type:"text/html"}));
 link.hidden=false;
}
