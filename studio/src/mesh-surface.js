import {BufferAttribute,Sphere} from 'three';

// The reserve streams hundreds of small indexed meshes. These generators
// always emit packed xyz floats without groups, morphs or interleaving.
// Work on the arrays directly, using the same area weighting and AABB
// centre as BufferGeometry. Finish culling bounds before the first draw.
export function finishSurface(geometry){
  const p=geometry.attributes.position.array,triangles=geometry.index.array;
  let normal=geometry.attributes.normal;
  if(normal)normal.array.fill(0);
  else{
    normal=new BufferAttribute(new Float32Array(p.length),3);
    geometry.setAttribute('normal',normal);
  }
  const n=normal.array;
  for(let i=0;i<triangles.length;i+=3){
    const a=3*triangles[i],b=3*triangles[i+1],c=3*triangles[i+2];
    const u=p[c]-p[b],v=p[c+1]-p[b+1],w=p[c+2]-p[b+2];
    const r=p[a]-p[b],s=p[a+1]-p[b+1],t=p[a+2]-p[b+2];
    const x=v*t-w*s,y=w*r-u*t,z=u*s-v*r;
    n[a]+=x;n[a+1]+=y;n[a+2]+=z;
    n[b]+=x;n[b+1]+=y;n[b+2]+=z;
    n[c]+=x;n[c+1]+=y;n[c+2]+=z;
  }
  let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
  for(let i=0;i<p.length;i+=3){
    const x=n[i],y=n[i+1],z=n[i+2];
    const scale=1/(Math.sqrt(x*x+y*y+z*z)||1);
    n[i]=x*scale;n[i+1]=y*scale;n[i+2]=z*scale;
    x0=Math.min(x0,p[i]);y0=Math.min(y0,p[i+1]);z0=Math.min(z0,p[i+2]);
    x1=Math.max(x1,p[i]);y1=Math.max(y1,p[i+1]);z1=Math.max(z1,p[i+2]);
  }
  normal.needsUpdate=true;
  const sphere=geometry.boundingSphere??=new Sphere();
  if(p.length)sphere.center.set((x0+x1)*.5,(y0+y1)*.5,(z0+z1)*.5);
  else sphere.center.set(0,0,0);
  const center=sphere.center;
  let radiusSq=0;
  for(let i=0;i<p.length;i+=3){
    const x=p[i]-center.x,y=p[i+1]-center.y,z=p[i+2]-center.z;
    radiusSq=Math.max(radiusSq,x*x+y*y+z*z);
  }
  sphere.radius=Math.sqrt(radiusSq);
}
