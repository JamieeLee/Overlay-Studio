'use strict';
const {contextBridge,ipcRenderer}=require('electron');
const call=(name,...args)=>ipcRenderer.invoke('studio:'+name,...args);
contextBridge.exposeInMainWorld('studioDesktop',Object.freeze({
 version:()=>call('version'),
 fontFamilies:()=>call('font-families'),
 preferences:()=>call('preferences-get'),
 fullscreen:()=>call('fullscreen'),
 onFullscreen:fn=>{const h=(_e,v)=>fn(v);ipcRenderer.on('studio:fullscreen',h);return ()=>ipcRenderer.removeListener('studio:fullscreen',h)},
 setPreferences:value=>call('preferences-set',value),
 graphicsInfo:()=>call('graphics-info'),
 restart:()=>call('restart'),
 onRestartCancelled:fn=>{const h=()=>fn();ipcRenderer.on('studio:restart-cancelled',h);return ()=>ipcRenderer.removeListener('studio:restart-cancelled',h)},
 onCommand:fn=>{const h=(_e,v)=>fn(v);ipcRenderer.on('studio:command',h);return ()=>ipcRenderer.removeListener('studio:command',h)},
 confirmExit:()=>call('confirm-exit'),
 onCloseRequested:fn=>{const h=()=>fn();ipcRenderer.on('studio:close-requested',h);return ()=>ipcRenderer.removeListener('studio:close-requested',h)},
 pick:(kind,start,name)=>call('pick',kind,start,name),
 defaultFolder:()=>call('default-folder'),
 exportOverlay:(name,html)=>call('suite-export',name,html),
 read:id=>call('read',id),
 write:(id,text)=>call('write',id,text),
 child:(id,name,create)=>call('child',id,name,create),
 list:id=>call('list',id),
 same:(a,b)=>call('same',a,b),
 relative:(a,b)=>call('relative',a,b),
 updateCheck:()=>call('update-check'),
 updateDownload:()=>call('update-download'),
 updateInstall:()=>call('update-install'),
 updateStatus:()=>call('update-status'),
 verifyInstallation:()=>call('verify-installation'),
 updateChannel:channel=>call('update-channel',channel),
 installGithubCli:()=>call('install-github-cli'),
 onUpdate:fn=>{const h=(_e,v)=>fn(v);ipcRenderer.on('studio:update',h);return ()=>ipcRenderer.removeListener('studio:update',h)}
}));
