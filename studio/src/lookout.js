import {ahead} from './wheel.js';
import {relative,lineOfSight} from './signals.js';
import {guideSearch,lionBearingCost} from './guide-search.js';

// A map area covers a stretch of the track. Naserian can choose where to
// pull up when visiting it directly. Read the same population at the same
// time as the player. Never adjust the clock or transplant an animal.
function available(a){
  return a.dive<=.06||a.dive==null;
}
const {min,max,abs,hypot,sin,cos,PI}=Math;
// A gap in the thicket is a poor place to stop if the subject will walk
// behind a trunk before the passenger raises the glasses. Use just its
// present pace and direction, without advancing the wildlife clock.
function closing(ctx,eye,a){
  if(!a.vx&&!a.vz||a.perch||a.run>.4)return false;
  for(const t of [1.5,3.1]){
    const p={...a,x:a.x+a.vx*t,z:a.z+a.vz*t};
    if(!lineOfSight(ctx,eye,p,true))return true;
  }
  return false;
}
// Judge a prospective sightline along the road. A centre ray alone
// passes beside a tusk or a neck even when two bodies read as one.
// Project approximate torso widths onto the plane of the nearer one,
// then repeat a little later with each animal's current velocity.
function overlap(eye,a,list,time){
  const x=a.x-eye.x+(a.vx||0)*time,z=a.z-eye.z+(a.vz||0)*time;
  const d=hypot(x,z),dx=x/d,dz=z/d;
  const half=a.kind==='Elephant'?1.63:a.kind==='Giraffe'?1.18:a.kind==='Zebra'?1.04:.79;
  const width=p=>half*p.size*(.56+.51*abs(sin(p.angle)*dx+cos(p.angle)*dz));
  const self=width(a);
  let worst=0,near=0;
  for(const b of list){
    if(a.id===b.id)continue;
    const u=b.x-eye.x+(b.vx||0)*time,v=b.z-eye.z+(b.vz||0)*time;
    const range=u*dx+v*dz;
    if(range<2||range>d+34)continue;
    const eccentric=abs(u*dz-v*dx);
    const both=width(b)+self*range/d;
    const amount=1-eccentric/(both*1.18);
    if(amount<=0)continue;
    // Overlap in the foreground can hide the subject completely.
    worst=max(worst,amount*(range<d?(a.young?49:33):12));
    near+=amount*1.4;
  }
  return worst+min(5,near);
}
function composition(eye,a,list){
  if(a.kind==='Lion')return lionBearingCost(eye,a)+.61*overlap(eye,a,list,1)+.39*overlap(eye,a,list,4.6);
  if(a.kind!=='Elephant'&&a.kind!=='Giraffe'&&a.kind!=='Zebra')return 0;
  const dx=a.x-eye.x,dz=a.z-eye.z;
  const away=(cos(a.angle)*dx-sin(a.angle)*dz)/hypot(dx,dz);
  return max(0,away-.32)*8+.61*overlap(eye,a,list,1)+.39*overlap(eye,a,list,4.6);
}
export function roadLookout(ctx,request){
  if(!ctx.edge||!request||ctx.guidedNight||ctx.skyWatch)return;
  if(request.panorama){
    // The small opening between two crowns on the downhill side.
    const p=ahead(ctx.edge,70);
    return {x:p.x,z:p.z,angle:p.angle};
  }
  const viewSide=request.atWheel?-1:1;
  const ford=ctx.passage?.view&&ctx.passage.r.id===request.placeId&&ctx.passage.r;
  // At a ford keep the original riverbank controls within reach. Slide
  // along this bank for a clear angle; the site stays within 54 metres.
  const terminal=ctx.fork?.distance<45&&!ctx.fork.choices.length;
  const initial=guideSearch(ctx)?.match,limit=ford?48:request.marsh?65:414;
  const angle=initial&&initial.bearing*viewSide;
  if(!ford&&!terminal&&initial&&initial.range>=18&&initial.range<=42&&angle<.63&&angle> -1.94&&abs(angle+.63)>.27&&
      !closing(ctx,ctx.driver,initial.a)&&composition(ctx.driver,initial.a,ctx.creatures.filter(b=>b.kind===request.kind))<2.7)return;
  const radius=ctx.conditions?.wet?81:116;
  const now=ctx.animalTime;
  const creatures=new Map();
  const collect=list=>{
    for(const a of list){
      if(a.kind!==request.kind||a.submerge>.32||!available(a)||a.submerged&&a.kind!=='Crocodile')continue;
      creatures.set(a.id,a);
    }
  };
  collect(ctx.creatures);
  let best,weight=Infinity;
  try{
    // The resident window extends 282 m. These two additional samples
    // cover the continuous track, including a bend in either direction.
    if(limit>90)for(const q of [-1,1]){
      const p=ahead(ctx.edge,q*266);
      if(hypot(p.x-ctx.driver.x,p.z-ctx.driver.z)>68)collect(ctx.population(p.x,p.z,now));
    }
    if(creatures.size===0&&!ford)return;
    const list=[...creatures.values()];
    for(let along=-limit;along<=limit;along+=request.marsh?3.25:6){
      const turn=ahead(ctx.edge,along);
      // Use only the road under the visitor, choosing between its
      // two headings. Favour the open window on the visitor’s side.
      for(const side of [1,-1]){
        const departure=ahead(ctx.edge,along+side*42);
        if(hypot(departure.x-turn.x,departure.z-turn.z)<22)continue;
        const angle=turn.angle+(side<0?PI:0);
        const x=turn.x-1.1*cos(angle),z=turn.z+1.1*sin(angle);
        if(ctx.near(x,z,37)||list.some(a=>(x-a.x)**2+(z-a.z)**2<16**2))continue;
        const eye={x,z,angle};
        // Keep the second ford in the left window and the jeep inside
        // its pull-off even when a family is feeding on the other bank.
        if(ford){
          const bank=relative(eye,ford);
          if(hypot(x-ford.stop.x,z-ford.stop.z)>=51)continue;
          const direction=bank.bearing*viewSide;
          if(direction>-.99||direction<-2.15||bank.range>78)continue;
        }
        for(const a of list){
          const v=relative(eye,a),range=v.range,bearing=v.bearing*viewSide;
          if(range<18||range>radius||bearing>1.04||bearing<-2.01)continue;
          const pillar=bearing<-.35&&bearing>-.93;
          if(pillar||bearing>.76)continue;
          const angleCost=abs(bearing)<.33?1.1:bearing<-1.08&&bearing>-1.84?0:5.3;
          const size=request.kind==='Elephant'||request.kind==='Giraffe'?32:24;
          let cost=abs(along)*.038+abs(size-range)*.85+angleCost+(side<0?1.2:0)+max(0,range-63)*.41;
          if(a.young&&request.requested)cost-=9;
          if(cost>=weight||!lineOfSight(ctx,eye,a,true))continue;
          cost+=composition(eye,a,list);
          if(closing(ctx,eye,a))cost+=12;
          if(cost>=weight)continue;
          weight=cost;best={x:turn.x,z:turn.z,angle,id:a.id};
        }
      }
    }
    if(best)return best;
    if(ford&&!terminal&&relative(ctx.driver,ford).bearing*viewSide>.77){
      const point=ahead(ctx.edge,.84);
      return {x:point.x,z:point.z,angle:point.angle+PI};
    }
  }finally{
    // Restore the local tree and alarm lists used by the renderer even
    // when no suitable stop exists. This does not move the simulation.
    ctx.population(ctx.driver.x,ctx.driver.z,now);
  }
}

