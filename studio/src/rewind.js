import {tripStorage} from './storage.js';
// Store a few seconds of the jeep's path and sightline. No screenshots,
// microphone, pointer events or real-world location data. At playback the
// same reserve clock supplies wildlife to the ordinary renderer and mixer.
import {giveSpace} from './ecology.js';
import {replayClock} from './almanac.js';
import {readField} from './signals.js';
import {wrap} from './wheel.js';
const slot='engine-off.sightings.1';
const {abs,round,hypot,min,max}=Math;
const precision=(n,d=1000)=>round(n*d)/d;
const short=n=>precision(n,1e5);
const minute=m=>(m%1440+1440)%1440;

const descriptions={
  alarm:'An alarm call',flight:'A break in the herd',pursuit:'A chase',stand:'The stand',
  stalk:'Low in the grass',spar:'Horns together',crossing:'Across the track',river:'The crossing',
  pod:'In the water',eyes:'At the water’s edge',bank:'On the bank',family:'A young one',
  browse:'A shoot of acacia',spots:'Among the branches',rest:'In the shade',hyena:'A spotted hyena'
};
function valid(entry){
  const {id,start,frames,seed,sky,length,land,title}=entry??{};
  if(typeof id!=='string'||!/^my-[0-9a-z-]{1,42}$/.test(id)||!Number.isInteger(seed)||seed<0||seed>=2**32||
     !Number.isFinite(start)||!Number.isFinite(length)||length<1.99||length>15.2||
     !Array.isArray(frames)||frames.length>240||frames.length<2||typeof land!=='string'||typeof title!=='string')return false;
  if(sky&&(!Array.isArray(sky)||sky.length>3600||sky.some(p=>!Number.isFinite(p?.at)||!Number.isFinite(p?.minute))))return false;
  let old=null;
  for(const f of frames){
    if(!Array.isArray(f)||f.length<15||f.length>95||(f.length-15)%8||!f.every(Number.isFinite)||
       f[0]<start||f[0]>start+length+.005||f[1]<-72000||f[1]>14400||f[2]<-39000||f[2]>33000||
       f[8]<0||f[8]>24||f[11]<.9||f[11]>15||f[12]<0||f[12]>1)return false;
    if(old&&(f[0]<=old[0]||hypot(f[1]-old[1],f[2]-old[2])>9))return false;
    old=f;
  }
  return abs(frames[0][0]-start)<.001&&abs(old[0]-start-length)<.002;
}
function read(){
  try{
    const a=JSON.parse(tripStorage.getItem(slot));
    return Array.isArray(a)?a.filter(valid).slice(0,3).map(e=>({...e,personal:true,lines:[]})):[];
  }catch{return []}
}
function timeOf(day){
  const m=minute(round(day*60)),h=Math.floor(m/60);
  return (h%12||12)+':'+String(m%60).padStart(2,'0')+(h<12?' am':' pm');
}

// Personal drives and the recorded road encounter share one timebase
// for the driver, the camera and the traffic in the opposite lane.
export function roadRecorder(){
  const vehicles=new WeakMap();
  let serial=0;
  return (ctx,yaw,pitch,zoom,lift)=>{
    const at=precision(ctx.animalTime),d=ctx.driver;
    const f=[at,precision(d.x),precision(d.z),short(d.angle),precision(d.speed),short(d.grade),
      precision(d.steer),precision(ctx.odometer),short(ctx.hour??14),short(yaw),short(pitch),
      short(zoom),short(lift),+!!ctx.passenger,precision(d.y)];
    for(const v of ctx.traffic){
      if(hypot(v.x-d.x,v.z-d.z)>285)continue;
      if(!vehicles.has(v))vehicles.set(v,++serial);
      f.push(vehicles.get(v),precision(v.x),precision(v.z),short(v.angle),short(v.grade||0),
        precision(v.velocity),precision(v.travel),+!!v.braking);
    }
    return f;
  };
}

