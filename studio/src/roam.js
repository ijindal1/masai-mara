import {height as entranceHeight} from './route.js';
import {poolAtMusiara} from './wetland.js';
import {campLevel,onEstate,drop} from './forecourt.js';
import {places,gate,tracks,segmentIndex,rivers,elevation,waterDistance,clamp,dist,settled} from './reserve.js';
import {throughBooth,toGate,approachAt} from './entry.js';
import {banks,carve} from './passage.js';
import {fairway} from './trail.js';
import {ecology,crossingDistance,reserveTime,giveSpace} from './ecology.js';
import {onTrack,wheel,advanceCar,place,wrap} from './wheel.js';
import {advisoryLimit,updateNotice} from './dispatch.js';
import {readField,approachSpeed} from './signals.js';
const {sin,cos,max,min,floor,PI,hypot}=Math;
let roadIndex;
export const road=(x,z,range=72)=>(roadIndex??=segmentIndex(tracks,50))(x,z,range);
function offset(p,k){
  return !k?p:{...p,x:p.x+k*cos(p.angle),z:p.z-k*sin(p.angle)};
}
function terrainModel(sites){
  const pads=new Map();
  const tile=(x,z)=>floor(x/125)*10000+floor(z/125);
  for(const p of sites){
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const key=tile(p.x+i*125,p.z+j*125);
      if(!pads.has(key))pads.set(key,[]);
      pads.get(key).push(p);
    }
  }
  const measured=(x,z)=>.54*elevation(x,z)+.115*(elevation(x-32,z)+elevation(x+32,z)+elevation(x,z-32)+elevation(x,z+32))-1500;
  const level=measured(0,0),campY=measured(drop.x,drop.z);
  const surface=(x,z)=>{
    const y=measured(x,z);
    if(onEstate(x,z))return campLevel(y,x,z,campY);
    if(Math.abs(x)>60||Math.abs(z)>60)return y;
    const u=clamp((hypot(x,z)-24)/36,0,1);
    return level+(y-level)*u*u*(3-2*u);
  };
  const bank=banks(surface);
  const marsh=poolAtMusiara(surface);
  // Retain the higher resolution gate survey until the two surface
  // models meet. Feather only outside the close tree and wildlife area.
  const entrance=(x,z,y)=>{
    const d2=x*x+z*z;
    if(d2>193**2)return y;
    const g=toGate(x,z),h=level+entranceHeight(g.x,g.z);
    if(d2<102**2)return h;
    const k=(Math.sqrt(d2)-102)/91;
    return h+(y-h)*k*k*(3-2*k);
  };
  const terrain=(x,z)=>{
    let y=surface(x,z);
    const water=waterDistance(x,z,0),d=water.d;
    if(d<28)y-=1.2*(1-d/28)**2;
    if(d<55)y=carve(y,water,bank(x,z));
    const group=pads.get(tile(x,z));
    if(group)for(const p of group){
      const d2=(x-p.x)**2+(z-p.z)**2;
      if(d2<3600)y+=(p.y-y)*.85*clamp((60-Math.sqrt(d2))/26,0,1);
    }
    return entrance(x,z,marsh.floor(x,z,y));
  };
  const height=(x,z,q=road(x,z,0))=>{
    if(q.d>12)return terrain(x,z);
    const y=entrance(x,z,surface(q.x,q.z));
    return q.d<3.4?y:y+(terrain(x,z)-y)*((q.d-3.4)/8.6);
  };
  for(const p of sites)p.y=surface(p.x,p.z);
  const near=(x,z,r=105)=>pads.get(tile(x,z))?.find(p=>(x-p.x)**2+(z-p.z)**2<r*r);
  const zoneAt=(x,z)=>{
    const p=near(x,z);
    return p?p.type==='village'||p.type==='gate'?'village':'camp':fairway(x,z);
  };
  return {marsh,terrain,height,zoneAt,near,bank};
}

