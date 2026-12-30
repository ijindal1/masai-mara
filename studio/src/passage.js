// Two interpreted viewing reaches, aligned with the mapped river centrelines.
// The local cut banks, water depth and way the herd chooses a ford are scenery,
// not survey data or a prediction of a crossing. Distances are in metres.
import {clamp,dist,waterDistance,places} from './reserve.js';
const {abs,cos,sin,min,max,exp,atan2,hypot,floor}=Math;
const smooth=(a,b,v)=>{const f=clamp((v-a)/(b-a),0,1);return f*f*(3-2*f)};
const mix=(a,b,f)=>a+(b-a)*f;

function reach(id,shift,width,salt){
  const stop=places.find(p=>p.id===id);
  const q=waterDistance(stop.x,stop.z,150),{dx,dz,l}=q.segment;
  const c=dx/l,s=dz/l;
  const bank=Math.sign((stop.z-q.z)*c-(stop.x-q.x)*s);
  return {id,name:stop.name,salt,stop,x:q.x+c*shift,z:q.z+s*shift,dx:c,dz:s,nx:-s*bank,nz:c*bank,width};
}
export const reaches=[reach('wild0',29,18.6,641),reach('wild8',28,11.8,811)];
export function riverPoint(r,u,v=0){
  return {x:r.x+r.nx*u+r.dx*v,z:r.z+r.nz*u+r.dz*v};
}
export function nearReach(x,z,limit=206){
  for(const r of reaches){
    if(abs(x-r.x)>limit||abs(z-r.z)>limit)continue;
    if((x-r.x)**2+(z-r.z)**2<limit*limit)return r;
  }
}
export function bankWidth(r,v){
  // Small scoops in the banks between the broad bends of the channel.
  const k=.32+.68*smooth(7,25,abs(v));
  const eroded=(.224*sin(v*.778+r.salt)+.18*cos(1.522*v)+.088*sin(2.79*v))*k;
  return r.width+.81*sin(v*.095+r.salt)+.42*cos(v*.211)+.68*sin(v*.073)+eroded;
}
export function banks(surface){
  const levels=new Map(reaches.map(r=>[r,surface(r.x,r.z)-(r.id==='wild8'?1.68:.31)]));
  return (x,z)=>{
    const r=nearReach(x,z);
    if(!r)return;
    const dx=x-r.x,dz=z-r.z;
    const v=dx*r.dx+dz*r.dz;
    const k=1-smooth(55,199,hypot(dx,dz));
    const level=levels.get(r)-.0015*v;
    const width=bankWidth(r,v);
    const u=dx*r.nx+dz*r.nz;
    const y=abs(u)-width;
    const worn=(1-smooth(7,25,abs(v)))*(1-smooth(5,22,y));
    const verge=u<0?0:(1-smooth(1,13,abs(v+26*clamp(y/14,0,1))))*(1-smooth(22,42,y));
    return {r,v,u,k,width,level,worn,verge};
  };
}
export function carve(original,water,bed){
  if(!bed?.k||water.d>55)return original;
  const {width,v,level,k}=bed,d=water.d-width;
  // The haul-out is gently trampled. The banks steepen to either side.
  const ledge=smooth(9,33,abs(v))*(1-bed.verge);
  const slope=.85+.16*cos(v*.37)+.11*sin(v*.73);
  const base=level-1.72+1.76*smooth(-5,.15,d);
  const rise=slope*(1.17+ledge*1.25)*smooth(-.25,5.1,d)
    +.43*smooth(3,12,d)+.12*sin(.92*d+.42*v)*smooth(2,7,d);
  const gullies=.284*cos(1.176*v+.264*d+.13*sin(v*1.416))+.15*cos(2.041*v-.132*d)+.114*sin(3.24*d+.47*v);
  const scar=(.11+.89*ledge)*smooth(-1.25,3,d)*(1-smooth(4,11,d));
  const y=base+rise*(bed.u<0?1:.87-.28*bed.verge)+scar*gullies;
  return mix(original,y,k*(1-smooth(6,22,d)));
}

