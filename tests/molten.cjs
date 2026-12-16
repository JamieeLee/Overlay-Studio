'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..');
function element(){return {style:{setProperty(k,v){this[k]=v}},dataset:{},children:[],replaceChildren(...nodes){this.children=nodes;this.firstChild=nodes[0]},append(n){this.children.push(n)},setAttribute(){}}}
const ctx=vm.createContext({document:{createTextNode:nodeValue=>({nodeValue}),createElement:element},line:element()});
vm.runInContext(fs.readFileSync(path.join(root,'js/effects.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'js/presets.js'),'utf8'),ctx);
const run=s=>vm.runInContext(s,ctx);
assert.equal(run('effects({fill:"molten"}).fill'),'molten');
assert.equal(run('looks.molten[2].fill'),'molten');
assert.equal(run('effects({fill:"fire"}).fill'),'fire');
const paint=run('moltenPaint("#ffe581","#ff6819","#a91e08")');
assert.match(paint,/^url\("data:image\/svg\+xml,/);
const svg=decodeURIComponent(paint.slice('url("data:image/svg+xml,'.length,-2));
assert.match(svg,/<svg/);assert.match(svg,/feTurbulence/);assert((svg.match(/<path /g)||[]).length>=40);
assert.equal(paint,run('moltenPaint("#ffe581","#ff6819","#a91e08")'));
assert.notEqual(paint,run('moltenPaint("#ffffff","#aaaaaa","#333333")'));
run('setType(line,{fx:looks.molten[2],textColor:looks.molten[1],textSize:"110px",textWeight:"700",message:"ADS {remaining}"},90,"test")');
assert.match(ctx.line.className,/\bmolten\b/);assert.equal(ctx.line.style["--paint"],paint);assert.equal(ctx.line.dataset.ink,"ADS 01:30");
run('ink(line,{message:"ADS {remaining}"},90,12,"test")');assert.equal(ctx.line.dataset.ink,"ADS 00:12");
run('setType(line,{fx:{fill:"fire"},textColor:"#ffffff",message:"OLD FLAME"})');assert(!ctx.line.className.includes("molten"));assert.equal(ctx.line.dataset.moltenDrips,"no");
assert.match(fs.readFileSync(path.join(root,'Setup.html'),'utf8'),/value="molten"/);
const bundle=fs.readFileSync(path.join(root,'js/source-bundle.js'),'utf8');
assert(bundle.includes("function moltenPaint")&&bundle.includes("@keyframes lavaDrip"));
console.log('Molten material, palette caching, dynamic text, legacy flame and exported runtime passed.');

for(const [preset,fill] of [['toxic','sludge'],['chrome','chrome'],['carbon','carbon'],['vapor','candy'],['comic','block']]){
 assert.equal(run('looks.'+preset+'[2].fill'),fill);
 assert.equal(run('effects({fill:'+JSON.stringify(fill)+'}).fill'),fill);
 run('setType(line,{fx:looks.'+preset+'[2],textColor:looks.'+preset+'[1],message:"ADS {remaining}",textSize:"110px",textWeight:"700"},90)');
 assert(ctx.line.className.split(' ').includes(fill));
 assert(ctx.line.style['--paint']);
 assert.equal(ctx.line.dataset.ink,'ADS 01:30');
 assert.equal(ctx.line.dataset.sludgeDrips,fill==='sludge'?'yes':'no');
 assert(bundle.includes(fill));
}
const sludge=run('sludgePaint("#e7ff70","#72ce0c","#174b16")');
assert.equal(sludge,run('sludgePaint("#e7ff70","#72ce0c","#174b16")'));
assert.match(decodeURIComponent(sludge),/<circle/);
assert.match(decodeURIComponent(run('carbonPaint("#777d85","#343940","#0d1014")')),/stroke-width=".65"/);
assert.match(decodeURIComponent(run('chromePaint("#eaf6ff","#8193a5","#182634")')),/C39 7/);
console.log('Five distinct materials, validated fill selection, dynamic text and exported runtime passed.');

for(const [preset,fill] of [['ice','frost'],['ocean','ocean']]){
 assert.equal(run('looks.'+preset+'[2].fill'),fill);
 assert.equal(run('effects({fill:'+JSON.stringify(fill)+'}).fill'),fill);
 run('setType(line,{fx:looks.'+preset+'[2],textColor:looks.'+preset+'[1],message:"ADS {remaining}",textSize:"110px",textWeight:"700"},90)');
 assert(ctx.line.className.split(' ').includes(fill));
 assert(ctx.line.style['--paint']);
 assert.equal(ctx.line.dataset.ink,'ADS 01:30');
 assert(bundle.includes(fill));
}
assert.equal(run('looks.ice[2].particles'),'snow');
assert.equal(run('gumCycleSeconds(()=>0)'),18);
assert.equal(run('gumCycleSeconds(()=>1)'),48);
assert.equal(run('gumCycleSeconds(()=>.5)'),33);
assert.equal(run('gumLetterIndex(["A","O","o"],()=>0)'),1);
assert.equal(run('gumLetterIndex(["A","O","o"],()=>0,1)'),2);
assert.equal(run('gumLetterIndex(["A","D","S"],()=>.5)'),-1);
assert.notEqual(run('gumPose(0).tilt'),run('gumPose(1).tilt'));
assert.notEqual(run('gumPose(0).lift'),run('gumPose(1).lift'));
assert.equal(run('looks.vapor[2].font'),'Coiny');
assert.equal(run('effects({font:"My Installed Font"}).font'),'My Installed Font');
assert.equal(run('effects({font:""}).font'),'Arial');
assert.match(bundle,/data:font\/ttf;base64,/);
assert(bundle.includes('@keyframes gumPop')&&bundle.includes('@keyframes gumBob'));
assert(!bundle.includes('className=\\"gum-bubble\\"'));
assert.match(decodeURIComponent(run('frostPaint("#ffffff","#95ebff","#1d80fa")')),/feTurbulence/);
assert.match(decodeURIComponent(run('oceanCaustics()')),/stroke-linecap="round"/);
run('setType(line,{fx:looks.vapor[2],textColor:looks.vapor[1],message:"PROGRESS",textSize:"110px",textWeight:"700"})');
assert.equal(ctx.line.dataset.gumBubble,'yes');
run('setType(line,{fx:{fill:"solid"},textColor:"#ffffff",message:"PROGRESS"})');
assert.equal(ctx.line.dataset.gumBubble,'no');
// Exercise the real glyph builder as well as the headless fallback.
function gumNode(){
 return {style:{setProperty(k,v){this[k]=v}},dataset:{},children:[],textContent:'',isConnected:true,
  get firstChild(){return this.children[0]},get lastElementChild(){return this.children.at(-1)},
  append(n){n.parent=this;this.children.push(n)},
  replaceChildren(...nodes){this.children=[];for(const n of nodes)this.append(n)},
  querySelector(sel){return this.children.find(n=>n.className===sel.slice(1))||null},
  addEventListener(name,fn){this[name]=fn},setAttribute(){},
  remove(){if(this.parent)this.parent.children.splice(this.parent.children.indexOf(this),1)}
 };
}
ctx.document.createElement=gumNode;ctx.gumLine=gumNode();
run('setType(gumLine,{fx:looks.vapor[2],textColor:looks.vapor[1],message:"PROGRESS {remaining}",textSize:"110px",textWeight:"400"},90)');
const gum=ctx.gumLine.querySelector('.gum-letters');
assert.equal(ctx.gumLine.firstChild.nodeValue,'');
assert.equal(gum.children.map(n=>n.firstChild.textContent).join(''),'PROGRESS 01:30');
assert.equal(gum.popIndex,2);
const popping=gum.children[2].firstChild,animation=popping.style.animation;
assert.match(animation,/^gumPop 2\.4s ease-in-out \d+(?:\.\d+)?s 1 both$/);
run('ink(gumLine,{message:"PROGRESS {remaining}"},90,12,"test")');
assert.equal(gum.children[2].firstChild,popping);
assert.equal(popping.style.animation,animation);
assert.equal(gum.children.map(n=>n.firstChild.textContent).join(''),'PROGRESS 00:12');
run('ink(gumLine,{message:"ADS"},90,12,"test")');
assert.equal(gum.popIndex,-1);
assert.equal(gum.children.length,3);
assert.equal(popping.style.animation,'');
console.log('Ocean, frost and Bubblegum glyph geometry, random pop selection and countdown continuity passed.');

assert.equal(run('looks.vhs[2].fill'),'sign');
assert.equal(run('looks.vhs[2].font'),'Segoe Script');
assert.equal(run('looks.neon[2].fill'),'tube');
assert.equal(run('looks.neon[3]'),'400');
assert.equal(run('neonOutageSeconds(()=>0)'),18);
assert.equal(run('neonOutageSeconds(()=>.5)'),30);
assert.equal(run('neonLetterIndex([" ","A","B"],()=>0)'),1);
assert.equal(run('neonLetterIndex([" ","A","B"],()=>0,1)'),2);
assert.equal(run('neonLetterIndex([" "," "],()=>0)'),-1);
run('setType(line,{fx:looks.neon[2],textColor:looks.neon[1],message:"NEON",textSize:"110px",textWeight:"400"})');
assert.equal(ctx.line.dataset.neonLetters,'yes');
run('setType(line,{fx:looks.vhs[2],textColor:looks.vhs[1],message:"After Hours",textSize:"110px",textWeight:"400"})');
assert.equal(ctx.line.dataset.neonLetters,'no');
assert.match(ctx.line.style.fontFamily,/Segoe Script.*cursive/);
assert(bundle.includes('@keyframes neonShort')&&bundle.includes('@keyframes tubeBreath'));
console.log('Neon sign and outline tubing, pulse, bounded single-letter outages and script fallback passed.');
