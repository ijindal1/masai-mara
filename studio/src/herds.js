import {columnMesh} from './column-skin.js';
// Regional safari encounters. The simulation uses route station for culling,
// real time for gait and independent traffic, and ground metres for placement.
import {landmarks} from './sightings.js';
import * as T from 'three';
import {wheelDust} from './wheel-dust.js';
import {coat,mammal} from './wildlife.js';
import {buildParked} from './parked.js';
import {workshop} from './places.js';
import {newMammal,hideMaterial,earProfile} from './herds-animals.js';
import {gazelleCoat,makeGazelle} from './gazelle.js';
import {tommy} from './tommies.js';
import {crocodile,scaleMaterial} from './crocodile.js';
import {encounters,prepareAnimals} from './encounters.js';

const {PI,sin,cos,abs,min,max}=Math;
const {clamp,smoothstep}=T.MathUtils;
const rnd=(i,k=0)=>{const v=sin(131.171*i+43.33*k+.397)*1874.115;return v-Math.floor(v)};
const classic=new Set(['Wildebeest','Zebra','Giraffe']);
const newRig=new Set(['Lion','Hippo','Elephant']);
const widths={Elephant:6.3,Lion:3.1,Hippo:4.7,Giraffe:5,Zebra:3.6,Wildebeest:3.4};

// The map and ground simulation must agree even when seeking or replaying.
export function trafficPosition(vehicle,t,length){
  if(!length)return 0;
  if(!vehicle.velocity)return clamp(vehicle.s,0,length);
  const s=(vehicle.s+vehicle.velocity*t)%length;
  return s<0?s+length:s;
}

export function trafficLayer(root,ctx,crews){
  const standard=roughness=>new T.MeshStandardMaterial({vertexColors:true,roughness,side:T.DoubleSide});
  const mats={iron:standard(.49),plain:standard(.65),cloth:standard(.93),stone:standard(.98),
    shadow:new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})};
  mats.iron.metalness=.24;
  const bank=[],powder=wheelDust(root,!ctx.nearest||!ctx.free&&!ctx.trip);
  const palette=[0xc3ae80,0x566449,0xebe0c2,0x928269,0x8c4b2e,0x45615a];
  function create(i){
    const drive={wheels:[],paint:palette[i%palette.length],occupied:!!crews};
    const car=buildParked(root,mats,workshop,drive);
    car.name='Safari vehicle';
    const brake=new T.Group();
    const mat=new T.MeshBasicMaterial({color:0xff3213,toneMapped:false});
    for(const side of [-1,1]){
      const lens=new T.Mesh(new T.BoxGeometry(.169,.072,.014),mat);
      lens.position.set(side*.769,1.013,2.595);brake.add(lens);
    }
    car.add(brake);
    return {...drive,car,brake};
  }
  let previous=0;
  return (t,metres,pace=0)=>{
    const dt=clamp(t-previous,0,.35);
    if(t<previous)crews?.reset();else crews?.begin();
    previous=t;
    for(const m of bank)m.car.visible=false;
    const eye=ctx.free?ctx.driver:ctx.along(metres);
    powder.begin(t,ctx.conditions);
    if(ctx.free)powder.follow(ctx,eye,ctx.driver.speed);
    else powder.follow(ctx,{...eye,s:metres},pace);
    for(const vehicle of ctx.traffic??[]){
      if(ctx.skyWatch)break;
      const s=ctx.free?0:trafficPosition(vehicle,t,ctx.length),speed=vehicle.velocity||0;
      const distance=ctx.free?Math.hypot(ctx.driver.x-vehicle.x,ctx.driver.z-vehicle.z):abs(s-metres);
      if(distance>410)continue;
      let item=bank.find(g=>g.last===vehicle);
      if(!item){
        item=bank.find(g=>!ctx.traffic.includes(g.last));
        if(!item){item=create(bank.length);bank.push(item)}
      }
      const oncoming=speed<0;
      const side=!speed?3.73:1.3;
      const axis=ctx.free?vehicle:ctx.along(s,side);
      const front=ctx.free?null:ctx.along(min(ctx.length,s+1.6),side);
      const rear=ctx.free?null:ctx.along(max(0,s-1.6),side);
      const pitch=ctx.free?vehicle.grade:Math.atan2(front.y-rear.y,max(.1,Math.hypot(front.x-rear.x,front.z-rear.z)));
      const roll=(speed?.012:0)*sin(s*.49);
      item.car.visible=true;
      item.car.position.set(axis.x,axis.y+.008,axis.z);
      item.car.rotation.set(oncoming?-pitch:pitch,axis.angle+(oncoming?PI:0)+(ctx.free||speed?0:.05),roll,'YXZ');
      for(const wheel of item.wheels)wheel.rotation.x=-(ctx.free?vehicle.travel:Math.abs(speed)*t)/.433;
      item.brake.visible=!!vehicle.braking;
      item.last=vehicle;
      if(distance<230)powder.follow(vehicle,{...axis,s,angle:item.car.rotation.y},abs(speed));
      crews?.crew(item.car,vehicle,eye,distance,t,dt,ctx.conditions);
    }
    powder.finish();
  };
}

