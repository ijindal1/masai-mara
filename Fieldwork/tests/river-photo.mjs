import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {passage} from '../../studio/src/passage.js';
import {compose,serialize,deserialize,first,subjects,seed,ford,start,end,leap,lens} from '../../studio/src/river-take.js';

const original={time:leap,actor:0,...lens(),light:'day'};
const example='#river=2.day.-320.0.0.0.0.1000';
assert.equal(serialize(original),example);
assert.deepEqual(deserialize(example),original);
const old='#river=1.-410.0.0.0.0.1000';
assert.deepEqual(deserialize(old),{...original,time:-.41,light:'sunset'});
assert.equal(serialize(deserialize(old)),'#river=2.sunset.-410.0.0.0.0.1000');
assert.deepEqual(deserialize('#river=2.day.-410.0.0.0.0.1000'),{...original,time:-.41});
for(const key of ['','#river=1','#river=2.-410.0.0.0.0.1000',example+'x',example+'.0',
   old+'x',old+'.0','#river=1.day.-410.0.0.0.0.1000','#river=2.night.-410.0.0.0.0.1000',
   '#river=3.day.-410.0.0.0.0.1000','#river=2.sunset.-410.1200.0.0.0.1000',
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
for(const time of [start,-2,-.41,leap,0,.35,5.5,14.8,19.1,end]){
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
      const state={time,actor,wide,tilt:.15,spin:-.23,zoom:1.25,light:'day'};
      const pose=frame=>{
        const eye=new PerspectiveCamera();
        compose(ctx,eye,aspect,frame);
        return [...eye.position,...eye.quaternion,eye.fov];
      };
      const view=pose(state);
      assert(view.every(Number.isFinite));
      for(const light of ['day','sunset']){
        const frame={...state,light};
        const hash=serialize(frame);
        assert.ok(hash.startsWith('#river=2.'+light+'.'));
        assert.deepEqual(deserialize(hash),frame);
        assert.deepEqual(pose(deserialize(hash)),view);
        if(light==='sunset')assert.deepEqual(deserialize(hash.replace('#river=2.sunset.','#river=1.')),frame);
        views++;
      }
    }
  }
}
console.log(samples.size+' complete herd snapshots and '+views+' camera round trips passed');
