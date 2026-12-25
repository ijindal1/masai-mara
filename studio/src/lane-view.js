// Project animal motion on the actual next stretch of road. A line
// continued from a turning car's bonnet can cross a whole grazing ground.
import {ahead} from './wheel.js';
import {throughBooth} from './entry.js';
const {min,max,cos,sin,hypot}=Math;
export function laneView(car,ctx,direction=1,tyres=false){
  let points;
  return animal=>{
    if(!points){
      points=[];
      let last=car;
      const turn=car.steer??0;
      for(let at=0;at<72;at+=6){
        const d=(at+6)*direction;
        const p=car.r?ahead(car.r,d):ctx?.ahead?.(d);
        if(!p)break;
        if(tyres){
          // Keep left. Allow a few metres for a driver crossing over to
          // the opposite rut. Tangents are in the vehicle's local frame.
          const lane=car.r?-1.23:-1.05+min(1.48,max(-.91,-turn*3))*(1-min(1,at/17));
          p.x+=lane*cos(p.angle);p.z-=lane*sin(p.angle);
          throughBooth(p);
        }
        const dx=p.x-last.x,dz=p.z-last.z,len=hypot(dx,dz);
        if(len<.1)break;
        points.push({x:last.x,z:last.z,u:dx/len,v:dz/len,len,at});
        last=p;
      }
    }
    let best=Infinity,near=null;
    for(const q of points){
      const dx=animal.x-q.x,dz=animal.z-q.z;
      const along=dx*q.u+dz*q.v,side=dz*q.u-dx*q.v;
      const past=along-min(q.len,max(0,along)),r=side*side+past*past;
      if(r>=best)continue;
      near=q;best=r;
    }
    if(!near)return null;
    const {x,z,u,v,at}=near,dx=animal.x-x,dz=animal.z-z;
    return {along:at+dx*u+dz*v,side:dz*u-dx*v,error:Math.sqrt(best),u,v};
  };
}
