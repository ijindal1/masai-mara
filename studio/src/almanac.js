import {fieldConditions} from './day.js';
const mod=t=>((t%1440)+1440)%1440;

// Light can travel one hour per real minute while physical motion and
// sound continue at normal speed. Each observation records the weather
// and the rate in effect from that instant. A returning animal can then
// reconstruct the start AND the destination of its current journey.
export function sunClock(at,minutes,weather){
  const history=[];
  const setting=(when,t,running,sky)=>({at:when,minute:mod(t),running,green:sky.green,rain:sky.rain});
  history.push(setting(at,minutes,false,weather));
  function sample(t){
    let j=history.length-1;
    while(j&&history[j].at>t)j--;
    return history[j];
  }
  function minute(t,point=sample(t)){
    return mod(point.minute+(point.running?Math.max(0,t-point.at):0));
  }
  const sky={
    get running(){return history.at(-1).running},
    snapshot(){return history.map(row=>({...row}))},
    minute,
    conditionsAt(t){
      const p=sample(t);
      return fieldConditions(minute(t,p)/60,p);
    },
    change(t,running,weather){
      const last=history.at(-1);
      if(last.running===running&&weather.green===last.green&&weather.rain===last.rain)return;
      const next=setting(t,minute(t,last),running,weather);
      if(last.at===t&&history.length>1)history.pop();
      history.push(next);
      // The longest two legs together are shorter than ten minutes.
      // Retain the active setting at that boundary and any newer changes.
      while(history.length>2&&history[1].at<t-600)history.shift();
    }
  };
  return sky;
}
export function preserveLight(ctx,time,minutes,sky){
  ctx.sunClock??=sunClock(time,minutes,sky);
  return ctx.sunClock;
}

export function replayClock(entries){
  if(!entries?.length)return;
  const [first]=entries;
  const sky=sunClock(first.at,first.minute,first);
  for(const point of entries)sky.change(point.at,point.running,point);
  return sky;
}
