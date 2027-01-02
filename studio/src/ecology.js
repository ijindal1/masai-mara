import {youngEncounter} from './young-encounters.js';
import {familyPass,familyPace} from './family-pace.js';
import {followTrail} from './herd-trail.js';
import {besideAdults,besideFlank} from './calves.js';
import {feedingGrounds,foragePlan} from './feeding-grounds.js';
import {tripStorage} from './storage.js';
// The wildlife clock is independent of the travel clock. A home range and
// absolute time suffice to recover a herd's position, even after unloading
// the whole scene. Nothing here uses a route, odometer or camera direction.
import {tommy,addGazelles,gazelles} from './tommies.js';
import {addBrowseSite,browsing} from './browse.js';
import {warningAt,reactions,watchForCats} from './warnings.js';
import {clans} from './clans.js';
import {forestCats} from './leopard.js';
import {fieldSteps} from './field-steps.js';
import {restingPhase} from './pasture-loop.js';
import {gateFamily,approachMargin} from './gate-family.js';
import {dist,clamp,waterDistance} from './reserve.js';
import {walkRate,boundRate} from './feline.js';
import {course,flightPace} from './predator-turns.js';
import {defence,stand} from './defence.js';
import {passage} from './passage.js';
import {weather} from './conditions.js';
import {fieldConditions} from './day.js';
import {laneView} from './lane-view.js';
import {wrap} from './wheel.js';

const {cos,sin,atan2,abs,floor,hypot,min,max,PI}=Math;
const tau=2*PI;
function mix(a,b,f){return a+(b-a)*f}
function smooth(a,b,x){const k=clamp((x-a)/(b-a),0,1);return k*k*(3-2*k)}
function hash(n){
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return (n^(n>>>16))>>>0;
}
function random(seed){let n=seed;return ()=>hash(n+=0x9e3779b9)/4294967296}
const heading=(a,b)=>atan2(a.z-b.z,b.x-a.x);
const angleMix=(a,b,f)=>a+wrap(b-a)*f;

// One reserve per local game, shared by all entries, new tabs and the
// journey back from camp. The simulator can also run with an injected clock.
export function reserveSeed(){
  const name='engine-off.mara.population.1';
  const fresh=()=>floor(Math.random()*4294967296);
  try{
    const old=tripStorage.getItem(name);
    if(old!==null&&/^\d+$/.test(old))return Number(old)>>>0;
    const value=fresh();tripStorage.setItem(name,String(value));return value;
  }catch{return fresh()}
}
const waitingKey='engine-off.mara.wait.1';
let skipped=0;
function readTime(){
  try{
    const n=Number(tripStorage.getItem(waitingKey));
    if(Number.isFinite(n)&&n>=0&&n<1e9)skipped=Math.max(skipped,n);
  }catch{}
}
if(typeof window!=='undefined')readTime();
if(typeof window!=='undefined')window.addEventListener('storage',e=>{if(e.key===waitingKey)readTime()});
export const reserveTime=()=>Date.now()*.001-1735689600+skipped;
export function waitInField(seconds){
  if(!Number.isFinite(seconds)||seconds<=0||seconds>2e4)return;
  readTime();skipped+=seconds;
  try{tripStorage.setItem(waitingKey,String(skipped))}catch{}
}

