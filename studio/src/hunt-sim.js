// A single encounter with a fixed cast, independent of the camera, frame
// rate and safari clock. Integrate the chase once in metres and seconds,
// then read any instant in either direction. The rig uses radians/metre.
import {walkRate,boundRate} from './feline.js';
import {warningAt} from './warnings.js';

const {sin,cos,exp,hypot,atan2,abs,PI,min,max,ceil,floor}=Math;
const clamp=(v,a,b)=>max(a,min(v,b));
const mix=(a,b,u)=>a+(b-a)*u;
const ease=u=>u<=0?0:u>=1?1:u*u*(3-2*u);
const smooth=(a,b,t)=>ease((t-a)/(b-a));
const wrap=x=>atan2(sin(x),cos(x));
const distance=(a,b)=>hypot(b.x-a.x,b.z-a.z);
const bearing=(a,b)=>atan2(a.z-b.z,b.x-a.x);
const hz=60,duration=20,frames=duration*hz,lionId='hunt/lioness';

// Feeding positions, head bearings, individual size and maximum pace.
// The first animal to see movement may be different from the one pursued.
const grazing=[
  [-32,0,-2.19,1.02,11.7],[-29.6,-4.9,1.2,.94,10.2],[-27.8,6.4,-1.41,.98,10.9],
  [-24.6,-1.5,.7,1.04,10.7],[-22.8,-9.5,1.81,.97,11.1],[-20.7,1.7,-.68,.91,10.6],
  [-19.8,10.6,-1.67,1.05,11.4],[-12.2,-6.2,-1.1,1.01,11.7],[-7.2,-1.6,.96,.99,11.5],
  [-10.2,8.9,-1.1,.94,11.1]
];

function stalk(origin,t,alarm=Infinity){
  // Shorten the last step as the lead grazer looks up.
  const brake=clamp((t-alarm)/.82,0,1);
  const d=min(t,alarm)+.82*brake*(1-.5*brake);
  // Hesitate mid-approach, then take the last two steps. Both the
  // distance detector and the paws sample this same clock. Resume
  // the original path before the zebra can see the moving shoulder.
  const u=PI*min(1,d/4.1);
  const creep=d+.316*sin(2*u)*sin(u)**2;
  return {x:origin.x-58+creep+.082*sin(creep*2*PI/5.2),z:origin.z};
}

function detect(origin,herd){
  // A foraging zebra sees less behind its shoulder. When one looks up,
  // a neighbour's sudden change of posture can cue the next animal.
  let first;
  for(let i=0;!first&&i<=6*hz;i++){
    const cat=stalk(origin,i/hz);
    first=herd.find(m=>distance(cat,m)<=20.805-3*max(0,.56-cos(bearing(m,cat)-m.restAngle)));
    if(first){first.noticedAt=i/hz;first.sourceId=lionId}
  }
  const waiting=new Set(herd);
  while(waiting.size){
    const caller=[...waiting].reduce((a,b)=>a.noticedAt<b.noticedAt?a:b);
    waiting.delete(caller);
    for(const q of waiting){
      const d=distance(q,caller);
      if(d>11.3)continue;
      const turn=1-cos(bearing(q,caller)-q.restAngle);
      const reaction=.158+d/32+.054*turn+.06*sin(q.phase);
      const at=caller.noticedAt+reaction;
      if(at<q.noticedAt){q.noticedAt=at;q.sourceId=caller.id}
    }
  }
  return first;
}

// Integrate a smooth acceleration into forward distance. The initial
// swerve tapers off as a runner settles onto its chosen escape line.
function dash(m,t){
  // Big first push, then smaller gains as the stride lengthens.
  const rise=1.87,u=max(0,t-m.fleeAt),r=min(1,u/rise);
  return m.pace*(rise*r*r*(1-r/3)+max(0,u-rise));
}
function path(m,bend,angle,d){
  const z=d*angle+bend*18*(1-exp(-d/18));
  return {x:m.x+d,z:m.z+z};
}

function chooseRoute(ctx,m,others,first){
  const side=m.z>=ctx.driver.z?1:-1;
  const preference=side*(.044+.069*min(1,abs(m.z-ctx.driver.z)/10));
  const height=ctx.height(m.x,m.z);
  const candidates=[];
  // Rate routes by effort, divergence from the herd and the space left
  // between bodies at the same time, including those slower to turn.
  for(const turn of [0,-.04,.04,-.08,.08,-.12,.12,-.16,.16,-.2,.2]){
    const angle=preference+turn;
    const bend=m===first?.64:side*(.19+.07*sin(m.phase*3));
    let prev=m,y=height,climb=0,grade,blocked=0;
    for(let d=5;d<=dash(m,duration);d+=5){
      const point=path(m,bend,angle,d),h=ctx.height(point.x,point.z);
      if(d===30)grade=100*(h-height)/distance(m,point);
      climb+=max(0,h-y);
      if(ctx.blockedView){
        for(const dz of [0,-.8,.8,-1.6,1.6]){
          const a={x:prev.x,z:prev.z+dz},b={x:point.x,z:point.z+dz};
          if(ctx.blockedView(a,b,y+.09,h+.09)){blocked++;break}
        }
      }
      prev=point;y=h;
    }
    let gap=Infinity;
    for(let t=m.fleeAt;t<=duration;t+=.16){
      const p=path(m,bend,angle,dash(m,t));
      for(const other of others){
        const q=path(other,other.bend,other.angle,dash(other,t));
        gap=min(gap,distance(p,q));
      }
    }
    const cost=abs(turn)*(m===first?5.5:3.8)+climb*.95+blocked*28+48*max(0,3.35-gap)**2;
    candidates.push({cost,climb,angle,bend,grade});
  }
  const best=candidates.reduce((a,b)=>a.cost<b.cost?a:b);
  Object.assign(m,{angle:best.angle,bend:best.bend,routeGrade:best.grade,
    routeCost:max(0,candidates[0].climb-best.climb)});
}

