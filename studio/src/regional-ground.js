import {finishSurface} from './mesh-surface.js';
import {roadTufts} from './stubble.js';
import {landLayer} from './view-layers.js';
// A moving window of the actual reserve height grid. Distances along the
// chosen route are only used for the tracks and habitats, never as a tile key.
import {meetRidge} from './ridges.js';
import {fieldAir} from './air.js';
import {closePatch,contactSoil} from './underfoot.js';
import {groundFinish} from './soil-sampling.js';
import {wheelRelief,roadStone,granules} from './spoor-ground.js';
import * as T from 'three';
import {tuftShade} from './tussocks.js';
import {canopyMap,landSampling} from './woodland.js';
import {standDensity} from './worldcover.js';
import {drop,campEdge,onEstate} from './forecourt.js';
import {gateVerge,toGate} from './entry.js';
import {scans,portalLight} from './surfaces.js';
import {mapped, segmentIndex,exposure} from './reserve.js';

const {floor, abs, max, min, sin, cos} = Math;
const {smoothstep} = T.MathUtils;
const CELLS=20, ROW=CELLS+1, COUNT=ROW*ROW;
const OUTER=1280, EXTENT=2130;
const pigments={
  plains:0xceaf72, savanna:0xbc9f63, river:0x868747, marsh:0x909a55,
  ridge:0xbb9e66, village:0xad8252, camp:0x948858
};
const wetMud=new T.Color(0x76533c),dryBank=new T.Color(0xb38c64);
const tones=Object.fromEntries(Object.entries(pigments).map(([name,n])=>[name,new T.Color(n)]));
let nearbyRoad;

// Collapse alternate edge vertices only when the next tile uses a grid
// twice as wide. The resulting faces share the exact same edge positions,
// including on a slope where interpolating the fine edge would leave cracks.
function topology(mask){
  const indices=[];
  function vertex(x,z){
    if((x===0&&(mask&1))||(x===CELLS&&(mask&2)))z-=z&1;
    if((z===0&&(mask&4))||(z===CELLS&&(mask&8)))x-=x&1;
    return x+z*ROW;
  }
  const face=(a,b,c)=>{if(a!==b&&b!==c&&c!==a)indices.push(a,b,c)};
  for(let z=0;z<CELLS;z++)for(let x=0;x<CELLS;x++){
    const a=vertex(x,z),b=vertex(x+1,z),c=vertex(x,z+1),d=vertex(x+1,z+1);
    face(a,c,b);face(b,c,d);
  }
  return Uint16Array.from(indices);
}
const topologyByMask=Array.from({length:16},(_,i)=>topology(i));

// Under the dry canopy the ground stays cool and dark even after the moving
// shadows have left. A single-channel texture of canopy footprints also
// grounds distant trees beyond the detailed shadow camera's reach.
function canopyField(){
  const n=768,metres=1.25;
  const texture=new T.DataTexture(new Uint8Array(n*n),n,n,T.RedFormat);
  const origin=new T.Vector2();
  texture.minFilter=texture.magFilter=T.LinearFilter;
  texture.needsUpdate=true;
  function stamp(x,z,r,strength){
    const p=(x-origin.x)/metres-.5,q=(z-origin.y)/metres-.5;
    const w=max(.9,r/metres),storage=texture.image.data;
    for(let j=max(0,floor(q-w));j<=min(n-1,q+w);j++)
      for(let i=max(0,floor(p-w));i<=min(n-1,p+w);i++){
        const d=((i-p)**2+(j-q)**2)/(w*w);
        if(d>=1)continue;
        const a=strength*(1-d)**2;
        storage[j*n+i]+=floor(a*(255-storage[j*n+i]));
      }
  }
  const uniforms={canopyMap:{value:texture},canopyOrigin:{value:origin}};
  const shader=`uniform sampler2D canopyMap; uniform vec2 canopyOrigin;
    float canopy(vec2 xz){
      vec2 uv=(xz-canopyOrigin)/${(n*metres).toFixed(1)};
      vec2 b=abs(uv-.5);
      return texture2D(canopyMap,uv).r*(1.-smoothstep(.41,.5,max(b.x,b.y)));
    }
  `;
  return {uniforms,shader,paint(points,x,z){
    origin.set((floor(x/metres)-n/2)*metres,(floor(z/metres)-n/2)*metres);
    texture.image.data.fill(0);
    for(const [d,p] of points){
      if(d>490)break;
      const k=p.size;
      if(p.kind==='tree'){
        stamp(p.x,p.z,8.2*k,.41);
        stamp(p.x,p.z,3.4*k,.68);
      }else if(p.kind==='scrub')stamp(p.x,p.z,2*k,.64);
      else if(k>.55)stamp(p.x,p.z,k*1.44,.72);
    }
    texture.needsUpdate=true;
  },dispose(){texture.dispose()}};
}

