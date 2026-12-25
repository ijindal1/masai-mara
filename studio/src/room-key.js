// A single brass key changes hands at the desk. Everything is in metres
// in the reception building, including the shoulders of the two people.
import * as T from 'three';
import {handShade} from './desk-shadows.js';
const {clamp,lerp,smoothstep}=T.MathUtils;
const {sin,cos,sqrt,PI,atan2,hypot,abs}=Math;
const V=(...args)=>new T.Vector3(...args),Q=()=>new T.Quaternion();
const origin=V(2.11,1.16,-12.795);
const vec=V(),size=.62,deskLevel=1.145+size*.015;
const fade=(t,a,b)=>smoothstep(t,a,b);
const end=3.57;

// Shared trajectory for the prop, the gaze, the guest and the host.
function position(o){
  const t=o.time;
  o.push=fade(t,.48,1.22);
  o.lift=fade(t,1.74,2.48);
  o.away=fade(t,2.81,3.46);
  o.reach=fade(t,.04,.49)*(1-fade(t,1.25,1.71));
  o.pos.set(2.33-.269*o.push-.237*o.lift-.311*o.away,
    deskLevel+.282*o.lift-.471*o.away,-12.777-.046*o.push-.068*o.lift+.205*o.away);
  o.turn.setFromEuler(o.euler.set((.035-.047*sin(t*3))*o.lift-.44*o.away,
    .023*o.push-.014*o.lift-.29*o.away,.572*o.lift+.061*o.away,'YXZ'));
}
export function offerKey(w){
  const x=w.x,z=w.z;
  const o={x,z,time:0,clock:0,duration:clamp(hypot(1.436-x,-13.026-z)*.74,.44,2.48),
    pos:V(),turn:Q(),euler:new T.Euler()};
  position(o);return o;
}
export function receiveKey(w,dt,face,watch,sound){
  const o=w.handover;
  o.clock+=dt;
  const step=fade(o.clock,0,o.duration);
  w.x=lerp(o.x,1.436,step);
  w.z=lerp(o.z,-13.026,step);
  o.time=Math.max(0,o.clock-o.duration+.31);
  position(o);
  if(!o.sliding&&o.time>.48){o.sliding=true;sound.keys('slide')}
  if(!o.picked&&o.time>1.756){o.picked=true;sound.keys('take')}
  if(!o.pocket&&o.time>3.13){o.pocket=true;sound.keys('pocket')}
  const glance=fade(o.time,.045,.832)*(1-fade(o.time,2.75,end));
  o.lean=fade(o.time,.38,1.16)*(1-fade(o.time,2.83,3.52));
  if(watch){
    const x=lerp(2.919,o.pos.x,glance);
    const z=lerp(-13.019,o.pos.z-.052,glance);
    const y=lerp(1.576,o.pos.y+.017,glance);
    const dx=x-(w.x+.14*o.lean);
    face(atan2(dx,w.z-z),atan2(y-w.y,Math.max(.312,hypot(dx,z-w.z))));
  }
  const done=o.time>end;
  if(done)w.handover=null;
  return done;
}
export function keyMotion(key){
  for(const part of key.children){
    // The meshes were modelled in the same frame as the ledger.
    if(!part.geometry)continue;
    part.geometry.translate(-origin.x,-origin.y,-origin.z);
    part.geometry.computeBoundingSphere();
  }
  const blade=key.getObjectByName('Brass key'),pivot=V(2.167,1.162,-12.796);
  for(const part of blade.children){
    part.geometry.translate(-pivot.x,-pivot.y,-pivot.z);
    part.geometry.computeBoundingSphere();
  }
  blade.position.subVectors(pivot,origin);
  const drop=Q(),down=V(),shaft=V(.041,0,-.104).normalize();
  key.scale.setScalar(size);
  const shadow=key.getObjectByName('Tent 17 key · shadow');
  return w=>{
    const o=w?.handover;
    key.visible=o?o.away<.98:!w?.hasKey;
    if(!key.visible)return;
    if(o){
      key.position.copy(o.pos);key.quaternion.copy(o.turn);
      // The bow swivels where it passes through the ring. Its centre
      // of mass hangs down once there is room below the tag.
      const lift=fade(o.lift,.106,.79),s=Math.max(0,o.time-2.02);
      down.set(0,-1,0).applyQuaternion(drop.copy(o.turn).invert());
      drop.setFromUnitVectors(shaft,down);
      const swing=1+.19*Math.exp(-2.8*s)*sin(s*13-.61);
      blade.quaternion.identity().slerp(drop,lift*swing);
    }else{
      key.position.set(2.33,deskLevel,-12.777);key.quaternion.identity();blade.quaternion.identity();
    }
    if(shadow)shadow.visible=!o||o.lift<.006;
  };
}

