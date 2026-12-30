// The visitor is a point in the reserve. Looking back still works from
// a different stretch of road, and does not follow a player panning away.
import {Vector3,Quaternion,Euler,MathUtils} from 'three';
import {wrap} from './wheel.js';
const {smoothstep,lerp}=MathUtils;
const {atan2,hypot,sin,abs}=Math;
const point=new Vector3(),turn=new Quaternion(),parent=new Quaternion(),angle=new Euler();
const pulse=(t,a,b,c,d)=>smoothstep(t,a,b)*(1-smoothstep(t,c,d));
const faces=new WeakMap();
function parts(rig){
  let face=faces.get(rig);
  if(!face){
    const bones=rig.mesh.skeleton.bones;
    face={ears:bones.filter(v=>v.name==='ear'),blink:bones.find(v=>v.name==='blink'),
      jaw:bones.find(v=>v.name==='jaw'),brush:bones.filter(v=>v.name==='caudal')};
    faces.set(rig,face);
  }
  return face;
}

function watch(head,eye,weight,tilt,roll,side=0){
  // Resolve the look in world space after the neck has lifted. The
  // head compensates for a sloping bank and for the moving shoulder.
  head.getWorldPosition(point);
  const dx=eye.x-point.x,dz=eye.z-point.z;
  const pitch=atan2(eye.y-point.y,hypot(dx,dz))+tilt;
  angle.set(roll,atan2(-dz,dx)+side,pitch,'YZX');
  turn.setFromEuler(angle);
  head.parent.getWorldQuaternion(parent).invert();
  head.quaternion.slerp(parent.multiply(turn),weight);
}

function browse(rig,a,eye,yaw,near){
  const b=a.browse;
  // The springing twig clears the muzzle first. One ear catches a
  // rustle, then the two neck joints carry the poll up in succession.
  // Between bites she pauses to check her surroundings occasionally.
  // Carry a glance across the boundary of two feeding cycles.
  if((b.cycle-(b.t<3?1:0))%3)return;
  const t=b.t<3?b.t+b.period:b.t;
  const interest=near*(a.branchContact??b.settled);
  const ear=interest*pulse(t,5.58,5.96,b.period+.48,b.period+1.81);
  const lift=interest*pulse(t,5.93,7.64,b.period+.63,b.period+2.06);
  const fix=interest*pulse(t,6.12,7.91,b.period+.73,b.period+2.14);
  if(!ear&&!lift&&!fix)return;
  const {head}=rig,{ears,jaw,blink}=parts(rig);
  const upper=head.parent,lower=upper.parent;
  const leading=yaw>0?0:1;
  for(let i=0;i<2;i++){
    const flick=pulse(t,5.64,5.88,5.96,6.42);
    ears[i].rotation.y=lerp(ears[i].rotation.y,(i?1:-1)*(.37+.063*sin(t*4))
      +(i===leading?.39*flick:.12)*Math.sign(yaw),ear);
    ears[i].rotation.z+=ear*(i===leading?.21:-.07);
    if(i!==leading)ears[i].rotation.y+=.61*pulse(t,8.34,8.52,8.58,8.93)*ear;
  }
  lower.rotation.z=lerp(lower.rotation.z,.105+.013*sin(t*2),lift);
  upper.rotation.z=lerp(upper.rotation.z,.075+.014*sin(t*2-.6),lift);
  lower.rotation.y=lerp(lower.rotation.y,.15*yaw,lift);
  upper.rotation.y=lerp(upper.rotation.y,.25*yaw,fix);
  jaw.rotation.z=lerp(jaw.rotation.z,.041-.013*sin(5.7*t),fix);
  jaw.rotation.y*=1-.9*fix;
  blink.scale.y=lerp(blink.scale.y,1-.91*pulse(t,8.62,8.75,8.8,9.01),fix);
  // One eye remains on the observer as she turns back to the tree.
  const side=Math.sign(yaw)*(.052+.31*smoothstep(t,8.54,9.77));
  watch(head,eye,fix,.032+.019*sin(t*2.87),.057*sin(t*2.16),-side);
}

