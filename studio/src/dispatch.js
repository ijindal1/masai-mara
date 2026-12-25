// The radio carries a location on the track, never a request to summon
// wildlife. An approaching driver follows the notice around a bend. Cars
// on a different branch keep going unless their own sight line is blocked.
import {dist} from './reserve.js';
import {ahead} from './wheel.js';
const {min,max,sin,cos,round}=Math;
export function callType(ctx){
  if(!ctx?.free||ctx.log||ctx.skyWatch||ctx.guidedNight)return '';
  const field=ctx.field;
  if(field?.across>0||field?.interest?.key==='crossing')return 'crossing';
  if(field?.lightsOut||['stand','stalk','alarm','pursuit','flight'].includes(field?.interest?.key))return 'hunt';
  return 'park';
}

export function roadNotice(ctx){
  const kind=callType(ctx);
  if(!kind)return;
  const field=ctx.field,obs=field?.interest;
  let target=ctx.driver;
  if(kind==='crossing'&&Number.isFinite(field?.frontEdge))target=ctx.ahead(field.frontEdge);
  else if(kind==='hunt'&&obs?.a)target=ctx.nearest(obs.a.x,obs.a.z,0);
  if(!Number.isFinite(target?.x+target?.z))target=ctx.driver;
  const time=ctx.animalTime;
  ctx.notice={kind,x:target.x,z:target.z,time,seen:time,active:true,through:false};
  return kind==='crossing'?'I’ve asked approaching drivers to hold back. Keep the gap open until the last animal is through.':
    kind==='hunt'?'I’ll keep the other drivers back. Let’s stay quiet and give them room.':
    'I’ve let the other drivers know you’re stopped. They’ll slow down as they approach.';
}

export function updateNotice(ctx){
  const n=ctx.notice;
  if(!n)return;
  const t=ctx.animalTime;
  if(t<n.time||t-n.time>116){ctx.notice=null;return}
  if(n.kind==='park'){
    if(dist(ctx.driver,n)>12||t-n.time>42)ctx.notice=null;
    return;
  }
  if(!n.active)return;
  if(ctx.creatures.some(a=>!a.inRiver&&!a.submerged&&dist(a,n)<(n.kind==='crossing'?17:46)
    &&(n.kind==='crossing'||a.threat||a.alarm||['pursuit','stand','stalk','flee'].includes(a.activity))))n.seen=t;
  if(t-n.seen>4.92){
    n.active=false;n.through=true;
  }
}

export function advisoryLimit(ctx,v){
  const n=ctx.notice;
  if(!n?.active)return Infinity;
  const direct=dist(v,n);
  if(direct>173)return Infinity;
  const dx=n.x-v.x,dz=n.z-v.z;
  let forward=-(dx*sin(v.angle)+dz*cos(v.angle));
  if(forward<-7)return Infinity;
  if(v.r&&direct>=8){
    let miss=Infinity;
    // Test the predicted path instead of treating the whole area around
    // the radioed position as a roadblock.
    for(let i=0;i<6;i++){
      const s=max(0,direct-6+i*6);
      const err=dist(n,ahead(v.r,s));
      if(err<miss){miss=err;forward=s}
    }
    if(miss>8.25)return Infinity;
  }
  const d=max(0,forward);
  if(n.kind==='park')return 1.85+.041*max(0,d-22);
  const gap=max(0,d-(n.kind==='hunt'?38:28));
  return min(gap*.14,2.21+.038*gap);
}

export function otherDrivers(ctx){
  const cars=ctx.traffic.filter(v=>dist(v,ctx.driver)<365).sort((a,b)=>dist(a,ctx.driver)-dist(b,ctx.driver));
  if(!cars.length||ctx.skyWatch||ctx.guidedNight)return 'It’s quiet on this stretch. Keep an eye on the next bend.';
  const v=cars[0],radius=round(dist(v,ctx.driver)/5)*5;
  const p=ctx.driver;
  const front=(p.x-v.x)*sin(p.angle)+(p.z-v.z)*cos(p.angle);
  const heading=front>0?'ahead of you':'behind you';
  return 'One jeep about '+max(5,radius)+' metres '+heading+'. '+(v.velocity<.25?'They’ve stopped.':v.braking?'They’re slowing down.':'Leave them space to pass.');
}
