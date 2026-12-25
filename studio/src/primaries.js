import * as T from 'three';

// A cambered vane with an off-centre shaft. Each feather has its own
// bend and overlaps the next one at the base. The last primaries are
// narrower on their outer tip so light can pass between their fingers.
export function plume(part,from,to,colour,width,lift=.006,slot=0){
  const [x,y,z]=from,dx=to[0]-x,dy=to[1]-y,dz=to[2]-z;
  const span=Math.hypot(dx,dz),vx=-dz/span,vz=dx/span;
  const g=new T.BufferGeometry(),p=[],uv=[],ids=[];
  const sections=[0,.21,.45,.62,.78,.91,.986,1];
  let j=0;
  for(const t of sections){
    const curve=Math.sin(Math.PI*t);
    const w=width*(.34+.66*Math.min(1,t*3.6))*Math.sqrt(Math.max(.001,1-t**9))*(1-slot*T.MathUtils.smoothstep(t,.45,.81));
    for(let i=-1;i<=1;i++){
      const edge=i<0?-.84:i>0?1.1:0;
      const side=w*edge+width*curve*.22;
      p.push(x+t*dx+side*vx,y+t*dy+lift*curve+width*(.21*edge-.18*edge*edge)*curve,z+t*dz+side*vz);
      uv.push(i*.5+.5,t);
      if(i<1&&t>0)ids.push(j-3,j-2,j,j,j-2,j+1);
      j++;
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(ids);g.computeVertexNormals();
  const tint=new T.Color(colour);
  part.add(g,(u,v,w)=>{
    const edge=((u-x)*vx+(w-z)*vz)/width;
    const k=(u-x)*dx+(w-z)*dz;
    return tint.clone().multiplyScalar((.63+.37*k/(span*span))*(1.04-.091*Math.abs(edge)));
  });
}