// Larger migration groups continue out into the grass, retaining one draw
// call for the mass behind the individually articulated foreground animals.
function migration(root){
  const phase={value:0},mesh=columnMesh(700,false,'pasture',phase);
  const marker=new T.Object3D();
  mesh.name='Wildebeest migration';mesh.receiveShadow=true;mesh.frustumCulled=false;
  mesh.count=0;root.add(mesh);
  const tint=new T.Color();
  for(let i=0;i<700;i++)mesh.setColorAt(i,tint.setScalar(.6+.59*rnd(i,1)));
  let previous=null;
  return (t,herd,ctx)=>{
    phase.value=t*.79;
    mesh.visible=!!herd;
    if(!herd||herd===previous)return;
    previous=herd;
    const {s,side,count}=herd;
    const c=ctx.along(s),cx=cos(c.angle),cz=-sin(c.angle);
    let n=0;
    for(let i=0;i<min(700,count-9);i++){
      const row=i%11;
      const lateral=side*(29+row*3.2+4*sin(i*.073)+rnd(i)*2);
      const ahead=4.3*(Math.floor(i/11)-min(28,count/23))+rnd(i,5)*3;
      const x=c.x+cx*lateral+cz*ahead,z=c.z+cz*lateral-cx*ahead;
      if(ctx.nearest(x,z).d<5)continue;
      marker.position.set(x,ctx.height(x,z),z);
      marker.rotation.y=c.angle+PI*.5+.15*sin(i*.2)+.22*(rnd(i,7)-.5);
      marker.scale.setScalar(.75+.35*rnd(i,6));marker.updateMatrix();mesh.setMatrixAt(n++,marker.matrix);
    }
    mesh.count=n;mesh.instanceMatrix.needsUpdate=true;
  };
}

