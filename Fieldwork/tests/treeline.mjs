// Posed, skinned animals and replay optics must agree even on a seek.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshBasicMaterial,Vector3,Quaternion,PerspectiveCamera} from 'three';
import {loadRelief} from '../../studio/src/reserve.js';
import {newSafari} from '../../studio/src/roam.js';
import {planting} from '../../studio/src/standing-cover.js';
import {weather} from '../../studio/src/conditions.js';
import {startReport,getReport,moveToFrame,reportFrame} from '../../studio/src/radio.js';
import {treelineAttention} from '../../studio/src/treeline-attention.js';
import {leafContact,reachPose} from '../../studio/src/browse.js';
import {newMammal} from '../../studio/src/herds-animals.js';
import {mammal} from '../../studio/src/wildlife.js';

globalThis.__MARA_ASSETS__=Object.fromEntries(['hollows','relief','cover'].map(k=>
  [k,readFileSync('studio/public/land/'+k+'.bin').toString('base64')]));
await loadRelief();
const world=bone=>bone.getWorldPosition(new Vector3());
for(const id of ['browse','spotted','giraffe']){
  const entry=getReport(id),cat=id==='spotted';
  Object.assign(weather,{green:entry.green,rain:false,night:false});
  const ctx=newSafari({...entry,id:'view'},entry.seed,entry.start);
  startReport(ctx,entry,{});
  planting(ctx);
  const actors=()=>entry.actors.map(key=>ctx.creatures.find(a=>a.id===key));
  const rigs=actors().map(a=>(cat?newMammal:mammal)(a.kind,a.phase,new MeshBasicMaterial()));
  const camera=new PerspectiveCamera();
  const sharp=cat?5:id==='browse'?10.5:7;
  function sample(t){
    moveToFrame(ctx,t);
    const shots=[16/9,390/844].map(aspect=>({aspect,...reportFrame(ctx,aspect)}));
    ctx.log.eye=shots[0].eye;
    assert.deepEqual(shots[1].eye,shots[0].eye);
    return actors().map((a,i)=>{
      const rig=rigs[i],{mesh,head}=rig;
      const {angle,size,x,z,browse}=a;
      const r=(cat?.57:.82)*size,dx=r*Math.cos(angle),dz=-r*Math.sin(angle);
      const front=ctx.height(x+dx,z+dz),rear=ctx.height(x-dx,z-dz);
      mesh.position.set(x,a.feet??((front+rear)*.5-.009),z);
      mesh.scale.setScalar(size);
      mesh.rotation.set(0,angle,a.feet!=null?a.tilt:Math.atan((front-rear)/(2*r)),'YXZ');
      if(browse)a.branchContact=leafContact(browse,x,z,angle);
      rig.pose(ctx.animalTime,a.graze,a.stride,a.step,a.look,a.run,a.stalk,a,ctx.height);
      treelineAttention(rig,a,ctx);
      mesh.updateMatrixWorld();
      const q=head.getWorldQuaternion(new Quaternion()).normalize();
      if(browse&&t>=5.45&&t<=6.82){
        const {tree,bend}=browse;
        const point=reachPose(tree,bend),span=point.x*size;
        const shoot=new Vector3(tree.x+tree.c*span,tree.height+point.y*size,tree.z-tree.s*span);
        const tip=mesh.skeleton.getBoneByName('tongue').localToWorld(new Vector3(.223,.027,0));
        assert(tip.distanceTo(shoot)<.003,'Tongue released before the shoot');
      }
      if(id==='giraffe'&&(t===5||t===7)){
        const gaze=new Vector3(1,0,0).applyQuaternion(q);
        const yaw=Math.atan2(-gaze.z,gaze.x)-angle;
        const offset=Math.atan2(Math.sin(yaw),Math.cos(yaw));
        if(t===5)assert(i?Math.abs(offset)<.4:offset>1.6,'The smaller giraffe must react later');
        else assert(i?offset<-.54:offset>1.2,'The pair missed each other');
      }
      if(cat&&t===14.25){
        const [left,,right]=mesh.skeleton.bones.filter(b=>b.name==='paw');
        const reach=p=>mesh.worldToLocal(world(p)).x;
        assert(a.descent>.5&&reach(left)-reach(right)>.15,'Forepaws lost their stagger in flight');
      }
      if((cat&&t>=3&&t<=6)||(browse&&t>=10&&t<=10.8)){
        const look=new Vector3(1,0,0).applyQuaternion(q);
        const toward=new Vector3().copy(ctx.log.eye).sub(world(head));
        assert(look.angleTo(toward)<.105,'Eye contact missed the observer');
      }
      for(const {eye,aspect,zoom,yaw,pitch} of shots){
        camera.position.copy(eye);
        camera.rotation.set(pitch,ctx.driver.angle-yaw,0,'YXZ');
        camera.aspect=aspect;camera.zoom=zoom;camera.fov=56+Math.max(0,1.55-aspect)*25;
        camera.updateProjectionMatrix();camera.updateMatrixWorld();
        const p=world(mesh.skeleton.getBoneByName('blink')).project(camera);
        assert(Math.max(Math.abs(p.x),Math.abs(p.y))<.94,id+' cropped at '+t+' for '+aspect);
      }
      return q;
    });
  }
  const expected=sample(sharp);
  let previous;
  for(let n=0;n<=entry.length*20;n++){
    const t=n/20,next=sample(t);
    if(previous)for(let i=0;i<next.length;i++){
      const speed=next[i].angleTo(previous[i])*20;
      assert(speed<(cat&&t>13?6:2.4),id+' head snapped at '+t);
    }
    previous=next;
  }
  assert.deepEqual(sample(sharp),expected,'A seek changed the posed head');
}
console.log('Giraffe and leopard gaze, feeding, descent, framing and rewind passed.');
