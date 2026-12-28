// Sample the real hoof bones and river surface independently of the camera.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshBasicMaterial,Vector3} from 'three';
import {loadRelief} from '../../studio/src/reserve.js';
import {newSafari} from '../../studio/src/roam.js';
import {passage} from '../../studio/src/passage.js';
import {mammal} from '../../studio/src/wildlife.js';
import {footing} from '../../studio/src/river-life.js';
import {first,ford,seed,subjects} from '../../studio/src/river-take.js';

globalThis.__MARA_ASSETS__=Object.fromEntries(['hollows','relief','cover'].map(k=>
  [k,readFileSync('studio/public/land/'+k+'.bin').toString('base64')]));
await loadRelief();
const ctx=newSafari(ford.stop,seed,first),column=passage(seed);
function at(time){
  const animals=[];
  column(ford.stop.x,ford.stop.z,first+time,{},animals);
  return animals;
}
const entries=new Map();
for(let t=0;t<7;t+=.25)for(const a of at(t)){
  if(a.splash&&subjects.includes(a.id))entries.set(a.id,t-a.splash.age);
}
assert.equal(entries.size,subjects.length);
assert.equal(entries.get(subjects[0]),0);

for(const [id,time] of entries){
  const animal=t=>at(time+t).find(a=>a.id===id);
  const {phase,launch:{duration}}=animal(-.3);
  const rig=mammal('Wildebeest',phase,new MeshBasicMaterial());
  const ankles=rig.mesh.skeleton.bones.filter(b=>b.name==='pastern');
  assert.equal(ankles.length,4);
  function sample(t){
    const a=animal(t),f=a.foot=footing(a,ctx);
    rig.mesh.position.set(a.x,f.feet,a.z);
    rig.mesh.rotation.set(0,a.angle,f.tilt,'YXZ');
    rig.mesh.scale.setScalar(a.size);
    rig.pose(first+time+t,0,a.stride,a.step,a.look,a.run,0,a,ctx.height);
    rig.mesh.updateMatrixWorld(true);
    const toes=ankles.map(b=>b.localToWorld(new Vector3(.026,-.081,0)));
    const bed=ctx.bank(a.x,a.z);
    return {a,f,toes,inside:bed.u+bed.width};
  }
  const takeoff=sample(-duration);
  assert(takeoff.inside<0&&takeoff.inside>-1.8,'Launch within one body length of the water');
  assert(takeoff.toes.some(p=>Math.abs(p.y-ctx.height(p.x,p.z))<.04),'Hind hoof pushes on soil');
  assert(duration>.5&&duration<.8);
  const arc=[-.45,-.35,-.25].map(sample);
  assert(arc[1].inside>0,'Front of the animal has cleared the bank near the apex');
  const [a,b,c]=arc.map(p=>p.f.feet);
  assert(Math.abs((a-2*b+c)/.01+9.81)<.05,'Constant gravitational acceleration');
  assert.equal(sample(-.01).a.splash,undefined);
  const landing=sample(.001);
  assert(landing.inside>1&&landing.a.splash.age<.002);
  assert(Math.abs(Math.min(...landing.toes.map(p=>p.y))-landing.f.stage)<.05,'Splash at hoof contact');
  assert(sample(.3).f.soak>.7,'Swimmer settles into the water');
}
console.log(entries.size,'wildebeest takeoffs, airborne paths and water contacts passed');
