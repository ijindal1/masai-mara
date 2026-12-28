import {besideFlank} from './calves.js';

// Long crossings of open ground can include a short coordinated hurry.
// Redistribute distance within the existing walk, so the family still
// arrives on its own trail at the same time as before.
const {min,max,cos,round,PI}=Math;
const rise=2.82,coast=2.67,fall=2.88;
const length=rise+coast+fall,area=coast+.5*(rise+fall),samples=36;
const ramp=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
// Integral of the smooth ramp, continued at unit speed after the rise.
const integral=t=>t<=0?0:t>=1?t-.5:t*t*t*(1-.5*t);

export function familyPass(leg,members){
  if(leg.len<61||leg.day.afterDark||leg.day.wet||leg.duration<32||
     !members.some(m=>m.young))return;
  const first=leg.depart+members[0].delay+7.1;
  // A single distance gain for the group keeps the adults together.
  const pace=leg.len/(leg.duration*.85);
  const boost=min(2.36,max(0,3.96-pace),leg.len*.19/area);
  if(boost<.75)return;
  return {first,boost,paths:new Map()};
}

export function familyPace(leg,m,start,duration,progress){
  const {first,boost,paths}=leg.hurry;
  if(paths.has(m))return paths.get(m);
  // The front animals draw the rest after them. A calf starts just
  // behind its own adult and makes up ground as the adult slows down.
  const phase=m.withAdult?.phase??m.phase;
  const begin=first+.39*(1-cos(phase))+(m.young?.19:0);
  const end=start+duration;
  function position(t){
    const age=t-begin;
    const gain=rise*integral(age/rise)-fall*integral((age-rise-coast)/fall);
    const walk=progress(t-start,duration);
    const f=t<=start?0:t>=end?1:walk+(gain-area*walk)*boost/leg.len;
    return besideFlank(leg,m,f);
  }
  // Invert the very same distance function for the egrets, so they
  // leave before the elephant reaches them even during acceleration.
  function when(f){
    if(f<=0)return 0;
    if(f>=1)return 1;
    let lo=0,hi=1;
    for(let n=0;n<19;n++){
      const u=(lo+hi)*.5;
      if(position(start+duration*u)<f)lo=u;else hi=u;
    }
    return (lo+hi)*.5;
  }
  // Integrate strides per metre along the route. A longer fast step
  // must shift the next foothold, never an already planted foot.
  const distance=[0],cycles=[0];
  let rate=1;
  function mark(f,next){
    const df=f-distance.at(-1);
    if(df>0){
      distance.push(f);
      cycles.push(cycles.at(-1)+df*(rate+next)*.5);
    }
    rate=next;
  }
  const stretch=m.young?.30:.21;
  for(let i=0;i<=samples;i++){
    const t=length*i/samples;
    const rush=ramp(t/rise)*ramp((length-t)/fall);
    mark(position(begin+t),1-stretch*rush);
  }
  mark(1,1);
  const total=cycles.at(-1);
  function sample(x,inTable,outTable){
    let lo=0,hi=inTable.length-1;
    while(hi-lo>1){
      const i=(lo+hi)>>1;
      if(inTable[i]<x)lo=i;else hi=i;
    }
    return outTable[lo]+(outTable[hi]-outTable[lo])*(x-inTable[lo])/(inTable[hi]-inTable[lo]);
  }
  const path={position,when,
    steps:(len,frequency)=>max(2,round(len*frequency*total/(2*PI*m.size))),
    progress:f=>sample(f,distance,cycles)/total,
    fraction:u=>sample(u*total,cycles,distance),
    rush:t=>ramp((t-begin)/rise)*ramp((begin+length-t)/fall)};
  paths.set(m,path);
  return path;
}
