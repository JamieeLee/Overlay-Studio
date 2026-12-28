'use strict';
// Verify bytes actually emitted by the packaged Electron, not a mock sender.
const assert=require('node:assert/strict'),net=require('node:net'),path=require('node:path'),{spawn}=require('node:child_process'),{inflateSync,crc32}=require('node:zlib');
const kit=path.resolve(process.argv[2]);
const W=1920,H=1080;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function run(x,port){
 const child=spawn(path.join(kit,'sender','electron.exe'),[path.join(kit,'app','experiments','presentation','mirror-demo.cjs'),String(port),String(x)],{windowsHide:true,stdio:['ignore','pipe','pipe']});
 child.stdout.on('data',b=>process.stdout.write(b));child.stderr.on('data',b=>process.stderr.write(b));
 let sock;
 try {
  const deadline=Date.now()+25000;
  while(Date.now()<deadline){
   if(child.exitCode!==null)throw Error('Electron exited before sender connection: '+child.exitCode);
   try{sock=await new Promise((resolve,reject)=>{const s=net.connect(port,'127.0.0.1');s.once('error',reject);s.once('connect',()=>resolve(s))});break}catch{await delay(150)}
  }
  assert(sock,'Packaged sender did not listen');
  const rgba=await new Promise((resolve,reject)=>{
   let buf=Buffer.alloc(0);
   const timer=setTimeout(()=>reject(Error('Frame timeout')),15000);
   const finish=(err,data)=>{clearTimeout(timer);err?reject(err):resolve(data)};
   sock.once('error',e=>finish(e));sock.once('close',()=>finish(Error('Sender disconnected')));
   sock.on('data',chunk=>{try{
    buf=Buffer.concat([buf,chunk]);if(buf.length<24)return;
    assert.equal(buf.toString('ascii',0,4),'OSP1');assert.equal(buf.readUInt32BE(4),W);assert.equal(buf.readUInt32BE(8),H);
    assert.equal(buf.readUInt32BE(12),1);const n=buf.readUInt32BE(16);assert(n>0&&n<=W*H*4+65536);
    if(buf.length<24+n)return;
    const pixels=inflateSync(buf.subarray(24,24+n),{maxOutputLength:W*H*4});assert.equal(pixels.length,W*H*4);assert.equal(crc32(pixels),buf.readUInt32BE(20));
    finish(null,pixels);
   }catch(e){finish(e)}});
  });
  const triangle=[180,180,255,255],clear=[0,0,0,0],orange=[255,136,0,255];
  function pixel(px,py,expected){const actual=[...rgba.subarray((py*W+px)*4,(py*W+px)*4+4)];assert(actual.every((v,i)=>Math.abs(v-expected[i])<=3),`X=${x}, pixel ${px},${py}: ${actual}, expected ${expected}`)}
  for(const [px,py] of [[8,8],[1911,8],[8,1071],[1911,1071]])pixel(px,py,orange);
  pixel(35,145,triangle);pixel(5,145,x===0?clear:triangle);pixel(315,145,x===0?triangle:clear);
  pixel(450,100,[255,0,0,255]);pixel(670,100,[0,0,255,255]);pixel(880,100,[128,64,32,128]);pixel(1880,1040,clear);
  console.log('PASS: real packaged sender, four fixed corners, triangle X='+x+', alpha, checksum and exact dimensions');
 }finally{sock?.destroy();child.kill();await delay(250)}
}
(async()=>{await run(0,19987);await run(-80,19988)})().catch(e=>{console.error(e);process.exitCode=1});
