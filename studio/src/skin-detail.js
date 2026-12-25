// Lay small contours against a curved, skinned surface in the bind
// pose. Each patch supplies its normal and an outward relief profile.
// Work once per topology. No depth readback or per-frame mesh update.
export function contour(m,start,origin,normal,extent,relief){
  const skip=m.muscles.reduce((sum,q)=>sum+q.end-q.v,0);
  (m.contours??=[]).push({first:start-skip,last:m.pos.length/3-skip,origin,normal,extent,relief});
}
export function fitContours(m,base,triangles){
  const {pos}=m;
  const {abs,max}=Math;
  for(const {first,last,origin,normal,extent,relief} of m.contours){
    const {x,y,z}=normal;
    const n=pos.length/3-base,points=new Float32Array(n*3);
    const tick=1/Math.hypot(z,x),u=z*tick,w=-x*tick;
    // Two orthogonal axes on the tangent plane.
    function project(i){
      const j=i*3,a=pos[j]-origin.x,b=pos[j+1]-origin.y,c=pos[j+2]-origin.z;
      return [a*u+c*w,a*y*w+b*(z*u-x*w)-c*y*u,a*x+b*y+c*z];
    }
    for(let i=0;i<n;i++)points.set(project(base+i),3*i);
    const faces=[];
    for(let k=0;k<triangles.length;k+=3){
      const i=triangles[k]*3;
      const a=points[i],b=points[i+1],c=points[i+2];
      if(abs(a)>extent||abs(b)>extent||abs(c)>extent)continue;
      const j=triangles[k+1]*3,l=triangles[k+2]*3;
      const s=points[j]-a,t=points[l]-a,g=points[j+1]-b,h=points[l+1]-b;
      const det=s*h-t*g;
      if(det<=1e-11)continue;
      faces.push({a,b,c,s,t,g,h,id:1/det,y:points[j+2]-c,z:points[l+2]-c});
    }
    for(let i=first;i<last;i++){
      const [a,b,d]=project(i);
      let top=-Infinity;
      for(const f of faces){
        const p=a-f.a,q=b-f.b;
        const s=(p*f.h-f.t*q)*f.id;
        if(s<0||s>1)continue;
        const t=(q*f.s-f.g*p)*f.id;
        if(t<0||s+t>1)continue;
        top=max(top,f.c+s*f.y+t*f.z);
      }
      if(!Number.isFinite(top))continue;
      const delta=top+relief(i-first,d)-d,j=i*3;
      pos[j]+=delta*x;pos[j+1]+=delta*y;pos[j+2]+=delta*z;
    }
  }
}
