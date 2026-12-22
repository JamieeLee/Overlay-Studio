(()=>{
 const native=window.studioDesktop;if(!native)return;
 const panel=el('desktopUpdate'),message=el('desktopUpdateMessage'),action=el('desktopUpdateAction'),check=el('desktopUpdateCheck'),progress=el('desktopUpdateProgress'),percent=el('desktopUpdatePercent');
 panel.hidden=false;
 const channel=el('desktopChannel');
 let savedChannel='release',current={kind:'idle'},busy=false,updatePending=false,pendingChannel=null;
 native.version().then(v=>{
  const nightly=/-nightly\./.test(v);el('desktopVersion').textContent=nightly?'Desktop Nightly · '+v:v==='1.1.0'?'Desktop 1.0 REL':'Desktop v'+v;
 }).catch(()=>{});
 const versionLabel=v=>typeof v!=='string'?'':/^nightly\.\d+$/.test(v)?'Nightly #'+v.split('.')[1]:/-nightly\.\d+$/.test(v)?'Nightly #'+v.split('-nightly.')[1]:v==='1.1.0'?'1.0 REL':'v'+v;
 function paint(s){
  const target=versionLabel(s.version);
  current=s;
  const reportedChannel=s.channel||savedChannel;
  if(pendingChannel!==reportedChannel){updatePending=false;pendingChannel=reportedChannel}
  if(["available","ready"].includes(s.kind))updatePending=true;
  else if(!["checking","downloading"].includes(s.kind))updatePending=false;
  panel.dataset.state=s.kind;
  const shortcut=el("openPreferences"),tab=el("prefUpdates");
  shortcut.dataset.state=tab.dataset.state=s.kind;
  shortcut.dataset.updatePending=tab.dataset.updatePending=String(updatePending);
  shortcut.setAttribute?.("aria-label",updatePending?"Settings, update available":"Settings");
  shortcut.dataset.tip=s.kind==="available"?"Settings|"+(target?target+" is available.":"An update is available."):s.kind==="ready"?"Settings|Update downloaded and ready to install.":s.kind==="downloading"?"Settings|Downloading update.":"Settings|Application settings.";
  tab.textContent=updatePending?"Updates •":"Updates";
  if(s.channel){savedChannel=s.channel;channel.value=s.channel;}
  const setupBusy=s.kind==='nightly-setup'&&s.dependency==='installing';
  const blocked=setupBusy||['checking','downloading','installing'].includes(s.kind);
  el('nightlySetup').hidden=s.kind!=='nightly-setup';el('installGithubCli').hidden=s.dependency!=='missing';el('installGithubCli').disabled=setupBusy;
  el('nightlySetupHint').textContent=s.dependency==='auth'?'In a terminal, run gh auth login --hostname github.com, then check again.':s.dependency==='installing'?'Installing the official GitHub CLI…':'If gh was just installed, restart Studio if needed before signing in.';
  channel.disabled=busy||blocked;
  const amount=Math.min(100,Math.max(0,Number(s.percent)||0));
  message.textContent=s.kind==='downloading'?'Downloading update…':s.kind==='ready'?(s.message||'Update downloaded · ready to install'):s.kind==='installing'?'Closing Studio · continue in the Windows installer…':s.message||'';
  if(target&&s.kind==='available'&&s.message==='Update available.')message.textContent=target+' is available.';
  else if(target&&['available','downloading','ready','installing'].includes(s.kind)&&!message.textContent.includes(target))message.textContent=target+' · '+message.textContent;
  const checksum=el('installerChecksum');checksum.hidden=!s.integrity||!['ready','installing'].includes(s.kind);
  el('installerChecksumLabel').textContent=checksum.hidden?'':s.integrity.algorithm+' match — installer verified';
  el('installerChecksumValue').textContent=checksum.hidden?'':s.integrity.value;
  percent.hidden=s.kind!=='downloading'||!Number.isFinite(s.percent);
  percent.textContent=amount+'%';
  action.hidden=!['available','ready','installing'].includes(s.kind);
  action.disabled=busy||s.kind==='installing';
  action.textContent=s.kind==='ready'?'Close & update':s.kind==='installing'?'Installing…':'Download update';
  check.disabled=busy||setupBusy||['checking','downloading','installing'].includes(s.kind);
  check.hidden=['downloading','ready','installing'].includes(s.kind);
  progress.hidden=!['downloading','ready','installing'].includes(s.kind);
  if(s.kind==='installing'||s.kind==='downloading'&&!Number.isFinite(s.percent))progress.removeAttribute('value');
  else progress.value=s.kind==='downloading'?amount:100;
 }
 function askUpdateChoice(){
  const dialog=el("updateChoiceDialog");
  return new Promise(resolve=>{
   let choice="cancel";
   el("updateChoiceYes").onclick=()=>{choice="save";dialog.close()};
   el("updateChoiceNo").onclick=()=>{choice="discard";dialog.close()};
   el("updateChoiceCancel").onclick=()=>dialog.close();
   dialog.onclose=()=>{dialog.onclose=null;resolve(choice)};
   dialog.showModal();el("updateChoiceCancel").focus();
  });
 }
 async function install(){
  if(projectBusy()||window.overlaySuite?.busy()){message.textContent='Finish saving or importing before updating.';return}
  if(window.overlaySuite?.dirty()||dirtyProject()){
   el("updateChoiceNote").textContent="You have unsaved design changes. Save them before updating, discard them, or cancel the update.";
   const choice=await askUpdateChoice();
   if(choice==="cancel"){message.textContent="Update postponed. Your edits are unchanged.";return}
   if(projectBusy()||window.overlaySuite?.busy()){message.textContent="Finish saving or importing before updating.";return}
   if(choice==="save"){
    if(window.overlaySuite?.dirty()&&!await window.overlaySuite.export()){message.textContent="Save cancelled or failed. Update postponed.";return}
    if(dirtyProject()&&!await saveLinked()){message.textContent="Marquee save failed. Update postponed.";return}
   }else{
    if(window.overlaySuite?.dirty())window.overlaySuite.discard();
    if(dirtyProject())discardEdits();
   }
  }
  if(projectBusy()||dirtyProject()||window.overlaySuite?.dirty()||window.overlaySuite?.busy()){message.textContent="Finish your edits before updating.";return}
  try{if(await native.updateInstall()===false)throw Error("Update not accepted")}catch{message.textContent="Update not ready or Studio could not close. Retry Close & update when ready."}
 }
 action.onclick=async()=>{
  if(busy||!['available','ready'].includes(current.kind))return;
  busy=true;action.disabled=true;channel.disabled=true;
  try{
   if(current.kind==='ready')await install();
   else await native.updateDownload();
  }catch{message.textContent='Update failed. Try again.'}
  finally{busy=false;action.disabled=current.kind==='installing';channel.disabled=['checking','downloading','installing'].includes(current.kind)||current.dependency==='installing'}
 };
 const verify=el('verifyInstalled'),verification=el('installedIntegrity'),result=el('installedIntegrityStatus'),expected=el('installedExpected'),actual=el('installedActual');
 async function verifyInstalled(){
  if(verify.disabled)return;
  verify.disabled=true;verification.hidden=false;result.textContent='Checking installed files against GitHub…';result.dataset.state='checking';expected.textContent=actual.textContent='';
  try{
   const data=await native.verifyInstallation();result.dataset.state=data.kind;
   const version=versionLabel(data.version);
   if(data.kind==='match'||data.kind==='mismatch'){
    result.textContent=data.kind==='match'?version+' · SHA-256 match ('+data.count+' packaged files) verified.':version+' · SHA-256 mismatch ('+data.changed+' of '+data.count+' packaged files differ or could not be read). Download a clean copy from GitHub.';
    expected.textContent='GitHub: '+data.expected;actual.textContent='Installed: '+data.actual;
   }else result.textContent=data.kind==='unavailable'?'No official installation manifest is available for this build.':'Could not verify installation against GitHub. Try again later.';
  }catch{result.dataset.state='error';result.textContent='Could not verify installation against GitHub.'}
  finally{verify.disabled=false}
 }
 verify.onclick=verifyInstalled;
 check.onclick=()=>native.updateCheck().catch(()=>{message.textContent='Update check failed.'});
 channel.onchange=async()=>{
  if(busy){channel.value=savedChannel;return}
  const value=channel.value;
  if(value==='ptr'&&!confirm('PTR builds are experimental and may contain bugs. Opt in?')){channel.value=savedChannel;return}
  if(value==='nightly'&&!confirm('Nightly is intended for contributors and advanced testers. Builds may break and require GitHub CLI (gh) and a GitHub sign-in. Enable Nightly?')){channel.value=savedChannel;return}
  if(savedChannel==='nightly'&&value!=='nightly'&&!confirm('Switch to a different channel? This may install an older build. Older releases may not offer Nightly again until updated. Save your work first.')){channel.value=savedChannel;return}
  if(current.kind==='ready'&&!confirm('Discard the staged update and change channel?')){channel.value=savedChannel;return}
  busy=true;channel.disabled=true;action.disabled=true;check.disabled=true;
  try{savedChannel=await native.updateChannel(value);channel.value=savedChannel;await native.updateCheck()}catch{channel.value=savedChannel;current={...current,message:'Could not change the update channel.'}}
  finally{busy=false;paint(current)}
 };
 el('installGithubCli').onclick=async()=>{try{if(await native.installGithubCli())await native.updateCheck()}catch{message.textContent='Install GitHub CLI from the setup guide, then check again.'}};
 native.onUpdate(paint);native.updateStatus().then(paint).then(()=>native.updateCheck()).catch(()=>{message.textContent='Update check unavailable.'});
})();
