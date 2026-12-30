// The same instant must restore the same wind, airborne soil and grass
// pressure, whether approached by playing, seeking or rewinding.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {windTravel} from '../../studio/src/wind-field.js';
import {hoofDust} from '../../studio/src/hoof-dust.js';
import {contactGrass,groundContact} from '../../studio/src/underfoot.js';
import {makeGazelle} from '../../studio/src/gazelle.js';
import {newMammal} from '../../studio/src/herds-animals.js';
import {leapEvents} from '../../studio/src/leap-events.js';
import {stepMarks} from '../../studio/src/prints.js';
import {loadRelief} from '../../studio/src/reserve.js';
import {newSafari} from '../../studio/src/roam.js';
import {planting} from '../../studio/src/standing-cover.js';
import {weather} from '../../studio/src/conditions.js';
import {startReport,getReport,moveToFrame} from '../../studio/src/radio.js';

const travel=windTravel();
travel.update(-3.1);
const run=travel.value.slice();
assert.equal(run[0],0);
assert(run.every((d,i)=>!i||d>run[i-1]));
travel.update(9);
assert.notDeepEqual(travel.value,run);
travel.update(-3.1);
assert.deepEqual(travel.value,run);

const scene=new T.Group(),dust=hoofDust(scene),mesh=scene.children[0];
const day={hour:12,dust:1,evening:0};
const photo={bank:()=>null,height:()=>0,hunt:{sample:t=>({
  animals:[{x:7*t,z:0,run:t>0?1:0,step:10*t,angle:0,kind:'Zebra'}]
})}};
function frame(t){
  photo.huntTime=t;
  dust.update(t,day,photo,t);
  const count=mesh.geometry.instanceCount;
  const read=name=>mesh.geometry.getAttribute(name).array.slice(0,count*4);
  return [read('plant'),read('kick'),mesh.material.uniforms.windRun.value.slice()];
}
const chase=frame(4.25);
assert(chase[0].length>0);
assert.equal(frame(-1)[0].length,0);
frame(8);
assert.deepEqual(frame(4.25),chase);
// A missed intercept throws soil from the actual point of contact,
// including when the strike falls between two regular dust samples.
photo.hunt.contacts=[{kind:'cut',t:4.037,x:37,z:-2,angle:0},
  {kind:'check',t:4.716,x:42,z:-1,angle:0}];
const miss=frame(4.84);
const contact=(state,x)=>state[0].findIndex((v,i)=>i%4===0&&v===x);
const cut=contact(miss,37),check=contact(miss,42);
assert(cut>=0&&check>cut);
assert(miss[1][cut+1]>0&&miss[1][check]>0,'Soil left the wrong edge of a foot');
assert.equal(contact(frame(4.71),42),-1);
assert.equal(contact(frame(4),37),-1);
assert.equal(contact(frame(7),42),-1);
assert.deepEqual(frame(4.84),miss);
const prior=photo.hunt;
photo.hunt={sample:()=>({animals:[]})};
assert.equal(frame(4.84)[0].length,0,'Reused dust from another recording');
photo.hunt=prior;
assert.deepEqual(frame(4.84),miss);
dust.update(5,{...day,dust:0});
assert.equal(mesh.visible,false);

const shader={uniforms:{},vertexShader:T.ShaderLib.lambert.vertexShader};
contactGrass(shader,{value:0});
const field=shader.uniforms.trampled.value.image.data;
const camera=new T.PerspectiveCamera();
const body=new T.SkinnedMesh();
body.bind(new T.Skeleton([]));
const elephant={species:'Elephant',body,object:body,animal:{speed:3,vx:3,vz:0}};
groundContact(camera,[elephant]);
const running=field.slice();
assert(running.some((v,i)=>i%4===2&&v*2>running[i-1]+10));
elephant.animal.speed=0;
groundContact(camera,[elephant]);
assert.notDeepEqual(field,running);
elephant.animal.speed=3;
groundContact(camera,[elephant]);
assert.deepEqual(field,running);
elephant.animal.rush=1;
groundContact(camera,[elephant]);
assert(field.some((v,i)=>i%4===1&&v>running[i]+50),'Hurrying pads press a deeper trail');
groundContact(camera,[]);
assert(!field.some(Boolean));

