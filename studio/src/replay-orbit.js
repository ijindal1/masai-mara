import {wrap} from './wheel.js';

// A narrow opening in the branches needs a shorter arc than open
// grassland. Store the real angle (radians) and rise (metres) in links.
const views=new Map([
  ['family',  {name:'elephants',      arc:.45, rise:3.8}],
  ['stripes', {name:'zebra-and-foal', arc:.41, rise:2.5}],
  ['lion',    {name:'lion',           arc:.44, rise:2.1,low:-.22}],
  ['cubs',    {name:'lioness-and-cub',arc:.4,  rise:1.38}],
  ['spotted', {name:'leopard',        arc:.26, rise:1.61}],
  ['gazelle', {name:'gazelle',        arc:.34, rise:2.33}],
  ['browse',  {name:'giraffe',        arc:.225,rise:1.16,low:-.13}],
  ['giraffe', {name:'giraffes-at-dusk',arc:.35,rise:3.8}],
  ['pod',     {name:'hippos',         arc:.33, rise:1.81}]
]);
export const canOrbit=id=>views.has(id);
const labels=new Map(Array.from(views,([id,view])=>[view.name,id]));
// These tracking shots have a moving subject but no free orbit. Open
// at the start without accepting camera offsets from a different shot.
labels.set('lioness-and-zebra','hunt');
labels.set('lioness-and-wildebeest','stand');

// Offsets belong to this viewing of the replay. The driver, recording,
// wildlife clock and the camera's original framing stay untouched.
export function toggleOrbit(record,reduced=false){
  if(!canOrbit(record?.entry.id)||record.entry.personal)return;
  const orbit=record.orbit??={turn:0,height:0};
  orbit.active=!orbit.active;
  record.follow=true;
  if(orbit.active)record.paused=true;
  // A short first move makes the depth visible before the first drag.
  const view=views.get(record.entry.id);
  orbit.aim=orbit.active&&!reduced?Math.min(.105,view.arc*.28):0;
  orbit.rise=orbit.active&&!reduced?Math.min(.47,view.rise*.17):0;
  orbit.speed=5;
}

const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function steerOrbit({entry,orbit},dx,dy){
  const {arc,rise,low=-.42}=views.get(entry.id);
  orbit.aim=clamp(orbit.aim-dx,-arc,arc);
  orbit.rise=clamp(orbit.rise+dy*Math.min(8,3*rise),low,rise);
  orbit.speed=16;
}

export function advanceOrbit(record,dt,reduced){
  const o=record.orbit;
  if(!o)return;
  if(o.active&&!record.paused)toggleOrbit(record);
  if(reduced){
    o.turn=o.aim;o.height=o.rise;
  }else{
    const k=1-Math.exp(-o.speed*dt);
    o.turn+=(o.aim-o.turn)*k;
    o.height+=(o.rise-o.height)*k;
  }
  if(!o.active&&Math.abs(o.turn)<.0001&&Math.abs(o.height)<.001)delete record.orbit;
}

// Swing the eye about the exact subject the wildlife lens was tracking.
// Keep the same horizontal distance and allow for the slope underfoot.
export function wildlifeView(ctx,eye,tx,tz,target,zoom){
  const dx=eye.x-tx,dz=eye.z-tz,range=Math.hypot(dx,dz);
  const yaw=wrap(ctx.driver.angle+Math.atan2(-dx,dz)),pitch=Math.atan2(target-eye.y,range);
  const frame={eye,yaw,pitch,zoom,lift:1};
  if(ctx.log.orbit){
    const {turn,height}=ctx.log.orbit;
    const c=Math.cos(turn),s=Math.sin(turn);
    eye.x=tx+c*dx-s*dz;
    eye.z=tz+s*dx+c*dz;
    eye.y=Math.max(ctx.height(eye.x,eye.z)+.3,eye.y+height);
    frame.offset={turn,tilt:Math.atan2(target-eye.y,range)-pitch};
  }
  return frame;
}

// A link holds only the time in the public encounter and a point on
// its viewing arc. No photo, visitor identifier or saved trip leaves
// the device. Match the river photograph's millisecond precision.
export function wildlifeFrame(hash,getReport){
  const parts=/^#([a-z-]{1,22})(?:=(\d{1,5}),(-?\d{1,3}),(-?\d{1,4}))?$/.exec(hash);
  if(!parts)return;
  const id=labels.get(parts[1]);
  const entry=id&&getReport(id);
  if(!entry||entry.personal)return;
  if(!parts[2])return {id,sec:0};
  if(!canOrbit(id))return;
  const {arc,rise,low=-.42}=views.get(id);
  const [sec,turn,height]=parts.slice(2).map(n=>Number(n)/1000);
  if(sec>entry.length||Math.abs(turn)>arc||height<low||height>rise)return;
  return {id,sec,orbit:{turn,aim:turn,height,rise:height,speed:16,active:true}};
}
export function wildlifeHash({entry,sec,orbit}){
  const view=views.get(entry.id);
  if(!view||entry.personal||!orbit?.active)return;
  return '#'+view.name+'='+[sec,orbit.turn,orbit.height].map(n=>Math.round(n*1000)).join(',');
}
