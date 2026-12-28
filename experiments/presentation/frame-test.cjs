'use strict';
const assert=require('node:assert/strict');
const {inflateSync,crc32}=require('node:zlib');
const {validate,paintBitmap,calibrate,pixel,straightRGBA,LatestFrame,packet}=require('./frame.cjs');
const colors=[[255,0,0,255],[0,0,255,255],[128,64,32,128],[0,0,0,0]];
const probes=colors.map((rgba,x)=>[x,0,rgba]);
for(const format of ['bgra-premultiplied','rgba-premultiplied','bgra-straight','rgba-straight']){
 const raw=Buffer.from(colors.flatMap(([r,g,b,a])=>{
  if(!a)return [99,88,77,0]; // transparent native RGB never leaks
  if(format.endsWith('premultiplied'))[r,g,b]=[r,g,b].map(c=>Math.round(c*a/255));
  return format.startsWith('bgra')?[b,g,r,a]:[r,g,b,a];
 }));
 const frame={width:4,height:1,raw};
 assert.equal(calibrate(frame,probes),format);
 assert.deepEqual(pixel(frame,2,0,format),colors[2]);
 assert.deepEqual(straightRGBA(frame,format),Buffer.from(colors.flat()));
 const encoded=packet(7,frame,format);
 assert.equal(encoded.wire.toString('ascii',0,4),'OSP1');
 assert.deepEqual([4,8,12,16,20].map(off=>encoded.wire.readUInt32BE(off)),[4,1,7,encoded.wire.length-24,crc32(encoded.rgba)]);
 assert.deepEqual(inflateSync(encoded.wire.subarray(24)),Buffer.from(colors.flat()));
 assert.throws(()=>packet(0,frame,format),/sequence/);
 assert.throws(()=>calibrate(frame,[[0,0,colors[0]]]),/uniquely/);
}
const a={width:1,height:1,raw:Buffer.alloc(4)},b={...a,raw:Buffer.from([1,2,3,4])};
const emptyPaint={getSize:()=>({width:0,height:0}),isEmpty:()=>true,toBitmap:()=>{throw Error('must not convert empty paint')}};
assert.equal(paintBitmap(emptyPaint,1920,1080),null);
assert.throws(()=>paintBitmap({...emptyPaint,isEmpty:()=>false},1920,1080),/Unexpected paint size/);
assert.throws(()=>paintBitmap({...emptyPaint,getSize:()=>({width:1024,height:720})},1920,1080),/Unexpected paint size/);
assert.deepEqual(paintBitmap({getSize:()=>({width:1,height:1}),isEmpty:()=>false,toBitmap:()=>a.raw},1,1),a);
assert.throws(()=>paintBitmap({getSize:()=>({width:1,height:1}),isEmpty:()=>false,toBitmap:()=>Buffer.alloc(0)},1,1),/Invalid full paint bitmap/);
assert.throws(()=>validate({...a,width:3841}),/Invalid/);
assert.throws(()=>validate({...a,raw:Buffer.alloc(3)}),/Invalid/);
assert.throws(()=>pixel(a,-1,0,'bgra-straight'),/outside/);
const slot=new LatestFrame();
assert.equal(slot.take(),null);
slot.offer(a);slot.offer(b);
assert.equal(slot.take(),b);assert.equal(slot.dropped,1);assert.equal(slot.received,2);
assert.equal(slot.take(),null);
for(let i=0;i<10000;i++)slot.offer(i===9999?a:b);
assert.equal(slot.take(),a);assert.equal(slot.dropped,10000);assert.equal(slot.received,10002);
slot.offer(b);slot.close();assert.equal(slot.take(),null);assert.equal(slot.offer(a),false);
console.log('Paint boundary: explicit native layout/straight alpha, exact OSP1 CRC, size refusal and latest-only frame ownership passed.');
if(process.argv[2]==='--receiver'){
 const {createServer}=require('node:net'),{spawn}=require('node:child_process'),{once}=require('node:events');
 async function nativeWire(){
  const server=createServer();
  let child,peer,alarm;
  try{
   server.listen(0,'127.0.0.1');await once(server,'listening');
   const connection=once(server,'connection');
   child=spawn(process.argv[3],[String(server.address().port)],{stdio:['ignore','pipe','pipe']});
   let stdout='',stderr='';
   child.stdout.setEncoding('utf8').on('data',s=>stdout+=s);
   child.stderr.setEncoding('utf8').on('data',s=>stderr+=s);
   const exit=once(child,'close');
   // Attach a rejection handler immediately in case launch fails before connect.
   exit.catch(()=>{});
   alarm=setTimeout(()=>{server.close();child.kill();console.error('Native OSP1 exchange timed out');process.exit(1)},5000);
   [peer]=await connection;
   const frames=[a,{width:4,height:1,raw:Buffer.from(colors.flat())}];
   const packets=frames.map((f,i)=>packet(i+1,f,'rgba-straight'));
   peer.end(Buffer.concat(packets.map(p=>p.wire)));
   const [code]=await exit;
   assert.equal(code,0,stderr);
   assert.equal(stdout.trim().replace(/\r/g,''),packets.map((p,i)=>`${i+1} ${frames[i].width} ${frames[i].height} ${p.checksum}`).join('\n'));
   console.log('Node native bitmap packet → existing C++ loopback receiver: exact straight RGBA CRC and resolution change passed.');
  }finally{clearTimeout(alarm);peer?.destroy();child?.kill();server.close()}
 }
 nativeWire().catch(error=>{console.error(error);process.exitCode=1});
}
