// Exercise the actual skinned elephants on the recorded family's terrain.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshBasicMaterial,Vector3} from 'three';
import {loadRelief} from '../../studio/src/reserve.js';
import {newSafari} from '../../studio/src/roam.js';
import {planting} from '../../studio/src/standing-cover.js';
import {weather} from '../../studio/src/conditions.js';
import {startReport,advanceReport,getReport,moveToFrame} from '../../studio/src/radio.js';
import {newMammal} from '../../studio/src/herds-animals.js';
import {plantAt} from '../../studio/src/field-steps.js';
import {familyPass} from '../../studio/src/family-pace.js';
import {support} from '../../studio/src/pasture-loop.js';
import {heavySupport} from '../../studio/src/heavy.js';
import {hoofLead} from '../../studio/src/wildlife.js';

globalThis.__MARA_ASSETS__=Object.fromEntries(['hollows','relief','cover'].map(k=>
 [k,readFileSync('studio/public/land/'+k+'.bin').toString('base64')]));
await loadRelief();
const entry=getReport('family');
Object.assign(weather,{green:entry.green,rain:false,night:false});
const ctx=newSafari({...entry,id:'view'},entry.seed,entry.start);
planting(ctx);
startReport(ctx,entry,{});
const group=ctx.creatures.find(a=>a.id===entry.actors[0]).group;
const family=()=>ctx.creatures.filter(a=>a.group===group&&a.kind==='Elephant');
const rigs=new Map(family().map(a=>{
  const rig=newMammal('Elephant',a.phase,new MeshBasicMaterial(),a.young);
  const named=name=>rig.mesh.skeleton.bones.filter(b=>b.name===name);
  return [a.id,{rig,pads:named('pad'),trunk:named('trunk').slice(8),previous:[],lift:0,pace:0}];
}));
assert.equal(rigs.size,5);
const adult=()=>family().find(a=>a.id===entry.actors[0]);
const calf=()=>family().find(a=>a.id===entry.actors[1]);
const gap=()=>Math.hypot(adult().x-calf().x,adult().z-calf().z);
const beside=gap();
const {pace,start,end}=adult().escortPath;
assert.equal(pace.position(start),0);
assert.equal(pace.position(end),1);
for(let i=0;i<=100;i++){
  const f=i/100;
  assert(Math.abs(pace.position(start+(end-start)*pace.when(f))-f)<.00001);
}
const leg={depart:10,duration:54,len:95,day:{}},pair=[{delay:0},{young:true}];
assert(familyPass(leg,pair));
for(const change of [{len:30},{duration:16},{day:{afterDark:true}},{day:{wet:true}}])
  assert.equal(familyPass({...leg,...change},pair),undefined);
assert.equal(familyPass(leg,[pair[0]]),undefined);
const world=b=>b.getWorldPosition(new Vector3());
for(let frame=0;frame<=entry.length*30;frame++){
  if(frame)advanceReport(ctx,1/30,()=>{});
  for(const a of family()){
    const {x,z,size,angle,track,rush}=a;
    const model=rigs.get(a.id),{rig,pads,trunk,previous}=model;
    if(frame===0||frame===entry.length*30)assert(rush===0&&a.speed<2);
    if(rush>.5)model.start??=frame;
    const at=plantAt(track,track.progress);
    assert(Math.hypot(at.x-track.at.x,at.z-track.at.z)<1e-6,'Stride drifted from the trail');
    if(frame===240)model.peak={x,z,angle,rush,phase:track.progress};
    const {mesh}=rig,w=size*1.24,dx=w*Math.cos(angle),dz=-w*Math.sin(angle);
    const front=ctx.height(x+dx,z+dz),rear=ctx.height(x-dx,z-dz);
    mesh.position.set(x,(front+rear)*.5-.009,z);
    mesh.scale.setScalar(size);
    mesh.rotation.set(0,angle,Math.atan((front-rear)/(2*w)),'YXZ');
    rig.pose(ctx.animalTime,a.graze,a.stride,a.step,a.look,a.run,a.stalk,a,ctx.height);
    mesh.updateMatrixWorld();
    let contacts=0;
    pads.forEach((pad,i)=>{
      const fore=i%2===0,side=i<2?-1:1;
      const {u}=support(track,fore,side,heavySupport(true,fore),hoofLead('Elephant'));
      const p=world(pad),clearance=p.y-.198*size+.009-ctx.height(p.x,p.z);
      if(u===0||u===1){
        contacts++;
        assert(Math.abs(clearance)<.001,'A planted pad left the terrain');
        if(previous[i])assert(p.distanceTo(previous[i])<.001,'A planted pad slipped');
        previous[i]=p;
      }else{
        previous[i]=null;
        if(rush>.9)model.lift=Math.max(model.lift,clearance/size);
      }
    });
    assert(contacts>=2,'The herd lost its grounded gait');
    const head=mesh.worldToLocal(world(rig.head));
    if(model.head)assert(head.distanceTo(model.head)*size<.05,'Head snapped between frames');
    model.head=head;
    for(const joint of trunk){
      const p=world(joint);
      assert(p.y-ctx.height(p.x,p.z)>.1*size,'Trunk entered the soil');
    }
    if(a.id===entry.actors[1]&&frame===315)
      assert(mesh.worldToLocal(world(trunk.at(-1))).y>2,'Calf missed its answering call');
    model.pace=Math.max(model.pace,a.speed);
  }
}
for(const model of rigs.values()){
  assert(model.pace>3&&model.pace<4.8,'Unexpected peak speed');
  assert(model.lift>.25,'Swinging foot stayed too low');
}
assert(rigs.get(calf().id).pace>rigs.get(adult().id).pace);
assert(rigs.get(calf().id).start>rigs.get(adult().id).start);
assert(gap()<beside-.9,'Calf did not catch up');
moveToFrame(ctx,8);
for(const a of family()){
  const p=rigs.get(a.id).peak;
  assert(Math.hypot(a.x-p.x,a.z-p.z,a.angle-p.angle,a.rush-p.rush,a.track.progress-p.phase)<1e-6,
    'Seeking changed the stride');
}
console.log('Elephant family passed pace, pad contact, trunk, arrival and rewind checks.');
