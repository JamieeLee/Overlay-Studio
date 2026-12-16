// Remember a non-secret summary; OBS owns the actual Twitch authorization.
const PAIRING_SUMMARY="jamie.overlay.pairing-summary.v1";
let showNewPairing=false, pairingSavedToDisk=false,approvalCollapseTimer,approvalCollapsed=false;
function resetApprovalCollapse(){clearTimeout(approvalCollapseTimer);approvalCollapsed=false;el("reopenApproval").hidden=true}
function collapseApproval(){if(!latest)return;approvalCollapsed=true;el("steps").hidden=true;el("installApprove").hidden=true;el("state").textContent="";el("reopenApproval").hidden=false}
function scheduleApprovalCollapse(){if(!latest)return;clearTimeout(approvalCollapseTimer);approvalCollapseTimer=setTimeout(collapseApproval,30000)}
for(const id of ["approve","installApprove"])el(id).addEventListener("click",scheduleApprovalCollapse);
el("reopenApproval").onclick=()=>{if(!latest||latest.expires<=Date.now()){el("reopenApproval").hidden=true;return}approvalCollapsed=false;el("reopenApproval").hidden=true;el("steps").hidden=false;switchWorkspace("connect");selectSetupPage("Approval");el("steps").scrollIntoView({block:"nearest"})};
function rememberedPairing(){try{return JSON.parse(localStorage.getItem(PAIRING_SUMMARY)||"null")}catch{return null}}
function rememberPairing(ticket,name){
 try{localStorage.setItem(PAIRING_SUMMARY,JSON.stringify({channel:ticket.channelDisplay||ticket.channel||"",name,unpaired:ticket.unpaired===true}))}catch{}
}
function updatePairingUI(){
 window.studioUX?.approval();
 const old=rememberedPairing(), known=imported?imported.unpaired!==true:!!(old&&!old.unpaired);
 el("twitchOptional").textContent=imported?.unpaired?"Marquee saved · Twitch not connected. OBS tests work now.":"Twitch is optional for design, saving and OBS tests; connect it for automatic ad detection.";
 el("pairingSaved").hidden=!known;
 el("pairingForm").hidden=known&&!showNewPairing;
 el("cancelPairing").hidden=!known;
 el("togglePairing").hidden=showNewPairing;
 el("togglePairing").textContent="Reconnect Twitch / change account";
 el("save").download=linkedName||DEFAULT_MARQUEE;
 el("createLinked").textContent=imported?"Save pairing & refresh OBS":"Create marquee / retry save";
 el("save").hidden=!!imported||!!window.desktopHandles||!!window.showDirectoryPicker;
 el("create").textContent=known?"Request new pairing code":imported?"Connect Twitch":"Connect Twitch & create marquee";
 if(!known)return;
 const channel=imported?.channelDisplay||imported?.channel||(!imported&&old?.channel)||"";
 const account=channel?" · @"+channel:"";
 el("pairingTitle").textContent=imported?"Existing pairing saved"+account:"Existing overlay remembered"+account;
 el("pairingSummary").textContent=imported?"Your existing pairing information has been loaded. You do not need to request a new code just to change your design.":"Your previous overlay is remembered. Use Import existing marquee below to restore it without creating a new pairing.";
 el("pairingHint").textContent="Twitch authorization is stored and verified in OBS. If your marquee is working there, leave the pairing alone. Only create a new pairing if OBS asks you to reconnect or you want a different account.";
}
el("togglePairing").onclick=()=>{showNewPairing=true;updatePairingUI()};
el("cancelPairing").onclick=()=>{resetApprovalCollapse();showNewPairing=false;pairingSavedToDisk=false;latest=null;clearInterval(timer);el("steps").hidden=true;el("installApprove").hidden=true;el("state").textContent="";el("create").textContent="Request pairing code";updatePairingUI()};
function pairingLoaded(ticket,name){
 rememberPairing(ticket,name);showNewPairing=false;
 if(latest&&latest.id!==ticket.id){resetApprovalCollapse();latest=null;clearInterval(timer);el("steps").hidden=true;el("state").textContent=""}
 updatePairingUI();
}
async function createSource(){
 if((imported||rememberedHandle||rememberedPairing())&&!linkedHandle){el("state").textContent="Reopen and link your existing marquee first. This keeps the OBS source path intact.";return}
 const client=val("client"),channelDisplay=val("channel").replace(/^@/,""),channel=channelDisplay.toLowerCase();
 if(!/^[a-z0-9]{5,100}$/i.test(client)||!/^\w{0,25}$/.test(channel)){el("state").textContent="Check the Client ID and channel name.";return}
 resetApprovalCollapse();clearInterval(timer);pairingSavedToDisk=false;latest=null;el("steps").hidden=true;el("create").disabled=true;
 el("state").textContent="Preparing your marquee…";
 try{
 // The standalone browser needs a user-approved folder before contacting Twitch.
 if(!imported&&!linkedHandle&&(window.desktopHandles||window.showDirectoryPicker)){
  if(!await prepareFirstMarqueeFolder()){el("state").textContent="Folder access is required to create the marquee. Click Connect Twitch again to grant access.";return}
 }
 el("state").textContent="Requesting a temporary code…";
 const r=await fetch("https://id.twitch.tv/oauth2/device",{method:"POST",body:new URLSearchParams({client_id:client,scopes:"channel:read:ads"}),signal:AbortSignal.timeout(20000)});
 if(!r.ok){el("state").textContent="Twitch returned "+r.status+". Check that your Client ID belongs to a public app.";return}
 const d=await r.json();
 if(!d.device_code||!d.user_code||!d.expires_in)throw Error();
 latest={id:imported?.unpaired?imported.id:crypto.randomUUID(),client,channel,channelDisplay,device:d.device_code,expires:Date.now()+d.expires_in*1000,interval:Number(d.interval)||5};
 attach("save",latest);
 el("code").textContent=d.user_code;
 el("approve").href="https://www.twitch.tv/activate?public=true&device-code="+encodeURIComponent(d.user_code);
 el("steps").hidden=false;selectSetupPage("Approval");el("createLinked").hidden=false;el("createLinked").disabled=false;el("approve").hidden=true;el("installApprove").hidden=true;el("pairRefresh").hidden=true;refreshStatus("");el("create").textContent="Request a different code";
 function tick(){
 if(!latest){clearInterval(timer);return}
 const left=Math.ceil((latest.expires-Date.now())/1000);
 if(approvalCollapsed){if(left<=0){clearInterval(timer);el("reopenApproval").hidden=true}return}
 el("state").textContent=left>0?"Initial pairing window · "+Math.floor(left/60)+":"+String(left%60).padStart(2,"0")+" remaining":"The initial code window has ended. If OBS connected successfully, no action is needed. Otherwise request a new code.";
 if(left<=0)clearInterval(timer);
 }
 timer=setInterval(tick,1000);tick();el("steps").scrollIntoView({block:"nearest"});
 if((linkedHandle&&await linkedHandle.queryPermission({mode:"readwrite"})==="granted")||(!imported&&marqueeFolder)){
  await savePairingAndRefresh(false);
 }else if(!imported){refreshStatus("Your pairing code is ready. Use Create marquee to save it, or download the private HTML if your browser cannot link files.")}
 }catch(e){el("state").textContent=e?.name==="AbortError"?"Setup cancelled. Click Connect Twitch when you are ready.":"Could not complete setup. Check folder access and Twitch connectivity."}
 finally{el("create").disabled=false}
}
document.addEventListener("change",e=>{
 if(e.target.id==="client"||e.target.id==="channel"){resetApprovalCollapse();latest=null;clearInterval(timer);el("steps").hidden=true;el("state").textContent=""}
 if(latest)attach("save",latest);
 
});

