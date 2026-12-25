import {Vector3} from 'three';
export const scalpCentre=.064,rings=20,sections=72;
const {cos,sin,acos,min,max}=Math;
function line(az,key){
  const a=acos(max(-1,min(1,cos(az))));
  const short=key==='naturalist'||key==='host'||key==='server';
  const angles=[[0,1.511],[.38,1.454],[.79,1.502],[1.064,1.675],[1.22,1.89],
    [1.381,1.718],[1.59,1.622],[1.84,1.743],[2.15,2.013],[2.73,2.136],[3.17,2.165]];
  const k=Math.max(1,angles.findIndex(([theta])=>theta>=a));
  const [start,at]=angles[k-1],[end,until]=angles[k];
  const t=(a-start)/(end-start);
  return at+(until-at)*t*t*(3-2*t)+(short?.037:0)+.023*sin(4.6*az);
}
export function dir(azage,v,key){
  const phi=line(azage,key)*v,bend=-.35;
  const z=cos(azage)*sin(phi),y=cos(phi);
  return new Vector3(sin(azage)*sin(phi),y*cos(bend)-z*sin(bend),z*cos(bend)+y*sin(bend));
}
