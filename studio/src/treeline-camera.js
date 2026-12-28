// One position for the whole sighting, including the moment the animal
// looks back. Pan and change focal length without moving the observer.
import {branches,localSpot,forkHeight} from './leopard.js';
import {wrap} from './wheel.js';
const {sin,cos,hypot,min,max,tan,atan2,PI}=Math;
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;

export function treelineCamera(ctx,aspect,a,b,sec){
  const ramp=(from,to)=>ease((sec-from)/(to-from));
  function frame(site,at,target,y,height,width,seat){
    const {x,z}=localSpot(site,at[0],at[1]);
    const eye={x,z,y:ctx.height(x,z)+seat};
    const dx=target.x-x,dz=z-target.z,dy=y-eye.y;
    const base=(56+max(0,1.55-aspect)*25)*PI/360;
    const zoom=2*hypot(dx,dz,dy)*tan(base)/max(height,width/aspect);
    return {eye,lift:1,yaw:wrap(ctx.driver.angle+atan2(dx,dz)),pitch:atan2(dy,hypot(dx,dz)),
      zoom:max(.68,min(22,zoom))};
  }
  if(ctx.log.entry.id==='giraffe'){
    // Keep both silhouettes against the sky while the smaller one
    // makes up the difference. A low camera lets the legs read clearly.
    const close=ramp(.8,4.7)*(1-ramp(10.9,15.6));
    const x=mix(a.x,b.x,.49)+.57*cos(a.angle),z=mix(a.z,b.z,.49)-.57*sin(a.angle);
    const y=.5*(ctx.height(a.x,a.z)+ctx.height(b.x,b.z))+2.14;
    const site={x:ctx.log.entry.x,z:ctx.log.entry.z,c:1,s:0};
    return frame(site,[6.3,-2.25],{x,z},y,7.95-1.53*close,13.71-.91*close,1.69);
  }
  if(a.kind==='Giraffe'){
    const {size,angle}=a;
    const tree=a.browse?.tree??{x:a.x,z:a.z,c:cos(angle),s:sin(angle),height:ctx.height(a.x,a.z)};
    const reach=ramp(.93,4.29),release=ramp(7.47,9.74),wide=ramp(11.42,14.71);
    const close=reach*(1-wide),look=release*(1-wide);
    const bite=tree.rest??{x:3.12,y:3.67};
    const x=mix(1.42,bite.x-.31,close)-1.43*look;
    const y=mix(2.36,bite.y+.05-.2*(a.browse?.pull||0),close)+.79*look;
    const height=(5.92-4.19*close-.49*look)*size;
    return frame(tree,[5.7,-10.3],localSpot(tree,x*size,-.24*look),tree.height+y*size,
      height,(5.86-3.73*close-.61*look)*size,1.65);
  }

  // The tip below the fork is visible before the eyes. Ease back as
  // the cat rises, leaving the landing in view throughout the jump.
  const tree=branches[a.tree],base=ctx.height(tree.x,tree.z),fork=base+forkHeight;
  const face=ramp(.71,4.26),rise=ramp(6.61,9.65),down=ramp(10.54,13.34),land=ramp(13.79,15.47);
  const tight=face*(1-rise);
  const focus=localSpot(tree,1.56+.81*face,.059);
  const lead=.33+.43*ramp(7.53,12.54)-.5*land;
  const target={x:mix(focus.x,a.x+cos(a.angle)*lead,rise),z:mix(focus.z,a.z-sin(a.angle)*lead,rise)};
  const y=mix(fork-.09+.47*face+.11*rise-1.67*down,ctx.height(a.x,a.z)+.49,land);
  return frame(tree,[7.85,7.25],target,y,1.73-1.09*tight+3.24*down-3.36*land,
    2.57-1.77*tight+1.02*down-1.56*land,1.57);
}
