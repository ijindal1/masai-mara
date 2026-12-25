import {gateTrack,approachAt} from './entry.js';
import {bytes} from './inline-bytes.js';
// All regional positions use the same local projection as the scout. The
// origin is the Sekenani checkpoint, X east, Z south, distances in metres.
import {driveIn,drop} from './forecourt.js';
import {installCover} from './worldcover.js';
import data from './mara-data.json' with {type:'json'};
import opening from './road.json' with {type:'json'};
export const {boundary,rivers}=data;
export const roads=data.roads.map(gateTrack);
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const km=n=>n<995?Math.round(n)+' m':(n/1000).toFixed(1)+' km';
export const bounds=[-72000,-39000,14400,33000];
export const types={gate:'Gate',village:'Village',camp:'Camp',hotel:'Hotel',lodge:'Lodge',river:'River',ridge:'Ridge',marsh:'Wetland',plains:'Plains',savanna:'Savanna',track:'Track'};
export const isStay=p=>['camp','hotel','lodge'].includes(p.type);
export const settled=p=>isStay(p)||p.type==='gate'||p.type==='village';
const toWorld=(x,z)=>({x:x*opening.north-z*opening.east,z:x*opening.east+z*opening.north});
export function openingPoint(m){
  const {x,z}=approachAt(m);
  return {x,z};
}
export const sas=opening.path.map(([,x,z])=>toWorld(x,z));
let grid,light;
export let hollows;
export function exposure(x,z,channel=0){
  if(!light)return 0;
  const u=clamp((x+72000)/120,0,719.999),v=clamp((z+39000)/120,0,599.999);
  const i=Math.floor(u),j=Math.floor(v),n=(i+721*j)*3+channel,a=u-i,b=v-j;
  return ((light[n]*(1-a)+light[n+3]*a)*(1-b)+(light[n+2163]*(1-a)+light[n+2166]*a)*b)/(channel?600:1024);
}
async function decode(name){
  const inline=globalThis.__MARA_ASSETS__?.[name];
  const source=inline?new Response(bytes(inline)):await fetch('./land/'+name+'.bin');
  return new Response(source.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
export async function loadRelief(){
  if(grid)return grid;
  const withLight=typeof window!=='undefined'||globalThis.__MARA_ASSETS__?.horizon;
  const renderFields=globalThis.__MARA_ASSETS__?!!globalThis.__MARA_ASSETS__.hollows:typeof window!=='undefined';
  const [terrain,e,vegetation,flow]=await Promise.all([
    decode('relief'),withLight?decode('horizon'):null,decode('cover'),renderFields?decode('hollows'):null
  ]);
  if(flow)hollows=new Uint8Array(flow);
  installCover(vegetation);
  const heights=new Uint16Array(terrain);
  if(e)light=new Uint8Array(e);
  for(let i=1;i<heights.length;i++)heights[i]+=heights[i-1];
  grid=heights;return grid;
}
export function elevation(x,z){
  const u=clamp((x+72000)/60,0,1439.999),v=clamp((z+39000)/60,0,1199.999);
  const a=u|0,b=v|0,i=a+b*1441,r=u-a,h=v-b;
  return .1*((grid[i]*(1-r)+grid[i+1]*r)*(1-h)+(grid[i+1441]*(1-r)+grid[i+1442]*r)*h);
}

// Build a road graph with shared junctions, keeping minor bends as vertices.
// Select the main component connected to the reserve gate, avoiding
// straight-line shortcuts over the Mara or beyond the country boundary.
const lookup=new Map(),vertices=[];
function node(x,z){
  const key=x+':'+z;
  if(!lookup.has(key)){
    const v={x,z,edges:[],i:vertices.length};vertices.push(v);lookup.set(key,v);
  }
  return lookup.get(key);
}
for(const line of [...roads,driveIn]){
  let a;
  for(const [x,z] of line){
    const b=node(x,z);
    if(a&&a!==b){
      const len=dist(a,b);
      a.edges.push([b,len]);b.edges.push([a,len]);
    }
    a=b;
  }
}
let connected=[];
for(const v of vertices)if(!v.visited){
  const group=[v];v.visited=true;
  for(const a of group)for(const [b] of a.edges)if(!b.visited){group.push(b);b.visited=true}
  if(group.length>connected.length)connected=group;
}
for(const v of connected)v.linked=true;
export const mapped=roads.filter(a=>a.length&&node(...a[0]).linked);
export const tracks=[...mapped,driveIn];
export function ends({x,z,dx,dz}){
  return [lookup.get(x+':'+z),lookup.get((x+dx)+':'+(z+dz))];
}
export function snap(p){
  let best,score=Infinity;
  for(const v of connected){
    const d=(p.x-v.x)**2+(p.z-v.z)**2;
    if(d<score){best=v;score=d}
  }
  return best;
}
const refs=new WeakMap();
function reference(p){
  if(!refs.has(p))refs.set(p,snap(p));
  return refs.get(p);
}
// One shortest-path tree per origin makes selecting and comparing many
// different stays cheap, including repeated searches on a phone.
let startNode,via,cost;
function tree(start){
  if(start===startNode)return;
  startNode=start;
  via=new Int32Array(vertices.length).fill(-1);
  cost=new Float64Array(vertices.length).fill(Infinity);
  const heap=[];
  function push(v,n){
    let i=heap.length;
    while(i>0&&heap[(i-1)>>1][1]>n){heap[i]=heap[(i-1)>>1];i=(i-1)>>1}
    heap[i]=[v,n];
  }
  cost[start.i]=0;push(start,0);
  while(heap.length){
    const [v,d]=heap[0],last=heap.pop();
    if(heap.length){
      let i=0;
      while(i*2+1<heap.length){
        let j=i*2+1;
        if(j+1<heap.length&&heap[j+1][1]<heap[j][1])j++;
        if(heap[j][1]>=last[1])break;
        heap[i]=heap[j];i=j;
      }
      heap[i]=last;
    }
    if(cost[v.i]<d)continue;
    for(const [b,length] of v.edges){
      const next=d+length;
      if(cost[b.i]>next){via[b.i]=v.i;cost[b.i]=next;push(b,next)}
    }
  }
}
export function directions(origin,place){
  const a=reference(origin),b=reference(place);
  tree(a);
  const route=[];
  for(let i=b.i;i>=0;i=via[i])route.push({x:vertices[i].x,z:vertices[i].z});
  route.reverse();
  return {origin,place,route,length:cost[b.i],gap:dist(b,place)};
}

// Index each line in small spatial bins. In the driving renderer we look up
// road shoulders and river banks for thousands of grass and ground points.
export function segmentIndex(lines,bin=120){
  const buckets=new Map();
  function index(x,z){return x+z*10000}
  for(const line of lines){
    let s=0;
    for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1],[u,v]=line[i],dx=u-x,dz=v-z,l=Math.hypot(dx,dz);
      if(!l)continue;
      const seg={x,z,dx,dz,l,s,k:1/(l*l),angle:Math.atan2(-dx,-dz)};
      s+=l;
      for(let a=Math.floor(Math.min(x,u)/bin);a<=Math.floor(Math.max(x,u)/bin);a++)
        for(let b=Math.floor(Math.min(z,v)/bin);b<=Math.floor(Math.max(z,v)/bin);b++){
          const j=index(a,b);if(!buckets.has(j))buckets.set(j,[]);
          buckets.get(j).push(seg);
        }
    }
  }
  return (x,z,range=600)=>{
    const a=Math.floor(x/bin),b=Math.floor(z/bin);
    let segment,best=Infinity,station=0,h=0,k=0,side=0;
    for(let r=0;r<=Math.ceil(range/bin)+1;r++){
      for(let ix=a-r;ix<=a+r;ix++)for(let iz=b-r;iz<=b+r;iz++){
        if(r&&ix!==a-r&&ix!==a+r&&iz!==b-r&&iz!==b+r)continue;
        const items=buckets.get(index(ix,iz));if(!items)continue;
        for(const p of items){
          const u=x-p.x,v=z-p.z,f=clamp((u*p.dx+v*p.dz)*p.k,0,1);
          const e=u-p.dx*f,n=v-p.dz*f,d=e*e+n*n;
          if(d<best){segment=p;best=d;station=p.s+f*p.l;h=x-e;k=z-n;side=(p.dx*v-p.dz*u)/p.l}
        }
      }
      if(best<=r*r*bin*bin)break;
    }
    return {d:Math.sqrt(best),s:station,x:h,z:k,side,segment,angle:segment?.angle??0};
  };
}
export const waterDistance=segmentIndex(rivers.map(r=>r.points),225);
export const places=[];
const add=(p)=>{
  if(!connected.length)return;
  const n=reference(p);
  p.gap=dist(p,n);
  places.push(p);
};
for(const [i,g] of data.gates.entries())add({...g,id:'gate'+i,type:g.type==='bridge'||/Purungat/i.test(g.name)?'river':'gate'});
for(const stay of data.stays)add(stay.id==='sarova'?{...stay,x:drop.x,z:drop.z}:{...stay});
for(const [i,town] of data.towns.entries())add({...town,type:'village',id:'town'+i});
export const gate=places.find(p=>p.type==='gate'&&dist(p,{x:0,z:0})<200);
export const sarova=places.find(p=>p.id==='sarova');
export const spots=[
  ['Mara River',-33700,-5100,'river','Hippo','Look for hippos in the bends below the high banks.'],
  ['Oloololo escarpment',-51405,-18619,'ridge','Elephant','Climb out of the grassland for long views over the western valley.'],
  ['Musiara Marsh',-30300,-23100,'marsh','Elephant','Elephants browse among reeds at the edge of the marsh.'],
  ['Mara Triangle',-50200,-5600,'plains','Wildebeest','Follow the migration across the open western grasslands.'],
  ['Keekorok plains',-9400,7200,'plains','Zebra','Watch for stripes in the grass on the southern plains.'],
  ['Talek River',-20100,-8200,'river','Hippo','Follow the river between the forest and the open plain.'],
  ['Sekenani savanna',-4950,-2230,'savanna','Giraffe','Giraffes feed among the scattered acacias west of the gate.'],
  ['Paradise Plain',-26700,-17400,'plains','Lion','Scan the tall grass along the woodland fringe.'],
  ['Sand River',-10600,14450,'river','Elephant','Sandy channels and riverine trees near the southern boundary.'],
  ['Olare Orok',-22800,-20500,'savanna','Zebra','Open grass and wooded valleys north of the Talek.'],
  ['Rhino Ridge',-20400,-14550,'ridge','Lion','Watch the broken ridgeline for a resting pride.'],
  ['Mara North',-24964,-32471,'savanna','Giraffe','Giraffes between acacias on the northern tracks.'],
  ['Siana hills',6223,4370,'ridge','Elephant','A rolling horizon on the eastern side of the reserve.'],
  ['Topi plains',-39200,-10100,'plains','Wildebeest','Herds gather west of the Mara River.'],
  ['Ol Kiombo',-21300,-10100,'savanna','Giraffe','A quieter drive through acacias near the Talek.']
];
for(const [i,[name,x,z,type,species,note]] of spots.entries()){
  // Scenic stops represent an authored encounter on a real stretch of road.
  let p=snap({x,z});
  if(type==='river'){
    let best=Infinity;
    for(const v of connected){
      const d=Math.hypot(v.x-x,v.z-z);if(d>6500||places.some(q=>dist(v,q)<60))continue;
      const water=waterDistance(v.x,v.z,150);
      const score=d*.032+Math.abs(water.d-26)*3+(water.d>41?250:0);
      if(score<best){best=score;p=v}
    }
  }
  if(p)add({id:'wild'+i,x:p.x,z:p.z,name,type,species,note,panorama:i===1});
}
// Picnic Tree, OSM node 297034399. Preserve the point at the edge
// of the track. The table is a few metres further into the shade.
export const picnicTree={id:'figs',name:'Picnic Tree',type:'savanna',x:-37571,z:1801,
  note:'A picnic stop among fig trees in the Mara Triangle. Pull over near the trees to meet Daniel for lunch.'};
add(picnicTree);
export const habitats=places.filter(p=>p.species);
export const routeNodes=connected.length;
export function trackPoint(x,z){
  const n=snap({x,z});
  return {x:n.x,z:n.z,name:'Track stop',type:'track',id:'point'+n.i};
}
