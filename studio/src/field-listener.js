// One perspective for the recordings and individual contacts. In a film
// the jeep stays parked while the camera crosses the plain or flies up.
import {gust} from './gust.js';
import {hoofLead,hoofPhase} from './wildlife.js';
import {pawPhase} from './feline.js';
const {min,max,sqrt,sin,cos,floor,PI}=Math;
const smooth=x=>(x=max(0,min(x,1)),x*x*(3-2*x));
const near=(d,lo,hi)=>1-smooth((d-lo)/(hi-lo));

export function fieldMix(field,yaw=0,camera,playing=true){
  const driver=field.flight?.ground||field.driver;
  const log=field.log,sec=log?.sec??0;
  const pair=log?.entry?.id==='family'?log.entry.actors:null;
  // The hide can be tens of metres from the jeep. Measure the passing
  // shoulder, caller and ground contacts from one listening position.
  const hide=log?.eye??driver;
  const e=camera?.matrixWorld.elements;
  const x=e?e[12]:hide.x,z=e?e[14]:hide.z;
  const height=e?max(0,e[13]-field.height(x,z)-1.5):0;
  const angle=e?Math.atan2(-e[2],e[0]):driver.angle-yaw;
  const ear={x,z,height,angle,speed:driver.speed};
  const co=cos(angle),si=sin(angle);
  const t=field.animalTime,alarm=t-field.hunt?.alarm,entry=field.passage?.age;
  const gusts=gust(t);
  // Let the plain go quiet before the first zebra calls. The bank dips
  // more briefly, just long enough to hear the leading animal land.
  const hold=field.hunt?.alarm!=null?smooth((alarm+1.63)/1.36)*near(alarm,.16,1.41):0;
  const release=field.hunt?.finish!=null&&field.huntMode!=='zebra'?smooth((t-field.hunt.finish)/2.35):0;
  const miss=t-field.hunt?.finish;
  const check=field.hunt?.contacts?.length?smooth((miss+1.14)/.68)*near(miss,.59,1.68):0;
  const lip=entry!=null?smooth((entry+1.12)/.86)*near(entry,0,.84):0;
  // Leave room in the canopy for the near sounds. Let it carry on
  // through the cut, then return as the animals settle.
  const hush=(from,to)=>smooth((sec-from)/1.15)*near(sec,to,to+1.85);
  let focus=0;
  switch(log?.entry?.id){
    // Let the wind through as the calf runs. Leave the second pause
    // long enough to hear both the touch and the quieter reply.
    case 'family':focus=.23+.58*hush(3.28,4.69)+.65*hush(8.31,10.86);break;
    case 'spotted':focus=.76*hush(1.26,7.55);break;
    case 'pod':focus=.63*hush(.65,10.22);break;
    case 'cubs':focus=.58*hush(3.74,13.3);break;
    case 'browse':focus=.58*hush(5.28,11.74);break;
    case 'stripes':focus=.44*hush(.35,2.43)+.55*hush(8.86,11.54);break;
    case 'gazelle':focus=.66*hush(3.2,5.33)+.51*hush(8.48,10.83);break;
  }
  // A second chase crosses behind the gazelles. Keep those first
  // warning hoofbeats, then listen for the buck at the end of his bound.
  const passing=log?.entry?.id==='gazelle'?smooth((sec-9.02)/1.78):0;
  const backgroundFeet=1-.89*passing;
  const quiet=(1-.82*hold)*(1-.52*lip)*(1-.36*release)*(1-.34*check)*(1-focus);
  let herd=0,group=0,water=0,stream=0,mass=0,side=0;
  let surge=0,hooves=0,hoofSide=0;
  let elephant,elephantD=68,calf,cat,catD=36,hit,hitD=102;
  for(const a of field.creatures){
    if(a.active===false)continue;
    const dx=a.x-x,dz=a.z-z,dist2=dx*dx+dz*dz+height*height;
    if(dist2>11664)continue;
    const d=sqrt(dist2),pan=(dx*co+dz*si)/(d+1);
    const heavy=a.kind==='Elephant';
    if(heavy){
      // A different adult can be several metres closer to the road.
      if(!a.young&&d<elephantD&&(!pair||a.id===pair[0])){elephant=a;elephantD=d}
      if(pair&&a.young&&a.id===pair[1]&&d<66)calf=a;
      surge=max(surge,(a.rush||0)*near(d,35,80));
    }
    if(a.kind==='Lion'&&d<catD){cat=a;catD=d}
    if(a.kind==='Wildebeest'){
      const weight=near(d,10,94)*(.095+.905*smooth(a.speed/4.8))*(a.inRiver?.17:1);
      herd+=weight;group+=weight*pan;
      if(a.passage){
        const w=near(d,11,98)*(a.swim*.36+a.impact*1.4);
        water+=w;stream+=w*pan;
        if(a.splash&&a.splash.age<.28&&d<hitD){hit=a.splash;hitD=d}
      }
    }
    // Count running bodies on land. The close feet are also sounded
    // individually. No hoof roll follows an animal into the water.
    if(a.inRiver||a.lift>0||!(a.speed>.6))continue;
    const weight=heavy?1.62:a.kind==='Zebra'||a.kind==='Wildebeest'?1:a.kind==='Lion'?.29:.13;
    const w=weight*near(d,9,76)*smooth((a.speed-.6)/(heavy?2.8:5.5));
    mass+=w;side+=w*pan;
    // Broad elephant pads already have a sustained tail at every landing.
    // Keep their weight in the ambient mix, out of the dry hoof cluster.
    if(!heavy){hooves+=w;hoofSide+=w*pan}
  }
  return {scene:field,time:t,ear,playing,quiet,gusts,elephant,elephantD,cat,catD,hit,
    family:!!pair,calf,surge,
    // Let the distant herd recede more than the grass under the hide.
    // Keep a continuous wind bed underneath both ends of the exchange.
    wind:pair?.43+.44*quiet:quiet,
    backgroundFeet,hoofRush:hooves/(hooves+4.5)*(1-.73*release)*backgroundFeet,hoofSide:.71*hoofSide/(1+hooves),
    // Listen upwind along the same (1, .34) vector that bends the grass.
    windPan:pair?(-co+.34*si)*(.19+.16*gusts):(co+.34*si)*.22*gusts,
    herd:herd/(herd+6)*(1-.57*passing),group:.65*group/(1+herd),
    water:water/(water+1.92),stream:.69*stream/(.4+water),
    rush:mass/(mass+4.5)*(1-.73*release)*backgroundFeet,side:.71*side/(1+mass)};
}