const habitats={
  plains:['Zebra','Wildebeest','Wildebeest','Wildebeest','Giraffe','Elephant','Zebra','Lion'],
  savanna:['Giraffe','Zebra','Elephant','Wildebeest','Giraffe','Zebra','Lion'],
  ridge:['Giraffe','Lion','Zebra','Elephant'],
  marsh:['Elephant','Zebra','Elephant','Giraffe'],
  river:['Elephant','Giraffe','Zebra','Elephant']
};
const traits={
  // family size, spread, normal pace and gait frequency per metre
  Wildebeest:[9,21,3.17,1.67,4.5],Zebra:[4,6,3.8,1.32,4.63],
  Elephant:[3,4,6.2,1.16,2.68],Giraffe:[2,4,5.15,1.14,2.72],
  Lion:[1,3,3.41,1.05,walkRate],Hippo:[2,4,4.45,.43,4.1]
};
function member(kind,i,id,r,spread,n){
  const young=i>0&&r()<(kind==='Elephant'?.29:.17);
  // A loose spiral gives neighbouring adults room. Calves take shorter steps.
  const a=i*2.39996+.29*r(),d=spread*Math.sqrt(i)*.89;
  return {id:id+'/'+i,kind,i,young,size:young?.58+.12*r():.86+.21*r(),phase:r()*tau,
    x:cos(a)*d,z:sin(a)*d,angle:r()*tau,pace:.94+.12*r(),delay:r()*3+i*3/n,
    variant:kind==='Elephant'?young:kind==='Lion'&&i===0&&n>1,scan:4+7*r()};
}
function home(ctx,seed,i,j,roving){
  const id=i*10000+j+(roving?5000000:0),k=hash(id^seed),r=random(k);
  const cell=roving?334:212;
  const x=(i+.53+(r()-.5)*.19)*cell,z=(j+.51+(r()-.5)*.19)*cell;
  const zone=ctx.zoneAt(x,z),list=habitats[zone];
  if(!list||r()>(zone==='plains'?.89:zone==='ridge'?.44:.73))return null;
  if(roving&&zone!=='plains'&&zone!=='savanna')return null;
  const wet=waterDistance(x,z,110);
  const river=wet.d<88&&r()<.58&&!roving;
  const kind=roving?(r()<.63?'Wildebeest':'Zebra'):river?'Hippo':list[floor(r()*list.length)];
  const [base,extra,spacing,pace]=traits[kind];
  const n=base+floor(extra*r()*(roving?1.5:1)),margin=spacing*Math.sqrt(n)*.9+6;
  const members=Array.from({length:n},(_,index)=>member(kind,index,id,r,spacing,n));
  besideAdults(members);
  const grass=[],cover=[];
  // Prefer forage on low gradients. Separate rest sites from tracks, water,
  // buildings and each other. Paths between resources can cross a road.
  for(let trial=0;trial<50&&grass.length<10;trial++){
    const radius=roving?284:159;
    const u=x+(r()-.5)*radius,v=z+(r()-.5)*radius;
    let point={x:u,z:v};
    if(river){
      const w=waterDistance(u,v,155);
      if(w.d>142||hypot(w.x-wet.x,w.z-wet.z)>69)continue;
      point={x:w.x,z:w.z};
      if(ctx.nearest(w.x,w.z,0).d<margin)continue;
    }else{
      if(ctx.near(u,v,86)||waterDistance(u,v,0).d<margin+11)continue;
      const d=ctx.nearest(u,v,0).d;

      if(d<margin)continue;
      const grade=abs(ctx.terrain(u+10,v)-ctx.terrain(u-10,v))+abs(ctx.terrain(u,v+10)-ctx.terrain(u,v-10));
      if(grade>5.2)continue;
      // Keep one range on its own bank and clear of occupied ground.
      if(grass.some(p=>{
        for(let q=.2;q<1;q+=.2){
          const a=mix(p.x,u,q),b=mix(p.z,v,q);
          if(ctx.near(a,b,68)||waterDistance(a,b,0).d<margin+8)return true;
        }
        return false;
      }))continue;
    }
    if(!river&&grass.every(q=>dist(q,point)>6))cover.push(point);
    if(grass.every(p=>dist(p,point)>(river?9:17)))grass.push(point);
  }
  if(grass.length<2)return null;
  // Migrating columns use a wider circuit of grazing grounds than residents.
  // The patch chooses a new destination without consulting the observer.
  if(roving){
    if(grass.length<4)return null;
    grass.sort((a,b)=>a.z-b.z);
    if(grass.length%2)grass.pop();
  }
  if(kind==='Giraffe'){
    for(let j=0;j<grass.length;j++){
      const key=hash(k+7291*j);
      if(key%5<=1)grass[j].browse=addBrowseSite(ctx,grass[j],members[0],key);
    }
  }
  const hunter=(kind==='Wildebeest'||kind==='Zebra')&&r()<.48&&cover.length>3?
    {...member('Lion',0,id+'p',r,0,1),variant:false,size:1.01}:null;
  // Each pod has access to a particular bank. Pick a safe grazing patch
  // nearby and avoid taking the group over a bridge or through a lodge.
  if(river)for(const point of grass){
    const w=waterDistance(point.x,point.z,0),normal=w.angle;
    for(const side of [k%2?1:-1,k%2?-1:1]){
      const x=point.x+side*27*cos(normal),z=point.z-side*27*sin(normal);
      if(ctx.nearest(x,z,0).d<10||ctx.near(x,z,80)||waterDistance(x,z,0).d<17)continue;
      if(abs(ctx.terrain(x,z)-ctx.terrain(point.x,point.z))>3.7)continue;
      point.bank={x,z};break;
    }
  }
  const period=(river?200:kind==='Lion'?161:roving?147:104)+r()*46;
  const h={id,k,x,z,kind,zone,grass,cover,hunter,members,pace:roving?2.28:pace,period,roving,offset:r()*period};
  addGazelles(ctx,h,random(hash(k^0xe4789)));
  return h;
}
function rangeAt(ctx,seed,ground){
  const {id,x,z,kind,zone}=ground,k=hash(id^seed),r=random(k);
  const [,,spacing,pace]=traits[kind];
  const n=ground.min+floor((1+ground.max-ground.min)*r());
  const members=Array.from({length:n},(_,i)=>member(kind,i,id,r,spacing,n));
  besideAdults(members);
  const grass=foragePlan(ctx,ground,r,spacing*Math.sqrt(n)*.9+7);
  if(grass.length<2)return null;
  if(kind==='Giraffe'){
    for(const [i,p] of grass.entries())if(r()<(p.rich?.9:.47)){
      p.browse=addBrowseSite(ctx,p,members[0],hash(k+7291*i));
    }
  }
  const period=(kind==='Elephant'?175:147)+r()*42;
  return {id,k,x,z,kind,zone,grass,members,pace,period,offset:r()*period,ground};
}
function site(h,n,day){
  const k=hash(h.k+Math.imul(15485863,n));
  if(h.ground){
    // A dry hot afternoon draws the group back towards water and shade.
    // In the green season there is fresh forage farther afield too.
    const count=h.grass.filter(p=>p.rich).length;
    const weight=day.green?.85:1.26+1.45*day.heat;
    const u=(k/4294967296)*(h.grass.length-count+weight*count);
    return h.grass[u<count*weight?floor(u/weight):count+floor(u-count*weight)];
  }
  const half=h.grass.length/2;
  return h.grass[h.roving?(n&1)*half+k%half:k%h.grass.length];
}
function patrol(h,n){
  const start=hash(h.k+Math.imul(12203,n)+7741)%h.cover.length;
  const herd=site(h,n);
  let far=h.cover[start];
  for(let j=0;j<h.cover.length;j++){
    const p=h.cover[(start+j)%h.cover.length];
    if(dist(p,herd)>20)return p;
    if(dist(p,herd)>dist(far,herd))far=p;
  }
  return far;
}

