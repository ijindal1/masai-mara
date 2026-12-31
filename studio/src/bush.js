import {contactGrass,closePatch} from './underfoot.js';
import * as T from 'three';
import {outcrop,mineral} from './outcrop.js';
import {planting} from './standing-cover.js';
import {veldMap,cover as coverMap} from './veld.js';
import {tussocks} from './tussocks.js';
import {seedHeads} from './stems.js';
import {Batch,grove,materials,plantGeometry} from './flora.js';
import {rng} from './land.js';
import {sites} from './bush-sites.js';
import {feedingGrove} from './feeding-grove.js';
import {riverGrove} from './river-grove.js';
import {makeBatch,standFrustum} from './stand-frustum.js';
import {treeForm} from './tree-form.js';
import {lunchScenery} from './fig-scene.js';
import {waterways} from './bush-water.js';

const V=(...v)=>new T.Vector3(...v);
const {floor,sin,cos,min,max,hypot,PI,abs}=Math,tau=PI*2;
const id=(x,z)=>x*100000+z;
const green=zone=>['camp','river','marsh'].includes(zone);
const habitat=(ctx,x,z)=>ctx.free?ctx.zoneAt(x,z):ctx.zone(ctx.nearest(x,z).s);

// Only keep a small, deterministic window of active terrain, irrespective
// of route length. Cells are indexed by ground position, not drive time.
function stream(size,radius,plant,onChange,focus=false,retain=0){
  const tiles=new Map(),parked=new Map();
  let x0,z0,u0,v0;
  function* refresh(x,z){
    const cx=floor(x/size),cz=floor(z/size);
    const watching=focus&&closePatch.strength>.012;
    const u=watching?floor(closePatch.x/size):null,v=watching?floor(closePatch.z/size):null;
    if(cx===x0&&cz===z0&&u===u0&&v===v0)return;
    x0=cx;z0=cz;u0=u;v0=v;
    const keep=new Set();
    function* request(a,b,n){
      for(let i=a-n;i<=a+n;i++)for(let j=b-n;j<=b+n;j++){
        if((a-i)**2+(b-j)**2>(n+.35)**2)continue;
        const k=id(i,j);keep.add(k);
        if(tiles.has(k))continue;
        if(parked.has(k)){
          const patch=parked.get(k);parked.delete(k);
          patch?.show?.(true);tiles.set(k,patch);
        }else{
          tiles.set(k,plant(i*size,j*size,rng(Math.imul(i,133653)+Math.imul(j,94943)+3476)));
          yield;
        }
      }
    }
    yield* request(cx,cz,radius);
    if(watching)yield* request(u,v,2);
    for(const [k,patch] of tiles)if(!keep.has(k)){
      if(retain){
        parked.set(k,patch);patch?.show?.(false);
        if(parked.size>retain){
          const [key,old]=parked.entries().next().value;
          old?.dispose?.();parked.delete(key);
        }
      }else patch?.dispose?.();
      tiles.delete(k);
    }
    onChange?.(tiles,x,z);
  }
  const update=(x,z)=>{for(const _ of refresh(x,z)){}};
  update.prepare=refresh;
  update.dispose=()=>{
    for(const set of [tiles,parked]){
      for(const p of set.values())p?.dispose?.();
      set.clear();
    }
  };
  return update;
}

