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
import {greetCalf} from '../../studio/src/family-gesture.js';
import {familyPass,familyPace} from '../../studio/src/family-pace.js';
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
const heading=adult().angle;
const rearId=family().find(a=>a.speed===0).id;
function checkPace({pace,start,end}){
  assert.equal(pace.position(start),0);
  assert.equal(pace.position(end),1);
  for(let i=0;i<=100;i++){
    const f=i/100;
    assert(Math.abs(pace.position(start+(end-start)*pace.when(f))-f)<.00001);
  }
}
checkPace(adult().escortPath);
const leg={axis:0,depart:10,duration:54,len:95,day:{}};
const pair=[{phase:1,size:1,x:0,z:0},{young:true,size:.5,x:-3,z:2.6,withAdult:{dx:-3,dz:2.6,phase:1,size:1}}];
leg.hurry=familyPass(leg,pair);
assert(leg.hurry);
const pace=familyPace(leg,pair[1],leg.depart,leg.duration);
checkPace({pace,start:leg.depart,end:leg.depart+leg.duration});
for(const change of [{len:30},{duration:16},{day:{afterDark:true}},{day:{wet:true}}])
  assert.equal(familyPass({...leg,...change},pair),undefined);
assert.equal(familyPass(leg,[pair[0]]),undefined);
assert.equal(familyPass(leg,[pair[1]]),undefined);
const world=b=>b.getWorldPosition(new Vector3());
const mother=rigs.get(adult().id).rig,child=rigs.get(calf().id).rig;
let previousTip;
for(let frame=0;frame<=entry.length*30;frame++){
  if(frame)advanceReport(ctx,1/30,()=>{});
  const t=frame/30;
  if(t>=2.1&&t<=5.4)assert.equal(calf().speed,0,'Calf did not pause');
  if(t===3)assert(adult().speed>.5&&gap()>7,'The calf never fell behind');
  if(t>=4&&t<=12.7)assert.equal(adult().speed,0,'Mother did not wait');
  if(t>=6.7&&t<=7.6){
    assert(heading-adult().angle>.9,'Mother failed to turn towards the calf');
    assert(calf().speed>2.7,'Calf failed to hurry');
  }
  if(t>=9.3&&t<=12)assert(calf().speed===0&&gap()<3,'Pair did not settle together');
  if(t===16)assert(adult().speed>1.5&&calf().speed>1.5&&Math.abs(adult().angle-heading)<.1);
  for(const a of family()){
    const {x,z,size,angle,track,rush}=a;
    const model=rigs.get(a.id),{rig,pads,trunk,previous}=model;
    if(frame===0||frame===entry.length*30)assert(rush<.35&&a.speed<2);
    if(a.id!==calf().id)assert(rush<.35&&a.speed<2,'An adult joined the calf’s dash');
    if(a.id===rearId&&t<2.8)assert.equal(a.speed,0,'Rear adult left before the rest of the herd');
    if(!entry.actors.includes(a.id)&&(a.id!==rearId||t>=5))
      assert(a.speed>1,'A passing adult stopped with the pair');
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
    if(!a.speed&&(!track.turn||!track.weight))assert.equal(contacts,4,'A resting foot hung in the air');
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
  if(t>=7&&t<=12){
    greetCalf(mother,child,adult().reunion);
    const tip=mother.mesh.worldToLocal(world(mother.trunk.at(-1)));
    if(previousTip)assert(tip.distanceTo(previousTip)<.17,'The trunk snapped as the adult turned');
    previousTip=tip;
    if(t>=9.8&&t<=10.5&&frame%3===0){
      // The inner curl should brush the ear without entering the skull.
      const bend=world(mother.trunk.at(-4));
      const point=new Vector3();
      let distance=Infinity;
      const {mesh}=child;
      for(let j=0;j<mesh.geometry.attributes.position.count;j++){
        mesh.getVertexPosition(j,point).applyMatrix4(mesh.matrixWorld);
        distance=Math.min(distance,point.distanceTo(bend));
      }
      assert(distance>.046&&distance<.107,'The mother missed the calf or clipped its head');
    }
  }
}
const young=rigs.get(calf().id);
assert(young.pace>2.7&&young.pace<3.35,'Unexpected peak speed');
assert(young.lift>.22,'Swinging foot stayed too low');
assert(gap()<beside-.9,'Calf did not catch up');
moveToFrame(ctx,8);
for(const a of family()){
  const p=rigs.get(a.id).peak;
  assert(Math.hypot(a.x-p.x,a.z-p.z,a.angle-p.angle,a.rush-p.rush,a.track.progress-p.phase)<1e-6,
    'Seeking changed the stride');
}
console.log('Elephant family passed pace, pad contact, trunk, arrival and rewind checks.');
