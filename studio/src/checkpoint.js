import {tripStorage} from './storage.js';
// A small browser-local bookmark. The fields describe the visitor, never
// animals, passers-by, a recording, or a frozen copy of the whole landscape.
import {road} from './roam.js';
import {places,trackPoint} from './reserve.js';
import {airRoutes} from './wind.js';
import {START,CAMP} from './route.js';

const name='engine-off.last-stay.1';
const valid=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max;
const onRoad=({x,z})=>valid(x,-72000,14400)&&valid(z,-39000,33000)&&road(x,z,38).d<28;
export function locate(where){
  if(!where)return null;
  return places.find(p=>p.id===where.id)??(onRoad(where)?trackPoint(where.x,where.z):null);
}
export function roadSeat(ctx,minutes){
  const {x,z,angle}=ctx.driver;
  return {x,z,angle,minutes,passenger:!!ctx.passenger,running:!!ctx.sunClock?.running,odometer:ctx.odometer};
}

function validSeat(data){
  return data&&onRoad(data)&&Number.isFinite(data.angle)&&valid(data.minutes,0,1439);
}
export function validPoint(record){
  if(!record||typeof record.title!=='string'||!valid(record.title.length,1,96))return false;
  if(!valid(record.yaw,-1e6,1e6)||!valid(record.pitch,-1.5,1.5))return false;
  switch(record.kind){
    case 'arrival':return valid(record.metres,START,CAMP);
    case 'jeep':return validSeat(record.seat);
    case 'camp':return (!record.car||validSeat(record.car))&&record.walk&&valid(record.walk.x,-64,76)&&valid(record.walk.z,-154,15)
      &&valid(record.walk.yaw,-1e6,1e6)&&valid(record.walk.pitch,-1.5,1.5);
    case 'air':return (record.site==null||airRoutes.some(([id])=>id==='air-'+record.site))
      &&valid(record.height,record.site?12:.1,66)&&(record.target==null||valid(record.target,14,64))
      &&valid(record.trim,-1e4,1e4)&&valid(record.distance,0,1e6)
      &&valid(record.elapsed,0,1e6)&&(!record.site||validSeat(record.seat));
    case 'picnic':return true;
  }
  return false;
}

export function lastStay(){
  try{
    const current=JSON.parse(tripStorage.getItem(name));
    return validPoint(current)?current:null;
  }catch{return null}
}

export function bookmark(snapshot){
  let latest='',next=0;
  const save=()=>{
    const record=snapshot();
    if(!record)return;
    const value=JSON.stringify(record);
    if(value===latest)return;
    try{tripStorage.setItem(name,value);latest=value}catch{}
  };
  window.addEventListener('pagehide',save);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)save()});
  return (time=Infinity)=>{
    if(time<next)return;
    if(Number.isFinite(time))next=time+4;
    save();
  };
}
