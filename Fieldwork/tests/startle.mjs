import assert from 'node:assert/strict';
import {flightPatch,flushedBird} from '../../studio/src/startle.js';
import {rideMotion} from '../../studio/src/ride.js';
import {reaches,riverPoint} from '../../studio/src/passage.js';

const driver={x:1,z:3};
const warning={x:3,z:4,id:'herd',after:0};
const field={conditions:{},warnings:[warning],height:()=>0};
const at=age=>{
  warning.after=age+.64;
  const p=flightPatch(field,driver);
  return Array.from({length:p.count},(_,i)=>flushedBird(field,p,i));
};
const resting=at(-.15);
assert(resting.every(a=>!a.stretch&&!a.peak));
const takingOff=at(.15);
assert(takingOff[0].peak>0&&takingOff.at(-1).peak===0);
const up=at(1.5);
assert(up.every(a=>a.peak>2&&a.stretch===1));
assert.deepEqual(at(.15),takingOff);
field.conditions.wet=true;
assert.equal(flightPatch(field,driver),undefined);
field.conditions={afterDark:true};
assert.equal(flightPatch(field,driver),undefined);
field.conditions={};
assert.equal(flightPatch(field,{x:200,z:200}),undefined);
for(const r of reaches){
  field.passage={r,age:-1.94,group:r.id};
  field.bank=()=>({level:0});
  const p=flightPatch(field,r.stop);
  assert.equal(p.age,0);
  const early=flightPatch({...field,passage:{...field.passage,age:-5.8}},r.stop);
  assert(early&&flushedBird(field,early,0).size>.9);
  const edge=riverPoint(r,-r.width);
  for(let i=0;i<p.count;i++){
    const a=flushedBird(field,p,i),b=flushedBird(field,p,i,2);
    assert((a.x-edge.x)*r.nx+(a.z-edge.z)*r.nz<0);
    assert((b.x-edge.x)*r.nx+(b.z-edge.z)*r.nz>0);
    assert(b.peak>2);
  }
}
const hunt={alarm:5.2,firstId:warning.id};
const patch=flightPatch({hunt,huntTime:4,creatures:[warning]},driver);
assert(patch.age<0&&flushedBird(field,patch,0).size>.9);
assert.equal(patch.x,flightPatch({hunt,huntTime:5.2,warnings:[{...warning,after:0}]},driver).x);
const seat=rideMotion();
seat(0,0,0,0);
const impact=[{pad:true,range:5,volume:1}];
const kick=seat(.033,0,0,0,1,impact).seat;
assert(kick<0&&kick>-.008);
assert.equal(seat(.066,0,0,0,0,impact).seat,0);
assert.equal(seat(.099,0,0,0,1,[{...impact[0],range:22}]).seat,0);
console.log('Egret flush and close footfall checks passed');