async function savePairingAndRefresh(interactive=true){
 if(!latest||pairingSavedToDisk)return;
 const replacing=!!imported;
 if(!(await saveLinked(false,interactive,true))){
  refreshStatus("The marquee has not been saved. Check the status above, then retry. No new OBS source is ready yet.");return;
 }
 pairingSavedToDisk=true;el("createLinked").disabled=true;el("createLinked").hidden=true;el("save").hidden=true;el("approve").hidden=false;el("installApprove").href=el("approve").href;el("installApprove").hidden=replacing;el("pairRefresh").hidden=!replacing;
 if(replacing){
  if(val("host")!=="127.0.0.1"){refreshStatus("Pairing saved. Wait for OneDrive sync on the OBS PC, then click Refresh existing OBS source below.");}
  else await refreshMarquee();
 }else refreshStatus("Marquee saved. Add it to OBS once before approving Twitch.");
 if(!approvalCollapsed)el("state").textContent="New pairing saved. Approve on Twitch after the OBS source is loaded.";
 if(!replacing){if(dragURL())switchWorkspace("source");else {switchWorkspace("connect");selectSetupPage("Files");el("pathHelp").open=true;el("pathHelp").scrollIntoView({block:"center"});refreshStatus("Marquee saved. Confirm its location in Connect once to enable drag and drop, or add the saved file manually in OBS.");}}
}

// Manual download remains a fallback when file-system access is unavailable.
el("save").addEventListener("click",()=>{if(!latest)return;el("approve").hidden=false;refreshStatus("Download started. Save the HTML, add it to OBS (or replace the existing file and refresh it), then approve on Twitch. Link it in Connect to enable drag and drop.");});
