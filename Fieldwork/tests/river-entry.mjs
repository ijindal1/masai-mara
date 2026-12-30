// Sample the real hoof bones and river surface independently of the camera.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshBasicMaterial,PerspectiveCamera,Vector3} from 'three';
import {loadRelief} from '../../studio/src/reserve.js';
import {newSafari} from '../../studio/src/roam.js';
import {passage} from '../../studio/src/passage.js';
import {mammal} from '../../studio/src/wildlife.js';
import {footing} from '../../studio/src/river-life.js';
import {planting} from '../../studio/src/standing-cover.js';
import {compose,first,ford,seed,subjects,lens,end} from '../../studio/src/river-take.js';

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
// The near files see the first leap before committing. The farther
// edge of the column reaches the water later.
const follow=new Map();
for(let t=0;t<=3.75;t+=.25){
  for(const a of at(t))if(a.splash&&a.id.endsWith('-0'))follow.set(a.id,t-a.splash.age);
}
const next=[...follow.values()].sort((a,b)=>a-b).slice(1);
assert(next[0]>1.2&&next[0]<2.2);
assert(next.filter(t=>t<2.7).length>=4&&next.at(-1)>3);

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
    rig.pose(first+time+t,a.graze,a.stride,a.step,a.look,a.run,0,a,ctx.height);
    rig.mesh.updateMatrixWorld(true);
    const toes=ankles.map(b=>b.localToWorld(new Vector3(.026,-.081,0)));
    const bed=ctx.bank(a.x,a.z);
    return {a,f,toes,inside:bed.u+bed.width};
  }
  if(id===subjects[0]){
    const dip=sample(-4.69),turn=sample(-4),brace=sample(-3.42);
    assert(dip.a.speed>.8&&dip.a.graze>.4);
    assert(turn.inside> -5&&turn.inside< -3,'The leader should check the drop, in sight of the water');
    assert(turn.a.listen>.9&&Math.abs(turn.a.look)>.7);
    assert(brace.a.brace>.7&&sample(-2.8).a.speed>1);
    for(const t of [-4.21,-4.08,-3.96,-3.78,-3.51,-3.42]){
      const hold=sample(t);
      assert(hold.a.speed<1e-6&&hold.a.step===turn.a.step,'The leader kept stepping during its hesitation');
      hold.toes.forEach((p,i)=>{
        assert(Math.abs(p.y-ctx.height(p.x,p.z))<.035);
        assert(p.distanceTo(turn.toes[i])<.002,'A hoof slipped through the pause');
      });
    }
    // All four heels must actually lift between the glance and the
    // last drive. Check the live bones in both directions on the clock.
    const history=[],clearance=[0,0,0,0];
    let prior;
    for(let i=-335;i<=0;i++){
      const t=i/100,pose=sample(t);
      pose.toes.forEach((p,j)=>{
        const h=p.y-ctx.height(p.x,p.z);
        if(t< -1.14)clearance[j]=Math.max(clearance[j],h);
        if(t< -duration)assert(h>-.025,'The hoof cut through the slope at '+t);
        if(prior)assert(p.distanceTo(prior.toes[j])<.15,'Hoof jumped between frames at '+t);
      });
      if(i%10===0)history.push([t,pose.toes]);
      prior=pose;
    }
    assert(clearance.every(h=>h>.055),'A hoof dragged downhill');
    for(const [t,toes] of history.reverse()){
      const pose=sample(t);
      pose.toes.forEach((p,j)=>assert(p.distanceTo(toes[j])<.001,'Rewinding moved a hoof at '+t));
    }
  }
  const takeoff=sample(-duration);
  assert(takeoff.inside<0&&takeoff.inside>-.5,'The body must reach the lip before launch');
  for(const p of takeoff.toes.slice(2)){
    const bank=ctx.bank(p.x,p.z);
    assert(bank.u+bank.width>0&&p.y>bank.level+.25,'Forefeet should reach out over open water');
  }
  for(let i=0;i<=8;i++){
    const [left,right]=sample(-duration-i/100).toes;
    assert(Math.min(...[left,right].map(p=>Math.abs(p.y-ctx.height(p.x,p.z))))<.02,'Rear hooves left the bank early');
    assert(right.distanceTo(takeoff.toes[1])<.045,'Last hind hoof slipped through the push');
  }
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
// The first followers should jump into view, then come back into
// frame behind the leader as it rounds the far bank.
const cover=planting(ctx);
for(const aspect of [390/844,16/9]){
  const eye=new PerspectiveCamera(56,aspect,.03,15000);
  for(const time of [-5.8,-4.69,-4,-3.4,-2.8,-1.4,-.61,-.32,0,2.18,14,15,16,17,18,19,20,21,22,23,24,end]){
    const animals=at(time),subject=animals.find(a=>a.id===subjects[0]);
    subject.foot=footing(subject,ctx);
    ctx.riverPhoto={subject};
    compose(ctx,eye,aspect,{time,...lens()});
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld();
    const {position}=eye;
    assert(position.y>ctx.height(position.x,position.z)+1);
    assert(!ctx.blockedView(position,subject,position.y,subject.foot.feet+1.3*subject.size));
    if(time<0){
      const {x,z}=subject,{u,width,level}=ctx.bank(x,z);
      const d=.27-u-width;
      const margin=new Vector3(x+ford.nx*d,level,z+ford.nz*d).project(eye);
      assert(Math.abs(margin.x)<.9&&Math.abs(margin.y)<.8,'The drop must stay in frame before the leap');
    }
    if(time!==2.18&&time!==end)continue;
    const framed=animals.filter(a=>{
      const p=new Vector3(a.x,footing(a,ctx).feet+1.1*a.size,a.z).project(eye);
      return Math.abs(p.x)<.96&&Math.abs(p.y)<.93&&Math.abs(p.z)<1;
    });
    assert(framed.includes(subject));
    if(time===end)assert(framed.length>animals.length/2);
    else assert(framed.some(a=>a.lift>.01));
  }
}
cover.dispose();
console.log(entries.size,'wildebeest takeoffs, airborne paths and water contacts passed');
