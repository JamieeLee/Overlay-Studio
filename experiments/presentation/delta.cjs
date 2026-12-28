'use strict';
// Isolated lossless delta experiment. Never expose OSP1 or OSD1 directly to LAN.
// A delta is based on the last explicitly acknowledged, complete frame, not
// the last producer callback or its reported damage rectangle.
const {deflateSync,inflateSync,crc32}=require('node:zlib');
const {validate}=require('./frame.cjs');
const TILE=64,HEADER=32,MAX_RAW=3840*2160*4,MAX_DECODED=MAX_RAW+1024;
const MAX_WIRE=HEADER+MAX_DECODED+Math.ceil(MAX_DECODED/1000)+128;
const bounds=(w,h)=>{if(!Number.isInteger(w)||w<1||w>3840||!Number.isInteger(h)||h<1||h>2160)throw Error('Invalid canvas');};
function identity(frame){
 validate(frame);
 if(!Number.isInteger(frame.sequence)||frame.sequence<1||frame.sequence>0xffffffff)throw Error('Invalid sequence');
 return frame;
}
function tiles(w,h){
 const cols=Math.ceil(w/TILE),rows=Math.ceil(h/TILE);
 const list=[];
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
  const left=x*TILE,top=y*TILE,tw=Math.min(TILE,w-left),th=Math.min(TILE,h-top);
  list.push({left,top,rowBytes:tw*4,rows:th,bytes:tw*th*4});
 }
 return list;
}
function patch(current,base){
 const {width:w,height:h,raw}=current,list=tiles(w,h),bits=Buffer.alloc(Math.ceil(list.length/8)),pieces=[bits];
 let changed=0;
 for(let i=0;i<list.length;i++){
  const t=list[i],start=(t.top*w+t.left)*4,step=w*4;
  let differs=false;
  for(let r=0;r<t.rows;r++){
   const at=start+r*step;
   if(raw.compare(base.raw,at,at+t.rowBytes,at,at+t.rowBytes)!==0){differs=true;break}
  }
  if(!differs)continue;
  changed+=t.bytes;
  // Full refresh for broadly changed frames, before allocating/copying every tile.
  if(changed>raw.length*0.60)return null;
  bits[i>>3]|=1<<(i&7);
  const tile=Buffer.allocUnsafe(t.bytes);
  for(let r=0;r<t.rows;r++){const at=start+r*step;raw.copy(tile,r*t.rowBytes,at,at+t.rowBytes)}
  pieces.push(tile);
 }
 return {bytes:Buffer.concat(pieces),changed};
}
function encode(current,acknowledged=null){
 identity(current);
 if(acknowledged){identity(acknowledged);if(current.sequence<=acknowledged.sequence)throw Error('Sequence must advance')}
 const compatible=acknowledged&&current.width===acknowledged.width&&current.height===acknowledged.height;
 const delta=compatible?patch(current,acknowledged):null;
 const base=delta?acknowledged.sequence:0,plain=delta?delta.bytes:current.raw;
 const compressed=deflateSync(plain,{level:1}),header=Buffer.alloc(HEADER);
 header.write('OSD1');
 [current.width,current.height,current.sequence,base,compressed.length,plain.length,crc32(current.raw)].forEach((n,i)=>header.writeUInt32BE(n,4+4*i));
 return {wire:Buffer.concat([header,compressed]),base,changed:delta?delta.changed:current.raw.length};
}
function decode(wire,reference=null){
 if(!Buffer.isBuffer(wire)||wire.length<HEADER||wire.length>MAX_WIRE||wire.toString('ascii',0,4)!=='OSD1')throw Error('Invalid delta record');
 const [width,height,sequence,base,packed,size,checksum]=Array.from({length:7},(_,i)=>wire.readUInt32BE(4+4*i));
 bounds(width,height);
 const bytes=width*height*4,list=tiles(width,height),bitBytes=Math.ceil(list.length/8);
 if(!sequence||!packed||packed!==wire.length-HEADER||!size||size>bytes+bitBytes)throw Error('Invalid delta sizes');
 if(reference){identity(reference);if(sequence<=reference.sequence)throw Error('Stale sequence')}
 if(base&&(!reference||reference.sequence!==base||reference.width!==width||reference.height!==height))throw Error('Missing acknowledged reference');
 if(base?size<bitBytes:size!==bytes)throw Error('Invalid decoded length');
 const {buffer:plain,engine}=inflateSync(wire.subarray(HEADER),{maxOutputLength:size,info:true});
 if(plain.length!==size||engine.bytesWritten!==packed)throw Error('Invalid compressed record length');
 let raw=plain;
 if(base){
  const spare=list.length%8;
  if(spare&&(plain[bitBytes-1]>>spare))throw Error('Invalid tile bitmap');
  raw=Buffer.from(reference.raw);
  let offset=bitBytes;
  for(let i=0;i<list.length;i++){
   if(!(plain[i>>3]&(1<<(i&7))))continue;
   const t=list[i],start=(t.top*width+t.left)*4,step=width*4;
   if(offset+t.bytes>plain.length)throw Error('Truncated tile');
   for(let r=0;r<t.rows;r++){plain.copy(raw,start+r*step,offset,offset+t.rowBytes);offset+=t.rowBytes}
  }
  if(offset!==plain.length)throw Error('Trailing tile data');
 }
 if(crc32(raw)!==checksum)throw Error('Delta checksum failure');
 return {width,height,sequence,raw};
}
module.exports={encode,decode,MAX_WIRE,HEADER};
