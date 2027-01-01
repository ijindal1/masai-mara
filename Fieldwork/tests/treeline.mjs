// Posed, skinned animals and replay optics must agree even on a seek.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group,MeshBasicMaterial,Vector3,Quaternion,PerspectiveCamera} from 'three';
import {loadRelief} from '../../studio/src/reserve.js';
import {newSafari} from '../../studio/src/roam.js';
import {planting} from '../../studio/src/standing-cover.js';
import {weather} from '../../studio/src/conditions.js';
import {startReport,getReport,moveToFrame,reportFrame} from '../../studio/src/radio.js';
import {treelineAttention} from '../../studio/src/treeline-attention.js';
import {leafContact,reachPose} from '../../studio/src/browse.js';
import {feedingGrove} from '../../studio/src/feeding-grove.js';
import {support} from '../../studio/src/pasture-loop.js';
import {newMammal} from '../../studio/src/herds-animals.js';
import {hoofLead,mammal} from '../../studio/src/wildlife.js';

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
        if(cat&&t<=2.55){
          const paws=mesh.skeleton.bones.filter(b=>b.name==='paw');
          for(const paw of [paws[0],paws[2]]){
            const wrist=world(paw).project(camera);
            assert(Math.max(Math.abs(wrist.x),Math.abs(wrist.y))<.93,'Opening lost the hanging paws');
          }
        }
        const p=world(mesh.skeleton.getBoneByName('blink')).project(camera);
        assert(Math.max(Math.abs(p.x),Math.abs(p.y))<.94,id+' cropped at '+t+' for '+aspect);
      }
      return q;
    });
  }
  const expected=sample(sharp);
  const feet=rigs[0].mesh.skeleton.bones.filter(b=>b.name==='pastern');
  const planted=new Map();
  let previous,apart,steps=0;
  for(let n=0;n<=entry.length*20;n++){
    const t=n/20,next=sample(t);
    if(id==='giraffe'){
      const [lead,other]=actors(),gap=Math.hypot(lead.x-other.x,lead.z-other.z);
      if(t===6)apart=gap;
      if(t===8)assert(lead.speed<other.speed-.4,'Leader never eased her pace');
      if(t===11)assert(gap<apart-1&&Math.abs(lead.speed-other.speed)<.06,'Pair failed to close and match pace');
      for(const foot of feet){
        const hip=foot.parent.parent,front=hip.name==='shoulder';
        const {u}=support(lead.track,front,Math.sign(hip.position.z),front?.707:.658,hoofLead('Giraffe'));
        if(u>0&&u<1){planted.delete(foot);continue}
        if(!planted.has(foot)){planted.set(foot,world(foot));steps++}
        assert(world(foot).distanceTo(planted.get(foot))<.003,'A planted hoof slid at '+t);
      }
    }
    if(previous)for(let i=0;i<next.length;i++){
      const speed=next[i].angleTo(previous[i])*20;
      assert(speed<(cat&&t>13?6:2.4),id+' head snapped at '+t);
    }
    previous=next;
  }
  assert.deepEqual(sample(sharp),expected,'A seek changed the posed head');
  if(id==='browse'){
    const root=new Group(),mat=new MeshBasicMaterial();
    const grove=feedingGrove(root,ctx,{wood:mat,leaves:mat});
    function leaves(t){
      sample(t);
      grove.update(ctx.driver.x,ctx.driver.z);
      const bud=root.getObjectByName('Tender leaves');
      assert(bud.children[0].geometry.index.count>0);
      if(!bud.visible)return null;
      const shoot=bud.parent.getObjectByName('Low shoot').localToWorld(new Vector3(-1.14,-.19,0));
      const tip=rigs[0].mesh.skeleton.getBoneByName('tongue').localToWorld(new Vector3(.223,.027,0));
      const at=world(bud);
      assert(at.distanceTo(tip)<.003,'The leaves slipped off the tongue');
      if(t<6.87)assert(at.distanceTo(shoot)<.001,'The leaves detached before the tug');
      else assert(at.distanceTo(shoot)>.08,'The twig did not spring clear');
      return bud.matrixWorld.toArray();
    }
    const bite=leaves(7.08);
    assert(bite&&leaves(7.18));
    assert.equal(leaves(7.4),null);
    assert.equal(leaves(14.8),null,'Same leaves grew back');
    assert(leaves(6.81)&&leaves(5.5));
    assert.deepEqual(leaves(7.08),bite);
    grove.dispose();
  }
  if(id==='giraffe'){
    assert(feet.length===4&&steps>24);
    const pose=feet.map(world);
    sample(12.5);sample(3.75);sample(sharp);
    assert.deepEqual(feet.map(world),pose,'A seek moved a planted hoof');
    const reply=t=>{
      sample(t);
      const {skeleton}=rigs[1].mesh,ear=skeleton.getBoneByName('ear');
      const eye=world(skeleton.getBoneByName('blink'));
      return {tip:ear.localToWorld(new Vector3(-.169,.117,-.247)).y-eye.y,
        muzzle:world(skeleton.getBoneByName('tongue')).y-eye.y};
    };
    const listen=reply(6.45),answer=reply(6.95);
    assert(listen.tip>answer.tip+.12&&answer.muzzle>listen.muzzle+.16,'The ear should lead a visible lift of the chin');
    assert(reply(7.9).muzzle<answer.muzzle-.1,'The chin stayed up after the reply');
    // Measure the visible heads, including ears and horns, rather than
    // estimating separation from the distance between the two bodies.
    function silhouette({mesh,head}){
      const bone=mesh.geometry.attributes.skinIndex,v=new Vector3();
      let left=Infinity,right=-Infinity;
      for(let i=0;i<bone.count;i++){
        const b=mesh.skeleton.bones[bone.getX(i)];
        if(b!==head&&b.parent!==head)continue;
        const x=mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld).project(camera).x;
        left=Math.min(left,x);right=Math.max(right,x);
      }
      return {left,right};
    }
    for(const t of [15,15.25,15.5,15.75,16]){
      sample(t);
      const [lead,follower]=rigs.map(silhouette);
      assert(follower.left-lead.right>.5*(follower.right-follower.left),'Faces overlapped at '+t);
    }
  }
}
console.log('Giraffe and leopard gaze, feeding, descent, framing and rewind passed.');
