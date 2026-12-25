// Offset the simulated path itself. Position, heading, alarm calls, camera
// targets and hoof contacts all read the same track, including after a jump
// in the reserve clock. An individual chooses a side from the centre of
// its undisturbed arc at the obstacle, never from a particular video frame.
import {elephantTrails} from './herd-trail.js';
const {min,max,abs,cos,sin,hypot,floor,PI}=Math;
function ramp(x){
  const k=max(0,min(1,x));
  return k*k*(3-2*k);
}
// Same deflection for the animal centre, both heading samples and the
// mid-stance positions of feet on either side of that centre.
export function deflect(u,q){
  const {c,s,half,span,len,r,sign,X,Z,hunter,paused,facing}=q;
  const dx=u.x-q.x,dz=u.z-q.z,across=dx*s+dz*c,along=dx*c-dz*s;
  if(abs(along)>span||abs(across)>r+.86)return;
  const k=1-ramp((abs(along)-.7*half)/(span-.7*half));
  let lateral=max(0,r-across*sign)*k;
  if(sign*across<0)lateral*=1-ramp((-across-r*.45)/(r*.55));
  const atEnd=hunter?paused:
    1-ramp(min(u.phase,len-u.phase)/(span+1.6));
  if(atEnd>0){
    const from=u.phase<len*.5;
    const xx=hunter?dx:from?X:X+len*c;
    const zz=hunter?dz:from?Z:Z-len*s;
    const end=hypot(xx,zz);
    const amt=atEnd*max(0,r+.24-hypot(dx,dz));
    u.x+=amt*(end>.0001?xx/end:cos(facing));u.z+=amt*(end>.0001?zz/end:-sin(facing));
    lateral*=1-atEnd;
  }
  u.x+=s*sign*lateral;u.z+=c*sign*lateral;
}
export function aroundCover(cell){
  const trails=elephantTrails(cell);
  return (m,l,p,a,b,hunter)=>{
    const {kind,size}=m;
    if(kind==='Elephant'&&p.motion&&a.motion&&b.motion)return trails(m,l,p,a,b);
    if(p.stand||p.facing||p.spar||p.charge||p.leap||p.play||p.nuzzle)return;
    const half=(kind==='Elephant'?1.08:kind==='Giraffe'?.65:kind==='Hippo'?.91:kind==='Lion'?.43:.503)*size;
    const reach=11+half*2;
    const i0=floor((p.x-reach)/48),i1=floor((p.x+reach)/48);
    const j0=floor((p.z-reach)/48),j1=floor((p.z+reach)/48);
    let blocked;
    for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
      const pieces=cell(i,j).solid;
      for(const q of pieces){
        const u=q.x-p.x,v=q.z-p.z;
        const far=half*3.7+q.r*2.84+(p.motion?3.5:1.9);
        if(u*u+v*v>far*far)continue;
        (blocked??=[]).push(q);
      }
    }
    if(!blocked)return;
    const alpha=hunter?Math.atan2(a.z-b.z,b.x-a.x):l.axis;
    const s=sin(alpha),c=cos(alpha);
    const len=l.len,bow=l.curve+sin(m.phase)*min(1.15,len*.04);
    for(const q of blocked){
      const r=q.r+half+.26;
      const X=l.from.x+m.x-q.x,Z=l.from.z+m.z-q.z;
      const f=len?min(1,max(0,(s*Z-c*X)/len)):0;
      const side=hunter?(p.x-q.x)*s+(p.z-q.z)*c:
        X*s+Z*c+4*f*(1-f)*bow+(kind==='Lion'?.12:.34)*sin(PI*f)*sin(alpha-m.angle);
      const sign=side<0?-1:1;
      const span=2.54*r+half;
      // Use a radial displacement at rest. Its direction depends only
      // on the feeding patch, including at the join between two legs.
      const bend={x:q.x,z:q.z,c,s,half,span,len,r,sign,X,Z,hunter,
        paused:+(abs(b.x-a.x)+abs(b.z-a.z)<.013),facing:m.angle};
      if(p.motion)(p.motion.obstacles??=[]).push(bend);
      deflect(p,bend);deflect(a,bend);deflect(b,bend);
    }
  };
}
