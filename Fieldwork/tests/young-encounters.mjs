// Test the replayed positions and the actual posed heads and feet.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group,MeshBasicMaterial,Vector3} from 'three';
import {stepMarks,footShade} from '../../studio/src/prints.js';
import {fieldMix} from '../../studio/src/field-listener.js';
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
    mammal('Zebra',a.phase,new MeshBasicMaterial(),a.young));
  const feet=rigs.map(({mesh})=>mesh.skeleton.bones.filter(b=>b.name===(cats?'paw':'pastern')));
  const planted=new Map();
  function checkSteps(a,i,t){
    if(!a.track||(cats&&a.speed===0)){for(const f of feet[i])planted.delete(f);return}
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
    const shadows=actors().map((animal,i)=>{
      function contacts(){
        const points=[];
        footShade(rigs[i],animal,ctx.height,{add:(...args)=>points.push(args)},
          Math.cos(animal.angle),-Math.sin(animal.angle),0,1);
        for(const contact of points){
          assert(contact.every(Number.isFinite));
          assert.equal(contact[1],ctx.height(contact[0],contact[2]));
          assert(contact[8]>0&&contact[8]<=.684);
        }
        return points;
      }
      const points=contacts();
      assert(points.length<=4);
      if(t===5.5){
        assert(points.length>0,'Missing contact shadows');
        const mesh=rigs[i].mesh,y=mesh.position.y;
        mesh.position.y+=.85*animal.size;
        assert.deepEqual(contacts(),[],'A lifted animal left a contact shadow');
        mesh.position.y=y;
      }
      return points;
    });
    const frame=reportFrame(ctx,16/9);
    if(cats){
      assert.equal(a.variant,false,'A different adult appeared');
      const foot=feet[1][2].getWorldPosition(new Vector3());
      if(t===5.5||t===8){
        assert(foot.y-ctx.height(foot.x,foot.z)>.13,'The paw missed its tap');
        const pad=feet[1][2].localToWorld(new Vector3(.051,-.059,0));
        assert(!shadows[1].some(([x,,z])=>Math.hypot(x-pad.x,z-pad.z)<.001),'Contact remained under a raised paw');
      }
      if(t>=9.5&&t<=10.1){
        const separation=positions[0].distanceTo(positions[1]);
        assert(separation>.04&&separation<.15,'The muzzles crossed or missed the greeting');
      }
      if(t>=15.5)assert(a.rest===1&&b.rest===1,'The pair failed to settle');
    }else{
      if(t===1.7)assert(a.listen>.7&&a.graze<.05&&a.speed===0&&a.angle>1.98,'The mare should listen before moving');
      if(t===2.5)assert(a.speed>.4&&b.speed===0,'The mare should act on the sound promptly');
      if(t===4)assert(a.speed>1&&b.graze>.7&&b.speed===0,'The foal must keep feeding as the mare crosses');
      if(t===6.5)assert(a.speed===0&&a.angle<1.54&&b.graze<.1&&b.speed===0,'The mare must turn into cover before the foal steps');
      if(t===8.5)assert(positions[0].y-positions[1].y>.33,'The foal must clear the mare’s chin before she reaches down');
      if(t===9.5)assert(a.speed===0&&b.speed>.5,'The foal should follow independently');
      if(t>=10.6&&t<=11.7){
        // Measure the mare's outer lip against the posed foal in world space.
        const lip=rigs[0].head.localToWorld(new Vector3(.517,-.282,-.066));
        const {mesh}=rigs[1],point=new Vector3();
        const jaw=mesh.skeleton.bones.find(b=>b.name==='jaw');
        if(t>=11.2&&t<=11.5)assert(jaw.rotation.z>.08,'The foal opened its mouth during the cheek brush');
        let gap=Infinity;
        for(let i=0;i<mesh.geometry.attributes.position.count;i++){
          mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld);
          gap=Math.min(gap,point.distanceTo(lip));
        }
        assert(gap>.007&&gap<.055,'The mare missed or crossed the foal’s cheek');
        if(t>=11.2&&t<=11.5)assert(gap<.034,'The foal should lean into the greeting');
      }
      if(t>=12){
        const gap=Math.hypot(a.x-b.x,a.z-b.z);
        assert(gap>1.3&&gap<2.1,'The pair must finish together');
        assert(Math.hypot(a.x-frame.eye.x,a.z-frame.eye.z)<Math.hypot(b.x-frame.eye.x,b.z-frame.eye.z));
      }
    }
    return {positions,frame,shadows};
  }
  const key=sample(9.5);
  const marks=stepMarks(new Group(),ctx,{emit(){}}),heard=[[],[]];
  for(let n=0;n<=entry.length*10;n++){
    const t=n/10,{frame}=sample(t);
    ctx.log.eye=frame.eye;
    const ear=fieldMix(ctx).ear;
    assert.equal(ear.x,frame.eye.x);
    assert.equal(ear.z,frame.eye.z);
    marks.begin();
    actors().forEach((a,i)=>{
      if(!a.track)return;
      const driver=ctx.driver,range=Math.hypot(driver.x-a.x,driver.z-a.z);
      ctx.impacts=[];
      marks.step(rigs[i],a,driver,t,.1,a.angle,range);
      for(const hit of ctx.impacts){
        const d=Math.hypot(driver.x+hit.dx-ear.x,driver.z+hit.dz-ear.z);
        assert(Math.abs(hit.range-d)<.001&&d<14&&hit.volume>0,'Impact misplaced in the long lens');
        heard[i].push(t);
      }
    });
    marks.finish();
  }
  if(!cats){
    assert.deepEqual(heard.map(steps=>steps.length),[16,8]);
    assert(heard[0].at(-1)>=6.3&&heard[1].at(-1)>=10.8,'Last steps were lost as the pair slowed');
  }else assert(heard[1].length>6,'Cub approach was silent');
  assert.deepEqual(sample(9.5),key,'Seeking changed the pose');
}
console.log('Cub approach, paw lifts, greeting, mare and foal timing and replay passed.');
