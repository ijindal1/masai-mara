// Fictional patrols. A call belongs to a time, a place and an individual.
// The same clock can be sampled in the vehicle or outside a tent.
import {fieldConditions} from './day.js';
import {localCamp,globalCamp} from './forecourt.js';
import {waterDistance,clamp} from './reserve.js';

const {sin,cos,hypot,atan2,PI,floor,min,max}=Math;
const tau=PI*2;
const wrap=a=>atan2(sin(a),cos(a));
const ease=f=>f<0?0:f>1?1:f*f*(3-2*f);
function mix(n){
  n=Math.imul(n^n>>>16,0x21f0aaad);
  n=Math.imul(n^n>>>15,0x735a2d97);
  return ((n^n>>>15)>>>0)/4294967296;
}
const centre={x:-2182,z:1140},north={x:-24893,z:-32595};
export const voiceLength=(round,pitch)=>(round?1.88:1.43)/pitch;
export const hyenaCycle=2*PI/1.186;

// Irregular circuits over open ground, shifted between individuals.
// Endpoints are the places an animal can stop to rest or call. Keep
// those off the road even for the second animal following at a lag.
function circuit(ctx,seed,c,axis){
  const points=[];
  for(let i=0;i<7;i++){
    const s=seed+211*i;
    let point;
    for(let k=0;k<18;k++){
      const yaw=axis+tau*(i+.4*mix(s+4+k))/7;
      const radius=36+mix(s+30+k)*28;
      const x=c.x+radius*cos(yaw),z=c.z-radius*sin(yaw);
      if(ctx&&c!==centre&&ctx.nearest(x,z,0).d<13)continue;
      point={x,z};break;
    }
    if(!point)return null;
    points.push(point);
  }
  // Cross the Mara North track at an angle. The direction of the crossing
  // depends on the particular circuit, not the position of a vehicle.
  if(mix(seed+110)>.5)points.reverse();
  return points;
}
function path(a,b,curve){
  const dx=b.x-a.x,dz=b.z-a.z,d=hypot(dx,dz);
  const u=dz*curve,v=-dx*curve;
  const length=[0];
  let x=a.x,z=a.z;
  for(let k=1;k<=28;k++){
    const f=k/28,y=sin(PI*f),i=a.x+dx*f+u*y,j=a.z+dz*f+v*y;
    length.push(length[k-1]+hypot(i-x,j-z));x=i;z=j;
  }
  const total=length[28];
  return {a,total,at(distance){
    if(distance<=0)return {x:a.x,z:a.z,angle:atan2(-dz-v*PI,dx+u*PI)};
    if(distance>=total)return {x:b.x,z:b.z,angle:atan2(-dz+v*PI,dx-u*PI)};
    let k=0;
    while(length[k+1]<distance)k++;
    const f=(k+(distance-length[k])/(length[k+1]-length[k]))/28;
    const y=sin(PI*f),h=PI*cos(PI*f);
    return {x:a.x+dx*f+u*y,z:a.z+dz*f+v*y,angle:atan2(-dz-v*h,dx+u*h)};
  }};
}
function territory(ctx,seed,c,i){
  const n=(Math.imul(i+123,0x17b7811)^seed)>>>0;
  const route=circuit(ctx,n,c,tau*mix(n-200));
  if(!route)return;
  const id='clan'+i,period=83+mix(n-3)*21;
  const offset=mix(n-1)*period*route.length;
  const party=[],count=mix(n-7)<.53?2:1;
  for(let j=0;j<count;j++){
    const h=n+1537*j;
    const spots=route.map(({x,z},k)=>{
      const t=atan2(z-c.z,x-c.x);
      return {x:x+j*5.7*cos(t),z:z+j*5.7*sin(t)};
    });
    const legs=spots.map((p,k)=>path(p,spots[(k+1)%spots.length],.19*mix(h+50+k)-.095));
    const who={legs,id:id+'.'+j,group:id,size:(j?.87:.949)+.092*mix(h+9),phase:tau*mix(h+49),
      pitch:(j?1.09:.937)+.114*mix(h+25),offset:offset-j*(6+mix(n-4)*5),cache:[],seed:h,j};
    party.push(who);
  }
  return {...c,period,party};
}
function calls(a,k,source,day){
  const h=a.seed+7919*k;
  // Syllables in a bout are variants of the caller's own voice. The
  // second animal sometimes answers from its own resting place.
  const rate=(day.afterDark?.89:.036+.69*day.evening)*(day.wet?.68:1);
  if(mix(h-41)>rate*(a.j?.7:1))return [];
  const n=3+floor(mix(h-25)*3),bout=a.id+'/'+k;
  let at=2.4+mix(h-202)*3;
  const out=[];
  for(let i=0;i<n;i++){
    const round=mix(h+5*i)<(i===n-1?.86:.31);
    const pitch=a.pitch*(.974+.055*mix(h+5*i+1));
    const duration=voiceLength(round,pitch);
    out.push({x:source.x,z:source.z,pitch,round,duration,at,bout,source:a.id,key:bout+'/'+i});
    at+=duration+1.18+mix(h+5*i+2)*1.03;
  }
  return out;
}
function interval(site,a,k,day,clock){
  const i=(k%12+12)%12;
  let p=a.cache[i];
  if(!p||p.k!==k||p.clock!==clock||!clock&&p.day!==day.id){
    const start=k*site.period-a.offset;
    const sky=clock?clock.conditionsAt(start):day;
    const m=a.legs.length;
    // In the heat several periods can pass in one shady hollow. The
    // previous departure, not the light at arrival, fixes each endpoint.
    function anchor(n,sky){
      const j=(n%m+m)%m;
      const hold=sky.heat*.823+(1-sky.evening)*.103+sky.wet*.142+(sky.green?.06:0);
      const place=mix(a.seed+7919*n+383)<hold?0:j;
      return a.legs[place].a;
    }
    const before=clock?clock.conditionsAt(start-site.period):day;
    const prev=clock?clock.conditionsAt(start-site.period*2):day;
    const u=anchor(k-1,prev),v=anchor(k,before),w=anchor(k+1,sky);
    const segment=(begin,end)=>{
      if(begin===end)return {a:begin,total:0,at:()=>({...begin,angle:atan2(site.z-begin.z,begin.x-site.x)})};
      const j=a.legs.findIndex(p=>p.a===begin);
      return a.legs[(j+1)%m].a===end?a.legs[j]:path(begin,end,.053);
    };
    const last=segment(u,v),route=segment(v,w);
    const h=a.seed+7919*k;
    const pace=1.23+mix(h-101)*.52+.81*sky.evening+.31*sky.cool-.43*sky.wet;
    const move=clamp(route.total/pace+1.17,14,site.period-31);
    const begin=clamp(28+8*mix(h-6)+sky.heat*29+sky.wet*10,28,site.period-move-2);
    const from=last.at(Infinity).angle,to=route.at(0).angle;
    p=a.cache[i]={k,start,clock,route,from,to,move,begin,day:day.id,
      nap:sky.evening<.44&&mix(h+32)<.3+sky.heat*.69,calls:calls(a,k,route.a,sky)};
  }
  return p;
}
function model(site,a,p,time){
  const {begin,move,route}=p;
  const age=time-p.start,t=clamp(age-begin,0,move),ramp=1.04;
  // A trapezoidal velocity profile, integrated before computing gait phase.
  const vmax=route.total/(move-ramp);
  const speed=vmax*min(1,t/ramp,(move-t)/ramp);
  const m=vmax*(t<ramp?t*t/(2*ramp):t>move-ramp?move-ramp-(move-t)**2/(2*ramp):t-ramp/2);
  const {x,z,angle}=route.at(m);
  const stride=ease(speed/1.09),rest=p.nap&&!p.calls.length?ease((age-4)/3)*ease(((route.total?begin-2:site.period)-age)/3):0;
  const look=(1-rest)*(.36*sin(time*.74+a.phase)+.21*sin(time*.3+a.phase))*(1-stride*.82);
  const inhale=p.calls.find(q=>age>=q.at-.6&&age<q.at+q.duration+.52);
  const call=inhale?age-inhale.at:-2;
  const sniff=(1-rest)*max(0,sin(a.phase+time*.423))**3;
  const facing=age<begin?p.from+wrap(p.to-p.from)*ease((age-begin+2.03)/2.03):angle;
  return {id:a.id,group:a.group,size:a.size,phase:a.phase,x,z,angle:facing,vx:speed*cos(angle),vz:-speed*sin(angle),
    kind:'Spotted hyena',young:false,variant:false,speed,stride,look,step:a.phase+m*hyenaCycle/a.size,run:0,stalk:0,
    trot:ease((vmax-1.5)/.67),graze:0,alarm:false,threat:false,call,duration:inhale?.duration??0,rest,sniff,
    activity:inhale?'whoop':rest>.45?'rest':stride>.2?'travel':sniff>.3?'scent':'watch'};
}
function listen(p,x,z,time,limit,future){
  if(!p.calls.length)return;
  const {a}=p.route,range=hypot(a.x-x,a.z-z);
  if(range>limit)return;
  const delay=range/343;
  let source;
  for(const q of p.calls){
    const age=time-(p.start+q.at+delay);
    if(future&&age<0||!future&&age>=0&&age<12){
      source={...q,range,age,delay};if(future)break;
    }
  }
  return source;
}
function nearby(site,x,z,time,day,clock,active,future=false){
  let voice;
  for(const a of site.party){
    const k=floor((time+a.offset)/site.period);
    for(let i=k;i<=k+(future?10:0);i++){
      const p=interval(site,a,i,day,clock);
      if(active&&hypot(site.x-x,site.z-z)<362){
        const b=model(site,a,p,time);
        if(hypot(b.x-x,b.z-z)<282)active.push(b);
      }
      const q=listen(p,x,z,time,day.wet?487:1090,future);
      if(q&&(!voice||Math.abs(q.age)<Math.abs(voice.age)))voice=q;
      if(q)break;
    }
  }
  return voice;
}
export function clans(ctx,seed){
  const yard=territory(ctx,seed,centre,1),resident=territory(ctx,seed,north,2);
  const ranges=new Map(),cell=2030;
  function scatter(u,v){
    const i=u*8192+v+907,hash=seed^Math.imul(14573,i);
    if(mix(hash)>.61)return;
    const x=(u+.17+.66*mix(hash+1))*cell,z=(v+.17+.66*mix(hash+2))*cell;
    if(hypot(x-centre.x,z-centre.z)<1430||hypot(x-north.x,z-north.z)<1480)return;
    if(waterDistance(x,z,100).d<121||ctx.near(x,z,119))return;
    for(let k=0;k<8;k++){
      const a=k*PI/4;
      if(ctx.near(x+67*cos(a),z+67*sin(a),94))return;
    }
    return territory(ctx,seed,{x,z},i);
  }
  return (x,z,time,day,active,clock)=>{
    let sound=null;
    function visit(site){
      if(!site||hypot(x-site.x,z-site.z)>1170)return;
      const q=nearby(site,x,z,time,day,clock,active);
      if(q&&(!sound||q.age<sound.age))sound=q;
    }
    visit(yard);visit(resident);
    const u=floor(x/cell),v=floor(z/cell);
    if(ranges.size>85)ranges.clear();
    for(let i=u-1;i<=u+1;i++)for(let j=v-1;j<=v+1;j++){
      const id=i*8192+j;
      if(!ranges.has(id))ranges.set(id,scatter(i,j));
      visit(ranges.get(id));
    }
    return sound;
  };
}
export function eveningSounds(seed){
  const site=territory(null,seed,centre,1);
  return (w,time,weather,future=false)=>{
    const dark=fieldConditions((w.minute??1080)/60,{...weather,night:w.night});
    const at=globalCamp(w.x,w.z);
    const voice=nearby(site,at.x,at.z,time,dark,null,null,future);
    return voice?{...voice,...localCamp(voice.x,voice.z)}:null;
  };
}