function advance(a,q,lion){
  const dx=q.x-a.x,dz=q.z-a.z,metres=hypot(dx,dz);
  const speed=hz*metres,run=smooth(1.1,5.1,speed);
  const rate=lion?1/mix(1/walkRate,1/boundRate,run):mix(4.63,1.84,run);
  return {...q,speed,run,vx:dx*hz,vz:dz*hz,step:a.step+rate*metres/a.size,size:a.size};
}
function pivot(m,t){
  return smooth(m.noticedAt+.18,m.fleeAt+.21,t);
}
function flee(m){
  const startAngle=-Math.atan(m.bend+m.angle);
  const turn=wrap(startAngle-m.restAngle);
  const samples=[{x:m.x,z:m.z,angle:m.restAngle,size:m.size,step:m.phase,vx:0,vz:0,speed:0,run:0}];
  for(let i=1;i<=frames;i++){
    const t=i/hz,d=dash(m,t),q=path(m,m.bend,m.angle,d);
    // The hindquarters are still coming around as the first hoof pushes off.
    const angle=-Math.atan(m.bend*exp(-d/18)+m.angle)-turn*(1-pivot(m,t));
    samples.push(advance(samples[i-1],{...q,angle},false));
  }
  m.turn=turn;
  return samples;
}

function intercept(a,m,i){
  const b=m.samples[i];
  const aim={x:b.x+.72*b.vx,z:b.z+.72*b.vz};
  return {m,aim,cost:distance(a,aim)+3*abs(wrap(bearing(a,aim)-a.angle))};
}
function pursuit(origin,herd,alarm,launch){
  const samples=[{...stalk(origin,0),step:1.82,angle:0,size:1.02,vx:1,vz:0,speed:1,run:0}];
  const before=stalk(origin,alarm);
  const original=herd.reduce((a,b)=>distance(before,a)<distance(before,b)?a:b);
  let target=original,switchTime=null,margin=Infinity,finish=launch+7.31;
  for(let i=1;i<=frames;i++){
    const t=i/hz,a=samples[i-1];
    if(t<launch){
      const q=stalk(origin,t,alarm);
      samples.push(advance(a,{...q,angle:0},true));continue;
    }
    let choice=intercept(a,target,i);
    // Switching costs time. Commit to the second line once the projected
    // advantage outweighs that cost, avoiding rapid left/right toggles.
    if(!switchTime&&t>=launch+2&&t<finish){
      const best=herd.map(m=>intercept(a,m,i)).reduce((a,b)=>a.cost<b.cost?a:b);
      if(best.cost+.9<choice.cost){
        target=best.m;choice=best;switchTime=t;
      }
    }
    const gap=distance(a,target.samples[i-1]);
    margin=min(margin,gap);
    if(gap<5.5)finish=min(finish,t);
    const turn=wrap(bearing(a,choice.aim)-a.angle);
    const angle=a.angle+clamp(turn*.105,-.96/hz,.96/hz)*(1-smooth(finish,finish+1,t));
    const speed=14.2*smooth(launch,launch+1.32,t)*(1-smooth(finish,finish+2.1,t));
    const dx=cos(angle)*speed/hz,dz=-sin(angle)*speed/hz;
    samples.push(advance(a,{x:a.x+dx,z:a.z+dz,angle},true));
  }
  return {samples,switchTime,finish,margin,originalId:original.id,finalId:target.id};
}

