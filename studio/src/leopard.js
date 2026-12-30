// Interpreted riverine habitat. An animal can be out of sight when the
// visitor arrives. Its regular patrol, rest and jumps all use reserve time.
import {CatmullRomCurve3,Vector3} from 'three';
import sites from './river-trees.json' with {type:'json'};
import {walkRate} from './feline.js';
const {abs,hypot,sin,cos,atan2,PI,min,max,floor}=Math;
const tau=2*PI;
const unit=x=>max(0,min(1,x));
const smooth=x=>unit(x)**2*(3-2*unit(x));
const mix=(a,b,t)=>a+(b-a)*t;
const turn=(a,b,t)=>a+atan2(sin(b-a),cos(b-a))*t;
export const forkHeight=3.04;
export const branches=sites.map(([x,z,a],i)=>({x,z,a,c:cos(a),s:sin(a),key:i}));
export const localSpot=(tree,x,z)=>({x:tree.x+x*tree.c+z*tree.s,z:tree.z-x*tree.s+z*tree.c});
function random(n){
  n=Math.imul(n^n>>>16,0x7feb352d);
  n=Math.imul(n^n>>>15,0x846ca68b);
  return ((n^n>>>16)>>>0)/4294967296;
}
// This path closes with the two jumps and a metre of walking on the limb.
const path=new CatmullRomCurve3([[6.12,1.18],[10,1.86],[17,.81],[25,-4],
 [27,-17],[19,-25],[10,-28],[1,-27],[-10,-23],[-14,-13],[-12,-2],[-7,3.3],
 [-2.07,1.8]].map(([x,z])=>new Vector3(x,0,z)));
