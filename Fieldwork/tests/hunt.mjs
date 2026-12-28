// Run against the production location, including the real hill and rocks.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshBasicMaterial,PerspectiveCamera,Vector3} from 'three';
import {newMammal} from '../../studio/src/herds-animals.js';
import {mammal} from '../../studio/src/wildlife.js';
import {loadRelief} from '../../studio/src/reserve.js';
import {planting} from '../../studio/src/standing-cover.js';
import {composeHunt,huntLocation,onFirstZebra} from '../../studio/src/hunt-take.js';
import {createHunt} from '../../studio/src/hunt-sim.js';
import {closestWarning} from '../../studio/src/warnings.js';

globalThis.__MARA_ASSETS__=Object.fromEntries(['hollows','relief','cover'].map(k=>
 [k,readFileSync('studio/public/land/'+k+'.bin').toString('base64')]));
await loadRelief();
const ctx=huntLocation();
ctx.hunt=true;
const field=planting(ctx);
const hunt=createHunt(ctx);
const {duration,alarm,launch,switchTime,finish,firstId,lionId,originalId,finalId,sample}=hunt;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const byId=(t,id)=>sample(t).animals.find(a=>a.id===id);
assert(alarm>0&&alarm<launch&&launch<switchTime&&switchTime<finish&&finish<duration);
const cast=sample(0).animals,herd=cast.filter(a=>a.kind==='Zebra');
const first=byId(0,firstId);
assert.equal(cast.length,herd.length+1);
assert.equal(herd.length,10);
assert.equal(byId(0,lionId).variant,false);
assert.equal(byId(0,lionId).kind,'Lion');
assert.equal(first.noticedAt,alarm);
assert.equal(first.sourceId,lionId);
// Measure the rendered stalk and the ear swivel before the first
// warning. A moving ear must not count as an early herd alarm.
const catRig=newMammal('Lion',cast[0].phase,new MeshBasicMaterial(),false);
const preyRig=mammal('Zebra',first.phase,new MeshBasicMaterial());
const ear=preyRig.mesh.skeleton.bones.filter(b=>b.name==='ear')[1];
function response(rig,t,id){
  const a=byId(t,id);
  rig.pose(t,a.graze,a.stride,a.step,a.look,a.run,a.stalk,a);
  return rig.head.getWorldPosition(new Vector3()).y;
}
const high=response(catRig,0,lionId),low=response(catRig,2.2,lionId);
assert(high-low>.14&&low>.33,'Lioness should settle at the shoulder and keep her head clear');
assert(response(catRig,finish+2.25,lionId)>low+.2);
response(preyRig,alarm-.84,firstId);
const restingEar=ear.quaternion.clone();
const grazing=response(preyRig,alarm-.45,firstId);
assert(ear.quaternion.angleTo(restingEar)>.65,'An ear should turn before the head lifts');
assert.equal(sample(alarm-.45).warnings.length,0);
assert(response(preyRig,alarm+.28,firstId)>grazing+.64);
assert.equal(sample(alarm-.01).alertCount,0);
assert.equal(sample(alarm+.39).alertCount,1);
// The nearest animals bolt before the warning reaches the back.
assert(sample(launch).alertCount>1&&sample(launch).alertCount<herd.length);
assert.equal(sample(alarm+2).alertCount,herd.length);
assert.equal(hunt.duration,20);
assert(first.fleeAt<launch);
assert(byId(alarm+.27,firstId).listen>.95&&byId(alarm+.27,firstId).graze<.01);
assert(byId(first.fleeAt-.03,firstId).brace>.95);
const push=byId(first.fleeAt+.1,firstId);
assert(push.speed>1&&push.track.plant>0&&push.track.plant<1);
assert(Math.abs(push.angle-first.angle)>1);
assert(distance(first,byId(alarm+.9,firstId))>.4);
assert(onFirstZebra(hunt,alarm)&&onFirstZebra(hunt,launch+.29));
assert(!onFirstZebra(hunt,launch+.3));
assert(distance(first,byId(launch+.29,firstId))>3);
assert(byId(launch,lionId).gather>.95&&byId(launch+.4,lionId).gather===0);
assert(byId(alarm-.1,firstId).graze>.6&&byId(alarm+.39,firstId).graze<.01);
assert.equal(sample(alarm-.1).warnings.length,0);
const {warnings}=sample(alarm+.4);
assert.equal(closestWarning({warnings},ctx.driver).id,firstId);
assert.deepEqual([warnings[0].x,warnings[0].z],[first.x,first.z]);

