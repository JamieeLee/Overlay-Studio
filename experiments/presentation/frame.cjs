'use strict';
// Isolated B04 paint boundary. Never import from the installed application.
// Data within a slot is a complete native bitmap, not a damage-only patch.
const {deflateSync,crc32}=require('node:zlib');
const MAX_WIDTH=3840,MAX_HEIGHT=2160;
function validate(frame){
 const {width,height,raw}=frame;
 if(!Number.isInteger(width)||width<1||width>MAX_WIDTH||
    !Number.isInteger(height)||height<1||height>MAX_HEIGHT||
    !Buffer.isBuffer(raw)||raw.length!==width*height*4)
  throw Error('Invalid full paint bitmap');
 return frame;
}
// Empty native paint notifications do not represent a bitmap. Never convert
// them to frames, and never stretch a real, dimension-mismatched bitmap.
function paintBitmap(image,width,height){
 const size=image.getSize(1);
 if(size.width===0&&size.height===0&&image.isEmpty())return null;
 if(size.width!==width||size.height!==height)throw Error('Unexpected paint size '+JSON.stringify(size));
 return validate({width,height,raw:image.toBitmap({scaleFactor:1})});
}
const formats=['bgra-premultiplied','rgba-premultiplied','bgra-straight','rgba-straight'];
function pixel(frame,x,y,format){
 if(!formats.includes(format))throw Error('Unrecognized native bitmap format');
 if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=frame.width||y<0||y>=frame.height)
  throw Error('Pixel outside paint bitmap');
 const offset=(y*frame.width+x)*4,raw=frame.raw,a=raw[offset+3];
 const bgra=format.startsWith('bgra'),premultiplied=format.endsWith('premultiplied');
 const straight=value=>a===0?0:premultiplied?Math.min(255,Math.round(value*255/a)):value;
 return [straight(raw[offset+(bgra?2:0)]),straight(raw[offset+1]),straight(raw[offset+(bgra?0:2)]),a];
}
function near(a,b,tolerance=3){return a.every((v,i)=>Math.abs(v-b[i])<=tolerance)}
// NativeImage's native bytes are platform dependent. Calibrate using opaque
// red/blue and a translucent non-gray color, never guess from the host OS.
function calibrate(frame,probes){
 validate(frame);
 const matches=formats.filter(format=>probes.every(([x,y,rgba])=>near(pixel(frame,x,y,format),rgba)));
 if(matches.length!==1)throw Error('Native bitmap format not uniquely calibrated');
 return matches[0];
}
function straightRGBA(frame,format){
 validate(frame);
 if(!formats.includes(format))throw Error('Unrecognized native bitmap format');
 const out=Buffer.allocUnsafe(frame.raw.length),bgra=format.startsWith('bgra'),premultiplied=format.endsWith('premultiplied');
 for(let i=0;i<out.length;i+=4){
  const a=frame.raw[i+3];
  out[i+3]=a;
  if(!a){out[i]=out[i+1]=out[i+2]=0;continue}
  const red=frame.raw[i+(bgra?2:0)],green=frame.raw[i+1],blue=frame.raw[i+(bgra?0:2)];
  if(!premultiplied||a===255){out[i]=red;out[i+1]=green;out[i+2]=blue;continue}
  out[i]=Math.min(255,Math.round(red*255/a));
  out[i+1]=Math.min(255,Math.round(green*255/a));
  out[i+2]=Math.min(255,Math.round(blue*255/a));
 }
 return out;
}
class LatestFrame {
 #pending=null; #closed=false;
 received=0; dropped=0;
 offer(frame){
  if(this.#closed)return false;
  validate(frame);
  if(this.#pending)this.dropped++;
  this.#pending=frame;this.received++;
  return true;
 }
 take(){const frame=this.#pending;this.#pending=null;return frame}
 close(){this.#closed=true;this.#pending=null}
}
function packet(sequence,frame,format){
 if(!Number.isInteger(sequence)||sequence<1||sequence>0xffffffff)throw Error('Invalid frame sequence');
 const rgba=straightRGBA(frame,format),checksum=crc32(rgba),payload=deflateSync(rgba,{level:1});
 const header=Buffer.alloc(24);
 header.write('OSP1',0,'ascii');
 [frame.width,frame.height,sequence,payload.length,checksum].forEach((n,i)=>header.writeUInt32BE(n,4+i*4));
 return {wire:Buffer.concat([header,payload]),checksum,rgba};
}
module.exports={validate,paintBitmap,near,pixel,calibrate,straightRGBA,LatestFrame,packet};
