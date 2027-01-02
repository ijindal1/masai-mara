// Exercise the actual skinned elephants on the recorded family's terrain.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshBasicMaterial,Vector3} from 'three';
import {loadRelief} from '../../studio/src/reserve.js';
import {newSafari} from '../../studio/src/roam.js';
import {planting} from '../../studio/src/standing-cover.js';
import {weather} from '../../studio/src/conditions.js';
import {startReport,advanceReport,getReport,moveToFrame,reportFrame} from '../../studio/src/radio.js';
import {amongFeet} from '../../studio/src/egrets.js';
import {toggleOrbit,steerOrbit,advanceOrbit,wildlifeHash,wildlifeFrame} from '../../studio/src/replay-orbit.js';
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
// Measure tapered cross sections between the actual skinned joints.
// Leave the terminal fingers free to brush the other animal.
const radii=[.124,.275,.292,.251,.205,.183,.165,.146,.131,.12,.108,.097,.085,.074,.069,.064,.05];
function sections(rig){
  const bones=rig.trunk.map(world),samples=[];
  assert.equal(bones.length,radii.length);
  for(let i=3;i<bones.length-1;i++)for(let j=0;j<(i===bones.length-2?5:4);j++){
    const u=.25*j;
    samples.push({point:bones[i].clone().lerp(bones[i+1],u),
      radius:(radii[i]+(radii[i+1]-radii[i])*u)*rig.mesh.scale.x});
  }
  return samples;
}
// Cross sections measured on the ivory itself. A new tusk can still
// pass through the calf even if the two trunk centrelines are clear.
function ivory(mesh){
  const {zone,uv,position}=mesh.geometry.attributes;
  const rings=new Map(),p=new Vector3();
  for(let i=0;i<zone.count;i++){
    if(zone.getX(i)!==-5||uv.getX(i)<.25)continue;
    const station=uv.getX(i)*Math.sign(position.getZ(i));
    if(!rings.has(station))rings.set(station,[]);
    rings.get(station).push(i);
  }
  assert(rings.size>=36,'Missing tusk samples');
  return [...rings.values()].map(indices=>{
    const centre=new Vector3();
    for(const i of indices)centre.add(p.fromBufferAttribute(position,i));
    centre.divideScalar(indices.length);
    const radius=Math.max(...indices.map(i=>p.fromBufferAttribute(position,i).distanceTo(centre)));
    return {centre,radius,index:indices[0]};
  });
}
const tusks=ivory(mother.mesh);
function calfClearance(trunk){
  let gap=Infinity;
  const {mesh}=mother;
  for(const {centre,radius,index} of tusks){
    const p=mesh.applyBoneTransform(index,centre.clone()).applyMatrix4(mesh.matrixWorld);
    for(const q of trunk)gap=Math.min(gap,p.distanceTo(q.point)-radius*mesh.scale.x-q.radius);
  }
  return gap;
}
// Follow two actual vertices in head space. When the ear opens, the
// lower lobe should trail the rolled upper margin, even during a turn.
function earVertex(x,y,z){
  const {zone,position}=mother.mesh.geometry.attributes;
  const target=new Vector3(x,y,z),p=new Vector3();
  let best=-1,distance=Infinity;
  for(let i=0;i<position.count;i++)if(zone.getX(i)>=4&&zone.getX(i)<=4.5){
    const d=p.fromBufferAttribute(position,i).distanceToSquared(target);
    if(d<distance){best=i;distance=d}
  }
  assert(best>=0);
  return ()=>{
    mother.mesh.getVertexPosition(best,p);
    return mother.head.worldToLocal(mother.mesh.localToWorld(p)).x;
  };
}
const upper=earVertex(.8,2.98,1.18),lower=earVertex(1.39,1.779,.887);
const beats=[5,11].map(start=>({start,top:[],bottom:[]}));
let earlyBird,previousTip,previousBird,lift,clearance=Infinity;
for(let frame=0;frame<=entry.length*30;frame++){
  if(frame)advanceReport(ctx,1/30,()=>{});
  const t=frame/30;
  if(t>=2.1&&t<=5.4)assert.equal(calf().speed,0,'Calf did not pause');
  if(t===3)assert(adult().speed>.5&&gap()>7,'The calf never fell behind');
  if(t>=4&&t<=13.9)assert.equal(adult().speed,0,'Mother did not wait');
  if(t>=6.7&&t<=7.6){
    assert(heading-adult().angle>.9,'Mother failed to turn towards the calf');
    assert(calf().speed>2.7,'Calf failed to hurry');
  }
  if(t>=9.3&&t<=13.1)assert(calf().speed===0&&gap()<3,'Pair did not settle together');
  if(t>=13.8&&t<=13.9)assert(calf().speed>.3&&adult().speed===0,'The calf should lead them away');
  if(t>=14.9&&t<=15.04)assert(adult().speed>.45&&adult().track.turn,'Mother stopped between turning and walking');
  if(t>=15.3)assert(calf().speed>1.25&&adult().speed>.72,'The shared walk stalled');
  if(t>=16.3&&t<=18.2){
    assert(Math.abs(adult().speed-calf().speed)<.04,'Mother did not match the calf');
    assert(adult().speed<1.4&&Math.abs(adult().angle-heading)<.1,'Mother rushed away');
  }
  if(t<6){
    const bird=amongFeet(adult(),ctx.animalTime,0);
    if(earlyBird)assert(Math.hypot(bird.x-earlyBird.x,bird.z-earlyBird.z)<.24,'Egret skipped a frame');
    earlyBird=bird;
    if(t===4.5)assert(bird.peak>.5,'Egret did not fly ahead');
  }
  if(t>=1.1&&t<=3.6){
    const bird=amongFeet(adult(),ctx.animalTime,0);
    assert(bird.peak===0&&Math.hypot(bird.x-calf().x,bird.z-calf().z)<2.5,'Egret out of reach');
  }
  for(const a of family()){
    const {x,z,size,angle,track,rush}=a;
    const model=rigs.get(a.id),{rig,pads,trunk,previous}=model;
    if(frame===0||frame===entry.length*30)assert(rush<.35&&a.speed<2);
    if(a.id!==calf().id)assert(rush<.35&&a.speed<2,'An adult joined the calf’s dash');
    if(a.id===rearId&&t<5.9)assert.equal(a.speed,0,'Rear adult left before the rest of the herd');
    if(!entry.actors.includes(a.id)&&(a.id!==rearId||t>=8.15))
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
    if(rig===mother)for(const {start,top,bottom} of beats)if(t>=start&&t<start+1.24){
      top.push(upper());bottom.push(lower());
    }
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
  if(t>=7&&t<=13.8){
    const bird=amongFeet(adult(),ctx.animalTime,0);
    if(previousBird){
      assert(Math.hypot(bird.x-previousBird.x,bird.z-previousBird.z)<.33,'Egret jumped between patches');
      if(previousBird.airTime<0&&bird.airTime>=0){
        assert(calf().speed>2&&Math.hypot(bird.x-calf().x,bird.z-calf().z)<3,'Egret left before the calf arrived');
        lift=t;
      }
    }
    previousBird=bird;
    greetCalf(mother,child,adult().reunion);
    const tip=mother.mesh.worldToLocal(world(mother.trunk.at(-1)));
    if(previousTip)assert(tip.distanceTo(previousTip)<.17,'The trunk snapped as the adult turned');
    previousTip=tip;
    const b=sections(child);
    clearance=Math.min(clearance,calfClearance(b));
    if(t>=8.2&&t<=13.25){
      const a=sections(mother);
      let nearest=Infinity;
      for(const p of a)for(const q of b)
        nearest=Math.min(nearest,p.point.distanceTo(q.point)-p.radius-q.radius);
      assert(nearest>=-.004,'The two trunks passed through one another');
      if(t>=9.6&&t<=12.4)assert(nearest<.026,'The calf failed to reach the adult');
      if(t>=13)assert(nearest>.1,'The calf never let go');
    }
    if(t>=9.8&&t<=12.3&&frame%3===0){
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
const peakIndex=a=>a.indexOf(Math.max(...a));
for(const {start,top,bottom} of beats){
  const lag=peakIndex(bottom)-peakIndex(top);
  assert(Math.max(...bottom)-Math.min(...bottom)>.08,'Lower ear stopped following the flap');
  assert(lag>=2&&lag<=9,'Ear lost its follow-through near '+start+' seconds');
}
console.log('Lower ear lag at 30 Hz:',beats.map(b=>peakIndex(b.bottom)-peakIndex(b.top)).join(', '),'frames');
assert(clearance>.025,'A tusk came too close to the calf’s raised trunk');
console.log('Minimum tusk to calf trunk clearance:',(clearance*100).toFixed(1),'cm');
const young=rigs.get(calf().id);
assert(lift>7.3&&lift<8);
assert(young.pace>2.7&&young.pace<3.35,'Unexpected peak speed');
assert(young.lift>.22,'Swinging foot stayed too low');
assert(gap()<beside-.9,'Calf did not catch up');
moveToFrame(ctx,8);
for(const a of family()){
  const p=rigs.get(a.id).peak;
  assert(Math.hypot(a.x-p.x,a.z-p.z,a.angle-p.angle,a.rush-p.rush,a.track.progress-p.phase)<1e-6,
    'Seeking changed the stride');
}
// Move the lens, never the recording or the jeep. Return without any
// accumulated offset, even after crossing the arc and scrubbing back.
const here=()=>reportFrame(ctx,16/9),seat={...ctx.driver};
const initial=here(),still=amongFeet(adult(),ctx.animalTime,0);
toggleOrbit(ctx.log,true);
steerOrbit(ctx.log,-2,2);
advanceOrbit(ctx.log,.1,true);
assert.equal(ctx.log.sec,8);
assert.equal(here().offset.turn,.45);
assert(Math.abs(here().eye.y-initial.eye.y-3.8)<.001);
const saved=wildlifeHash(ctx.log);
assert.deepEqual(wildlifeFrame(saved,getReport).orbit,ctx.log.orbit);
for(const hash of ['#elephants=NaN,0,0','#elephants=19001,0,0','#elephants=100,451,0','#elephants=100,0,-421','#elephants=1,0,0/']){
  assert.equal(wildlifeFrame(hash,getReport),undefined);
}
moveToFrame(ctx,12);moveToFrame(ctx,8);
assert.deepEqual(amongFeet(adult(),ctx.animalTime,0),still);
assert.deepEqual(ctx.driver,seat);
ctx.log.paused=false;
for(let i=0;i<120;i++)advanceOrbit(ctx.log,1/60,false);
assert.deepEqual(here(),initial);
// Park an ordinary jeep on the same road. The mother waiting and the
// two animals rejoining the herd are part of the population simulation.
const drive=newSafari({...entry,id:'view'},entry.seed,entry.start);
planting(drive);drive.hour=entry.minutes/60;
assert(!drive.log);
for(const sec of [0,2.4,4.3,6.92,8.2,9.82,10.3,11.9,12.9,15.8,18.7]){
  drive.advance(.03,0,0,true,entry.start+sec);
  moveToFrame(ctx,sec);
  for(const observed of [adult(),calf()]){
    const animal=drive.creatures.find(a=>a.id===observed.id);
    assert(animal);
    for(const key of ['x','z','angle','speed','step','rush','reunion'])
      assert.deepEqual(animal[key],observed[key],'Ordinary drive diverged at '+sec+'s for '+key);
  }
}
console.log('Elephant family passed gait, pad contact, greeting, egret, orbit and rewind checks.');