// An analytic journey with eased acceleration and deceleration. Distance
// advances the stride phase, so a still animal can lift its head without
// sliding. The same equation works ten frames or ten days after last visit.
function progress(age,duration){
  const a=clamp(age/duration,0,1),r=.15;
  if(a<r)return .5*a*a/(r*(1-r));
  if(a>1-r)return 1-.5*(1-a)*(1-a)/(r*(1-r));
  return (a-.5*r)/(1-r);
}
function leg(h,index,day,preceding=day){
  const r=random(hash(h.k^Math.imul(index,32452843)));
  function spot(n,at){
    // During hot hours a pride may bed down through consecutive legs.
    const bed=h.kind==='Lion'&&at.heat>.4&&!at.wet;
    const p=site(h,bed?n-((n%3+3)%3):n,at);
    if(h.kind!=='Hippo'||!p.bank||!at.evening)return p;
    const amount=at.evening*(n%4===0?.21:1);
    return {x:mix(p.x,p.bank.x,amount),z:mix(p.z,p.bank.z,amount)};
  }
  const from=spot(index,preceding),to=spot(index+1,day),len=dist(from,to);
  const axis=heading(from,to);
  const depart=10+r()*19+(h.kind==='Lion'?day.heat*20:0);
  const tempo=h.kind==='Hippo'?.56+day.evening*.67:1+.12*day.cool-.13*day.wet;
  const duration=min(h.period-depart-14,max(5,len/(h.pace*tempo*(.82+.51*r()))+3));
  const trip={from,to,axis,len,depart,duration,period:h.period,curve:(r()-.5)*min(12,len*.19),day};
  if(h.kind==='Elephant')trip.hurry=familyPass(trip,h.members);
  if(h.kind==='Lion'&&day.heat>.42&&depart>21){
    const parent=h.members.find(m=>!m.young&&!m.variant)??h.members[0];
    const cub=h.members.find(m=>m.young&&dist(m,parent)<6.5);
    if(cub)trip.cub={parent,cub};
  }
  if(h.hunter){
    const hide=patrol(h,index),den=patrol(h,index+1);
    // A lion on patrol can close on exposed grazers downwind. Choose the
    // nearest individual, rather than assigning a victim in advance.
    const target=h.members.reduce((best,m)=>{
      const d=hypot(from.x+m.x-hide.x,from.z+m.z-hide.z);
      return d<best.d?{d,m}:best;
    },{d:Infinity});
    const distance=target.d,approach=heading(hide,from);
    const hungry=r()<day.hunt;
    const stalk=hungry&&distance<69+day.cool*9&&distance>10&&len>31;
    const chase=stalk&&cos(approach-axis)>-.18;
    const alarm=stalk?depart-1.6-r()*2.7+day.wet*.63:Infinity;
    const close=clamp(distance-11,0,depart*.91);
    const launch={x:hide.x+cos(approach)*close,z:hide.z-sin(approach)*close};
    const run=min(29,len*.55);
    const end={x:from.x+cos(axis)*run,z:from.z-sin(axis)*run};
    const attempt=chase&&dist(launch,end)<58;
    trip.cat={hide,den,stalk,chase:attempt,alarm,launch,end,target:target.m.i,
      duration:clamp(dist(launch,end)/8.7,3.1,6.8)};
    if(attempt){
      defence(trip,target.m,r());
      if(!trip.cat.duel)breakOff(h,trip);
    }
  }
  // Sparring bulls choose another adult during an undisturbed feeding
  // pause. Give them time to separate before the departure of the herd.
  if(h.kind==='Wildebeest'&&!trip.cat?.stalk&&depart>17&&r()<(day.wet?.065:.28)){
    const a=h.members[0],b=h.members.find(m=>m.i>0&&!m.young);
    if(b&&dist(a,b)<6.6)trip.duel={a,b,first:1.1+1.8*r(),length:11.1+r()*1.8};
  }
  return trip;
}