function anchor(ctx,e,j,seed,placed){
  const {s,species}=e,side=e.side||1;
  const E=species==='Elephant',L=species==='Lion',H=species==='Hippo';
  const spacing=widths[species],step=spacing*1.14;
  const row=j%4;
  const alongShift=j===0?0:step*([0,1,-1,2][row]+(rnd(seed,2)-.5)*.27);
  const lateral=(species==='Giraffe'?11:E?12:L?7.9:9.15)
    +Math.floor(j/4)*spacing*1.13+rnd(seed,3)*2.15;
  // Keep one coherent group on a bend, rather than letting converging
  // station normals crowd the calves into the adults inside the curve.
  const c=ctx.along(s),angle=c.angle;
  let x=c.x+side*lateral*cos(angle)-alongShift*sin(angle);
  let z=c.z-side*lateral*sin(angle)-alongShift*cos(angle);
  if(ctx.nearest(x,z).d<5){
    const p=ctx.along(ctx.free?s:clamp(s+alongShift,0,ctx.length),side*lateral);
    x=p.x;z=p.z;
  }
  let depth=null;
  if(H&&ctx.water){
    // Follow the actual bend, with snouts and backs above the water line.
    const w=ctx.water(x,z);
    if(w&&w.d<53&&Number.isFinite(w.width)){
      let dx=x-w.x,dz=z-w.z;
      const f=min(.52*w.width,max(0,w.width-1.25))/max(.01,Math.hypot(dx,dz));
      const px=w.x+dx*f,pz=w.z+dz*f;
      const clear=(x,z)=>ctx.nearest(x,z).d>5&&placed.every(q=>Math.hypot(q.x-x,q.z-z)>3.9);
      if(Number.isFinite(w.y)){
        // One turns back into the channel, another rests in the
        // shallows. Preserve the gap needed to surface beside a calf.
        const current=j===0?.75:j===1?.57:rnd(seed,25)*1.74-.89;
        for(const ratio of [current,0,-1,1]){
          const ax=w.x+(px-w.x)*ratio,az=w.z+(pz-w.z)*ratio;
          if(!clear(ax,az))continue;
          x=ax;z=az;depth=max(w.y,ctx.height(x,z)+.15);
          break;
        }
      }
    }
  }
  let heading=angle+(side>0?PI:0)+side*(j===0?.94:.28+1.48*rnd(seed,4));
  if(depth!==null){
    const w=ctx.water(x,z,false);
    const upstream=Math.atan2(w.x-x,w.z-z)+(j%3===2?PI:0);
    heading=upstream+(.5-rnd(seed,17))*1.33;
  }
  const baby=j===1&&(L||E||H||species==='Giraffe');
  const male=L&&j===0;
  const size=j===0?1.045:baby?.53+.08*rnd(seed,5):.78+.22*rnd(seed,6);
  return {x,z,heading,size,variant:E?baby:male,depth};
}

export function herdModels(root,ctx){
  const materials={},pools=new Map();
  // Encounter records are cheap. Create GPU meshes only for visible groups.
  const identities=new Map();
  function obtain(species,variant,id,markingSeed,cub=false,individual=null){
    const shape=individual!=null&&species==='Elephant'?'-ear'+earProfile(individual):'';
    // Each member of the greeting pair has its own eye line.
    const portrait=species==='Lion'&&['cubs','lion'].includes(ctx?.log?.entry.id)&&ctx.log.entry.actors.includes(id);
    const key=portrait||markingSeed!=null?id:species+(cub?'-cub':variant?'-variant':'')+shape;
    if(!pools.has(key))pools.set(key,{used:0,list:[]});
    const pool=pools.get(key);
    const k=pool.used++;
    // Reuse an individual's rig across distance sorting and cell changes.
    if(id&&identities.has(id)){
      const slot=pool.list.indexOf(identities.get(id));
      if(slot>k)[pool.list[k],pool.list[slot]]=[pool.list[slot],pool.list[k]];
    }
    function assign(a){
      // Meshes are reused. A particular animal keeps its own coat,
      // phase and ear profile through distance sorting and map travel.
      if(individual!=null&&a.phase!==individual){
        a.individual?.(individual);
        const zone=a.mesh.geometry.attributes.zone;
        if(zone){
          for(let j=1;j<zone.array.length;j+=3)zone.array[j]=individual;
          zone.needsUpdate=true;
        }
        a.phase=individual;
      }
      if(id&&a.owner!==id){
        identities.delete(a.owner);a.owner=id;identities.set(id,a);
      }
      return a;
    }
    if(pool.list[k])return assign(pool.list[k]);
    const seed=markingSeed??individual??14*rnd(k+1,species.length);
    const reptile=species==='Crocodile',small=species===tommy;
    const rig=classic.has(species)?mammal:newMammal;
    const male=species==='Lion'&&variant&&!cub;
    const coatKey=portrait?id:male?'lion-male':species==='Hippo'?species+k+':'+!!variant:cub?'lion-cub':species;
    const r=species==='Wildebeest'&&ctx?.riverPhoto&&ctx.passage?.r;
    const ford=r&&!materials[coatKey]?ctx.bank(r.x,r.z):null;
    const material=materials[coatKey]??=(small?gazelleCoat():reptile?scaleMaterial():classic.has(species)?coat(species,null,ford):hideMaterial(species,cub,male));
    const a=small?makeGazelle(seed,material,variant):reptile?crocodile(seed,material):rig(species,seed,material,variant,cub);
    a.phase=seed;
    root.add(a.mesh);
    a.targets=landmarks(species,a.mark,a.head);
    return pool.list[k]=assign(a);
  }
  return {obtain,pools};
}

