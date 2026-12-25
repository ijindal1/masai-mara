// The published site pin stays in the map extract. A short private drive
// connects the surveyed junction to the designed visitor forecourt. No
// motor connection is added into the garden or along the footpaths.
export const driveIn=[[-2074,849],[-2082,862]];
const [[x0,z0],[x,z]]=driveIn;
export const drop={x,z,angle:Math.atan2(x0-x,z0-z)};
const c=Math.cos(drop.angle),s=Math.sin(drop.angle);
export const localCamp=(u,v)=>({x:(u-x)*c-(v-z)*s,z:(u-x)*s+(v-z)*c});
export const globalCamp=(u,v)=>({x:x+u*c+v*s,z:z-u*s+v*c});
export const grounds=(u,v)=>Math.max(-60-u,u-70,-110-v,v-5);
export function campEdge(x,z){
  const p=localCamp(x,z);
  return Math.min(grounds(p.x,p.z),Math.hypot(p.x,p.z)-10.5);
}
export const onEstate=(u,v)=>Math.abs(u-x)<150&&Math.abs(v-z)<150;
export function campLevel(raw,u,v,level){
  const p=localCamp(u,v);
  const d=Math.min(grounds(p.x,p.z),Math.hypot(p.x,p.z)-10.5);
  if(d<=0)return level;
  const q=Math.min(1,d/32);
  return level+(raw-level)*q*q*(3-2*q);
}
