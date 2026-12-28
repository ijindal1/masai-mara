// Test the replayed positions and the actual posed heads and feet.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshBasicMaterial,Vector3} from 'three';
import {loadRelief} from '../../studio/src/reserve.js';
import {newSafari} from '../../studio/src/roam.js';
import {planting} from '../../studio/src/standing-cover.js';
import {weather} from '../../studio/src/conditions.js';
import {startReport,getReport,moveToFrame,reportFrame} from '../../studio/src/radio.js';
import {newMammal} from '../../studio/src/herds-animals.js';
import {support} from '../../studio/src/pasture-loop.js';
import {contactTime} from '../../studio/src/feline.js';
import {mammal,hoofLead} from '../../studio/src/wildlife.js';
globalThis.__MARA_ASSETS__=Object.fromEntries(['hollows','relief','cover'].map(k=>
 [k,readFileSync('studio/public/land/'+k+'.bin').toString('base64')]));
await loadRelief();
for(const id of ['cubs','stripes']){
  const cats=id==='cubs',entry=getReport(id);
  Object.assign(weather,{green:entry.green,rain:false,night:false});
  const ctx=newSafari({...entry,id:'view'},entry.seed,entry.start);
  startReport(ctx,entry,{});
  planting(ctx);
  const actors=()=>entry.actors.map(id=>ctx.creatures.find(a=>a.id===id));
  const rigs=actors().map(a=>cats?newMammal('Lion',a.phase,new MeshBasicMaterial(),a.variant,a.young):
    mammal('Zebra',a.phase,new MeshBasicMaterial()));
  const feet=rigs.map(({mesh})=>mesh.skeleton.bones.filter(b=>b.name===(cats?'paw':'pastern')));
  const planted=new Map();
  function checkSteps(a,i,t){
    if(!a.track||a.speed===0){for(const f of feet[i])planted.delete(f);return}
    for(const [k,foot] of feet[i].entries()){
      const front=cats?k%2===0:k>=2,side=cats?k<2?-1:1:k%2===0?-1:1;
      const duty=cats?contactTime(front,0):.57,phase=cats?-.234*2*Math.PI:hoofLead('Zebra');
      const {u}=support(a.track,front,side,duty,phase);
      if(u>0&&u<1){planted.delete(foot);continue}
      const p=foot.getWorldPosition(new Vector3()),last=planted.get(foot);
      if(last&&Math.abs(t-last.t-.1)<1e-5)assert(p.distanceTo(last.p)<.002,'A supporting foot slipped');
      planted.set(foot,{p,t});
    }
  }
  function sample(t){
    moveToFrame(ctx,t);
    const [a,b]=actors();
    const positions=[a,b].map((animal,i)=>{
      const {mesh,pose,head}=rigs[i];
      const {angle,size,x,z}=animal;
      const w=.57*size,dx=w*Math.cos(angle),dz=-w*Math.sin(angle);
      const front=ctx.height(x+dx,z+dz),rear=ctx.height(x-dx,z-dz);
      mesh.position.set(x,(front+rear)*.5-.009,z);
      mesh.scale.setScalar(size);
      mesh.rotation.set(0,angle,Math.atan((front-rear)/(2*w)),'YXZ');
      pose(ctx.animalTime,animal.graze,animal.stride,animal.step,animal.look,animal.run,animal.stalk,animal,ctx.height);
      mesh.updateMatrixWorld();
      checkSteps(animal,i,t);
      return head.localToWorld(cats?new Vector3(.595,.08,0):new Vector3(.4,-.3,0));
    });
    const frame=reportFrame(ctx,16/9);
    if(cats){
      assert.equal(a.variant,false,'A different adult appeared');
      const foot=feet[1][2].getWorldPosition(new Vector3());
      if(t===5.5||t===8)assert(foot.y-ctx.height(foot.x,foot.z)>.13,'The paw missed its tap');
      if(t>=9.5&&t<=10.1){
        const separation=positions[0].distanceTo(positions[1]);
        assert(separation>.04&&separation<.15,'The muzzles crossed or missed the greeting');
      }
      if(t>=15.5)assert(a.rest===1&&b.rest===1,'The pair failed to settle');
    }else{
      if(t===4)assert(a.listen>.7&&b.graze>.7,'The foal must keep feeding when the mare looks up');
      if(t===6)assert(a.speed>1&&b.speed===0,'The adult should move first');
      if(t===10.5)assert(a.speed===0&&b.speed>.5,'The foal should follow independently');
      if(t>=12){
        const gap=Math.hypot(a.x-b.x,a.z-b.z);
        assert(gap>1.3&&gap<2.1,'The pair must finish together');
        assert(Math.hypot(a.x-frame.eye.x,a.z-frame.eye.z)<Math.hypot(b.x-frame.eye.x,b.z-frame.eye.z));
      }
    }
    return {positions,frame};
  }
  const key=sample(9.5);
  for(let i=0;i<=entry.length*10;i++)sample(i/10);
  assert.deepEqual(sample(9.5),key,'Seeking changed the pose');
}
console.log('Cub approach, paw lifts, greeting, mare and foal timing and replay passed.');
