'use strict';
const assert=require('node:assert/strict'),M=require('../js/overlay-model.js'),{inspect,dimensions}=require('../js/media-probe.js');
const png=Buffer.alloc(33);Buffer.from([137,80,78,71,13,10,26,10]).copy(png);png.writeUInt32BE(13,8);png.write('IHDR',12);png.writeUInt32BE(1920,16);png.writeUInt32BE(1080,20);
assert.deepEqual(inspect(png,'image/png'),{width:1920,height:1080});
assert.throws(()=>inspect(png,'image/gif'),/signature/);
const huge=Buffer.from(png);huge.writeUInt32BE(65536,16);assert.throws(()=>inspect(huge,'image/png'),/budget/);
const gif=Buffer.alloc(13);gif.write('GIF89a');gif.writeUInt16LE(8,6);gif.writeUInt16LE(16,8);assert.deepEqual(inspect(gif,'image/gif'),{width:8,height:16});
const jpeg=Buffer.from([255,216,255,192,0,8,8,0,32,0,16,3,255,217]);assert.deepEqual(inspect(jpeg,'image/jpeg'),{width:16,height:32});assert.throws(()=>inspect(jpeg.subarray(0,7),'image/jpeg'),/signature/);
const webp=Buffer.alloc(30);webp.write('RIFF');webp.writeUInt32LE(22,4);webp.write('WEBPVP8X',8);webp.writeUInt32LE(10,16);webp[24]=31;webp[27]=63;
assert.deepEqual(inspect(webp,'image/webp'),{width:32,height:64});
const bmp=Buffer.alloc(54);bmp.write('BM');bmp.writeUInt32LE(40,14);bmp.writeInt32LE(32,18);bmp.writeInt32LE(-16,22);assert.deepEqual(inspect(bmp,'image/bmp'),{width:32,height:16});
assert.throws(()=>dimensions(8192,16384),/budget/);
// A recognized but damaged visual source is not arbitrary Custom HTML.
const html=d=>'<script type="application/json" id="twitch-overlay-project">'+JSON.stringify(d)+'</script>';
const scene=M.create('blank');scene.layers.push(M.layer('image',{source:'data:image/png;base64,AAAA'}));
assert.deepEqual(M.readVisual(html(scene)),scene);
assert.equal(M.readVisual('<html>Custom HTML</html>'),null);
assert.throws(()=>M.readVisual(html({...scene,version:9})),/Unsupported/);
assert.throws(()=>M.readVisual('<script type="application/json" id="twitch-overlay-project">{"version":1'),/Incomplete/);
const corrupt=structuredClone(scene);corrupt.layers[0].source='data:image/png;base64,A';
assert.throws(()=>M.readVisual(html(corrupt)),/embedded media/);
const duplicate=structuredClone(scene);duplicate.layers.push(duplicate.layers[0]);assert.throws(()=>M.readVisual(html(duplicate)),/Duplicate/);

// Never silently change a supplied saved identity; scene links and OBS targets
// depend on these IDs remaining exact when a generated design is reopened.
const colliding=structuredClone(scene);
const prefix='x'.repeat(100);
colliding.layers[0].id=prefix+'A';
colliding.layers.push({...colliding.layers[0],id:prefix+'B'});
assert.throws(()=>M.readVisual(html(colliding)),/layer identity/i);
const badSource=structuredClone(scene);badSource.sourceId='invalid target?';
assert.throws(()=>M.readVisual(html(badSource)),/source identity/i);
const legacy=structuredClone(scene);delete legacy.sourceId;delete legacy.layers[0].id;
const upgraded=M.readVisual(html(legacy));assert(upgraded.sourceId&&upgraded.layers[0].id,'Legacy projects without identity must still reopen');
const typed=structuredClone(scene);typed.layers[0].fill=['#abcdef'];
assert.equal(typeof M.readVisual(html(typed)).layers[0].fill,'string','Normalized color is always a string');
console.log('Raster header/type/size validation and corrupt editable HTML refusal passed.');