export function buildHerds(parent,ctx,crews){
  const root=new T.Group();root.name='Wildlife and passing jeeps';parent.add(root);
  const targets=[],{obtain,pools}=herdModels(root,ctx);
  const traffic=trafficLayer(root,ctx,crews);
  const migrationHerd=migration(root);
  const discover=ctx.free?encounters(root,ctx,obtain,targets):null;
  const groups=(ctx.encounters??[]).filter(e=>classic.has(e.species)||newRig.has(e.species)).map((e,i)=>({e,i,points:[]}));
  function update(t,metres){
    targets.length=0;
    for(const pool of pools.values())pool.used=0;
    let large=null,closest=Infinity;
    const visitor=ctx.along(metres);
    for(const {e,i,points} of groups){
      const {s,species}=e;
      const distance=abs(s-metres);
      if(distance>336)continue;
      if(species==='Wildebeest'&&e.count>9&&distance<closest){large=e;closest=distance}
      const count=clamp(e.count||1,1,species==='Wildebeest'?9:12);
      for(let j=0;j<count;j++){
        const seed=74*i+j;
        const p=points[j]??=anchor(ctx,e,j,seed,points);
        const {size,heading,depth}=p;
        const cub=species==='Lion'&&size<.71;
        const a=obtain(species,p.variant,null,null,cub);
        const phase=t*.52+rnd(seed,2)*2*PI,turn=smoothstep(metres-s,-35,-1)*(1-smoothstep(metres-s,8,37));
        const animalDX=cos(heading),animalDZ=-sin(heading);
        const stride=j>0&&depth===null&&j%3!==2?.62:0;
        const strideTime=t*.394+seed;
        const motion=stride*1.42*sin(strideTime);
        const x=p.x+animalDX*motion,z=p.z+animalDZ*motion;
        const width=size*(species==='Elephant'?1.11:species==='Giraffe'?.77:.51);
        const front=ctx.height(x+animalDX*width,z+animalDZ*width);
        const back=ctx.height(x-animalDX*width,z-animalDZ*width);
        // Out-of-phase bouts of submergence. A shoulder breaks the water
        // before the muzzle as the body rises.
        const sink=depth===null?0:.39*smoothstep(cos(phase*.59+seed*.823),.61,.99);
        const feet=depth===null?(front+back)*.5-.016:depth-size*(.912+.072*cos(phase)+sink);
        const reach=Math.hypot(visitor.x-x,visitor.z-z);
        const facing=Math.atan2(z-visitor.z,visitor.x-x)-heading;
        const gaze=clamp(Math.atan2(sin(facing),cos(facing)),-.87,.87)*turn;
        const grazing=species==='Lion'?.1:species==='Giraffe'?.025:.77*(1-turn)*(.64+.35*cos(phase*.49));
        const step=motion*(species==='Giraffe'?2.85:4.83)+seed;
        a.mesh.visible=true;
        a.mesh.castShadow=reach<82;
        a.mesh.scale.setScalar(size);
        a.mesh.position.set(x,feet,z);
        a.mesh.rotation.set(0,heading,depth===null?Math.atan2(front-back,2*width):0,'YXZ');
        if(reach<120)targets.push(...a.targets);
        a.pose(t,grazing,stride*abs(cos(strideTime)),step,gaze,0,0,cub?{young:true}:{});
      }
    }
    discover?.(t);
    for(const {used,list} of pools.values())for(let i=used;i<list.length;i++)list[i].mesh.visible=false;
    migrationHerd(t,large,ctx);
    traffic(t,metres);
  }
  update.prepare=function*(){
    if(discover)yield* prepareAnimals(ctx,obtain);
    for(const pool of pools.values())pool.used=0;
  };
  update.targets=targets;
  return update;
}