function landscape({soil,norm,sphere},clock,shade,climate,frame,ridge){
  const mat=new T.MeshStandardMaterial({
    roughness:.95,normalMap:norm,normalScale:new T.Vector2(.79,.79),vertexColors:true
  });
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shade.uniforms,climate);
    shader.uniforms.tarSurface={value:scans.road};
    shader.uniforms.laterite={value:scans.laterite};
    shader.uniforms.ragged={value:scans.rut};
    shader.uniforms.entrance={value:new T.Vector4(drop.x,drop.z,cos(drop.angle),sin(drop.angle))};
    shader.uniforms.habitatMap={value:canopyMap()};
    // Reuse fieldAir's sampler. With all the spotlights switched on,
    // the night drive can reach WebGL's 16 texture units per fragment.
    shader.uniforms.timeOfDay=clock;
    shader.vertexShader='attribute vec4 road; attribute vec2 axleAxis; varying vec2 tangent; varying vec4 track; varying vec2 site;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\ntrack=road; tangent=axleAxis; site=position.xz;'
    );
    shader.fragmentShader=landSampling+granules+shade.shader+'uniform vec4 entrance; uniform sampler2D tarSurface; uniform float timeOfDay,rainAmount,greenAmount; varying vec2 tangent; varying vec4 track; varying vec2 site;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=site;
      float viewDistance=distance(cameraPosition.xz,p);
      // Sample the gravel scan at three scales with different axes. A
      // mottled compact surface in the ruts gives way to rough shoulders.
      vec3 rock=fieldTexture(soilGrain,p*.25);
      float grain=rock.r-.48;
      float scuff=fieldTexture(soilGrain,mat2(.51,-.83,.83,.51)*p*.667).r-.48;
      vec2 hill=texture2D(lowEddies,p*.000121).rg-.5;
      vec2 bend=texture2D(lowEddies,p*.00064+hill*.032).rg-.5;
      vec2 clump=texture2D(lowEddies,p*.00319+bend*.011).rg-.5;
      float clod=fieldTexture(soilGrain,mat2(.92,.4,-.4,.92)*p*.059+bend*.32+.35).r-.48;
      float wash=texture2D(soilGrain,mat2(.34,.94,-.94,.34)*p*.0091+hill*.3+.72).r-.48;
      float shade=texture2D(soilGrain,p*.00147+bend*.034).r-.48;
      wash+=.16*bend.r+.104*clump.g;
      shade+=.23*hill.g;
      float dirtNoise=clod+.72*grain+.32*scuff;
      // Gate traffic fans out into two passing lanes before the fork.
      float narrow=(1.-smoothstep(79.,109.,-gateAt.z))*smoothstep(9.,28.,-gateAt.z)
        *(1.-smoothstep(11.,26.,abs(gateAt.x)));
      float m=mix(track.x,-gateAt.z,narrow);
      float wander=mix(.08*sin(m*.26)+.056*sin(m*.66)+.13*clod,.072*sin(m*.61)+.056*sin(m*.223),narrow);
      float side=abs(track.z+wander);
      float d=max(side,track.y);
      float edge=d+1.085*dirtNoise+.667*wash+.175*sin(m*.19+.71*track.z)+.14*sin(m*.46-.82*track.z);
      float lane=1.-smoothstep(2.18,3.13,edge+narrow*(.74-.17*sin(m*.32)));
      float branch=1.-smoothstep(1.43,2.36,track.w+.69*dirtNoise);
      float cover=max(lane*(1.-smoothstep(200.,650.,viewDistance)),branch*(1.-smoothstep(98.,182.,viewDistance)));
      float wheels=abs(side-(1.-narrow)*(1.17-.055*sin(m*.13))+.09*dirtNoise);
      float stripe=abs(wheels-.828);
      float rut=(1.-smoothstep(.12,.37,stripe))*(.83+.17*sin(m*.195+side*2.));
      float pair=1.-smoothstep(.13,.39,abs(track.w-.87+.15*dirtNoise));
      rut=mix(pair,rut,lane);
      float bank=1.-smoothstep(.025,.104,abs(stripe-.36)+.06*grain);
      // Broken islands of weathered grass recur on the high ground between
      // tyre impressions. Gravel and exposed roots soften each shoulder.
      float dryClumps=smoothstep(-.12,.19,wash+.69*grain+.52*scuff+.6*clod);
      float rib=(1.-smoothstep(.07,.56,wheels+.46*dirtNoise))*mix(dryClumps,
        smoothstep(-.25,.16,wash+.54*grain+.55*clod+.162*sin(m*.649)),narrow)*lane;
      float fringe=smoothstep(2.17,2.68,edge)*dryClumps*lane;
      vec3 earth=mix(vec3(.328,.143,.073),vec3(.592,.343,.21),.477+.36*rut+.43*wash);
      earth=mix(earth,vec3(.289,.217,.115),.84*rib+.76*fringe);
      float embedded=1.+(scuff*.92+grain*1.42)*(1.-rut*.45)+clod*.6+wash*.63;
      earth*=max(.26,embedded-.117*bank*lane);
      float offset=mix(side-1.17+.055*sin(m*.13),track.z+wander,narrow);
      float phase=m+(1.-narrow)*3.75*smoothstep(-.45,.45,track.z);
      vec3 bed=trackColour(p,phase,offset,dirtNoise,wash,viewDistance);
      // A single world-space coordinate collapses on tracks that run
      // across it. Blend an orthogonal coordinate where that happens.
      vec3 turning=trackColour(p,dot(p,vec2(.74,-.67))+.63*side,offset,dirtNoise,wash,viewDistance);
      bed=mix(turning,bed,max(tangent.x,narrow));
      earth=mix(earth,bed,.861*lane*(1.-.54*rib-.41*fringe));
      earth=hardpack(earth,p,rut,wash,viewDistance);
      vec3 grass=diffuseColor.rgb;
      float wetSoil=smoothstep(-.072,.022,grass.g-grass.r);
      earth*=mix(vec3(1.04,.975,.949),vec3(.71,.83,.86),wetSoil);
      float fleck=clump.x+.52*clump.y+.32*bend.y;
      float pale=smoothstep(.06,.46,bend.g*.63+hill.x*.7+clump.g*.35+.36*shade);
      grass=mix(grass,vec3(.54,.366,.148),.47*pale);
      float green=smoothstep(.09,.29,shade+.73*wash+.44*clod+.079*fleck);
      grass=mix(grass,vec3(.178,.187,.072),green*.76);
      grass=mix(grass,vec3(.375,.226,.124),smoothstep(.1,.35,-wash+.64*clod)*.58);
      // New growth does not cover every hill. Patches of straw remain
      // on higher ground, interspersed with fresh grass in the valleys.
      float growth=greenAmount*(.42+.56*smoothstep(-.28,.09,shade+.56*wash+.24*clod));
      grass=mix(grass,vec3(.149,.246,.055)*(1.+.36*wash+.7*shade),growth);
      float bale=fieldTexture(soilGrain,p*.173+bend*.127).g-.684;
      float flecks=fieldTexture(soilGrain,mat2(.38,.92,-.92,.38)*p*.041+hill*.31).g-.684;
      grass*=max(.32,.97+grain*.48+scuff*.32+clod*.56+wash*.72+shade*.65+.11*fleck+bale*.89+flecks*.84);
      float wooded=habitat(p+14.*bend+12.*clump);
      grass=mix(grass,vec3(.072,.093,.028)*(.89+.72*grain+.46*bend.g),wooded*.68);
      grass=fromAbove(grass,p,bend,clump,wooded,growth);
      // Break the grassy edge with exposed sediment and a narrow band
      // of newly wet clay. Width is the same profile used by river fauna.
      float wrack=tangent.y+.98*grain+1.32*wash+1.09*clod+.76*scuff;
      float flood=1.-smoothstep(.18,2.05,wrack);
      float mudLight=max(.27,.86+.64*grain+.69*scuff+.41*clod+.39*shade);
      vec3 clay=mix(vec3(.069,.044,.025),vec3(.254,.159,.085),smoothstep(-.47,1.73,wrack));
      grass=mix(grass,clay*mudLight,.91*flood);
      float dust=1.-smoothstep(2.85,4.72,edge+.92*wash);
      grass=mix(grass,earth,.31*dust*(1.-smoothstep(200.,650.,viewDistance)));
      float cloud=texture2D(soilGrain,p*.00063+timeOfDay*vec2(.00021,-.00015)).r;
      vec3 light=mix(vec3(.74,.78,.84),vec3(1.09,1.056,1.017),smoothstep(.27,.61,cloud));
      vec3 canopyShade=mix(vec3(1.),vec3(.21,.27,.31),canopy(p));
      // Water collects along the worn tyre impressions. Break the sky
      // reflection with exposed gravel, then fade it into the distance.
      float wet=rainAmount*(.49+.43*rut+.08*wash);
      float slick=cover*smoothstep(.48,.95,wet+.73*clod+.52*wash+.29*grain)
        *rainAmount*(1.-smoothstep(39.,83.,viewDistance));
      earth*=1.-.19*greenAmount-.46*wet;
      float extent=1.-smoothstep(82.,201.,length(gateAt.xz));
      grass*=mix(vec3(1.),vec3(1.113,1.138,1.202),extent*(1.-greenAmount))*(1.-.16*rainAmount);
      earth*=mix(vec3(1.),vec3(.965,1.073,1.145),extent);
      diffuseColor.rgb=mix(grass,earth,cover)*light*canopyShade;
      if(distance(site,entrance.xy)<142.){
        vec2 here=mat2(entrance.z,entrance.w,-entrance.w,entrance.z)*(site-entrance.xy);
        vec2 plot=abs(here-vec2(5.,-54.))-vec2(57.,50.);
        float parcel=1.-smoothstep(.0,5.1,max(plot.x,plot.y)+.38*clod);
        vec3 turf=mix(vec3(.064,.087,.021),vec3(.195,.228,.062),smoothstep(-.11,.24,clump.x+.48*wash));
        diffuseColor.rgb=mix(diffuseColor.rgb,turf*(.89+.61*grain+.44*scuff+.47*wash)*light*canopyShade,parcel);
        float parking=1.-smoothstep(9.,11.,length(here*vec2(.91,1.18))+.42*grain);
        vec3 pad=mix(earth,vec3(.416,.278,.164)*(.96+.57*grain+.22*scuff+.46*wash),.65);
        diffuseColor.rgb=mix(diffuseColor.rgb,pad*light*canopyShade,parking*(1.-smoothstep(3.,6.,-here.y)));
      }
      if(max(abs(gateAt.x),abs(gateAt.z))<33.){
        vec4 paving=gateDrive(tarSurface,soilGrain,gateAt.xz,earth,hill,bend,clump,wash,grain,clod,dirtNoise,viewDistance);
        diffuseColor.rgb=mix(diffuseColor.rgb,paving.rgb*light*(1.-.37*wet),paving.a);
        slick=max(slick,paving.a*rainAmount*smoothstep(.11,.75,grain+.52));
      }
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.19,slick);
    `).replace('#include <opaque_fragment>',`
      float grazing=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),4.);
      outgoingLight=mix(outgoingLight,vec3(.33,.39,.46)*canopyShade,slick*(.09+.63*grazing));
      #include <opaque_fragment>
    `);
    tuftShade(shader,climate.greenAmount,'site');
    contactSoil(shader,'site');
    groundFinish(shader,soil,scans);
    fieldAir(shader,sphere.material.uniforms);
    portalLight(shader,true,frame);
    meetRidge(shader,ridge);
  };
  return mat;
}

// Use smooth colour changes on either side of short river and woodland
// intervals. Cache by station rather than calling zone() at every sample.
function roadColours(ctx){
  const colors=[];
  for(let s=0;s<=ctx.length+100;s+=20){
    const c=new T.Color(0x000000);
    for(const k of [-60,-40,-20,0,20,40,60]){
      const type=ctx.zone(max(0,min(s+k,ctx.length)));
      c.add(tones[type]??tones.savanna);
    }
    colors.push(c.multiplyScalar(1/7));
  }
  return colors;
}

// A self-drive has no centre line. Sample habitats on a fixed world grid
// and blend across the four corners, even if we approach by another track.
function areaColours(ctx){
  const grid=new Map(),other=new T.Color();
  function sample(i,j){
    const key=i*100000+j;
    if(!grid.has(key)){
      if(grid.size>10000)grid.clear();
      const tone=i*i+j*j<=3?tones.plains:tones[ctx.zoneAt(i*80,j*80)]??tones.savanna;
      const edge=standDensity(i*80,j*80,65);
      grid.set(key,tone.clone().lerp(tones.river,.66*edge));
    }
    return grid.get(key);
  }
  return (x,z,tint)=>{
    const a=floor(x/80),b=floor(z/80),u=x/80-a,v=z/80-b;
    tint.copy(sample(a,b)).lerp(sample(a+1,b),u);
    other.copy(sample(a,b+1)).lerp(sample(a+1,b+1),u);
    tint.lerp(other,v);
  };
}

function tilesFor(x,z,focus,reach){
  const patches=[];
  function divide(a,b,size){
    const h=size*.5;
    const distance=max(abs(x-a-h),abs(z-b-h))-h;
    if(distance>EXTENT)return;
    // The terrain must carry a hoof even when seen through long glass.
    // Keep both ford banks at a fixed resolution rather than chasing
    // each animal's position as it crosses the channel.
    let interest=focus?max(abs(focus.x-a-h),abs(focus.z-b-h))-h:Infinity;
    if(reach){
      const x=a+h-reach.x,z=b+h-reach.z;
      const u=abs(x*reach.nx+z*reach.nz),v=abs(x*reach.dx+z*reach.dz);
      interest=min(interest,max(abs(u-reach.width)-size*.71,v-size*.71-9));
    }
    const fine=size>CELLS*.5&&interest<1.25*size;
    if(fine||size>CELLS&&distance<size||size>CELLS*.25&&size<=CELLS&&distance<size*1.15){
      divide(a,b,h);divide(a+h,b,h);divide(a,b+h,h);divide(a+h,b+h,h);
    }else patches.push({a,b,size});
  }
  for(let i=floor((x-EXTENT)/OUTER);i<=floor((x+EXTENT)/OUTER);i++)
    for(let j=floor((z-EXTENT)/OUTER);j<=floor((z+EXTENT)/OUTER);j++)
      divide(i*OUTER,j*OUTER,OUTER);
  return patches;
}

function groove(x,z,d,side,m){
  if(d>3.3||abs(x)+abs(z)<64&&gateVerge(x,z)<1||x*x+z*z<460||
      onEstate(x,z)&&campEdge(x,z)<.01)return 0;
  const pair=wheelRelief(m,side,true);
  if(x*x+z*z>12544)return pair;
  const p=toGate(x,z);
  if(p.z> -20||abs(p.x)>11)return pair;
  const t=smoothstep(-p.z,79,109);
  return t*pair+(1-t)*wheelRelief(-p.z,side);
}
function gravel(parent,ctx){
  const [rock,mat]=roadStone();
  const m=new T.Object3D();
  const group=new T.InstancedMesh(rock,mat,ctx.free?1720:880);
  const shade=new T.Color();
  group.name='Roadside gravel';
  group.instanceMatrix.setUsage(T.DynamicDrawUsage);
  group.receiveShadow=true;group.frustumCulled=false;
  parent.add(group);
  // Keep the stones fixed at forks and when reversing. Only populate new
  // 16 m cells and drop the cells that have left the local window.
  if(ctx.free){
    const tiles=new Map();
    function scatter(a,b){
      let seed=Math.imul(a,149233)^Math.imul(b,193939)^342467;
      const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
      const stones=[];
      for(let i=0;i<915;i++){
        const x=(a+random())*16,z=(b+random())*16,q=ctx.nearest(x,z,0);
        if(onEstate(x,z)&&campEdge(x,z)<.01)continue;
        if(q.d>3.38||abs(abs(q.d-1.18)-.83)<.18&&random()>.34)continue;
        const w=.015+random()**4*(q.d<1.82?.046:.098);
        m.position.set(x,ctx.height(x,z,q)+groove(x,z,q.d,q.side,x*.67+z*.74)+.004,z);
        m.rotation.set(random()*.46,random()*6.28,random()*.23);
        m.scale.set(w,w*.38,w*.71);m.updateMatrix();
        const color=shade.setHex([0x90694e,0xc6a280,0x886948,0xd0b392,0x8b7a6a][floor(random()*5)]).multiplyScalar(.6+random());
        stones.push({x,z,matrix:m.matrix.clone(),color:color.clone()});
      }
      return stones;
    }
    let oldX,oldZ;
    return ()=>{
      const {x,z}=ctx.flight?.ground??ctx.driver,cx=floor(x/16),cz=floor(z/16);
      if(cx===oldX&&cz===oldZ)return;
      oldX=cx;oldZ=cz;
      const keep=new Set(),stones=[];
      for(let a=cx-2;a<=cx+2;a++)for(let b=cz-2;b<=cz+2;b++){
        const key=a*100000+b;
        keep.add(key);
        if(!tiles.has(key))tiles.set(key,scatter(a,b));
        stones.push(...tiles.get(key));
      }
      for(const key of tiles.keys())if(!keep.has(key))tiles.delete(key);
      if(stones.length>group.instanceMatrix.count){
        const distance=p=>(x-p.x)**2+(z-p.z)**2;
        stones.sort((a,b)=>distance(a)-distance(b));
      }
      group.count=min(group.instanceMatrix.count,stones.length);
      for(let i=0;i<group.count;i++){
        group.setMatrixAt(i,stones[i].matrix);
        group.setColorAt(i,stones[i].color);
      }
      group.instanceMatrix.needsUpdate=true;
      if(group.instanceColor)group.instanceColor.needsUpdate=true;
    };
  }
  let last=-Infinity;
  return s=>{
    const cell=floor(s/22);
    if(cell===last)return;
    last=cell;
    let count=0;
    for(let k=cell-2;k<=cell+2;k++){
      let seed=k^342467;
      const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
      for(let i=0;i<176;i++){
        const d=(k+random())*22;
        const side=(random()-.5)*8.62;
        const p=ctx.along(d,side);
        const w=.012+random()**4*(abs(side)<2?.039:.099);
        m.position.set(p.x,p.y+groove(p.x,p.z,abs(side),side,d)+.004,p.z);
        m.rotation.set(random()*.46,random()*6.28,random()*.23);
        m.scale.set(w,w*.38,w*.71);
        m.updateMatrix();
        group.setMatrixAt(count,m.matrix);
        group.setColorAt(count++,shade.setHex(random()>.46?0x89674b:0xb88f69).multiplyScalar(.55+random()));
      }
    }
    group.instanceMatrix.needsUpdate=true;
    group.instanceColor.needsUpdate=true;
  };
}

export function buildGround(parent,ctx,textures,frame,ridge){
  if(!ctx.free)nearbyRoad??=segmentIndex(mapped,82);
  const world=new T.Group();
  world.name='Mara • ground';
  parent.add(world);
  const shade=ctx.canopy=canopyField();
  const clock={value:0},material=landscape(textures,clock,shade,ctx.climate,frame,ridge);
  if(ctx.riverPhoto)material.defines={...material.defines,MARA_RIVER_GRASS:1};
  const updateStones=gravel(world,ctx);
  const tuftAt=(x,z)=>{
    const q=ctx.nearest(x,z,0);
    if(q.d>3.18||onEstate(x,z)&&campEdge(x,z)<1)return;
    const m=ctx.free?x*.67+z*.74:q.s;
    const height=()=>ctx.height(x,z,q)+groove(x,z,q.d,q.side,m);
    if(x*x+z*z<12544){
      const g=toGate(x,z);
      if(g.z>-31&&g.z<35)return;
      if(g.z<-31&&abs(g.x)<9&&g.z>-102){
        const d=-g.z;
        const offset=q.side+.072*sin(d*.61)+.056*sin(d*.223);
        return {height,offset,along:d,extent:smoothstep(d,31,44)*(1-smoothstep(d,83,103))};
      }
    }
    const offset=abs(q.side+.08*sin(m*.26)+.056*sin(m*.66))-1.17+.055*sin(m*.13);
    if(q.d<.72||abs(offset)<.51&&abs(sin(x*.172+z*.253))<.48)return;
    return {height,offset,along:m,extent:abs(offset)<1?.74:1};
  };
  tuftAt.crosses=(x,z)=>ctx.nearest(x,z,0).d<16;
  const stubble=roadTufts(world,tuftAt,ctx.climate);
  const colors=ctx.free?areaColours(ctx):roadColours(ctx),pasture=new T.Color(),tint=new T.Color();
  const extensions=ctx.free?[]:[ctx.along(0),ctx.along(ctx.length)]
    .map((p,i)=>({...p,s:i*ctx.length,cos:cos(p.angle),sin:sin(p.angle),sign:i?1:-1}));
  function trackMargin(x,z,q=ctx.nearest(x,z,0)){
    const d=q.d;
    if(ctx.free){
      if(abs(x)+abs(z)<45)return min(d-2.88,gateVerge(x,z));
      if(x*x+z*z<12544){
        const p=toGate(x,z);
        if(p.z< -24&&abs(p.x)<15)return d-2.88+(1-smoothstep(-p.z,79,109))*smoothstep(-p.z,24,42)*1.05;
      }
      return d-2.88;
    }
    let dist=min(d-3.24,nearbyRoad(x,z,0).d-1.92);
    for(const p of extensions){
      const u=x-p.x,v=z-p.z;
      if(abs(u)>105||abs(v)>105)continue;
      const along=(-u*p.sin-v*p.cos)*p.sign;
      if(along>0)dist=min(dist,abs(u*p.cos-v*p.sin)+.19*max(0,along-68)-3.24);
    }
    return dist;
  }
  ctx.trackMargin=trackMargin;
  const live=new Map();
  const id=(a,b,size)=>a+' '+b+' '+size;

  function populate(a,b,size){
    const g=new T.BufferGeometry(),step=size/CELLS;
    const vertex=new T.BufferAttribute(new Float32Array(COUNT*3),3);
    const color=new T.BufferAttribute(new Float32Array(COUNT*3),3);
    const detail=new T.BufferAttribute(new Float32Array(COUNT*4),4);
    const axis=new T.BufferAttribute(new Float32Array(COUNT*2),2);
    const uv=new T.BufferAttribute(new Float32Array(COUNT*2),2);
    let i=0;
    for(let row=0;row<=CELLS;row++)for(let col=0;col<=CELLS;col++,i++){
      const x=a+col*step,z=b+row*step;
      const q=ctx.nearest(x,z,0);
      let {s,d,side}=q;
      // Continue beyond the checkpoint and arrival pins. This avoids
      // painting a circle in the middle of the road at either terminus.
      for(const p of extensions){
        const u=x-p.x,v=z-p.z;
        if(abs(u)>105||abs(v)>105)continue;
        const along=-u*p.sin-v*p.cos,lateral=u*p.cos-v*p.sin;
        const offset=along*p.sign;
        const dist=abs(lateral)+.19*max(0,offset-68);
        if(offset>0&&dist<d){s=p.s+along;side=lateral;d=dist}
      }
      // Every track is driveable. A continuous texture phase prevents tyre
      // marks from flickering where the local chainage resets at a junction.
      if(ctx.free)s=x*.67+z*.74;
      const seg=q.segment;
      axis.setX(i,ctx.free&&seg?smoothstep(abs(.67*seg.dx+.74*seg.dz)/seg.l,.386,.822):1);
      const branch=!ctx.free&&step<=8?nearbyRoad(x,z,0).d:32;
      let wet;
      if(step<=2&&q.d>4)wet=ctx.water?.(x,z,false);
      const margin=wet?wet.d-wet.width:13;
      axis.setY(i,min(13,margin));
      let y=q.d<12?ctx.height(x,z,q):ctx.terrain(x,z);
      if(d<3.3&&step<1.5)y+=groove(x,z,d,side,s);
      if(ctx.free)colors(x,z,tint);
      else{
        const tone=max(0,min(ctx.length,s))*.05,k=floor(tone);
        tint.copy(colors[k]).lerp(colors[k+1],tone-k);
      }
      const mix=smoothstep(d,45,168)*(ctx.free?.47:1);
      if(mix>0){
        const green=.5+.29*sin((x+z)*.0018)+.23*cos((x-z)*.00271);
        pasture.copy(tones.plains).lerp(tones.savanna,green).lerp(tones.ridge,smoothstep(y,230,345));
        tint.lerp(pasture,mix);
      }
      const bed=ctx.bank?.(x,z);
      if(bed&&bed.k>.02){
        const d=abs(bed.u)-bed.width;
        const bare=1-smoothstep(d,3,9);
        tint.lerp(dryBank,bed.k*max(.96*bed.worn,.96*bare,.21*bed.verge));
        tint.lerp(wetMud,bed.k*(1-smoothstep(d,-.6,2.12)));
      }
      if(ctx.free)tint.multiplyScalar(1-min(.21,1.8*exposure(x,z)));
      vertex.setXYZ(i,x,y,z);
      color.setXYZ(i,tint.r,tint.g,tint.b);
      uv.setXY(i,x*.25,z*.25);
      // Signed distances interpolate through the centre of the track. Keep a
      // lower bound from the unsigned distance to reject false zeroes in bends.
      detail.setXYZW(i,s,min(36,d-.615*min(32,step)),max(-36,min(36,side)),min(36,branch));
    }
    g.setAttribute('position',vertex);
    g.setAttribute('color',color);
    g.setAttribute('road',detail);
    g.setAttribute('axleAxis',axis);
    g.setAttribute('uv',uv);
    g.setIndex(new T.BufferAttribute(topologyByMask[0].slice(),1).setUsage(T.DynamicDrawUsage));
    finishSurface(g);
    const mesh=new T.Mesh(g,material);
    mesh.receiveShadow=true;
    mesh.layers.set(landLayer);
    mesh.name='Mara • '+step+' m terrain';
    world.add(mesh);
    return {mesh,mask:0};
  }
  let oldX,oldZ,oldView,oldReach;
  const movingReplay=!!ctx.log?.entry.frames;
  // A road replay covers a short, finite strip. A tile just behind the
  // jeep can be needed again on the next pointermove. Keep a bounded
  // reserve of inactive tiles only on these drives.
  const parked=new Map();
  function* refresh(t,metres,ahead){
    clock.value=t;
    const pos=ahead??(ctx.free?(ctx.flight?.ground??ctx.driver):ctx.along(metres));
    if(!ahead){updateStones(metres);stubble(pos.x,pos.z,!!ctx.flight)}
    const near=CELLS*.25;
    const x=floor(pos.x/near)*near+near/2,z=floor(pos.z/near)*near+near/2;
    const river=ctx.passage?.r;
    const reach=river&&(pos.x-river.x)**2+(pos.z-river.z)**2<139**2?river:null;
    const study=closePatch.strength>.23&&!reach&&
      (closePatch.x-x)**2+(closePatch.z-z)**2<168**2;
    const ax=study?floor(closePatch.x/15)*15+7.5:0,az=study?floor(closePatch.z/15)*15+7.5:0;
    const view=study?ax+' '+az:'';
    if(x===oldX&&z===oldZ&&view===oldView&&reach===oldReach)return;
    oldX=x;oldZ=z;oldView=view;oldReach=reach;
    const patches=tilesFor(x,z,study?{x:ax,z:az}:null,reach);
    const needed=new Set(patches.map(({a,b,size})=>id(a,b,size)));
    for(const [key,{mesh}] of live)if(!needed.has(key)){
      mesh.removeFromParent();
      if(movingReplay){
        parked.set(key,live.get(key));
        if(parked.size>520){
          const [retired,block]=parked.entries().next().value;
          block.mesh.geometry.dispose();parked.delete(retired);
        }
      }else mesh.geometry.dispose();
      live.delete(key);
    }
    for(const {a,b,size} of patches){
      const key=id(a,b,size);
      let block=live.get(key);
      if(!block){
        if(parked.has(key)){
          block=parked.get(key);parked.delete(key);world.add(block.mesh);
        }else{
          block=populate(a,b,size);
          yield;
        }
        live.set(key,block);
      }
      const twice=size*2;
      const larger=(u,v)=>needed.has(id(floor(u/twice)*twice,floor(v/twice)*twice,twice));
      const mask=+larger(a-1,b)+2*larger(a+size,b)+4*larger(a,b-1)+8*larger(a,b+size);
      if(mask!==block.mask){
        const g=block.mesh.geometry,indices=topologyByMask[mask];
        g.index.array.set(indices);
        g.index.needsUpdate=true;
        g.setDrawRange(0,indices.length);
        block.mask=mask;
      }
    }
  }
  const update=(t,metres)=>{for(const _ of refresh(t,metres)){}};
  update.prepare=refresh;
  update.dispose=()=>{
    for(const {mesh} of parked.values())mesh.geometry.dispose();
    parked.clear();
    world.removeFromParent();
    world.traverse(o=>{
      if(o.isInstancedMesh)o.dispose();
      o.geometry?.dispose();
      if(o.material&&o.material!==material)o.material.dispose();
    });
    material.dispose();live.clear();
    shade.dispose();if(ctx.canopy===shade)delete ctx.canopy;
    if(ctx.trackMargin===trackMargin)delete ctx.trackMargin;
  };
  return update;
}
