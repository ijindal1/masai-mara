import {wildlifeView} from './replay-orbit.js';
import {clamp} from './reserve.js';
import {wrap} from './wheel.js';
const {sin,cos,atan2,hypot,max,min,tan,PI}=Math;

// Low, fixed lens looking down the male's path. Let the mane fill
// the opening frame and make room for his stride before he passes.
export function malePortrait(ctx,aspect,lion,time){
  const {entry}=ctx.log;
  const x=entry.x-25.52,z=entry.z+39.71;
  const eye={x,z,y:ctx.height(x,z)+.98};
  const t=clamp((time-1.31)/5.41,0,1),wide=t*t*(3-2*t);
  const lead=.842-.61*wide;
  const u=lion.x+cos(lion.angle)*lead,v=lion.z-sin(lion.angle)*lead;
  const d=hypot(u-x,v-z);
  const base=(56+max(0,1.55-aspect)*25)*PI/360;
  const height=max(1.194+1.08*wide,(1.446+1.935*wide)/aspect);
  return wildlifeView(ctx,eye,u,v,ctx.height(u,v)+.954-.293*wide-.43*lion.rest-.198*(1-lion.rising.lift),clamp(2*d*tan(base)/height,.57,18));
}

// Each clearing has a fixed wildlife camera. Open up before the
// runners accelerate, then stay with the lioness as they separate.
export function lionCamera(ctx,aspect,lion,prey,time){
  const {entry}=ctx.log,stand=entry.id==='stand';
  const ramp=(a,b)=>{
    const t=clamp((time-a)/(b-a),0,1);
    return t*t*(3-2*t);
  };
  const x=entry.x+(stand?-17:-2),z=entry.z+(stand?-32:-49);
  const wide=stand?ramp(1.34,5.48):ramp(1.53,4.78);
  const leave=stand?ramp(12.41,16.09):ramp(8.04,11.37);
  const both=wide*(1-leave);
  const eye={x,z,y:ctx.height(x,z)+(stand?1.52:1.25)+(stand?1.74:1.99)*both};
  const near=stand?leave:1-both;
  function sight(a,lead,height){
    const u=a.x+cos(a.angle)*lead,v=a.z-sin(a.angle)*lead;
    const d=hypot(u-x,v-z);
    return {yaw:atan2(u-x,z-v),d,pitch:atan2(ctx.height(u,v)+height-eye.y,d)};
  }
  const cat=sight(lion,.293*near,.675-.105*(lion.stalk||0));
  const herd=sight(prey,.147,.852);
  const spread=wrap(herd.yaw-cat.yaw);
  const weight=stand?1-wide+.5*both:.5*both;
  const angle=cat.yaw+spread*weight;
  const d=cat.d+(herd.d-cat.d)*weight;
  const tx=x+d*sin(angle),tz=z-d*cos(angle);
  const pitch=cat.pitch+weight*(herd.pitch-cat.pitch);
  // Use the projected angular separation. A runner coming towards the
  // lens can fill more of the view than its distance on the map suggests.
  const solo=(stand?5.21:3.67)-(stand?1.72:.24)*leave;
  const width=solo*(1-both)+both*(2*d*tan(min(1.13,hypot(spread,.052)*.5))
    +4.56*d/min(cat.d,herd.d));
  const height=2.19+both*(1.24+d*Math.abs(herd.pitch-cat.pitch));
  const base=(56+max(0,1.55-aspect)*25)*PI/360;
  // Round the transition between fitting the animals side by side and
  // keeping room above them. A hard switch jerks the lens when scrubbing.
  const span=width/aspect,margin=.24*min(height,span);
  const overlap=max(0,margin-Math.abs(height-span));
  let field=(max(height,span)+overlap*overlap/(4*margin))/d;
  if(!stand){
    // The two paths cross in projection. Hold the field of view through
    // the pass so the lens doesn't punch in and out as the runners align.
    const pass=ramp(5.19,6.36)*(1-ramp(8.09,9.31));
    const wideView=(.725-.085*ramp(6.45,8.02))/min(1.83,aspect);
    field+=(wideView-field)*pass;
  }
  const zoom=2*tan(base)/field;
  return wildlifeView(ctx,eye,tx,tz,eye.y+d*tan(pitch),clamp(zoom,.57,18));
}
