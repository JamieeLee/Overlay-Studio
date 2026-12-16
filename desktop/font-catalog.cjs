'use strict';
const {execFile}=require('node:child_process');
const path=require('node:path');
function normalizeFamilies(values){
 if(!Array.isArray(values))values=typeof values==='string'?[values]:[];
 const names=new Map();
 for(const value of values){
  if(typeof value!=='string')continue;
  const name=value.trim();
  if(!name||name.length>200||/[\u0000-\u001f\u007f]/.test(name))continue;
  const key=name.toLowerCase();
  if(!names.has(key))names.set(key,name);
 }
 return [...names.values()].sort((a,b)=>a.localeCompare(b));
}
function installedFonts(){
 if(process.platform!=='win32')return Promise.resolve([]);
 const exe=path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
 const script="[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false); $names = @(); try { Add-Type -AssemblyName PresentationCore -ErrorAction Stop; $names += [System.Windows.Media.Fonts]::SystemFontFamilies | ForEach-Object { $_.Source } } catch {}; try { Add-Type -AssemblyName System.Drawing -ErrorAction Stop; $collection = New-Object System.Drawing.Text.InstalledFontCollection; $names += $collection.Families | ForEach-Object { $_.Name }; $collection.Dispose() } catch {}; ConvertTo-Json -InputObject @($names | Sort-Object -Unique) -Compress";
 return new Promise(resolve=>execFile(exe,['-NoLogo','-NoProfile','-NonInteractive','-Command',script],{windowsHide:true,encoding:'utf8',timeout:12000,maxBuffer:2*1024*1024},(error,stdout)=>{
  if(error)return resolve([]);
  try{resolve(normalizeFamilies(JSON.parse(stdout.replace(/^\uFEFF/,''))))}catch{resolve([])}
 }));
}
module.exports={installedFonts,normalizeFamilies};