// Rebuild the family's actual dry contacts, without a rendered frame
// history. A reverse seek should restore even the fine cloud's texture.
globalThis.__MARA_ASSETS__=Object.fromEntries(['hollows','relief','cover'].map(k=>
  [k,readFileSync('studio/public/land/'+k+'.bin').toString('base64')]));
await loadRelief();
function replay(id){
  const entry=getReport(id);
  weather.green=entry.green;
  const ctx=newSafari({...entry,id:'view'},entry.seed,entry.start);
  planting(ctx);
  startReport(ctx,entry,{});
  return ctx;
}
const ctx=replay('family'),entry=ctx.log.entry;
const marks=stepMarks(scene,ctx,dust);
function family(t){
  ctx.log.sec=t;
  ctx.advance(0,0,0,true,entry.start+t);
  marks.begin();marks.finish();
  dust.update(t,ctx.conditions,null,ctx.animalTime);
  const read=name=>{
    const a=mesh.geometry.getAttribute(name);
    return a.array.slice(0,mesh.geometry.instanceCount*a.itemSize);
  };
  return {plant:read('plant'),pad:read('pad'),kick:read('kick'),wind:mesh.material.uniforms.windRun.value.slice()};
}
const peak=family(8);
// Light soil still lifts at a walk. Only the hurrying calf should leave
// a dense sequence of full-strength puffs, each at a different landing.
function burstSince({pad,plant},t){
  const times=new Set();
  for(let i=0;i<plant.length/4;i++){
    if(!pad[3*i+2]||pad[3*i+1]<=.5||plant[4*i+3]<t)continue;
    assert(pad[3*i]>0&&pad[3*i]<.65,'An adult kicked up a running plume');
    times.add(plant[4*i+3]);
  }
  return times.size;
}
assert(burstSince(peak,5)>=9,'The calf left no airborne trail');
assert(peak.plant.every((v,i)=>i%4!==3||v<=8),'Dust appeared before a landing');
assert.equal(burstSince(family(16),12),0,'Running plumes lingered after the reunion');
assert.equal(burstSince(family(2),0),0);
family(6.33);
assert.deepEqual(family(8),peak);
dust.update(8,{...ctx.conditions,dust:0});
assert.equal(mesh.visible,false);

// During a stot only the takeoff patch should stay pressed. It
// recovers before the next landing, even if we skip the intervening frames.
const herd=replay('gazelle');
const buck=()=>herd.creatures.find(a=>a.id===herd.log.entry.actors[0]);
const rig=makeGazelle(buck().phase,new T.MeshBasicMaterial(),buck().variant);
function pressure(t){
  moveToFrame(herd,t);
  const a=buck(),{mesh,mark}=rig;
  mesh.position.set(a.x,herd.height(a.x,a.z),a.z);
  mesh.scale.setScalar(a.size);mesh.rotation.y=a.angle;
  rig.pose(herd.animalTime,a.graze,a.stride,a.step,a.look,a.run,a.stalk,a);
  camera.position.copy(mesh.position);
  groundContact(camera,[{body:mark,object:mark,animal:a,species:a.kind}],null,1,0,null,'gazelle');
}
function spring(t){
  pressure(t);
  const bones=rig.mesh.skeleton.bones;
  return {height:bones[0].getWorldPosition(new T.Vector3()).y-rig.mesh.position.y,
    feet:bones.filter(b=>b.name==='pastern').map(b=>b.getWorldPosition(new T.Vector3()))};
}
const upright=spring(5.85),loaded=spring(6.02);
assert(upright.height-loaded.height>.045&&upright.height-loaded.height<.058,'Missing the weight shift before the first stot');
assert.equal(loaded.feet.length,4);
let gaze;
for(let i=0;i<=12;i++){
  const t=5.86+i/48;
  const s=spring(t);
  const q=rig.head.getWorldQuaternion(new T.Quaternion()).normalize();
  if(gaze)assert(q.angleTo(gaze)<8/48,'The head snapped to the escape route');
  gaze=q;
  if(t<5.97)continue; // The pivot finishes just before the weight settles.
  assert.equal(buck().lift,0);
  s.feet.forEach((p,i)=>assert(Math.hypot(p.x-loaded.feet[i].x,p.z-loaded.feet[i].z)<.002,'Hoof slid before takeoff'));
}
spring(6.42);
assert(buck().lift>.51);
assert.deepEqual(spring(6.02),loaded);
pressure(6.84);
assert(field.some((v,i)=>i%4===1&&v>175),'No grass bent on landing');
const pressed=field.slice();
pressure(6.26);
assert(field.some((v,i)=>i%4===1&&v>30)&&!field.some((v,i)=>i%4===0&&v),'Takeoff left a moving contact shadow');
pressure(6.41);
assert(!field.some(Boolean),'Airborne hooves pressed the grass');
pressure(6.84);
assert.deepEqual(field,pressed);

