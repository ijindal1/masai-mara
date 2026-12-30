// Resident gazelles use some of the same lawns as zebra and wildebeest.
// The home, an individual and absolute time determine their motion. The
// position of the observer is only used to filter the returned animals.
import {dist,clamp,waterDistance} from './reserve.js';
const {cos,sin,atan2,sqrt,max,min,hypot,abs,PI}=Math;
const tau=2*PI;
export const tommy='Thomson’s gazelle';
const smooth=(a,b,t)=>{const u=clamp((t-a)/(b-a),0,1);return u*u*(3-2*u)};
const diff=a=>atan2(sin(a),cos(a));
const face=(a,b)=>atan2(a.z-b.z,b.x-a.x);
export function addGazelles(ctx,h,r){
  if(h.roving||!['Zebra','Wildebeest'].includes(h.kind)||!['plains','savanna'].includes(h.zone))return;
  if(r()>(h.zone==='plains'?.49:.24)*(h.hunter?1.3:1))return;
  const count=5+Math.floor(5*r()),herd=[];
  const distance=max(...h.members.map(m=>hypot(m.x,m.z)))+7;
  // Select the edge of an existing field. Prefer the smaller plants grazed
  // down by the big herd. Keep the entire resting group clear of the track.
  for(const p of h.grass){
    const a=tau*r();
    let best=0;
    for(let k=0;k<8;k++){
      const angle=a+2.39996*k;
      const x=p.x+distance*cos(angle),z=p.z-distance*sin(angle);
      const gap=ctx.nearest(x,z,0).d;
      if(gap<11||ctx.near(x,z,75)||waterDistance(x,z,0).d<22)continue;
      const slope=abs(ctx.terrain(x+7,z)-ctx.terrain(x-7,z))+abs(ctx.terrain(x,z+7)-ctx.terrain(x,z-7));
      const value=(1.15+r())/(1+slope);
      if(value>best){best=value;p.lawn={x,z}}
    }
    if(!p.lawn)return;
  }
  for(let j=0;j<count;j++){
    const a=j*2.39996+.21*r(),d=1.85*sqrt(j),buck=j===0,young=!buck&&r()<.18;
    const air=.547+.178*r();
    herd.push({
      id:h.id+'/t'+j,x:d*cos(a),z:-d*sin(a),phase:tau*r(),young,buck,
      size:buck?.978+.08*r():young?.648+.13*r():.832+.121*r(),delay:.18+.087*j+.31*r(),
      wait:r()*4,air,contact:.175+.042*r(),cycles:r()<.24?3:2
    });
  }
  h.gazelles=herd;
}
// The first bound is the display. The next one loses a little height.
// Contact occupies both ends of a cycle. Load once across that join.
export function stotClock(n,m){
  const contact=m.contact,first=m.air+contact;
  const cycle=.897*m.air+contact;
  const end=first+cycle*(m.cycles-1);
  const count=t=>t<0?0:min(m.cycles,t<first?1:2+Math.floor((t-first)/cycle));
  return {end,landings:clamp(1+Math.floor((n+contact*.5-first)/cycle),0,m.cycles),
    launches:count(n-contact*.5)};
}

// Rather than stretching a leap to fill the length of the pasture,
// brake after the last landing. Resume the walk on the same trail.
const coast=1.21,rest=3.62,lastStep=.26,gatherTime=.82;
function afterDisplay(n,stop,duration,gather){
  if(n<=stop||duration<stop+rest+8)return n;
  const t=n-stop;
  if(t<coast-(gather?lastStep:0))return stop+t-t*t/(2*coast);
  // Let one doe take a shorter gathering step before she stands.
  // Match the incoming speed and rejoin the same route after the pause.
  const at=stop+coast*.5+(gather?lastStep*(gatherTime-lastStep)/(2*coast):0);
  const left=coast-lastStep+gatherTime-t;
  if(gather&&left>0)return at-lastStep*left*left/(2*coast*gatherTime);
  if(t<=coast+rest)return at;
  const u=t-coast-rest,ramp=1.83;
  const rate=(duration-at)/(duration-stop-coast-rest-ramp*.5);
  return at+rate*(u<ramp?.5*u*u/ramp:u-.5*ramp);
}

