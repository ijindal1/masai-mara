// Contemporary OpenStreetMap data in projected metres. This is not a land
// survey. We use these areas for orientation and to verify a fictional drive.
import data from './conservancies.json' with {type:'json'};

export const areas=data.map(area=>{
  const vertices=area.rings.flat();
  const x=vertices.map(p=>p[0]),z=vertices.map(p=>p[1]);
  return {...area,box:[Math.min(...x),Math.min(...z),Math.max(...x),Math.max(...z)]};
});
export function inRing(x,z,ring){
  let inside=false;
  for(let j=ring.length-1,i=0;i<ring.length;j=i++){
    const [u,v]=ring[i],[a,b]=ring[j];
    if((v>z)!==(b>z)&&x<u+(a-u)*(z-v)/(b-v))inside=!inside;
  }
  return inside;
}
export function conservancyAt(x,z){
  for(const a of areas){
    const [u,v,p,q]=a.box;
    if(x>=u&&x<=p&&z>=v&&z<=q&&a.rings.some(ring=>inRing(x,z,ring)))return a.name;
  }
  return '';
}