const shoulder=V(),wc=V(),goal=V(),pole=V(),bend=V(),ahead=V(),index=V(),elbowDir=V();
const before=Q(),armQ=Q(),elbowQ=Q(),rest=Q(),palmQ=Q(),basis=new T.Matrix4(),root=Q();
function palm(forward,towardThumb,out){
  forward.normalize();
  towardThumb.addScaledVector(forward,-towardThumb.dot(forward)).normalize();
  basis.makeBasis(vec.crossVectors(towardThumb,forward),towardThumb,forward);
  return out.setFromRotationMatrix(basis);
}
// Solve the elbow circle without changing either bone length. The wrist
// controls the palm's normal independently so it can turn the label up.
export function reach(actor,side,target,front,lateral,blend,grasp,fold,elbowPole){
  const {bones:b,group}=actor;
  const a=b['upperarm_'+side],e=b['lowerarm_'+side],h=b['hand_'+side];
  const len=e.position.length(),fore=h.position.length();
  root.copy(group.quaternion).invert();
  wc.subVectors(target,group.position).applyQuaternion(root).divideScalar(group.scale.y);
  shoulder.copy(a.position);before.identity();
  for(let p=a.parent;p!==group;p=p.parent){
    shoulder.applyQuaternion(p.quaternion).add(p.position);
    before.premultiply(p.quaternion);
  }
  goal.subVectors(wc,shoulder);
  const d=clamp(goal.length(),abs(len-fore)+.001,len+fore-.0003);
  goal.normalize();
  const along=(d*d+len*len-fore*fore)/(2*d);
  if(elbowPole)pole.copy(elbowPole);
  else if(actor.kind==='desk'){
    const push=side==='l'?clamp((2.65-target.x)*4.46,0,1):0;
    pole.set(side==='l'?.47+.53*push:-.508,-1+.56*push,-.36);
  }
  else{
    // Let the elbow lead away from the tag in the direction opposite
    // the fingers. A fixed elbow pole bends the wrist across itself.
    pole.copy(front).normalize().applyQuaternion(root).negate();
    pole.y-=.19;pole.x-=.09;
  }
  pole.addScaledVector(goal,-pole.dot(goal)).normalize();
  bend.copy(goal).multiplyScalar(along).addScaledVector(pole,sqrt(Math.max(0,len*len-along*along)));
  armQ.setFromUnitVectors(vec.copy(e.position).normalize(),bend.normalize());
  a.quaternion.slerp(before.invert().multiply(armQ),blend);
  elbowDir.copy(goal).multiplyScalar(d).addScaledVector(bend,-len).normalize();
  elbowQ.setFromUnitVectors(vec.copy(h.position).normalize(),elbowDir);
  ahead.copy(b['middle_01_'+side].position);
  index.subVectors(b['index_01_'+side].position,b['pinky_01_'+side].position);
  palm(ahead,index,rest).invert();
  palm(front,lateral,palmQ);
  // Share pronation along the forearm. All of it at a single joint
  // pinches the skin at the point where the watch would sit.
  root.multiply(palmQ).multiply(rest);
  before.copy(root).multiply(rest.copy(elbowQ).invert());
  const twist=before.x*elbowDir.x+before.y*elbowDir.y+before.z*elbowDir.z;
  const angle=2*atan2(Math.sign(before.w)*twist,abs(before.w));
  elbowQ.premultiply(rest.setFromAxisAngle(elbowDir,.48*angle));
  e.quaternion.slerp(armQ.invert().multiply(elbowQ),blend);
  h.quaternion.slerp(elbowQ.invert().multiply(root),blend);
  const sign=side==='l'?-1:1;
  for(const [i,digit] of ['index','middle','ring','pinky'].entries()){
    const curl=lerp(.114+.033*i,fold[i],grasp);
    for(let j=1;j<=3;j++){
      const ph=b[digit+'_0'+j+'_'+side];
      ph.rotation.z=lerp(ph.rotation.z,sign*curl*(j===1?.77:j===2?1.18:1),blend);
    }
  }
  b['thumb_01_'+side].rotation.y=sign*(-.22-.33*grasp)*blend;
  b['thumb_02_'+side].rotation.z=sign*.24*blend*grasp;
}