let fixedStops;
function landmarks(){
  // Buildings are fixed to one side of the track even if approached from
  // behind. Prefer the side with more room for a lodge and parking court.
  return places.filter(settled).map((p,i)=>{
    if(p.id==='sarova')return {...p,...drop,s:i+1};
    const q=road(p.x,p.z,800);
    const score=a=>{
      let sum=0;
      for(const front of [-19,0,11,23,39])for(const side of [9,19,31]){
        const x=q.x+side*cos(a)-front*sin(a),z=q.z-side*sin(a)-front*cos(a);
        sum+=min(10,road(x,z,0).d)-max(0,11-waterDistance(x,z,0).d);
      }
      return sum;
    };
    const angle=wrap(q.angle+(score(q.angle+PI)>score(q.angle)?PI:0));
    return {...p,x:q.x,z:q.z,angle,s:i+1};
  });
}
function motorists(ctx){
  const cars=ctx.traffic,p=ctx.driver;
  // Some tracks start quiet. Oncoming vehicles enter at different ranges.
  let next=Math.random()<.25?240+Math.random()*400:0;
  ctx.meetJeep=(distance,pace=6.63)=>{
    const q=ctx.ahead(distance);
    if(dist(p,q)<30)return;
    const r=onTrack(road(q.x,q.z),q.angle+PI),at=place(r,-1.23);
    cars.push({...at,y:ctx.height(at.x,at.z),grade:0,r,pace,velocity:pace,travel:0});
  };
  return dt=>{
    if(!ctx.log&&ctx.odometer>=next&&cars.length<5){
      const q=ctx.ahead(next?280:116+Math.random()*130);
      if(dist(p,q)>90&&cars.every(v=>dist(v,q)>85)){
        const r=onTrack(road(q.x,q.z),q.angle+PI);
        cars.push({...place(r,-1.23),r,pace:5.5+Math.random()*2.5,velocity:0,travel:0});
      }
      next=ctx.odometer+370+Math.random()*640;
    }
    updateNotice(ctx);
    for(let i=cars.length-1;i>=0;i--){
      const v=cars[i],range=dist(p,v);
      if(range>465||v.travel>1350){cars.splice(i,1);continue}
      const field=readField(ctx,v),hazard=crossingDistance(v,ctx.creatures);
      const sight=field.interest;
      v.observation=sight&&{bearing:sight.bearing,range:sight.range,urgent:sight.urgent};
      const speed=advisoryLimit(ctx,v);
      v.warned=speed<v.pace*ctx.conditions.grip;
      let limit=min(speed,approachSpeed(v,field,hazard,v.pace*ctx.conditions.grip));
      if(range<20&&(v.x-p.x)*sin(v.angle)+(v.z-p.z)*cos(v.angle)>0){
        const margin=Math.abs((v.x-p.x)*cos(v.angle)-(v.z-p.z)*sin(v.angle));
        if(margin<2.02)limit=min(limit,max(0,(range-5.6)*.8));
      }
      if(Math.abs(v.x)<54&&Math.abs(v.z)<54){
        const q=toGate(v.x,v.z),visitor=toGate(p.x,p.z);
        if(Math.abs(visitor.z)<55&&Math.abs(q.z)>11&&q.z*visitor.z<0)
          limit=min(limit,max(0,(Math.abs(q.z)-21)*1.06));
      }
      const now=v.velocity+clamp(limit-v.velocity,-dt*4.5,dt*2.5);
      v.braking=limit<v.velocity-.24||limit<.4;
      v.velocity=min(now,max(0,(hazard-13)*1.2));
      const m=dt*v.velocity;
      v.travel+=m;
      const r=advanceCar(v.r,m);
      if(r.d===r.len&&m>0){
        if(range>100)cars.splice(i,1);
        else {v.r=onTrack(road(r.b.x,r.b.z),v.angle+PI);v.velocity=0}
        continue;
      }
      v.r=r;Object.assign(v,place(r,-1.23));throughBooth(v);
      v.y=ctx.height(v.x,v.z);
      const q=place(advanceCar(r,2.4),-1.23);
      v.grade=Math.atan2(ctx.height(q.x,q.z)-v.y,2.4);
    }
  };
}
export function newSafari(start=gate,seed=Math.random()*4294967296,startTime=reserveTime()){
  fixedStops??=landmarks();
  const stops=fixedStops.map(p=>({...p})),model=terrainModel(stops),driver={};
  const ctx={free:true,wildlifeSeed:seed,stops,driver,odometer:0,traffic:[],creatures:[],animalTime:startTime,rivers:rivers.map(r=>r.points),
    ...model,nearest:road,hazard:Infinity,behind:Infinity,
    along:(s,side=0)=>offset(!s?driver:typeof s==='object'?s:stops[s-1],side)};
  const restore=start.id==='view';
  const entry=start.id===gate.id;
  let from=start,angle=start.angle;
  if(entry){
    // The exploratory start is just before the fork. Use distance
    // from the arch, independent of the survey's sampling density.
    from=approachAt(78);
    angle=from.angle;
  }
  const q=road(from.x,from.z,950);
  const initial=onTrack(q,angle??q.angle);
  if(angle==null&&initial.b.edges.length===1)Object.assign(initial,onTrack(q,initial.angle+PI));
  let control=wheel(ctx,initial),traffic=motorists(ctx);
  // Preserve the actual lane and heading across a photo revisit.
  if(restore)Object.assign(driver,{x:start.x,z:start.z,angle:start.angle});
  ctx.population=ecology(ctx,seed);
  ctx.uturn=()=>control.uturn();
  ctx.rejoin=(point,now=reserveTime())=>{
    const r=onTrack(road(point.x,point.z,18),point.angle);
    ctx.traffic.length=0;
    ctx.notice=null;ctx.lastWait=null;ctx.lastHerd=null;ctx.guideHold=0;
    ctx.driver.passing?.clear();
    control=wheel(ctx,r);
    traffic=motorists(ctx);
    ctx.advance(0,0,0,true,now);
  };
  ctx.fly=(dt,now)=>{
    // Advance residents around the balloon. Do not run the steering or
    // avoidance logic with an imaginary car underneath it.
    const p=ctx.flight.ground;
    ctx.animalTime=now;
    ctx.creatures=ctx.population(p.x,p.z,now);
    traffic(dt);
    giveSpace(ctx);
  };
  ctx.advance=(dt,gas,steer,braking,now=ctx.animalTime+dt)=>{
    ctx.animalTime=now;
    ctx.creatures=ctx.population(driver.x,driver.z,now);
    ctx.hazard=crossingDistance(driver,ctx.creatures,1,ctx);
    ctx.behind=crossingDistance(driver,ctx.creatures,-1,ctx);
    control.move(dt,gas,steer,braking);
    ctx.nearStay=model.near(driver.x,driver.z,60);
    if(!ctx.guidedNight&&!ctx.skyWatch)traffic(dt);
    giveSpace(ctx);
    ctx.field=readField(ctx);
  };
  ctx.advance(0,0,0,false);
  return ctx;
}
