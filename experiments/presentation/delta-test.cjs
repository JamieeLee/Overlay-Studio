'use strict';
// Deterministic codec tests plus an actual mutually authenticated TLS loopback
// stream. Test certificates are ephemeral fixtures, never committed or trusted
// by the production app. No actual LAN address binds here.
const assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const {randomBytes}=require('node:crypto');
const {deflateSync}=require('node:zlib');
const {encode,decode,MAX_WIRE,HEADER}=require('./delta.cjs');
const tls=require('node:tls'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const make=(sequence,width=1920,height=1080,raw=Buffer.alloc(width*height*4))=>({sequence,width,height,raw});
function draw(ref,sequence,x){
 const frame=make(sequence,ref.width,ref.height,Buffer.from(ref.raw));
 for(let y=23;y<103;y++)for(let j=x;j<x+192;j++){
  const i=(y*frame.width+j)*4; frame.raw[i]=150;frame.raw[i+1]=60;frame.raw[i+2]=220;frame.raw[i+3]=128;
 }
 return frame;
}
function pure(){
 const blank=make(1),a=draw(blank,2,50),b=draw(blank,3,240),c=draw(blank,4,500);
 const key=encode(blank),one=decode(key.wire);
 assert.deepEqual(one,blank);
 // Dropped producer callbacks a/b are not references. c must reconstruct from
 // acknowledged blank even though only c is delivered.
 const p=encode(c,one);assert.equal(p.base,1);assert.deepEqual(decode(p.wire,one),c);
 assert.throws(()=>decode(p.wire),/reference/);
 assert.throws(()=>decode(p.wire,b),/reference/);
 assert.throws(()=>decode(p.wire,c),/Stale/);
 const corrupt=Buffer.from(p.wire);corrupt.writeUInt32BE(0,28);assert.throws(()=>decode(corrupt,one),/checksum/);
 assert.throws(()=>decode(p.wire.subarray(0,-1),one),/sizes/);
 const trailing=Buffer.concat([p.wire,Buffer.from([0])]);trailing.writeUInt32BE(trailing.length-HEADER,20);
 assert.throws(()=>decode(trailing,one),/compressed/);
 const badSize=Buffer.from(p.wire);badSize.writeUInt32BE(0xffffffff,24);assert.throws(()=>decode(badSize,one),/sizes/);
 const unchanged=make(5,c.width,c.height,c.raw),same=encode(unchanged,c);assert.deepEqual(decode(same.wire,c),unchanged);
 const edge=make(6,129,65);edge.raw[edge.raw.length-1]=255;
 assert.equal(encode(edge,c).base,0);assert.deepEqual(decode(encode(edge,c).wire,c),edge);
 const edgeNext=make(7,129,65,Buffer.from(edge.raw));edgeNext.raw[edgeNext.raw.length-1]=3;
 assert.deepEqual(decode(encode(edgeNext,edge).wire,edge),edgeNext);
 const noise=make(8,1920,1080,randomBytes(1920*1080*4));
 const full=encode(noise,unchanged);assert.equal(full.base,0);assert.deepEqual(decode(full.wire,unchanged),noise);
 // Simulate an unchanged high-entropy video/texture behind a small moving overlay.
 const background=make(1,1920,1080,randomBytes(1920*1080*4));
 for(const [label,base] of [['transparent overlay',blank],['textured backdrop',background]]){
  let ref=base,fullBytes=0,deltaBytes=0,fullMs=0,deltaMs=0,decodeMs=0;
  for(let i=2;i<=13;i++){
   const frame=draw(base,i,30+i*20);
   let t=performance.now();const full=encode(frame);fullMs+=performance.now()-t;fullBytes+=full.wire.length;
   t=performance.now();const delta=encode(frame,ref);deltaMs+=performance.now()-t;deltaBytes+=delta.wire.length;
   t=performance.now();const received=decode(delta.wire,ref);decodeMs+=performance.now()-t;
   assert.deepEqual(received,frame);ref=received;
  }
  console.log(JSON.stringify({label,frames:12,fullBytes,deltaBytes,fullEncodeMs:+fullMs.toFixed(1),deltaEncodeMs:+deltaMs.toFixed(1),deltaDecodeMs:+decodeMs.toFixed(1)}));
  assert(deltaBytes<fullBytes,'delta must improve both fixture sizes');
 }
 return {blank,c};
}
function cert(dir,name,usage){
 const key=path.join(dir,name+'.key'),cert=path.join(dir,name+'.pem');
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost','-addext','extendedKeyUsage='+usage,'-keyout',key,'-out',cert],{stdio:'ignore'});
 return {key:fs.readFileSync(key),cert:fs.readFileSync(cert)};
}
function send(socket,wire){
 const length=Buffer.alloc(4);length.writeUInt32BE(wire.length);
 return new Promise((resolve,reject)=>socket.write(Buffer.concat([length,wire]),error=>error?reject(error):resolve()));
}
async function* records(socket,max){
 // Bounded current record; reject before allocating based on peer length.
 let length=Buffer.alloc(4),offset=0,record=null,used=0;
 for await(const chunk of socket){
  let at=0;
  while(at<chunk.length){
   if(!record){
    const n=Math.min(4-offset,chunk.length-at);chunk.copy(length,offset,at,at+n);offset+=n;at+=n;
    if(offset<4)continue;
    const size=length.readUInt32BE();if(!size||size>max)throw Error('Unbounded TLS record');
    record=Buffer.allocUnsafe(size);used=0;
   }
   const n=Math.min(record.length-used,chunk.length-at);chunk.copy(record,used,at,at+n);used+=n;at+=n;
   if(used===record.length){const ready=record;record=null;offset=0;yield ready}
  }
 }
 if(offset||record)throw Error('Incomplete TLS record');
}
async function transport({blank,c}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'overlay-delta-'));
 let server;
 const sockets=new Set(),tasks=[];
 try{
  const a=cert(dir,'server','serverAuth'),b=cert(dir,'client','clientAuth'),rogue=cert(dir,'rogue','clientAuth');
  let accepted=0;
  server=tls.createServer({...a,ca:b.cert,minVersion:'TLSv1.3',requestCert:true,rejectUnauthorized:true},socket=>{
   sockets.add(socket);socket.on('close',()=>sockets.delete(socket));socket.setTimeout(5000,()=>socket.destroy(Error('TLS idle timeout')));
   accepted++;
   tasks.push((async()=>{
    let ref=null;
    for await(const record of records(socket,MAX_WIRE)){
     ref=decode(record,ref);
     const ack=Buffer.alloc(4);ack.writeUInt32BE(ref.sequence);
     await send(socket,ack);
    }
   })().catch(error=>{socket.destroy(error);return error}));
  });
  server.on('tlsClientError',()=>{});
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
  const connect=credentials=>{
   const socket=tls.connect({host:'127.0.0.1',port:server.address().port,servername:'localhost',...credentials,ca:a.cert,minVersion:'TLSv1.3',rejectUnauthorized:true});
   sockets.add(socket);socket.on('close',()=>sockets.delete(socket));socket.on('error',()=>{});socket.setTimeout(5000,()=>socket.destroy(Error('TLS idle timeout')));
   return socket;
  };
  const rogueSocket=connect(rogue);
  await new Promise(resolve=>rogueSocket.once('close',resolve));
  assert.equal(accepted,0,'untrusted client must not reach application');
  const client=connect(b);
  const ack=records(client,4);
  let reference=null;
  for(const frame of [blank,c]){
   const packet=encode(frame,reference);await send(client,packet.wire);
   const reply=await ack.next();assert(!reply.done);assert.equal(reply.value.readUInt32BE(),frame.sequence);
   reference=frame;
  }
  client.end();assert((await ack.next()).done);
  assert.equal(accepted,1);
  // Reconnect requires a complete reference again; sequence may restart.
  const fresh=connect(b),freshAck=records(fresh,4);
  await send(fresh,encode(make(1,129,65)).wire);
  assert.equal((await freshAck.next()).value.readUInt32BE(),1);
  fresh.end();assert((await freshAck.next()).done);
  assert.equal(accepted,2);assert((await Promise.all(tasks)).every(v=>!v));
  console.log('PASS: mutually authenticated TLS 1.3 loopback, acked delta, fresh reconnect and untrusted peer refusal');
 }finally{
  for(const socket of sockets)socket.destroy();
  if(server)await new Promise(resolve=>server.close(resolve));
  fs.rmSync(dir,{recursive:true,force:true});
 }
}
(async()=>{
 const fixture=pure();await transport(fixture);
 console.log('PASS: lossless acknowledged dirty-tile transport experiment');
})().catch(error=>{console.error(error);process.exitCode=1});
