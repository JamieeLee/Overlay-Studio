'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {normalizeBackend}=require('./graphics.cjs');
const scales=[1,1.1,1.25,1.5,1.75,2];
function normalizePreferences(raw={}){
 const r=raw&&typeof raw==='object'?raw:{};
 const b=r.bounds;
 const bounds=b&&['x','y','width','height'].every(k=>Number.isInteger(b[k]))&&b.width>=770&&b.height>=620&&b.width<=10000&&b.height<=10000?{x:b.x,y:b.y,width:b.width,height:b.height}:null;
 const graphicsBackend=normalizeBackend(r.graphicsBackend,r.hardwareAcceleration);
 return {scale:scales.includes(r.scale)?r.scale:1,rememberWindow:r.rememberWindow!==false,showFullscreenClock:r.showFullscreenClock!==false,hardwareAcceleration:graphicsBackend!=='software',graphicsBackend,autoGraphicsFallback:graphicsBackend==='auto'&&['d3d11','software'].includes(r.autoGraphicsFallback)?r.autoGraphicsFallback:null,bounds,maximized:r.maximized===true};
}
function restoreBounds(pref,displays){
 if(!pref.rememberWindow||!pref.bounds)return {};
 const b=pref.bounds;
 const visible=displays.some(({workArea:a})=>Math.min(b.x+b.width,a.x+a.width)-Math.max(b.x,a.x)>=120&&Math.min(b.y+b.height,a.y+a.height)-Math.max(b.y,a.y)>=80);
 return visible?b:{};
}
function loadPreferences(root){try{return normalizePreferences(JSON.parse(fs.readFileSync(path.join(root,'studio-preferences.json'),'utf8')))}catch{return normalizePreferences()}}
function savePreferences(root,pref){
 const target=path.join(root,'studio-preferences.json'),tmp=target+'.tmp';
 fs.writeFileSync(tmp,JSON.stringify(normalizePreferences(pref)),{mode:0o600});fs.renameSync(tmp,target);
}
module.exports={normalizePreferences,restoreBounds,loadPreferences,savePreferences};
