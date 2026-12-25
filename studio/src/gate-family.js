// A small grazing ground beyond the arch visible in both versions of the
// arrival. Each animal's feet follow a measured path on the reserve clock.
// Drivers can catch a family grazing, moving, or turning to watch the car.
import {fromGate,entryAngle} from './entry.js';
const {min,max,sin,cos,hypot,atan2,PI,floor}=Math;
const tau=PI*2,fract=v=>v-floor(v),ramp=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const wrap=a=>atan2(sin(a),cos(a));
import {pastureLoop,restingPhase} from './pasture-loop.js';
const profiles=[
  // Grazing patch (metres), body scale, mean feeding time, stops, initial
  // bearing and individual clock. The grass and the thorn line follow the
  // outside of the bend. Leave the branch to the west and both lanes clear.
  [-5.81,-55.38,2.21,2.61,1.096,15.3,3,.138,.02],
  [-5.91,-64.31,2.39,3.41,1.03,8.24,3,.42,.237],
  [12.62,-63.28,4.09,3.69,1.047,5.1,3,.154,-.108,-.484],
  [16.43,-94.61,3.84,4.78,.801,8.38,4,-.36,.05]
];
function browse(seed,i){
  const [x,z,w,h,scale,dwell,count,bearing,lag,grade]=profiles[i],long=i>=2;
  const kind=long?'Giraffe':'Zebra';
  let n=(seed+9183*(i+339))|0;
  const roll=()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/4294967296;
  const phase=roll()*tau,yaw=bearing+(roll()-.5)*.63,sign=roll()<.5?-1:1;
  const size=scale*(.979+.039*roll());
  const {length,locate}=pastureLoop(x,z,w,h,yaw,sign,phase,grade);
  const steps=Math.round(length*(long?2.72:4.63)/(size*tau)),unit=length/steps;
  const speed=(long?1.03:.78)*(.94+.17*roll());
  const rampTime=long?1.05:.83;
  const spans=[];
  let period=0;
  for(let j=0;j<count;j++){
    const first=Math.round(steps*j/count),last=Math.round(steps*(j+1)/count);
    const arrived=period,start=arrived+dwell*(.58+.89*roll());
    const travel=(last-first)*unit;
    period=start+travel/speed+rampTime;
    spans.push({arrived,start,end:period,first,steps:last-first,travel});
  }
  const offset=period*fract(roll()+lag);
  const m={kind,size,id:'gate/'+i,group:long?'gate-giraffe':'gate-zebra',young:i===3,phase,
    variant:false,run:0,stalk:0,rest:0,spar:0,threat:false,alarm:false,gate:true};
  function pose(time,conditions){
    const age=fract((time+offset)/period)*period;
    const leg=spans.find(q=>q.end>age)??spans.at(-1);
    const t=max(0,age-leg.start),left=leg.end-age;
    const velocity=speed*min(1,t/rampTime,left/rampTime);
    const forward=t<rampTime?t*t*.5*speed/rampTime:left<rampTime?
      leg.travel-left*left*.5*speed/rampTime:(t-rampTime*.5)*speed;
    const from=leg.first*unit;
    const at=locate(from+forward),{x:lx,z:lz,angle:localAngle}=at;
    const track={at,from,progress:forward/unit,steps:leg.steps,length:unit,long,size};
    // The table is a renderer aid, never part of the saved population.
    Object.defineProperty(track,'locate',{value:locate});
    const angle=localAngle+entryAngle,pace=velocity*at.rate;
    const stride=ramp(velocity/(speed*.82));
    const feeding=ramp((leg.start-age+.21)/1.26)*ramp((age-leg.arrived+.13)/1.33);
    const bob=sin(time*.578+phase),lift=ramp((sin(time*.38+phase)+.24*cos(time*.811+phase*3)-(i===0?.61:.17))*3.4);
    const graze=long?.044*(1+bob):(.938-.883*lift)*feeding*(conditions?.wet?.95:1)+.026*(bob+1);
    const lead=locate(from+forward+(long?1.12:.7));
    const look=(long?.37:.23)*sin(time*.327+phase)+.081*bob+.66*stride*wrap(lead.angle-localAngle);
    return {...m,...fromGate(lx,lz),lx,lz,localAngle,angle,speed:pace,track,time,
      vx:pace*cos(angle),vz:-pace*sin(angle),graze,look,step:tau*(restingPhase(long)+leg.first+track.progress),stride,
      activity:stride>.1?'travel':graze>.34?'feed':'watch'};
  }
  function browseAt(time,conditions){
    const p=pose(time,conditions);
    // A step from one tuft to the next is a short curve that ends in a
    // pause. Drivers should not extrapolate that step through a whole road.
    if(p.speed>.01)p.stepPath=[1,2,3,4].map(k=>{
      const q=pose(time+k,conditions);
      return {x:q.x-p.x,z:q.z-p.z};
    });
    return p;
  }
  return {...m,pose,browseAt};
}
export function gateFamily(seed=0){
  return profiles.map((_,i)=>browse(seed,i));
}
// Looking at the jeep is a local response. It never initiates travel or
// changes the positions seen by somebody returning on the same road.
export function watching(a,x,z,range){
  const facing=wrap(atan2(a.z-z,x-a.x)-a.angle);
  const scan=sin(a.time*.426+a.phase*3.48)+.29*sin(a.time*.91+a.phase);
  const interested=(1-.53*a.stride)*ramp((23-range)/13)*ramp((scan-.31)/.58);
  return {graze:a.graze*(1-interested),look:a.look*(1-interested)+max(-.97,min(.97,facing))*interested*ramp((PI-Math.abs(facing))/.94)};
}
// Closest lateral separation along an animal's next few steps. The present
// position is always part of the test, even when a future step turns away.
export function approachMargin(a,side,u,v,seconds){
  let prev=side,best=Math.abs(prev);
  for(let i=0;i<a.stepPath.length&&seconds>i;i++){
    const q=a.stepPath[i];
    const next=prev+Math.min(1,seconds-i)*(side+q.x*u+q.z*v-prev);
    if(next*prev<=0)return 0;
    best=Math.min(best,Math.abs(next));prev=next;
  }
  return best;
}
