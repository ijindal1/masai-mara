// A possible outcome of a short pursuit, computed once for a home range.
// The whole interaction is sampled in world time, not triggered by sight.
import {dist,clamp} from './reserve.js';
const {sin,cos,atan2,min,max,PI}=Math;
const smooth=(a,b,x)=>{const f=clamp((x-a)/(b-a),0,1);return f*f*(3-2*f)};
const heading=(a,b)=>atan2(a.z-b.z,b.x-a.x);
function shift(p,axis,forward,lateral=0){
  return {x:p.x+cos(axis)*forward+sin(axis)*lateral,z:p.z-sin(axis)*forward+cos(axis)*lateral};
}
function line(origin,end,k){
  return {x:origin.x+(end.x-origin.x)*k,z:origin.z+(end.z-origin.z)*k};
}
function run(t,T){
  const k=clamp(t/T,0,1);
  return k*k*(2.65-1.65*k);
}
export function defence(l,m,choice){
  const c=l.cat;
  if(!c.chase||m.kind!=='Wildebeest'||m.young||l.len<34||choice>.58)return;
  const launch={x:l.from.x+m.x,z:l.from.z+m.z};
  const target={x:l.to.x+m.x,z:l.to.z+m.z};
  const distance=dist(launch,c.launch);
  if(distance<8||distance>39)return;
  const brace=shift(launch,l.axis,min(l.len*.42,16.4),l.curve*.56);
  // Allow for both the neck reach of this individual and the lioness’s
  // muzzle. The evasive step begins with the shoulder movement, before
  // the lowered horns reach the position of her face.
  const standOff=3.882+1.43*(m.size-1.044);
  const axis=heading(c.launch,brace),near=shift(brace,axis,-standOff);
  const sprint=dist(c.launch,near);
  if(sprint<17||sprint>49||Math.cos(l.axis-axis)<.47)return;
  const closing=clamp(sprint/9.15,3.29,5.68);
  const dash=dist(launch,brace);
  const sprintTime=min(closing-1.07,dash/7.51);
  const flank=sin(l.axis-axis)>0?-1:1;
  const quit=shift(brace,axis,-7.4,4.56*flank);
  c.duel={standOff,brace,axis,launch,target,sprint,closing,dash,sprintTime,near,flank,quit};
}
export function stand(l,m,t,hunter){
  const c=l.cat,g=c.duel;
  if(!g||!hunter&&m.i!==c.target)return;
  const elapsed=t-l.depart;
  if(elapsed<0)return;
  const {standOff,brace,axis,launch,target,sprint,closing,dash,sprintTime,near,flank,quit}=g;
  const u=elapsed-closing;
  const surge=smooth(.51,1.08,u),feint=smooth(-.12,.42,u);
  const slip=smooth(.634,1.25,u),retreat=smooth(1.19,3.14,u);
  if(hunter){
    const approach=dist(c.hide,c.launch);
    if(u<0){
      const p=run(elapsed,closing);
      return {...line(c.launch,near,p),phase:approach+sprint*p,runMeters:sprint*p,flight:true,stalk:1-smooth(0,.25,p),
        lock:smooth(-.43,0,u),stand:u>-.13};
    }
    if(u<4.7){
      const back=7.4-standOff+.525-1.05;
      const check=shift(brace,axis,-standOff+.525*feint-1.05*slip-back*retreat,(1.48*slip+3.08*retreat)*flank);
      const leap=sin(PI*slip);
      const step=sprint+.525*feint+1.815*slip+Math.hypot(back,3.08)*retreat;
      return {...check,phase:approach+step,runMeters:step,
        stand:true,lock:1-smooth(1.58,4.7,u),leap,flight:slip>0&&slip<1,
        backstep:smooth(.61,1.24,u)*(1-smooth(3.19,3.61,u))};
    }
    const travel=dist(quit,c.den);
    const pace=run(u-6.4,min(l.period-l.depart-closing-7.5,max(14,travel/1.87)));
    const turn=sprint+2.34+Math.hypot(7.4-standOff+.525-1.05,3.08);
    return {...line(quit,c.den,pace),phase:approach+turn+travel*pace,runMeters:turn};
  }
  if(elapsed<sprintTime){
    const f=run(elapsed,sprintTime);
    const p=line(launch,brace,f);
    return {...p,phase:dash*f,runMeters:dash*f,flight:true};
  }
  const release=smooth(2.01,3.57,u);
  const charge=1.18*(surge-release);
  const p=shift(brace,axis,-charge,-.4*flank*(slip-release));
  const lock=smooth(-.86,.36,u)*(1-smooth(2.24,3.91,u));
  if(u<4.8)return {...p,phase:dash+1.18*(surge+release),runMeters:dash,
    stand:true,lock,charge:sin(PI*surge)};
  const home=dist(brace,target),limit=l.period-l.depart-closing-6.9;
  const fast=min(21,home*.71);
  const first=run(u-4.8,fast/7.1);
  const slow=run(u-4.8-fast/7.1,min(limit-fast/7.1,max(4,(home-fast)/1.84)));
  const metres=first*fast+(home-fast)*slow;
  return {...line(brace,target,metres/home),phase:dash+2.36+metres,runMeters:dash+fast*first,flight:first<1};
}
