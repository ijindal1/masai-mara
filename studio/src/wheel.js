// Local road geometry for both the player and other drivers. No destination,
// shortest path or timeline. Only the immediate junction has a chosen exit.
import {throughBooth} from './entry.js';
import {ends,dist,clamp} from './reserve.js';
const {sin,cos,atan2,abs,PI,max,min}=Math;
export const wrap=a=>atan2(sin(a),cos(a));
// The same speed governor feeds the driver and the speedometer, including
// in poor grip and in the narrower approaches to camps and villages.
export const topSpeed=ctx=>(ctx.nearStay?20:40)/3.6*(ctx.conditions?.grip??1);
const heading=(a,b)=>atan2(a.x-b.x,a.z-b.z);
function edge(a,b,d=0){
  return {a,b,d,len:dist(a,b),angle:heading(a,b)};
}
function reverse(r){
  return edge(r.b,r.a,r.len-r.d);
}
export function onTrack(nearest,angle){
  const [a,b]=ends(nearest.segment),r=edge(a,b,dist(a,nearest));
  return cos(r.angle-angle)<0?reverse(r):r;
}
function exits(r){
  const options=[];
  for(const [v] of r.b.edges){
    if(v===r.a||options.some(p=>p.b===v))continue;
    const next=edge(r.b,v);
    next.turn=wrap(next.angle-r.angle);
    options.push(next);
  }
  return options.sort((a,b)=>b.turn-a.turn);
}
function straight(options){
  return options.reduce((best,q)=>!best||abs(q.turn)<abs(best.turn)?q:best,null);
}
function choose(r,decision){
  const choices=exits(r);
  return choices.find(e=>e.b===decision?.b&&e.a===decision.a)??straight(choices);
}
export function junction(r,range){
  let distance=r.len-r.d;
  while(distance<=range){
    const choices=exits(r);
    if(choices.length!==1)return {distance,choices,point:r.b};
    r=choices[0];distance+=r.len;
  }
  return null;
}
function roll(r,m,decision,history){
  if(m<0){
    const back=reverse(r);
    return reverse(roll(back,-m,history&&reverse(history)));
  }
  let d=r.d+m;
  while(d>r.len){
    const next=choose(r,decision);
    if(!next)return {...r,d:r.len};
    d-=r.len;r=next;
  }
  return {...r,d};
}
function point(r){
  const f=r.d/r.len;
  return {x:r.a.x+f*(r.b.x-r.a.x),z:r.a.z+f*(r.b.z-r.a.z),angle:r.angle};
}
export function ahead(r,d,decision){return point(roll(r,d,decision))}
export function place(r,lateral=0){
  const p=point(r);
  return {...p,x:p.x+lateral*cos(p.angle),z:p.z-lateral*sin(p.angle)};
}

