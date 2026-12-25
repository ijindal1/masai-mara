// Distant view of surveyed tracks and drainage vegetation. Each texel
// is ten metres in the same grid as the near road network. Re-centre in
// whole texels. The fade is complete before a tile can leave the window.
import * as T from 'three';
import {standAt} from './low-groves.js';
import {roads,rivers,hollows} from './reserve.js';
const {max,min,floor,ceil,round,sqrt}=Math;
const deltas=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]];
const full=20480,jump=4800;
const layers=new Map();
export function valleyField(arrival,small){
  const size=small?1024:2048,scale=size/full,key=(arrival?'road':'region')+size;
  if(layers.has(key))return layers.get(key);
  const data=new Uint8Array(size*size*2);
  const field=new T.DataTexture(data,size,size,T.RGFormat);
  field.magFilter=T.LinearFilter;field.minFilter=T.LinearMipmapLinearFilter;
  field.generateMipmaps=true;field.anisotropy=4;
  const corner=new T.Vector2(Infinity,Infinity);
  const uniforms={survey:{value:field},surveyCorner:{value:corner}};
  function line(x,z,u,v,r,gain,c){
    x=(x-corner.x)*scale-.5;z=(z-corner.y)*scale-.5;
    u=(u-corner.x)*scale-.5;v=(v-corner.y)*scale-.5;
    const reach=r*scale+.665;
    const limit=reach*reach,inv=1/limit;
    const start=max(ceil(min(z,v)-reach),0),end=min(floor(max(z,v)+reach),size-1);
    const left=max(ceil(min(x,u)-reach),0),right=min(floor(max(x,u)+reach),size-1);
    if(left>right||start>end)return;
    const dx=u-x,dz=v-z,id=1/max(.00001,dx*dx+dz*dz);
    for(let j=start;j<=end;j++)for(let i=left;i<=right;i++){
      const t=min(1,max(0,((i-x)*dx+(j-z)*dz)*id));
      const a=i-x-t*dx,b=j-z-t*dz,d2=a*a+b*b;
      if(d2>=limit)continue;
      const p=2*(j*size+i)+c,f=1-d2*inv;
      data[p]=max(data[p],round(gain*f*f));
    }
  }
  function update(x,z){
    const u=round(x/jump)*jump-full/2,v=round(z/jump)*jump-full/2;
    if(corner.x===u&&corner.y===v)return;
    corner.set(u,v);data.fill(0);
    if(hollows){
      const i0=max(0,floor((u+72000)/60)-2),i1=min(1440,i0+ceil(full/60)+5);
      const j0=max(0,floor((v+39000)/60)-2),j1=min(1200,j0+ceil(full/60)+5);
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
        const q=hollows[j*1441+i];
        if(!q)continue;
        const [dx,dz]=deltas[q&7],a=(q>>3)/31;
        const px=i*60-72000,pz=j*60-39000;
        line(px,pz,px+dx*60,pz+dz*60,10+31*a,18+117*sqrt(a),1);
      }
    }
    for(const {points}of rivers)for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      line(a[0],a[1],b[0],b[1],58,255,1);
    }
    for(const way of roads)for(let i=1;i<way.length;i++){
      const a=way[i-1],b=way[i];
      line(a[0],a[1],b[0],b[1],4,232,0);
    }
    if(!arrival){
      // A thin footprint shares the channels used for dense dark growth.
      // Include one full extra grove beyond the usable edge.
      const spacing=small?144:120;
      const dab=(x,z,h,width)=>{
        const rad=h*width;
        line(x-.31*rad,z,x+.31*rad,z,rad*.64,242,1);
      };
      const lo=full*.5-7950,hi=full-lo;
      for(let j=floor((v+lo)/spacing);j<=ceil((v+hi)/spacing);j++)
        for(let i=floor((u+lo)/spacing);i<=ceil((u+hi)/spacing);i++)
          standAt(i,j,spacing,dab,true);
    }
    field.needsUpdate=true;
  }
  const patch={uniforms,update};
  layers.set(key,patch);
  return patch;
}