export function atLookout(ctx){
  const s=ctx.lookoutStop;
  return s&&hypot(ctx.driver.x-s.x,ctx.driver.z-s.z)<26?s.id:null;
}
export function stopForView(ctx,request){
  if(!ctx?.free||!request)return;
  ctx.guideRequest=request;ctx.studyArrival=true;
  // The vegetation plan may have been attached after the initial survey.
  if(ctx.avoidCover)ctx.advance(0,0,0,true,ctx.animalTime);
  const scene=roadLookout(ctx,request),now=ctx.animalTime;
  const p=scene??(request.placeId==='wild5'&&!guideSearch(ctx)?.match?riverBend(ctx):null);
  if(p){
    ctx.rejoin(p,now);
    ctx.lookoutStop={id:request.placeId,x:ctx.driver.x,z:ctx.driver.z,bank:p.bank};
    // The search is local to where we parked. It ends on departure.
    ctx.guideRequest={...request,x:ctx.driver.x,z:ctx.driver.z,subjectId:p.id};
  }
  // A river turnout can lie at the very end of the track. Start facing
  // the way out so a forward press works as soon as the guest takes over.
  if(ctx.fork?.distance<32&&!ctx.fork.choices.length){
    ctx.uturn();
    ctx.advance(0,0,0,true,now);
  }
  return guideSearch(ctx)?.match;
}

