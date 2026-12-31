import {bytes} from './inline-bytes.js';

// The development meshes and older cached copies use literal base64.
// Packaged builds share identical streams. Decode to a fresh buffer for
// each fitted mesh so adjustments to one character cannot affect another.
export function castArray(table,ref){
  if(typeof ref==='string')return bytes(ref);
  const [stride,encoded]=table[ref];
  const packed=bytes(encoded);
  if(!stride)return packed;
  const n=packed.length/2,values=new Uint16Array(n);
  for(let i=0;i<n;i++){
    const code=packed[i]|packed[n+i]<<8;
    const delta=(code>>>1)^-(code&1);
    values[i]=delta+(i<stride?0:values[i-stride]);
  }
  return new Uint8Array(values.buffer);
}