function move(a,b,f,curve=0){
  const bend=4*f*(1-f)*curve,angle=heading(a,b);
  return {x:mix(a.x,b.x,f)+sin(angle)*bend,z:mix(a.z,b.z,f)+cos(angle)*bend};
}
function herbivore(l,m,t,time){
  const alarm=l.cat?.stalk,flight=l.cat?.chase;
  const escape=flight?flightPace(l,m):null;
  const start=escape?.start??(l.depart+m.delay*(alarm?.19:1)+(l.hurry?.lag.has(m)?9.15:0));
  const age=t-start;
  const duration=escape?.duration??min(l.duration/m.pace,l.period-start-6);
  const bolt=escape?.portion??0;
  const rush=flight?progress(age,escape.sprint):0;
  const pace=l.hurry&&familyPace(l,m,start,duration);
  const f=pace?pace.position(t):besideFlank(l,m,bolt*rush+(1-bolt)*progress(age,duration));
  const bend=l.curve+sin(m.withAdult?.phase??m.phase)*min(1.15,l.len*.04);
  const p=move(l.from,l.to,f,bend);
  const walks=m.kind==='Elephant'||m.kind==='Giraffe'||m.kind==='Zebra'||m.kind==='Wildebeest';
  if(walks&&!alarm&&m!==l.duel?.a&&m!==l.duel?.b)p.motion={f,bend,start,end:start+duration,pace};
  // Hold a loose formation while travelling. Individuals crop a different
  // patch of grass, halt and raise their heads on independent rhythms.
  const wandering=sin(m.phase*1.87+time*.18)*sin(time*.088+m.phase);
  const fixed=m.i===0&&m.kind==='Giraffe'?mix(+!!l.from.browse,+!!l.to.browse,f):0;
  // Resting lions keep their hips on the ground while they breathe.
  // Grazing shifts a hoofed animal's neck and shoulders. Keep its planted
  // legs fixed in the field rather than translating the whole animal.
  // A herd may choose to stay on this patch for another period.
  // A zero-length journey has no sideways meander either.
  const weave=l.len>.001?sin(PI*f):0;
  const nibble=m.kind==='Lion'?weave*.12:weave*.34+(walks?0:wandering*.54*(1-fixed));
  p.x+=m.x+cos(m.angle)*nibble;p.z+=m.z-sin(m.angle)*nibble;
  p.phase=f*l.len;p.runMeters=rush*bolt*l.len;p.flight=flight&&rush>0&&rush<1;
  if(alarm){
    const noticed=l.cat.alarm+m.delay*.21;
    p.attention=smooth(noticed,noticed+.31,t)*(1-smooth(start,start+.74,t));
    if(flight&&!(l.cat.duel&&l.cat.target===m.i))
      p.brace=p.attention*smooth(start-.34,start-.03,t)*(1-smooth(start,start+.32,t));
  }
  if(l.cub&&t<21.25){
    const {parent,cub}=l.cub;
    const contact=smooth(9.1,11.2,t)*(1-smooth(13.28,14.96,t));
    if(m===parent){
      p.nuzzle=contact;
      // Rotate over the shoulder first. Only a little of the turn
      // reaches the hindquarters of a resting animal.
      p.greeting=smooth(7,10.41,t)*(1-smooth(13.7,17.22,t));
      p.facing=.32*p.greeting;
      p.lookAt=heading(parent,cub);
    }
    if(m===cub){
      const standing=smooth(4.18,6.81,t)*(1-smooth(17.65,20.9,t));
      const approach=smooth(6.32,10.8,t),retreat=smooth(14.1,18.68,t);
      const adult=herbivore(l,parent,t,time);
      const a=heading(parent,cub);
      const adultDir=parent.angle+.18*sin(time*.11+parent.phase);
      const bearing=angleMix(adultDir,a, .32);
      // Aim beside the cheek instead of intersecting the two skulls.
      // Account for the different body lengths on each meeting.
      const shoulder=.532*parent.size;
      const r=parent.size*(.515-.044*contact)+cub.size*1.123-.025*contact*cos(t*3.28);
      const cheek=.077*parent.size*sin(bearing-a);
      const stop={x:adult.x+shoulder*cos(bearing)+r*cos(a)+cheek*sin(a),
        z:adult.z-shoulder*sin(bearing)-r*sin(a)+cheek*cos(a)};
      p.x=mix(p.x,stop.x,approach-retreat);
      p.z=mix(p.z,stop.z,approach-retreat);
      p.phase+=max(0,dist(parent,cub)-shoulder-r)*(approach+retreat);
      p.play=standing;p.nuzzle=contact;
      p.facing=standing;
      const inward=heading(cub,parent);
      const pivot=wrap(inward-cub.angle)<0?PI:-PI;
      p.lookAt=inward+pivot*smooth(13.74,15.43,t);
      if(t>13.74&&t<15.43){
        const u=smooth(13.74,15.43,t);p.pivot={at:u*4,angle:pivot/4,steps:4,amount:4*u*(1-u)};
      }
    }
  }
  const duel=l.duel;
  if(duel&&(m===duel.a||m===duel.b)){
    const u=(t-duel.first)/duel.length;
    if(u>0&&u<1){
      const {a,b}=duel,first=m===a;
      const a0=heading(a,b),side=first?-1:1;
      const turn=smooth(0,.14,u)*(1-smooth(.75,1,u));
      const lock=smooth(.13,.22,u)*(1-smooth(.68,.81,u));
      const strike=expHit(u,.245)+.78*expHit(u,.458)+.57*expHit(u,.626);
      // The striking bull drives the other back. A shove translates
      // their shared point of contact instead of shortening two skulls.
      const push=.129*sin(24*u)*lock+.132*strike+.33*smooth(.59,.69,u)*(1-smooth(.69,.83,u));
      const gap=1.322*m.size+.237*(1-lock);
      const line=a0+.17*sin(10*u)*lock;
      const x0=l.from.x+(a.x+b.x)/2,z0=l.from.z+(a.z+b.z)/2;
      p.x=mix(p.x,x0+cos(line)*(side*gap+push),turn);
      p.z=mix(p.z,z0-sin(line)*(side*gap+push),turn);
      p.spar=turn;p.clash=first?strike:0;p.strain=first?strike:-strike;
      p.press=lock;p.contest=line+(first?0:PI);
      p.phase+=u*4;
    }
  }
  return p;
}
function expHit(position,peak){
  return Math.exp(-(((position-peak)/.021)**2));
}
function lion(l,t){
  const c=l.cat;
  if(!c.stalk){
    const f=progress(t-l.depart,min(l.period-l.depart-1,max(12,dist(c.hide,c.den)/1.93)));
    return {...move(c.hide,c.den,f),phase:dist(c.hide,c.den)*f};
  }
  const creep=progress(t-1,l.depart-1),a=dist(c.hide,c.launch);
  if(t<l.depart)return {...move(c.hide,c.launch,creep),phase:a*creep,stalk:smooth(0,1.5,t)};
  const pursuit=c.chase?c.duration:0;
  const end=c.chase?c.end:c.launch,d=dist(c.launch,end);
  if(t<l.depart+pursuit){
    const f=progress(t-l.depart,pursuit);
    return {...move(c.launch,end,f,1.1),phase:a+d*f,runMeters:d*f,flight:true,stalk:1-smooth(0,.24,f)};
  }
  // Pause after the burst, then head back towards cover.
  const len=dist(end,c.den),age=t-l.depart-pursuit-7;
  const f=progress(age,min(44,max(8,len/2.1)));
  return {...move(end,c.den,f),phase:a+d+len*f,runMeters:d};
}
// At an oblique approach it is easy for the two paths to intersect.
// Check the flight of the whole herd against the cat's line once, at
// the start of the leg. First let the alarm buy the grazers time, then
// shorten an unsuccessful chase. Preserve a separate stand at the horns.
function breakOff(h,l){
  const c=l.cat;
  const dest=c.end,seconds=c.duration;
  const clear=()=>{
    const horizon=Math.max(8,c.duration+2.4);
    for(let u=0;u<=horizon;u+=.135){
      const t=u+l.depart,cat=lion(l,t);
      for(const m of h.members){
        const at=herbivore(l,m,t,0);
        const limit=max(3.18,1.74+1.84*m.size);
        if((cat.x-at.x)**2+(cat.z-at.z)**2<limit*limit)return false;
      }
    }
    return true;
  };
  if(clear())return;
  for(const [lead,scale] of [[.32,1],[.69,1],[1.12,1],[.99,.84],[.86,.69],[.68,.47],[.6,.29]]){
    c.lead=lead;
    c.end=move(c.launch,dest,scale,0);
    c.duration=seconds*Math.sqrt(scale);
    if(clear())return;
  }
  // A spotted cat may abandon the stalk before breaking into a run.
  c.chase=false;
}
function sample(h,m,l,age,time,space){
  const hunter=m===h.hunter;
  const pathAt=t=>{
    const contest=l.cat?.duel&&stand(l,m,t,hunter);
    if(!contest)return hunter?lion(l,t):herbivore(l,m,t,time+t-age);
    if(!hunter){
      // Match the feeding sway at both joins without moving the standing
      // position or changing the phase of the next grazing leg.
      const amount=(1-smooth(l.depart,l.depart+.72,t))+smooth(l.period-1.02,l.period,t);
      if(amount){
        const defaultPos=herbivore(l,m,t,time+t-age);
        contest.x=mix(contest.x,defaultPos.x,amount);
        contest.z=mix(contest.z,defaultPos.z,amount);
      }
    }
    return contest;
  };
  const p=pathAt(age),a=pathAt(age-.09),b=pathAt(age+.09);
  if(space?.avoidCover&&abs(p.x-space.x)<322&&abs(p.z-space.z)<322)
    space.avoidCover(m,l,p,a,b,hunter);
  if(m.kind==='Elephant'&&m.i===0&&p.motion?.trail&&!p.motion.trail.familyAt){
    // A foraging bird needs to know where each foot will pass before
    // committing to a landing. Keep this local to the cached trail.
    const avoid=space.avoidCover;
    const trail=p.motion.trail;
    trail.period=l.period;
    trail.familyAt=u=>{
      const herd=h.members.map(member=>{
        const q=herbivore(l,member,u,0);
        avoid(member,l,q,q,q,false);
        const d=fieldSteps(l,q.motion,member,u,traits.Elephant[4]).angle;
        return {x:q.x,z:q.z,c:cos(d),s:sin(d),angle:d,size:member.size,young:member.young,kind:member.kind};
      });
      separate(herd);
      return herd;
    };
  }
  const speed=dist(a,b)/.18,walking=smooth(.09,.61,speed);
  const run=p.flight?smooth(.5,5,speed):0;
  const scan=smooth(.44,.93,cos(time/m.scan+m.phase*8)+.23*sin(.68*time+m.phase));
  const {day}=l;
  const attention=max(p.attention||0,scan);
  const browse=browsing(m,l,age,time);
  let face=m.angle+.18*sin(time*.11+m.phase)*(1-(browse?.settled||0));
  let track=p.motion?fieldSteps(l,p.motion,m,age,traits[m.kind][4]):null;
  // Contact particles can be reconstructed from the trail after a jump.
  // This samples only this animal, without advancing the population.
  const trailAt=m.kind==='Elephant'&&p.motion?.trail?secondsAgo=>{
    const t=age-secondsAgo;
    if(t<0)return;
    const {trail}=p.motion;
    const motion=pathAt(t).motion;
    motion.trail=trail;
    const at=followTrail(trail,motion.f);
    const speed=trail.length*(pathAt(t+.09).motion.f-pathAt(t-.09).motion.f)/.18;
    const track=fieldSteps(l,motion,m,t,traits.Elephant[4]);
    return {x:at.x,z:at.z,size:m.size,angle:track.angle,track,speed,rush:track.rush||0};
  }:undefined;
  const reunion=p.motion?.pace?.cue?.(age);
  const turning=track?.turn?track.weight:0;
  let angle=track?.angle??angleMix(face,heading(a,b),walking);
  if(p.spar)angle=angleMix(angle,p.contest,p.spar);
  const patrol=hunter||l.cat?.stalk||m.kind==='Lion'&&!l.cub;
  if(patrol)angle=course(l,m,age,p,m.angle,hunter);
  else if(p.facing)angle=angleMix(angle,p.lookAt,p.facing);
  if(!track&&p.pivot&&walking<.03&&(m.kind==='Zebra'||m.kind==='Wildebeest')){
    const {steps,at,angle,amount}=p.pivot;
    track={turn:angle*steps,weight:amount,progress:at,steps,at:{x:0,z:0,c:cos(at*angle),s:sin(at*angle)},size:m.size,long:false};
  }
  const alert=p.attention?clamp(wrap(heading(l.from,l.cat.launch)-angle),-1,1)*p.attention:0;
  const turnToCub=p.greeting?clamp(wrap(p.lookAt-angle),-1.05,1.05)*p.greeting:0;
  const ahead=cos(angle),side=-sin(angle);
  const kind=m.kind;
  const waiting=1-smooth(.01,.19,speed);
  // A predator has to stand before the next stalk. Ease the last and
  // first seconds of a stationary leg so limbs do not snap at a boundary.
  const easeOut=smooth(0,3.6,age)*(1-smooth(l.period-4,l.period,age));
  let doze=0;
  if(kind==='Lion'&&!(hunter&&l.cat.stalk)){
    const still=hunter?dist(l.cat.hide,l.cat.den)<.1:l.len<.1;
    const travel=hunter?min(l.period-l.depart-1,max(12,dist(l.cat.hide,l.cat.den)/1.93)):
      min(l.duration/m.pace,l.period-l.depart-m.delay-6);
    const start=l.depart+(hunter?0:m.delay);
    const lie=still?1:1-smooth(start-3.1,start,age)+smooth(start+travel,start+travel+3.3,age);
    // Even during the cool hours, some lions settle between bouts.
    // Each rest has a beginning and end inside the animal's own leg.
    const chance=hash(h.k+Math.imul(h.index,45691)+m.i*941)/4294967296;
    const nap=chance<(day.afterDark?.34:day.wet?.29:.23)?1:0;
    doze=lie*easeOut*max(nap,smooth(.22,.71,day.heat))*(1-(p.play||0));
  }
  let graze=(kind==='Lion'?.08:kind==='Giraffe'?.075:kind==='Hippo'?day.evening*.64:.82)*(1-attention)*(1-walking);
  if(day.wet&&!hunter&&!p.attention&&!p.flight&&kind!=='Lion')graze=mix(graze,.39,waiting*.42);
  if(l.cat?.stalk&&!hunter){
    // The herd still has a predator behind it. Keep heads up through
    // the deceleration and let individuals resume feeding gradually.
    const resume=l.depart+(l.cat.chase?23:9)+1.39*m.phase;
    // The initial head lift is already driven by attention.
    const noticed=l.cat.alarm+m.delay*.21;
    const vigilance=smooth(noticed+.3,noticed+.56,age)*(1-smooth(resume,resume+5.44,age));
    graze*=1-vigilance;
  }
  if(turning)graze*=1-.89*turning;
  if(reunion)graze=0;
  if(p.spar)graze=mix(graze,.28+.47*p.press,p.spar);
  if(p.stand)graze=hunter?.24*p.lock:.05+.49*p.lock;
  // A pod calls in sequence. The first voice is an adult. The others
  // answer after a variable delay, wherever the listener happens to be.
  let waterborne=false,call=-1,submerge=0,blow;
  if(kind==='Hippo'){
    const period=61+(h.k%47);
    const phase=time+.01*(h.k%19328)-m.i*2.58-.12*m.phase;
    const u=phase-period*floor(phase/period);
    waterborne=waterDistance(p.x,p.z,0).d<10.8;
    if(u<2.34&&m.i<4)call=u;
    if(waterborne){
      const pulse=cos(time*(.131+.004*m.phase)+.004*h.k+m.phase);
      submerge=smooth(.7,.92,pulse)*smooth(2.34,5.4,u)*(1-smooth(period-3,period,u));
      // The calling adults come up to breathe in sequence. Pressure
      // from the rising muzzle reaches the surface just ahead of it.
      if(m.i<4){
        const age=u>period*.5?u-period:u;
        const duck=smooth(-16,-12.5,age)*(1-smooth(-1.25,-.16,age));
        submerge=max(submerge,duck);
        if(age>=-3.9&&age<3)blow=age;
      }
      graze=0;
    }
  }
  return {id:m.id,kind,browse,phase:m.phase,waterborne,call,submerge,...(blow!=null?{blow}:{}),young:m.young,group:h.id,size:m.size,variant:m.variant,x:p.x,z:p.z,angle,vx:(p.spar||p.facing||patrol)?(b.x-a.x)/.18:speed*ahead,vz:(p.spar||p.facing||patrol)?(b.z-a.z)/.18:speed*side,
    ...(kind==='Elephant'?{rush:track?.rush||0,reunion,trailAt}:{}),
    ...(kind==='Elephant'&&m.i===0&&p.motion?.trail?{escortPath:p.motion,elapsed:age,restAngle:m.angle}:{}),
    speed,stride:walking,track,pivot:p.pivot,backstep:p.backstep,step:track?tau*(restingPhase(track.long)+track.progress):((p.phase-(p.runMeters||0))*traits[kind][4]+(p.runMeters||0)*(kind==='Lion'?boundRate:1.84))/m.size+m.phase,
    run,stalk:p.stalk||0,graze,look:(track?.lead??p.headLead??0)+alert*.76+attention*(hunter&&l.cat.stalk?.081:.52)*(1-(p.attention||0))*sin(.59*time+m.angle)*(1-(p.spar||0))*(1-(p.greeting||p.nuzzle||0)),turnToCub,
    pant:hunter&&l.cat.chase&&!l.cat.duel?smooth(0,1,age-l.depart-l.cat.duration)*(1-smooth(2,9,age-l.depart-l.cat.duration)):0,
    nuzzle:p.nuzzle||0,play:p.play||0,lock:p.lock||0,lunge:p.charge||0,recoil:p.leap||0,rest:doze,spar:p.spar||0,press:p.press||0,clash:p.clash||0,strain:p.strain||0,
    listen:p.attention||0,brace:p.brace||0,threat:!!p.attention,alarm:!hunter&&l.cat?.target===m.i&&age>=l.cat.alarm&&age<l.cat.alarm+.89,
    activity:p.stand?'stand':p.flight?(hunter?'pursuit':'flee'):p.stalk?'stalk':p.attention>.3?'alert':
      p.spar>.16?'spar':doze>.42?'rest':turning>.14?'turn':walking>.2?'travel':
      waterborne?'wallow':browse&&browse.settled>.97&&browse.reach>.39?'browse':graze>.23?'feed':'watch'};
}

