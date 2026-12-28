import {wrap} from './wheel.js';
import {clamp} from './reserve.js';
const {atan2,hypot,max,tan,PI}=Math;

// Watch from a fixed, low hide. Tighten only after both subjects have
// stopped. The eyes stay close to mid-frame on a narrow viewfinder.
export function youngCamera(ctx,aspect,a,b,sec){
  const ramp=(start,end)=>{
    const u=clamp((sec-start)/(end-start),0,1);
    return u*u*(3-2*u);
  };
  const cats=ctx.log.entry.id==='cubs';
  const near=cats?ramp(.8,6.04)*(1-ramp(10.8,16.9)):ramp(4.77,9.68)*(1-ramp(12.36,15));
  const {x:ox,z:oz}=ctx.log.nursery??a;
  const x=ox+(cats?-.89:-9.16),z=oz+(cats?5.7:-7.64);
  const eye={x,z,y:ctx.height(x,z)+(cats?.74:1.21)};
  const focus=cats?.5+.075*near:.53;
  const tx=a.x+(b.x-a.x)*focus;
  const tz=a.z+(b.z-a.z)*focus+(cats?.023:-.42+.62*near);
  const target=ctx.height(tx,tz)+(cats?.407+.046*near:.904);
  const width=cats?5.61-3.04*near:9.01-4.65*near;
  const height=cats?2.67-1.22*near:4.68-2.27*near;
  const d=hypot(tx-x,tz-z);
  const base=(56+max(0,1.55-aspect)*25)*PI/360;
  const zoom=2*d*tan(base)/max(height,width/aspect);
  return {eye,yaw:wrap(ctx.driver.angle+atan2(tx-x,z-tz)),pitch:atan2(target-eye.y,d),
    zoom:clamp(zoom,.57,8),lift:1};
}
