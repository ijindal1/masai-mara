import {fineLayer,reflectionLayer} from './view-layers.js';
import {gripLight} from './rim.js';
import * as T from 'three';
import {connected,directionOfGuide} from './expression.js';
import {cueMotion,pointField} from './field-gesture.js';
const {clamp,lerp}=T.MathUtils;
const {sin,cos,PI}=Math;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const Q=()=>new T.Quaternion();
const turnX=V(1,0,0),turnZ=V(0,0,1);
const origin=V(),goal=V(),line=V(),bend=V(),axis=V(),segment=V();
const q=Q(),twist=Q(),parent=Q(),wrist=Q(),forearm=Q();

// Keep the view inside the visitor's body. Use the same bind-space mesh
// as other adults, with only the head and neck beyond the camera removed.
export function crop(guest,mirror=false){
  for(const part of [...guest.group.children]){
    if(!part.isSkinnedMesh)continue;
    const name=part.name.split(' · ').at(-1);
    if(!['outfit','skin','shoes'].includes(name)){
      if(mirror)part.layers.set(reflectionLayer);
      else part.visible=false;
      continue;
    }
    if(name!=='skin')continue;
    if(mirror){
      // Both views use the exact same rig, skin weights and expression.
      const full=part.clone(false);
      full.morphTargetInfluences=part.morphTargetInfluences;
      full.layers.set(reflectionLayer);
      guest.group.add(full);
      part.layers.set(fineLayer);
    }
    const source=part.geometry;
    if(!source.userData.driverView){
      const g=new T.BufferGeometry(),keep=[];
      for(const [id,attr] of Object.entries(source.attributes))g.setAttribute(id,attr);
      const y=source.attributes.position,index=source.index.array;
      for(let i=0;i<index.length;i+=3){
        if(Math.max(y.getY(index[i]),y.getY(index[i+1]),y.getY(index[i+2]))>guest.rest.neck_01.y-.047)continue;
        keep.push(index[i],index[i+1],index[i+2]);
      }
      g.setIndex(keep);
      source.userData.driverView=g;
    }
    part.geometry=source.userData.driverView;
  }
}
// Postures fitted against the 38 mm rim in the turned wheel frame. Each
// record holds the wrist in mm, XYZ wrist tilt, the four sets of knuckle
// and finger bends, then the opposing thumb. Mirrored for the right hand.
const grips={
  driver:[
    12.8943,-21.42442,-79.20428,-1.01204,0.26102,-0.47175,
    0.75884,-0.3064,-0.58113,-0.96557,-0.71506,
    0.38267,-0.43882,-0.65645,-0.78819,-0.84853,
    0.29861,-0.25301,-0.86409,-0.5045,-0.75676,
    0.32935,0.16775,-0.93165,-0.34903,-0.58426,
    0.07087,-0.59922,0.7045,-0.41184,-0.06202,-0.19904,0.1283
  ],
  friend:[
    12.24917,-21.83698,-85.2715,-0.93253,0.23996,-0.49644,
    0.70104,-0.38069,-0.53029,-1.01177,-0.64123,
    0.28225,-0.56848,-0.61514,-0.82826,-0.78569,
    0.37608,-0.1879,-0.93069,-0.66955,-0.80677,
    0.37676,0.194,-1.01174,-0.52894,-0.81164,
    0.10132,-0.55904,0.84346,-0.4522,-0.04863,-0.22699,0.12962
  ]
};
const column=Q().setFromAxisAngle(turnX,.47),euler=new T.Euler();
export function grip(o,s,angle){
  const {bones:b,group}=o;
  const side=s>0?'_l':'_r';
  const shoulder=b['upperarm'+side],elbow=b['lowerarm'+side],hand=b['hand'+side];
  const e=elbow.position.length(),f=hand.position.length(),fit=grips[o.kind]??grips.friend;
  twist.setFromAxisAngle(turnZ,s*.324-angle).premultiply(column);
  const target=goal.set(s*(.216+.001*fit[0]),.001*fit[1],.001*fit[2]).applyQuaternion(twist);
  target.y+=1.268-group.position.y;
  target.z+=group.position.z+.314;
  wrist.setFromEuler(euler.set(fit[3],s*fit[4],s*fit[5])).premultiply(twist);
  // As the hand passes over the high side of the wheel, the shoulder
  // blade advances. Solve this before the elbow so neither bone has
  // to stretch, even when the driver turns her head and torso.
  const collar=shoulder.parent;
  origin.copy(collar.position);parent.identity();
  for(let p=collar.parent;p!==group;p=p.parent){
    origin.applyQuaternion(p.quaternion).add(p.position);
    parent.premultiply(p.quaternion);
  }
  const arm=e+f;
  axis.copy(shoulder.position).applyQuaternion(parent);
  line.subVectors(target,origin);
  const bare=axis.distanceTo(line),pivot=axis.length(),high=line.length();
  const needed=arm-.013-.018*Math.log1p(Math.exp((arm-.013-bare)/.018));
  const reach=clamp((high*high+pivot*pivot-needed*needed)/(2*pivot*high),-1,1);
  const theta=axis.angleTo(line);
  const advance=clamp(theta-Math.acos(reach),0,.495);
  segment.crossVectors(axis,line).normalize();
  q.setFromAxisAngle(segment,advance);
  collar.quaternion.copy(parent).invert().multiply(q).multiply(parent);
  origin.add(axis.applyQuaternion(q));
  parent.multiply(collar.quaternion);
  line.subVectors(target,origin);
  const length=clamp(line.length(),Math.abs(e-f)+.001,e+f-.00012);
  line.normalize();
  const h=(length*length+e*e-f*f)/(2*length);
  bend.set(s*.35,-1,-.22);
  bend.addScaledVector(line,-bend.dot(line)).normalize().multiplyScalar(Math.sqrt(Math.max(.0,e*e-h*h)));
  bend.addScaledVector(line,h);
  q.setFromUnitVectors(axis.copy(elbow.position).normalize(),segment.copy(bend).normalize());
  shoulder.quaternion.copy(parent).invert().multiply(q);
  // Spread pronation along the arm. The elbow must keep the same centre
  // while the wrist is turning, including during cabin lean and vibration.
  axis.copy(hand.position).normalize().applyQuaternion(wrist);
  segment.copy(line).multiplyScalar(length).sub(bend).normalize();
  forearm.setFromUnitVectors(axis,segment).multiply(wrist);
  elbow.quaternion.copy(q).invert().multiply(forearm);
  hand.quaternion.copy(forearm).invert().multiply(wrist);
  let i=6;
  for(const n of ['index','middle','ring','pinky']){
    b[n+'_01'+side].rotation.set(fit[i++],s*fit[i++],s*fit[i++]);
    b[n+'_02'+side].rotation.set(0,0,s*fit[i++]);
    b[n+'_03'+side].rotation.set(0,0,s*fit[i++]);
  }
  b['thumb_01'+side].rotation.set(fit[26],s*fit[27],s*fit[28]);
  b['thumb_02'+side].rotation.set(fit[29],s*fit[30],s*fit[31]);
  b['thumb_03'+side].rotation.set(0,s*fit[32],0);
}

