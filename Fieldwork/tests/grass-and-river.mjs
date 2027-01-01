import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadRelief,dist} from '../../studio/src/reserve.js';
import {newSafari} from '../../studio/src/roam.js';
import {weather} from '../../studio/src/conditions.js';
import {startReport,getReport,moveToFrame} from '../../studio/src/radio.js';
import {Vector3,MeshBasicMaterial} from 'three';
import {newMammal} from '../../studio/src/herds-animals.js';
import {makeGazelle} from '../../studio/src/gazelle.js';
import {surfacing} from '../../studio/src/surfacing.js';
import {wildlifeCues} from '../../studio/src/wildlife-cues.js';

globalThis.__MARA_ASSETS__=Object.fromEntries(['hollows','relief','cover'].map(k=>
  [k,readFileSync('studio/public/land/'+k+'.bin').toString('base64')]));
await loadRelief();
function replay(id,length){
  const entry={...getReport(id),length};
  Object.assign(weather,{green:entry.green,rain:false,night:false});
  const ctx=newSafari({...entry,id:'view'},entry.seed,entry.start);
  startReport(ctx,entry,{});
  return t=>{
    moveToFrame(ctx,t);
    return entry.actors.map(key=>ctx.creatures.find(a=>a.id===key));
  };
}

// Extend the observation past the end of the shot to see the herd set off again.
const gazelles=replay('gazelle',25);
const waiting=gazelles(10);
assert(gazelles(4)[0].listen>.9);
let previous=gazelles(6);
for(let frame=6*24+1;frame<=15*24;frame++){
  const t=frame/24,pair=gazelles(t);
  for(const [i,a] of pair.entries()){
    const b=previous[i];
    assert(a.launches>=b.launches&&a.landings>=b.landings);
    assert.equal(a.launches-a.landings,a.lift>0?1:0,'Landing and flight disagreed');
    if(a.landings>b.landings)assert(a.speed>3,'Stopped mid-bound');
    if(t>=7.75){
      assert.equal(a.landings,2);
      assert.equal(a.lift,0);
      assert(Math.abs(a.speed-b.speed)*24<4,'Abrupt change in pace after landing');
      assert(Math.abs(dist(a,b)-(a.speed+b.speed)/(2*24))<.001,'Gazelle slid or jumped ahead');
    }
    if(t>=9.75&&t<=11.75){
      assert(a.still>.9&&a.speed===0&&a.stride===0);
      assert.equal(dist(a,waiting[i]),0,'Moved during the watchful pause');
    }
    if(t===15)assert(a.speed>1&&dist(a,waiting[i])>3,'Failed to set off again');
  }
  previous=pair;
}
for(const a of gazelles(25))assert(a.speed===0&&a.landings===2);
assert.deepEqual(gazelles(10),waiting,'Seeking changed the resting pose');

// A final half-step under the buck comes after the doe has gathered
// her forefeet. Sample the posed joints so sliding cannot be hidden
// behind a smooth body path, a stationary root or the grass.
const pair=gazelles(8.55),startTime=getReport('gazelle').start;
const gazelleRigs=pair.map(a=>makeGazelle(a.phase,new MeshBasicMaterial(),a.variant));
function toes(t,i=0){
  const a=gazelles(t)[i],{mesh,pose,legs}=gazelleRigs[i];
  pose(startTime+t,a.graze,a.stride,a.step,a.look,a.run,0,a);
  mesh.position.set(a.x,0,a.z);
  mesh.rotation.y=a.angle;
  mesh.scale.setScalar(a.size);
  mesh.updateMatrixWorld();
  return legs.map(({foot})=>foot.getWorldPosition(new Vector3()));
}
const planted=toes(8.7),standing=toes(9.7);
for(const t of [8.8,8.95,9.1,9.2,9.29]){
  const feet=toes(t);
  assert(feet[1].distanceTo(planted[1])<.002,'Buck slid on its extended forefoot');
  if(t<9)assert(feet[3].distanceTo(planted[3])<.002,'Buck dragged the resting hind hoof');
}
const gather=toes(9.44);
assert(gather[1].y-standing[1].y>.044&&planted[1].distanceTo(standing[1])>.1);
assert(gather[0].distanceTo(standing[0])<.002&&gather[2].distanceTo(standing[2])<.002);
assert(toes(9.15)[3].y-standing[3].y>.038,'Missing hind leg swing');
assert(toes(9.44,1)[1].distanceTo(toes(9.7,1)[1])<.002,'Doe matched the buck’s last step');
assert.deepEqual(toes(9.44),gather,'Seeking changed the supporting diagonal');

