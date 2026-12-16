// Installed font names remain local. Users may type any font family directly.
const bundledFontFamilies=["Coiny"];
const fallbackFontFamilies=["Arial","Arial Black","Impact","Verdana","Trebuchet MS","Segoe UI","Georgia","Consolas","Arial Rounded MT Bold","Segoe Script","Segoe UI Light"];
let fontCatalogLoading=false;
async function refreshFontFamilies(){
 const native=window.studioDesktop;
 if(!native?.fontFamilies||fontCatalogLoading)return;
 fontCatalogLoading=true;
 try{
  const found=await native.fontFamilies(),names=new Map();
  for(const raw of [...bundledFontFamilies,...fallbackFontFamilies,...(Array.isArray(found)?found:[])]){
   const name=validFontFamily(raw);if(name&&!names.has(name.toLowerCase()))names.set(name.toLowerCase(),name);
  }
  el("fontFamilies").replaceChildren(...[...names.values()].sort((a,b)=>a.localeCompare(b)).map(name=>{
   const option=document.createElement("option");option.value=name;
   if(bundledFontFamilies.includes(name))option.label="Bundled";
   return option;
  }));
 }catch{}finally{fontCatalogLoading=false}
}
el("font").addEventListener("focus",refreshFontFamilies);
if(window.studioDesktop)void refreshFontFamilies();
