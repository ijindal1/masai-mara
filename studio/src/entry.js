// One checkpoint in two coordinate systems. The transfer uses a local
// frame, facing -Z. On safari it is placed at the OSM node at Sekenani.
import {along} from './route.js';
import opening from './road.json' with {type:'json'};
const c=opening.north,s=-opening.east;
export const gateMinute=586;
export const thornFoot={x:1.316,z:-85.16};
export const entryAngle=Math.atan2(s,c);
export const fromGate=(x,z)=>({x:x*c+z*s,z:z*c-x*s});
export const toGate=(x,z)=>({x:x*c-z*s,z:x*s+z*c});
export const rangerPost={x:2.798,z:4.257};
export const rangerAt=fromGate(rangerPost.x,rangerPost.z);
export function approachAt(m){
  const {x,z,angle}=along(m);
  return {...fromGate(x,z),angle:angle+entryAngle,name:'Sekenani Gate',id:'view',type:'gate'};
}
// Both wheel paths go through the same two mapped junctions. Re-sample
// the worn line between them at 4 m for other drivers and verge planting.
// Binary fractions keep the endpoint keys exact in the adjacency index.
export function gateTrack(line){
  const [x,z]=line[0],last=line.at(-1);
  if(x!==-3||z!==6||last[0]!==-54||last[1]!==103)return line;
  const key=d=>Math.round(1024*d)/1024;
  const lane=[line[0]];
  for(let m=12;m<116;m+=4){
    const p=approachAt(m);lane.push([key(p.x),key(p.z)]);
  }
  return lane.concat([last]);
}
export function atRanger(p){
  if(Math.abs(p.x)>16||Math.abs(p.z)>16)return false;
  const q=toGate(p.x,p.z);
  return Math.abs(q.x)<3.6&&q.z>3.9&&q.z<14.25;
}
// A single booth is open. The jeep centres itself between the islands
// even under full lock or in reverse, and can choose lanes again outside.
export function throughBooth(p){
  if(Math.abs(p.x)>26||Math.abs(p.z)>26)return;
  const q=toGate(p.x,p.z);
  const d=Math.abs(q.z);
  if(d>25||Math.abs(q.x)>5.6)return;
  const f=Math.max(0,Math.min(1,(d-10)/15)),mix=f*f*(3-2*f);
  const k=entryAngle+(Math.cos(p.angle-entryAngle)<0?Math.PI:0);
  const a=p.angle-k;
  const bound=.09+1.28*mix+2.12*Math.max(0,(d-21)*.25);
  const pos=fromGate(Math.max(-bound,Math.min(bound,q.x)),q.z);
  p.x=pos.x;p.z=pos.z;
  const err=Math.atan2(Math.sin(a),Math.cos(a)),turn=.38*mix+.008;
  const angle=k+Math.max(-turn,Math.min(turn,err));
  p.angle=Math.atan2(Math.sin(angle),Math.cos(angle));
}
export function gateVerge(x,z){
  const q=toGate(x,z);
  const f=Math.max(0,Math.min(1,(-q.z-9.89)/18.51));
  return Math.min(Math.max(Math.abs(q.x-3.2)-6.65,Math.abs(q.z)-11),
    Math.max(Math.abs(q.x-6.4+5.5*f*f*(3-2*f))-2.85,Math.abs(q.z+2.7)-25.7),
    Math.max(Math.abs(q.x-3)-13.5,Math.abs(q.z)-5.2));
}
