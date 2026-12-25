import * as T from 'three';
import {height,nearest} from './route.js';
import {distantTrack} from './track-lod.js';
import {wheelRelief,splitTrack} from './spoor-ground.js';

// A continuous strip of detailed tiles around the mapped roads. Adjacent
// coarse tiles share the same perimeter heights to avoid horizon cracks.
export function incised(x,z,q){
  return height(x,z,q)+wheelRelief(q.s,q.side);
}
function detail(x,z){
  const q=nearest(x,z);
  return {y:incised(x,z,q),s:q.s,d:Math.min(24,q.dist),side:clampSide(q.side),branch:Math.min(24,q.branch)};
}
export function surfaceTiles(){
  const size=96,coarse=8, tiles=[];
  const fine=new Set();
  for(let z=-1872;z<240;z+=16)for(let x=-192;x<2112;x+=16){
    const r=nearest(x,z);
    if(Math.min(r.dist,r.branch)>17)continue;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
      fine.add((Math.floor(x/size)+i)*100+Math.floor(z/size)+j);
  }
  for(let i=-10;i<=25;i++)for(let j=-28;j<=9;j++){
    const id=i*100+j,step=fine.has(id)?(4/3):coarse, n=size/step;
    const u=i*size,v=j*size;
    const g=new T.PlaneGeometry(1,1,n,n),r=new Float32Array((n+1)**2*4);
    // The two resolutions share vertices every 8 m. Sample at 8 m on
    // the low-res side of a boundary, blending the remaining heights.
    const edgeX=(a,b)=>{
      const lo=Math.floor(a/coarse)*coarse,f=(a-lo)/coarse;
      return height(lo,b)*(1-f)+height(lo+coarse,b)*f;
    };
    const edgeZ=(a,b)=>{
      const lo=Math.floor(b/coarse)*coarse,f=(b-lo)/coarse;
      return height(a,lo)*(1-f)+height(a,lo+coarse)*f;
    };
    let k=0;
    for(let iz=0;iz<=n;iz++)for(let ix=0;ix<=n;ix++){
      const x=u+ix*step,z=v+iz*step,q=nearest(x,z);
      let y=incised(x,z,q);
      if(step!==coarse){
        if((!ix&&!fine.has(id-100))||(ix===n&&!fine.has(id+100)))y=edgeZ(x,z);
        if((!iz&&!fine.has(id-1))||(iz===n&&!fine.has(id+1)))y=edgeX(x,z);
      }
      g.attributes.position.setXYZ(k,x,y,z);
      g.attributes.uv.setXY(k,x/4,z/4);
      r[k*4]=q.s;r[k*4+1]=Math.min(24,q.dist);r[k*4+2]=clampSide(q.side);r[k*4+3]=Math.min(24,q.branch);
      k++;
    }
    g.setAttribute('routeData',new T.BufferAttribute(r,4));
    if(step!==coarse)splitTrack(g,n,detail);
    g.computeVertexNormals();
    const attrs=g.attributes;
    tiles.push({x:u+48,z:v+48,position:attrs.position.array,uv:attrs.uv.array,
      normal:attrs.normal.array,route:attrs.routeData.array,full:g.index.array,far:distantTrack(g,n)?.array});
  }
  return tiles;
}
const clampSide=x=>Math.max(-24,Math.min(24,x));

