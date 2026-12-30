// The herd AI chooses a new pair of pastures on each journey. Work in
// the frame of its travel axis, in metres. Both tangent and hoof positions
// are available at any point, even after a replay or a map jump.
import {followTrail} from './herd-trail.js';
import {deflect} from './avoid-cover.js';
const {atan2,sin,cos,hypot,min,max,abs,ceil,round,PI}=Math;
const wrap=t=>atan2(sin(t),cos(t));
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const centre={x:0,z:0,c:1,s:0};

function detour(arc,f){
  const {len,bend,forward,side,obstacles}=arc;
  const {x,z,X,Z,c,s}=obstacles[0];
  const off=sin(PI*f),along=len*f+forward*off,lateral=4*f*(1-f)*bend+side*off;
  const u={x:x+X+c*along+s*lateral,z:z+Z-s*along+c*lateral,phase:f*len};
  for(const piece of obstacles)deflect(u,piece);
  const dx=u.x-x-X,dz=u.z-z-Z;
  return {x:dx*c-dz*s,z:dx*s+dz*c};
}

export function onArc(arc,f){
  if(arc.trail)return followTrail(arc.trail,f);
  if(arc.obstacles){
    const u=detour(arc,f),step=.072/arc.len;
    const a=detour(arc,max(0,f-step)),b=detour(arc,min(1,f+step));
    const dx=b.x-a.x,dz=b.z-a.z,d=hypot(dx,dz);
    u.c=d>1e-6?dx/d:1;u.s=d>1e-6?-dz/d:0;
    return u;
  }
  const {len,bend,forward,side}=arc;
  const off=sin(PI*f),rate=PI*cos(PI*f);
  const dx=len+forward*rate,dz=4*(1-2*f)*bend+side*rate;
  const scale=1/hypot(dx,dz);
  return {x:len*f+forward*off,z:4*f*(1-f)*bend+side*off,c:dx*scale,s:-dz*scale};
}

export function fieldSteps(trip,motion,member,t,rate){
  const padded=member.kind==='Elephant';
  const long=member.kind==='Giraffe'||padded,size=member.size;
  const {f,bend,start,end}=motion,walking=t>=start&&t<end;
  const {trail}=motion,len=trail?.length??trip.len,axis=trail?0:trip.axis;
  const rest=member.angle;
  const time=walking?0:t<start?start-t:t-end;
  const still={progress:0,steps:1,at:centre,angle:rest,size,long,weight:0};
  if(time>=5.61||len<(trail?.001:1.5))return still;
  const delta=rest-axis;
  const arc={len,bend,trail,obstacles:motion.obstacles,forward:.34*cos(delta),side:-.34*sin(delta)};
  const at=onArc(arc,f),tangent=axis+atan2(at.s,at.c);
  if(walking){
    const length=trail?len:len+8*bend*bend/(3*len);
    if(padded&&motion.pace){
      const pivot=motion.pace.turn?.(t);
      if(pivot){
        const {base,change,u,exit,phase=u}=pivot;
        let angle=tangent+base,rotation=change,travel;
        if(exit){
          // The front of the next plant is down the trail, including
          // any bend. Express both stations in the current body frame.
          const a=onArc(arc,exit.start),b=onArc(arc,exit.end);
          angle=axis+atan2(a.s,a.c)+base;
          rotation+=atan2(b.s*a.c-b.c*a.s,b.c*a.c+b.s*a.s);
          const heading=angle+u*rotation-axis;
          const c=cos(heading)/size,s=sin(heading)/size;
          const station=p=>({x:(p.x-at.x)*c-(p.z-at.z)*s,z:(p.x-at.x)*s+(p.z-at.z)*c});
          travel={from:station(a),to:station(b),bearing:2*u};
        }
        const turn=u*rotation;
        return {turn:rotation,angle:angle+turn,travel,steps:2,progress:2*phase,
          at:{x:0,z:0,c:cos(turn),s:sin(turn)},size,long,weight:4*phase*(1-phase)};
      }
      return {arc,at,angle:tangent,size,long,weight:1,...motion.pace.steps(t,f,length)};
    }
    const steps=max(2,round(length*rate/(2*PI*size)*(padded?1.048:1)));
    return {arc,progress:f*steps,steps,at,angle:tangent,size,long,weight:1};
  }
  // The head leads, then the feet paddle through the change of bearing.
  // The last four placements open into the same stance as the first
  // four on the walking arc. The rest head pose faces the browsing tree.
  const before=t<start,change=wrap(before?tangent-rest:rest-tangent);
  const extent=abs(change);
  const duration=padded?min(5.59,1.73+1.37*extent):(long?1.54:1.17)+(long?1.25:1.04)*extent;
  if(time>=duration||extent<.002)return still;
  const x=before?1-time/duration:time/duration;
  const fraction=ease(x),steps=max(1,ceil(extent/(padded?.437:long?.572:.687)));
  const turn=fraction*change;
  const weight=ease(extent/.48)*4*x*(1-x);
  return {turn:change,progress:fraction*steps,steps,at:{x:0,z:0,c:cos(turn),s:sin(turn)},
    angle:(before?rest:tangent)+turn,size,long,weight,lead:.38*weight*Math.sign(change)};
}

export function plantAt(path,step){
  if(path.arc){
    const u=step/path.steps;
    return onArc(path.arc,path.fraction?path.fraction(u):u);
  }
  if(path.turn){
    const angle=path.turn*step/path.steps;
    return {x:0,z:0,c:cos(angle),s:sin(angle)};
  }
  return centre;
}
