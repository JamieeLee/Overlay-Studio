// Timeline editor sampling and ruler, using the same CSS easing definitions as
// Web Animations playback. The saved keyframe model remains property poses.
const StudioTimeline=(()=>{
 const bezier=typeof module!=="undefined"&&module.exports?require("./vendor/bezier-easing.js"):window.BezierEasing;
 const curves={"ease-in":bezier(.42,0,1,1),"ease-out":bezier(0,0,.58,1),"ease-in-out":bezier(.42,0,.58,1)};
 const identity={x:0,y:0,scale:100,angle:0,opacity:100};
 function sample(m,time){
  const frames=m?.frames||[],base={time,...identity};
  if(!frames.length)return base;
  const exact=frames.find(f=>f.time===time);
  if(exact)return {...exact};
  const next=frames.find(f=>f.time>time);
  if(!next)return {...frames.at(-1),time,ease:undefined};
  const previous=frames[frames.indexOf(next)-1]||{time:0,...identity};
  const progress=Math.max(0,Math.min(1,(time-previous.time)/(next.time-previous.time)));
  const easing=previous.ease||m.easing||"linear";
  const amount=easing==="steps(1, end)"?(progress===1?1:0):curves[easing]?.(progress)??progress;
  return {time,...Object.fromEntries(Object.keys(identity).map(k=>[k,Math.round((previous[k]+(next[k]-previous[k])*amount)*1000)/1000]))};
 }
 // Reserve a little space beyond the last pose so it can be moved later.
 // The design's duration and full preview range do not change.
 function extent(duration,hasFrames=true){
  if(!duration)return 5;
  return hasFrames?Math.min(60,Math.ceil((duration+Math.max(.25,duration*.15))*4)/4):duration;
 }
 function ticks(duration){
  const step=[.25,.5,1,2,5,10,15,20,30,60].find(x=>duration/x<=5)||60;
  const result=[0];for(let t=step;t<duration;t+=step)result.push(t);
  if(duration-result.at(-1)<step*.7&&result.length>1)result.pop();
  result.push(duration);return result;
 }
 return {sample,extent,ticks};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=StudioTimeline;
