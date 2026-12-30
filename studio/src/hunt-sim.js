// A single encounter with a fixed cast, independent of the camera, frame
// rate and safari clock. Integrate the chase once in metres and seconds,
// then read any instant in either direction. The rig uses radians/metre.
import {walkRate,boundRate,pawPhase,contactTime} from './feline.js';
import {hoofLead,hoofPhase} from './wildlife.js';
import {warningAt} from './warnings.js';

const {sin,cos,exp,hypot,atan2,abs,PI,min,max,floor}=Math;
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

// The outside forefoot bites first. Read its contact from the same phase
// that drives the pastern, so the turn survives a different route or pace.
function landing(m,i,front,side){
  const phase=a=>(m.kind==='Lion'?pawPhase(a.step,a.run,front,side):
    hoofPhase(a.step,hoofLead('Zebra'),a.run,front,side))/(2*PI);
  const a=phase(m.samples[i-1]),b=phase(m.samples[i]);
  return floor(b)>floor(a)?(i-(b-floor(b))/(b-a))/hz:null;
}

function brakeLoad(u){
  // A hard check on the first pair of paws, followed by the shallower
  // catch of the next stride while the hindquarters are still arriving.
  return .61*smooth(-.105,.059,u)*(1-smooth(.08,.27,u))+
    .38*smooth(.24,.38,u)*(1-smooth(.41,.65,u));
}

// Place the impulse at the leading toe, including the part of the stride
// between simulation samples. Sound and displaced soil share this point.
function strike(m,start,kind,front,side){
  const cat=m.kind==='Lion';
  for(let i=Math.round(start*hz);i<=frames;i++){
    const t=landing(m,i,front,side);
    if(t===null)continue;
    const a=m.samples[i-1],b=m.samples[i],f=t*hz-i+1;
    const angle=mix(a.angle,b.angle,f),c=cos(angle),s=sin(angle);
    const load=cat?brakeLoad(t-m.finish):0;
    const forward=m.size*(cat?.48+contactTime(true,1)*PI/boundRate+.086*load:
      (front?.51:-.713)+.255*PI/1.84);
    const across=m.size*side*(cat?.108+.021*load:.178);
    return {kind,id:m.id,t,angle,x:mix(a.x,b.x,f)+c*forward+s*across,z:mix(a.z,b.z,f)-s*forward+c*across};
  }
}

// Find space to join the runners ahead. Compare both flanks on the
// actual hill. Rotate the velocity of each stride without buying speed.
function opening(ctx,herd,m,now,cat){
  let best;
  for(const side of [-1,1]){
    let i=now;
    while(i<frames&&landing(m,i,true,side)===null)i++;
    const path=m.samples.slice(0,i+1);
    const base=path[i];
    let nearest=Infinity,clearance=Infinity,blocked=false;
    for(let j=i+1;j<=frames;j++){
      const a=path[j-1],b=m.samples[j],u=(j-i)/hz;
      const yaw=side*.51*smooth(0,.7,u)*(1-smooth(.78,1.51,u));
      const angle=b.angle+yaw,vx=b.speed*cos(angle),vz=-b.speed*sin(angle);
      const p={...b,x:a.x+vx/hz,z:a.z+vz/hz,vx,vz,angle};
      path.push(p);
      if((j-i)%8)continue;
      const from=path[j-8];
      if(ctx.blockedView?.(from,p,ctx.height(from.x,from.z)+.09,ctx.height(p.x,p.z)+.09))blocked=true;
      for(const other of herd)if(other!==m){
        const q=other.samples[j],gap=distance(p,q);
        clearance=min(clearance,gap);
        if(u<2&&q.x>p.x)nearest=min(nearest,gap);
      }
    }
    if(blocked||clearance<3.5)continue;
    const p=path[min(i+hz*2,frames)];
    const cost=ctx.height(p.x,p.z)+.035*nearest+.17*side*(base.z-cat.z);
    if(!best||cost<best.cost)best={side,path,cost,t:i/hz};
  }
  return best;
}

