// Daniel's garden walk. Keep the left side of the lodge clear around
// Kamau, the reception desk and the other guests. A visitor can stop,
// step away, continue, or wait for the bird in their own time.
export const nestPosition=[3.65,2.57,-24.93];
const {max,min,atan2,hypot,sin,cos}=Math;
const clip=(v,lo=0,hi=1)=>max(lo,min(hi,v)),wrap=a=>atan2(sin(a),cos(a));
const points=[[-4.21,-4.18],[-2.13,-4.55],[-.47,-5.71],[-.36,-7.51],
 [-.3,-9.12],[-.01,-12.97],[-.48,-16.9],[-.45,-20.5],[-.47,-24.15],[.48,-26.05]];
let total=0;
const path=points.slice(1).map(([x,z],j)=>{
  const [u,v]=points[j],d=hypot(x-u,z-v),a=total;total+=d;
  return {a,d,u,v,x,z,angle:atan2(x-u,z-v)};
});
function onPath(s){
  const {a,d,u,v,x,z,angle}=path.find(e=>e.a+e.d>=s)??path.at(-1);
  const t=clip((s-a)/d);
  return {x:u+t*(x-u),z:v+t*(z-v),angle};
}
function goal(guestZ){
  const z=guestZ-2.17;
  const e=path.find(q=>q.z<=z)??path.at(-1);
  return min(total,e.a+clip((z-e.v)/(e.z-e.v))*e.d);
}
export function companion(saved){
  const d=clip(Number.isFinite(saved?.s)?saved.s:0,0,total);
  return {...onPath(d),s:d,distance:d,step:false,ready:saved?.phase!=='leaving'&&d>=total-.03,
    addressed:!!saved?.addressed,phase:saved?.phase==='leaving'?'leaving':'out',told:d>8};
}
export function joinNaturalist(w){
  if(w.nature?.phase==='out')w.nature=companion({s:goal(w.z),addressed:w.nature.addressed});
}
export function viewNest(w,guide=false){
  const [x,y,z]=nestPosition,u=x-w.x-.032,v=w.z-z-.058;
  const g=w.nature;
  if(guide&&g)return [atan2(g.x-w.x,w.z-g.z),-.055];
  return [atan2(u,v),atan2(y-w.y,hypot(u,v))];
}
export function stroll(w,dt,paused,say){
  const g=w.nature;
  if(!g)return;
  const leaving=g.phase==='leaving';
  const maxDist=goal(w.z);
  const separation=hypot(g.x-w.x,g.z-w.z);
  const pause=paused||separation>4.8||g.s>=maxDist;
  const target=leaving?0:pause?g.s:maxDist;
  const distance=clip(target-g.s,-1.59*dt,2.03*dt);
  const next=onPath(g.s+distance);
  const facing=atan2(w.x-g.x,w.z-g.z);
  const look=leaving?wrap(next.angle+Math.PI):g.ready&&!w.speaker?1.21:
    pause||w.speaker?facing:next.angle;
  g.angle+=clip(wrap(look-g.angle),-3.39*dt,3.39*dt);
  const move=cos(wrap(look-g.angle))>.36?distance:0;
  g.step=Math.abs(move)>.0001;
  g.distance+=Math.abs(move);
  g.s=clip(g.s+move,0,total);
  if(leaving&&g.s<.02){w.nature=null;return}
  const loc=onPath(g.s);g.x=loc.x;g.z=loc.z;
  g.ready=!leaving&&g.s>=total-.03;
  if(leaving)return;
  if(!g.told&&g.s>8){
    g.told=true;
    say('Daniel','Hear that chattering? We’ll stop just past the lodge.',3900);
  }
  if(g.ready&&!g.addressed&&separation<2.45){
    g.addressed=true;
    say('Daniel','On your right, above the water. See the fresh green strands?',4340);
  }
}
export function routeGlance(w,heading){
  const g=w.nature;
  const lead=clip((w.z+21.34)/2.25);
  if(lead){
    const toward=atan2(g.x-w.x,w.z-g.z);
    const delta=wrap(toward-heading);
    const wait=g.z>w.z-1.07;
    return {heading:heading+clip(delta,-1.35,1.35)*(wait?.85:.52),pitch:-.084,
      rate:wait?0:clip((w.z-g.z-1.24)*1.31,.08,1)};
  }
  const [angle,pitch]=viewNest(w);
  const turn=clip((-w.z-21.4)/3);
  return {heading:heading+wrap(angle-heading)*turn*.62,pitch:pitch*turn,rate:1};
}