// Directions of the three phalanges, in tag coordinates. The thumb
// lands on the face. Index and middle fingers curl under the short edge.
const pinch=[
 ['thumb',[.79,.18,-.61],[.79,-.12,-.61],[.62,-.29,-.75]],
 ['index',[.56,-.82,.24],[.38,-.45,-.91],[.22,.077,-.93]],
 ['middle',[.45,-.87,-.25],[-.071,-.088,-.991],[-.43,.16,-.91]],
 ['ring',[.38,-.85,-.34],[-.11,-.02,-.97],[-.69,.045,-.71]],
 ['pinky',[.41,-.79,-.45],[-.26,.042,-.93],[-.84,.23,-.52]]
].map(([name,...directions])=>[name,...directions.map(q=>V(...q).normalize())]);
const baseQ=Q(),prev=Q(),joint=Q(),dir=V(),aim=V();
// Apply right-hand phalanx directions after reach, in the held object’s frame.
export function wrapFingers(guest,turn,directions,close){
  const b=guest.bones;
  if(!close)return;
  const local=baseQ.copy(guest.group.quaternion).invert().multiply(turn);
  // Palm orientation in the actor's frame is independent of elbow roll.
  for(const [name,...path] of directions){
    let parent=prev.copy(root);
    for(let i=0;i<3;i++){
      const bone=b[name+'_0'+(i+1)+'_r'];
      const rest=b[name+'_0'+Math.min(i+2,3)+'_r'].position;
      aim.copy(rest).normalize().applyQuaternion(root);
      dir.copy(path[i]).applyQuaternion(local);
      joint.setFromUnitVectors(aim,dir).multiply(root);
      bone.quaternion.slerp(before.copy(parent).invert().multiply(joint),close);
      parent.copy(joint);
    }
  }
}
const resting=[.092,.157,.22,.28],folded=[.19,.255,.33,.43],guestBend=[.41,.59,.84,.87];
const hand=V(),front=V(),thumb=V();
function direct(o,desk,guest){
  const t=o.time;
  const press=fade(t,.413,.563)*(1-fade(t,1.22,1.37));
  const arc=1-o.reach,point=desk.indicate||0;
  const away=fade(t,1.32,1.79);
  hand.set(lerp(2.688-point*.078+.038*away,o.pos.x+.19,o.reach),
    1.212+.016*o.reach+.051*sin(PI*o.reach)+.061*point*arc,lerp(-12.841,-12.791,o.reach));
  reach(desk,'l',hand,front.set(-1,-.118-.18*press,-.51*arc-.02),thumb.set(.07*arc,.24*arc,-1),
    1,1,[.038,.071,.1+.086*arc,.16+.124*arc]);
  // Start with the right shoulder a little over the counter, then sit
  // back along the same arc as the key. The wrist can stay nearly straight.
  guest.group.position.set(1.43-.088*o.lift,.081,-12.853-.194*o.lift);
  const appear=fade(t,1.093,1.724);
  guest.group.visible=appear>0&&o.away<1;
  if(!guest.group.visible)return;
  const grip=fade(t,1.597,1.851);
  const pinchWeight=fade(t,1.713,1.949);
  hand.set(-.121+.016*pinchWeight,.058-.033*pinchWeight,.157-.006*pinchWeight).applyQuaternion(o.turn).add(o.pos);
  hand.x-=.41*(1-appear);
  hand.z+=.205*(1-appear);
  hand.y+=.139*sin(PI*appear)-.174*(1-appear)+.019*(1-fade(t,1.627,1.816));
  front.set(.831+.019*pinchWeight,-.19+.07*pinchWeight,-.676+.172*pinchWeight).applyQuaternion(o.turn);
  thumb.set(-.16*(1-pinchWeight),.88-.68*pinchWeight,-.54-.46*pinchWeight).applyQuaternion(o.turn);
  reach(guest,'r',hand,front,thumb,1,grip,guestBend);
  wrapFingers(guest,o.turn,pinch,fade(t,1.719,1.952));
}
export function checkInHands(parent,desk,guest,crop,pose){
  const {group}=guest;
  Object.assign(guest,{mode:'guest',seed:2.8,scale:1.06,y:.081,motion:0,wave:0,reach:0,offer:0});
  crop(guest);
  for(const part of group.children){
    if(part.name.endsWith(' · skin'))part.material.color.setHex(0xdcb598);
  }
  group.position.set(1.372,.082,-13.073);
  group.rotation.y=PI/2;group.scale.setScalar(guest.scale);
  group.name='Guest at reception';parent.add(group);group.visible=false;
  const shade=handShade(parent,desk,guest);
  return (w,t,dt,night)=>{
    const o=w?.handover,atDesk=w&&hypot(w.x-2.59,w.z+13)<6.9;
    desk.group.position.x=2.998-.143*(o?.reach??0);
    if(!desk.group.visible){group.visible=false;shade(false);return}
    const show=desk.indicate||0,read=desk.bend||0;
    const settle=(o?.reach||0)*.049;
    reach(desk,'r',hand.set(2.645+.013*read-settle,1.211+.016*read,-13.223-.037*read),
      front.set(-.91,-.134-.19*read,-.49-.19*read),thumb.set(-.05,.113,1),1,.89,resting);
    if(!o){
      group.visible=false;
      reach(desk,'l',hand.set(2.688+(w?.hasKey?.038:0)-.078*show,1.212+.063*show+.039*sin(PI*show),-12.841+.071*show),
        front.set(-1,-.118+.12*show,-.53-.31*show),thumb.set(.07,.24+.74*show,-1+.94*show),1,1-.74*show,folded);
      shade(atDesk);return;
    }
    pose(guest,t,1.44,-13,null,night,dt);
    guest.bones.spine_01.rotation.x=.325;
    direct(o,desk,guest);
    shade(atDesk);
  };
}
