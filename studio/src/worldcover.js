// ESA WorldCover 10 m 2021 v200. Each 30 m game cell summarises nine
// categorical samples. It is a density estimate, never the position of a
// particular tree. The highest bits distinguish water and modified land.
import route from './road.json' with {type:'json'};
const {east,north}=route;
export function densityAt(x,z){return woody(x*north-z*east,x*east+z*north)}
let values;
export const coverSnapshot=()=>values?.buffer;
export const installCover=buffer=>{values=buffer&&new Uint8Array(buffer)};
export function cover(x,z){
  if(!values)return 0;
  const col=Math.floor((x+72000)/30),row=Math.floor((z+39000)/30);
  if(col<0||col>=2880||row<0||row>=2400)return 0;
  return values[row*2880+col];
}
export function woody(x,z){
  const v=cover(x,z);
  return (v&7)/7+((v>>3)&3)*.146;
}
export function standDensity(x,z,r=45){
  return (4*woody(x,z)+woody(x+r,z)+woody(x-r,z)+woody(x,z+r)+woody(x,z-r))*.125;
}
export function coverName(x,z){
  const v=cover(x,z),back=v>>5;
  if(back===5)return 'Open water';
  if(back===4)return 'Wetland';
  if(back===3)return 'Settlement';
  if(back===2)return 'Cropland';
  if(back===1)return 'Bare ground';
  if((v&7)>2)return 'Tree cover';
  if((v&24)>8)return 'Shrubland';
  return standDensity(x,z)>.23?'Wooded grassland':'Grassland';
}