function random(seed){
  let n=seed|0;
  return ()=>{n=Math.imul(n^(n>>>16),2246822507)+1013904223|0;return (n>>>0)/4294967296};
}
const period=515;
function wave(r,seed,index){
  const rand=random(seed^Math.imul(index,39029)^r.salt);
  const first=index*period+66+65*rand();
  const flight=rand()<.16;
  const lanes=9+floor(rand()*4),rows=18+floor(rand()*8);
  const turn=rand()<.5?1:-1;
  const pause=7+11*rand();
  const troop=[];
  for(let j=0;j<lanes;j++){
    const v=(j-(lanes-1)*.5)*1.96+(rand()-.5)*.19;
    const file=j-floor(lanes*.46);
    const wait=file?1.02+3.87*rand()+.138*Math.abs(v):0;
    // The two neighbouring files follow the first to go in, then the
    // next two. Outer files keep their own timing and the RNG stream.
    const start=file&&abs(file)<=2?1.04+.35*(abs(file)-1)+.246*wait+(file>0?.28:0):wait;
    const drift=4.19+rand()*.15;
    const tempo=.94+rand()*.176;
    let entry=start;
    for(let row=0;row<rows;row++){
      const id=r.id+'@'+index+'/'+j+'-'+row;
      const size=row>3&&rand()<.105?.69+rand()*.11:.88+rand()*.21;
      troop.push({id,entry,j,row,turn,lane:v,v:v+(rand()-.5)*.28,drift:drift+.084*(rand()-.5),size,phase:rand()*6.283,
        variant:rand()<.46,coat:.67+rand()*.52,pace:tempo});
      entry+=1.826+rand()*1.16+(rand()<.16?1.97:0);
    }
  }
  const last=max(...troop.map(m=>m.entry))+r.width*1.1+8;
  return {id:r.id+'@'+index,first,last,r,flight,lanes,rows,pause,turn,troop};
}
// A single clock governs the whole column, including the hesitation before
// entry. A late arrival sees backs on the other side and an emptying bank.
function hold(t,duration){
  const start=-duration-4.6,end=-4.6;
  const ramp=1.4;
  if(t<start-ramp)return t+duration;
  if(t<start+ramp)return end-((start+ramp-t)**2)/(4*ramp);
  if(t<end-ramp)return end;
  if(t<end+ramp)return end+((t-end+ramp)**2)/(4*ramp);
  return t;
}
// Compactly supported accelerations avoid feet running on the spot when
// the line stops. Entry is faster than swimming. The last metre is a push.
function span(t,a,b){
  if(t<a)return 0;
  if(t>b)return t-(a+b)*.5;
  return (t-a)**2/(2*(b-a));
}
// One animal walks out ahead of the line and waits near the drop.
// Its last steps are shorter than the followers' galloping approach.
const checkAt=-2.96,checkSpeed=1.22,drive=-1.22,flightTime=.68,runSpeed=5.46;
function scout(age,pause){
  if(age>=-2.57)return age;
  return hold(age+1.62,pause)-span(age,-4.91,-4.25)+span(age,-3.35,-2.57);
}
function checkingSteps(m,t,cadence){
  // Two walking strides after the pause, then let the gallop take
  // over. The hoof clock and the planted footprints travel together.
  const d=(t-checkAt*m.pace)*checkSpeed+(runSpeed-checkSpeed)*span(t,drive,-flightTime);
  const plant=smooth(-2.24,-1.69,d)*(1-smooth(drive,-1,t));
  if(!plant)return;
  const length=2*Math.PI*checkSpeed/cadence,steps=d<0?2:3;
  const x=d<0?steps*length+d:d;
  // Lengthen the last swing to carry the hind hoof forward into the
  // push. Without this it comes down while the animal is still walking.
  const progress=x/length-(d>0?.27*smooth(1.22,1.88,x/length):0);
  return {steps,progress,size:m.size,long:false,plant,
    at:{x,z:0,c:1,s:0},arc:{len:length*steps,bend:0,forward:0,side:0}};
}
// The last stride ends at the lip. The column clock marks the first
// contact of the forefeet with the water, never the apex of the jump.
function path(r,m,t){
  const w=bankWidth(r,m.lane),p=m.phase;
  // u goes from the far bank to the observer's bank. The current adds a
  // second component while swimming. A fan of tracks opens on leaving.
  const end=(2*w-2.72)/2.07;
  // Maintain running speed through flight. Brake in the water, losing
  // the longer stride over the first few strokes to rejoin the old track.
  const settle=smooth(.44,4.2,t);
  // Measure back from first contact. End the run with the chest over
  // the edge and the last rear hoof still planted in the damp bank.
  const brake=3.39;
  const approachRun=(runSpeed-1.55)*span(-t,1.1,2.6)-.91*(1-smooth(-2.9,-.86,t));
  const leader=m.entry===0?smooth(-16,-6,t):0;
  const finalSteps=(runSpeed-checkSpeed)*span(-t,flightTime,-drive);
  const track=-w+1.14+brake*.0875+runSpeed*t+mix(approachRun,finalSteps,leader)
    +1.91*(1-settle)-brake*(span(t,0,.44)+.22*settle)
    +3.32*span(t,end-1.7,end+.07)-3.64*span(t,end+2,end+5);
  // Stagger the followers. Use one increasing delay per file so neighbours
  // can't overtake each other. Leave the final run to the bank unchanged.
  const gap=m.row?smooth(10,42,-track-r.width)*(2.7+2.6*sin(4.76*m.j+m.turn)):0;
  const u=track-gap;
  // Every file runs on a shared pace so the last row cannot overtake
  // the first. Spread and current are spatial fields. Even as adjacent
  // animals accelerate at different times their tracks remain distinct.
  const drift=smooth(-r.width-1.38,r.width+1.65,u);
  const incoming=max(0,-u-r.width),leaving=max(0,u-r.width);
  const approach=1-exp(-.031*incoming),fan=1-exp(-.025*leaving);
  const spread=1+.518*approach+.82*fan+.0022*incoming+.0044*leaving;
  const bend=sin(.092*u+1.1*m.turn)+.68*cos(.129*u+2.81*m.turn);
  const lateral=.089*sin(.69*t+p)+.056*sin(.28*t+p)+(.12*approach+.14*fan)*sin(2.1*p);
  let v=m.v*spread+m.drift*drift+bend*(.46+.72*approach+.79*fan)
    +m.turn*(.183*leaving+2.95*fan-.055*incoming)+lateral;
  if(incoming>10){
    // Out on the plain, three loose groups converge at the ford.
    // The two widening gaps are monotone across the herd. Individuals
    // wander within their own corridor, independent of playback order.
    const stray=sin(p*2.41+.083*incoming);
    if(m.row)v+=.45*stray*smooth(10,23,incoming);
    const left=(2.55+1.96*sin(.108*incoming+m.turn))*Math.tanh(m.lane+3.3);
    const right=(2.51+2.04*cos(.093*incoming-m.turn))*Math.tanh(m.lane-2.8);
    const open=m.lane*1.86+left+right+1.12*stray+1.74*bend-.036*m.turn*incoming;
    v=mix(v,open,smooth(26,59,incoming));
  }
  return {...riverPoint(r,u,v),u,v,end,gap};
}
function tangent(r,m,t){
  const a=path(r,m,t),b=path(r,m,t+.06);
  const length=hypot(b.x-a.x,b.z-a.z);
  return {x:a.x,z:a.z,c:(b.x-a.x)/length,s:(b.z-a.z)/length};
}
function stridePhase(m,t){
  return m.phase+((1.55*4.5)*t+(9.6-1.55*4.5)*span(t,-2.2,-1.1))/m.size;
}
function sample(wave,m,dt,age,time,x,z){
  const {r}=wave;
  const leader=m.entry===0&&age<0;
  if(leader)dt=scout(age,wave.pause);
  const t=(dt-m.entry)*m.pace;
  if(t< -226||t>216)return;
  const p=path(r,m,t);
  const range=hypot(p.x-x,p.z-z);
  if(range>268)return;
  const advance=((leader?scout:hold)(age+.06,wave.pause)-dt)*m.pace;
  const b=path(r,m,t+advance);
  const vx=(b.x-p.x)/.06,vz=(b.z-p.z)/.06,speed=hypot(vx,vz);
  const theta=atan2(-r.nz,r.nx);
  // Keep the body on the trail tangent while stationary. The head
  // carries the glance back towards the other animals.
  const facing=leader&&speed<.3?tangent(r,m,t):null;
  const angle=facing?atan2(-facing.s,facing.c):speed>.12?atan2(-vz,vx):theta+.12*sin(m.phase+.4*age);
  const {size,phase,id,variant,coat}=m;
  const swim=smooth(0,.72,t)*(1-smooth(p.end-1.02,p.end+.25,t));
  const leap=clamp(1+t/flightTime,0,1);
  const lift=4*leap*(1-leap);
  const run=smooth(2.4,5.1,speed);
  const shore=clamp((t-p.end+2)/3,0,1);
  const impact=smooth(0,.13,t)*exp(-((t-.16)**2)/.088);
  let launch,splash;
  if(t>-flightTime-.19&&t<.65){
    m.lip??=tangent(r,m,-flightTime);
    launch={...m.lip,duration:flightTime/m.pace,age:t/m.pace};
  }
  if(t>=0&&t<2){
    m.hit??=tangent(r,m,0);
    splash={...m.hit,age:t/m.pace};
  }
  const head=smooth(-3,-1.16,t)*(1-smooth(.32,1.4,t));
  let step=stridePhase(m,t)+(-4.5*p.gap
      +(5.68-9.6)*span(t,-.18,.18)+(9.7-5.68)*span(t,p.end-1.4,p.end+.4)
      +(6.44-9.7)*span(t,p.end+2,p.end+5))/size;
  // Lengthen or shorten the final strides to leave the rear hoof planted
  // at push-off. Keep this independent of frame history for replays.
  if(t>-3.2&&t<1.2){
    const correction=-1.36-stridePhase(m,-flightTime);
    step+=atan2(sin(correction),cos(correction))*smooth(-3.2,-.94,t)*(1-smooth(.18,1.2,t));
  }
  let track;
  if(leader&&t< -flightTime&&t> -16){
    // Work backwards from the same hind-foot push as the rest of the
    // column. Acceleration lasts half a stride. At the check the phase
    // must be .41 of a full walk cycle (restingPhase in pasture-loop).
    const beat=9.6/size,ramp=(-flightTime-drive)*.5;
    const swing=2*Math.PI*(3-.41)-1.36;
    const cadence=(swing-beat*ramp)/(-flightTime-checkAt*m.pace-ramp);
    const push=stridePhase(m,-flightTime),delta=-1.36-push;
    const stance=push+atan2(sin(delta),cos(delta))-swing;
    const walk=stance+cadence*(t-checkAt*m.pace)+(beat-cadence)*span(t,drive,-flightTime);
    step=mix(step,walk,smooth(-16,-6,t));
    track=checkingSteps(m,t,cadence);
  }
  const check=leader?smooth(-4.64,-4.06,age)*(1-smooth(-3.78,-3.13,age)):0;
  const graze=leader?.55*smooth(-5.76,-4.78,age)*(1-smooth(-4.51,-3.94,age)):0;
  const brace=leader?.82*smooth(-3.84,-3.35,age)*(1-smooth(-3.28,-2.62,age)):0;
  const look=.13*cos(.85*time+phase)-1.18*check*(r.nz*r.dx-r.nx*r.dz);
  return {id,group:wave.id,x:p.x,z:p.z,angle,speed,vx,vz,size,phase,variant,kind:'Wildebeest',young:size<.8,
    run,stride:smooth(.04,.68,speed),step,look,graze,listen:check,brace,track,stalk:0,coat,range,passage:true,
    launch,splash,crossing:t>=-1.72&&t<p.end+3.8,swim,lift,leap,impact,head,shore,submerged:swim>.35,inRiver:swim>.04,
    activity:swim>.65?'swim':speed>.12?'travel':'watch'};
}
// A resident crocodile shares the reach with the migrants, even in the
// green season. Long breaths and brief dives are independent of the herd.
function reptile(r,seed,time,day){
  const phase=((seed^r.salt)>>>0)%441*.12;
  const t=time+phase;
  const travel=t*.035;
  const u=r.width*.52+3.24*Math.cos(travel)+1.22*sin(.133*t);
  const v=-18+8.7*sin(travel)+.83*sin(.156*t);
  const guide=.035;
  const du=-3.24*sin(travel)*guide+.162*cos(.133*t);
  const dv=8.7*cos(travel)*guide+.129*cos(.156*t);
  const vx=du*r.nx+dv*r.dx,vz=du*r.nz+dv*r.dz;
  const speed=hypot(vx,vz),size=.86+(((seed*3+r.salt)>>>0)%372)*.00087;
  const dive=smooth(.49,.95,cos(.071*t+.61*sin(.12*t)));
  return {id:r.id+'-croc',group:r.id+'-croc',...riverPoint(r,u,v),phase,kind:'Crocodile',
    size,angle:atan2(-vz,vx),speed,vx,vz,look:0,graze:0,step:t,stride:clamp(speed*1.9,0,1),
    run:0,submerged:true,inRiver:true,dive,activity:dive>.37?'dive':'float'};
}
// How long to wait at this bank for the same swimmer to take a breath.
// This is a query. The reserve clock only advances if the visitor waits.
export function timeToSurface(r,seed,now){
  for(let seconds=0;seconds<=55;seconds+=.5){
    if(reptile(r,seed,now+seconds).dive<=.036&&reptile(r,seed,now+seconds+4).dive<=.036)return seconds;
  }
  return null;
}
export function passage(seed){
  const stages=new Map();
  function group(r,index){
    const id=r.id+'/'+index;
    if(stages.size>14)stages.clear();
    if(!stages.has(id))stages.set(id,wave(r,seed,index));
    return stages.get(id);
  }
  return (x,z,time,day,list,calendar)=>{
    const r=nearReach(x,z,453);
    if(!r)return;
    const n=floor(time/period);
    let next=Infinity,current=null;
    if(r.id==='wild0')list.push(reptile(r,seed,time,day));
    if(!day.green&&(!day.afterDark||calendar)){
      for(let i=n-1;i<=n+2;i++){
        const w=group(r,i),age=time-w.first;
        // A balked herd never commits. Leave a quiet gap until the next
        // column. The optional wait advances to a real future wave.
        if(w.flight)continue;
        if(calendar){
          // Herds which began approaching the water in daylight can
          // finish in low light. A new column cannot begin after dark.
          const dawn=calendar.conditionsAt(w.first-w.pause-15);
          if(dawn.afterDark||dawn.green)continue;
        }
        if(age<0)next=min(next,-age);
        if(age< -227||age>320)continue;
        const dt=hold(age,w.pause);
        if(age>=-w.pause-15&&age<w.last+16)current={...w,age};
        for(const m of w.troop){
          const a=sample(w,m,dt,age,time,x,z);
          if(a)list.push(a);
        }
      }
      for(let i=n+3;i<n+20&&next===Infinity;i++){
        const w=group(r,i);
        if(!w.flight&&!calendar?.conditionsAt(w.first-w.pause-15).afterDark)next=w.first-time;
      }
    }
    const leader=current?.troop.find(m=>m.entry===0)?.id;
    return {r,leader,group:current?.id,next,view:dist({x,z},r.stop)<54,age:current?.age,count:current?.troop.length,
      passing:!!current&&current.age>=-1.7&&current.age<current.last,
      gathered:!!current&&current.age< -1.7,over:!!current&&current.age>current.last};
  };
}
