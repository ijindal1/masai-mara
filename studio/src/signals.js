// Observations made from a vehicle. These routines read the local bodies,
// tracks and terrain. They never create, move or schedule an animal.
import {throughLens} from './ride.js';
import {approachMargin} from './gate-family.js';
import {laneView} from './lane-view.js';
import {topSpeed} from './wheel.js';
import {clamp,dist} from './reserve.js';
const {abs,min,max,cos,sin,hypot,atan2}=Math;
export function relative(car,point){
  const x=point.x-car.x,z=point.z-car.z,s=sin(car.angle),c=cos(car.angle);
  const front=-x*s-z*c,right=x*c-z*s;
  return {right,front,bearing:atan2(right,front),range:hypot(x,z)};
}
const eyeHeight={'Thomson’s gazelle':.609,Giraffe:2.82,Elephant:1.87,Hippo:1.1,Zebra:1.14,Lion:.85,Wildebeest:1.2,Crocodile:.2,Leopard:.8,'Spotted hyena':.62};
function sightY(ctx,p,offset){
  if(p.kind==='Leopard'&&Number.isFinite(p.feet))return p.feet+offset;
  if(p.inRiver||p.kind==='Hippo'&&p.waterborne){
    const level=ctx.bank?.(p.x,p.z)?.level??ctx.water?.(p.x,p.z)?.y;
    if(Number.isFinite(level))return level+(p.kind==='Crocodile'?.12:.37)*p.size;
  }
  return ctx.height(p.x,p.z)+offset+(p.lift||0);
}
export function lineOfSight(ctx,car,a,plants=false){
  const h=(a.rest>.55?.4:(eyeHeight[a.kind]??1))*a.size;
  const end=sightY(ctx,a,h),from=(car.y??ctx.height(car.x,car.z))+1.85;
  for(let u=.2;u<.99;u+=.2){
    const x=car.x+u*(a.x-car.x),z=car.z+u*(a.z-car.z);
    if(ctx.height(x,z)>.15+from+u*(end-from))return false;
  }
  return !plants||!ctx.blockedView?.(car,a,from,end);
}
function approaching(car,ctx){
  const project=laneView(car,ctx);
  return a=>{
    if(a.submerged||a.inRiver||a.perch||a.jump||a.speed<.29)return null;
    const q=project(a);
    if(!q||q.error>=13||q.along<=.15||q.along>72)return null;
    const velocity=a.vz*q.u-a.vx*q.v;
    if(abs(velocity)<=.26)return null;
    const intersects=a.stepPath?approachMargin(a,q.side,-q.v,q.u,3.52)<3.05:
      q.error<4.7||q.side*velocity<0&&q.error<abs(velocity)*3.52;
    return intersects?q.along:null;
  };
}
export function readField(ctx,car=ctx.driver){
  const s=sin(car.angle),c=cos(car.angle),night=ctx.conditions?.afterDark;
  let interest=null,brakeLimit=Infinity,lightsOut=false,best=0;
  let across=0,frontEdge=Infinity;
  const approachingRoad=approaching(car,ctx);
  const far=night?73:ctx.conditions?.wet?104:143;
  for(const a of ctx.creatures){
    const x=a.x-car.x,z=a.z-car.z;
    if(abs(x)>far||abs(z)>far)continue;
    const range=hypot(x,z);
    if(range>far)continue;
    const front=-x*s-z*c,right=x*c-z*s;
    const legs=a.activity;
    const leap=legs==='stot';
    const alarm=a.alarm||legs==='alert'&&a.threat&&a.landings==null;
    const hunt=legs==='pursuit'||legs==='stalk'||legs==='flee'||legs==='stand';
    const spar=legs==='spar';
    const side=Math.abs(right);
    const projection=range<80&&front>0?approachingRoad(a):null;
    const crossing=projection!=null&&projection<62;
    // An oncoming column is visible before the first hoof is on the
    // track. Wait through the holes between rows, even after a long gap.
    if(projection!=null&&(across>=4||lineOfSight(ctx,car,a))){
      across++;frontEdge=min(frontEdge,projection);
    }
    const trunk=a.kind==='Elephant',young=a.young;
    const height=a.landings!=null?.427:a.kind==='Giraffe'?.83:trunk?.87:a.kind==='Lion'?.56:.64;
    if(hunt&&range<72)lightsOut=true;
    if(front>0&&range<70&&!a.submerged&&!a.inRiver&&!a.perch&&!a.jump){
      const widening=alarm||hunt||crossing||spar||leap;
      const margin=widening||trunk||young?20:12;
      const outer=margin+(widening?43:25);
      if(range<outer&&side<(widening?26:16)){
        const cap=widening?(side<14?0:1.7):trunk||young?1.5:3.3;
        brakeLimit=min(brakeLimit,cap+max(0,range-margin)*(widening?.22:.36));
      }
    }
    // A driver can hear an alarm behind the car, but cannot see through
    // a hill or call out an ordinary sighting behind a passenger.
    if(front<-.16*range&&!alarm&&!hunt&&!(ctx.passage?.view&&(a.crossing||a.kind==='Crocodile')))continue;
    if(a.dive>.06||a.submerge>.32)continue;
    let key=leap?'stot':a.kind==='Leopard'?'spots':a.crossing?'river':hunt?(legs==='flee'?'flight':legs):alarm?'alarm':spar?'spar':
      a.kind==='Crocodile'?'eyes':crossing?'crossing':a.kind==='Spotted hyena'?'hyena':a.kind==='Lion'&&legs==='rest'?'rest':
      legs==='browse'?'browse':a.kind==='Hippo'&&a.waterborne?'pod':a.kind==='Hippo'&&legs==='feed'?'bank':a.young?'family':'wildlife';
    const weight={stot:108,browse:57,hyena:76,spots:77,eyes:64,pod:58,river:111,pursuit:123,flight:104,stalk:109,stand:126,alarm:112,spar:103,crossing:93,rest:52,bank:57,family:41,wildlife:27}[key];
    if(!weight)continue;
    if(weight<80&&range>far*height)continue;
    const score=weight-range*.21+.05*front;
    if(score<=best)continue;
    if(!a.alarm&&!lineOfSight(ctx,car,a))continue;
    const bearing=atan2(right,front);
    const where=front<-.32*range?'behind us':side<.23*range?'straight ahead':right>0?'on the right':'on the left';
    best=score;interest={key,a,score,range,bearing,where,front,right,urgent:weight>80};
  }
  if(across>=3&&frontEdge<49)brakeLimit=0;
  return {interest,brakeLimit,lightsOut,across,frontEdge};
}
export function callBearing(ctx){
  const {front,right,range}=relative(ctx.driver,ctx.whoop);
  return Math.abs(right)<.42*range?front>0?'ahead of us':'behind us':right>0?'to our right':'to our left';
}
// A short first observation, specific to the individual and the visible
// group. Directions are relative to the road, even after a look sideways.
export function atTheWindow(ctx,sighting){
  const {a,key,where}=sighting;
  if(key!=='wildlife'&&key!=='family')return describe(sighting);
  const neighbours=ctx.creatures.filter(b=>b.id!==a.id&&b.kind===a.kind&&!b.submerged&&
    dist(a,b)<(a.kind==='Wildebeest'?34:15)&&lineOfSight(ctx,ctx.driver,b,true));
  const any=neighbours.length>0;
  const calf=a.young||neighbours.some(b=>b.young);
  if(sighting.range>72){
    const name=a.kind==='Thomson’s gazelle'?'gazelle':a.kind.toLowerCase();
    return 'See that '+name+' '+where+'? Try the binoculars.';
  }
  switch(a.kind){
    case 'Lion':
      if(calf&&any)return 'There’s a cub '+where+'. Just below the adult.';
      if(a.stride>.51)return 'Lion '+where+'. Watch how the shoulders rise with each step.';
      return 'Lion '+where+'. Look for the dark backs of the ears.';
    case 'Wildebeest':
      if(neighbours.length>4)return 'Wildebeest '+where+'. Follow the line all the way back.';
      return 'Wildebeest '+where+'. See the black mane standing up?';
    case 'Elephant':
      if(calf&&any)return 'Look at the little one. Watch the elephant calf’s trunk '+where+'.';
      if(any)return 'Elephants '+where+'. Watch how far apart they spread out.';
      return 'An elephant '+where+'. Look for the tip of the trunk.';
    case 'Zebra':
      if(calf&&any)return 'A zebra foal '+where+'. See how soft the stripes look?';
      return any?'Zebras '+where+'. See how the stripes run together?':'Zebra '+where+'. Watch the ears.';
    case 'Giraffe':
      return any?'Giraffes '+where+'. Can you count the heads?':'Giraffe '+where+'. Look above the grass.';
    case 'Hippo':return a.waterborne?'A hippo '+where+'. Watch the surface.':'A hippo '+where+', out on the bank.';
    case 'Thomson’s gazelle':return 'Gazelle '+where+'. See that black stripe along the side?';
  }
  return describe(sighting);
}
export function describe(sighting){
  if(!sighting)return 'Nothing has given itself away yet. Want to stop the engine and listen?';
  const {a,where,key}=sighting;
  const name=a.landings!=null?a.kind:a.kind.toLowerCase();
  switch(key){
    case 'pursuit':return 'There she goes! Look '+where+'. Keep an eye on the gap between them.';
    case 'flight':return 'They’ve broken into a run, '+where+'. Something has stirred them.';
    case 'stalk':return 'Low in the grass, '+where+'. See the shoulders of that lioness?';
    case 'stand':return 'The wildebeest has turned to face her. Watch those horns.';
    case 'stot':return 'Look '+where+'! All four feet at once. That leap is called stotting.';
    case 'alarm':return 'Wait. Listen. An alarm call, '+where+'. See which way they’re looking.';
    case 'spar':return 'Two bulls '+where+'. Watch how they brace before their horns meet.';
    case 'crossing':return 'Watch the '+name+' '+(where==='straight ahead'?'ahead of the jeep':where)+'. It’s heading across the track.';
    case 'rest':return 'Look low '+where+'. I spotted a lion lying down.';
    case 'family':return a.kind==='Elephant'?'Look at the little one. The elephant calf is '+where+'.':'There’s a young '+name+' '+where+'. It’s easier to spot beside the adult.';
    case 'river':return a.inRiver?'Wildebeest in the river, '+where+'. Follow the line of horns above the water.':
      a.shore>.5?'They’re climbing out, '+where+'. Watch how quickly they clear the bank.':
      'Wildebeest at the edge, '+where+'. Watch the drop into the water.';
    case 'eyes':return 'Just two eyes above the water '+where+'. A Nile crocodile. See the line of scales behind it?';
    case 'hyena':return a.activity==='whoop'?'The spotted hyena '+where+' has its head down. Listen.':'A spotted hyena '+where+'. Look for the slope from the high shoulders to the rump.';
    case 'spots':return a.perch?'A leopard in the branches '+where+'. Follow the tail back to the spots.':a.jump?'There! A leopard '+where+', below that big branch.':'There’s a leopard slipping through the grass '+where+'. See how low she moves?';
    case 'browse':return 'A giraffe '+where+'. Watch the very end of that branch. See how it springs back?';
    case 'pod':return 'See the ears moving '+where+'? Listen for another hippo answering.';
    case 'bank':return 'A hippo out on the bank, '+where+'. Keep very still.';
    default:return 'Look '+where+', about '+Math.max(5,Math.round(sighting.range/5)*5)+' metres away. Can you pick out the '+name+'?';
  }
}
export function aimAt(ctx,point,raised=false){
  const {driver}=ctx,position=relative(driver,point),{bearing,range}=position;
  const end=sightY(ctx,point,(point.rest>.55?.4:(eyeHeight[point.kind]??1.15))*point.size);
  if(raised)return throughLens(position,end-driver.y,driver.grade,!ctx.passenger&&!ctx.guidedNight);
  return {yaw:bearing,pitch:clamp(atan2(end-driver.y-2.02,range)-driver.grade+.078,-.38,.45)};
}
// Actions by the professional driver and other traffic share the same
// reading of the track. Distance increases the room available to brake.
export function approachSpeed(car,field,clearance,maxSpeed,hold=0){
  const room=max(0,clearance-20);
  const cap=min(field.brakeLimit,Math.sqrt(2*3.6*room),room*.73);
  const sight=field.interest;
  const coast=hold>0||field.lightsOut&&sight?.range<44?0:maxSpeed;
  return min(coast,cap);
}
export function guideDrive(ctx,dt,stop=false){
  const {driver,field}=ctx;
  if(stop||ctx.notice?.active&&ctx.notice.kind!=='park')return 0;
  const info=field?.interest;
  if((info?.urgent||(info?.key==='spots'||info?.key==='hyena')&&info.range<39)&&info.key!=='crossing'&&info.range<66&&info.front>0){
    const known=ctx.lastWait;
    if(!known||known.group!==info.a.group||ctx.animalTime-known.at>37){
      ctx.lastWait={group:info.a.group,at:ctx.animalTime};
      ctx.guideHold=6.5;
    }
  }
  if(field?.across>=3&&field.frontEdge<65){
    ctx.lastHerd=ctx.animalTime;
    ctx.guideHold=max(1.21,ctx.guideHold||0);
  }
  if(field?.across&&ctx.animalTime-(ctx.lastHerd??-Infinity)<4.6){
    ctx.guideHold=max(.97,ctx.guideHold||0);
  }
  ctx.guideHold=max(0,(ctx.guideHold||0)-dt);
  const night=ctx.guidedNight;
  const target=night?4.45:ctx.nearStay?3.9:ctx.fork?.distance<25?5.1:8.9;
  const limit=topSpeed(ctx);
  const speed=field?approachSpeed(driver,field,ctx.hazard,target*(ctx.conditions?.grip??1),ctx.guideHold):target;
  return min(1,speed/limit);
}
export function noteDirection(sighting,ctx){
  if(!sighting)return null;
  const a=ctx.creatures.find(a=>a.id===sighting.a.id);
  if(!a||a.dive>.06||a.submerge>.32||dist(a,ctx.driver)>154||!lineOfSight(ctx,ctx.driver,a))return null;
  return aimAt(ctx,a);
}
