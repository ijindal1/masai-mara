import {bytes} from './inline-bytes.js';
import data from './road.json' with {type:'json'};

// Distances are measured from the gate along the OSM line. Keep one clock for
// the wheels, field guide, audio and animated encounters, even when seeking.
export const CAMP=data.path.at(-1)[0], TURNOFF=data.path[41][0], HERD=680, START=-23;
const cruise=15/3.6;
const speeds=[
  [START,cruise],[10,cruise],[35,4.365],[58,4.62],[103,6],[128,5],[245,8],[480,9.5],
  [620,6],[664,3.8],[712,3.8],[790,7.8],[1040,10],[1240,8],[1320,4.7],[1368,4.7],
  [1490,9],[1720,8],[TURNOFF,4.2],[1850,6.3],[1940,4.4],[1970,4.4],
  [2100,7.2],[2220,6.8],[2305,4.6],[2390,5.9],[2450,4.5],[2487,2.8],[2499,2.4],[CAMP,0]
];
let duration=0;
const legs=speeds.slice(1).map(([end,v1],i)=>{
  const [s,v]=speeds[i],t=duration,dt=2*(end-s)/(v1+v);
  duration+=dt;
  return {t,s,v,end,until:duration,a:(v1-v)/dt};
});
export const DURATION=duration;
export function journey(t){
  if(t>=duration)return {metres:CAMP,speed:0};
  const l=legs.find(k=>t<k.until),dt=Math.max(0,t-l.t);
  return {metres:l.s+dt*(l.v+.5*dt*l.a),speed:l.v+dt*l.a};
}
export function timeAt(s){
  if(s>=CAMP)return DURATION;
  const l=legs.find(k=>s<k.end),d=Math.max(0,s-l.s);
  return l.t+2*d/(l.v+Math.sqrt(Math.max(0,l.v*l.v+2*l.a*d)));
}
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
function blend(lo,hi,val){
  const k=clamp((val-lo)/(hi-lo),0,1);
  return k*k*(3-2*k);
}
const {east,north,top,west,cell,w,h}=data;
const raw=new DataView(bytes(data.grid).buffer);
const heights=new Float32Array(w*h);
for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
  // Smooth the 30m surface model to keep canopy and buildings out of the road grade.
  let v=0;
  for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++)
    v+=raw.getUint16(2*((j+b)*w+i+a),true)*(a?1:2)*(b?1:2);
  heights[j*w+i]=v/160;
}
function surface(x,z){
  const u=clamp((x*north-z*east-west)/cell,1,w-2.001);
  const v=clamp((top+x*east+z*north)/cell,1,h-2.001);
  const a=u|0,b=v|0,k=b*w+a,fx=u-a,fz=v-b;
  return (1-fz)*(heights[k]*(1-fx)+heights[k+1]*fx)+fz*(heights[k+w]*(1-fx)+heights[k+w+1]*fx);
}
const zero=surface(0,0),[,cx,cz]=data.path.at(-1),lastY=surface(cx,cz)-zero;
// Level only the managed area behind the drop-off. The road approaching
// from the north retains its original elevation profile.
const [,prevX,prevZ]=data.path.at(-2),heading=Math.atan2(prevX-cx,prevZ-cz);
const co=Math.cos(heading),si=Math.sin(heading);
export function campPoint(x,z){
  return {x:co*(x-cx)-si*(z-cz),z:si*(x-cx)+co*(z-cz)};
}
function campBlend(x,z){
  if(Math.abs(x-cx)>162||Math.abs(z-cz)>162)return 1;
  const p=campPoint(x,z);
  return blend(0,34,Math.max(-60-p.x,p.x-70,-110-p.z,p.z-3));
}
function relief(x,z,arrival=Math.hypot(x,z),court=Math.hypot(x-cx,z-cz),open=campBlend(x,z)){
  const gate=blend(23,60,arrival);
  const end=blend(51,91,court)*open;
  return (surface(x,z)-zero)*gate*end+lastY*(1-end);
}
// Ease steering through the surveyed corners without changing any distance
// cues. Extend the endpoints for verge planting and the area before the gate.
const path=[[-150,0,150],...data.path];
function linear(s){
  let j=1;
  while(j<path.length-1&&s>path[j][0])j++;
  const [a,x,z]=path[j-1],[b,u,v]=path[j],f=(s-a)/(b-a);
  return [x+f*(u-x),z+f*(v-z)];
}
const first=-150,last=Math.ceil(CAMP)+150;
const road=[];
for(let s=first;s<=last;s++){
  let x=0,z=0,n=0;
  const radius=s>2460?7:11;
  for(let j=-radius;j<=radius;j++){
    const weight=radius+1-Math.abs(j),[a,b]=linear(s+j);
    n+=weight;x+=a*weight;z+=b*weight;
  }
  x/=n;z/=n;
  // The survey line has no sample of the worn tyre path near the gate.
  // Give the opening a slight S bend, with zero slope at the joins.
  if(s>39&&s<128){
    const u=s<79?(s-39)/40:(116.25-s)/37.25;
    x+=5.956*blend(0,1,u)-.56*blend(91,116,s)*(1-blend(117,128,s));
  }
  // Outside Sekenani the long surveyed segment runs from (0.51,3.12)
  // to (2.36,171.72) in gate coordinates. Blend the worn line into it
  // behind the jeep. Leave the movement through the booth unchanged.
  if(s< -24)x+=(.476-.01097*s+.487*Math.sin((s+24)*.063))*blend(24,61,-s);
  road.push({x,z,y:relief(x,z)});
}
for(let i=0;i<road.length;i++){
  const a=road[Math.max(0,i-3)],b=road[Math.min(road.length-1,i+3)];
  road[i].angle=Math.atan2(a.x-b.x,a.z-b.z);
  road[i].grade=Math.atan2(b.y-a.y,Math.hypot(a.x-b.x,a.z-b.z));
}
export function along(s,offset=0){
  const pos=clamp(s-first,0,road.length-1.0001),i=pos|0,f=pos-i;
  const a=road[i],b=road[i+1],angle=a.angle+(b.angle-a.angle)*f;
  const x=a.x+(b.x-a.x)*f+offset*Math.cos(angle);
  const z=a.z+(b.z-a.z)*f-offset*Math.sin(angle);
  return {x,z,angle,grade:a.grade+(b.grade-a.grade)*f,y:offset?height(x,z):a.y+(b.y-a.y)*f};
}

