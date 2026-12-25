// The camp is a designed walking layout. Coordinates are metres in the
// parked jeep's frame. The negative Z axis goes through reception.
export const stops={
  jeep:[-2.45,-.65], porch:[-2.03,-3.3], entry:[0,-6], welcome:[.38,-8.77], desk:[1.06,-12.57],
  lobby:[0,-20.4], garden:[.1,-24.4], junction:[0,-32],
  west:[-7,-33], terrace:[-15,-36], pool:[-26,-36], loungers:[-39,-39],
  parasols:[-40,-50], veranda:[-37,-56], tables:[-26,-56], isokon:[-26,-63],
  palms:[-15,-55], poolside:[-12,-46],
  lawn:[-1,-41],fire:[-2,-47], benches:[-6,-51], embers:[-2,-55], logs:[2,-51],
  east:[8,-33], lantern:[14,-37], bend:[22,-41], grove:[29,-46],
  trail:[35,-55], shade:[34,-65], turn:[37,-71], steps:[38,-81.1],
  deck:[38,-83.77], door:[38,-84.31], room:[38.38,-89.08],
  fifteen:[17,-52],sixteen:[46,-52],eighteen:[26,-81],nineteen:[47,-77]
};
export const tents=[
  [17,38,-90,0],[15,15,-61,.2],[16,55,-52,-Math.PI/2],
  [18,17,-81,Math.PI/2],[19,56,-77,-Math.PI/2],[20,-5,-82,.22]
];
export const paths=[
  ['jeep','porch','entry','welcome','desk','lobby','garden','junction'],
  ['junction','west','terrace','pool','loungers','parasols','veranda','tables','palms','poolside','terrace'],
  ['tables','isokon'],['junction','lawn','fire','benches','embers','logs','fire'],
  ['junction','east','lantern','bend','grove','trail','shade','turn','steps','deck','door','room'],
  ['bend','fifteen'],['trail','sixteen'],['steps','eighteen'],['steps','nineteen']
];
export const links=paths.flatMap(path=>path.slice(1).map((b,i)=>{
  const a=path[i],[x,z]=stops[a],[u,v]=stops[b],dx=u-x,dz=v-z;
  return {a,b,x,z,u,v,dx,dz,len:Math.hypot(dx,dz)};
}));
export function foot(edge,x,z){
  const {dx,dz,len}=edge;
  const t=Math.max(0,Math.min(1,((x-edge.x)*dx+(z-edge.z)*dz)/(len*len)));
  const u=edge.x+t*dx,v=edge.z+t*dz;
  return {x:u,z:v,d:Math.hypot(x-u,z-v),t};
}
export function gardenSpace(x,z){
  if(z>=-7.6&&Math.abs(x)<9)return false;
  if(z>=-21&&z<=-5&&Math.abs(x)<10)return false;
  if(x<=-11.8&&x>=-44&&z>=-70&&z<=-28)return false;
  if(Math.hypot(x+2,z+51)<7.2)return false;
  if(tents.some(([,a,b,rot])=>Math.abs((x-a)*Math.cos(rot)-(z-b)*Math.sin(rot))<7.2&&Math.abs((x-a)*Math.sin(rot)+(z-b)*Math.cos(rot))<8.8))return false;
  for(const {x:a,z:b,dx,dz,len} of links){
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(len*len)));
    if((x-a-t*dx)**2+(z-b-t*dz)**2<5.29)return false;
  }
  return true;
}
