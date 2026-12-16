'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const modes=['auto','d3d11','d3d11on12','vulkan','software'];
function normalizeBackend(raw,legacy=true){
 return modes.includes(raw)?raw:legacy===false?'software':'auto';
}
function supportedBackend(mode,platform){
 return platform!=='win32'&&['d3d11','d3d11on12'].includes(mode)?'auto':mode;
}
function fallbackBackend(mode){return mode==='d3d11'?'software':mode==='software'?'software':'d3d11'}
function nextBackend(requested,unfinished,platform,safe=false){
 if(safe)return 'software';
 const mode=supportedBackend(requested,platform);
 if(mode===unfinished&&mode!=='auto'&&mode!=='software')return supportedBackend(fallbackBackend(mode),platform);
 return mode;
}
// Query before Electron initializes its GPU process. Never infer the active
// adapter from NVIDIA being merely present on hybrid/multi-GPU systems.
function detectWindowsAdapters(platform=process.platform,execute=execFileSync){
 if(platform!=='win32')return [];
 try{
  const powershell=path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
  const raw=execute(powershell,['-NoLogo','-NoProfile','-NonInteractive','-Command','Get-CimInstance Win32_VideoController -ErrorAction Stop | Select-Object Name,PNPDeviceID,ConfigManagerErrorCode | ConvertTo-Json -Compress'],{encoding:'utf8',windowsHide:true,timeout:4000,maxBuffer:128*1024});
  const data=JSON.parse(raw);
  return (Array.isArray(data)?data:[data]).filter(a=>a&&typeof a.Name==='string'&&a.ConfigManagerErrorCode===0);
 }catch{return []}
}
function automaticBackend(adapters,platform){
 if(platform!=='win32'||adapters.length!==1)return 'auto';
 const a=adapters[0];
 return /^PCI\\VEN_10DE&/i.test(a.PNPDeviceID||'')&&/\bGeForce RTX (?:40|50)\d{2}\b/i.test(a.Name)?'vulkan':'auto';
}
function startupSelection(requested,unfinished,platform,safe,adapters=[],autoFallback=null){
 if(safe||requested!=='auto')return nextBackend(requested,unfinished,platform,safe);
 const preferred=automaticBackend(adapters,platform);
 if(preferred==='auto')return 'auto';
 const mode=['d3d11','software'].includes(autoFallback)?autoFallback:preferred;
 return nextBackend(mode,unfinished,platform);
}
function applyBackend(app,mode){
 if(mode==='software')app.disableHardwareAcceleration();
 else if(mode!=='auto'){
  app.commandLine.appendSwitch('use-gl','angle');
  app.commandLine.appendSwitch('use-angle',mode);
 }
}
function startupGuard(root){
 const file=path.join(root,'studio-graphics-startup.json');
 return {
  read(){try{return normalizeBackend(JSON.parse(fs.readFileSync(file,'utf8')).backend)}catch{return null}},
  begin(backend){try{fs.mkdirSync(root,{recursive:true});fs.writeFileSync(file,JSON.stringify({backend}),{mode:0o600});return true}catch{return false}},
  clear(){try{fs.rmSync(file,{force:true})}catch{}}
 };
}
function activeBackend(renderer){
 const value=String(renderer||'');
 if(/SwiftShader|WARP|software rasterizer|Microsoft Basic Render/i.test(value))return 'software';
 if(/Direct3D11on12|D3D11on12|D3D11.?on.?12/i.test(value))return 'd3d11on12';
 if(/Vulkan/i.test(value))return 'vulkan';
 if(/Direct3D11|D3D11/i.test(value))return 'd3d11';
 if(/OpenGL/i.test(value))return 'opengl';
 if(/Metal/i.test(value))return 'metal';
 return 'unknown';
}
function gpuIdentity(gpu={},renderer='',fallback={}){
 const clean=value=>String(value||'').trim().replace(/^(NVIDIA|AMD|Intel)\s+\1\s+/i,'$1 ');
 const raw=clean(renderer);
 const software=activeBackend(raw)==='software';
 let name=clean(gpu.deviceString);
 // ANGLE commonly repeats the vendor before the device name, especially on Vulkan.
 const match=raw.match(/\b(?:NVIDIA\s+)?(GeForce\s+[^,(]+)|\b((?:AMD\s+)?Radeon\s+[^,(]+)|\b(Intel(?:\(R\))?\s+(?:Arc|UHD|HD|Iris)[^,(]*)/i);
 const reported=match?clean(match[1]?'NVIDIA '+match[1]:match[2]||match[3]).replace(/\s+(?:Direct3D|D3D|vs_\d|ps_\d).*$/i,'').trim():'';
 if(!name||/^(NVIDIA|AMD|Intel|unknown|Not reported)$/i.test(name))name=software?'':reported||clean(fallback.Name);
 if(!name&&software)name=clean(fallback.Name);
 const id=Number(gpu.vendorId);
 const vendor=id===0x10de||/NVIDIA|GeForce/i.test(name)?'nvidia':id===0x1002||id===0x1022||/AMD|Radeon/i.test(name)?'amd':id===0x8086||/Intel/i.test(name)?'intel':'unknown';
 return {name:name||'Not reported',vendor:name?vendor:'unknown'};
}
function featureLabel(status){
 const labels={
  enabled:'Hardware accelerated',enabled_on:'Hardware accelerated',enabled_force:'Hardware accelerated (forced)',
  enabled_readback:'Hardware accelerated · CPU readback',disabled_software:'Software fallback · CPU',unavailable_software:'Software fallback · CPU',
  disabled_off:'Disabled',unavailable_off:'Unavailable / off',disabled:'Disabled',software:'Software · CPU',
  unavailable:'Unavailable',unknown:'Not reported'
 };
 return labels[status]||'Not reported';
}
function renderingSummary(enabled,active,features){
 if(!enabled)return 'Software rendering · GPU acceleration off';
 if(active==='software')return 'Software renderer detected · GPU acceleration requested';
 const statuses=[features.gpu_compositing,features.webgl,features.rasterization];
 const mixed=statuses.some(s=>['disabled_software','unavailable_software','software','enabled_readback'].includes(s));
 const accelerated=active!=='unknown'||statuses.some(s=>['enabled','enabled_on','enabled_force','enabled_readback'].includes(s));
 return accelerated?(mixed?'Hardware acceleration active · mixed GPU/CPU rendering':'Hardware acceleration active'):'Hardware acceleration enabled · active renderer not confirmed';
}
module.exports={gpuIdentity,featureLabel,renderingSummary,modes,normalizeBackend,supportedBackend,nextBackend,applyBackend,startupGuard,activeBackend,detectWindowsAdapters,automaticBackend,startupSelection};