// The footprint is relative to the jeep, even when the listener has
// moved. Keep a footfall in the ground while the caller moves on.
export function elephantImpact(hit,driver,mix){
  const a=hit.elephant,{size,young,rush=0}=a;
  const x=driver.x+hit.dx,z=driver.z+hit.dz;
  const dx=x-mix.ear.x,dz=z-mix.ear.z;
  const range=Math.hypot(dx,dz,mix.ear.height);
  const close=near(range,5,16);
  const facing=hit.side*(dx*sin(a.angle)+dz*cos(a.angle))<0;
  const grain=sin(2.17*x+1.81*z);
  const pressure=.35+.25*rush+.23*close;
  let weight=pressure;
  if(mix.family){
    if(a===mix.calf)weight=1.23+1.82*rush;
    else if(a===mix.elephant)weight=1.09+.4*rush;
    else weight=(.36+1.96*close)*mix.quiet;
  }
  const volume=weight*size*(facing?1:.69)*(1+.23*grain)*near(range,51,72)*min(1,29/(range+9));
  return {x,z,range,volume,front:hit.fore&&!young,rate:(young?1.31:.93)-.055*grain};
}

// Test the interval crossed on this frame. Allow for roundoff when the
// replay clock lands exactly on a cue, especially on a 48 fps export.
export function familyCall(sec,dt){
  const crossed=t=>sec+1e-7>=t&&sec+1e-7-dt<t;
  if(crossed(4.65))return 'elephant';
  if(crossed(10.08))return 'calf';
}

// Film mode skips ground prints. Follow the same gait phases as the leg
// solver for a front and rear contact on the near animals. Never backfill
// missed footfalls after an orbit, a jump through time or a pause.
export function filmStep(a,before){
  if(!before||a.step<=before.step||a.lift>0||a.inRiver||a.speed<.48)return false;
  const lion=a.kind==='Lion',lead=hoofLead(a.kind);
  const phase=(p,front)=>floor((lion?pawPhase(p.step,p.run,front,-1):
    hoofPhase(p.step,lead,p.run,front,1))/(2*PI));
  return phase(a,true)>phase(before,true)||phase(a,false)>phase(before,false);
}