export function ecology(ctx,seed){
  const cache=new Map(),column=passage(seed),entry=gateFamily(seed),cats=forestCats(ctx,seed),hyenas=clans(ctx,seed);
  // Grass is shorter around the established grazing grounds and along the
  // paths through them. The pattern is locked to range and population.
  const pasture=new Map(),bin=(x,z)=>floor(x/24)*10000+floor(z/24);
  function patches(h){
    if(!h||h.kind==='Hippo')return;
    const size=h.kind==='Wildebeest'?14.6:h.kind==='Lion'?8.7:h.kind==='Elephant'?8.4:10.4;
    const areas=h.gazelles?h.grass.concat(h.grass.map(p=>p.lawn)):h.grass;
    for(const p of areas){
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
        const x=p.x+24*a,z=p.z+24*b,k=bin(x,z);
        if(!pasture.has(k))pasture.set(k,[]);
        pasture.get(k).push({x:p.x,z:p.z,k:1/(size*size),h});
      }
    }
  }
  ctx.forage=(x,z)=>{
    const spots=pasture.get(bin(x,z));
    if(!spots)return 0;
    let d=1;
    for(const p of spots)d=min(d,((x-p.x)**2+(z-p.z)**2)*p.k);
    return 1-smooth(.16,1,d);
  };
  function local(x,z){
    const ranges=[];
    // In green season only resident families remain. The migration layer
    // keeps its clock and rejoins without reseeding when the season changes.
    for(const cell of [212,334]){
    if(cell===334&&weather.green)continue;
    const u=floor(x/cell),v=floor(z/cell);
    for(let i=u-2;i<=u+2;i++)for(let j=v-2;j<=v+2;j++){
      const id=i*10000+j+(cell===334?5000000:0);
      if(!cache.has(id)){
        const h=home(ctx,seed,i,j,cell===334);cache.set(id,h);patches(h);
      }
      const h=cache.get(id);
      if(h&&hypot(h.x-x,h.z-z)<524)ranges.push(h);
    }
    }
    for(const ground of feedingGrounds){
      if(abs(x-ground.x)>575||abs(z-ground.z)>575)continue;
      const id=ground.id;
      if(!cache.has(id)){
        const h=rangeAt(ctx,seed,ground);cache.set(id,h);patches(h);
      }
      const h=cache.get(id);
      if(h)ranges.push(h);
    }
    if(cache.size>216){
      for(const [id,h] of cache)if(!h||hypot(h.x-x,h.z-z)>1200)cache.delete(id);
      pasture.clear();for(const h of cache.values())patches(h);
    }
    return ranges;
  }
  return (x,z,time)=>{
    const space=ctx.avoidCover?{x,z,avoidCover:ctx.avoidCover}:null;
    const active=[],warnings=[],day=fieldConditions(ctx.hour??14,weather);
    ctx.conditions=day;
    ctx.browseTrees??=[];ctx.browseTrees.length=0;
    for(const h of local(x,z)){
      if(h.kind==='Giraffe')for(const p of h.grass)if(p.browse)ctx.browseTrees.push(p.browse);
      const n=floor((time+h.offset)/h.period),age=time+h.offset-n*h.period;
      // While the light is changing, an animal finishes the route it
      // set out on. Re-sampling its destination on every tick could
      // move an entire family across the road at the start of dusk.
      const calendar=ctx.sunClock;
      if(h.index!==n||h.clock!==calendar||(!calendar&&h.trip.day.id!==day.id)){
        h.index=n;h.clock=calendar;
        if(calendar){
          const start=n*h.period-h.offset;
          h.trip=leg(h,n,calendar.conditionsAt(start),calendar.conditionsAt(start-h.period));
        }else h.trip=leg(h,n,day);
      }
      if(h.trip.cat?.stalk){
        const after=age-h.trip.cat.alarm;
        if(after>=0&&after<=12.84){
          const caller=h.members[h.trip.cat.target];
          const q=sample(h,caller,h.trip,h.trip.cat.alarm,time-after,space);
          warnings.push(warningAt(q,after,day));
        }
      }
      const include=m=>{
        // In the dusk pair, the leader eases her pace as she looks
        // back. Slow the trail clock itself, keeping each planted hoof
        // on its own patch while the other giraffe draws alongside.
        let at=age,pace=1;
        if(m.kind==='Giraffe'&&ctx.log?.entry?.id==='giraffe'&&m.id===ctx.log.entry.actors[0]){
          const duration=6.15,delay=1.65;
          const u=clamp((time-ctx.log.entry.start-4.55)/duration,0,1);
          at-=delay*u*u*(3-2*u);
          pace-=6*delay*u*(1-u)/duration;
        }
        const rising=ctx.log?.entry?.id==='lion'&&m.id===ctx.log.entry.actors[0];
        if(rising){
          // Spend less time on the first few centimetres of the path.
          // Both feet and shoulders use distance along the original arc.
          const start=h.trip.depart+m.delay,elapsed=age-start;
          if(elapsed>0){
            const f=1.24*elapsed,rate=4.9/Math.sqrt(1+f);
            at=start+elapsed*rate;
            pace=rate*(1+.5*f)/(1+f);
          }
        }
        const p=sample(h,m,h.trip,at,time,space);
        if(rising){
          // The male is already lying along his route. At the sound
          // he turns his head, rather than swivelling on folded paws.
          const t=time-ctx.log.entry.start;
          const attention=smooth(.83,2.01,t)*(1-smooth(5.09,7.45,t));
          const listen=smooth(.49,.83,t)*(1-smooth(1.24,1.85,t));
          const wake=smooth(.84,1.54,t);
          const lift=smooth(1.04,2.27,t);
          const first=smooth(4.85,6.12,t);
          p.angle=angleMix(1.655,p.angle,first);p.pivot=null;
          const blink=smooth(5.38,5.46,t)*(1-smooth(5.51,5.64,t))
            +smooth(10.15,10.21,t)*(1-smooth(10.26,10.39,t));
          p.rising={attention,listen,lift,wake,first,blink};
          p.rising.progress=max(0,(p.step-m.phase)/tau);
          p.step=tau*(restingPhase(false)+p.rising.progress);
        }
        if(pace!==1){
          p.vx*=pace;p.vz*=pace;p.speed*=pace;
          if(rising)p.stride=smooth(.09,.61,p.speed);
        }
        if(hypot(p.x-x,p.z-z)<282)active.push(p);
      };
      for(const m of h.members)include(m);
      if(h.hunter)include(h.hunter);
      if(h.gazelles)gazelles(h,age,time,active,x,z,ctx);
    }
    if(abs(x)<395&&abs(z)<395)for(const animal of entry){
      const a=animal.browseAt(time,day);
      if(hypot(a.x-x,a.z-z)<282)active.push(a);
    }
    cats(x,z,time,day,active);
    ctx.whoop=hyenas(x,z,time,day,active,ctx.sunClock);
    if(warnings.length)reactions(warnings,active);
    watchForCats(active);
    if(ctx.log?.entry?.id==='cubs'||ctx.log?.entry?.id==='stripes')youngEncounter(ctx.log,active,time);
    ctx.warnings=warnings;
    ctx.passage=column(x,z,time,day,active,ctx.sunClock);
    return active;
  };
}

