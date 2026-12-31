// Package the existing fitted meshes without changing a coordinate.
// Deltas keep nearby vertices close in value. Separate the low and high
// bytes to expose the repeated runs to the existing gzip compressor.
import {gzipSync,gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {castArray} from '../studio/src/cast-array.js';

function encode(source,stride){
  if(!stride)return [0,source];
  const input=Buffer.from(source,'base64'),packed=Buffer.alloc(input.length);
  const n=packed.length/2;
  for(let i=0;i<n;i++){
    const prior=i<stride?0:input.readUInt16LE(2*(i-stride));
    const delta=(input.readUInt16LE(2*i)-prior)<<16>>16;
    const code=(delta<<1)^(delta>>15);
    packed[i]=code&255;
    packed[n+i]=code>>>8;
  }
  return [stride,packed.toString('base64')];
}
const channels={p:3,n:0,uv:2,i:1,b:0,w:0,shade:0};
function mapArrays(db,transform){
  for(const actor of Object.values(db.actors))for(const part of actor.parts){
    for(const [key,stride] of Object.entries(channels)){
      if(part[key]!=null)part[key]=transform(part[key],stride);
    }
    if(part.expression)for(const key of Object.keys(part.expression)){
      part.expression[key]=transform(part.expression[key],0);
    }
  }
}
export function packCast(input){
  const raw=gunzipSync(input),db=JSON.parse(raw);
  const seen=new Map();
  db.arrays=[];
  mapArrays(db,(value,stride)=>{
    if(!seen.has(value)){
      seen.set(value,db.arrays.length);
      db.arrays.push(encode(value,stride));
    }
    return seen.get(value);
  });
  const packed=gzipSync(JSON.stringify(db),{level:8});
  // Run the actual browser decoder on every stream before shipping.
  const check=JSON.parse(gunzipSync(packed));
  mapArrays(check,ref=>Buffer.from(castArray(check.arrays,ref)).toString('base64'));
  delete check.arrays;
  assert.deepEqual(check,JSON.parse(raw),'Packaged cast must round-trip exactly');
  assert(packed.length<input.length,'Expected a smaller cast download');
  return packed;
}