// Each stot has a compression and a single ballistic phase. A gazelle
// starts with its legs below its body and lands on all four hooves.
export function bound(n,m){
  const first=m.air+m.contact,span=n<first?m.air:.897*m.air;
  const {end}=stotClock(n,m);
  if(n<0||n>=end)return {lift:0,stiff:0,sink:0};
  const half=m.contact*.5,u=n<first?n:(n-first)%(span+m.contact);
  const air=clamp((u-half)/span,0,1);
  const plant=u<half?u:u>span+half?u-span-m.contact:0;
  const spring=air>0&&air<1?0:Math.cos(PI*.5*plant/half)**2;
  const stiff=smooth(0,half,n)*(1-smooth(end-half,end,n));
  return {lift:4.905*air*(1-air)*span*span,stiff,
    sink:.068*spring*min(1,n/half,(end-n)/half),flight:air,
    sweep:air>0&&air<1?half*(2*smooth(0,1,air)-1): -plant};
}
function path(f,u){
  // Horizontal distance travelled when entering and leaving a movement
  // with a brief ramp. This keeps the first leap moving along the ground.
  const {len,duration,start,ease}=f;
  const t=clamp(u-start,0,duration);
  const tail=duration-t;
  if(t<ease)return len*.5*t*t/(ease*(duration-ease));
  if(tail<ease)return len*(1-.5*tail*tail/(ease*(duration-ease)));
  return len*(t-ease*.5)/(duration-ease);
}
export function gazelles(h,age,time,active,x,z,ctx){
  const l=h.trip,from=l.from.lawn,to=l.to.lawn;
  const len=dist(from,to),direction=face(from,to),fx=cos(direction),fz=-sin(direction);
  const c=l.cat?.stalk?l.cat:null;
  const away=c?diff(direction-face(from,c.launch)):0;
  const close=c&&dist(c.launch,from)<(l.day.wet?48:66);
  if(c&&l.refuge===undefined){l.refuge=refuge(l,c,from,to,ctx)??null;l.lawnID=h.id}
  if(l.refuge){
    for(const m of h.gazelles)breakAway(l,from,to,l.refuge,m,age,time,active,x,z);
    return;
  }
  const view=ctx?.log?.entry.id==='gazelle'?ctx.log.entry.actors:null;
  for(const m of h.gazelles){
    const warned=close?c.alarm+m.delay:Infinity;
    const stot=close&&cos(away)<.24&&len>24&&m.phase<5.59;
    const start=stot?warned+.84+.057*m.phase:l.depart+m.wait+1.22;
    const rate=stot?3.85+.22*m.phase:1+.12*l.day.cool-.076*l.day.heat+.06*m.phase;
    const duration=min(l.period-start-4.4,max(6.7,len/rate+1.23));
    const ease=min(duration*.25,stot?m.contact*.5:1.41);
    const f={start,duration,ease,len};
    const n=age-start;
    const {end,landings,launches}=stotClock(n,m);
    const stop=end+.26+.055*m.phase,gather=stot&&view?.[1]===m.id&&duration>=stop+rest+8;
    const distance=u=>path(f,stot?start+afterDisplay(u,stop,duration,gather):start+u);
    const d=distance(n),speed=(distance(n+.024)-distance(n-.024))/.048;
    const u=from.x+m.x+d*fx,v=from.z+m.z+d*fz;
    if(hypot(u-x,v-z)>202)continue;
    const b=stot?bound(n,m):{lift:0,sink:0,stiff:0};
    // For the close view, load the hocks while the four hooves are
    // still planted. The first acceleration ramp travels half as far
    // as a full-speed stride. Match it exactly until the feet lift.
    const moving=smooth(.035,.54,speed);
    let coil=0,brace=(b.sweep||0)*speed/m.size,turnAway=moving;
    if(stot&&view&&n>-.15&&n<ease+.11){
      const release=smooth(ease,ease+.11,n);
      coil=smooth(-.15,-.024,n)*(1-release);
      // Bring the gaze around before the push. The speed ramp alone
      // would swing the head from alarm to departure in two frames.
      turnAway=smooth(-.15,ease,n);
      if(n<ease)b.sink=.05*m.size*smooth(-.15,0,n)*(1-smooth(0,ease,n));
      b.stiff=max(b.stiff,coil);
      brace+=(-min(d,.5*ease*len/(duration-ease))/m.size-brace)*(1-release);
    }
    const attention=close?smooth(warned,warned+.32,age)*(1-smooth(start,start+1.31,age)):0;
    const scan=smooth(.59,.93,sin(.486*time+m.phase*5.6)+.19*sin(.89*time+m.phase));
    const gaze=max(attention,scan);
    // Pick the short arc once. Looking towards a sound should never reverse
    // a turn halfway through it, especially if the sound is directly behind.
    const turn=diff(direction-m.phase),pivot=stot?.96:1.77;
    const out=len>.1?smooth(start-pivot,start-.06,age):0;
    const settle=smooth(start+duration,start+duration+2.68,age);
    const stepping=out*(1-settle);
    const shuffle=4*stepping*(1-stepping)*min(1,abs(turn)/1.21);
    const angle=m.phase+turn*stepping+.066*sin(time*.25+m.phase)*(1-stepping);
    const pivotSteps=(out+settle)*Math.ceil(abs(turn)*.61)*tau;
    const head=close?clamp(diff(face({x:u,z:v},c.launch)-angle),-1,1):0;
    const run=smooth(1.58,3.74,speed);
    // Count the contacts, including both edges of a jump shorter than a
    // render frame. A long leg at a brisk pace needs a longer stride.
    const listen=stot?smooth(-2.97,-2.46,n)*(1-smooth(-1.61,-.93,n)):0;
    const still=stot?smooth(end+1.36,end+2.08,n)*(1-smooth(end+4.46,end+5.1,n)):0;
    const cruise=len/(duration-ease);
    const metres=1.014+.806*smooth(1.58,3.74,cruise);
    const since=n-stop-coast,ageStep=since+lastStep;
    // The buck brakes on the opposite diagonal. Leave the last forefoot
    // out in front until the hind legs have caught up with the body.
    const brake=stot&&view?.[0]===m.id&&duration>=stop+rest+8&&since>=-.48&&since<.64;
    const collect=brake||gather&&ageStep>=0&&ageStep<gatherTime?
      {age:brake?since+.48:ageStep,remaining:(distance(stop+coast+1)-d)/m.size,brake}:null;
    // The nearer ear catches a sound before the buck checks across
    // the herd. Keep the doe watching where the alarm came from.
    const check=stot&&view?.[0]===m.id&&since>.5&&since<3.1?since:0;
    active.push({
      id:m.id,kind:tommy,variant:m.buck,group:'t'+h.id,phase:m.phase,young:m.young,size:m.size,
      x:u,z:v,speed,vx:speed*fx,vz:speed*fz,angle,graze:(1-gaze)*(1-still)*(1-moving)*(1-stepping)*(1-shuffle)*(.958+.042*cos(.7*time+m.phase)),
      stride:moving,shuffle,look:head*attention*(1-turnAway)+.34*scan*sin(.47*time+m.phase)-.71*still,run,stalk:0,
      listen,still,flight:b.flight,brace,coil,collect,check,
      metres,landings:stot?landings:0,launches:stot?launches:0,step:m.phase+pivotSteps+d*tau/(metres*m.size),stot:!!b.stiff,stiff:b.stiff,spring:b.sink,lift:b.lift,
      threat:attention>.17||b.stiff>.02,alarm:false,rest:0,
      activity:b.stiff>.03?'stot':attention>.21?'alert':moving>.2?'travel':scan>.7?'watch':'feed'
    });
  }
}