export function carCompany(jeep,guide,visitor,pose){
  crop(visitor,true);
  for(const [o,id] of [[guide,'cab'],[visitor,'']]){
    Object.assign(o,{id,mode:'wheel',turn:0,seed:id?3.2:6.15,scale:1,y:.928,motion:0,wave:0,reach:0,offer:0});
    o.gripLight=gripLight(o);
    jeep.add(o.group);
    o.group.rotation.y=PI;
    o.group.traverse(m=>{if(m.isMesh)m.castShadow=false});
  }
  let last=-1,turn=0,gaze=0;
  const indicate=cueMotion();
  return (t,motion,lens,self,steer,speed,night,look=0,yaw=0,pitch=0)=>{
    const dt=clamp(t-last,0,.2);last=t;
    if(!jeep.visible)return 0;
    const intent=clamp(steer*8,-.81,.81);
    turn+=clamp(intent-turn,-dt*3.5,dt*3.5);
    const speak=connected('cab');
    const cue=indicate(directionOfGuide(),t,dt,self,speed,speak);
    const engaged=(speak||connected('radio'))&&(self||Math.abs(speed)<=.05);
    const glance=engaged?(self?-1:1)*1.19:self?
      -.16+.5*sin(.39*t)+.16*cos(t*.84):clamp(turn*.63+look+.085*sin(t*.63),-.79,.79);
    gaze=lerp(gaze,lerp(glance,clamp(-cue.yaw,-1.18,1.18),cue.head),1-Math.exp(-dt*(cue.head>0?7.2:engaged?6.1:3.9)));
    for(const o of [guide,visitor]){
      const {group,bones:b}=o,isGuide=o===guide,driving=isGuide!==self;
      group.visible=lens<.28;
      if(!group.visible)continue;
      group.position.set(driving?.42:-.42,0,driving?.174:.218);
      o.y=.928+motion.seat*.62;
      o.turn=isGuide?gaze:-.7*sin(yaw);
      b.clavicle_l.quaternion.identity();b.clavicle_r.quaternion.identity();
      pose(o,t,0,0,null,night,dt);
      o.gripLight(driving);
      o.contact=isGuide&&engaged?1-cue.eyes:0;
      o.gazeX=lerp(driving?.27*look+.09*turn:0,clamp(-cue.yaw-o.turn,-.31,.31),cue.eyes);
      o.gazeY=lerp(driving?.045:0,clamp(cue.pitch*(1-.69*cue.head),-.236,.21),cue.eyes);
      for(const mat of o.skin){
        if(mat.userData.mouth)continue;
        mat.emissive.setHex(0xe2e7fc);
        mat.emissiveIntensity=(mat.userData.eye?.087:isGuide?(engaged?.43:.265):.067)*(1-.54*night);
      }
      b.spine_01.rotation.x=(driving?.069:-.079)+.018*sin(t*1.54)+motion.lean*1.1;
      b.spine_03.rotation.z+=motion.sway*.77;
      b.spine_03.rotation.y+=o.turn*.123;
      b.head.rotation.y=.75*o.turn+.038*sin(t*.91);
      b.neck_01.rotation.y=.19*o.turn;
      b.head.rotation.x=.026*sin(t*1.39)+motion.nod*1.3-(isGuide?(engaged?.19:0):.69*clamp(pitch,-.39,.78))+(isGuide&&speak?.037*sin(3.4*t):0);
      if(driving){grip(o,-1,turn);grip(o,1,turn)}
      else if(isGuide)for(const side of ['_l','_r']){
        b['thumb_01'+side].rotation.set(.08,0,0);
        b['thumb_02'+side].rotation.set(0,0,0);
        b['thumb_03'+side].rotation.set(0,0,0);
      }
      if(isGuide){
        b.head.rotation.x=lerp(b.head.rotation.x,-.69*cue.pitch+.015,cue.head);
        pointField(o,self,cue);
        o.swingBeads?.(dt,t);
      }
      if(driving&&speed!==0)b.foot_r.rotation.x=-.085*clamp(speed/10,-1,1);
    }
    return turn;
  };
}
