'use strict';
const assert=require('node:assert/strict'),M=require('../js/overlay-model.js'),T=require('../js/editor-timeline.js');
const m=M.normalizeMotion({frames:[{time:0,ease:"ease-out"},{time:2,x:100,y:-50,scale:200,angle:90,opacity:60}]});
const expected=T.sample(m,.5);
assert.deepEqual(expected,{time:.5,x:37.814,y:-18.907,scale:137.814,angle:34.032,opacity:84.874});
assert.deepEqual(T.sample(m,0),m.frames[0]);assert.deepEqual(T.sample(m,2),m.frames[1]);
assert.equal(T.sample(m,7).x,100);
assert.equal(T.sample(M.normalizeMotion({frames:[{time:2,x:100}]}),1).x,50);
const hold=M.normalizeMotion({easing:"steps(1, end)",frames:[{time:0,x:10},{time:1,x:30}]});
assert.equal(T.sample(hold,.999).x,10);assert.equal(T.sample(hold,1).x,30);
assert.equal(T.sample(M.normalizeMotion({frames:[{time:0,x:82}]}),1).x,82);
assert.deepEqual(T.sample(null,1),{time:1,x:0,y:0,scale:100,angle:0,opacity:100});
for(const duration of [.01,.2,2,5,59.99,60]){
 const view=T.extent(duration,true),ticks=T.ticks(view);
 assert(view>=duration&&view<=60);assert.equal(ticks[0],0);assert.equal(ticks.at(-1),view);
 assert(ticks.every((x,i)=>i===0||x>ticks[i-1]));
}
assert.equal(T.extent(5,false),5);assert.equal(T.extent(0),5);
assert(T.extent(2)>2,"Last keyframe needs room to move later");
console.log("Timeline sampling, poses, hold easing, identity, independent view extent and ruler passed.");
