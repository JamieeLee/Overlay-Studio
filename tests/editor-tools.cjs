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

// One drawable owns many paths; test reframe under a rotated/nonuniform
// affine transform without moving any of its existing paint.
{
 let drawing=M.layer("drawing",{id:"ink",w:8,h:8});
 for(let i=0;i<20;i++){
  const g={tool:"pencil",points:i===7?[[120,240]]:[[100+i*8,200],[220,300-i*3],[120+i*9,450]],width:i%2?8:15,color:i%2?"#ff0000":"#00ff00"};
  const stroke={...Tools.geometry(g),id:"stroke-"+i,dash:i%2?"dashed":"solid"};
  drawing=M.normalizeLayer(Tools.refitDrawing(drawing,[...drawing.strokes,stroke]));
 }
 assert.equal(drawing.strokes.length,20);assert.equal(drawing.strokes[7].points.length,2);
 assert.equal(drawing.strokes[0].border,15);assert.equal(drawing.strokes[1].dash,"dashed");
 const old={...drawing,x:390,y:100,w:drawing.w*1.5,h:drawing.h*.65,rotation:37};
 const point=[old.strokes[0].x,old.strokes[0].y],world=Tools.inkPoint(old,point);
 const inverse=Tools.inkPoint(old,world,true);assert(inverse.every((v,i)=>Math.abs(v-point[i])<1e-9));
 const before=JSON.stringify(old.strokes[0]);
 const newStroke={...Tools.geometry({tool:"pencil",points:[[600,700],[650,760]],width:10,color:"#ffffff"}),id:"extra"};
 const after=M.normalizeLayer(Tools.refitDrawing(old,[...old.strokes,newStroke]));
 assert.equal(JSON.stringify(after.strokes[0]),before);
 assert(Tools.inkPoint(after,point).every((v,i)=>Math.abs(v-world[i])<1e-8),"Adding ink shifted prior rotated/resized marks");
 const shrunk=M.normalizeLayer(Tools.refitDrawing(after,after.strokes.slice(0,-1)));
 assert(Tools.inkPoint(shrunk,point).every((v,i)=>Math.abs(v-world[i])<1e-8),"Erasing stroke shifted prior marks");
 // Floating inverse coordinates must never produce an endpoint infinitesimally
 // beyond the strict [0,10000] schema. This exact case previously refused ink.
 for(let i=0;i<120;i++){
  const points=[[600.123+i/13,400.456],[660.789,415.123+i/17],[680.234,500.987+i/19]];
  const s={...Tools.geometry({tool:"pencil",points,width:5,color:"#ff0000"}),id:"fractional"};
  const next=M.normalizeLayer(Tools.refitDrawing(old,[...old.strokes,s]));
  assert(Tools.inkPoint(next,point).every((v,j)=>Math.abs(v-world[j])<1e-8));
 }
 // Erase down to a tiny dot after resizing a drawable to its allowed minimum.
 // Reframing can produce 7.999999999999999 due to IEEE rounding; never refuse
 // a valid deletion or shift the surviving dot.
 const wide={...Tools.geometry({tool:"pencil",points:[[100,100],[500,500]],width:5,color:"#ff0000"}),id:"wide"};
 const tiny={...Tools.geometry({tool:"pencil",points:[[300,300]],width:5,color:"#ff0000"}),id:"tiny"};
 const two=M.normalizeLayer(Tools.refitDrawing(M.layer("drawing"),[wide,tiny]));
 for(let i=0;i<70;i++){
  const small={...two,x:100,y:110,w:8+(i%3)*.1,h:8+(i%7)*.1,rotation:i};
  const pos=[tiny.x,tiny.y],before=Tools.inkPoint(small,pos);
  const after=M.normalizeLayer(Tools.refitDrawing(small,[tiny]));
  assert(after.w>=8&&after.h>=8&&after.strokes.length===1);
  assert(Tools.inkPoint(after,pos).every((v,j)=>Math.abs(v-before[j])<1e-8));
 }
 const oldFrame=Tools.strokeFrame(old,old.strokes[0]);assert.equal(oldFrame.rotation,37);
 const doc=M.create("blank");doc.layers=[after,M.layer("path",{name:"Legacy Freehand",points:[[0,0],[10000,10000]]})];
 const reopened=M.normalize(JSON.parse(M.encode(doc)));assert.deepEqual(reopened,doc);
 assert.equal(reopened.layers[1].type,"path","Legacy individual paths must stay editable");
 assert.throws(()=>M.normalizeLayer({...after,strokes:[after.strokes[0],after.strokes[0]]}),/identity/);
 assert.throws(()=>M.normalizeLayer({...after,strokes:[{...after.strokes[0],points:[[0,0]]}]}),/stroke/);
 assert.throws(()=>M.normalizeLayer({...after,inkBox:{x:0,y:0,w:0,h:8}}),/frame/);
 assert.throws(()=>M.normalizeLayer({...after,inkBox:undefined}),/frame/);
 assert.throws(()=>M.normalizeLayer({...after,strokes:[{...after.strokes[0],handles:{999:[0,0,0,0]}}]}),/controls/);
 assert.throws(()=>M.normalizeLayer({...after,strokes:Array.from({length:M.strokeLimit+1},(_,i)=>({...after.strokes[0],id:"large"+i}))}),/limit/);
 const scene=require("../js/scene-project.js")(M),receiver=scene.duplicate(doc,true),third=scene.duplicate(receiver,true);
 receiver.layers[0].x=55;third.layers[0].x=66;
 const all=[doc,receiver,third];
 scene.resolve(receiver,all);scene.resolve(third,all);
 doc.layers[0].strokes[0].stroke="#112233";
 scene.resolve(third,all);
 assert.equal(third.layers[0].strokes[0].stroke,"#112233");assert.equal(third.layers[0].x,66);
 scene.resolve(receiver,all);receiver.layers[0].strokes[0].border=22;scene.resolve(receiver,all);
 assert(!receiver.layers[0].inherit.keys.includes("drawing"),"Local stroke edit should release only the drawing content family");
 doc.layers[0].strokes[0].stroke="#998877";scene.resolve(third,all);
 assert.equal(third.layers[0].strokes[0].border,22);assert.equal(third.layers[0].strokes[0].stroke,"#112233");
 const restored=scene.projectRead(scene.projectPack(all,null));
 assert.deepEqual(restored.scenes[2].layers[0].strokes,third.layers[0].strokes);
 assert.equal(restored.scenes[2].layers[0].x,66);
 console.log("Real multi-stroke drawing layer, stable affine refit, schema refusal, legacy paths, independent linked overrides and backup passed.");
}