function pursuit(ctx,origin,herd,alarm,launch){
  const samples=[{...stalk(origin,0),step:1.82,angle:0,size:1.02,vx:1,vz:0,speed:1,run:0}];
  const before=stalk(origin,alarm);
  const original=herd.reduce((a,b)=>distance(before,a)<distance(before,b)?a:b);
  let target=original,switchTime=null,margin=Infinity,finish=launch+7.31;
  let escape,checkedOpening=false;
  const lion={kind:'Lion',samples};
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
    if(switchTime&&!checkedOpening&&gap<7.25&&t<finish){
      checkedOpening=true;
      const route=opening(ctx,herd,target,i,a);
      if(route){
        escape={t:route.t,side:route.side,angle:a.angle};
        target.samples=route.path;
        finish=launch+8.34;
      }
    }
    if(!escape&&gap<5.5)finish=min(finish,t);
    const turn=wrap(bearing(a,choice.aim)-a.angle);
    // A bound already in the air cannot follow the new line. If the
    // intercept is beyond reach on landing, take the weight on the
    // forepaws before letting the hindquarters swing back after her.
    const age=escape?t-escape.t:0;
    const steer=escape?.35*smooth(.71,1.35,age):1;
    const angle=a.angle+clamp(turn*.105,-.96/hz,.96/hz)*(1-smooth(finish,finish+.91,t))*steer;
    const speed=14.2*smooth(launch,launch+1.32,t)*(1-smooth(finish,finish+2.1,t));
    const dx=cos(angle)*speed/hz,dz=-sin(angle)*speed/hz;
    samples.push(advance(a,{x:a.x+dx,z:a.z+dz,angle},true));
    if(escape&&age>.48&&abs(turn)>.24&&landing(lion,i,true,-1)!==null)finish=min(finish,t);
  }
  return {samples,switchTime,finish,margin,escape,originalId:original.id,finalId:target.id};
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
    animal.lock=brakeLoad(t-finish);
    animal.recoil=0;
    animal.crouch+=.27*smooth(finish-.11,finish+.08,t)*(1-smooth(finish+.24,finish+.77,t));
    animal.pant=smooth(finish+.5,finish+2.1,t);
    animal.activity=t<launch?'stalk':speed>.1?'pursuit':'watch';
  }else{
    const {sourceId,noticedAt,fleeAt,routeGrade,routeCost}=m;
    const attention=smooth(noticedAt,noticedAt+.265,t);
    const turn=pivot(m,t);
    if(t<fleeAt+.37){
      // The shoulders swing around a point behind the centre. Let that
      // weight shift settle into the first stride past the turn.
      const c=cos(m.restAngle),s=sin(m.restAngle);
      const arm=.17*size*(1-smooth(fleeAt-.035,fleeAt+.37,t));
      animal.x+=arm*(cos(angle)-c);
      animal.z-=arm*(sin(angle)-s);
      if(turn<1){
        // Two stations: plant the crossing step, then push off. The
        // gallop takes over before a second set of feet can come down.
        const dx=animal.x-m.x,dz=animal.z-m.z,theta=angle-m.restAngle;
        const progress=max(0,(t-noticedAt-.12)/(fleeAt-noticedAt-.12));
        const weight=1.12*smooth(0,.15,progress)*(1-smooth(fleeAt+.046,fleeAt+.21,t));
        animal.track={turn:m.turn,weight,progress,steps:2,
          plant:1-smooth(fleeAt-.081,fleeAt+.21,t),
          at:{x:dx*c-dz*s,z:dz*c+dx*s,c:cos(theta),s:sin(theta)},size,long:false};
      }
    }
    // The near ear catches a sound in the grass. The head comes up
    // only on detection. The other grazers still respond to a neighbour.
    const hears=sourceId===lionId?smooth(noticedAt-.69,noticedAt-.52,t)*
        (1-smooth(noticedAt-.34,noticedAt+.13,t)):0;
    animal.earTurn=hears;
    animal.listen=attention*(1-smooth(fleeAt,fleeAt+.37,t));
    animal.brace=smooth(fleeAt-.31,fleeAt-.035,t)*(1-smooth(fleeAt,fleeAt+.25,t));
    animal.graze=(.78+.08*sin(t*1.2+phase))*(1-attention);
    animal.look=(attention+.21*hears)*(1-turn)*clamp(wrap(bearing(m,stalk(origin,t))-m.restAngle),-1,1);
    animal.look+=m.turn*.19*4*turn*(1-turn);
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
  const {samples,switchTime,finish,margin,escape,originalId,finalId}=pursuit(ctx,origin,herd,alarm,launch);
  const lion={id:lionId,kind:'Lion',phase:1.82,size:1.02,samples,finish};
  const cast=[lion,...herd];
  const runner=herd.find(m=>m.id===finalId);
  const contacts=escape?[
    strike(runner,escape.t,'cut',true,escape.side),
    strike(runner,escape.t,'push',false,escape.side),
    strike(lion,finish,'check',true,-1),
    strike(lion,finish+.19,'brace',true,1)
  ]:[];
  const call={kind:first.kind,id:first.id,group:'hunt/herd',x:first.x,z:first.z};
  const day={wet:ctx.conditions?.wet,afterDark:ctx.conditions?.afterDark};
  function sample(time){
    const t=clamp(time,0,duration);
    const animals=cast.map(m=>pose(origin,m,t,launch,finish));
    const targetId=switchTime!=null&&t>=switchTime?finalId:originalId;
    const target=animals.find(q=>q.id===targetId);
    // The eyes pick up the slower runner before the shoulders commit.
    const cat=animals[0];
    if(escape){
      const u=t-escape.t;
      target.brace+=.94*smooth(-.115,.039,u)*(1-smooth(.052,.217,u));
      target.look+=escape.side*.31*smooth(-.19,.04,u)*(1-smooth(.13,.65,u));
      target.earTurn+=.88*smooth(-.35,-.19,u)*(1-smooth(-.09,.12,u));
    }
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
  return {duration,alarm,launch,switchTime,finish,escape,contacts,firstId:first.id,lionId,originalId,finalId,margin,sample};
}
