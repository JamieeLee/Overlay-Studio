'use strict';
const path=require('node:path');
const fs=require('node:fs/promises');
const {spawn}=require('node:child_process');
const {randomUUID}=require('node:crypto');
const h264=['-c:v','libx264','-preset','fast','-crf','18','-pix_fmt','yuv420p'];
const codecs={
 webm:['-c:v','libvpx-vp9','-pix_fmt','yuva420p','-auto-alt-ref','0','-crf','22','-b:v','0','-speed','4'],
 mov:['-c:v','prores_ks','-profile:v','4','-pix_fmt','yuva444p10le'],
 gif:['-vf','split[a][b];[a]palettegen=stats_mode=single[p];[b][p]paletteuse=new=1','-loop','0'],
 mp4:h264,mkv:h264,flv:h264,ts:h264,avi:['-c:v','mpeg4','-q:v','3','-pix_fmt','yuv420p']
};
const isClip=format=>Object.hasOwn(codecs,format);
async function encoder(){
 const name=process.platform==='win32'?'ffmpeg.exe':'ffmpeg';
 for(const entry of (process.env.PATH||'').split(path.delimiter)){
  const dir=entry.replace(/^"|"$/g,'');
  if(!path.isAbsolute(dir))continue;
  const file=path.join(dir,name);
  try{if((await fs.stat(file)).isFile())return file}catch{}
 }
 throw Error('Install FFmpeg on PATH and restart Overlay Studio to export motion.');
}
async function encodeClip(output,format,{seconds,fps,width,height},frame,signal){
 if(!isClip(format)||![15,30,60].includes(fps)||!Number.isFinite(seconds)||seconds<1||seconds>60)throw Error('Use 1–60 seconds at 15, 30 or 60 fps.');
 if(width*height>3840*2160||width%2||height%2)throw Error('Choose even dimensions up to 4K for motion.');
 const binary=await encoder();
 const tmp=path.join(path.dirname(output),'.studio-'+randomUUID()+'.'+format);
 const proc=spawn(binary,['-nostdin','-v','error','-n','-f','image2pipe','-framerate',String(fps),'-vcodec','png','-i','pipe:0','-an',...codecs[format],tmp],{windowsHide:true,stdio:['pipe','ignore','pipe'],signal});
 let problem='';
 proc.stderr.on('data',chunk=>{problem=(problem+chunk).slice(-600)});
 proc.stdin.on('error',()=>{});
 const done=new Promise(resolve=>{
  proc.on('error',error=>{problem=error.message});
  proc.once('close',code=>resolve(code));
 });
 try{
  for(let i=0;i<Math.round(seconds*fps);i++){
   signal.throwIfAborted();
   const png=await frame(i*1000/fps);
   if(proc.stdin.destroyed)throw Error('FFmpeg stopped. Check encoder support for '+format+'. '+problem);
   await new Promise((resolve,reject)=>proc.stdin.write(png,e=>e?reject(e):resolve()));
  }
  proc.stdin.end();
  if(await done!==0)throw Error('FFmpeg export failed. '+problem);
  signal.throwIfAborted();
  await fs.copyFile(tmp,output,fs.constants.COPYFILE_EXCL);
 }finally{
  if(proc.exitCode===null)proc.kill();
  await done;
  await fs.rm(tmp,{force:true});
 }
}
module.exports={isClip,encodeClip};