// Linked drawing growth must not turn a valid destination into an oversized
// project that cannot subsequently be saved. Retain baked strokes until room
// is available, just as for a missing source.
{
 const project=require("../js/scene-project.js")(M);
 const stroke=(id,n)=>({id,x:0,y:0,w:64,h:64,border:1,stroke:"#ff0000",points:Array.from({length:n},(_,i)=>[i%10000,i%10000])});
 const make=(id,n)=>M.layer("drawing",{id,inkBox:{x:0,y:0,w:64,h:64},strokes:Array.from({length:n},(_,i)=>stroke(id+"-"+i,4000))});
 const source=M.create("blank"),dest=M.create("blank");source.layers=[make("source-ink",1)];
 dest.layers=[make("local-one",24),make("local-two",24),make("linked-ink",1)];
 dest.layers[2].inherit={scene:source.sourceId,layer:source.layers[0].id,keys:["drawing"]};
 const docs=[source,dest];project.resolve(dest,docs);
 source.layers[0]=make("source-ink",24);
 const previous=JSON.stringify(dest.layers[2].strokes);
 assert.deepEqual(project.resolve(dest,docs),[dest.layers[2].name]);
 assert.equal(JSON.stringify(dest.layers[2].strokes),previous,"Oversized linked growth must preserve saved appearance");
 assert.deepEqual(project.brokenLinks(project.index(docs),dest),[dest.layers[2]]);
 assert.doesNotThrow(()=>M.normalize(dest));
 assert(!project.canFitDrawing(dest,dest.layers[2],source.layers[0]));
 // Archive synchronization uses the same boundary; no invalid linked model
 // reaches Restore. Exercise this with bounded numeric fixture data.
 const restore=project.projectRead(project.projectPack(docs,null));
 assert.equal(restore.scenes[1].layers[2].strokes.length,1);
 assert(restore.report.unresolved.includes(dest.layers[2].name));
 dest.layers.splice(0,1);project.resolve(dest,docs);assert.equal(dest.layers[1].strokes.length,24);
 assert.deepEqual(project.brokenLinks(project.index(docs),dest),[]);
 const collection=M.create("blank");collection.alert={type:"follow",seconds:5,client:""};collection.layers=[make("active",24)];collection.variants=[{alert:{type:"raid",seconds:5,client:""},layers:[make("inactive",24)]}];
 assert.equal(M.drawingPointsIn(collection),192000);
 assert(!project.canFitDrawing(collection,null,source.layers[0]),"Inactive event strokes count toward the same limit");
 console.log("Linked drawing point budget and retry passed.");
}