const tree=replay('spotted'),leaps=leapEvents(scene,tree,dust);
function landing(t){
  const dt=t-tree.log.sec;
  moveToFrame(tree,t);
  leaps.begin();
  const cat=tree.creatures.find(a=>a.id===tree.log.entry.actors[0]);
  leaps.near(cat,tree.animalTime,dt,t,12);
  dust.update(t,tree.conditions,null,tree.animalTime);
  return mesh.geometry.getAttribute('plant').array.slice(0,4*mesh.geometry.instanceCount);
}
const soil=landing(14.92);
assert.equal(soil.length,16,'Expected a small disturbance under each leopard paw');
assert.equal(tree.pawHits.length,0,'Scrubbing replayed a sound');
assert.deepEqual(landing(14.92),soil);
assert.equal(landing(14.52).length,0);
const frontMarks=soil.slice(0,8);
assert.deepEqual(landing(14.58),frontMarks);
assert.equal(tree.pawHits[0]?.sound,'pad');
const cat=tree.creatures.find(a=>a.id===tree.log.entry.actors[0]);
const leopard=newMammal(cat.kind,cat.phase,new T.MeshBasicMaterial());
function catContact(rear){
  const a=tree.creatures.find(a=>a.id===tree.log.entry.actors[0]),{mesh}=leopard;
  const {x,z,angle,size}=a,w=.57*size,dx=w*Math.cos(angle),dz=-w*Math.sin(angle);
  const high=tree.height(x+dx,z+dz),low=tree.height(x-dx,z-dz);
  mesh.position.set(x,a.feet??(high+low)*.5-.009,z);
  mesh.scale.setScalar(size);mesh.rotation.set(0,angle,a.feet!=null?a.tilt:Math.atan((high-low)/(2*w)),'YXZ');
  leopard.pose(tree.animalTime,a.graze,a.stride,a.step,a.look,a.run,a.stalk,a,tree.height);
  const paws=mesh.skeleton.bones.filter(b=>b.name==='paw');
  assert.equal(paws.length,4);
  paws.forEach((b,i)=>{
    const p=b.localToWorld(new T.Vector3(0,-.059,0)),h=p.y-tree.height(p.x,p.z);
    if(!rear&&i%2)return assert(h>.001,'Rear paws reached the ground too early');
    assert(Math.abs(h)<.016,'Paw missed the ground');
    const marks=rear?soil:frontMarks;
    assert(marks.some((x,j)=>j%4===0&&Math.hypot(x-p.x,marks[j+2]-p.z)<.01),'Soil moved away from a landing paw');
  });
  return mesh.skeleton.bones[0].getWorldPosition(new T.Vector3());
}
const first=catContact(false);
for(const t of [14.62,14.665]){
  assert.deepEqual(landing(t),frontMarks);
  catContact(false);
}
assert.deepEqual(landing(14.688),soil);
const settled=catContact(true);
assert(first.y-settled.y>.18&&Math.hypot(settled.x-first.x,settled.z-first.z)>.15,'Body stopped at forepaw contact');
assert.deepEqual(landing(14.63),frontMarks);
assert.deepEqual(landing(14.92),soil);
console.log('Wind, dust replay and grass recovery passed');
