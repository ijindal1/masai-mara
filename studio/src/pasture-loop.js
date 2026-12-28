// A travelling animal needs the tangent at each *hoof*, including on the
// inside of a bend. Integrate the distance along a closed uniform cubic.
// A stop is a four-foot stance at an integer number of full strides.
import {plantAt} from './field-steps.js';
const {hypot,floor,sin,cos,max,min,PI,atan2}=Math;
const wrap=x=>x-floor(x),tau=2*PI;

export function pastureLoop(x,z,w,h,yaw,direction,phase,grade=0){
  const knots=10,subdivisions=32,count=knots*subdivisions;
  const points=Array.from({length:knots},(_,i)=>{
    const a=yaw+direction*tau*i/knots;
    const r=1.068+(grade?.024:.045)*cos(3*a+phase)+.027*sin(2*a-phase);
    const dx=w*r*sin(a);
    return [x+dx,z+h*r*cos(a)+grade*dx];
  });
  const path=[];
  let length=0;
  for(let i=0;i<=count;i++){
    const j=floor(i/subdivisions),u=i/subdivisions-j,v=1-u;
    const sample=k=>{
      const at=d=>points[(j+d+knots)%knots][k];
      const a=at(-1),b=at(0),c=at(1),d=at(2);
      return [(a*v*v*v+b*(4-6*u*u+3*u*u*u)+c*(4-6*v*v+3*v*v*v)+d*u*u*u)/6,
        .5*((b-a)*v*v+(c-b)*(1+2*u*v)+(d-c)*u*u)];
    };
    const [lx,dx]=sample(0),[lz,dz]=sample(1),step=hypot(dx,dz);
    const prev=path[i-1];
    const c=dx/step,s=-dz/step;
    // A long-legged walker takes shorter, slower steps on sharp turns.
    // Weight distance by change in tangent and keep its local conversion
    // to metres for the driver, dust and the ground-speed readout.
    let rate=1;
    if(prev){
      const ds=hypot(lx-prev.x,lz-prev.z);
      const bend=Math.abs(atan2(s*prev.c-c*prev.s,c*prev.c+s*prev.s))/ds;
      const cost=1+max(0,bend-(w>3?.31:.53))*(w>3?1.34:.811);
      length+=ds*cost;
      rate=1/cost;
    }
    path.push({x:lx,z:lz,c,s,d:length,rate});
  }
  path[0].rate=path[count].rate;
  function locate(m){
    const distance=m<0||m>=length?wrap(m/length)*length:m;
    let a=0,b=count;
    while(b-a>1){
      const mid=(a+b)>>1;
      if(path[mid].d<distance)a=mid;else b=mid;
    }
    const l=path[a],r=path[b],u=(distance-l.d)/(r.d-l.d);
    const c=l.c+(r.c-l.c)*u,s=l.s+(r.s-l.s)*u;
    const scale=1/hypot(c,s);
    return {x:l.x+(r.x-l.x)*u,z:l.z+(r.z-l.z)*u,c:c*scale,s:s*scale,angle:atan2(s,c),rate:l.rate+(r.rate-l.rate)*u};
  }
  return {length,locate};
}

export const restingPhase=giraffe=>giraffe?.526:.41;
export const landingDelay=(front,rush)=>rush*(front?.08:.078);
const ease=x=>x*x*(3-2*x);
// Clip the first and last swing to the walking bout. Feet that have not
// lifted yet stay at their old standing position. The last four landings
// create the stance held while cropping grass, even if the clock jumps.
export function support(path,front,side,contact,lead){
  const {long,progress,steps}=path;
  const shift=restingPhase(long)+(front?0:lead/tau)+(side>0?0:.5);
  const first=wrap((1+contact)*.5-shift);
  const k=max(0,min(steps-1,floor(progress+.5-first)));
  const centre=k+first+(k===0?.263*(.424-first):k===steps-1?.263*(.576-first):0);
  // As an elephant quickens, let the swing take more of the stride,
  // keeping the landing stations fixed so a planted pad cannot slide.
  // Even at full pace each foot stays down for over half the cycle.
  const reach=(1-contact)/2+landingDelay(front,path.rush||0);
  const start=max(.006,centre-reach);
  const end=min(steps-.006,centre+reach);
  const u=max(0,min(1,(progress-start)/(end-start)));
  return {first,k,u};
}

export function foothold(path,leg,contact,lead,roll=0){
  const {long,steps,locate,length,from,at,size}=path;
  const {first,k,u}=support(path,leg.front,leg.side,contact,lead);
  // The heavy rig's pad sits directly below the shoulder or hip at rest.
  const footX=leg.padded?leg.restX:leg.restX+leg.shin.position.x+leg.foot.position.x;
  const f=roll?ease(max(0,(u-roll)/(1-roll))):ease(u);
  const begin=k===0?k:k+first-.5,end=k+1===steps?k+1:k+first+.5;
  const distance=begin+(end-begin)*f;
  const rest=path.turn?1:(k===0?1-f:0)+(k+1===steps?f:0);
  const stance=(first-.5)*(long?.84:.54)*rest;
  const p=locate?locate(from+distance*length):plantAt(path,distance);
  // An airborne foot follows the bend rather than cutting the chord.
  // The rear hoof arcs outside the front one as the long legs pass.
  const splay=sin(PI*(roll?max(0,(u-roll)/(1-roll)):u))**2;
  const lane=leg.restZ+leg.side*(leg.padded?.052*splay+.058*rest:long?(leg.front?-.035-.045*splay:.054+.169*splay):.027*splay);
  const x=(p.x-at.x)/size+p.c*(footX+stance)+p.s*lane;
  const z=(p.z-at.z)/size-p.s*(footX+stance)+p.c*lane;
  return {reach:x*at.c-z*at.s-footX,lateral:x*at.s+z*at.c-leg.restZ,
    yaw:atan2(p.s*at.c-p.c*at.s,p.c*at.c+p.s*at.s),u};
}

// Convert each contact from the actual elevation of the soil into
// the pitched model frame. Keep terrain samples while a foot is planted.
export function contactHeight(leg,ground,pin,toeX,toeY,clearance=.137){
  const {c,s,cp,sp,size,at,height}=ground;
  const z=leg.restZ+pin.lateral,px=at.x+size*(toeX*c+z*s),pz=at.z+size*(z*c-toeX*s);
  const last=leg.soil;
  if(!last||last.height!==height||Math.abs(px-last.x)+Math.abs(pz-last.z)>.0005){
    leg.soil={height,x:px,z:pz,y:height(px,pz)-.009};
  }
  const elevation=(leg.soil.y-at.y)/size;
  // Keep the upper shoulder inside the skin even beside a steep bank.
  const y=sp*toeX+max(-clearance,min(clearance,elevation-sp*toeX))+toeY;
  return {x:cp*toeX+sp*y,y:cp*y-sp*toeX};
}
