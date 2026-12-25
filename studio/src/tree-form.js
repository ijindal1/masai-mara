// A full local tree is built once for a family. Keep the centre lines
// of its branches and the positions of its actual leaf sprays. Smaller
// models retain the same forks and gaps, as seen from any side.
import {Box3,Vector3} from 'three';
const {min,max,cos,sin,sqrt,hypot,PI}=Math;
const tau=2*PI;

function cluster(ends){
  const bound=new Box3(),centre=new Vector3();
  let area=0;
  for(const tip of ends){
    bound.expandByPoint(tip.p);
    centre.addScaledVector(tip.p,tip.w);
    area+=tip.w;
  }
  centre.multiplyScalar(1/area);
  const span=bound.getSize(new Vector3());
  const width=max(span.x,span.z),height=span.y*1.47;
  const axis=height>width?'y':span.x>=span.z?'x':'z';
  const split=max(width,height)*sqrt(area);
  return {centre,span,axis,split,ends,area};
}
function crowns(ends,count){
  const result=[cluster(ends.slice())];
  while(result.length<count){
    result.sort((a,b)=>b.split-a.split);
    const {axis,ends}=result.shift();
    ends.sort((a,b)=>a.p[axis]-b.p[axis]);
    const i=ends.length>>1;
    if(!i){result.push(cluster(ends));break}
    result.push(cluster(ends.slice(0,i)),cluster(ends.slice(i)));
  }
  return result;
}
export function treeForm(){
  const stems=[],foliage=[];
  function branch(line,radii,f0,f1){
    if(radii[0]<.019||f1===0)return;
    const length=line[0].distanceTo(line.at(-1));
    if(length<.38)return;
    const score=sqrt(length)*radii[0];
    stems.push({line,radii,f0,f1,score});
  }
  function leaf(start,tip,width,length){
    foliage.push({p:start.clone().lerp(tip,.59),w:width*length});
  }
  function reduce(rich,limb,fan,r){
    // Retain shared junctions before removing extra bends. The twigs
    // disappear into the crown where their width is under one pixel.
    const chosen=stems.slice().sort((a,b)=>b.score-a.score).slice(0,rich?69:18);
    const joints=new Set(chosen.map(p=>p.line[0]));
    for(const {line,radii,f0,f1} of chosen){
      const girth=radii[0],n=line.length-1;
      const thick=girth>.091;
      const path=[],size=[];
      for(let j=0;j<=n;j++){
        if(j&&j<n&&!joints.has(line[j])&&
          !(rich&&girth>.049)&&!((thick||rich)&&j===Math.round(n*.52)))continue;
        path.push(line[j]);
        size.push(radii[j]*(rich?1:1.075));
      }
      // Long bare forks are often silhouetted through a telephoto lens.
      // Retain the spline and taper on every such limb.
      limb(path,size,rich?(thick?7:girth>.046?6:4):thick?4:3,f0,f1);
    }
    if(rich){
      for(const {line,radii,f1} of chosen){
        const girth=radii[0];
        if(girth>.106||f1<.2)continue;
        const tip=line.at(-1),elbow=line.at(-2);
        const axis=Math.atan2(tip.z-elbow.z,tip.x-elbow.x);
        const pos=tip.clone().lerp(elbow,r(.07,.62));
        const yaw=axis+(r()<.51?-1:1)*r(.58,1.294);
        const run=r(.26,.78),rise=r(.19,.79);
        const end=pos.clone().add(new Vector3(cos(yaw)*run,rise,sin(yaw)*run));
        const mid=pos.clone().lerp(end,.43);
        mid.x+=r(-.16,.18);mid.z+=r(-.09,.126);
        mid.y-=r(-.047,.141);
        limb([pos,mid,end],[girth*.361,.013,.0027],3,f1*.88,.7);
        if(r()<.82){
          fan(end,yaw,r(.31,1.07),r(.39,.986),r(.05,1.05),r(.868,1.32),.73);
          fan(mid,yaw+2.2,r(.39,.661),r(.29,.79),r(-.21,.73),r(.64,.95),.66);
        }
      }
    }
    const groups=crowns(foliage,rich?42:12);
    let a=r(0,tau);
    for(const {centre,span,area} of groups){
      const d=max(.61,.52*hypot(span.x,span.z));
      const rad=min(rich?2.83:3.6,max(rich?.73:1.18,d+.511));
      const height=max(.64,span.y*.61+.277);
      const count=rich?6:4;
      for(let j=0;j<count;j++){
        const angle=a+j*tau/count+r(-.41,.41);
        const lift=r(-.352,.53)+(j===0?.48:0);
        const run=rad*r(.71,1.075);
        const ext=height*lift;
        const p=centre.clone();
        p.y+=r(-.51,.13)*height;
        p.x-=.183*run*cos(angle);
        p.z-=.183*run*sin(angle);
        const gain=min(1,max(.74,sqrt(area)*.24));
        const shade=gain*(.817+.243*r()+.072*lift);
        fan(p,angle,rad*r(1.061,1.694),hypot(run,ext),Math.atan2(ext,run),shade,.77);
      }
      a+=2.4;
    }
  }
  return {branch,leaf,reduce};
}
