// Exercise the two posed skeletons together, including both drawing orders.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshBasicMaterial,Vector3} from 'three';
import {loadRelief} from '../../studio/src/reserve.js';
import {newSafari} from '../../studio/src/roam.js';
import {planting} from '../../studio/src/standing-cover.js';
import {weather} from '../../studio/src/conditions.js';
import {startReport,getReport,moveToFrame} from '../../studio/src/radio.js';
import {newMammal} from '../../studio/src/herds-animals.js';
import {greetCub} from '../../studio/src/cub-contact.js';
globalThis.__MARA_ASSETS__=Object.fromEntries(['hollows','relief','cover'].map(k=>
 [k,readFileSync('studio/public/land/'+k+'.bin').toString('base64')]));
await loadRelief();
const entry=getReport('cubs');
Object.assign(weather,{green:entry.green,rain:false,night:false});
const ctx=newSafari({...entry,id:'view'},entry.seed,entry.start);
startReport(ctx,entry,{});
planting(ctx);
const actors=()=>entry.actors.map(id=>ctx.creatures.find(a=>a.id===id));
const rigs=actors().map(a=>newMammal('Lion',a.phase,new MeshBasicMaterial(),a.variant,a.young));
const [mother,cub]=rigs;
const paw=cub.mesh.skeleton.bones.filter(b=>b.name==='paw')[2];
const knees=cub.mesh.skeleton.bones.filter(b=>b.name==='stifle');

function sample(t,reverse=false){
  moveToFrame(ctx,t);
  const pair=actors();
  for(const i of reverse?[1,0]:[0,1]){
    const animal=pair[i],{mesh,pose}=rigs[i];
    const {angle,size,x,z}=animal,w=.57*size,dx=w*Math.cos(angle),dz=-w*Math.sin(angle);
    const front=ctx.height(x+dx,z+dz),rear=ctx.height(x-dx,z-dz);
    mesh.position.set(x,(front+rear)*.5-.009,z);
    mesh.scale.setScalar(size);
    mesh.rotation.set(0,angle,Math.atan((front-rear)/(2*w)),'YXZ');
    pose(ctx.animalTime,animal.graze,animal.stride,animal.step,animal.look,animal.run,animal.stalk,animal,ctx.height);
    greetCub(rigs[i],animal);
  }
  for(const rig of rigs)rig.mesh.updateMatrixWorld();
  return mother.head.localToWorld(new Vector3(.598,.076,0));
}

// Compare the touching landmarks to actual skinned vertices at this
// instant. Ignore whiskers, which extend past the face.
function faceGap({mesh,head},point){
  const headIndex=mesh.skeleton.bones.indexOf(head);
  const {position,skinIndex,zone}=mesh.geometry.attributes;
  const vertex=new Vector3();
  let nearest=Infinity;
  for(let i=0;i<position.count;i++){
    if(skinIndex.getX(i)!==headIndex||zone.getX(i)===-6)continue;
    mesh.getVertexPosition(i,vertex).applyMatrix4(mesh.matrixWorld);
    nearest=Math.min(nearest,point.distanceToSquared(vertex));
  }
  return Math.sqrt(nearest);
}

for(const t of [5.45,5.49,5.6,7.75,7.79,7.91]){
  sample(t);
  const pad=paw.localToWorld(new Vector3(.143,-.033,t<6?.016:-.016));
  assert(faceGap(mother,pad)<.01,'Paw missed the lioness at '+t);
}
const contact=sample(11.75);
// A brief separation at the bridge of the nose can hide between tenths.
const fps=60;
for(let i=9.5*fps;i<=entry.length*fps;i++){
  const t=i/fps,nose=sample(t,i%2);
  assert(faceGap(cub,nose)<.012,'Lost contact at '+t);
  const local=cub.head.worldToLocal(nose);
  if(t<10.3)assert(local.x>.54,'The two noses should meet first');
  if(t>11.7&&t<12.5)assert(local.y>.29,'The cub should bow under her chin');
  if(t>11.9&&t<15)for(const knee of knees){
    const hip=knee.parent.getWorldPosition(new Vector3());
    assert(knee.getWorldPosition(new Vector3()).y<hip.y,'Hind knee rose through the flank at '+t);
  }
  if(t>15.1)assert(local.z<-.11,'The pair should settle cheek to cheek');
}
assert.deepEqual(sample(11.75,true),contact,'Scrub or draw order changed contact');
console.log('Cub paw taps and nose-to-brow contact passed.');
