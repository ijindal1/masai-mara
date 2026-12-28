// In the long grass away from the family, birds rise in a ragged line
// when the grazers bolt. Both the wings and the sound start at this patch,
// never at the present position of an animal already running away.
import {riverPoint,bankWidth} from './passage.js';
const {cos,sin,max,min,hypot,atan2,exp,PI}=Math;
const smooth=t=>(t=min(1,max(0,t)),t*t*(3-2*t));
export function flightPatch(ctx,eye){
  if(ctx.conditions?.wet||ctx.conditions?.afterDark)return;
  const p=ctx.passage;
  if(p?.age!=null&&p.age<10&&hypot(p.r.x-eye.x,p.r.z-eye.z)<180){
    // The first animal is about nine metres inland when it disturbs
    // the birds. Skim out over the channel, off the line of the jump.
    const {r}=p,at=riverPoint(r,-bankWidth(r,3.2)-3.45,3.2);
    return {...at,age:p.age+1.94,count:3,key:p.group,bank:r,
      angle:atan2(-r.nz,r.nx),level:ctx.bank(r.x,r.z).level};
  }
  // A warning is recorded at the caller's position, including in the
  // free drive and the original ranger's log. Rewinds need no history.
  // In the film the zebra's grazing patch is known ahead of the
  // alarm. The birds are already feeding when we cut to its face.
  let call,d=105;
  if(ctx.huntTime<ctx.hunt?.alarm){
    const first=ctx.creatures.find(a=>a.id===ctx.hunt.firstId);
    if(first)call={...first,after:ctx.huntTime-ctx.hunt.alarm};
  }
  for(const a of ctx.warnings??[]){
    if(a.after>=12)continue;
    const range=hypot(a.x-eye.x,a.z-eye.z);
    if(range<d){d=range;call=a}
  }
  if(call){
    const angle=ctx.hunt?.46:1.7*sin(call.x*1.42+call.z);
    return {x:call.x+1.86*cos(angle),z:call.z-1.86*sin(angle),key:call.id,
      age:call.after-.64,angle,count:3,hidden:!ctx.hunt};
  }
}

// Integrate a short running start into sustained flight. Height follows
// a climbing arc, so the flock does not trace every bump in the ground.
export function flushedBird(ctx,patch,i,age=patch.age){
  const {bank,angle}=patch,side=i%2?1:-1;
  const t=max(0,age-i*.109-.041*sin(i*2.36));
  const phase=i*2.349,across=side*(.79+i*.56),along=.68*sin(phase);
  const x0=patch.x+across*sin(angle)+along*cos(angle);
  const z0=patch.z+across*cos(angle)-along*sin(angle);
  const base=ctx.height(x0,z0);
  const spread=(bank?.22:.74)+i*.087;
  const heading=angle-side*spread;
  const turn=side*.21*smooth((t-.36)/1.44);
  const flight=heading-turn;
  const run=(7.96+.59*sin(phase))*(t-.42*(1-exp(-t/.42)));
  const x=x0+run*cos(flight),z=z0-run*sin(flight);
  const y=max(ctx.height(x,z),patch.level??-Infinity);
  const stretch=smooth(t/.195);
  const beat=t*(18.4+.84*sin(phase))+1.21*sin(3.94*t)+.27*i;
  const rise=(bank?2.35:3.77)+.48*cos(phase);
  const lift=rise*(1-exp(-.81*t))+.51*t-.067*sin(beat)*stretch;
  // On an unscripted alarm the patch is only known when the call
  // arrives. Begin below the grass. On the bank the birds are in view
  // the whole time, picking at the soil and looking up before takeoff.
  const emergence=patch.hidden?smooth((age+.64)/.49):1;
  const pick=max(0,cos(phase+age*3.95))**4;
  const peck=(.24+.76*pick)*(1-smooth((age+.39-i*.1)/.34));
  const peak=max(.066*stretch,base+lift-y);
  const size=(.972+.073*sin(phase+2))*emergence*(1-smooth((age-9)/2.9));
  return {id:patch.key+'/flush/'+i,kind:'Cattle egret',x,y,z,angle:flight,peak,
    size,stretch,peck,watch:(1-stretch)*sin(phase+age*2.7),beat,u:.55*smooth(t/1.43),activity:stretch>.2?'flying':'feed'};
}
