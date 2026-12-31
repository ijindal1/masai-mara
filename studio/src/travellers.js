import * as T from 'three';
import {grip} from './cabin.js';

const {sin,cos,atan2,PI}=Math;
const {clamp,smoothstep,lerp}=T.MathUtils;
const V=(...p)=>new T.Vector3(...p),Q=()=>new T.Quaternion();
const last=[Q(),Q(),Q()],base=Q(),tmp=Q(),q=Q(),grasp=Q(),world=Q();
const at=V(),forward=V(),target=V(),hinge=V(),xaxis=V(1,0,0);

// A second pair of binoculars. The glass moves with the traveller, from
// chest to brow. Both hands solve to the barrels as their gaze changes.
function fieldGlasses(o){
  const g=new T.Group();o.group.add(g);
  const dark=new T.MeshStandardMaterial({color:0x262822,roughness:.6});
  const ring=new T.MeshStandardMaterial({color:0x79705e,roughness:.41,metalness:.37});
  const lens=new T.MeshStandardMaterial({color:0x153342,roughness:.09,metalness:.23,emissive:0x11313e});
  function drum(x,z,r,h,m){
    const p=new T.Mesh(new T.CylinderGeometry(r,r,h,16),m);
    p.rotation.x=PI/2;p.position.set(x,0,z);g.add(p);
  }
  for(const s of [-1,1]){
    drum(.037*s,0,.032,.133,dark);
    drum(.037*s,.063,.034,.013,ring);
    drum(.037*s,.071,.029,.003,lens);
    drum(.032*s,-.077,.019,.025,dark);
  }
  drum(0,-.017,.012,.038,ring);
  return g;
}
function hold(o,amount){
  const {glasses:g,bones:b,group}=o;
  base.identity();at.copy(b.head.position);
  for(let p=b.head.parent;p!==group;p=p.parent){
    at.applyQuaternion(p.quaternion).add(p.position);
    base.premultiply(p.quaternion);
  }
  base.multiply(b.head.quaternion);
  target.set(0,.043,.218).applyQuaternion(base).add(at);
  // Keep the binoculars in clear space ahead of the ribs during the lift.
  g.position.set(.013,at.y-.352,.293).lerp(target,amount);
  g.position.z+=sin(amount*PI)*.063;
  g.quaternion.setFromAxisAngle(xaxis,.915).slerp(base,amount);
  for(const s of [-1,1]){
    const side=s>0?'_l':'_r';
    const upper=b['upperarm'+side],lower=b['lowerarm'+side],hand=b['hand'+side];
    world.identity();at.copy(upper.position);
    for(let p=upper.parent;p!==group;p=p.parent){
      at.applyQuaternion(p.quaternion).add(p.position);
      world.premultiply(p.quaternion);
    }
    target.set(.083*s,-.061,-.047).applyQuaternion(g.quaternion).add(g.position);
    forward.subVectors(target,at);
    const a=lower.position.length(),f=hand.position.length();
    const d=clamp(forward.length(),Math.abs(a-f)+.001,a+f-.0004);
    forward.normalize();
    const u=(a*a+d*d-f*f)/(2*d);
    hinge.set(s*.64,-1,.3);hinge.addScaledVector(forward,-hinge.dot(forward));
    hinge.normalize().multiplyScalar(Math.sqrt(Math.max(0,a*a-u*u))).addScaledVector(forward,u);
    q.setFromUnitVectors(at.copy(lower.position).normalize(),hinge.normalize());
    upper.quaternion.copy(world).invert().multiply(q);
    forward.multiplyScalar(d).addScaledVector(hinge,-a).normalize();
    tmp.setFromUnitVectors(at.copy(hand.position).normalize(),forward);
    lower.quaternion.copy(q).invert().multiply(tmp);
    forward.set(-.28*s,.77,.53).normalize().applyQuaternion(g.quaternion);
    grasp.setFromUnitVectors(at.copy(b['middle_01'+side].position).normalize(),forward);
    hand.quaternion.copy(tmp).invert().multiply(grasp);
    for(const finger of ['index','middle','ring','pinky'])
      for(const j of ['01','02','03'])b[finger+'_'+j+side].rotation.z=-s*(j==='02'?.93:.57);
  }
}