function pose(origin,m,t,launch,finish){
  const i=min(frames-1,floor(t*hz)),a=m.samples[i],b=m.samples[i+1],u=t*hz-i;
  const {id,phase,size,kind}=m,lion=kind==='Lion';
  const x=mix(a.x,b.x,u),z=mix(a.z,b.z,u),angle=mix(a.angle,b.angle,u);
  const speed=mix(a.speed,b.speed,u),run=mix(a.run,b.run,u);
  const animal={id,kind,size,phase,variant:false,young:false,x,z,angle,
    vx:mix(a.vx,b.vx,u),vz:mix(a.vz,b.vz,u),speed,run,step:mix(a.step,b.step,u),
    stride:smooth(.07,.63,speed),stalk:0,graze:0,look:0,group:lion?lionId:'hunt/herd'};
  if(lion){
    // Sink on the elbows while crossing a gap in the grass. Stop
    // creeping on the alarm, load the hocks and drive off them.
    const low=smooth(.36,2.18,t)*(1-smooth(launch-1.03,launch-.58,t));
    const load=smooth(launch-.63,launch-.08,t);
    animal.gather=load*(1-smooth(launch,launch+.31,t));
    animal.stalk=(.34+.62*low+.66*load)*(1-smooth(launch+.19,launch+.68,t));
    animal.crouch=.84*low+load*(1-smooth(launch+.24,launch+.62,t));
    animal.pant=smooth(finish+.5,finish+2.1,t);
    animal.activity=t<launch?'stalk':speed>.1?'pursuit':'watch';
  }else{
    const {sourceId,noticedAt,fleeAt,routeGrade,routeCost}=m;
    const attention=smooth(noticedAt,noticedAt+.265,t);
    const turn=pivot(m,t);
    const steps=ceil(abs(m.turn)/.72);
    if(turn>0&&turn<1)animal.track={turn:m.turn,weight:4*turn*(1-turn),progress:turn*steps,steps,
      plant:smooth(0,.11,turn)*(1-smooth(fleeAt-.02,fleeAt+.21,t)),
      at:{x:0,z:0,c:cos(turn*m.turn),s:sin(turn*m.turn)},size,long:false};
    // The near ear catches a sound in the grass. The head comes up
    // only on detection. The other grazers still respond to a neighbour.
    const hears=sourceId===lionId?smooth(noticedAt-.69,noticedAt-.52,t)*
        (1-smooth(noticedAt-.34,noticedAt+.13,t)):0;
    animal.earTurn=hears;
    animal.listen=attention*(1-smooth(fleeAt,fleeAt+.37,t));
    animal.brace=smooth(fleeAt-.31,fleeAt-.035,t)*(1-smooth(fleeAt,fleeAt+.25,t));
    animal.graze=(.78+.08*sin(t*1.2+phase))*(1-attention);
    animal.look=(attention+.21*hears)*(1-turn)*clamp(wrap(bearing(m,stalk(origin,t))-m.restAngle),-1,1);
    animal.alarm=sourceId===lionId&&t>=noticedAt&&t<noticedAt+.89;
    animal.activity=t<fleeAt?t<noticedAt?'feed':'alert':'flee';
    Object.assign(animal,{sourceId,noticedAt,fleeAt,routeGrade,routeCost,threat:t>=noticedAt});
  }
  return animal;
}

export function createHunt(ctx){
  const origin={x:ctx.driver.x,z:ctx.driver.z};
  const herd=grazing.map(([x,z,restAngle,size,pace],i)=>({
    id:'hunt/zebra/'+(i+1),kind:'Zebra',x:origin.x+x,z:origin.z+z,restAngle,size,pace,
    noticedAt:Infinity,phase:(.53+i*2.4)%(PI*2)
  }));
  const first=detect(origin,herd),alarm=first.noticedAt,launch=alarm+1.05;
  for(const [i,m] of herd.entries()){
    m.fleeAt=m.noticedAt+.424+.084*abs(m.restAngle)+.034*cos(m.phase);
    chooseRoute(ctx,m,herd.slice(0,i),first);
    m.samples=flee(m);
  }
  const {samples,switchTime,finish,margin,originalId,finalId}=pursuit(origin,herd,alarm,launch);
  const lion={id:lionId,kind:'Lion',phase:1.82,size:1.02,samples};
  const cast=[lion,...herd];
  const call={kind:first.kind,id:first.id,group:'hunt/herd',x:first.x,z:first.z};
  const day={wet:ctx.conditions?.wet,afterDark:ctx.conditions?.afterDark};
  function sample(time){
    const t=clamp(time,0,duration);
    const animals=cast.map(m=>pose(origin,m,t,launch,finish));
    const targetId=switchTime!=null&&t>=switchTime?finalId:originalId;
    const target=animals.find(q=>q.id===targetId);
    // The eyes pick up the slower runner before the shoulders commit.
    const cat=animals[0];
    if(switchTime!=null){
      const prior=animals.find(a=>a.id===originalId),next=animals.find(a=>a.id===finalId);
      const gaze=a=>clamp(wrap(bearing(cat,a)-cat.angle),-.51,.51);
      // Follow the quarry past the point of giving up. The gaze
      // breaks only once she has her feet under her again.
      const away=smooth(finish+3.1,finish+4.75,t)*(1-smooth(finish+5.42,finish+6.88,t));
      cat.look=mix(gaze(prior),gaze(next),smooth(switchTime-.38,switchTime+.04,t))-.47*away;
      cat.graze=.43*away;
    }
    const warnings=t>=alarm?[warningAt(call,t-alarm,day)]:[];
    return {animals,targetId,alertCount:herd.filter(m=>m.noticedAt<=t).length,distance:distance(animals[0],target),warnings};
  }
  return {duration,alarm,launch,switchTime,finish,firstId:first.id,lionId,originalId,finalId,margin,sample};
}
