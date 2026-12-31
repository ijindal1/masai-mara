// Use the articulated paws, independently of the screen or the coat.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshBasicMaterial,PerspectiveCamera,Vector3} from 'three';
import {loadRelief} from '../../studio/src/reserve.js';
import {newSafari} from '../../studio/src/roam.js';
import {planting} from '../../studio/src/standing-cover.js';
import {weather} from '../../studio/src/conditions.js';
import {startReport,getReport,moveToFrame,reportFrame} from '../../studio/src/radio.js';
import {newMammal} from '../../studio/src/herds-animals.js';
import {support} from '../../studio/src/pasture-loop.js';
import {contactTime} from '../../studio/src/feline.js';

globalThis.__MARA_ASSETS__=Object.fromEntries(['hollows','relief','cover'].map(k=>
  [k,readFileSync('studio/public/land/'+k+'.bin').toString('base64')]));
await loadRelief();
const entry=getReport('lion');
Object.assign(weather,{green:entry.green,rain:false,night:false});
const ctx=newSafari({...entry,id:'view'},entry.seed,entry.start);
startReport(ctx,entry,{});
planting(ctx);
const {mesh,head,pose}=newMammal('Lion',1.1,new MeshBasicMaterial(),true);
const paws=mesh.skeleton.bones.filter(b=>b.name==='paw');
assert.equal(paws.length,4);
const placement=paws.map(()=>({count:0}));
const views=[16/9,390/844,844/390].map(aspect=>new PerspectiveCamera(56+Math.max(0,1.55-aspect)*25,aspect,.056,15400));
let last,moment;
function sample(t){
  moveToFrame(ctx,t);
  const a=ctx.creatures.find(c=>c.id===entry.actors[0]);
  assert(a.variant&&!a.young);
  const {angle,size,x,z}=a,w=.57*size,dx=w*Math.cos(angle),dz=-w*Math.sin(angle);
  const front=ctx.height(x+dx,z+dz),rear=ctx.height(x-dx,z-dz);
  mesh.position.set(x,(front+rear)*.5-.009,z);
  mesh.scale.setScalar(size);
  mesh.rotation.set(0,angle,Math.atan((front-rear)/(2*w)),'YXZ');
  pose(ctx.animalTime,a.graze,a.stride,a.step,a.look,a.run,a.stalk,a,ctx.height);
  mesh.updateMatrixWorld();
  const nose=head.localToWorld(new Vector3(.588,.085,0));
  const pads=paws.map(p=>p.localToWorld(new Vector3(.015,-.05,0)));
  return {nose,pads,progress:a.rising.progress,rest:a.rest};
}
for(let frame=0;frame<=entry.length*48;frame++){
  const t=frame/48;
  const shot=sample(t),{nose,pads,progress,rest}=shot;
  if(!frame)assert(rest>.95);
  if(t>5)assert.equal(rest,0);
  if(t===3.25)moment=shot;
  if(last)assert(nose.distanceTo(last)<.039,'Head jumped at '+t);
  last=nose;
  for(const camera of views){
    const view=reportFrame(ctx,camera.aspect);
    camera.position.copy(view.eye);
    camera.rotation.set(view.pitch,ctx.driver.angle-view.yaw,0,'YXZ');
    camera.zoom=view.zoom;camera.updateProjectionMatrix();camera.updateMatrixWorld();
    const p=nose.clone().project(camera);
    assert(Math.abs(p.x)<.72&&Math.abs(p.y)<.61&&p.z<1,'Muzzle lost at '+t);
  }
  for(const [k,point] of pads.entries()){
    const foot=placement[k],fore=k%2===0,side=k<2?-1:1;
    const h=point.y-ctx.height(point.x,point.z);
    assert(h>-.018&&h<.18,'Paw outside its reach at '+t);
    if(t<=4.85)continue;
    const {u}=support({progress,steps:Infinity},fore,side,contactTime(fore,0),-.234*2*Math.PI);
    if(u===0||u===1){
      if(!foot.anchor){foot.anchor=point;foot.count++}
      const p=foot.anchor;
      assert(Math.hypot(point.x-p.x,point.z-p.z)<.012,'Planted paw slid at '+t);
      foot.last=t;
    }else assert(t-foot.last<.93,'Paw suspended at '+t);
    if(u!==0&&u!==1)foot.anchor=null;
  }
}
for(const foot of placement)assert(foot.count>=6);
assert.deepEqual(sample(3.25),moment,'Rewinding changed the rise');
console.log('Lion wake-up, foot placement, camera framing and rewind passed.');
