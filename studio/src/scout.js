// Where would we stop with the light, cover and wildlife that are here
// today? Read the same simulation as the jeep at a single reserve time.
// A named place never triggers a search outside that area.
import {newSafari} from './roam.js';
import {planting} from './standing-cover.js';
import {fieldStops,fieldRequest,lionBearingCost} from './guide-search.js';
import {places} from './reserve.js';
import {stopForView} from './lookout.js';
import {lineOfSight} from './signals.js';
const {max,abs,cos,sin}=Math;

export function survey(place,subject,seed,time,hour){
  const ctx=newSafari(place,seed,time);
  ctx.hour=hour;ctx.traffic.length=0;
  ctx.advance(0,0,0,true,time);
  const plan=planting(ctx);
  try{
    const view=stopForView(ctx,fieldRequest(place,subject.key));
    if(!view)return;
    const {a,range,bearing}=view;
    // Prefer a profile in clear light, with room to follow a moving head,
    // to a fleeting look behind a pillar. Avoid cutting to a diving head.
    const open=bearing<-.98&&bearing>-1.97||bearing>=-.328&&bearing<.62;
    const profile=abs(sin(a.angle)*(a.x-ctx.driver.x)+cos(a.angle)*(a.z-ctx.driver.z))/range;
    const distance=range/max(.61,a.size);
    const moving=a.speed>.3||a.jump;
    const active=moving||a.alarm||a.browse||a.young||a.call>=0||a.perch;
    const ideal=a.kind==='Elephant'||a.kind==='Giraffe'?34:25;
    const weight=lionBearingCost(ctx.driver,a)+abs(distance-ideal)+max(0,distance-59)*.52+(open?0:38)+(active?0:5)-profile*3;
    let closing=false;
    if(moving||a.dive!=null||a.waterborne){
      // A short extrapolation of this animal's path, independent of any
      // actions by the player. This temporary context is then discarded.
      ctx.advance(0,0,0,true,time+2.38);
      const next=ctx.creatures.find(b=>b.id===a.id);
      closing=!next||next.dive>.08||next.submerge>.31||!lineOfSight(ctx,ctx.driver,next,true);
    }
    return {place,range,bearing,id:a.id,score:weight+(closing?85:0),closing};
  }finally{plan.dispose()}
}

// Additional road vertices along these same rivers. The offsets from the
// map pin are in metres. Their position never varies with the population.
const bends={
  wild0:[[-409,894],[501,-1970],[-1339,2089]],
  wild5:[[-2566,-982],[2921,638]],
  wild8:[[954,90],[1367,-212],[-2842,18]]
};
export function bestStop(subject,seed,time,hour){
  const stops=fieldStops(places,subject);
  let best,attempts=0;
  function check(p){
    const seen=survey(p,subject,seed,time,hour);
    attempts++;
    if(seen&&(!best||seen.score<best.score))best=seen;
    return best&&best.score<14;
  }
  // A species chosen in Explore can appear at several map locations.
  // Keep the first good sighting. Never change seed, weather or hour.
  for(const p of stops)if(check(p))break;
  if(subject.key==='hippo'&&(!best||best.score>57)){
    outer:for(const p of stops)for(const [dx,dz] of bends[p.id]||[]){
      if(check({...p,x:p.x+dx,z:p.z+dz}))break outer;
    }
  }
  return {place:best?.place??stops[0],seen:!!best,attempts,view:best};
}
