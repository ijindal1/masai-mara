import {Uint16BufferAttribute} from 'three';

// Keep the surveyed road, all junctions and every perimeter sample in
// distant terrain. Fan the adjoining cells into those samples so a change
// of resolution never opens a gap along a tile or a verge.
export function distantTrack(g,n){
  if(n%4||n<16)return;
  const samples=g.attributes.routeData;
  const index=(i,j)=>i+(n+1)*j;
  const stride=4,cells=n/stride;
  const fine=new Uint8Array(cells*cells);
  for(let j=0;j<cells;j++)for(let i=0;i<cells;i++){
    const k=index(i*stride+2,j*stride+2);
    if(samples.getY(k)<8.6||samples.getW(k)<6.52)fine[i+j*cells]=1;
  }
  const out=[];
  function square(a,b,h){
    const i=index(a,b),j=index(a,b+h);
    out.push(i,j,i+h,j,j+h,i+h);
  }
  const exact=(x,z)=>x<0||z<0||x>=cells||z>=cells||fine[x+z*cells]===1;
  for(let j=0;j<cells;j++)for(let i=0;i<cells;i++){
    const x=i*stride,z=j*stride;
    if(fine[i+j*cells]){
      for(let b=0;b<stride;b++)for(let a=0;a<stride;a++)square(x+a,z+b,1);
      continue;
    }
    const l=exact(i-1,j),r=exact(i+1,j),t=exact(i,j-1),b=exact(i,j+1);
    if(!l&&!r&&!t&&!b){square(x,z,stride);continue}
    const mid=index(x+2,z+2);
    function join(a,b,detailed){
      const count=detailed?stride:1,step=(b-a)/count;
      for(let j=0;j<count;j++)out.push(mid,a+j*step,a+(j+1)*step);
    }
    const nw=index(x,z),sw=index(x,z+stride),ne=nw+stride,se=sw+stride;
    join(nw,sw,l);join(sw,se,b);join(se,ne,r);join(ne,nw,t);
  }
  return new Uint16BufferAttribute(out,1);
}
