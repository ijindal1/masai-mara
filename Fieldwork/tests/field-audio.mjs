import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {fieldMix,filmStep} from '../../studio/src/field-listener.js';
import {elephantCall,calfCall,elephantStep,elephantStamp,breath,heavyStep,hoofRoll} from '../../studio/src/field-audio.js';
import {gust} from '../../studio/src/gust.js';
import {passage} from '../../studio/src/passage.js';
import {first,seed,ford,herdIds} from '../../studio/src/river-take.js';

const field={driver:{x:100,z:0,angle:0,speed:0},height:()=>0,animalTime:5,
  creatures:[{kind:'Elephant',x:8,z:0,speed:2}],hunt:{alarm:5.2}};
const camera=new PerspectiveCamera();
camera.position.set(0,1.5,0);
camera.updateMatrixWorld();
const drive=fieldMix(field),film=fieldMix(field,0,camera);
assert(drive.rush===0&&film.rush>0&&film.side>0);
assert.equal(film.elephantD,8);
assert.equal(film.hoofRush,0);
field.creatures[0].rush=1;
assert.equal(fieldMix(field,0,camera).surge,1);
assert.equal(fieldMix(field).surge,0);
const zebra={kind:'Zebra',speed:6,x:-8,z:0};
const running=fieldMix({...field,creatures:[zebra]},0,camera);
const both=fieldMix({...field,creatures:[...field.creatures,zebra]},0,camera);
assert.equal(both.hoofRush,running.rush);
assert.equal(both.hoofSide,running.side);
assert(both.rush>running.rush);
assert.equal(film.gusts,gust(5));
assert(film.quiet<.2);
camera.rotation.y=Math.PI;
camera.updateMatrixWorld();
assert(fieldMix(field,0,camera).side<0);
camera.position.y=80;
camera.updateMatrixWorld();
assert.equal(fieldMix(field,0,camera).rush,0);
field.animalTime=8;
assert.equal(fieldMix(field).quiet,1);

// Bracket the first splash with the same herd clock used in the film.
const run=passage(seed);
function river(t){
  const creatures=[];
  const group=run(ford.stop.x,ford.stop.z,first+t,{},creatures);
  const {x,z}=creatures.find(a=>a.id===herdIds[0]);
  return fieldMix({animalTime:first+t,creatures,passage:group,driver:{x,z,angle:0}});
}
assert.equal(river(-.06).hit,undefined);
assert(river(.025).hit.age<.03);
assert(river(.31).water>river(-.29).water);

const leg={kind:'Zebra',speed:5,run:.6,step:2*Math.PI-.02},land={...leg,step:leg.step+.04};
assert(filmStep(land,leg));
assert(!filmStep(leg,land)&&!filmStep(land,land)&&!filmStep(land,undefined));
assert(!filmStep({...land,inRiver:true},leg)&&!filmStep({...land,lift:.32},leg));

const ctx={createBuffer(channels,length,rate){
  assert.equal(channels,1);
  assert.equal(rate,24000);
  const data=new Float32Array(length);
  return {getChannelData:()=>data};
}};
for(const make of [elephantCall,calfCall,elephantStep,elephantStamp,breath,heavyStep,hoofRoll]){
  const sound=make(ctx).getChannelData(0);
  const peak=sound.reduce((p,v)=>Math.max(p,Math.abs(v)),0);
  assert(peak>.01&&peak<1);
  if(make===elephantStamp){
    // Leave a short audible attack above the sustained pad noise.
    const energy=(start,end)=>sound.slice(start,end).reduce((s,v)=>s+v*v,0);
    assert(energy(0,1920)>5*energy(4800,6720));
  }
  assert(Math.abs(sound[0])<.001&&Math.abs(sound.at(-1))<.001);
}
console.log('Field sound passed camera, herd, alarm, landing, river entry and sample checks.');
