// Generic HTML editor. Imported source is never executed in the editor origin.
(()=>{
 const field=el("suiteCode"),preview=el("suitePreview"),status=el("suiteStatus"),limit=2*1024*1024;
 const messages={blank:"",starting:"STARTING SOON",brb:"BE RIGHT BACK",ending:"THANKS FOR WATCHING",lower:"Your channel"};
 function starter(kind){
  const message=messages[kind]??"";
  const placement=kind==="lower"?"align-items:end;justify-content:start;padding:48px;":"place-items:center;";
  return '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<style>\n*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;background:transparent}body{display:grid;'+placement+'font:700 clamp(24px,5vw,88px)/1.2 system-ui,sans-serif;color:white}.message{padding:0.4em 0.8em;border-left:0.1em solid #a970ff;background:#201738e8;border-radius:0.15em;text-shadow:0 2px 5px #0008}\n</style>\n</head>\n<body>\n'+(message?'<div class="message">'+message+'</div>':'<!-- Add your overlay elements here -->')+'\n</body>\n</html>';
 }
 const policy='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data: blob:; font-src data:; media-src data:; form-action \'none\'; base-uri \'none\'; frame-src \'none\'; object-src \'none\'">';
 let baseline=starter("blank"),name="Twitch Overlay.html",busy=false,newDraft=false;
 const dirty=()=>newDraft||field.value!==baseline;
 function update(note){
  preview.srcdoc='<!doctype html>'+policy+field.value;
  el("suiteDiscard").disabled=!dirty()||busy;
  el("suiteExport").disabled=busy||!field.value.trim();
  el("suiteNew").disabled=el("suiteOpen").disabled=busy;
  field.readOnly=busy;
  if(note)status.textContent=note;
 }
 function replaceAllowed(){return !busy&&(!dirty()||confirm("Replace the current unsaved overlay?"))}
 function open(){if(replaceAllowed())el("suiteFile").click()}
 function discard(){if(busy)return;field.value=baseline;newDraft=false;update("Edits discarded. Original files were not modified.")}
 function newOverlay(){if(!replaceAllowed())return;const kind=el("suiteTemplate").value;field.value=starter(kind);baseline=field.value;newDraft=true;name="Twitch Overlay.html";update("New overlay. Export HTML when ready.")}
 async function importFile(file){
  if(!file||busy)return;
  if(!/\.html?$/i.test(file.name)||file.size>limit){status.textContent="Choose an HTML file up to 2 MB.";return}
  busy=true;update("Reading HTML…");
  try{const html=await file.text();if(!html.trim())throw Error("File is empty.");baseline=field.value=html;newDraft=false;name=file.name.replace(/\.html?$/i,"-edited.html");status.textContent="Imported "+file.name+". Export a new copy to preserve the original."}
  catch(e){status.textContent="Import failed: "+e.message}
  finally{busy=false;update()}
 }
 async function exportHTML(){
  if(busy||!field.value.trim())return false;
  if(new Blob([field.value]).size>limit){update("HTML exceeds the 2 MB export limit.");return false}
  const html=field.value;busy=true;update("Exporting…");
  try{
   if(window.studioDesktop?.exportOverlay){const saved=await window.studioDesktop.exportOverlay(name,html);if(!saved){status.textContent="Export cancelled.";return false}baseline=html;newDraft=false;name=saved.replace(/\.html?$/i,"-edited.html");status.textContent="Exported "+saved+". Add it to OBS as a local Browser source.";return true}
   const a=document.createElement("a"),url=URL.createObjectURL(new Blob([html],{type:"text/html"}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status.textContent="Download requested. Verify the saved file before closing.";return false;
  }catch(e){status.textContent="Export failed: "+e.message;return false}
  finally{busy=false;update()}
 }
 field.value=baseline;
 field.oninput=()=>update(dirty()?"Unsaved edits.":"No unsaved edits.");
 el("suiteNew").onclick=newOverlay;el("suiteOpen").onclick=open;
 el("suiteFile").onchange=async e=>{try{await importFile(e.target.files?.[0])}finally{e.target.value=""}};
 el("suiteExport").onclick=()=>void exportHTML();
 el("suiteDiscard").onclick=()=>{if(confirm("Discard unsaved overlay edits?"))discard()};
 window.overlaySuite={dirty,busy:()=>busy,open,discard,export:exportHTML};update();
})();
