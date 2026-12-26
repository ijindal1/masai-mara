// A shot from the passenger seat, just past the gate. This little procession
// uses the same coat, gait, shadows and feet as the animals on the drive,
// but its clock belongs to the preview. It never moves the saved population.
import {Group} from 'three';
import {mammal,coat} from './wildlife.js';
import {landmarks} from './sightings.js';
import {restingPhase} from './pasture-loop.js';
import {along,height,timeAt} from './route.js';

const station=33;
const seat=along(station);
const tau=Math.PI*2;
export const crossingTime=timeAt(station);

// Metres forward and right of the jeep at the opening frame, then height
// scale, speed, angle off the cross-track, phase and coat variation.
const family=[
  [16.4,-5.35,.91,.81, .25,.23, 3.8],
  [ 8.8, 1.42,1.03,.94,.12,.58, 5.1],
  [11.2, 5.12,.71,.88, .05,.92,10.6],
  [12.9, 8.03,.97,1.04,-.09,.36,7.9]
];

export function titleCrossing(scene){
  const herd=new Group();
  herd.name='Giraffes at sundown';
  herd.visible=false;
  scene.add(herd);
  const material=coat('Giraffe');
  const marks=[];
  const walkers=family.map(([depth,right,size,speed,bearing,phase,seed])=>{
    const {mesh,mark,head,pose}=mammal('Giraffe',seed,material);
    mesh.scale.setScalar(size);
    herd.add(mesh);
    marks.push(...landmarks('Giraffe',mark,head));
    const angle=seat.angle+Math.PI-bearing;
    const c=Math.cos(angle),s=Math.sin(angle);
    const x0=seat.x+right*Math.cos(seat.angle)-depth*Math.sin(seat.angle);
    const z0=seat.z-right*Math.sin(seat.angle)-depth*Math.cos(seat.angle);
    const locate=d=>({x:x0+c*d,z:z0-s*d,c,s});
    const length=tau*size/2.72,from=-(2+phase)*length;
    const track={long:true,steps:12,length,from,size,locate};
    return age=>{
      const d=age*speed;
      track.progress=(d-from)/length;
      const {x,z}=track.at=locate(d);
      const span=.82*size;
      const f=height(x+span*c,z-span*s),b=height(x-span*c,z+span*s);
      mesh.position.set(x,(f+b)*.5-.009,z);
      mesh.rotation.set(0,angle,Math.atan2(f-b,2*span),'YXZ');
      const glance=.24*Math.sin(.79*age+seed)+.18;
      pose(age,.037,1,tau*(restingPhase(true)+track.progress),glance,0,0,{track},height);
    };
  });
  return (age,targets)=>{
    herd.visible=age!=null;
    if(!herd.visible)return;
    for(const step of walkers)step(age);
    targets.push(...marks);
  };
}
