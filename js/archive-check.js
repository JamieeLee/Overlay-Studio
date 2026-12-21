// Accidental corruption detection only. Validation is still required.
const StudioCRC=(()=>{
 const table=Uint32Array.from({length:256},(_,v)=>{
  for(let i=0;i<8;i++)v=v&1?(v>>>1)^0xedb88320:v>>>1;
  return v;
 });
 function crc(bytes){
  let c=-1;
  for(const b of bytes)c=table[(c^b)&255]^(c>>>8);
  return (c^-1)>>>0;
 }
 return crc;
})();
if(typeof module!=="undefined"&&module.exports)module.exports=StudioCRC;
