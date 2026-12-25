// A single planting plan serves the streaming meshes, the field guide and
// the trip map. Reading a line of sight never builds any meshes.
import * as T from 'three';
import {campEdge,onEstate} from './forecourt.js';
import {aroundCover} from './avoid-cover.js';
import {waterPlan} from './water-plan.js';
import {inClearing} from './picnic-patch.js';
import {rng} from './land.js';
import {branches} from './leopard.js';
import {gateBrush} from './browse-line.js';
import {onTrail} from './migration-paths.js';
import {toGate,fromGate,gateVerge,thornFoot} from './entry.js';
import {standDensity,cover as survey} from './worldcover.js';

const {floor,sin,cos,min,max,hypot,PI,abs}=Math,tau=PI*2;
const id=(x,z)=>x*100000+z;
const green=zone=>['camp','river','marsh'].includes(zone);
const density={plains:.065,savanna:.255,river:.91,marsh:.39,ridge:.39,camp:1,village:.32};
const habitat=(ctx,x,z)=>ctx.free?ctx.zoneAt(x,z):ctx.zone(ctx.nearest(x,z).s);


export function planting(ctx){
  const water=ctx.water||waterPlan(ctx).wet;
  const exclusions=ctx.stops.filter(p=>['gate','village','hotel','lodge','camp'].includes(p.type)).map(p=>({...ctx.along(p.s),type:p.type,id:p.id}));
  // Each grass patch only needs to test nearby reception areas and stalls.
  // The reserve-wide drive knows about every village and stay at once.
  const plots=new Map(),cell=128;
  for(const p of exclusions){
    for(let i=floor((p.x-76)/cell);i<=floor((p.x+76)/cell);i++)
      for(let j=floor((p.z-76)/cell);j<=floor((p.z+76)/cell);j++){
        const key=id(i,j);
        if(!plots.has(key))plots.set(key,[]);
        plots.get(key).push(p);
      }
  }
  const obstructed=(x,z)=>{
    if(inClearing(x,z))return true;
    if(ctx.free&&onEstate(x,z)&&campEdge(x,z)<.84)return true;
    const nearby=plots.get(id(floor(x/cell),floor(z/cell)));
    if(!nearby)return false;
    for(const p of nearby){
      const dx=x-p.x,dz=z-p.z;
      if(p.id==='sarova'&&ctx.free)continue;
      if(p.id==='gate0'&&ctx.free){
        if(dx*dx+dz*dz<21*21&&gateVerge(x,z)<.24)return true;
        continue;
      }
      const u=dx*cos(p.angle)-dz*sin(p.angle),v=-dx*sin(p.angle)-dz*cos(p.angle);
      if(u>2&&u<47&&v>-43&&v<57)return true;
    }
    return false;
  };

  // Other systems own these trees, including their animated branches.
  // Exclude them even when the map checks a view before the tree loads.
  function occupied(x,z){
    if(obstructed(x,z))return true;
    if(ctx.free)for(const b of branches){
      const dx=x-b.x,dz=z-b.z;
      if(abs(dx)>38||abs(dz)>38)continue;
      const u=dx*b.c-dz*b.s,v=dx*b.s+dz*b.c;
      if(u*u+v*v<71||v> -2&&v<31&&u> -2&&u<11)return true;
    }
    if(ctx.browseTrees)for(const a of ctx.browseTrees){
      if(abs(x-a.tx)>12||abs(z-a.tz)>12)continue;
      if((x-a.tx)**2+(z-a.tz)**2<15||(x-a.x)**2+(z-a.z)**2<25)return true;
    }
    return false;
  }
  // Do not move trees when a herd appears, or when the jeep turns around.
  const sightings=ctx.free?[]:(ctx.encounters||[]).map(e=>ctx.along(e.s));
  const palette=[0xb49673,0x7c705d,0x887363,0x837c70,0x68544b].map(c=>new T.Color(c));
  function tile(x,z,r){
    const zone=habitat(ctx,x+24,z+24),lush=green(zone);
    // Large bare runs alternate with thickets. Local soil and moisture vary on
    // a much wider scale than the 48 m streaming tiles.
    const cover=.84+.39*sin(x*.019-z*.026)+.36*cos(x*.039+z*.015);
    const thicket=standDensity(x+24,z+24,29);
    const factor=min(1.98,(density[zone]??.41)*(lush?1:max(.19,cover))+.92*thicket+.64*thicket*thicket),stony=zone==='ridge';
    const out=[];
    function place(px,pz,size,kind,garden=false,signature=-1){
      const main=signature>=0;
      if(ctx.free&&abs(px)<1088&&abs(pz)<1088){
        const gate=toGate(px,pz);
        if(onTrail(gate.x,gate.z))return;
        if(!garden&&gate.z<26&&gate.z> -96&&abs(gate.x)<31)return;
        if(!garden&&gate.z>=26&&gate.z<132&&abs(gate.x)<18)return;
      }
      if(ctx.free&&kind==='tree'&&abs(px)<99&&abs(pz)<99){
        const thorn=fromGate(thornFoot.x,thornFoot.z);
        if((px-thorn.x)**2+(pz-thorn.z)**2<14**2)return;
      }
      if(ctx.free&&!garden&&!main&&kind==='tree'){
        if((px+55)**2+(pz-132)**2<54**2||(px+36)**2+(pz-69)**2<42**2)return;
      }
      const q=ctx.nearest(px,pz,0);
      if(q.d<(kind==='stone'?3.86:kind==='tree'?7.21:5.14)||(!garden&&occupied(px,pz)))return;
      if(ctx.free&&!garden&&q.d<(kind==='tree'?10:6.1))return;
      if((ctx.trackMargin?.(px,pz,q)??10)<(kind==='tree'?1.86:.77))return;
      if(!garden&&sightings.some(p=>(px-p.x)**2+(pz-p.z)**2<484))return;
      const bed=ctx.bank?.(px,pz);
      if(bed&&bed.k>.36&&Math.abs(bed.v+.8)<29&&(kind!=='stone'||Math.abs(bed.v)<16))return;
      const w=water(px,pz,false);if(w&&w.d<w.width+.71)return;
      const woody=survey(px,pz);
      if(!main&&!garden&&(woody>>5)===3)return;
      const y=ctx.height(px,pz,q),a=main?.34:r()*tau;
      const stretch=main?1.14:.72+r()*.66,tone=main?1.22:.82+r()*.57;
      const family=main?signature:kind==='scrub'?floor(r()*5):lush?3+floor(r()*2):floor(r()*3);
      const colour=kind==='stone'?palette[floor(r()*palette.length)].clone():
        new T.Color().setRGB(lush?.82:1.01,lush?1.04:1.01,lush?.91:.85);
      if(!garden&&kind!=='stone'){
        const dense=(woody&7)/7,brush=((woody>>3)&3)/3;
        colour.r*=1-.32*dense;colour.b*=1-.16*dense;
        size*=kind==='tree'?.97+.24*dense:1+.19*brush;
      }
      if(kind==='stone'){
        // Keep worn grazing lawns clear. Only fractured ledges and
        // isolated stones break the grass on these patches.
        const lawn=ctx.forage?.(px,pz)??0;
        size=(.37*size+.73*Math.sqrt(size))*(1-.886*lawn);
        if(size<.19)return;
        colour.multiplyScalar(.79);
      }
      out.push({x:px,y,z:pz,a,family,stretch,size,kind,colour:colour.multiplyScalar(tone)});
    }
    for(const p of exclusions){
      if(!p||Math.abs(p.x-x)>105||Math.abs(p.z-z)>105)continue;
      if(ctx.free&&(p.id==='gate0'||p.id==='sarova'))continue;
      const market=p.type==='village'||p.type==='gate';
      const group=ctx.free&&p.id==='town1'?[[8.26,24.2],[17.9,11],[17,-4],[-9.05,8.6],[-8.45,42.13],[20.2,31.06],[11.15,40.28]]:market?[[8,-7],[7,26],[18,11]]:[[9,-18],[13,26],[17,22],[16,-7],[32,1],[25,44],[23,-33]];
      for(const [a,b] of group){
        const px=p.x+a*cos(p.angle)-b*sin(p.angle),pz=p.z-a*sin(p.angle)-b*cos(p.angle);
        if(px<x||px>=x+48||pz<z||pz>=z+48)continue;
        place(px,pz,1.07+r()*.46,'tree',true);
        for(let k=0;k<6;k++)place(px+r()*6-3,pz+r()*7-3,.55+r()*.75,'scrub',true);
      }
    }
    if(ctx.free&&Math.abs(x)<180&&Math.abs(z)<180){
      for(const [u,v,h,i] of [[-13.7,38,.94,3],[-11.73,63,1.05,1],[12.46,57,.84,3],[15,82,1.27,2],
        [-16,99,1.2,2],[15,122,.79,3],[-23,112,1.22,3]]){
        const {x:a,z:b}=fromGate(u,v);
        if(a<x||a>=x+48||b<z||b>=z+48)continue;
        place(a,b,h,'tree',true,i);
        for(let j=0;j<8;j++)place(a+1.31*sin(j*1.72),b+2.34*cos(1.227*j),.25+.18*sin(j*42.3),'scrub',true);
      }
    }
    if(ctx.free&&abs(x)<250&&abs(z)<250)for(const p of gateBrush()){
      if(Math.abs(p.x)<32&&p.z>=-96)continue;
      const a=p.place.x,b=p.place.z;
      if(a<x||a>=x+48||b<z||b>=z+48)continue;
      place(a,b,p.h/1.31,'scrub',true);
    }
    // The umbrella marking the bend now comes from the common gate.
    // Low scrub continues on the island between the two tracks.
    if(ctx.free)for(const [u,v,h,form] of [[-55,132,0,0],[-117,138,1.1,2],[-123,143,.75,1]]){
      if(u<x||u>=x+48||v<z||v>=z+48)continue;
      if(h)place(u,v,h,'tree',false,form);
      for(let n=0;n<7;n++)place(u+(r()-.5)*12,v+(r()-.5)*9,.45+r()*.93,'scrub');
    }
    const count=floor((.32+r()*4.58)*factor+r());
    for(let j=0;j<count;j++){
      const px=x+r()*48,pz=z+r()*48,h=(.31+r()**1.52*1.18)*(lush?1.21:1);
      place(px,pz,h,'tree');
      if(r()<.38)place(px+6+r()*6,pz+4+r()*7,h*.64,'tree');
      for(let i=0;i<3;i++)place(px+(r()-.5)*11,pz+(r()-.5)*11,.38+r()*1.41,'scrub');
    }
    const drifts=floor(.81+factor*2+thicket*3.7+r());
    for(let j=0;j<drifts;j++){
      const a=x+r()*48,b=z+r()*48;
      const count=1+floor(r()**2*5);
      for(let k=0;k<count;k++)place(a+k*1.16+r()*2,b+sin(k*.92)*2+r(),.29+r()**1.36*1.17,'scrub');
    }
    if(stony||r()<.27){
      const px=x+12+r()*24,pz=z+12+r()*24;
      for(let k=0;k<(stony?13:5);k++)place(px+(r()-.5)*15,pz+(r()-.5)*15,(.22+r()**2*2.36)*(stony?1.63:.48),'stone');
    }
    return out;
  }
  // Consult the same seeded rocks, trunks and shrubs as the draw pass
  // when choosing a view from the road. A terrain ray alone sees straight
  // through a boulder. Retain only the small window around recent rays.
  const samples=new Map();
  function obstructions(i,j){
    const key=id(i,j);
    let sample=samples.get(key);
    if(sample)return sample;
    sample=tile(i*48,j*48,rng(Math.imul(i,133653)+Math.imul(j,94943)+3476));
    sample.solid=[];
    for(const p of sample){
      const rock=p.kind==='stone';
      if(p.kind==='tree'||rock&&p.size>.776)
        sample.solid.push({x:p.x,z:p.z,r:p.size*(rock?max(.85,p.stretch):.44)});
    }
    if(samples.size>=384)samples.delete(samples.keys().next().value);
    samples.set(key,sample);
    return sample;
  }
  ctx.avoidCover=aroundCover(obstructions);
  ctx.blockedView=(car,a,from,end)=>{
    const vx=a.x-car.x,vz=a.z-car.z,d=vx*vx+vz*vz;
    const h=end-from;
    const left=floor((min(car.x,a.x)-12)/48),right=floor((max(car.x,a.x)+12)/48);
    const back=floor((min(car.z,a.z)-12)/48),front=floor((max(car.z,a.z)+12)/48);
    for(let i=left;i<=right;i++)for(let j=back;j<=front;j++)for(const p of obstructions(i,j)){
      const x=p.x-car.x,z=p.z-car.z,t=(vx*x+vz*z)/d;
      if(t<.018||t>1.005)continue;
      const y=from+t*h-p.y;
      const stone=p.kind==='stone',tree=p.kind==='tree';
      const crown=tree&&y>p.size*4.1;
      const height=stone?[.7,.57,.79,.52,.63][p.family]:tree?8:1.28;
      if(y>p.size*height+.08)continue;
      const r=p.size*(crown?3.01:stone?1.17:tree?.52:1.051)*max(1,p.stretch)+.21;
      if((x-t*vx)**2+(z-t*vz)**2<r*r){ctx.reportBlock?.(a,p,t,y,r,Math.hypot(x-t*vx,z-t*vz));return true;}
    }
    return false;
  };

  return {tile,obstructed,dispose(){samples.clear();delete ctx.blockedView;delete ctx.avoidCover}};
}
