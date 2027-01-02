import {MathUtils} from 'three';
import {placeFoot} from './night-guard.js';

const {sin,cos,sqrt,PI,min,max}=Math,{lerp,clamp,smoothstep}=MathUtils;
const contact=.586;
const left={},right={};

// The cycle is measured along the path. The airborne foot leaves the toe
// and lands on the heel at the same speed as the planted foot. On the
// ground the centre of rotation moves from the heel to the forefoot.
export function stride(o){
  return o.kind==='maker'?1.242:1.397;
}
function target(o,out,sign,cycle,amount,sit){
  const maker=o.kind==='maker',b=o.bones,r=o.rest;
  const side=sign>0?'_l':'_r',ankle=r['foot'+side],hip=r['thigh'+side];
  const u=(cycle+(sign<0?.5:0))%1;
  const swing=clamp((u-contact)/(1-contact),0,1);
  const roll=amount*(-.17*(1-smoothstep(u,0,.1))+
    .59*smoothstep(u,.396,.63)-.76*smoothstep(u,.66,1));
  const reach=roll>0?(maker?.174:.208):(maker?-.046:-.062);
  const rise=sin(swing*PI),length=stride(o);
  const pivot=reach*(1-cos(roll))+ankle.y*sin(roll);
  const forward=.251*length-length*(u-smoothstep(swing,0,1));
  const height=reach*sin(roll)+ankle.y*(cos(roll)-1);
  const lift=rise*(.079+.022*cos(swing*PI));
  const base=maker?.119:.146;
  const stance=maker?-.051:.062;
  // Sit with one foot under the chair. Keep both soles down on the
  // way to the stool, including the transition from the final step.
  out.roll=roll;
  out.side=side;
  out.x=sign*lerp(lerp(base,base-.074+.008*rise,amount),base+.011,sit)+
    sign*sin(.087)*pivot-hip.x-b.pelvis.position.x;
  out.z=lerp(lerp(.017+sign*stance,forward,amount),maker?.329+.054*sign:.419-.071*sign,sit)
    +cos(.087)*pivot-hip.z;
  out.y=ankle.y+height+lift*amount-hip.y;
  const span=b['calf'+side].position.length()+b['foot'+side].position.length()-.0016;
  return out.y+sqrt(max(0,span*span-out.x*out.x-out.z*out.z));
}
export function sandalStep(o,walk,phase,sit,shift){
  const {scale,bones:b,group,rest}=o,amount=walk*(1-sit);
  const cycle=phase/(2*PI);
  b.pelvis.position.x=lerp(.019*shift,.025*cos(phase-1.62),amount)*(1-sit);
  const a=target(o,left,1,cycle,amount,sit),c=target(o,right,-1,cycle,amount,sit);
  const dip=-.005-.002*shift-.023*amount;
  // A smooth minimum avoids a jolt where the supporting leg changes.
  const free=min(dip,.5*(a+c-sqrt((a-c)**2+.000052)));
  const seat=o.kind==='maker'?.434:.457;
  const ground=o.y-(o.mode==='dine'?seat:0);
  const hip=lerp(free,seat/scale+.103-rest.thigh_l.y,sit);
  group.position.y=ground+scale*hip;
  for(const p of [left,right]){
    const s=p.side;
    placeFoot(s==='_l'?1:-1,b['thigh'+s],b['calf'+s],b['foot'+s],p.roll,p.x,p.y-hip,p.z);
  }
}
