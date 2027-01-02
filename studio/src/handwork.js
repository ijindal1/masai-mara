// A wrist target and a palm frame, both in the actor's coordinates.
// Use the metacarpals as axes. The hands point in different directions
// in the bind pose, so rotating them both about Z doesn't make a grip.
import * as T from 'three';

const {clamp}=T.MathUtils,{abs,max,sqrt}=Math;
const V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
const across=V(),along=V(),up=V(),axis=V(),arm=V(),reach=V(),pole=V(),shoulder=V(),goal=V();
const matrix=new T.Matrix4(),palm=Q(),bind=Q(),grip=Q(),trunk=Q(),upper=Q(),lower=Q(),temp=Q(),prev=Q();

function basis(dst,aim,thumb){
  along.copy(aim).normalize();up.copy(thumb);
  up.addScaledVector(along,-up.dot(along)).normalize();
  matrix.makeBasis(across.crossVectors(up,along),up,along);
  return dst.setFromRotationMatrix(matrix);
}
export function palmFrame(actor,s,aim,thumb){
  const b=actor.bones,side=s>0?'_l':'_r';
  axis.subVectors(b['index_01'+side].position,b['pinky_01'+side].position);
  basis(bind,b['middle_01'+side].position,axis).invert();
  basis(palm,aim,thumb);
  grip.copy(palm).multiply(bind);
  return palm;
}

// Solve shoulder, elbow and wrist without stretching. Roll the radius
// with the palm. This leaves only the final bend at the wrist.
export function reachFor(o,s,point,offset,poleAxis,weight){
  const side=s>0?'_l':'_r',b=o.bones;
  const armBone=b['upperarm'+side],elbow=b['lowerarm'+side],hand=b['hand'+side];
  const a=elbow.position.length(),c=hand.position.length();
  goal.copy(offset).applyQuaternion(palm).negate().add(point);
  shoulder.copy(armBone.position);trunk.identity();
  for(let p=armBone.parent;p!==o.group;p=p.parent){
    shoulder.applyQuaternion(p.quaternion).add(p.position);
    trunk.premultiply(p.quaternion);
  }
  reach.subVectors(goal,shoulder);
  const d=clamp(reach.length(),abs(a-c)+.001,a+c-.0001);
  const h=(a*a+d*d-c*c)/(2*d);
  reach.normalize();pole.copy(poleAxis).addScaledVector(reach,-poleAxis.dot(reach)).normalize();
  arm.copy(reach).multiplyScalar(h).addScaledVector(pole,sqrt(max(0,a*a-h*h)));
  reach.multiplyScalar(d).sub(arm).normalize();
  upper.setFromUnitVectors(axis.copy(elbow.position).normalize(),arm.normalize());
  lower.setFromUnitVectors(axis.copy(hand.position).normalize().applyQuaternion(grip),reach).multiply(grip);
  armBone.quaternion.slerp(trunk.invert().multiply(upper),weight);
  elbow.quaternion.slerp(upper.invert().multiply(lower),weight);
  hand.quaternion.slerp(lower.invert().multiply(grip),weight);
}

// The thumb leads on the forward swing. Roll the forearm along its
// length, leaving a small, loose bend at the wrist.
const relaxed=[
  ['index',[-.26,-.059,1],[-.55,-.012,.93],[-.78,.018,.66]],
  ['middle',[-.21,-.006,1],[-.69,.006,.89],[-.84,.014,.56]],
  ['ring',[-.29,.064,.98],[-.74,.026,.76],[-.89,.013,.43]],
  ['pinky',[-.31,.1,.96],[-.85,.063,.63],[-.94,.022,.39]],
  ['thumb',[-.63,.61,.641],[-.53,.27,.801],[-.233,.186,.93]]
];
export function relaxHand(o,s,armRotation,x,y,z,weight){
  const b=o.bones,side=s>0?'_l':'_r',hand=b['hand'+side];
  reach.set(x,y,z).normalize();
  arm.set(-s*.23,0,1);
  goal.copy(reach);goal.x-=s*.125;goal.z-=.074;
  palmFrame(o,s,goal,arm);
  lower.setFromUnitVectors(axis.copy(hand.position).normalize().applyQuaternion(grip),reach).multiply(grip);
  b['lowerarm'+side].quaternion.slerp(temp.copy(armRotation).invert().multiply(lower),weight);
  hand.quaternion.slerp(lower.invert().multiply(grip),weight);
  curlFingers(o,s,relaxed,weight);
}

// Directions are local to the palm. Return a relaxed curve to the other
// three fingers instead of extending them alongside a pinching index.
export function curlFingers(actor,s,angles,weight){
  const b=actor.bones,side=s>0?'_l':'_r';
  for(const [name,...path] of angles){
    prev.copy(grip);
    for(let j=0;j<3;j++){
      const bone=b[name+'_0'+(j+1)+side],next=b[name+'_0'+Math.min(3,j+2)+side];
      const [x,y,z]=path[j];
      const v=along.set(s*x,y,z).normalize().applyQuaternion(palm);
      temp.setFromUnitVectors(axis.copy(next.position).normalize().applyQuaternion(grip),v).multiply(grip);
      bone.quaternion.slerp(prev.invert().multiply(temp),weight);
      prev.copy(temp);
    }
  }
}
