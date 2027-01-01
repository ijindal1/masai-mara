import {wildlifeView} from './replay-orbit.js';
import {clamp} from './reserve.js';
const {hypot,max,tan,PI}=Math;

// Hold a low seat and tighten as the two meet. Keep their eyes
// together near the centre even in a narrow viewfinder.
export function youngCamera(ctx,aspect,a,b,sec){
  const ramp=(start,end)=>{
    const u=clamp((sec-start)/(end-start),0,1);
    return u*u*(3-2*u);
  };
  const cats=ctx.log.entry.id==='cubs';
  const near=cats?ramp(.8,6.04)*(1-ramp(15.12,18.47)):ramp(2.17,9.61)*(1-ramp(11.94,15.3));
  const {x:ox,z:oz}=ctx.log.nursery??a;
  const x=ox+(cats?.27:-9.76),z=oz+(cats?7.41:-9.88);
  const eye={x,z,y:ctx.height(x,z)+(cats?.794:1.406)};
  const focus=cats?.5+.075*near:.53;
  const tx=a.x+(b.x-a.x)*focus;
  const tz=a.z+(b.z-a.z)*focus+(cats?.023:-.42+.62*near);
  const target=ctx.height(tx,tz)+(cats?.401+.017*near-.075*ramp(11.36,14.21)*near:.904);
  const width=cats?5.17-2.54*near:7.67-3.635*near;
  const height=cats?2.18-.916*near:4.03-1.94*near;
  const d=hypot(tx-x,tz-z);
  const base=(56+max(0,1.55-aspect)*25)*PI/360;
  const zoom=2*d*tan(base)/max(height,width/aspect);
  return wildlifeView(ctx,eye,tx,tz,target,clamp(zoom,.57,13));
}