const grazing=(ctx,x,z)=>max(ctx.forage?.(x,z)??0,ctx.log?.grazingLane?.(x,z)??0);
function meadow(root,ctx,clock,obstructed){
  const photo=!!ctx.riverPhoto,map=veldMap(rng,photo),shade=ctx.canopy;
  // These hides are well away from the parked vehicle. Spend the same
  // blade budget around the paws and hooves, fixed in world space.
  const id=ctx.log?.entry.id,cats=id==='cubs',foal=id==='stripes',gazelle=id==='gazelle';
  const lion=id==='lion',shorn=cats||foal||gazelle||lion;
  const crossing=ctx.log?.nursery||((id==='family'||gazelle||lion)&&ctx.creatures.find(q=>q.id===ctx.log.entry.actors[0]));
  const patchRadius=cats?5.5:foal||lion?8.5:11;
  const mat=new T.MeshLambertMaterial({map,vertexColors:true,alphaTest:.09,alphaToCoverage:true,side:T.DoubleSide});
  const fine=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  if(photo)mat.defines={...mat.defines,MARA_RIVER_GRASS:1};
  if(crossing)for(const m of [mat,fine])m.defines={...m.defines,MARA_HIDE_GRASS:1};
  const bladeFade=crossing?'smoothstep(17.,25.,range)':'smoothstep(8.5,14.,range)';
  for(const m of [mat,fine])m.onBeforeCompile=shader=>{
    shader.uniforms.grassTime=clock;
    Object.assign(shader.uniforms,ctx.climate);
    if(shade)Object.assign(shader.uniforms,shade.uniforms);
    shader.vertexShader=(shade?.shader??'')+'uniform float grassTime,greenAmount,rainAmount; attribute float rise; attribute float stem;\n'+shader.vertexShader
      .replace('#include <color_vertex>',`
        #include <color_vertex>
        float growth=.65+.21*sin(position.x*.071+position.z*.108)+.12*sin(position.x*.32-position.z*.19);
        vColor.rgb*=mix(vec3(1.),vec3(.35,1.14,.48),greenAmount*growth*(1.-.24*stem));
        vColor.rgb*=1.-rainAmount*.14;
        ${shade?'vColor.rgb *= mix(vec3(1.),vec3(.23,.32,.37),canopy(position.xz));':''}
      `)
      .replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float range=distance(cameraPosition,position);
      float fade=${m===fine?bladeFade:'smoothstep(35.,74.,range)*(1.-studyAt(position.xz))'};
      transformed.y+=stem*rise*((1.-fade)*(1.+.17*greenAmount)-1.);
      // Use the same travelling gust as the acacias, stronger at the tips.
      float wave=windPhase(position.xz,grassTime);
      float ripples=sin(wave*2.8+position.z*1.83+position.x*.21);
      float bend=stem*stem*rise*(1.-fade)*(1.-.8*crush.g)*(windLean(wave)+.018*ripples+.047*rainAmount);
      transformed.xz+=downwind*bend;
      transformed.y-=.16*abs(bend);
    `);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;');
    if(m===mat)coverMap(shader);
    contactGrass(shader,clock);
  };
  const size=24;
  function plant(x0,z0,r){
    const p=[],n=[],uv=[],c=[],idx=[],rise=[],stem=[];
    // A bilinear field records the local slope, verges and wet channels.
    const step=1.5,count=size/step,field=[];
    for(let j=0;j<=count;j++)for(let i=0;i<=count;i++){
      const x=x0+i*step,z=z0+j*step,q=ctx.nearest(x,z,0);
      const w=ctx.water(x,z,false),mask=min(ctx.trackMargin?.(x,z,q)??q.d-3.24,w?w.d-w.width:100,obstructed(x,z)?-.85:100);
      const bed=ctx.bank?.(x,z);
      const worn=bed?max(bed.worn,bed.verge,.82*(1-min(1,abs(bed.v+20)*.04))*+(bed.u>0)):0;
      const grazed=grazing(ctx,x,z);
      // Keep open grazing lawns between taller stands of sedge.
      // These banks are seen edge-on from the seated visitor, 30–45 m away.
      const clumps=T.MathUtils.smoothstep(.43*sin(.14*x+.092*z)+.35*cos(.31*z-.118*x)+.24*sin(.053*z+.047*x),-.02,.87);
      const margin=w?T.MathUtils.smoothstep(w.d-w.width,1.2,ctx.free?8.7:17):1;
      const crop=(.463+.379*clumps)*(.28+.72*margin);
      field.push({y:ctx.height(x,z,q),edge:bed&&w&&Math.abs(bed.v)<14?min(mask,w.d-w.width-5.8):mask,worn,crop:crop*(1-.59*grazed)});
    }
    const zone=habitat(ctx,x0+12,z0+12);
    const lush=green(zone),sedge=zone==='marsh',dry=zone==='plains',short=zone==='camp'||zone==='village'&&!(ctx.free&&x0*x0+z0*z0<128**2);
    const meadowLight=sedge||lush||short?1:1.068+.121*(1-T.MathUtils.smoothstep(Math.hypot(x0+12,z0+12),94,184));
    function clump(x,y,z,h,width,angle,b,seed,tile,tilt,bow=0){
      const dx=cos(angle)*width*.5,dz=sin(angle)*width*.5,k=p.length/3;
      const u=.25*(tile%4)+.001,v=.5*floor(tile/4)+.002;
      const lean=.14*h+tilt*.71,arc=tilt*.43;
      const amber=sedge?min(1,seed**2+.17*sin(.19*x+.253*z)+.08):0;
      if(bow){
        // Narrow rooted fans with a bowed crown. The two sides lean in
        // different directions, so a raised camera cannot see a flat edge.
        for(let j=-1;j<=1;j++){
          const bend=bow*(j*j-.36);
          const height=h*(1.08-(shorn?.23:.37)*j*j+.48*j*(seed-.5));
          const root=y+.026-(shorn?.031:.049)*j*j;
          const base=(shorn?.58+.24*seed:.43)*j;
          p.push(x+base*dx-.52*bend*dz,root,z+base*dz+.52*bend*dx,
            x+j*dx+lean-bend*dz,root+height,z+j*dz+arc+bend*dx);
          const s=u+.124*(j+1);
          uv.push(s,v,s,v+.496);rise.push(height,height);stem.push(0,1);
        }
        idx.push(k,k+2,k+1,k+2,k+3,k+1,k+2,k+4,k+3,k+4,k+5,k+3);
      }else{
        p.push(x-dx,y,z-dz,x+dx,y,z+dz,x+dx+lean,y+h,z+dz+arc,x-dx+lean,y+h,z-dz+arc);
        uv.push(u,v,u+.248,v,u+.248,v+.496,u,v+.496);rise.push(h,h,h,h);stem.push(0,0,1,1);
        idx.push(k,k+1,k+2,k,k+2,k+3);
      }
      for(let i=0;i<(bow?6:4);i++){
        const col=b*meadowLight*(stem[k+i]?1.016:.698);
        const yaw=angle+(bow?bow*(floor(i*.5)-1):0);
        n.push(.17*cos(yaw),.97,.18*sin(yaw));
        if(sedge)c.push(col*(.318+amber*.41),col*(.667+amber*.093),col*(.173+amber*.18));
        else c.push(col*(lush?.476:seed<.18?.74:.96),col*(lush?.884:.848),col*(lush?.426:.807));
      }
    }
    for(let i=0;i<(sedge?2178:1945);i++){
      const x=r()*size,z=r()*size,u=floor(x/step),v=floor(z/step),f=x/step-u,g=z/step-v;
      const a=v*(count+1)+u,b=a+count+1;
      const read=k=>((1-f)*field[a][k]+f*field[a+1][k])*(1-g)+g*((1-f)*field[b][k]+f*field[b+1][k]);
      const d=read('edge');if(d<.08)continue;
      const sx=x0+x,sz=z0+z,y=read('y')-.056;
      // Irregular tufts. Offset clusters so they do not recur in straight
      // bands when seen obliquely from the passenger window.
      const curl=sin(.133*sx+.31*sz)*1.1+.58*sin(.61*sx-.23*sz);
      const patch=.47*sin(sx*.46+sz*.21+curl)+.31*sin(sx*.133-sz*.53-.52*curl)+.22*sin(sz*1.9+.61*sx);
      const wear=read('worn');
      if(wear>.63&&patch<.39*wear&&r()<wear*.82)continue;
      const edge=min(1,.31+d*.77+.15*patch)*(1-.84*wear);
      const canopy=read('crop');
      const h=(.81+.57*r()+patch*.292)*edge*(short?.46:dry?.94:1.04)*(canopy+.12*(1-canopy));
      const light=.67+r()*.36+patch*.13;
      const angle=r()*PI,seed=r(),w=(1.014+r()*.664)*edge*(.43+.57*canopy),tilt=(r()-.5)*.37*edge*canopy;
      if(crossing&&(sx-crossing.x)**2+(sz-crossing.z)**2<(patchRadius+6)**2){
        // Keep the closely cropped lane open at a cub's eye level. Leave
        // scattered longer tufts beside it so the bed has a broken edge.
        const high=shorn?h*((cats?.72:.84)+.31*seed):h;
        const span=shorn?w*(.96+.19*seed):min(w,.29+1.76*h),bow=.31+.38*seed;
        clump(sx,y,sz,high,span,angle,light,seed,i%8,tilt,bow);
        if(seed<.84){
          const shift=(.094+.195*seed)*span;
          clump(sx-sin(angle)*shift,y,sz+cos(angle)*shift,high*(.51+.52*seed),span*.81,
            angle+1.02+seed,light*.93,1-seed,(i+3)%8,-tilt,-bow);
        }
        continue;
      }
      if(!photo&&sedge&&d<28){
        const bladeWidth=w*(.37+.31*seed);
        const u=sin(angle)*.126,v=cos(angle)*.126;
        const grow=.94+.29*sin(sx*1.19+sz*.34+curl)*seed;
        clump(sx-u,y+.024,sz+v,h*grow,bladeWidth,angle,light,seed,i%8,tilt);
        clump(sx+u,y+.017,sz-v,h*(1.06-seed*.48),bladeWidth*1.13,angle+1.83,light*.91,1-seed,(i+3)%8,-tilt*.42);
        if(i%2)clump(sx+.36*v,y-.01,sz+.36*u,h*.83,w*.89,angle-.97+seed*.4,light,.66*seed,(i+6)%8,tilt);
        continue;
      }
      // Grazing cuts the tops, but the low skirts still spread across the soil.
      const height=photo?h*(.74+.21*patch+.28*seed):h;
      const spread=photo?w*(1.03+.77*wear):w;
      clump(sx,y,sz,height,spread,angle,light,seed,i%8,photo?tilt+.14*h:tilt);
      if(d<26&&i%4!==0){
        const shift=(seed-.5)*(photo?.72*spread:.47*edge);
        clump(sx+.67*shift,y,sz+shift,height*(.57+.4*seed),spread*.81,angle+1.27+.45*seed,light*.94,seed,(i+5)%8,-tilt);
      }
    }
    if(!p.length)return null;
    const geo=new T.BufferGeometry();geo.setIndex(idx);
    for(const [key,arr,size] of [['position',p,3],['normal',n,3],['color',c,3],['uv',uv,2],['rise',rise,1],['stem',stem,1]])
      geo.setAttribute(key,new T.Float32BufferAttribute(arr,size));
    const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=true;root.add(mesh);
    return {show(on){mesh.visible=on},dispose(){root.remove(mesh);geo.dispose()}};
  }
  // Full 3D ribbons near the passenger break up straight edges at glancing
  // angles. Short green leaves grow under the taller dry stems.
  function blades(x0,z0,r){
    const p=[],n=[],c=[],idx=[],rise=[],stem=[];
    const span=crossing?patchRadius*2:8;
    const zone=habitat(ctx,x0+span*.5,z0+span*.5),lush=green(zone),short=zone==='camp'||zone==='village';
    const count=crossing?(cats?1500:gazelle?1180:1680):zone==='marsh'?615:364;
    for(let i=0;i<count;i++){
      const x=x0+r()*span,z=z0+r()*span;
      if(crossing&&(x-crossing.x)**2+(z-crossing.z)**2>patchRadius**2)continue;
      const q=ctx.nearest(x,z,0);
      const d=ctx.trackMargin?.(x,z,q)??q.d-2.91;
      if(d<-.19||obstructed(x,z))continue;
      const water=ctx.water(x,z,false);if(water&&water.d<water.width)continue;
      const y=ctx.height(x,z,q)-(shorn?.012:.026);
      const edge=min(1,.18+max(0,d)*.85);
      const bank=ctx.bank?.(x,z);
      const grazed=grazing(ctx,x,z);
      const clipped=cats||lion?.89-.16*grazed:foal?.94:gazelle?.72:1;
      const h=(.47+r()*.56)*edge*(short?.46:1)*(bank?1-.84*max(bank.worn,bank.verge):1)*(.64-.35*grazed)*clipped;
      const tint=1-r()**2,scale=.74+.48*r();
      const red=scale*(lush?.13:.26+.31*tint),greenish=scale*(lush?.31:.26+.145*tint),blue=scale*(lush?.054:.083+.11*tint);
      const rot=r()*tau;
      for(let j=0;j<(zone==='marsh'?9:6);j++){
        const a=rot+2.4*j,dx=cos(a),dz=sin(a),w=(.0024+.0055*r())*(cats?.57:crossing?.75:1);
        const len=h*(.42+.72*r()),arc=len*(.08+.51*r()),k=p.length/3;
        // Short, folded straw spreads out over grazed earth among fresh
        // upright shoots. Both take their bend from the same feet.
        const straw=shorn&&j<3;
        const spread=straw?.61+.28*tint:crossing?.08+.4*(1-j/6):0;
        const rootX=x+dx*.075,rootZ=z+dz*.075;
        for(let v=0;v<5;v++){
          const t=v===4?1:v<2?0:.59,f=v===4?0:w*(v%2===0?-1:1);
          const reach=(arc+spread*len)*(straw?t*(.68+.32*t):t*t);
          const light=[.42,.43,.91,.94,1.26][v]+(straw?.21:0);
          p.push(rootX+dx*reach+dz*f+t*t*len*.16,y+t*len*(1-.27*t*arc-spread*t*t),rootZ+dz*reach-dx*f);
          n.push(.62*dx,.77,.62*dz);c.push(red*light,greenish*light,blue*light);rise.push(len);stem.push(t);
        }
        idx.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4);
      }
    }
    if(!p.length)return null;
    const geo=new T.BufferGeometry();geo.setIndex(idx);
    for(const [key,arr,size] of [['position',p,3],['normal',n,3],['color',c,3],['rise',rise,1],['stem',stem,1]])
      geo.setAttribute(key,new T.Float32BufferAttribute(arr,size));
    const mesh=new T.Mesh(geo,fine);mesh.receiveShadow=true;root.add(mesh);
    return {show(on){mesh.visible=on},dispose(){root.remove(mesh);geo.dispose()}};
  }
  // The herd passes one fixed spot. Keep its blades in a single draw
  // so an orbit never has to load more tiles.
  const bed=crossing?blades(crossing.x-patchRadius,crossing.z-patchRadius,rng(1736)):null;
  const road=!!ctx.log?.entry.frames;
  const close=crossing?null:stream(8,2,blades,null,false,road?108:0);
  const mid=stream(size,4,plant,null,true,road?76:0);
  return {
    *prepare(x,z,focus){
      if(close)yield* close.prepare(focus.x,focus.z);
      yield* mid.prepare(x,z);
    },
    update(x,z,focus){close?.(focus.x,focus.z);mid(x,z)},
    dispose(){bed?.dispose();close?.dispose();mid.dispose();map.dispose();mat.dispose();fine.dispose()}
  };
}

// Each family keeps its characteristic fork, lean, canopy and palette
// when a tree changes mesh detail. Younger thorns fill gaps between the
// mature, flat-topped umbrellas and the taller riverine crowns.
const habits=[
  {seed:5917,angle:1.28,width:1.16,arch:.16,fork:.43,lean:.16,slope:.021,leaf:0x8b8756,bark:0x665446,flush:1.03},
  {seed:131,angle:.3,width:.67,arch:.27,fork:.21,lean:.084,slope:.08,leaf:0x6b7234,bark:0x675c45,flush:1.41},
  {seed:40153,open:true,thin:.875,angle:4.52,width:.91,arch:.18,fork:.31,lean:.18,slope:.087,leaf:0x8a8448,bark:0x60564f,flush:.89},
  {seed:313,open:true,thin:1.1,angle:3.27,width:.68,arch:.21,fork:.32,lean:.06,slope:.057,leaf:0x657b42,bark:0x655644,flush:1.46},
  {seed:81053,angle:2.4,width:.59,arch:.32,fork:.23,lean:.12,slope:.11,leaf:0x737933,bark:0x544533,flush:1.36}
];
// Only shapes are shared. The materials, lighting and each instance's
// location and colour still belong to the selected route.
const forms=[];
function family(index){
  if(forms[index])return forms[index];
  const habit=habits[index],{seed}=habit,form=treeForm();
  const lush=seed===313||seed===81053;
  function branches(kind){
    const wood=new Batch(),leaves=new Batch();
    const tree=grove(seed,{wood,leaves,form:kind==='acacia'?form:null});
    if(kind==='acacia')tree.acacia(V(0,0,0),8,habit.width,habit.angle,true,lush,habit);
    else if(kind==='scrub')tree.thorn(1.35,habit.width,habit.leaf);
    else tree.reducedTree(form,kind==='near',habit);
    return {wood:plantGeometry(wood.buffers()),leaves:plantGeometry(leaves.buffers())};
  }
  return forms[index]={acacia:branches('acacia'),near:branches('near'),far:branches('far'),
    scrub:branches('scrub'),stone:{rock:outcrop(index)}};
}
export function prepareWoodland(){
  const i=habits.findIndex((_,n)=>!forms[n]);
  if(i<0)return false;
  family(i);
  return i+1<habits.length;
}


// High and low detail forms reuse the same local tree generators as the
// entrance drive. Instance matrices change only when the jeep enters a cell.
function woodland(root,ctx,mats,plan,scene,sun){
  const species=[],depths={wood:mats.woodDepth,leaves:mats.leafDepth};
  const rock=mineral();
  const dummy=new T.Object3D();
  function variants(kind,capacity){
    const shadows=kind!=='far';
    return habits.map((_,index)=>{
      const group=[];
      for(const [part,geometry] of Object.entries(family(index)[kind])){
        if(!geometry)continue;
        const mesh=new T.InstancedMesh(geometry,part==='rock'?rock:mats[part],capacity);
        mesh.castShadow=mesh.receiveShadow=shadows;
        mesh.customDepthMaterial=depths[part];
        mesh.name='Mara · '+kind;
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        mesh.count=0;root.add(mesh);group.push(mesh);
      }
      const entry={group,capacity,count:0,...makeBatch(group,capacity)};
      species.push(entry);return entry;
    });
  }
  const hero=variants('acacia',14),mid=variants('near',72),far=variants('far',550);
  const shrub=variants('scrub',138),stone=variants('stone',150);
  function rebuild(tiles,x,z){
    const points=[];
    for(const group of tiles.values())for(const p of group){
      const d=hypot(x-p.x,z-p.z);
      if(d<(p.kind==='tree'?746:p.kind==='stone'?180:195))points.push([d,p]);
    }
    points.sort((a,b)=>a[0]-b[0]);
    for(const m of species)m.count=0;
    ctx.canopy?.paint(points,x,z);
    // Use a few extra close models behind a subject. The foreground
    // trees can consume all of the ordinary budget in a dense grove.
    let close=0,portrait=0;
    for(const [d,p] of points){
      const i=p.family;
      // Trees framing a focused animal resolve down to individual
      // branchlets, within the same per-frame geometry budget.
      const focused=closePatch.strength>.012&&p.kind==='tree'?
        hypot(p.x-closePatch.x,p.z-closePatch.z):Infinity;
      const m=p.kind==='stone'?stone[i]:p.kind==='scrub'?shrub[i]:
        ((d<76||p.size>1.64&&d<114||focused<36)&&close++<18||focused<75&&portrait++<8)&&hero[i].count<14?hero[i]:
          (d<194||focused<172)&&mid[i].count<72?mid[i]:far[i];
      if(m.count>=m.capacity)continue;
      dummy.position.set(p.x,p.y-.026,p.z);
      dummy.rotation.set(0,p.a,0);
      dummy.scale.set(p.size*p.stretch,p.size,p.size*(p.family===0?1.21:1));
      dummy.updateMatrix();
      m.plant(m.count++,dummy.matrix,p.colour);
    }
    for(const m of species)m.rebuild(m.count);
  }
  const release=standFrustum(scene,sun,species,ctx);
  const update=stream(48,16,plan.tile,rebuild,true,ctx.log?.entry.frames?192:0);
  return {update,dispose(){
    release();update.dispose();plan.dispose();
    for(const m of species)for(const mesh of m.group){
      root.remove(mesh);mesh.dispose();
    }
    for(const m of Object.values(mats))m.dispose();
    rock.dispose();
  }};
}

export function buildBush(parent,ctx,sun,sky){
  const root=new T.Group();root.name='Regional scenery';parent.add(root);
  const clock={value:0},waterTime={value:0};
  const mats=materials(clock,sky),river=waterways(root,ctx,waterTime,sky),places=sites(root,ctx,mats);
  const plan=planting(ctx),{obstructed}=plan;
  const picnicSite=lunchScenery(root,ctx,mats),forks=riverGrove(root,ctx,mats),browse=feedingGrove(root,ctx,mats);
  const trees=woodland(root,ctx,mats,plan,parent.parent??parent,sun);
  const grass=meadow(root,ctx,clock,obstructed),photo=ctx.riverPhoto;
  const grassy=(x,z,edge,wearLimit=.3)=>{
    const q=ctx.nearest(x,z,0);
    const space=ctx.trackMargin?.(x,z,q)??q.d-3.24;
    if(space<edge||obstructed(x,z))return;
    const wet=ctx.water(x,z,false);
    if(wet&&wet.d<wet.width+1.13)return;
    const bank=ctx.bank?.(x,z);
    if(bank&&(bank.worn>wearLimit||bank.verge>.7))return;
    const lush=green(habitat(ctx,x,z));
    const h=(lush?1.243:1.108)*(1-.72*(grazing(ctx,x,z)))*
      (.646+.592*T.MathUtils.smoothstep(space,.09,.786)-.167*T.MathUtils.smoothstep(space,4,11));
    const crop=photo ? .86*(1-.76*(bank?.worn??0)) : 1;
    return {h:h*crop,y:ctx.height(x,z,q),green:lush};
  };
  const tips=seedHeads(root,clock,(x,z)=>grassy(x,z,.21,photo ? .89 : .3),ctx.climate);
  const drift=tussocks(root,clock,ctx.climate,(x,z)=>grassy(x,z,.814),!!photo,!!ctx.log?.entry.frames);
  function update(t,metres){
    clock.value=ctx.animalTime??t;waterTime.value=t;
    const view=ctx.free?(ctx.flight?.ground??ctx.driver):ctx.along(metres);
    const {x,z}=view;
    river.update(x,z);places.update(x,z);picnicSite.update(x,z,t);forks.update(x,z,t);browse.update(x,z);trees.update(x,z);
    // The car remains parked across the water during the photograph.
    // Cover both banks and spend the fine-blade budget around the herd.
    const field=photo&&ctx.passage?ctx.passage.r:view,focus=photo?.subject??view;
    grass.update(field.x,field.z,focus);drift(field.x,field.z);tips(focus.x,focus.z,!!ctx.flight);
  }
  update.roadside=function*(point){
    yield* grass.prepare(point.x,point.z,point);
    yield* drift.prepare(point.x,point.z);
  };
  update.prepare=function*(view,t){
    const {x,z}=view;
    yield* trees.update.prepare(x,z);
    const field=photo&&ctx.passage?ctx.passage.r:view,focus=photo?.subject??view;
    yield* grass.prepare(field.x,field.z,focus);
    yield* drift.prepare(field.x,field.z);yield;
    tips(focus.x,focus.z,!!ctx.flight);yield;
    yield* river.prepare(x,z);yield;
    places.update(x,z);picnicSite.update(x,z,t);forks.update(x,z,t);browse.update(x,z);
  };
  update.dispose=()=>{
    picnicSite.dispose();drift.dispose();tips.dispose();grass.dispose();forks.dispose();browse.dispose();trees.dispose();river.dispose();places.dispose();
    root.removeFromParent();
  };
  return update;
}
