// Notes are bundled at build time; opening them never requires a network request.
(()=>{
 const version=STUDIO_RELEASE_NOTES.version;
 const link=el("studioVersionLink"),dialog=el("releaseNotesDialog");
 const desktop=!!window.studioDesktop;
 const nightly=version.includes("-nightly.");
 const display=nightly?"Nightly #"+version.split("-nightly.")[1]:desktop&&version==="1.1.0"?"1.0 REL":"v"+version;
 link.textContent=display;
 function openNotes(){
  el("releaseNotesVersion").textContent="Installed version · "+display+(version.includes("-ptr.")?" · Development (PTR)":"")+(desktop&&version==="1.1.0"?" · Build 1.1.0":"");
  const content=el("releaseNotesContent");content.replaceChildren();
  STUDIO_RELEASE_NOTES.sections.forEach((section,i)=>{
   const wrapper=document.createElement(i?"details":"section");
   const title=document.createElement(i?"summary":"h3");
   title.textContent=section.heading;wrapper.append(title);
   const list=document.createElement("ul");
   for(const note of section.notes){const item=document.createElement("li");item.textContent=note;list.append(item)}
   wrapper.append(list);content.append(wrapper);
  });
  const github=el("releaseNotesGitHub");
  github.href=nightly?"https://github.com/JamieeLee/Twitch-Ad-Overlay/actions/workflows/nightly.yml?query=branch%3Anightly":"https://github.com/JamieeLee/Twitch-Ad-Overlay/releases/tag/v"+encodeURIComponent(version);
  github.textContent=nightly?"View nightly builds on GitHub ↗":"View release on GitHub ↗";
  dialog.showModal();
 }
 link.onclick=openNotes;el("desktopReleaseNotes").onclick=openNotes;
 el("closeReleaseNotes").onclick=el("doneReleaseNotes").onclick=()=>dialog.close();
})();
