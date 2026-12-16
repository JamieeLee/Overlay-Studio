// Desktop presentation and read-only status checks. OBS retains authorization.
(()=>{
 const native=window.studioDesktop;if(!native?.preferences)return;
 let fullscreen=false,clockTimer,obsTimer,obsPoll,tipTimer,tipTarget=null,tip=null;
 const text=(id,value)=>{const node=el(id);if(node.textContent!==value)node.textContent=value};
 function clock(){
  const node=el("studioClock"),visible=fullscreen&&el("showFullscreenClock").checked;
  node.hidden=!visible;
  clearInterval(clockTimer);clockTimer=null;
  if(!visible)return;
  const tick=()=>{const now=new Date();node.textContent=now.toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"});node.dateTime=now.toISOString();node.title=now.toLocaleDateString(undefined,{weekday:"long",year:"numeric",month:"long",day:"numeric"})};
  tick();clockTimer=setInterval(tick,1000);
 }
 native.fullscreen().then(value=>{fullscreen=value;clock()}).catch(()=>{});
 native.onFullscreen(value=>{fullscreen=value;clock()});
 function approval(){
  const remembered=rememberedPairing(),known=imported?imported.unpaired!==true:!!(remembered&&!remembered.unpaired);
  const pending=!!latest&&latest.expires>Date.now();
  const expired=!!latest&&!pending;
  let state,heading,detail,action;
  if(pending){state="pending";heading="Awaiting authorization / verification";detail="Complete the Twitch approval in your browser, then confirm the connection message in OBS. Studio cannot verify the OBS token directly.";action=approvalCollapsed?"Show approval instructions":"Open Twitch setup"}
  else if(known||pairingSavedToDisk){state="saved";heading="Pairing saved · authorization unverified";detail="OBS stores and validates the Twitch authorization. Check the marquee in OBS for its connection status. Do not request another pairing just to edit your design.";action="Twitch connection"}
  else if(expired){state="expired";heading="Pairing code expired";detail="Request a new code if OBS has not already completed authorization.";action="Twitch connection"}
  else{state="unpaired";heading="Not paired";detail="Connect Twitch to request an authorization code. You can still design and test your overlay.";action="Connect Twitch"}
  el("approvalSummary").dataset.state=state;
  text("approvalStatus",heading);text("approvalDetail",detail);text("approvalAction",action);
  text("navApprovalState",state==="saved"?"Saved · unverified":state==="pending"?"Pending":state==="expired"?"Code expired":"Not paired");
  text("navTwitchState",known?"Pairing saved":pending?"Pairing in progress":"Not paired");
  text("navFileState",imported?"Linked":rememberedHandle?"Reconnect file":"Not linked");
  text("navSourceState",imported?"Marquee ready":"Install overlay");
 }
 el("approvalAction").onclick=()=>{
  if(latest&&latest.expires>Date.now()&&approvalCollapsed){el("reopenApproval").click();approval();return}
  switchWorkspace("connect");selectSetupPage("Twitch");
 };
 function obsStatus(){
  const detail=el("obsTestConnection").textContent||"";
  const connected=detail.startsWith("OBS authenticated"),checking=detail.startsWith("Checking");
  const state=connected?"connected":checking?"checking":"offline";
  const label=connected?"OBS connected":checking?"Connecting to OBS…":"OBS disconnected";
  for(const id of ["statusOBS"]){
   const node=el(id);node.dataset.state=state;
   node.dataset.tip="OBS connection|"+(detail||"No authenticated connection.")+(!connected&&!checking?"\n"+(el("obsConnectState").textContent||"Check WebSocket settings."):"")+"\nClick to open connection settings.";
   text(id,label);
  }
  text("navOBSState",connected?"Connected":checking?"Checking…":"Disconnected");
 }
 el("statusOBS").onclick=()=>{switchWorkspace("connect");selectSetupPage("OBS")};
 function configuredOBS(){return !!el("password").value&&!!val("host")&&!!val("port")}
 async function checkOBS(){
  if(!configuredOBS()||obsConnectionChecking||activeOBSTest||testIndicator||refreshingMarquee||namingMarquee||writing||loading)return;
  await sendOBS(null);obsStatus();
 }
 function scheduleOBSCheck(){clearTimeout(obsTimer);obsTimer=setTimeout(()=>void checkOBS(),900)}
 const observer=new MutationObserver(()=>{obsStatus();const detail=el("obsState").textContent||"Real Twitch ads take priority.";el("obsTestInfo").dataset.tip="OBS test status|"+detail;const error=obsTestFailure==="test";el("obsTestInfo").dataset.attention=String(error);const brief=testIndicator?(testIndicator.endless?"Endless":Math.max(0,Math.ceil((testIndicator.endsAt-Date.now())/1000))+"s left"):error?"Test issue":detail.startsWith("Stop request")?"Stopped":"Idle";text("obsTestBrief",brief==="Idle"?"":brief);el("obsTestInfo").hidden=brief==="Idle";});
 for(const id of ["obsTestConnection","obsState"])observer.observe(el(id),{childList:true,characterData:true,subtree:true});
 el("obsTestInfo").onclick=()=>{const detail=el("obsState").textContent;showTip(el("obsTestInfo"),"OBS test status|"+detail)};
 function hideTip(){clearTimeout(tipTimer);tipTimer=null;tipTarget=null;if(tip)tip.hidden=true}
 function showTip(target,raw){
  if(!target||!raw)return;
  if(!tip){tip=document.createElement("div");tip.id="studioTooltip";tip.setAttribute("role","tooltip");document.body.append(tip)}
  const parts=raw.split("|"),title=parts.shift(),body=parts.join("|");
  tip.replaceChildren();
  const heading=document.createElement("strong");heading.textContent=title;tip.append(heading);
  if(body){const desc=document.createElement("span");desc.textContent=body;tip.append(desc)}
  tip.hidden=false;tipTarget=target;
  const b=target.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
  tip.style.left=Math.max(5,Math.min(innerWidth-w-5,b.left+(b.width-w)/2))+"px";
  tip.style.top=(b.bottom+h+10<innerHeight?b.bottom+6:Math.max(5,b.top-h-6))+"px";
 }
 function rawTip(node){return node?.dataset.tip||node?.getAttribute("title")||node?.getAttribute("aria-label")||""}
 function targetFor(node){return node?.closest?.("[data-tip],[title],button[aria-label],summary[aria-label]")}
 function scheduleTip(target){
  if(!target||target===tipTarget)return;
  hideTip();tipTarget=target;tipTimer=setTimeout(()=>{if(target.isConnected)showTip(target,rawTip(target))},450);
 }
 document.addEventListener("pointerover",event=>scheduleTip(targetFor(event.target)));
 document.addEventListener("pointerout",event=>{if(tipTarget&&!tipTarget.contains(event.relatedTarget))hideTip()});
 document.addEventListener("focusin",event=>scheduleTip(targetFor(event.target)));
 document.addEventListener("focusout",hideTip);
 document.addEventListener("pointerdown",hideTip,true);
 document.addEventListener("keydown",event=>{if(event.key==="Escape")hideTip()});
 // Native browser tooltips otherwise overlap our themed tooltip. Keep their
 // text in data-tip, including dynamically added material titles.
 function migrateTitles(){
  for(const node of document.querySelectorAll("main [title]:not(#studioClock)")){
   if(!node.dataset.tip)node.dataset.tip=node.title;
   node.removeAttribute("title");
  }
 }
 const tips={canvasFit:"Fit canvas|Fill the preview area without stretching text. Ctrl+0",canvasActual:"Canvas zoom|Open slider, percentage entry and exact 16:9 or actual-size options.",canvasZoomOut:"Zoom out|Decrease by 5 percentage points. Ctrl+−",canvasZoomIn:"Zoom in|Increase by 5 percentage points. Ctrl++","obsTest-10":"10-second OBS test|Real Twitch ads take priority.","obsTest-60":"60-second OBS test|Real Twitch ads take priority.","obsTest-full":"Full test|Run one complete configured pass.","obsTest-showcase":"Showcase|Preview the material library in OBS.","saveProject":"Save|Write changes to the linked marquee. Ctrl+S",discardProject:"Discard edits|Restore the last saved design.",finishProject:"Finish editing|Close Studio. OBS continues independently."};
 for(const [id,value] of Object.entries(tips))el(id).dataset.tip=value;
 migrateTitles();obsStatus();approval();scheduleOBSCheck();obsPoll=setInterval(()=>{approval();void checkOBS()},15000);
 const approvalPoll=setInterval(approval,1000);
 window.studioUX={clock,approval,scheduleOBSCheck};
 window.addEventListener("beforeunload",()=>{clearInterval(clockTimer);clearInterval(obsPoll);clearInterval(approvalPoll);clearTimeout(obsTimer);observer.disconnect();hideTip()});
})();