// A feeding lawn can lie on the wrong side of a pursuit. Make a short
// break at an angle to the cat's line, then assess it from farther off.
// The clearance, timing and distances are animation choices. No trigger
// depends on whether a guest, camera or guide is in the area.
function refuge(l,c,from,to,ctx){
  const start=c.launch,end=c.duel?.near??(c.chase?c.end:c.launch);
  const gap=dist(from,start);
  const approach=face(start,from),line=face(start,end);
  const reach=dist(start,end);
  const closing=clamp(gap*cos(line-approach),0,reach);
  const miss=hypot(from.x-start.x-closing*cos(line),from.z-start.z+closing*sin(line));
  const natural=cos(face(from,to)-approach);
  if(gap>=25&&miss>=15&&(gap>49||!c.chase||natural>.29))return;
  let best=-Infinity,a=approach;
  for(const r of [0,.53,-.53,.92,-.92,1.3,-1.3]){
    const direction=approach+r,X=cos(direction),Z=-sin(direction);
    let score=3.4*cos(r)+.52*cos(face(from,to)-direction);
    if(c.chase)score-=4.2*max(0,cos(line-direction))**2;
    for(const p of [11,23,40]){
      const x=from.x+p*X,z=from.z+p*Z;
      // Keep clear of the other herd as it accelerates off this lawn.
      const progress=clamp((x-l.from.x)*cos(l.axis)-(z-l.from.z)*sin(l.axis),0,min(l.len,45));
      const herd=hypot(x-l.from.x-progress*cos(l.axis),z-l.from.z+progress*sin(l.axis));
      score-=2.83*(1-smooth(6,17,herd));
      if(ctx&&(ctx.near(x,z,50)||waterDistance(x,z,0).d<11))score-=16;
    }
    if(score>best){best=score;a=direction}
  }
  const sight=max(1.2,c.alarm-min(4.48,max(0,22.1-gap)*.32));
  return {a,fx:cos(a),fz:-sin(a),sight,gap};
}
function breakAway(l,from,to,plan,m,age,time,active,x,z){
  const {a,fx,fz,sight,gap}=plan;
  const forward=fx*m.x+fz*m.z,cross=fx*m.z-fz*m.x;
  const seen=sight+.67*m.delay+.06*m.phase;
  const start=sight+2.09-.103*forward+.022*m.phase;
  const escape={x:from.x+m.x+fx*(40+forward*.4)-fz*cross*.81,z:from.z+m.z+fz*(40+forward*.4)+fx*cross*.81};
  const initial={x:from.x+m.x,z:from.z+m.z};
  const target={x:to.x+m.x,z:to.z+m.z};
  const len=dist(initial,escape),direction=face(initial,escape);
  const distance=dist(escape,target),exit=face(escape,target);
  const duration=len/(7.06+.058*forward)+.81;
  const resume=max(l.depart+18.6,start+duration+7.7)+m.wait;
  const travel=min(l.period-resume-6,max(6,distance/(1.3+.04*m.phase)+1.89));
  const later=age>=resume;
  const f=later?{start:resume,duration:travel,ease:1.81,len:distance}:{start,duration,ease:.81,len};
  const d=path(f,age),speed=(path(f,age+.031)-path(f,age-.031))/.062;
  const angleOfRun=later?exit:direction,anchor=later?escape:initial;
  const u=anchor.x+d*cos(angleOfRun),v=anchor.z-d*sin(angleOfRun);
  if(hypot(u-x,v-z)>202)return;
  const away=age-start;
  const lookBack=face(escape,l.cat.duel?.quit??(l.cat.chase?l.cat.end:l.cat.launch));
  const turn1=diff(direction-m.phase);
  const turn2=diff(lookBack-direction)*(.58+.042*m.phase);
  const turn3=diff(exit-direction-turn2);
  const turn4=diff(m.phase-exit);
  const before=smooth(start-1.13,start+.05,age);
  const after=smooth(start+duration-.14,start+duration+2.1+.095*m.phase,age);
  const home=smooth(resume-3.26,resume-.06,age);
  const settle=smooth(resume+travel,resume+travel+3.12,age);
  const angle=m.phase+before*turn1+after*turn2+home*turn3+settle*turn4;
  const turn=(w,t)=>4*w*(1-w)*min(1,abs(t)/1.03);
  const shuffle=turn(before,turn1)+turn(after,turn2)+turn(home,turn3)+turn(settle,turn4);
  const cycles=(w,t)=>w*Math.ceil(abs(t)/.94);
  const steps=cycles(before,turn1)+cycles(after,turn2)+cycles(home,turn3)+cycles(settle,turn4);
  const attention=smooth(seen,seen+.41,age)*(1-smooth(resume-4,resume,age));
  const scan=smooth(.59,.93,sin(.486*time+m.phase*5.6)+.19*sin(.89*time+m.phase));
  const strides=smooth(.034,.54,speed),run=smooth(1.58,3.78,speed);
  const head=clamp(diff((after>.1?lookBack:face(initial,l.cat.launch))-angle),-1,1);
  const metres=later?1.107:1.948;
  // Those already close to the lioness put distance first. A member
  // farther from the chase can signal with stiff-legged leaps instead.
  const leap=gap>18&&m.phase<3.57;
  const b=leap?bound(away,m):{lift:0,sink:0,stiff:0};
  const {landings,launches}=leap?stotClock(away,m):{landings:0,launches:0};
  active.push({id:m.id,kind:tommy,variant:m.buck,group:'t'+l.lawnID,phase:m.phase,young:m.young,size:m.size,
    x:u,z:v,speed,vx:speed*cos(angleOfRun),vz:-speed*sin(angleOfRun),angle,
    graze:(1-max(attention,scan))*(1-strides)*(1-shuffle)*.974,
    stride:strides,shuffle,look:(head*attention+.22*scan*sin(.47*time+m.phase))*(1-strides),run,stalk:0,
    metres,step:m.phase+(steps+(d/metres+(later?len/1.948:0))/m.size)*tau,
    stot:!!b.stiff,stiff:b.stiff,spring:b.sink,lift:b.lift,landings,launches,flight:b.flight,brace:(b.sweep||0)*speed/m.size,
    threat:attention>.14||run>.1,alarm:false,rest:0,
    activity:b.stiff>.03?'stot':run>.14?'flee':attention>.2?'alert':strides>.15?'travel':scan>.7?'watch':'feed'});
}
