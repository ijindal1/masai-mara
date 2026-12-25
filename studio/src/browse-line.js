import {onTrail} from './migration-paths.js';
import {fromGate} from './entry.js';
// Sheltered shoots collect around a trunk. Taller spiny scrub grows in
// clumps along the drainage. These lists are in the local gate frame and
// feed both the self-drive and passenger vegetation systems.
let places;
export function gateBrush(){
  if(places)return places;
  let state=1322917;
  const r=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296;
  places=[];
  const {sin,cos,sqrt}=Math;
  const groups=[
    [.32,-87.41,1.61,11,3.05],[-1.67,-87.2,.83,5,2.41],[-3.84,-91.5,.51,3,3.1],
    [-11.83,-79.24,1.07,5,3.3],[-15.11,-86.17,.54,3,1.8],[-15.62,-121.4,1.15,5,3.8],
    [-7.51,-104,1.36,4,4.2],[-11.63,-123.3,1.41,4,6.24],[-23.36,-112.7,.91,3,2.97],
    [10.64,-83.22,.91,5,2.94],[13.02,-108.44,.81,5,3.4],[11.27,-116.3,1.47,8,4.8],
    [29.93,-108.6,1.25,11,6.74],[31.8,-113.55,1.3,6,4.73],[38.1,-91.2,1.7,5,2.7],
    [8.16,-127.15,1.54,6,3.51],[13.28,-142.5,3.29,11,6.86],[22.8,-145.7,.84,7,7.7],
    [11.23,-135.8,2.8,6,4.42],[-6.14,-151.41,3.71,6,6.9],[-3.12,-147,2.12,5,7.1],
    [1.3,-176.66,2.6,6,6.8],[2.51,-180,4.4,6,7.74],[28.81,-161,.936,4,5.5],
    [18.7,-79.2,.99,3,2.9],[33.4,-95.44,2.45,7,6.55],[49.87,-122.61,4.17,6,8.65],
    [46.2,-136.6,3.43,14,10.5],[67.17,-149.1,3.5,12,8.87],[52.7,-149.62,2.67,5,6.18]
  ];
  for(const [x,z,h,n,reach]of groups){
    const phase=r()*6.28,scale=.71+.63*r();
    for(let k=0;k<n;k++){
      const angle=phase+k*2.39997,d=sqrt(k/n),drift=(.36+.82*r())*reach*d;
      const u=x+drift*cos(angle),v=z+drift*sin(angle)*scale;
      if(onTrail(u,v))continue;
      places.push({x:u,z:v,place:fromGate(u,v),h:h*(1.17-d*.57)*(.68+.53*r()),seed:Math.floor(r()*1e8),rich:k<4});
    }
  }
  return places;
}
