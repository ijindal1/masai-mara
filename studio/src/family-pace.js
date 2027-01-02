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
    const width=1.185*(size+calf.size)+.139;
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

// Give the pair time to settle cheek to trunk. Only the gesture clock
// eases here. The herd, breathing, wind and bird keep moving in real time.
const hold=1.8;
function gestureAge(age){
  const u=max(0,min(1,(age-13.92)/(hold+.94)));
  // Ramp the delay in and out over 20% of the interval at each end.
  const delay=u<.2?2.5*u*u:u>.8? .8-2.5*(1-u)**2:u-.1;
  return age-hold*delay/.8;
}

// Take the first few metres at the calf’s pace, gradually recovering
// the normal travelling speed further along the trail. The inverse is
// also used to time the footsteps and the next egret flight.
function together(from,to,begin,end,up,stride){
  const settle=4.9,blend=4,cruise=1.32;
  const baseDistance=cruise*(end-begin-up/2-4.17/2);
  const extra=(to-from-baseDistance)/(end-begin-settle-blend/2-4.17/2);
  const change=t=>max(0,min(blend,t-begin-settle));
  const speed=t=>cruise*max(0,min(1,(t-begin)/up,(end-t)/4.17))
    +extra*min(change(t)/blend,max(0,(end-t)/4.17));
  function metres(t){
    if(t<=begin)return from;
    if(t>=end)return to;
    if(t<begin+up)return from+cruise*(t-begin)**2/(2*up);
    if(t>end-4.17)return to-(cruise+extra)*(end-t)**2/(2*4.17);
    const u=change(t);
    return from+cruise*(t-begin-up/2)+extra*(u*u/(2*blend)+max(0,t-begin-settle-blend));
  }
  function time(d){
    let l=begin,r=end;
    for(let i=0;i<32;i++){
      const mid=(l+r)/2;
      if(metres(mid)<d)l=mid;else r=mid;
    }
    return (l+r)/2;
  }
  return {from,to,begin,end,metres,time,stride,speed};
}
// Shorten the calf’s first push and final braking step.
const distanceAt=u=>u-.45*u*(1-u)*(1-2*u);
function phaseAt(f){
  let u=f;
  for(let i=0;i<4;i++)u-=(distanceAt(u)-f)/(.55+2.7*u*(1-u));
  return u;
}

// Two short strides feed into the regular walking cadence. Use the
// inverse for animation so the pads still land at the same trail points.
function leaving(part,count,shorten){
  const travel=t=>t-shorten*(1-max(0,1-t*.5)**2);
  const total=travel(count);
  const phase=f=>{
    const x=f*total,b=1-shorten;
    return x>=2-shorten?x+shorten:2*x/(b+sqrt(b*b+shorten*x));
  };
  return {count,phase,fraction:u=>part.f0+part.span*travel(u*count)/total};
}

export function familyPace(leg,m,start,duration){
  const {adult,calf,behind,inset,side,paths}=leg.hurry;
  if(paths.has(m))return paths.get(m);
  const small=m===calf,mother=m===adult;
  const len=leg.len,stop=10.68,wait=5.84,join=stop+behind-2.10;
  const stride=m.young?1.39*m.size/.5:2.47*m.size;
  const last=small?join:stop;
  const segments=[];
  if(mother||small){
    if(small){
      segments.push(walk(0,wait,0,6.34,2.17,1.54,stride));
      segments.push(walk(wait,join,10.15,13.25,1.05,1.28,1.89*m.size/.5));
    }else segments.push(walk(0,stop,0,8.28,2.12,2.4,stride));
    // Walk on together. The calf gradually returns to its original
    // place alongside the adult as the family spreads out again.
    segments.push(together(last,len,(small?15.98:16.82)+hold,duration,small?1.72:1.96,stride));
  }else segments.push(walk(0,len,0,duration,2.94+.75*cos(m.phase),4.17,stride));
  const current=t=>segments.find(part=>t<part.end)??segments.at(-1);
  const catchup=small?segments[1]:null;
  const departure=mother||small?segments.at(-1):null;
  const turnEnd=17.68+hold;
  // The adult starts walking during the last sidestep. Advance the
  // next set of prints by exactly the ground covered in the turn.
  const exit=mother?{start:stop/len,end:departure.metres(turnEnd)/len}:null;
  for(const part of segments){
    part.fraction=u=>(part.from+(part===catchup?distanceAt(u):u)*(part.to-part.from))/len;
    part.f0=part.from/len;part.span=(part.to-part.from)/len;
    if(mother&&part===departure){part.f0=exit.end;part.span=1-exit.end}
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
      if(age>=2.7&&age<=19.6+hold)return {age:gestureAge(age),side,small};
    }:null,
    turn:mother?t=>{
      const age=t-start;
      if(age<8.28||age>=turnEnd)return;
      const back=age>=15.09+hold;
      const along=back?(age-15.09-hold)/(turnEnd-15.09-hold):(age-8.28)/2.51;
      const u=ramp(along);
      // Her bearing levels out as the step rhythm continues into the
      // first stride. A waiting animal plants all four and stops.
      const phase=back?u+.848*(along-u)*ramp(2*along-1):u;
      const swing=-side*1.24;
      return {base:back?swing:0,change:back?-swing:swing,u,phase,exit:back?exit:null};
    }:null,
    steps(t,f,length){
      const age=t-start,part=current(age),speed=part.speed(age);
      // Two short end strides together replace one full stride.
      const steps=max(2,round(length*part.span/part.stride)+(part===catchup?1:0));
      const fraction=max(0,min(1,(f-part.f0)/part.span));
      const off=part===departure;
      if(off&&part.walk?.count!==steps)part.walk=leaving(part,steps,small?.61:.44);
      const progress=off?part.walk.phase(fraction):steps*(part===catchup?phaseAt(fraction):fraction);
      // Give the leading forefoot longer to travel into the full stride.
      const open=off?ramp(progress/.47)*(1-ramp((progress-.93)/1.4)):0;
      const release=mother&&off?ramp(progress/.15):1;
      const gait=min(1,max(0,(speed/sqrt(9.81*1.94*m.size)-.2)/.83)+open*(small?.11:.223));
      return {steps,progress,fraction:off?part.walk.fraction:part.fraction,gait:gait*release,
        rush:small?ramp((speed-1.4)/1.52):.28*release*ramp((speed-.65)/1.12)};
    }
  };
  paths.set(m,path);
  return path;
}
