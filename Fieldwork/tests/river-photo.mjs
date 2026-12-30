import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group,PerspectiveCamera,Vector3} from 'three';
import {loadRelief} from '../../studio/src/reserve.js';
import {newSafari} from '../../studio/src/roam.js';
import {riverLife} from '../../studio/src/river-life.js';
import {passage} from '../../studio/src/passage.js';
import {compose,pickHerd,serialize,deserialize,first,herdIds,seed,ford,start,end,leap,lens} from '../../studio/src/river-take.js';

const original={time:leap,actor:0,...lens(),light:'day'};
const example='#river=2.day.-320.0.0.0.0.1000';
assert.equal(serialize(original),example);
assert.deepEqual(deserialize(example),original);
assert.equal(herdIds.length,210);
assert.equal(new Set(herdIds).size,210);
assert.deepEqual(herdIds.slice(0,4),['4-0','1-0','0-0','9-0'].map(x=>'wild0@0/'+x));
const transfer={...original,actor:209,pan:{from:108,at:.42}};
assert.deepEqual(deserialize(serialize(transfer)),transfer);
for(const extra of ['.210.0','.0.1001','.4.-1','.a.0']){
  assert.equal(deserialize(example+extra),null);
}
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
for(const [k,v] of Object.entries({time:end+1,actor:herdIds.length,wide:1.1,spin:4,tilt:-1,zoom:2})){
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
assert.ok(samples.get(leap).find(a=>a.id===herdIds[0]).lift>.9);
let views=0;
for(const [time,animals] of [...samples].reverse()){
  const restored=reopen(time);
  assert.deepEqual(restored,animals);
  // Reuse the camera at both ends of an in-flight retarget. The handoff
  // must start exactly on the old shot and land exactly on the new one.
  const creatures=restored.map(a=>({...a,foot:{feet:0,soak:a.swim,tilt:0}}));
  const ctx={bank:()=>({level:0}),height:()=>1,riverPhoto:{},creatures};
  const panView=(actor,pan)=>{
    const eye=new PerspectiveCamera();
    ctx.riverPhoto.subject=creatures.find(a=>a.id===herdIds[actor]);
    compose(ctx,eye,1.6,{...original,time,actor,pan});
    return [...eye.position,...eye.quaternion,eye.fov];
  };
  for(const at of [0,1]){
    const target=panView(at?209:0);
    panView(209,{from:0,at}).forEach((x,i)=>assert(Math.abs(x-target[i])<1e-8));
  }
  for(const [actor,id] of herdIds.entries()){
    const subject=creatures.find(a=>a.id===id);
    assert(subject);
    // The renderer supplies gait-dependent hoof height. Hold the river
    // level fixed here to isolate the lens and verify camera round trips.
    ctx.riverPhoto.subject=subject;
    for(const wide of [0,.5,1])for(const aspect of [390/844,1,16/9]){
      const state={time,actor,wide,tilt:.15,spin:-.23,zoom:1.25,light:'day'};
      const pose=frame=>{
        const eye=new PerspectiveCamera();
        compose(ctx,eye,aspect,frame);
        return [...eye.position,...eye.quaternion,eye.fov];
      };
      if(wide===0){
        const eye=new PerspectiveCamera(56,aspect,.03,15000);
        compose(ctx,eye,aspect,{...original,time,actor});
        eye.updateProjectionMatrix();eye.updateMatrixWorld();
        const p=new Vector3(subject.x,subject.size,subject.z).project(eye);
        assert(Math.abs(p.x)<.94&&Math.abs(p.y)<.93&&p.z<1,id+' outside frame at '+time);
        const pick=pickHerd([subject],[],eye);
        assert.equal(pick((p.x+1)*420*aspect,(1-p.y)*420,840*aspect,840,true),actor);
      }
      const view=pose(state);
      assert(view.every(Number.isFinite));
      for(const light of ['day','sunset']){
        const frame={...state,light};
        const hash=serialize(frame);
        assert.ok(hash.startsWith('#river=2.'+light+'.'));
        assert.deepEqual(deserialize(hash),frame);
        assert.deepEqual(pose(deserialize(hash)),view);
        if(light==='sunset'&&actor<4)assert.deepEqual(deserialize(hash.replace('#river=2.sunset.','#river=1.')),frame);
        views++;
      }
    }
  }
}
// Exercise the real crossing in a normal drive and on a reverse seek.
// The hoof crown stays where the animal landed. The bow follows its
// shoulders and the two wake arms carry the same stroke downriver.
globalThis.__MARA_ASSETS__=Object.fromEntries(['hollows','relief','cover'].map(k=>
  [k,readFileSync('studio/public/land/'+k+'.bin').toString('base64')]));
await loadRelief();
const safari=newSafari(ford.stop,seed,first),scene=new Group(),river=riverLife(scene,safari);
const bow=scene.getObjectByName('Bow wash').geometry;
const jets=scene.getObjectByName('Water thrown up on entry').geometry;
const foam=scene.getObjectByName('Pressure waves and swirling surface foam');
function wash(t){
  safari.advance(0,0,0,true,first+t);
  river.begin();river.end();
  const a=safari.creatures.find(a=>a.id===herdIds[0]);
  const {entry,drive}=bow.attributes;
  if(bow.instanceCount){
    assert(Math.hypot(a.x-entry.getX(0),a.z-entry.getZ(0))<.004,'Bow left the chest');
    assert.equal(drive.getX(0),Math.fround(a.step));
    assert(foam.geometry.attributes.crest.array.some((v,i)=>i<4*foam.count&&i%4===2&&v===drive.getX(0)));
  }
  const read=attribute=>attribute.array.slice(0,bow.instanceCount*4);
  return {origin:read(entry),strokes:read(drive),foam:foam.geometry.attributes.crest.array.slice(0,4*foam.count)};
}
assert.equal(wash(-.1).origin.length,0);
assert.equal(wash(.04).origin.length,0);
assert.equal(jets.instanceCount,1);
const hit=()=>[jets.attributes.entry.getX(0),jets.attributes.entry.getZ(0)];
const impact=hit();
const rise=wash(.16),peak=wash(.29);
assert(rise.strokes[2]>0&&rise.strokes[2]<peak.strokes[2]);
assert(peak.origin[3]>rise.origin[3],'Wake did not grow from the impact');
assert.deepEqual(hit(),impact);
assert.equal(wash(.9).strokes[2],0);
const swimming=wash(6.2);
assert(bow.instanceCount>10&&bow.instanceCount<=bow.attributes.drive.count);
wash(9);
assert.deepEqual(wash(6.2),swimming);
assert.deepEqual(wash(.29),peak);
console.log(samples.size+' complete herd snapshots, '+views+' camera round trips and stroke-linked wakes passed');