function perch(rig,a,eye,t,near){
  // The last joints of the dangling brush betray her before the rest
  // of her moves. The near ear then turns toward her landing place.
  const listen=near*pulse(t,-13.72,-12.29,-7.11,-6.18);
  // On the way out, check the landing site before committing to it.
  const drop=near*pulse(t,-7.63,-5.88,-.47,.25);
  if(!listen&&!drop)return;
  const fix=near*pulse(t,-12.99,-10.72,-7.52,-6.02);
  const {ears,blink,jaw,brush}=parts(rig);
  const tick=pulse(t,-8.04,-7.82,-7.69,-7.36);
  for(let i=0;i<brush.length;i++){
    const k=(i+1)/brush.length,u=t+12.62-.36*k;
    brush[i].rotation.x+=.238*listen*k*k*pulse(u,-.24,.14,.21,.65);
  }
  for(let i=0;i<2;i++){
    const s=i?1:-1;
    ears[i].rotation.y=lerp(ears[i].rotation.y,s*(.16+.038*sin(2.83*t)+tick*(i?-.65:.15)),listen);
    ears[i].rotation.x=lerp(ears[i].rotation.x,-s*(.13+.06*sin(t*1.17)),listen);
  }
  jaw.rotation.z*=1-.91*fix;
  blink.scale.y=lerp(blink.scale.y,1-.76*pulse(t,-7.71,-7.61,-7.57,-7.39),fix);
  watch(rig.head,eye,fix,-.068+.016*sin(t*2.3),.039*sin(t*2.16));
  rig.head.rotation.z-=drop*(.308+.067*sin(1.43*t)+.092*pulse(t,-3,-1.9,-1.05,-.3));
  rig.head.rotation.y-=drop*.094;
}

function pair(rig,a,ctx){
  const {entry,sec}=ctx.log;
  const index=entry.actors.indexOf(a.id);
  if(index<0)return;
  const other=ctx.creatures.find(b=>b.id===entry.actors[1-index]);
  if(!other)return;
  // The leader checks the lagging companion. The second giraffe
  // answers later without losing the two neck dips in every stride.
  const t=sec-(index?2.27:0);
  const turn=pulse(t,3.11,5.31,6.65,8.67);
  const perk=pulse(t,2.78,3.61,5.61,7.81);
  if(!turn&&!perk)return;
  const yaw=wrap(atan2(a.z-other.z,other.x-a.x)-a.angle);
  const amount=MathUtils.clamp(yaw,-1.8,1.8)*turn;
  const {head}=rig,{ears}=parts(rig);
  const upper=head.parent,lower=upper.parent;
  lower.rotation.y+=.22*amount;
  upper.rotation.y+=.31*amount;
  head.rotation.y+=.47*amount;
  head.rotation.z+=(index?.08:-.033)*turn;
  ears[yaw>0?0:1].rotation.y+=.59*Math.sign(yaw)*perk;
  if(index){
    // The near ear swivels first. Lift the chin on the next breath,
    // letting the poll follow the neck back into the walking rhythm.
    const listen=pulse(sec,6.21,6.53,6.81,7.26);
    const lift=pulse(sec,6.4,6.94,7.08,7.73);
    ears[0].rotation.y+=.58*listen;
    ears[0].rotation.z-=.46*listen;
    lower.rotation.z+=.065*lift;
    upper.rotation.z+=.072*lift;
    head.rotation.z+=.14*pulse(sec,6.53,6.99,7.14,7.58);
  }
}

export function treelineAttention(rig,a,ctx){
  if(a.kind==='Giraffe'&&ctx.log?.entry.id==='giraffe')return pair(rig,a,ctx);
  if(!a.browse&&!a.trip)return;
  if(ctx.flight)return;
  const eye=ctx.log?.eye??ctx.driver;
  const dx=eye.x-a.x,dz=eye.z-a.z;
  const yaw=wrap(atan2(-dz,dx)-a.angle);
  const near=(1-smoothstep(hypot(dx,dz),19,35))*(1-smoothstep(abs(yaw),1.21,1.61));
  if(!near)return;
  const target=ctx.log?.eye??{x:eye.x,z:eye.z,y:ctx.height(eye.x,eye.z)+1.87};
  if(a.browse)browse(rig,a,target,yaw,near);
  else if(a.perch||a.activity==='spring')perch(rig,a,target,ctx.animalTime-a.launch,near);
}