// Follow the actual relay. It must terminate at the first animal and
// carry the cue through at least one intermediate observer.
for(const m of herd){
  assert(Number.isFinite(m.noticedAt)&&m.noticedAt<m.fleeAt);
  assert.equal(byId(m.fleeAt-.02,m.id).speed,0);
  assert(distance(m,byId(m.noticedAt+1,m.id))>.5);
  assert(byId(m.fleeAt+2,m.id).speed>8);
  assert(Number.isFinite(m.routeGrade)&&Number.isFinite(m.routeCost));
  if(m.id===firstId)continue;
  const source=byId(0,m.sourceId);
  assert(source.noticedAt<m.noticedAt&&distance(source,m)<=11.3);
}
assert(herd.some(m=>m.sourceId!==firstId&&m.sourceId!==lionId));

// The replacement target has a shorter predicted interception line.
assert.notEqual(originalId,finalId);
assert.equal(sample(switchTime-.001).targetId,originalId);
assert.equal(sample(switchTime).targetId,finalId);
const lion=byId(switchTime,lionId);
const gap=m=>Math.hypot(m.x+.72*m.vx-lion.x,m.z+.72*m.vz-lion.z);
assert(gap(byId(switchTime,finalId))<gap(byId(switchTime,originalId)));
assert.equal(byId(duration,lionId).speed,0);
assert(sample(duration).distance>40);

// Check each step, including the turn, top speed and braking. Reconstruct
// the encounter in a fresh simulation and compare in reverse order.
let margin=Infinity,previous;
const frames=[];
// The first-person turn and look back should never snap on either screen.
const eyes=[.46,1.78].map(aspect=>new PerspectiveCamera(30,aspect));
const eyeState={mode:'zebra',spin:0,tilt:0,zoom:1};
for(let tick=0;tick<=duration*60;tick++){
  const frame=sample(tick/60);
  const {animals}=frame;
  for(const camera of eyes){
    const before=camera.quaternion.clone();
    composeHunt(ctx,camera,camera.aspect,{...eyeState,time:tick/60},hunt,frame);
    if(tick)assert(camera.quaternion.angleTo(before)<.05,'Abrupt zebra view at '+tick);
  }
  margin=Math.min(margin,frame.distance);
  for(const [i,m] of animals.entries()){
    for(const k of ['x','z','angle','step','speed','run','graze','look'])assert(Number.isFinite(m[k]));
    if(previous){
      const a=previous[i];
      assert(distance(a,m)<.25&&Math.abs(m.angle-a.angle)<.07);
      assert(m.step>=a.step&&m.step-a.step<.52);
    }
    for(let j=0;j<i;j++)assert(distance(m,animals[j])>3,'Overlapping animals at '+tick);
  }
  if(tick%15===0)frames.push(frame);
  previous=animals;
}
assert.equal(margin,hunt.margin);
assert(margin>3&&margin<6);
const replay=createHunt(ctx);
for(let i=frames.length-1;i>=0;i--)assert.deepEqual(replay.sample(i/4),frames[i]);
const changed=other=>herd.some(m=>distance(byId(14,m.id),other.sample(14).animals.find(a=>a.id===m.id))>1);
assert(changed(createHunt({...ctx,height:()=>0})),'Elevation must influence escape routes');
assert(changed(createHunt({...ctx,blockedView:null})),'Cover must influence escape routes');
field.dispose();
console.log('Lioness hunt passed with '+herd.length+' zebras, '+frames.length+' reverse checks and '+margin.toFixed(2)+' m clearance');