export const down=.88,up=1.032;
const length=path.getLength();
const start=1.84,edge=3.33,ledge=edge-start;
export const branchEnds=[start,edge];
// Weight shifts into the shoulders *after* the paws touch. Wind up
// on the limb before launch and turn the rest of the way in the air.
const compress=(age,release)=>smooth(age/.082)*(1-smooth((age-.082)/release));
const windUp=d=>smooth((d+.55)/.43)*(1-smooth((d+.12)/.18));
function track(d){
  const u=unit(d/length),p=path.getPointAt(u),v=path.getTangentAt(u);
  return {x:p.x,z:p.z,angle:atan2(-v.z,v.x)};
}
const A=track(0),B=track(length);
const climbEnd={x:start,z:.059},exit={x:edge,z:.059};
const yawDown=atan2(exit.z-A.z,A.x-exit.x),yawUp=atan2(B.z-climbEnd.z,climbEnd.x-B.x);
// Keep moving over the forepads as the hind feet come underneath.
// Match the horizontal flight speed at contact, braking to rest over
// the distance left between the chest and its stance on the trail.
export const rearContact=.108;
const carry=hypot(A.x-exit.x,A.z-exit.z)*rearContact/(2*down+rearContact);
export function landingSpot(tree){
  return {...localSpot(tree,A.x,A.z),angle:tree.a+yawDown};
}
function leap(from,to,h1,h2,time,duration,close=false){
  const u=unit(time/duration),t=duration*u,arc=sin(PI*u);
  // Solve initial vertical speed from takeoff and landing elevations.
  const g=9.81,v=(h2-h1)/duration+.5*g*duration;
  const x=mix(from.x,to.x,u),z=mix(from.z,to.z,u);
  const tilt=Math.atan2(v-g*t,hypot(to.x-from.x,to.z-from.z)/duration);
  // Start righting the head before the final reach. A late, linear
  // rotation sends the muzzle backwards in the last frame of flight.
  const left=(duration-t)/.16;
  const pitch=close&&left<1?smooth(left)+.7*left*(1-left)**2:min(1,3.1*arc);
  return {x,z,feet:h1+t*(v-.5*g*t),angle:atan2(from.z-to.z,to.x-from.x),
    jump:arc,tilt:tilt*pitch*.69,u};
}
function patrol(tree,seed,ctx){
  const n=seed^Math.imul(tree.key+29,1450067);
  const phase=tau*random(n+17),size=.735+.064*random(n+512);
  const period=268+random(n+25)*72,offset=random(n+372)*period;
  const base=ctx.height(tree.x,tree.z),fork=base+forkHeight;
  const pos=(x,z)=>localSpot(tree,x,z);
  const h=p=>{const a=pos(p.x,p.z);return ctx.height(a.x,a.z)-.006};
  const h1=h(A),h2=h(B);
  const onBranch=d=>({x:d,z:.059,feet:fork,angle:0});
  const sample=(t,day,clock)=>{
    const i=floor((t+offset)/period),begin=i*period-offset,age=t-begin;
    const sky=clock?.conditionsAt(begin)??day;
    const excursion=random(n+Math.imul(i,37))<.47+.37*sky.cool-.28*sky.heat-.11*sky.wet;
    const pace=(.917+.19*random(n+i+1))*(1-.178*sky.wet+.16*sky.cool);
    const trail=length/pace+.8;
    const launch=71+random(n+779+Math.imul(i,71))*22;
    const d=age-launch,left=d-down,home=left-trail;
    const close=ctx.log?.entry.id==='spotted'&&ctx.log.entry.actors[0]==='panther/'+tree.key;
    const steps=length*walkRate/size;
    const stride0=tau*3;
    let p=onBranch(start),stride=0,gait=0,activity='roost',rest=1,perch=1;
    let stalk=0,look=.31+.27*sin(t*.287+phase),alert=0,land=0,tension=0;
    if(excursion&&d>=-11&&home<=up+6){
      alert=smooth((d+11)*.55)*(1-smooth((home-up-3)/3));
      rest=1-smooth((d+6.9)/2.55)+smooth((home-up-3)/3);
      if(d<0){
        const age=unit((d+4.23)/2.74);
        const u=smooth(age);
        p=onBranch(start+ledge*u);
        p.angle=.135*yawDown*smooth((d+1.23)/.96);
        tension=windUp(d);
        stride=unit(11*age*(1-age));
        gait=ledge*u*walkRate/size;
        stalk=.81*smooth((d+1.46)/1.05);
        // Shift the line of sight to the limb before standing.
        look=mix(look+.41*alert,.04,smooth((d+5.96)/1.96));
        activity=rest>.12?'roost':'balance';
      }else if(left<0){
        p=leap(exit,A,fork,h1,d,down,close);
        p.angle*=.135+.865*smooth(d/.194);
        tension=windUp(d);
        activity='spring';perch=0;gait=stride0;
        stalk=.81*(1-smooth(d/.19));look=0;
      }else if(home<0){
        const delay=close?rearContact:0;
        const u=unit((left-delay)/(.8-delay));
        const s=left<.8?pace*u*u*(.4+delay*(1-u)):home>-.8?length-pace*home*home/.8*.5:pace*(left-.4);
        p=track(s);
        p.angle=turn(yawDown,p.angle,smooth((left-delay)/(1.14-delay)));
        p.angle=turn(p.angle,yawUp,smooth((home+1.13)/.99));
        stride=unit(min((left-delay)/(.79-delay),-home/.79));
        gait=stride0+s*walkRate/size;
        const prowl=(1-smooth(left/2.39))+.29*(.5+.5*sin(t*.36));
        stalk=unit(.91*prowl+.81*smooth((home+1.29)/.91))*smooth(left/.097);
        look=.18*sin(t*.86+phase)*smooth(left/2.22);
        activity='prowl';perch=0;land=compress(left,.41);
        tension=windUp(home);
      }else if(home<up){
        p=leap(B,climbEnd,h2,fork,home,up);
        p.angle*=1-.865*smooth((home-up+.312)/.312);
        tension=windUp(home);
        activity='climb';perch=0;gait=stride0+steps;
        stalk=1-smooth(home/.16);look=0;
      }else{
        p.angle=.135*yawUp*(1-smooth((home-up)/.92));
        land=compress(home-up,.38);stalk=.78*land;
        activity=rest<.2?'balance':'roost';
      }
    }
    let landing;
    if(close&&excursion&&d>=0&&left<rearContact){
      const rest=1-unit(left/rearContact);
      const forward=carry*(left<0?p.u:rest*rest);
      p.x-=cos(yawDown)*forward;
      p.z+=sin(yawDown)*forward;
      if(left>-.28){
        landing={
          reach:forward/size*smooth((left+.28)/.28),
          lift:smooth((left+.109)/.109)*smooth(rest)
        };
      }
    }
    const q=pos(p.x,p.z);
    const gather=perch||p.feet!=null?(perch?1:activity==='spring'?1-smooth(d/.17):smooth((home-up+.23)/.22)):0;
    return {...q,angle:p.angle+tree.a,stride,rest,stalk,step:phase+gait,perch,gather,landing,
      feet:p.feet,tilt:p.tilt??0,jump:p.jump||0,descent:activity==='spring'?p.u:0,activity,alert,land,tension,look,
      cycle:i,trip:excursion,launch:begin+launch,returnTime:begin+launch+down+trail};
  };
  return (t,day,clock)=>{
    const p=sample(t,day,clock),b=sample(t+.033,day,clock);
    const vx=(b.x-p.x)/.033,vz=(b.z-p.z)/.033;
    const ground=p.activity==='prowl';
    return {...p,kind:'Leopard',id:'panther/'+tree.key,group:'thicket/'+tree.key,
      tree:tree.key,phase,size,variant:false,young:false,graze:ground?.045:.012,run:0,
      speed:hypot(vx,vz),vx,vz,threat:false,alarm:false};
  };
}
export function forestCats(ctx,seed){
  const home=new Map();
  return (x,z,time,day,active)=>{
    for(const tree of branches){
      if(abs(x-tree.x)>311||abs(z-tree.z)>311)continue;
      if(random(seed^Math.imul(tree.key+137,1290091))>.548)continue;
      if(!home.has(tree))home.set(tree,patrol(tree,seed,ctx));
      const a=home.get(tree)(time,day,ctx.sunClock);
      if(hypot(x-a.x,z-a.z)<254)active.push(a);
    }
  };
}