// Cars yield to bodies on their own stretch of track. Project a few seconds
// ahead as well, so the brake can engage before a galloping animal arrives.
export function crossingDistance(car,animals,direction=1,ctx){
  const project=laneView(car,ctx,direction,true);
  let best=Infinity;
  for(const a of animals){
    if(a.submerged||a.inRiver||a.perch||a.jump)continue;
    const x=a.x-car.x,z=a.z-car.z;
    if(x*x+z*z>64**2)continue;
    const q=project(a);
    const s=q?-q.u:direction*sin(car.angle),c=q?-q.v:direction*cos(car.angle);
    const f=q?q.along:-s*x-c*z,side=q?q.side:c*x-s*z;
    if(f<0||f>56||abs(side)>36)continue;
    const width=a.kind==='Elephant'?4.5:a.kind==='Giraffe'?3.9:3.25;
    const dt=min(2.7,f/max(4,abs(car.speed??car.velocity)));
    const approach=-s*a.vx-c*a.vz;
    const change=c*a.vx-s*a.vz;
    const margin=a.stepPath?approachMargin(a,side,c,-s,dt):abs(side)-(side*change<0?abs(change)*dt:0);
    if(margin<width)
      best=min(best,max(0,f+min(0,approach)*dt));
  }
  return best;
}