// Reuse the seated company across the whole drive. They are attached to
// the persistent scene so disposing a road never disposes a shared skin.
export function travellers(scene,make,pose){
  const crews=[];
  function seat(parent,kind,x,z,dye,seed){
    const o=make(kind,dye);
    Object.assign(o,{id:'traffic',mode:'wheel',seed,turn:0,y:.92,scale:1,motion:0,wave:0,reach:0,offer:0});
    parent.add(o.group);o.group.rotation.y=PI;
    o.group.position.set(x,0,z);
    return o;
  }
  function build(i){
    const group=new T.Group();scene.add(group);group.name='Passing party';
    const driver=seat(group,'host',.42,.174,i%2?0x8b935f:0xba9864,i*3.73+2.71);
    const guest=seat(group,i%2?'visitor':'friend',-.416,.166,i%2?0x8ca69d:0xac6241,i*5.1+1.47);
    guest.glasses=fieldGlasses(guest);
    return {group,driver,guest};
  }
  function begin(){for(const item of crews)item.group.visible=false}
  // A fresh road or backwards seek starts on an earlier clock. Keep
  // the models, release the old cars and expire their half-second hold.
  function reset(){
    begin();
    for(const c of crews){c.last=null;c.shown=-Infinity}
  }
  function crew(car,v,viewer,distance,t,dt,weather){
    if(distance>84)return;
    let c=crews.find(a=>a.last===v);
    if(!c){
      c=crews.find(a=>!a.group.visible&&t-a.shown>.49);
      if(!c){c=build(crews.length);crews.push(c)}
      Object.assign(c,{last:v,once:false,waveAt:-12,lift:0,look:0,glance:0});
    }
    const {group,driver,guest}=c;
    c.shown=t;group.visible=true;
    group.position.copy(car.position);group.quaternion.copy(car.quaternion);
    const a=car.rotation.y;
    const dx=viewer.x-car.position.x,dz=viewer.z-car.position.z;
    const heading=atan2(dx*cos(a)-dz*sin(a),-dx*sin(a)-dz*cos(a));
    const target=v.observation;
    const yielding=v.braking||v.warned||target?.urgent;
    if(!c.once&&distance<18.5&&distance>3.8&&Math.abs(heading)<.84&&!yielding){
      c.waveAt=t;c.once=true;
    }
    const age=t-c.waveAt;
    const wave=smoothstep(age,0,.49)*(1-smoothstep(age,1.62,2.19));
    const interest=target&&target.range<69;
    const sight=interest?clamp(-target.bearing,-1.45,1.45):.58+.34*sin(t*.61);
    const watching=interest&&(target.urgent||target.range<42);
    c.lift=lerp(c.lift,+watching,1-Math.exp(-dt*2.38));
    c.look=lerp(c.look,sight,1-Math.exp(-dt*2.6));
    const glance=wave>.08?-heading:yielding?sight*.54:.1*sin(t*.63);
    c.glance=lerp(c.glance,clamp(glance,-.76,.76),1-Math.exp(-dt*3.19));
    for(const o of [driver,guest]){
      const driving=o===driver,b=o.bones;
      o.salute=driving?wave:0;
      o.y=.917+.005*sin((v.travel||0)*.74+o.seed);
      o.turn=driving?c.glance:c.look;
      pose(o,t,0,0,null,0,dt);
      b.head.rotation.y=.74*o.turn;
      b.neck_01.rotation.y=.17*o.turn;
      b.head.rotation.x=.055*sin(t*.72)+(driving?.01:.15*c.lift);
      b.spine_03.rotation.y+=.15*o.turn;
      for(const mat of o.skin)mat.emissiveIntensity=(mat.userData.eye?.093:.205)*(weather?.night?.27:1);
      if(!driving){hold(o,c.lift);continue}
      grip(o,1,0);
      // Keep one hand on the rim throughout the greeting.
      const arm=[b.upperarm_r,b.lowerarm_r,b.hand_r];
      if(wave>0)arm.forEach((p,i)=>last[i].copy(p.quaternion));
      grip(o,-1,0);
      if(wave>0){
        arm.forEach((p,i)=>p.quaternion.slerp(last[i],wave));
        for(const finger of ['index','middle','ring','pinky'])
          for(const j of ['01','02','03'])b[finger+'_'+j+'_r'].rotation.z*=1-wave*.93;
      }
    }
  }
  return {begin,crew,reset};
}
