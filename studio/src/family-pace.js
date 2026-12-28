// A calf already trailing its guardian may stop to investigate the grass.
// Only use open, dry stretches with enough space for the pair to walk
// abreast. They keep their trail, destination and original arrival time.
const {min,max,abs,round,sin,cos,sign,sqrt}=Math;
const ramp=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
export function familyPass(leg,members){
  if(leg.len<72||leg.day.afterDark||leg.day.wet||leg.duration<48)return;
  const c=cos(leg.axis),s=sin(leg.axis);
  for(const calf of members){
    if(!calf.withAdult)continue;
    const {dx,dz,size,phase}=calf.withAdult;
    const behind=dz*s-dx*c,side=dx*s+dz*c;
    if(behind<2||behind>4.1||abs(side)<1.86||abs(side)>3.38)continue;
    const adult=members.find(m=>m.phase===phase);
    if(!adult)continue;
    // Leave room for the adult's shoulder to pivot towards the calf.
    const width=1.64*(size+calf.size)+.24;
    // The rear of the herd leaves the last feeding patch later.
    const lag=new Set(members.filter(m=>!m.young&&!members.some(q=>q.withAdult?.phase===m.phase)&&
      (adult.x-m.x)*c-(adult.z-m.z)*s>7));
    return {adult,calf,side:sign(side),behind,inset:side-sign(side)*width,paths:new Map(),lag};
  }
}

// Integrate a trapezoidal velocity profile. Every stop falls on a whole
// stride boundary so the last foot settles before a pause. Inverting the
// same profile lets a foraging egret leave before the next step.
function walk(from,to,begin,end,up,down,stride){
  const duration=end-begin,v=(to-from)/(duration-(up+down)*.5);
  function metres(t){
    const u=t-begin,r=end-t;
    if(u<=0)return from;
    if(r<=0)return to;
    if(u<up)return from+v*u*u/(2*up);
    if(r<down)return to-v*r*r/(2*down);
    return from+v*(u-up*.5);
  }
  function time(d){
    const a=(d-from)/v,b=(to-d)/v;
    if(a<up*.5)return begin+sqrt(max(0,2*up*a));
    if(b<down*.5)return end-sqrt(max(0,2*down*b));
    return begin+a+up*.5;
  }
  return {from,to,begin,end,metres,time,stride,
    speed:t=>v*max(0,min(1,(t-begin)/up,(end-t)/down))};
}

// Shorten the calf's first push and final braking step, leaving its
// longest strides for mid-crossing. The inverse drives the body clock
// from the same curve as the four stationary footprints.
const distanceAt=u=>u-.45*u*(1-u)*(1-2*u);
function phaseAt(f){
  let u=f;
  for(let i=0;i<4;i++)u-=(distanceAt(u)-f)/(.55+2.7*u*(1-u));
  return u;
}

export function familyPace(leg,m,start,duration){
  const {adult,calf,behind,inset,side,paths}=leg.hurry;
  if(paths.has(m))return paths.get(m);
  const small=m===calf,mother=m===adult;
  const len=leg.len,stop=10.68,wait=5.84,join=stop+behind-1.24;
  const stride=m.young?1.39*m.size/.5:2.47*m.size;
  const last=small?join:stop;
  const segments=[];
  if(mother||small){
    if(small){
      segments.push(walk(0,wait,0,6.34,2.17,1.54,stride));
      segments.push(walk(wait,join,9.98,13.58,1.13,1.4,1.89*m.size/.5));
    }else segments.push(walk(0,stop,0,8.28,2.12,2.4,stride));
    // Walk on together. The calf gradually returns to its original
    // place alongside the adult as the family spreads out again.
    segments.push(walk(last,len,small?16.74:17.32,duration,2.64,4.17,stride));
  }else segments.push(walk(0,len,0,duration,2.94+.75*cos(m.phase),4.17,stride));
  const current=t=>segments.find(part=>t<part.end)??segments.at(-1);
  const catchup=small?segments[1]:null;
  for(const part of segments){
    part.fraction=u=>(part.from+(part===catchup?distanceAt(u):u)*(part.to-part.from))/len;
    part.f0=part.from/len;part.span=(part.to-part.from)/len;
  }
  // A trailing adult passing the waiting pair needs room for both
  // shoulders. Move its route out before placing any of its feet.
  const lateral=(m.x-adult.x)*sin(leg.axis)+(m.z-adult.z)*cos(leg.axis);
  const clear=!small&&!mother&&lateral*side<0&&abs(lateral)<4.5;
  const path={
    position:t=>current(t-start).metres(t-start)/len,
    when:f=>(segments.find(part=>part.to>=f*len)??segments.at(-1)).time(f*len)/duration,
    inward:small?f=>-inset*ramp((f*len-wait)/(join-wait))*(1-ramp((f*len-join-8)/(len-join-8))):
      clear?f=>-side*(4.5-abs(lateral))*ramp(f*len/12)*(1-ramp((f*len-30)/30)):null,
    cue:small||mother?t=>{
      const age=t-start;
      if(age>=2.7&&age<=19.6)return {age,side,small};
    }:null,
    turn:mother?t=>{
      const age=t-start;
      if(age<8.28||age>=17.32)return;
      const back=age>=15;
      const u=ramp(back?(age-15)/2.31:(age-8.28)/2.51);
      const swing=-side*1.01;
      return {base:back?swing:0,change:back?-swing:swing,u};
    }:null,
    steps(t,f,length){
      const age=t-start,part=current(age),speed=part.speed(age);
      // Two short end strides together replace one full stride.
      const steps=max(2,round(length*part.span/part.stride)+(part===catchup?1:0));
      const fraction=max(0,min(1,(f-part.f0)/part.span));
      const gait=max(0,min(1,(speed/sqrt(9.81*1.94*m.size)-.2)/.83));
      return {steps,progress:steps*(part===catchup?phaseAt(fraction):fraction),
        fraction:part.fraction,gait,rush:small?ramp((speed-1.4)/1.52):.28*ramp((speed-.65)/1.12)};
    }
  };
  paths.set(m,path);
  return path;
}
