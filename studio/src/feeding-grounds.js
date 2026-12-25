// Fine-scale resource patches in the same metre coordinates as the road
// survey. These are art-directed grazing grounds, not tracked animals.
// The first patches have wetter soil or dense browse. The last patches
// are outlying forage. Home ranges never ask for a player or destination.
import {waterDistance,dist} from './reserve.js';
const {cos,sin,hypot}=Math;
export const feedingGrounds=[
  {id:9050411,zone:'marsh',kind:'Elephant',min:3,max:6,water:3,
    // A shallow shelf at Musiara, then the water meadow behind it.
    patches:[[-30345,-23105],[-30307,-23102],[-30369,-23098],[-30315,-23070],[-30268,-23086],[-30323,-23026],[-30362,-22968]]},
  {id:9050551,zone:'savanna',kind:'Giraffe',min:2,max:4,water:3,
    patches:[[-5820,-1646],[-5825,-1686],[-5811,-1727],[-5850,-1776],[-5852,-1635],[-5884,-1696],[-5925,-1664],[-5940,-1617]]},
  {id:9050603,zone:'river',kind:'Elephant',min:2,max:4,water:2,
    patches:[[-10332,14647],[-10330,14682],[-10302,14624],[-10278,14675],[-10219,14652],[-10177,14712]]},
  {id:9050651,zone:'savanna',kind:'Zebra',min:4,max:8,water:2,
    patches:[[-22692,-20409],[-22666,-20437],[-22713,-20385],[-22626,-20422],[-22612,-20457],[-22538,-20426]]},
  {id:9050723,zone:'savanna',kind:'Giraffe',min:2,max:5,water:3,
    patches:[[-24935,-32453],[-24904,-32526],[-24972,-32388],[-24908,-32421],[-24869,-32511],[-24835,-32480],[-24792,-32416]]},
  {id:9050777,zone:'ridge',kind:'Elephant',min:2,max:4,water:2,
    // Follow a bench below the steeper eastern slope.
    patches:[[6013,4181],[5992,4210],[5972,4242],[5946,4187],[5952,4131],[5886,4158],[5835,4218]]},
  {id:9050831,zone:'savanna',kind:'Giraffe',min:1,max:3,water:2,
    patches:[[-21271,-9665],[-21320,-9668],[-21342,-9728],[-21225,-9748],[-21261,-9803],[-21166,-9792]]}
].map(p=>({...p,x:p.patches[0][0],z:p.patches[0][1]}));

// Reject candidates that would put a group inside a lodge or divide one
// family between opposite sides of a river. A trail can cross a road, but
// a resting patch must allow enough room for the entire family.
export function foragePlan(ctx,home,r,margin){
  const grass=[];
  function suitable(x,z){
    if(ctx.near(x,z,78)||waterDistance(x,z,0).d<margin+11)return false;
    const slope=hypot(ctx.terrain(x+8,z)-ctx.terrain(x-8,z),ctx.terrain(x,z+8)-ctx.terrain(x,z-8));
    return slope<(home.zone==='ridge'?3.05:1.94);
  }
  for(let i=0;i<home.patches.length;i++){
    const [u,v]=home.patches[i];
    for(let trial=0;trial<8;trial++){
      const angle=6.283*r(),d=(i<home.water&&home.zone==='marsh'?4:11)*r();
      const x=u+d*cos(angle),z=v+d*sin(angle);
      if(ctx.nearest(x,z,0).d<margin||!suitable(x,z))continue;
      const point={x,z,rich:i<home.water};
      if(grass.some(p=>{
        const length=dist(p,point);
        if(length<19)return true;
        for(let k=12;k<length;k+=12){
          if(!suitable(x+(p.x-x)*k/length,z+(p.z-z)*k/length))return true;
        }
      }))continue;
      grass.push(point);break;
    }
  }
  return grass;
}