// Spatial index of road segments. A single source of truth for grass, gravel,
// tyre marks, tree exclusions and both visible roads at each junction.
const bins=new Map(),size=32,key=(i,j)=>i+j*16384;
function insert(x,z,u,v,s,span){
  const dx=u-x,dz=v-z;
  if(dx*dx+dz*dz<.00001)return;
  const seg={x,z,dx,dz,s,span,inv:1/(dx*dx+dz*dz)};
  for(let i=Math.floor((Math.min(x,u)-37)/size);i<=Math.floor((Math.max(x,u)+37)/size);i++)
    for(let j=Math.floor((Math.min(z,v)-37)/size);j<=Math.floor((Math.max(z,v)+37)/size);j++){
      const id=key(i,j);
      if(!bins.has(id))bins.set(id,[]);
      bins.get(id).push(seg);
    }
}
for(let i=0;i<road.length-4&&i+first<CAMP+18;i+=4){
  const a=road[i],b=road[i+4];
  insert(a.x,a.z,b.x,b.z,i+first,4);
}
for(const list of data.branches)for(let i=1;i<list.length;i++)
  insert(...list[i-1],...list[i],0,0);
export function nearest(x,z){
  const segments=bins.get(key(Math.floor(x/size),Math.floor(z/size)));
  let d2=1e8,b2=1e8,s=0,sign=1;
  if(segments)for(const p of segments){
    const rx=x-p.x,rz=z-p.z,f=clamp((rx*p.dx+rz*p.dz)*p.inv,0,1);
    const r=(rx-f*p.dx)**2+(rz-f*p.dz)**2;
    if(!p.span)b2=Math.min(b2,r);
    else if(r<d2){
      d2=r;s=p.s+f*p.span;sign=p.dx*rz-p.dz*rx<0?-1:1;
    }
  }
  const dist=Math.sqrt(d2);
  return {s,dist,side:sign*dist,branch:Math.sqrt(b2)};
}
// Irregular hummocks at three spatial scales. A grid of sines is
// especially conspicuous when the dawn light grazes the meadow.
const eddies=new Float32Array(256*256);
for(let i=0,r=458245;i<eddies.length;i++){
  r=(Math.imul(1664525,r)+1013904223)|0;
  eddies[i]=r/2147483648;
}
function hummock(x,z){
  const u=Math.floor(x),v=Math.floor(z);
  const i=u&255,j=(u+1)&255,k=(v&255)<<8,l=((v+1)&255)<<8;
  let a=x-u,b=z-v;
  a=a*a*(3-2*a);b=b*b*(3-2*b);
  const near=eddies[k+i]+(eddies[k+j]-eddies[k+i])*a;
  return near+(eddies[l+i]+(eddies[l+j]-eddies[l+i])*a-near)*b;
}
export function height(x,z,near=nearest(x,z)){
  const d=Math.min(near.dist,near.branch);
  // Both blends are already at full strength outside these bounds.
  // Share the two distances across the surface and the fine relief.
  const arrival=Math.abs(x)>60||Math.abs(z)>60?60:Math.hypot(x,z);
  const court=Math.abs(x-cx)>91||Math.abs(z-cz)>91?91:Math.hypot(x-cx,z-cz);
  const open=campBlend(x,z);
  const flat=blend(15,30,arrival)*blend(45,68,court)*open;
  let y=relief(x,z,arrival,court,open);
  if(near.dist<8){
    const r=road[Math.round(near.s)-first];
    y+=(r.y+(near.s-Math.round(near.s))*Math.tan(r.grade)-y)*(1-blend(1.6,8,near.dist));
  }
  if(!flat||d<2.3)return y;
  const ripple=.064*hummock(x*.219+z*.108,z*.219-x*.108);
  const ground=.437*hummock(.016*x-.022*z,.022*x+.016*z)
              +.167*hummock(.063*x+.019*z,.063*z-.019*x);
  return y+flat*blend(2.3,12,d)*(ripple+ground);
}
