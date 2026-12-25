// A shallow seasonal pool beside the Musiara track. The road, elevation
// samples and named stop come from the reserve. The shape of the reeds
// and the outline of this particular pan are art direction.
import {places,tracks,clamp} from './reserve.js';
const {sin,cos,hypot,abs,atan2}=Math;
const post=places.find(p=>p.id==='wild2');
function bearing(){
  for(const line of tracks){
    const i=line.findIndex(([x,z])=>x===post.x&&z===post.z);
    if(i<0)continue;
    const a=line[Math.max(0,i-1)],b=line[Math.min(i+1,line.length-1)];
    // The road crosses this small depression almost east to west.
    return atan2(abs(a[0]-b[0]),(a[0]>b[0]?1:-1)*(a[1]-b[1]));
  }
  return Math.PI*.5;
}
const angle=bearing(),s=sin(angle),c=cos(angle);
const centre=f=>-23.7-.00282*(f-15)**2+1.64*sin((f-14)*.112)+.72*cos(f*.142);
const xy=f=>[post.x+centre(f)*c-f*s,post.z-centre(f)*s-f*c];
const mix=t=>t*t*(3-2*t);
const rim=Array.from({length:29},(_,i)=>xy(i*5-56));
export function poolAtMusiara(surface){
  const [x,z]=xy(14);
  const level=surface(x,z)-.11;
  // Blend the slope to water level only in the depression, leaving the
  // neighbouring track and the far contours at the sampled elevations.
  function floor(u,v,y){
    const dx=u-post.x,dz=v-post.z;
    if(abs(dx)>110||abs(dz)>90)return y;
    const f=-dx*s-dz*c,k=dx*c-dz*s;
    if(k>-4)return y;
    const h=hypot((f-14)/70,(k-centre(f))/12.56);
    if(h>1.72)return y;
    const shore=mix(clamp((h-.76)/.48,0,1));
    const bed=level-.285+shore*(.47+.061*sin(.68*f)+.037*cos(1.25*k+.24*f));
    const w=1-mix(clamp((h-1.07)/.65,0,1));
    return y+(bed-y)*w;
  }
  return {x,z,level,rim,floor,angle};
}
