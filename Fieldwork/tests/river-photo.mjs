import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {passage} from '../../studio/src/passage.js';
import {compose,serialize,deserialize,first,subjects,seed,ford,start,end,leap,lens} from '../../studio/src/river-take.js';

const original={time:leap,actor:0,...lens()};
const example='#river=1.-410.0.0.0.0.1000';
assert.equal(serialize(original),example);
assert.deepEqual(deserialize(example),original);
for(const key of ['','#river=1','#river=2.-410.0.0.0.0.1000',example+'x',example+'.0',
   '#river=1.-410.1200.0.0.0.1000','#river=1.-410.0.0.0.0.0','#river=1.-410.0.0.0.0.NaN']){
  assert.equal(deserialize(key),null,key);
}
for(const [k,v] of Object.entries({time:end+1,actor:subjects.length,wide:1.1,spin:4,tilt:-1,zoom:2})){
  assert.equal(deserialize(serialize({...original,[k]:v})),null,k);
}
const make=()=>{
  const sample=passage(seed);
  return (time)=>{
    const animals=[];
    const {group}=sample(ford.stop.x,ford.stop.z,first+time,{},animals);
    return animals.filter(a=>a.group===group);
  };
};
const run=make(),reopen=make(),samples=new Map();
for(const time of [start,-2,leap,0,.35,5.5,14.8,19.1,end]){
  const animals=run(time);
  assert.equal(animals.length,210);
  samples.set(time,animals);
}
assert.ok(samples.get(leap).find(a=>a.id===subjects[0]).lift>.9);
let views=0;
for(const [time,animals] of [...samples].reverse()){
  const restored=reopen(time);
  assert.deepEqual(restored,animals);
  for(const [actor,id] of subjects.entries()){
    const subject=restored.find(a=>a.id===id);
    assert(subject);
    // The renderer supplies gait-dependent hoof height. Hold the river
    // level fixed here to isolate the lens and verify camera round trips.
    const ctx={bank:()=>({level:0}),height:()=>1,riverPhoto:{subject:{...subject,foot:{feet:0,soak:subject.swim}}}};
    for(const wide of [0,.5,1])for(const aspect of [390/844,1,16/9]){
      const state={time,actor,wide,tilt:.15,spin:-.23,zoom:1.25};
      const pose=frame=>{
        const eye=new PerspectiveCamera();
        compose(ctx,eye,aspect,frame);
        return [...eye.position,...eye.quaternion,eye.fov];
      };
      const view=pose(state);
      assert(view.every(Number.isFinite));
      assert.deepEqual(pose(deserialize(serialize(state))),view);
      views++;
    }
  }
}
console.log(samples.size+' complete herd snapshots and '+views+' camera round trips passed');
