const ticket=__TICKET__;
const CONFIG=__CONFIG__;
const SCOPE="channel:read:ads";
const KEY_ACTIVE_AD="jamie.ad."+ticket.id;
const key="jamie.oauth."+ticket.id;
const KEY_TEST=KEY_ACTIVE_AD+".test";
let activeAdStartedAt=0,activeAdEndsAt=0,hideTimer;
const ads=document.getElementById("adSurface");
const adsDim=document.getElementById("adsDim");

/*__EFFECTS_JS__*/
let counter,tickerGroup=null;
function stopTicker(){
 clearInterval(counter);
 if(tickerGroup){tickerGroup.dispose();tickerGroup=null}
 else{
  const line=document.getElementById("marquee");
  line.style.animation="none";line.style.transform="";line.className="ticker";line.replaceChildren();
 }
}
function playTicker(line,c,total,channel="channel",full=total,endAt=Date.now()+total*1000,options={}){
 stopTicker();
 const passSeconds=Math.max(2,Math.min(300,Number(c.seconds)||50));
 const elapsed=options.endless?Math.max(0,(Date.now()-options.startedAt)/1000):Math.min(full,Math.max(0,full-(endAt-Date.now())/1000));
 tickerGroup=createTickerGroup(ads,line,c,channel,full,elapsed,options.endless===true,()=>({width:ads.clientWidth||window.innerWidth||1920,height:ads.clientHeight||window.innerHeight||1080}));
 if(c.message.includes("{remaining}")){
  let last;
  function tick(){
   const remaining=options.endless?Math.max(0,Math.ceil(passSeconds-((Date.now()-options.startedAt)/1000)%passSeconds)):Math.max(0,Math.ceil((endAt-Date.now())/1000));
   if(remaining!==last)tickerGroup?.ink(remaining);
   last=remaining;if(!remaining)clearInterval(counter);
  }
  tick();counter=setInterval(tick,200);
 }
}
window.addEventListener("resize",()=>tickerGroup?.layout());
function customStyle(c){return c?.customEnabled===true&&typeof c.customCSS==="string"?c.customCSS.slice(0,16000):""}
function applyConfig(){
 document.getElementById("customOverlayCSS").textContent=customStyle(CONFIG);
 adsDim.style.background="rgba(0,0,0,"+CONFIG.dimOpacity+")";
}
function startTicker(total,full,endAt){
 playTicker(document.getElementById("marquee"),CONFIG,total,displayChannel(CONFIG,ticket,saved.displayName||saved.channel),full,endAt,liveRun?.endless?{endless:true,startedAt:liveRun.startedAt}:{});
}
/*__PRESETS_JS__*/
let testing=false,showcaseTimer,liveRun=null;
function acceptsTest(d){return !d?.target||d.target===ticket.id}
function testData(event){let d=event?.detail;if(typeof d==="string"){try{d=JSON.parse(d)}catch{return null}}return d}
function applyTestDesign(c){
 if(!c||typeof c.message!=="string"||!/^#[a-f0-9]{6}$/i.test(c.textColor)||!/^\d{1,3}px$/.test(c.textSize)||!["400","700","900"].includes(c.textWeight)||!Number.isFinite(c.seconds)||c.seconds<2||c.seconds>300||!Number.isFinite(c.dimOpacity))return false;
 Object.assign(CONFIG,{...placement(c),channelDisplay:typeof c.channelDisplay==="string"?c.channelDisplay.slice(0,25):"",customEnabled:c.customEnabled===true,customCSS:typeof c.customCSS==="string"?c.customCSS.slice(0,16000):"",fx:effects(c.fx),message:c.message.slice(0,180),textColor:c.textColor,textSize:c.textSize,textWeight:c.textWeight,seconds:c.seconds,dimOpacity:Math.min(1,Math.max(0,c.dimOpacity))});applyConfig();return true;
}
function liveTest(event,initial=false,recovering=false){
 const d=testData(event);if(!d||!acceptsTest(d)||typeof d.id!=="string"||!Number.isFinite(d.startedAt)||(!d.endless&&(!Number.isFinite(d.duration)||d.duration<2||d.duration>300)))return;
 recoverSavedAd();if(activeAdStartedAt)return;
 const now=Date.now(),existing=liveRun&&liveRun.id===d.id;
 // Only an explicit Start can create a run. Heartbeats cannot revive stopped or interrupted tests.
 if(!initial&&!recovering&&!existing)return;
 const endsAt=d.endless?(recovering?Number(d.endsAt):now+15000):d.startedAt+d.duration*1000;
 if(endsAt<=now||!Number.isFinite(endsAt))return;
 clearTimeout(showcaseTimer);
 const previous=existing?liveRun.fingerprint:"";
 const next=JSON.stringify(d.design);
 if(!existing){restoreDesign();if(!applyTestDesign(d.design))return}
 else if(previous!==next&&!applyTestDesign(d.design))return;
 liveRun={id:d.id,startedAt:d.startedAt,duration:d.duration,endless:d.endless===true,design:{...CONFIG},fingerprint:next,endsAt};
 testing=true;testStartedAt=d.startedAt;
 if(!recovering)try{localStorage.setItem(KEY_TEST,JSON.stringify({live:true,...liveRun}))}catch{}
 if(!existing||previous!==next||recovering||ads.style.display!=="block"){
  showAds((endsAt-now)/1000,{storedDurationSeconds:d.endless?CONFIG.seconds:d.duration,endsAt});
 }else{
  clearTimeout(hideTimer);
  hideTimer=setTimeout(()=>{if(liveRun?.id===d.id&&Date.now()>=liveRun.endsAt){clearTest();hideAds()}},Math.max(0,endsAt-Date.now()));
 }
}
window.addEventListener("JamieLinuxOverlayTestV3_Start",e=>liveTest(e,true));
window.addEventListener("JamieLinuxOverlayTestV3_Live",e=>liveTest(e));
function showcase(event){
 if(!acceptsTest(testData(event)))return;
 recoverSavedAd();
 if(activeAdStartedAt)return;
 clearTest();
 let data=event.detail;
 if(typeof data==="string"){try{data=JSON.parse(data)}catch{return}}
 let i=0;
 function play(){
  if(activeAdStartedAt||i>=names.length)return;
  const [,textColor,fx,textWeight="700"]=looks[names[i++]];
  testEvent(6,{detail:{design:{...original,...data?.design,customEnabled:false,textColor,fx,textWeight,seconds:6}},showcase:true});
  if(i<names.length)showcaseTimer=setTimeout(play,6000);
 }
 play();
}
window.addEventListener("JamieLinuxOverlayTestV1_96",showcase);
const original={...CONFIG,...placement(CONFIG),channelDisplay:typeof CONFIG.channelDisplay==="string"?CONFIG.channelDisplay:"",fx:effects(CONFIG.fx)};
function restoreDesign(){testing=false;liveRun=null;Object.assign(CONFIG,original);applyConfig()}
let testStartedAt=0;
function clearTest(){try{localStorage.removeItem(KEY_TEST)}catch{}}
function recoverTest(force=false){
 if(activeAdStartedAt)return;
 try{
  const r=JSON.parse(localStorage.getItem(KEY_TEST)||"null");
  if(!r){if(testStartedAt&&testing)hideAds();return}
  if(r.live){if(r.endsAt<=Date.now()){clearTest();if(testing)hideAds();return}if(force||liveRun?.id!==r.id||liveRun?.endsAt!==r.endsAt||ads.style.display!=="block")liveTest({detail:{...r,target:ticket.id}},false,true);return}
  if(r.startedAt+r.seconds*1000<=Date.now()){clearTest();if(testStartedAt&&testing)hideAds();return}
  if(force||testStartedAt!==r.startedAt||ads.style.display!=="block")testEvent(r.seconds,{detail:{design:r.design,testStartedAt:r.startedAt},recovering:true});
 }catch{}
}
function testEvent(seconds,event){
 if(!acceptsTest(testData(event)))return;
 clearTimeout(showcaseTimer);
 recoverSavedAd();
 if(activeAdStartedAt)return;
 if(!seconds){clearTest();if(testing)hideAds();return}
 restoreDesign();
 let d=event.detail;
 if(typeof d==="string"){try{d=JSON.parse(d)}catch{d=null}}
 applyTestDesign(d?.design);
 testing=true;
 if(!event.showcase&&Number.isFinite(seconds)&&seconds>=2&&seconds<=300){
  const start=Number(d?.testStartedAt)||Date.now(),end=start+seconds*1000;
  if(end<=Date.now()){hideAds();return}
  testStartedAt=start;
  if(!event.recovering)try{localStorage.setItem(KEY_TEST,JSON.stringify({startedAt:start,seconds,design:{...CONFIG}}))}catch{}
  showAds((end-Date.now())/1000,{storedDurationSeconds:seconds,endsAt:end});
 }else{testStartedAt=0;showAds(seconds)}
}
window.addEventListener("JamieLinuxOverlayTestV2_Run",e=>{
 let d=e.detail;if(typeof d==="string"){try{d=JSON.parse(d)}catch{return}}
 const seconds=Number(d?.duration);if(!Number.isFinite(seconds)||seconds<2||seconds>300)return;
 testEvent(seconds,{detail:d});
});
for(const seconds of [0,10,60]){
 window.addEventListener("JamieLinuxOverlayTestV1_"+seconds,e=>testEvent(seconds,e));
}

function readActiveAd(){
 try{
  const saved=JSON.parse(localStorage.getItem(KEY_ACTIVE_AD)||"null");
  if(!saved)return null;
  const startedAt=Number(saved.startedAt),durationSeconds=Number(saved.durationSeconds);
  if(!Number.isFinite(startedAt)||startedAt<=0||!Number.isFinite(durationSeconds)||durationSeconds<=0)return null;
  const endsAt=startedAt+durationSeconds*1000;
  return {startedAt,durationSeconds,endsAt};
 }catch{return null}
}
function showAds(seconds, options={}){
  const startedAt=Number(options.startedAt)||Date.now();
  const persist=options.persist===true;
  const full=Number(options.storedDurationSeconds)||Number(seconds)||1;
  const endsAt=Number(options.endsAt)||(persist?startedAt+full*1000:Date.now()+Number(seconds)*1000);
  const remaining=(endsAt-Date.now())/1000;
  if(remaining<=0)return;
  clearTimeout(hideTimer);
  activeAdStartedAt=persist?startedAt:0;
  activeAdEndsAt=persist?endsAt:0;
  if(persist){
    clearTimeout(showcaseTimer);
    clearTest();
    if(testing)restoreDesign();
    // Do not overwrite a newer break, or rewrite the shared record on recovery.
    if(!options.recovered){
      try{localStorage.setItem(KEY_ACTIVE_AD,JSON.stringify({startedAt,durationSeconds:full,endsAt}))}catch(e){console.warn("Ad storage unavailable",e)}
    }
  }
  ads.style.display="block";
  adsDim.style.display=CONFIG.dimBackground?"block":"none";
  startTicker(remaining,full,endsAt);
  hideTimer=setTimeout(()=>{
    // Timers may be delayed while a browser source is inactive.
    if(persist){recoverSavedAd();if(activeAdStartedAt===startedAt&&Date.now()>=endsAt)hideAds({clearSavedAd:true,expectedStartedAt:startedAt})}
    else {
      if(liveRun){if(Date.now()>=liveRun.endsAt){clearTest();hideAds()}return}
      const previous=testStartedAt;
      if(previous){
        recoverTest();
        if(testStartedAt!==previous)return;
      }
      hideAds();
    }
  },Math.max(0,Math.ceil(endsAt-Date.now())));
}
function hideAds(options={}){
  clearTimeout(hideTimer);
  stopTicker();
  if(testing)restoreDesign();
  testStartedAt=0;
  ads.style.display="none";
  adsDim.style.display="none";
  if(options.clearSavedAd){
    const saved=readActiveAd();
    if(saved?.startedAt===Number(options.expectedStartedAt)&&saved.endsAt<=Date.now()){
      try{localStorage.removeItem(KEY_ACTIVE_AD)}catch{}
    }
  }
  activeAdStartedAt=0;activeAdEndsAt=0;
}
function recoverSavedAd(force=false){
  const saved=readActiveAd();
  if(saved&&saved.endsAt>Date.now()){
    if(force||activeAdStartedAt!==saved.startedAt||ads.style.display!=="block"){
      showAds((saved.endsAt-Date.now())/1000,{startedAt:saved.startedAt,persist:true,recovered:true,storedDurationSeconds:saved.durationSeconds,endsAt:saved.endsAt});
    }
  }else if(saved&&saved.endsAt<=Date.now()){
    if(activeAdStartedAt===saved.startedAt)hideAds({clearSavedAd:true,expectedStartedAt:saved.startedAt});
    else try{localStorage.removeItem(KEY_ACTIVE_AD)}catch{}
  }else if(activeAdStartedAt&&activeAdEndsAt<=Date.now()){
    hideAds();
  }
}
function resumeAd(){if(document.visibilityState!=="hidden"){recoverSavedAd(true);recoverTest(true)}}
window.addEventListener("storage",e=>{if(e.key===KEY_ACTIVE_AD)recoverSavedAd();if(e.key===KEY_TEST)recoverTest()});
document.addEventListener("visibilitychange",resumeAd);
window.addEventListener("pageshow",resumeAd);
window.addEventListener("obsSourceActiveChanged",e=>{if(e.detail?.active!==false){recoverSavedAd(true);recoverTest(true)}});
window.addEventListener("obsSourceVisibleChanged",e=>{if(e.detail?.visible!==false){recoverSavedAd(true);recoverTest(true)}});
window.addEventListener("obsSceneChanged",()=>{recoverSavedAd(true);recoverTest(true)});

function setOverlayStatus(text,visible=false){
 console.log("[Ad overlay] "+text);
 const box=document.getElementById("status");
 box.textContent=text;box.style.display=visible?"block":"none";
}

applyConfig();
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let saved={},session,renewTimer,watchdog,epoch=0,first=false,backoff=5000;
class SetupError extends Error{}
async function api(path,params,headers={}){
 const options={headers,signal:AbortSignal.timeout(18000)};
 if(params) Object.assign(options,{method:"POST",body:new URLSearchParams({client_id:ticket.client,...params})});
 const r=await fetch("https://id.twitch.tv/oauth2/"+path,options);
 if(r.status===429||r.status>=500)throw Error("Twitch unavailable");
 return {ok:r.ok,data:await r.json(),status:r.status};
}
function store(t){
 if(!t.access_token)throw new SetupError("Missing Twitch grant.");
 saved={access:t.access_token,refresh:t.refresh_token||saved.refresh||""};
 try{localStorage.setItem(key,JSON.stringify(saved))}catch{throw new SetupError("Enable OBS browser storage.")}
}
async function redeem(){
 let delay=1000*Math.max(5,ticket.interval);
 setOverlayStatus("Waiting for Twitch approval in your browser…",true);
 while(Date.now()+delay<ticket.expires){
  await sleep(delay);
  const r=await api("token",{device_code:ticket.device,grant_type:"urn:ietf:params:oauth:grant-type:device_code",scopes:SCOPE});
  if(r.ok){store(r.data);first=true;return}
  const why=r.data.message||r.data.error;
  if(why==="authorization_pending")continue;
  if(why==="slow_down"){delay+=5000;continue}
  break;
 }
 throw new SetupError("Pairing expired, denied or already used.");
}
async function auth(){
 if(!saved.access&&!saved.refresh)await redeem();
 for(let attempt=0;attempt<2;attempt++){
  if(saved.access){
   const r=await api("validate",null,{Authorization:"OAuth "+saved.access});
   if(r.ok){
    const u=r.data;
    if(u.client_id!==ticket.client||!u.user_id||!u.scopes?.includes(SCOPE))throw new SetupError("Missing Twitch permission.");
    if(ticket.channel&&u.login?.toLowerCase()!==ticket.channel.toLowerCase()){
      localStorage.removeItem(key);throw new SetupError("Wrong broadcaster account.");
    }
    saved.channel=u.login;
    if(!CONFIG.channelDisplay&&!ticket.channelDisplay){
     try{const profile=await fetch("https://api.twitch.tv/helix/users?id="+encodeURIComponent(u.user_id),{headers:{"Client-Id":ticket.client,Authorization:"Bearer "+saved.access},signal:AbortSignal.timeout(5000)});if(profile.ok){const result=await profile.json();saved.displayName=result.data?.[0]?.display_name||u.login}}catch{}
    }
    return u;
   }
   if(r.status!==401)throw Error("Validation unavailable");
  }
  if(attempt||!saved.refresh)break;
  const r=await api("token",{grant_type:"refresh_token",refresh_token:saved.refresh});
  if(!r.ok)break;
  store(r.data);
 }
 throw new SetupError("Twitch login expired.");
}
function closeSocket(sock){
 if(sock){sock.onmessage=sock.onclose=null;sock.close()}
}
let pending;
function fail(g,err){
 if(g!==epoch)return;
 epoch++;clearTimeout(watchdog);clearTimeout(renewTimer);
 closeSocket(pending);closeSocket(session);pending=session=null;
 if(err instanceof SetupError){
  setOverlayStatus(err.message+" Generate a new source in Setup.html.",first||!saved.access||Date.now()<ticket.expires);
  return;
 }
 setOverlayStatus("Retrying Twitch connection…",first||!saved.access);
 setTimeout(start,backoff);backoff=Math.min(60000,backoff*2);
}
async function subscribe(id,user){
 const r=await fetch("https://api.twitch.tv/helix/eventsub/subscriptions",{
 method:"POST",signal:AbortSignal.timeout(10000),
 headers:{"Client-Id":ticket.client,Authorization:"Bearer "+saved.access,"Content-Type":"application/json"},
 body:JSON.stringify({type:"channel.ad_break.begin",version:"1",condition:{broadcaster_user_id:user.user_id},transport:{method:"websocket",session_id:id}})});
 if(r.status===403||r.status===400)throw new SetupError("Ad subscription refused.");
 if(!r.ok)throw Error("Subscription unavailable");
}
function connect(g,user,url="wss://eventsub.wss.twitch.tv/ws?keepalive_timeout_seconds=30"){
 const socket=pending=new WebSocket(url);
 const timeout=setTimeout(()=>{if(pending===socket)fail(g,Error("Welcome timeout"))},15000);
 socket.onclose=()=>{if(socket===pending||!pending)fail(g,Error("Closed"))};
 socket.onmessage=async e=>{
  if(g!==epoch)return;
  try{
   const m=JSON.parse(e.data),t=m.metadata.message_type;
   clearTimeout(watchdog);watchdog=setTimeout(()=>fail(g,Error("Timeout")),45000);
   if(t==="session_welcome"){
    clearTimeout(timeout);
    if(session)closeSocket(session);
    else await subscribe(m.payload.session.id,user);
    if(g!==epoch)return;
    session=socket;pending=null;backoff=5000;
    if(first){
     first=false;setOverlayStatus("Connected to @"+user.login+" · Listening for ads",true);
     setTimeout(()=>{if(g===epoch)setOverlayStatus("Listening")},6000);
    }else setOverlayStatus("Listening");
   }else if(t==="session_reconnect"){
    const u=new URL(m.payload.session.reconnect_url);
    if(u.protocol!=="wss:"||!u.hostname.endsWith(".twitch.tv"))throw Error("Invalid reconnect");
    if(!pending)connect(g,user,u.href);
   }else if(t==="revocation")throw new SetupError("Permission revoked.");
   else if(t==="notification"&&m.metadata.subscription_type==="channel.ad_break.begin"){
    const ad=m.payload.event,seconds=Number(ad.duration_seconds),startedAt=Date.parse(ad.started_at)||Date.now();if(ad.broadcaster_user_name)saved.displayName=ad.broadcaster_user_name;
    const left=seconds-(Date.now()-startedAt)/1000;
    const prior=readActiveAd();
    if(left>0&&startedAt!==activeAdStartedAt&&(!prior||prior.startedAt<=startedAt))showAds(left,{persist:true,startedAt,storedDurationSeconds:seconds});
   }
  }catch(err){fail(g,err)}
 };
}
async function start(){
 const g=++epoch;
 async function check(){
  try{await auth();if(g===epoch)renewTimer=setTimeout(check,3550000)}catch(err){fail(g,err)}
 }
 try{
  const user=await auth();
  if(g!==epoch)return;
  renewTimer=setTimeout(check,3550000);
  connect(g,user);
 }catch(err){fail(g,err)}
}
if(window.__studioPreview){
 const preview=window.__studioPreview;
 document.body.style.background=preview.background;
 document.title="Twitch Ad Marquee · Preview";
 const panel=document.createElement("div");panel.style.cssText="position:fixed;z-index:2147483647;top:12px;left:12px;right:12px;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px;background:#161421e8;color:white;border-radius:10px;font:14px system-ui";
 const label=document.createElement("span"),close=document.createElement("button");close.textContent="Close preview";close.style.cssText="padding:7px 12px;cursor:pointer";close.onclick=()=>window.close();panel.append(label,close);document.body.append(panel);
 const end=Date.now()+preview.duration*1000;const update=()=>{const left=Math.max(0,Math.ceil((end-Date.now())/1000));label.textContent=left?"LOCAL PREVIEW · "+left+"s remaining · "+(CONFIG.motion==="static"?"stationary":CONFIG.seconds+"s per pass"):"Preview complete · Close or run another test in Studio";if(!left)clearInterval(previewClock)};
 showAds(preview.duration,{storedDurationSeconds:preview.duration,endsAt:end});const previewClock=setInterval(update,200);update();
 document.addEventListener("keydown",e=>{if(e.key==="Escape")window.close()});
}else if("obsstudio" in window||/OBS-Studio/i.test(navigator.userAgent)){
 try{
  saved=JSON.parse(localStorage.getItem(key)||"{}");
  recoverSavedAd();
  recoverTest();
  if(ticket.once && ticket.once.expires>Date.now() && localStorage.getItem(key+".tested")!==ticket.once.id){
   localStorage.setItem(key+".tested",ticket.once.id);
   if(!activeAdStartedAt)testEvent(10,{});
  }
  if(ticket.unpaired===true){setOverlayStatus("Marquee ready for OBS tests. Connect Twitch in Studio to enable automatic ad detection.");}else start();
 }catch{setOverlayStatus("OBS storage unavailable. Check browser settings.",true)}
}else setOverlayStatus("Choose this file in OBS → Browser Source → Local file. Open Setup.html for setup.",true);
