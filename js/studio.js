const prefs=projectPrefs();el("autoSave").checked=prefs.auto===true;el("dragPath").value=typeof prefs.path==="string"?prefs.path:"";
let activeWorkspace="connect";
function switchWorkspace(name){
 const notifications=name==="notifications";
 if(notifications)name="overlays";
 if(name==="overlays"&&window.overlaySuite?.workspace?.(notifications)===false)return;
 if(window.studioWorkspace?.openSettings&&(name==="connect"||name==="source")){window.studioWorkspace.openSettings(name==="source"?"Source":"Twitch");return}
 if(window.studioDesktop&&["overlays","design","test"].includes(name)&&el("preferencesDialog").open)el("preferencesDialog").close();
 const source=name==="source";
 if(name==="test")name="design";if(source)name="connect";if(!["connect","design","overlays"].includes(name))return;
 activeWorkspace=name;
 if(document.documentElement){
  el("openAlerts")?.setAttribute("aria-pressed",String(notifications||name==="design"));
  const picker=el("notificationMode");
  if(picker){picker.hidden=!(notifications||name==="design");if(name==="design")picker.value="design"}
 }
 if(document.documentElement?.dataset)document.documentElement.dataset.suiteWorkspace=name;
 for(const panel of document.querySelectorAll("[data-panel]"))panel.hidden=panel.dataset.panel!==name;
 for(const btn of document.querySelectorAll("[data-workspace]")){const selected=!notifications&&btn.dataset.workspace===name;btn.setAttribute("aria-pressed",String(selected));if(selected)btn.setAttribute("aria-current","step");else btn.removeAttribute("aria-current")}
 if(name==="overlays")window.overlaySuite?.syncNav?.();
 el("passLength").textContent="("+config().seconds+"s)";
 if(name==="design")requestAnimationFrame(()=>{window.studioWorkspace?.layoutCanvas();sample();window.studioWorkspace?.scheduleReflow()});else {stopInlinePreview();if(name==="overlays")requestAnimationFrame(()=>window.overlaySuite?.fit())}
 try{localStorage.setItem("jamie.overlay.workspace",name)}catch{}
 for(const panel of document.querySelectorAll("[data-panel]"))if(!panel.hidden)panel.scrollTop=0;
 window.scrollTo({top:0,behavior:"instant"});
 if(source)selectSetupPage("Source");
}
for(const btn of document.querySelectorAll("[data-workspace]"))btn.onclick=()=>switchWorkspace(btn.dataset.workspace);
baseline=config();projectReady=true;projectStatus();
let lastWorkspace=window.studioDesktop?"overlays":"design";try{lastWorkspace=localStorage.getItem("jamie.overlay.workspace")||lastWorkspace}catch{}
switchWorkspace(window.studioDesktop?(["design","test","source"].includes(lastWorkspace)?"design":"overlays"):"connect");restoreProject().then(()=>{if(!window.studioDesktop&&activeWorkspace==="connect"&&lastWorkspace==="overlays")switchWorkspace("overlays");else if(!window.studioDesktop&&imported&&activeWorkspace==="connect"&&["design","source","test"].includes(lastWorkspace))switchWorkspace(lastWorkspace)});