// Let an animal veer around a vehicle even when the vehicle is parked in
// the middle of its path. Remember which way it began to pass, then rejoin
// its group. These local adjustments never overwrite the home range.
function bypass(a,car,radius){
  const x=a.x-car.x,z=a.z-car.z;
  const d=hypot(x,z),reach=radius*2.7;
  if(d>=reach)return;
  const memory=car.passing??=new Map();
  const prior=memory.get(a.id);
  const angle=prior?.angle??a.angle,s=sin(angle),c=cos(angle);
  const along=c*x-s*z,across=s*x+c*z;
  if(abs(across)>=radius)return;
  const sign=abs(across)>radius*.65?Math.sign(across):prior?.sign??(across>0?1:-1);
  const f=clamp((abs(along)-radius)/(reach-radius),0,1);
  const offset=sign*radius-across;
  // Ease out of a pass if a moving vehicle has already gone by.
  const fade=1-smooth(radius*.55,radius,abs(across));
  const amount=sign*across<0?offset*fade:offset;
  const shift=amount*(1-f*f*(3-2*f));
  a.x+=s*shift;a.z+=c*shift;
  a.angle+=a.stride*atan2(amount*6*f*(1-f)*Math.sign(along),reach-radius);
  memory.set(a.id,{sign,angle,active:true});
}
function radius(a){
  return a.size*(a.kind===tommy?.464:a.kind==='Elephant'?1.83:a.kind==='Hippo'?1.25:a.kind==='Giraffe'?1.07:.85);
}
function separate(nearby){
  // Short-range separation for animals whose paths converge. Sort a
  // temporary list, keeping rendering order and persistent IDs untouched.
  for(let pass=0;pass<2;pass++){
    nearby.sort((a,b)=>a.x-b.x);
    for(let i=0;i<nearby.length;i++){
      const a=nearby[i];
      for(let j=i+1;j<nearby.length;j++){
        const b=nearby[j],dx=b.x-a.x,dz=b.z-a.z;
        if(dx>4)break;
        if(abs(dz)>4)continue;
        const d=hypot(dx,dz);
        let reach=radius(a)+radius(b);
        if(a.group===b.group&&a.kind==='Elephant'&&b.kind==='Elephant'&&(a.young||b.young)){
          // A side-by-side pair needs shoulder width, not two body
          // lengths. Never let the lower estimate govern a head-on pass.
          const side=min(abs(dx*sin(a.angle)+dz*cos(a.angle)),abs(dx*sin(b.angle)+dz*cos(b.angle)));
          const along=smooth(.867,.981,cos(a.angle-b.angle));
          const width=1.013*(a.size+b.size)+.071;
          reach=mix(reach,width,along*smooth(width-.132,width,side));
        }
        const overlap=reach-d;
        if(overlap<=0)continue;
        const shift=overlap*.5/(d||1);
        a.x-=dx*shift;a.z-=dz*shift;b.x+=dx*shift;b.z+=dz*shift;
      }
    }
  }
}
export function giveSpace(ctx){
  const cars=[ctx.driver,...ctx.traffic];
  const nearby=ctx.creatures.filter(a=>dist(ctx.driver,a)<100||ctx.traffic.some(v=>dist(v,a)<19));
  for(const car of cars){
    for(const a of nearby)bypass(a,car,3.36+radius(a));
    if(car.passing)for(const [id,p] of car.passing){
      if(!p.active)car.passing.delete(id);
      else p.active=false;
    }
  }
  separate(nearby);
  for(const a of nearby)for(const car of cars){
    const d=dist(car,a),clearance=3.05+radius(a);
    if(d>=clearance)continue;
    const push=(clearance-d)/(d||1);
    a.x+=(a.x-car.x)*push;a.z+=(a.z-car.z)*push;
  }
}

// Offline take selection and repeatable simulation tests. This consults the
// same home ranges as a driver and never adds an actor to the reserve.
export function* history(ctx,seed,place,radius,periods,day){
  for(const cell of (day.green?[212]:[212,334])){
    const u=floor(place.x/cell),v=floor(place.z/cell),span=Math.ceil(radius/cell);
    for(let i=u-span;i<=u+span;i++)for(let j=v-span;j<=v+span;j++){
      if(hypot((i+.5)*cell-place.x,(j+.5)*cell-place.z)>radius)continue;
      const h=home(ctx,seed,i,j,cell===334);
      if(!h)continue;
      for(let n=1;n<=periods;n++){
        const trip=leg(h,n,day),at=n*h.period-h.offset;
        const read=(m,age)=>sample(h,m,trip,age,at+age);
        yield {h,trip,at,read};
      }
    }
  }
}
