// Starting the shortest-path tree at the destination lets us ask how far
// each end of the jeep's current road is from it, even after a wrong turn.
// Cache only this edge. Distance and the actual chosen fork stay live.
import {directions,dist,sarova} from './reserve.js';

const cache=new WeakMap();
const equal=(a,b)=>a.x===b.x&&a.z===b.z;

export function routeAdvice(ctx,place=sarova){
  const {edge:{a,b,d,len},driver,fork}=ctx;
  let record=cache.get(ctx);
  if(!record||record.a!==a||record.b!==b||record.place!==place){
    const back=directions(place,a),ahead=directions(place,b);
    record={a,b,place,back,ahead};
    cache.set(ctx,record);
  }
  const {back,ahead}=record;
  const remaining=Math.min(d+back.length,len-d+ahead.length);
  // Immediately after taking a wrong exit the vehicle can still be
  // centred on the old junction. Avoid sending it back along its own edge.
  const reverse=d+back.length<len-d+ahead.length||
    (ahead.route.length>1&&equal(ahead.route.at(-2),a));
  const path=(reverse?back:ahead).route;
  const stop=path[0];
  const arrived=dist(driver,stop)<(place.id==='sarova'?2.55:ctx.farewell&&place.id==='gate0'?11:26);
  const result={remaining,path,arrived,reverse,index:-1,place};
  if(reverse||arrived||!fork?.choices.length||fork.distance>=remaining)return result;
  // Directions are stored from the destination towards the jeep.
  for(let j=path.length-1;j>0;j--){
    if(equal(path[j],fork.point)){
      const index=fork.choices.findIndex(exit=>equal(exit.b,path[j-1]));
      if(index<0)break;
      const last=fork.choices.length-1;
      const turn=index===0?'Left':index===last?'Right':last===2?'Middle':index===1?'Middle left':'Middle right';
      Object.assign(result,{turn,index,selected:fork.selected===index});
      break;
    }
    if(dist(driver,path[j])>85)break;
  }
  return result;
}

// Walk backwards from the destination along the same road graph the
// compass follows. No interpolation across bends, rivers or obstacles.
export function roadMarker(path,remaining){
  let d=Math.max(0,remaining);
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],l=dist(a,b);
    if(l<1e-6)continue;
    if(d<=l||i===path.length-1){
      const f=Math.min(1,d/l);
      return {id:'view',type:'track',x:a.x+f*(b.x-a.x),z:a.z+f*(b.z-a.z),
        angle:Math.atan2(b.x-a.x,b.z-a.z)};
    }
    d-=l;
  }
}

// A short transfer still uses the real approach to each place. Keep
// some road on both sides of every cut. An arriving jeep must have a
// clear patch of road, irrespective of what it happens to encounter.
export function stageDistance(advice){
  if(!advice||advice.arrived||advice.remaining<245)return;
  const m=advice.remaining;
  return m>12600?Math.min(9750,.48*m):m>2950?1280:116;
}
export function clearMarker(ctx,advice,now){
  const left=stageDistance(advice);
  if(left==null)return;
  for(let n=0;n<20;n++){
    const remaining=left+(n%2?1:-1)*Math.ceil(n/2)*11;
    if(remaining<70||remaining>advice.remaining-80)continue;
    const point=roadMarker(advice.path,remaining);
    if(!point)break;
    const animals=ctx.population(point.x,point.z,now);
    if(animals.every(a=>a.inRiver||dist(a,point)>22))return point;
  }
}
