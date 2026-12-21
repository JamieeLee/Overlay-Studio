'use strict';
const assert=require('node:assert/strict'),Tools=require('../js/editor-tools.js'),M=require('../js/overlay-model.js');
const controller=Tools.create(),scope={},style={color:"#ac1234",width:11};
assert(!controller.drawing&&!controller.begin(1,scope,style));
controller.activate("pencil");
for(let i=0;i<3;i++){
 assert(controller.begin(i+1,scope,style));
 assert(!controller.begin(i+2,scope,style),"A second pointer cannot replace a pending stroke");
 controller.point([100,100]);controller.point([150,190]);controller.point([200,100]);
 const layer=controller.finish(scope);
 assert(layer&&layer.name==="Freehand"&&layer.border===11&&layer.stroke===style.color);
 assert(Object.keys(layer.handles).length>=2&&layer.points.length>=3);
 assert(M.normalizeLayer(M.layer("path",layer)).points.length===layer.points.length);
 assert(controller.drawing&&!controller.gesture,"Pointer-up must not change tool mode");
}
controller.begin(9,scope,style);controller.point([20,30]);
const dot=controller.finish(scope);assert(dot.points.length===2);
controller.begin(10,scope,style);controller.point([100,120]);assert(!controller.finish({}),"Stale document gesture committed");
controller.begin(11,scope,style);controller.point([20,20]);controller.cancel();
assert(controller.drawing&&!controller.gesture);
controller.begin(12,scope,style);
for(let i=0;i<10000;i++)controller.point([i%300,Math.floor(i/300)],1,true);
const last=controller.gesture.points.at(-1);assert.deepEqual(last,[99,33]);
assert(controller.gesture.points.length<4095);
assert(controller.finish(scope).points.length<=4096,"Long stroke must fit path schema");
controller.activate("pathTool");controller.begin(null,scope,style);
controller.point([10,10]);controller.point([20,20]);controller.pop();assert(!controller.finish(scope));
controller.begin(null,scope,style);controller.point([10,10]);controller.point([80,20]);
const path=controller.finish(scope);assert.equal(path.name,"Path");assert.deepEqual(path.handles,{});
controller.activate("selectTool");assert(!controller.drawing&&!controller.gesture);
// A 5px allowance on each side remains constant under editor zoom.
for(const zoom of [.0375,.25,.5,1,2,4]){
 const actual=1,hit=Tools.selectionStrokeWidth(actual,zoom);
 assert(Math.abs((hit-actual)*zoom/2-5)<1e-10);
}
assert.equal(Tools.selectionStrokeWidth(0,1),10);
console.log("Persistent tool, independent pointer transaction, curve geometry, dot, cancellation, stale scope, long-stroke and screen-pixel hit tolerance passed.");