export function memoriesOfRoad(seed){
  const stored=read();
  let frames=[],sights=[],source=null,sky,green,rain,recent=null,lastView;
  let frame=roadRecorder();
  function flush(){
    frames=[];sights=[];source=null;frame=roadRecorder();
  }
  function push(ctx,yaw,pitch,zoom,lift,force=false){
    const day=ctx.conditions,d=ctx.driver;
    const at=precision(ctx.animalTime);
    const prev=frames.at(-1);
    // A skip, a cut to another place, or a jump in the time panel starts
    // a fresh take. Never interpolate the car through an unvisited area.
    if(!prev||ctx!==source||!!day.green!==green||!!day.wet!==rain||ctx.sunClock!==sky||
      at-prev[0]>.6||at<prev[0]||hypot(d.x-prev[1],d.z-prev[2])>9||
      abs((ctx.hour??14)-prev[8])>.012||prev[13]!==+!!ctx.passenger){
      flush();source=ctx;green=!!day.green;rain=!!day.wet;sky=ctx.sunClock;
    }else if(at===prev[0]||!force&&at-prev[0]<.07999){
      lastView.yaw=yaw;lastView.pitch=pitch;lastView.zoom=zoom;lastView.lift=lift;return;
    }
    lastView={yaw,pitch,zoom,lift};
    const f=frame(ctx,yaw,pitch,zoom,lift);
    if(!f.every(Number.isFinite))return;
    frames.push(f);
    const signal=ctx.field?.interest;
    if(signal&&signal.range<77)sights.push({at,title:descriptions[signal.key]||signal.a.kind,score:signal.score});
    while(frames.length&&frames[0][0]<at-15)frames.shift();
    while(sights.length&&sights[0].at<at-15)sights.shift();
  }
  function view(ctx,land){
    if(ctx!==source||!frames.length)return null;
    if(lastView&&ctx.animalTime-frames.at(-1)[0]<.12){
      const {yaw,pitch,zoom,lift}=lastView;
      push(ctx,yaw,pitch,zoom,lift,true);
    }
    const [start,x,z,angle]=frames[0];
    const length=precision(frames.at(-1)[0]-start);
    if(length<2)return null;
    const best=sights.reduce((a,b)=>a&&a.score>b.score?a:b,null);
    const minutes=minute(round(frames[0][8]*60));
    const id='my-'+Math.abs(round(start*1000)).toString(36)+'-'+round(length*1000).toString(36);
    recent={id,personal:true,seed,start,frames:frames.slice(),sky:sky?.snapshot(),length,green,rain,
      x,z,angle,minutes,land:land||'On the road',time:timeOf(frames[0][8]),lines:[],
      title:best?.title||'The view from my jeep'};
    return recent;
  }
  const has=id=>stored.some(e=>e.id===id);
  function save(entry){
    if(!entry||has(entry.id)||!valid(entry)||stored.length>=3)return false;
    const next=[entry,...stored];
    try{tripStorage.setItem(slot,JSON.stringify(next))}catch{return false}
    stored.unshift(entry);return true;
  }
  function drop(id){
    if(!has(id))return false;
    try{tripStorage.setItem(slot,JSON.stringify(stored.filter(e=>e.id!==id)))}catch{return false}
    stored.splice(stored.findIndex(q=>q.id===id),1);return true;
  }
  const find=id=>stored.find(e=>e.id===id)??(id===recent?.id?recent:null);
  return {push,view,find,stored,save,drop,has,flush};
}

export function beginMemory(ctx){
  const {entry}=ctx.log;
  ctx.sunClock=replayClock(entry.sky);ctx.traffic.length=0;
  ctx.log.cars=new Map();ctx.log.index=0;
  sampleMemory(ctx);
}
export function sampleMemory(ctx){
  const log=ctx.log,{entry,sec,cars}=log,{frames}=entry;
  const at=entry.start+sec;
  // A seek may cross any number of samples in either direction.
  // Normal playback usually advances within the same two samples.
  while(log.index>0&&frames[log.index][0]>at)log.index--;
  while(log.index<frames.length-2&&frames[log.index+1][0]<=at)log.index++;
  const a=frames[log.index],b=frames[log.index+1];
  const k=min(1,max(0,(at-a[0])/(b[0]-a[0])));
  const mix=(x,y)=>x+(y-x)*k,turn=(x,y)=>x+wrap(y-x)*k;
  const n=i=>mix(a[i],b[i]);
  const p=ctx.driver;
  p.x=n(1);p.z=n(2);p.angle=turn(a[3],b[3]);p.speed=n(4);p.grade=n(5);
  p.steer=n(6);p.y=n(14);
  ctx.odometer=n(7);ctx.hour=n(8);ctx.passenger=!!a[13];
  log.original={yaw:turn(a[9],b[9]),pitch:n(10),zoom:n(11),lift:n(12)};
  ctx.animalTime=at;
  ctx.creatures=ctx.population(p.x,p.z,at);
  ctx.nearStay=ctx.near(p.x,p.z,60);
  ctx.traffic.length=0;
  for(let i=15;i<a.length;i+=8){
    const id=a[i];
    let j=15;while(j<b.length&&b[j]!==id)j+=8;
    const v=cars.get(id)||{};
    const l=j<b.length?b:a,base=j<b.length?j:i;
    const val=h=>mix(a[i+h],l[base+h]);
    v.x=val(1);v.z=val(2);v.angle=turn(a[i+3],l[base+3]);v.grade=val(4);
    v.velocity=val(5);v.travel=val(6);v.braking=!!a[i+7];v.y=ctx.height(v.x,v.z);
    cars.set(id,v);ctx.traffic.push(v);
  }
  giveSpace(ctx);ctx.field=readField(ctx);
}
