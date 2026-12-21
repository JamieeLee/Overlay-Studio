// Serialized into alert browser sources only. The editor never handles Twitch grants.
function listenForAlert(project,triggers,play){
 const {client}=project.alert;
 if(!client||!("obsstudio" in window||/OBS-Studio/i.test(navigator.userAgent)))return;
 const routes=new Map([project,...(project.variants||[])].map(({alert})=>[triggers[alert.type][1],alert.type]));
 const scopes=[...new Set([...routes.values()].map(type=>triggers[type][2]).filter(Boolean))].sort();
 const scope=scopes.join(" ");
 const key="overlayStudio.alert."+project.sourceId+"."+client;
 let grant={},active,pending,watchdog,renew,retry,attempt=0,generation=0;
 const seen=new Set(),welcomeTimers=new Map();
 const status=document.createElement("div");
 status.style.cssText="position:fixed;inset:20% 10%;background:#171627;color:white;display:grid;place-items:center;font:clamp(16px,3vw,44px) system-ui;text-align:center;padding:3%;z-index:999";
 function report(text){
  status.textContent=text;
  if(text)document.body.append(status);else status.remove();
 }
 function close(socket){
  if(socket){clearTimeout(welcomeTimers.get(socket));welcomeTimers.delete(socket);socket.onmessage=socket.onclose=socket.onerror=null;socket.close()}
 }
 function reset(){
  generation++;clearTimeout(retry);clearTimeout(watchdog);clearTimeout(renew);
  close(pending);close(active);pending=active=null;
  return generation;
 }
 const permanent=message=>Object.assign(Error(message),{permanent:true});
 function failed(g,error){
  if(g!==generation)return;
  reset();
  if(error.permanent){
   console.warn("Overlay Studio alert:",error.message);
   if(status.isConnected)report(error.message+" · Double-click to reconnect, Esc to hide.");
  }else retry=setTimeout(start,Math.min(60000,3000*2**Math.min(5,attempt++)));
 }
 async function oauth(endpoint,params){
  const options={signal:AbortSignal.timeout(15000)};
  if(params)Object.assign(options,{method:"POST",body:new URLSearchParams({client_id:client,...params})});
  else options.headers={Authorization:"OAuth "+grant.access};
  const res=await fetch("https://id.twitch.tv/oauth2/"+endpoint,options);
  if(res.status===429||res.status>=500)throw Error("Twitch unavailable");
  return {ok:res.ok,data:await res.json()};
 }
 function save(data){
  if(!data.access_token)throw permanent("Twitch authorization failed");
  grant={access:data.access_token,refresh:data.refresh_token||grant.refresh||""};
  try{localStorage.setItem(key,JSON.stringify(grant))}catch{throw permanent("Enable OBS browser storage")}
 }
 async function pair(){
  const g=reset();
  report("Requesting Twitch code…");
  try{
   const r=await oauth("device",{scopes:scope});
   if(g!==generation)return;
   if(!r.ok)throw permanent("Check your public Twitch Client ID");
   const d=r.data,expires=Date.now()+d.expires_in*1000;
   report("Open twitch.tv/activate and enter "+d.user_code+" · Esc to hide");
   let delay=Math.max(5,d.interval||5)*1000;
   while(Date.now()+delay<expires){
    await new Promise(resolve=>setTimeout(resolve,delay));
    if(g!==generation)return;
    const token=await oauth("token",{device_code:d.device_code,grant_type:"urn:ietf:params:oauth:grant-type:device_code",scopes:scope});
    if(g!==generation)return;
    if(token.ok){save(token.data);report("Connecting…");return start()}
    const problem=token.data.message||token.data.error;
    if(problem==="slow_down")delay+=5000;
    else if(problem!=="authorization_pending")break;
   }
   throw permanent("Pairing expired or denied");
  }catch(e){if(g===generation)report(e.permanent?e.message:"Twitch unavailable. Double-click to retry.")}
 }
 // Never show account information or activation codes automatically on a live output.
 addEventListener("dblclick",pair);
 addEventListener("keydown",e=>{if(e.key==="Escape")report("")});
 async function validate(g){
  let r=await oauth("validate");
  if(g!==generation)return;
  if(!r.ok&&grant.refresh){
   const next=await oauth("token",{grant_type:"refresh_token",refresh_token:grant.refresh});
   if(g!==generation)return;
   if(!next.ok)throw permanent("Twitch login expired");
   save(next.data);r=await oauth("validate");
  }
  if(g!==generation)return;
  const u=r.data;
  if(!r.ok||u.client_id!==client||!u.user_id||scopes.some(s=>!u.scopes?.includes(s)))throw permanent("Missing Twitch authorization");
  renew=setTimeout(()=>validate(g).catch(e=>failed(g,e)),3550000);
  return u.user_id;
 }
 function connect(g,user,url="wss://eventsub.wss.twitch.tv/ws?keepalive_timeout_seconds=30"){
  const socket=pending=new WebSocket(url);
  const timeout=setTimeout(()=>{if(pending===socket)failed(g,Error("Welcome timeout"))},15000);welcomeTimers.set(socket,timeout);
  socket.onclose=()=>{if(socket===pending||!pending)failed(g,Error("Disconnected"))};
  socket.onmessage=async e=>{
   if(g!==generation)return;
   try{
    const {metadata:m,payload:p}=JSON.parse(e.data);
    clearTimeout(watchdog);watchdog=setTimeout(()=>failed(g,Error("Keepalive timeout")),45000);
    if(m.message_type==="session_welcome"){
     clearTimeout(timeout);welcomeTimers.delete(socket);
     if(!active){
      // One session carries every configured subscription, including testable ad breaks.
      await Promise.all([...routes].map(async ([eventType,type])=>{
      const condition=type==="raid"?{to_broadcaster_user_id:user}:{broadcaster_user_id:user};
      if(type==="follow")condition.moderator_user_id=user;
      const res=await fetch("https://api.twitch.tv/helix/eventsub/subscriptions",{
       method:"POST",signal:AbortSignal.timeout(10000),
       headers:{"Client-Id":client,Authorization:"Bearer "+grant.access,"Content-Type":"application/json"},
       body:JSON.stringify({type:eventType,version:type==="follow"?"2":"1",condition,transport:{method:"websocket",session_id:p.session.id}})
      });
      if(g!==generation)return;
      if([400,403].includes(res.status))throw permanent("Twitch refused this alert subscription");
      if(!res.ok)throw Error("Subscription failed");
      }));
      if(g!==generation)return;
     }
     close(active);active=socket;pending=null;attempt=0;
     if(status.isConnected){report("Connected · "+routes.size+" event types");setTimeout(()=>{if(g===generation)report("")},3000)}
    }else if(m.message_type==="session_reconnect"&&!pending){
     const next=new URL(p.session.reconnect_url);
     if(next.protocol!=="wss:"||!next.hostname.endsWith(".twitch.tv"))throw Error("Invalid reconnect");
     connect(g,user,next.href);
    }else if(m.message_type==="revocation")throw permanent("Twitch permission revoked");
    else if(m.message_type==="notification"&&routes.has(m.subscription_type)&&typeof m.message_id==="string"&&!seen.has(m.message_id)&&p?.event&&typeof p.event==="object"&&!Array.isArray(p.event)){
     seen.add(m.message_id);if(seen.size>512)seen.delete(seen.values().next().value);
     play(p.event,routes.get(m.subscription_type));
    }
   }catch(error){failed(g,error)}
  };
 }
 async function start(){
  const g=reset();
  try{const user=await validate(g);if(g===generation)connect(g,user)}catch(e){failed(g,e)}
 }
 try{grant=JSON.parse(localStorage.getItem(key)||"{}")||{}}catch{}
 if(grant.access)start();
}