// If no hippo is in sight at Talek, choose the open stretch of the river.
// Evaluate road positions, without driving into the water or relocating
// an animal. Prefer the passenger window to the far side of the cab.
function riverBend(ctx){
  const nearest=ctx.water;
  if(!nearest||!ctx.edge)return;
  let candidate,cost=Infinity;
  for(let aheadM=-39;aheadM<=39;aheadM+=3){
    const p=ahead(ctx.edge,aheadM);
    if(ctx.near(p.x,p.z,24))continue;
    const centre=nearest(p.x,p.z,false);
    if(!centre||centre.d>61||centre.d<18)continue;
    const dx=(p.z-centre.z)/centre.d,dz=(centre.x-p.x)/centre.d;
    for(const sign of [1,-1]){
      const angle=p.angle+(sign<0?PI:0);
      const eye={x:p.x-1.1*cos(angle),z:p.z+1.1*sin(angle),angle};
      for(let k=-24;k<=24;k+=4){
        const q=nearest(centre.x+k*dx,centre.z+k*dz,true);
        if(!q||q.d>6||q.width<4.8)continue;
        const {bearing,range}=relative(eye,q);
        if(bearing>-1.04||bearing<-2.03)continue;
        const score=abs(aheadM)*.041+abs(bearing+1.53)*5+.038*abs(k)+.04*abs(range-27);
        if(score>=cost)continue;
        if(!lineOfSight(ctx,eye,{...q,kind:'Hippo',waterborne:true,size:1},true))continue;
        cost=score;
        candidate={x:p.x,z:p.z,angle,bank:q};
      }
    }
  }
  return candidate;
}

// At an unrequested stop a different species may be the first thing in
// sight. A specific request is kept even if there is no animal in view.
export function firstInView(ctx,request){
  if(!request||request.panorama||request.requested||request.marsh||ctx.passage?.view||request.placeId==='wild5')return;
  let best;
  for(const a of ctx.creatures){
    if(a.submerged||a.submerge>.24||a.dive>.06||a.kind===request.kind)continue;
    const q=relative(ctx.driver,a);
    const {range}=q,bearing=q.bearing*(request.atWheel?-1:1);
    if(range>116||range<5||bearing< -1.92||bearing>.67||bearing>-.98&&bearing<-.27)continue;
    if(!lineOfSight(ctx,ctx.driver,a,true)||closing(ctx,ctx.driver,a))continue;
    const score=range/max(.52,a.size)+abs(bearing)*4-(a.young?5:0)-(a.alarm||a.crossing?22:0);
    if(best&&score>=best.score)continue;
    const where=abs(q.right)<.23*range?'straight ahead':q.right<0?'on the left':'on the right';
    best={...q,score,where,a,key:a.kind==='Hippo'&&a.waterborne?'pod':a.young?'family':'wildlife'};
  }
  return best;
}
