// The world simulation moves two sparring bulls about a common point.
// At close range, finish the last few millimetres with a neck constraint.
// Measure the actual rings at the roots of the horns, in each bull's
// animated pose, including differences in build and terrain slope.
import {Vector3,MathUtils,Matrix4} from 'three';
const {sqrt,min,max,abs}=Math;
const cache=new WeakMap(),v=new Vector3();
const rings=[[],[]],frame=new Matrix4(),axis=new Vector3(),right=new Vector3();

function boss(mesh){
  const {position,zone}=mesh.geometry.attributes;
  if(cache.has(position))return cache.get(position);
  const result=[];
  let prev=0,ring;
  for(let i=0;i<zone.count;i++){
    const key=zone.getX(i);
    if(key< -6.245||key> -6)continue;
    if(key!==prev){
      result.push(ring={p:new Vector3(),start:i,count:0,r:0});
      prev=key;
    }
    ring.p.add(v.fromBufferAttribute(position,i));ring.count++;
  }
  for(const k of result){
    k.p.multiplyScalar(1/k.count);
    for(let j=0;j<k.count;j++){
      k.r+=k.p.distanceTo(v.fromBufferAttribute(position,k.start+j))/k.count;
    }
  }
  cache.set(position,result);
  return result;
}
function locate({head,mesh},dest){
  head.updateWorldMatrix(true,false);
  const bones=mesh.skeleton;
  const k=bones.bones.indexOf(head);
  frame.multiplyMatrices(head.matrixWorld,bones.boneInverses[k]);
  const shell=boss(mesh);
  for(let i=0;i<shell.length;i++){
    const ring=dest[i]??={p:new Vector3(),r:0};
    ring.p.copy(shell[i].p).applyMatrix4(frame);
    ring.r=shell[i].r*mesh.scale.x;
  }
  dest.length=shell.length;
}
function flex({head},shift){
  const throat=head.parent,parent=throat.parent;
  v.copy(throat.position).applyMatrix4(parent.matrixWorld).addScaledVector(axis,shift);
  throat.position.copy(v.applyMatrix4(frame.copy(parent.matrixWorld).invert()));
}
export function interlock(a,b,pressure){
  if(pressure<.844)return 0;
  locate(a,rings[0]);locate(b,rings[1]);
  right.setFromMatrixPosition(b.mesh.matrixWorld);
  axis.setFromMatrixPosition(a.mesh.matrixWorld).sub(right);
  axis.y=0;axis.normalize();
  let shift=-1;
  for(const i of rings[0])for(const j of rings[1]){
    const along=v.subVectors(i.p,j.p).dot(axis);
    const remaining=(i.r+j.r)**2-(v.lengthSq()-along*along);
    if(remaining>0)shift=max(shift,sqrt(remaining)-along);
  }
  // Don't stretch across a large height difference on a steep bank.
  // A head may slide a fraction of the breadth of a horn in either direction.
  const weight=MathUtils.smootherstep(pressure,.844,.996)*(1-MathUtils.smoothstep(abs(shift),.105,.193));
  const offset=min(.05,max(-.05,(shift-.0004)*.5))*weight;
  if(abs(offset)>.000017){
    flex(a,offset);flex(b,-offset);
  }
  return offset;
}
