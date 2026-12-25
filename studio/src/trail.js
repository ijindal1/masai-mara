import {poolAtMusiara} from './wetland.js';
import {standDensity,cover} from './worldcover.js';
import {rivers,places,clamp,settled,dist,waterDistance,elevation,segmentIndex} from './reserve.js';

// Keep the chainages of the mapped track, smoothing steering over the last
// few metres at each vertex. This makes the car follow hairpins as well.
function stations(route){
  let length=0;
  const points=route.map((p,i)=>{
    if(i)length+=dist(route[i-1],p);
    return {...p,s:length};
  });
  function at(s){
    let a=0,b=points.length-1;
    while(b>a+1){
      const m=(a+b)>>1;
      if(points[m].s<s)a=m;else b=m;
    }
    const p=points[a],q=points[b],f=(s-p.s)/(q.s-p.s);
    return {x:p.x+f*(q.x-p.x),z:p.z+f*(q.z-p.z)};
  }
  return {length,at};
}
export const herdCounts={Zebra:7,Giraffe:4,Elephant:5,Wildebeest:32,Hippo:4,Lion:3};
function seed(n){return ()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/4294967296}
export function fairway(x,z){
  if(waterDistance(x,z,220).d<165)return 'river';
  if(Math.hypot(x+30318,z+23136)<2050||cover(x,z)>>5===4)return 'marsh';
  const slope=Math.abs(elevation(x-120,z)-elevation(x+120,z))+Math.abs(elevation(x,z-120)-elevation(x,z+120));
  if(slope>15||elevation(x,z)>1780)return 'ridge';
  // A mixed woody edge offers different forage and cover from a long
  // run of grassland. WorldCover says nothing about individual animals.
  return standDensity(x,z)>.25?'savanna':'plains';
}
export function planDrive(trip){
  const {origin,place,route,length}=trip;
  if(length<1)throw Error('Choose a different stop on the road.');
  const {at}=stations(route);
  // Smooth isolated roofs in the DSM, retaining real gradients on the hills.
  const surface=(x,z)=>.54*elevation(x,z)+.115*(elevation(x-32,z)+elevation(x+32,z)+elevation(x,z-32)+elevation(x,z+32))-1500;
  const nearest=segmentIndex([route.map(p=>[p.x,p.z])],88);
  const pads=[];
  const marsh=poolAtMusiara(surface);
  const terrain=(x,z)=>{
    let y=surface(x,z);
    const d=waterDistance(x,z,0).d;
    if(d<28)y-=1.2*(1-d/28)**2;
    for(const p of pads){
      const r2=(p.x-x)**2+(p.z-z)**2;if(r2>3600)continue;
      y+=(p.y-y)*.85*clamp((60-Math.sqrt(r2))/26,0,1);
    }
    return marsh.floor(x,z,y);
  };
  const height=(x,z)=>{
    const p=nearest(x,z,0);
    if(p.d>12)return terrain(x,z);
    const y=surface(p.x,p.z);
    return p.d<3.4?y:y+(terrain(x,z)-y)*((p.d-3.4)/8.6);
  };
  function along(s,lateral=0){
    const p=at(s),a=at(s-5),b=at(s+5);
    const angle=Math.atan2(a.x-b.x,a.z-b.z),x=(p.x*4+a.x+b.x)/6+lateral*Math.cos(angle),z=(p.z*4+a.z+b.z)/6-lateral*Math.sin(angle);
    return {x,z,y:height(x,z),angle,grade:Math.atan2(surface(b.x,b.z)-surface(a.x,a.z),10)};
  }
  const stops=[{...place,s:length}];
  if(length>125&&origin.type!=='track')stops.push({...origin,s:0});
  const candidates=places.map(p=>({...p,...nearest(p.x,p.z,200)})).filter(p=>p.d<105).sort((a,b)=>a.d-b.d);
  for(const p of candidates)if(stops.every(q=>Math.abs(p.s-q.s)>230))stops.push(p);
  stops.sort((a,b)=>a.s-b.s);
  for(const p of stops)if(settled(p))pads.push(along(p.s));
  const zones=[];
  for(let s=0;s<=length+100;s+=100){
    const {x,z}=at(s);zones.push(fairway(x,z));
  }
  const zone=s=>{
    for(const p of stops){
      const type=p.type;
      if(type==='track'||Math.abs(p.s-s)>(settled(p)?104:280))continue;
      return type==='village'||type==='gate'?'village':settled(p)?'camp':type;
    }
    return zones[clamp(Math.round(s/100),0,zones.length-1)];
  };
  const encounters=[],traffic=[];
  const random=seed((place.x*7079+place.z*1771)|0);
  function wild(s,species){
    const side=zone(s)==='marsh'?1:random()>.5?1:-1;
    encounters.push({s,species,count:herdCounts[species],side});
  }
  for(const p of stops){
    if(p.species){
      wild(p.s,p.species);
      // Let the windows look out into the valley at a high viewpoint.
      if(p.type==='ridge'){
        const f=along(p.s),a=Math.cos(f.angle),b=-Math.sin(f.angle);
        const side=(k)=>[60,240,550,870].reduce((sum,r)=>sum+elevation(f.x+a*r*k,f.z+b*r*k),0);
        encounters.at(-1).side=side(1)<side(-1)?1:-1;
      }
      if(p.type==='river'&&p.species==='Elephant'){
        const f=along(p.s),w=waterDistance(f.x,f.z);
        encounters.at(-1).side=(w.x-f.x)*Math.cos(f.angle)-(w.z-f.z)*Math.sin(f.angle)>0?1:-1;
      }
      if(p.species==='Wildebeest')encounters.at(-1).count=240;
    }
    if(settled(p)&&length>84)traffic.push({s:p.s>length-36?p.s-27:p.s+24,velocity:0});
  }
  // The first bend, long stretches of open grass and rivers each have
  // their own encounters. Animals are staged for the game, never tracker data.
  for(let s=175;s<length-100;s+=410+random()*660){
    if(stops.some(p=>Math.abs(s-p.s)<162))continue;
    const species={
      plains:['Zebra','Wildebeest','Lion','Wildebeest'],
      ridge:['Lion','Zebra','Elephant'],marsh:['Elephant','Hippo'],
      river:['Elephant','Giraffe'],savanna:['Giraffe','Elephant','Zebra']
    }[zone(s)];
    if(species)wild(s,species[Math.floor(random()*species.length)]);
  }
  for(let s=102;s<length;s+=950+random()*1810)traffic.push({s,velocity:-5-3*random()});
  for(const e of encounters)if(random()<.29&&e.s>55)traffic.push({s:e.s-34,velocity:0});
  encounters.sort((a,b)=>a.s-b.s);
  const events=encounters.filter(e=>e.s<length-26).map(e=>({s:Math.max(0,e.s-19),name:e.species,animal:e}));
  for(const p of stops)if(!p.species&&p.s>5&&p.s<length-45)events.push(p);
  events.push({...place,s:length,animal:encounters.find(e=>e.s===length)});
  events.sort((a,b)=>a.s-b.s);
  const ribbons=rivers.map(r=>r.points);
  return {marsh,length,along,nearest,at,height,terrain,zone,stops,events,encounters,traffic,rivers:ribbons,trip};
}
