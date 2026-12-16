const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {visual,writeOverlay}=require('../desktop/overlay-export.cjs');
const html=(w)=>'<script type="application/json" id="twitch-overlay-project">'+JSON.stringify({version:1,width:1920,height:1080,layers:[],output:{width:w,height:1080}})+'</script><script>function renderOverlayDocument(){}</script>';
(async()=>{const dir=await fs.mkdtemp(path.join(os.tmpdir(),'suite-export-'));try{
 const f=path.join(dir,'overlay.html');assert(visual(html(1920)));assert(!visual('<!-- twitch-overlay-custom -->'+html(1920)));assert(!visual('const ticket=1;\n'+html(1920)));
 assert(await writeOverlay(f,html(1920),async()=>false));assert.equal(await writeOverlay(f,html(2560),async()=>false),false);assert.equal(await fs.readFile(f,'utf8'),html(1920));
 assert(await writeOverlay(f,html(2560),async()=>true));assert.equal(await fs.readFile(f,'utf8'),html(2560));
 await assert.rejects(writeOverlay(f,'<html>unrelated</html>',async()=>true));assert.equal(await fs.readFile(f,'utf8'),html(2560));
 await fs.writeFile(f,'unrelated');await assert.rejects(writeOverlay(f,html(1920),async()=>true));assert.equal(await fs.readFile(f,'utf8'),'unrelated');
 console.log('Visual export creation, explicit replacement and unrelated-file protection passed.');
 }finally{await fs.rm(dir,{recursive:true,force:true})}})().catch(e=>{console.error(e);process.exitCode=1});

const {assertDesignName}=require('../desktop/overlay-export.cjs');
assert.equal(assertDesignName('Artwork.webp','webp'),'Artwork.webp');assert.equal(assertDesignName('Artwork.png','png'),'Artwork.png');assert.throws(()=>assertDesignName('CON.webp','webp'));assert.throws(()=>assertDesignName('Artwork.html','png'));assert.throws(()=>assertDesignName('../Artwork.png','png'));