// Independently integrated heading and tyre position, with a soft road-edge
// limit. The centreline supplies steering assistance on winding tracks and
// keeps the jeep out of the habitat. A turn can be set before reaching a fork.
export function wheel(ctx,initial){
  let r=initial,decision=null,last=null,turn=0;
  const p=ctx.driver;
  Object.assign(p,place(r,-1.1),{speed:0,steer:0});
  ctx.ahead=m=>ahead(r,m,decision);
  // A driver can explicitly tap any exit on the upcoming intersection.
  // This also reaches middle branches at the wider junctions. The next
  // steering input can still revise the choice before the turn.
  ctx.selectExit=index=>{
    const branch=ctx.fork?.choices[index];
    if(!branch)return;
    decision=branch;
    ctx.fork.selected=index;
  };
  const projected=(q,v)=>(q.a.x-v.x)*sin(q.angle)+(q.a.z-v.z)*cos(q.angle);
  function roadInfo(){
    const fork=junction(r,75);
    ctx.fork=fork;
    if(fork)fork.selected=fork.choices.findIndex(e=>e.b===decision?.b);
    ctx.edge=r;
    p.y=ctx.height(p.x,p.z);
    const grade=i=>ctx.height(p.x-i*sin(p.angle),p.z-i*cos(p.angle));
    p.grade=atan2(grade(2)-grade(-2),4);
  }
  function uturn(){
    r=reverse(r);decision=last=null;turn=0;
    p.angle=wrap(p.angle+PI);p.speed=p.steer=0;
    roadInfo();
  }
  function substep(dt,gas,steer,braking,clearance){
    const fork=junction(r,75);
    if(steer&&fork?.choices.length>1){
      const choices=fork.choices;
      decision=steer<0?choices[0]:choices.at(-1);
    }
    turn+=(steer-turn)*(1-Math.exp(-dt*10));
    const limit=topSpeed(ctx);
    let requested=braking?0:gas<0?-4.7:gas*limit;
    // Slow down progressively as the group angles in. The nearest
    // projected body can change by many metres in a single frame.
    const approach=ctx.field?.across?ctx.field.brakeLimit:Infinity;
    const caution=min(approach,Math.sqrt(7.6*max(0,clearance)),max(0,clearance)*.97);
    const active=requested>caution;
    if(active)requested=caution;
    const rate=braking?13:gas*p.speed<0?8:active?5.25:gas===0?3.4:4.1;
    p.speed+=clamp(requested-p.speed,-dt*rate,dt*rate);
    if(p.speed>0){
      // The harder stop is reserved for the actual road end or an
      // animal suddenly entering the wheel path inside the buffer.
      const safe=min(clearance+12,fork&&!fork.choices.length?fork.distance:Infinity);
      p.speed=min(p.speed,Math.sqrt(max(0,safe)*12),max(0,safe)*1.5);
      if(safe<.08)p.speed=0;
    }
    if(p.speed<0)p.speed=max(p.speed,-max(0,ctx.behind-7)*1.3);
    if(!p.speed)return 0;
    const motion=p.speed*dt,sign=Math.sign(motion);
    const reach=clamp(abs(p.speed)*.44+2.9,3.5,7);
    const goal=roll(r,sign*reach,decision,last);
    // Stay left as an oncoming driver approaches on a narrow track.
    let lane=-1.05+turn*(turn>0?2.82:.92);
    for(const car of ctx.traffic){
      const gap=dist(car,p);
      if(gap<38&&cos(car.angle-p.angle)<-.4)
        lane=min(lane,-1.32+max(0,gap-17)*.16);
    }
    const target=place(goal,lane);
    if(ctx.free)throughBooth(target);
    const dx=target.x-p.x,dz=target.z-p.z;
    const desired=Math.hypot(dx,dz)<1?goal.angle:atan2(-dx*sign,-dz*sign);
    const error=wrap(desired-p.angle);
    const curvature=clamp(2*sin(error)/reach,-.255,.255);
    p.steer=Math.atan(curvature*2.74)*sign;
    p.angle=wrap(p.angle+curvature*abs(motion));
    p.x-=sin(p.angle)*motion;p.z-=cos(p.angle)*motion;
    // Progress across a corner is evaluated against both adjacent legs.
    const old=r;
    let u=projected(r,p);
    if(sign>0){
      const next=choose(r,decision);
      if(!next&&u>=r.len){u=r.len;p.speed=0}
      if(next&&u>r.len-2.6&&(u>=r.len||projected(next,p)>r.len-u)){
        last=r;r=next;u=projected(r,p);
        if(decision?.a===r.a)decision=null;
      }
    }else if(u<=0){
      const prev=choose(reverse(r),last&&reverse(last));
      if(prev){r=reverse(prev);u=projected(r,p);last=null}
      else {u=0;p.speed=0}
    }
    if(r===old&&abs(u-old.d)<.05*abs(motion))u=old.d+motion*.16;
    r.d=clamp(u,0,r.len);
    const q=point(r),drift=dist(q,p);
    if(drift>2.3){
      p.x=q.x+(p.x-q.x)*2.3/drift;
      p.z=q.z+(p.z-q.z)*2.3/drift;
      p.angle=wrap(p.angle+wrap(q.angle-p.angle)*min(1,dt*6));
    }
    if(ctx.free)throughBooth(p);
    ctx.odometer+=abs(motion);
    return max(0,motion);
  }
  function move(dt,gas,steer,braking){
    // Hold the road short of a crossing, including in self-drive. Use
    // the bend ahead as well as the current bonnet heading. Reverse
    // remains available so the guest can still make room for an animal.
    const assist=!ctx.guidedNight&&!ctx.passenger;
    const crossing=assist&&ctx.field?.across?ctx.field.frontEdge:Infinity;
    let clearance=min(ctx.hazard,crossing)-20;
    ctx.yielding=clearance<.15||crossing<49&&ctx.field?.across>=3;
    const steps=max(1,Math.ceil(dt*60));
    for(let i=0;i<steps;i++)clearance-=substep(dt/steps,gas,steer,braking,clearance);
    roadInfo();
  }
  roadInfo();
  return {move,uturn};
}

export function advanceCar(r,metres){
  return roll(r,metres);
}