// Compare the breath with the same water level, swell and call but no blow.
const pod=replay('pod',15),start=getReport('pod').start;
const calls=pod(5).map(a=>5-a.blow);
assert(calls[1]>calls[0]+2.34,'The second hippo answered before the first finished');
for(const [i,at] of calls.entries()){
  const below=pod(at-1.4)[i];
  assert(below.waterborne&&below.submerge>.95&&below.call<0);
  // Sample the deformed skin at the waterline. A rising head should
  // break the surface before the back, even on the smaller responder.
  const t=at-.74,a=pod(t)[i];
  const {mesh,pose}=newMammal('Hippo',a.phase,new MeshBasicMaterial(),a.variant,false);
  const s=a.surfacing=surfacing(a,start+t);
  a.inWater=1;
  mesh.position.set(0,.025-s.immersion*a.size,0);
  mesh.scale.setScalar(a.size);
  pose(start+t,0,a.stride,a.step,a.look,a.run,0,a);
  mesh.updateMatrixWorld();
  const point=new Vector3();
  let face=-Infinity,back=-Infinity;
  for(let v=0;v<mesh.geometry.attributes.position.count;v++){
    mesh.getVertexPosition(v,point).applyMatrix4(mesh.matrixWorld);
    if(point.x<.85*a.size)back=Math.max(back,point.y);
    else face=Math.max(face,point.y);
  }
  assert(face>.005&&back<-.01&&s.reach>.95,'Hippo surfaced flat or back first');
  const lids=mesh.skeleton.bones.filter(b=>b.name==='lid');
  const aperture=()=>lids.map(lid=>lid.scale.y);
  assert.equal(lids.length,2);
  const closed=aperture();
  assert(closed.every(y=>y>.1&&y<.16),'Open eyes before emerging');
  let opened=false;
  for(const offset of [0,.65,1.3]){
    const t=at+offset,a=pod(t)[i];
    const response=surfacing(a,start+t),base=surfacing({...a,blow:undefined},start+t);
    assert(a.submerge===0&&Math.abs(a.blow-offset)<1e-6);
    pose(start+t,0,a.stride,a.step,a.look,a.run,0,{...a,inWater:1,surfacing:response});
    if(aperture().every(y=>y>.9&&y<=1))opened=true;
    if(offset===0){
      assert(response.breath>.95&&response.ear>.95);
      assert(response.immersion<base.immersion-.1&&response.tilt>base.tilt+.05,'Muzzle failed to lift');
    }else if(offset===.65){
      assert(Math.abs(a.call-offset)<1e-6);
      assert(response.immersion>base.immersion&&response.tilt<base.tilt,'Missed the settling motion');
    }else assert.deepEqual(response,base,'Breath altered the next call');
  }
  assert(opened,'Eyes stayed shut after surfacing');
  pose(start+t,0,a.stride,a.step,a.look,a.run,0,a);
  assert.deepEqual(aperture(),closed,'Seeking changed the eyelids');
}

// Check the first frame crossing each cue, including exact frame boundaries.
const beats={
  cubs:[2.02,5.49,5.72,7.79,8.23,9.78,11.32,13.46],stripes:[.94,1.68,4.45,6.17,10.31,11.14],
  browse:[5.16,6.88,7.69,10.62],giraffe:[4.12,6.31],spotted:[1.5,4.2,9.42,12.97,14.7],
  gazelle:[3.32,5.84,8.88,10.08],hunt:[3.5,13.064,13.221,13.784,14.378],passage:[1.87]
};
for(const [id,times] of Object.entries(beats))for(const fps of [12,24,30,48,60,120]){
  const entry=getReport(id),creatures=(entry?.actors??['leader']).map(id=>({id}));
  const view={creatures,log:entry&&{entry,sec:0},animalTime:100};
  if(id==='hunt')view.hunt={lionId:creatures[0].id,alarm:104.23,
    contacts:['cut','push','check','brace'].map((kind,i)=>({
      kind,id:creatures[i<2?1:0].id,t:100+[13.064,13.221,13.784,14.158][i],x:i,z:-1
    }))};
  if(id==='passage')view.passage={leader:'leader',age:-5};
  const dt=1/fps,heard=[];
  for(let n=1;n<=(entry?.length??4)*fps;n++){
    if(view.log)view.log.sec+=dt;
    if(view.passage)view.passage.age+=dt;
    view.animalTime+=dt;
    wildlifeCues(view,dt,(a,make)=>{
      assert(a&&typeof make==='function','Cue missing actor or sound');
      heard.push(n);
    });
    wildlifeCues(view,0,()=>assert.fail(id+' sound repeated while paused'));
  }
  assert.deepEqual(heard,times.map(t=>Math.ceil(t*fps-1e-7)),id+' cue frames at '+fps+' fps');
}
console.log('Gazelle landings and restart, hippo breath and reply, wildlife sound crossings and pauses passed.');
