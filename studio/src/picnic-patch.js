import {picnicTree} from './reserve.js';
const {sin}=Math;
export const table={x:picnicTree.x+2.3,z:picnicTree.z-11.05};
export const trees=[[-4.53,-3.96,10.15,.659,3.56],[4.5,-3.28,9.65,.61,.916],[-4.04,4.22,9.12,.603,2.2],[6.01,4.96,11.26,.631,1.32]];
export function inClearing(x,z){
  const u=x-table.x,f=z-table.z;
  if(u<-9||u>10||f<-8||f>10)return false;
  return u*u+f*f<31+3*sin(3*u+f)||trees.some(([a,b])=>(u-a)**2+(f-b)**2<3.72)||
    Math.abs(u+.23*f)<1.18&&f>0&&f<10||u>3.7&&u<8.6&&f>7;
}

