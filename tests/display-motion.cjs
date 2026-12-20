'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),ctx=vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(root,'js/effects.js'),'utf8'),ctx);
const run=s=>vm.runInContext(s,ctx);
assert.equal(run('placement({}).motion'),'scroll');
assert.equal(run('placement({position:"left"}).direction'),'up');
assert.equal(run('placement({position:"left",direction:"up"}).enterEffect'),'none');
assert.equal(run('placement({motion:"static",position:"top-right"}).position'),'top-right');
assert.equal(run('placement({enterEffect:"fade",enterSeconds:3,exitEffect:"zoom",exitSeconds:7}).exitEffect'),'fade');
assert.equal(run('placement({syncTransitions:false,enterEffect:"fade",exitEffect:"zoom"}).exitEffect'),'zoom');
assert.equal(run('placement({enterSeconds:999}).enterSeconds'),10);
assert.equal(run('scrollGeometry(placement({position:"left",direction:"up"})).angle'),-90);
assert.equal(run('scrollGeometry(placement({position:"top-right",direction:"down"})).angle'),0);
assert.equal(run('anchorLayout(placement({motion:"static",position:"top-right",padding:24}),1920,1080,400,100).x'),1692);
assert.equal(run('anchorLayout(placement({motion:"static",position:"top-right",padding:24}),1920,1080,400,100).y'),78);
assert(run('anchorLayout(placement({motion:"static"}),100,100,1000,100).scale')<1);
assert.equal(run('transitionTiming(placement({enterEffect:"fade",enterSeconds:4}),2).enter'),1);
assert.equal(run('transitionTiming(placement({enterEffect:"fade",enterSeconds:4}),2).exit'),1);
assert.equal(run('transitionTiming(placement({enterEffect:"fade"}),90,true).exit'),0);
assert.equal(run('transitionAnimations(placement({enterEffect:"fade"}),90,0).length'),2);
assert.match(run('transitionAnimations(placement({enterEffect:"fade"}),90,89)[0]'),/studioFade 2s ease-in-out -1s 1 reverse forwards/);
assert.equal(run('transitionAnimations(placement({enterEffect:"fade"}),90,10,true).length'),0);
const css=fs.readFileSync(path.join(root,'css/effects.css'),'utf8'),html=fs.readFileSync(path.join(root,'Setup.html'),'utf8');
for(const name of ['Fade','Slide','Zoom','Reveal','Dissolve'])assert(css.includes('@keyframes studio'+name));
assert.equal((html.match(/id="anchor-/g)||[]).length,9);
console.log('Nine anchors, legacy scrolling, static fitting, synchronized transitions and deadline recovery passed.');

assert.equal(run('mirroredPlacements({motion:"static",position:"top-left",mirrorHorizontal:true,mirrorVertical:true}).length'),4);
assert.equal(run('mirroredPlacements({motion:"static",position:"center",mirrorHorizontal:true,mirrorVertical:true}).length'),1);
assert.equal(run('mirroredPlacements({position:"left",direction:"down",mirrorHorizontal:true})[1].direction'),'up');
assert.equal(run('mirroredPlacements({position:"left",direction:"down",mirrorHorizontal:true})[1].position'),'right');
assert.equal(run('mirroredPlacements({position:"top",direction:"rtl",mirrorVertical:true})[1].direction'),'ltr');
assert.match(run('tickerAnimations(placement({direction:"down"}),50,90,7)'),/crossVerticalReverse 50s linear -7s/);
assert.equal(run('tickerAnimations(placement({motion:"static"}),50,90,7)'),'none');
assert(html.includes('id="mirrorHorizontal"')&&html.includes('id="mirrorVertical"')&&html.includes('id="previewCanvas"'));
console.log('Mirrored anchors, opposing travel and shared ticker animation passed.');

const designer=fs.readFileSync(path.join(root,'js/designer.js'),'utf8');
const viewportCode=designer.slice(designer.indexOf('function previewViewport('),designer.indexOf('function fitInlineCanvas('));
vm.runInContext(viewportCode,ctx);
for(const [w,h] of [[900,240],[400,240],[1200,300],[320,480]]){
 const v=run('previewViewport('+w+','+h+')');
 assert(Math.abs(v.width*v.scale-w)<.000001);
 assert(Math.abs(v.height*v.scale-h)<.000001);
 assert.equal(v.width,1920);
 assert.equal(v.scale,w/1920);
}
assert.equal(run('previewViewport(0,100)'),null);
console.log('Responsive preview fills arbitrary box dimensions without nonuniform scaling.');

for(const [direction,angle] of [['down',90],['up',-90],['rtl',0],['ltr',0]]){
 const p='placement({motion:"static",position:"left",direction:'+JSON.stringify(direction)+'})';
 assert.equal(run('anchorLayout('+p+',1920,1080,400,100).angle'),angle);
 assert.equal(run('tickerAnimations('+p+',50,90,0)'),'none');
}
assert.equal(run('anchorLayout(placement({motion:"static",position:"left",direction:"down",padding:24}),1920,1080,400,100).x'),78);
assert.equal(run('mirroredPlacements({motion:"static",position:"left",direction:"down",mirrorHorizontal:true})[1].direction'),'up');
console.log('Stationary orientation, vertical fitting and mirrored orientation passed.');
for(const [time,single,loop] of [[0,90,50],[.5,90,50],[49.9,41,1],[50,40,50],[90,0,10],[101,0,49]]){
 assert.equal(ctx.tickerRemaining(90,time,50,false),single);
 assert.equal(ctx.tickerRemaining(90,time,50,true),loop);
}
