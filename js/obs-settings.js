const OBS_PREF="jamie.overlay.obs.connection.v1",OBS_SESSION="jamie.overlay.obs.session.v1";
let obsConnectionRevision=0;
function resetOBSConnection(){
 obsConnectionRevision++;
 window.studioUX?.scheduleOBSCheck();
 el("obsConnectState").textContent="Settings changed. Check connection.";
 el("obsTestConnection").textContent="OBS connection not checked.";
}
function saveOBSPrefs(){
 resetOBSConnection();
 try{
  const remember=el("rememberPassword").checked, password=el("password").value;
  const prefs={host:val("host"),port:val("port"),remember};
  if(remember)prefs.password=password;
  localStorage.setItem(OBS_PREF,JSON.stringify(prefs));
  try{if(remember)sessionStorage.removeItem(OBS_SESSION);else sessionStorage.setItem(OBS_SESSION,password)}catch{}
  el("obsStorage").textContent=remember?"Connection saved locally, including password.":"Address and port saved locally.";
 }catch{el("obsStorage").textContent="Browser storage unavailable; connection will not be saved."}
}
function loadOBSPrefs(){
 try{
  const p=JSON.parse(localStorage.getItem(OBS_PREF)||"null");
  if(!p)return;
  if(typeof p.host==="string")el("host").value=p.host;
  if(typeof p.port==="string")el("port").value=p.port;
  el("rememberPassword").checked=p.remember===true;
  if(p.remember===true)el("password").value=typeof p.password==="string"?p.password:"";
  else try{el("password").value=sessionStorage.getItem(OBS_SESSION)||""}catch{}
  el("obsStorage").textContent="Saved OBS connection restored.";
 }catch{el("obsStorage").textContent="Saved connection unavailable."}
}
for(const id of ["host","port","password","rememberPassword"]){el(id).addEventListener("input",saveOBSPrefs);el(id).addEventListener("change",saveOBSPrefs)}
el("forgetOBS").onclick=()=>{
 try{localStorage.removeItem(OBS_PREF);sessionStorage.removeItem(OBS_SESSION)}catch{}
 el("host").value="127.0.0.1";el("port").value="4455";el("password").value="";el("rememberPassword").checked=false;
 el("obsStorage").textContent="Saved OBS connection cleared.";resetOBSConnection();
};
loadOBSPrefs();
el("obsConnection").open=true;
