
// A small world-space light and pressure field, shared by the terrain,
// grass clusters and individual seed heads. Red is shelter under a body,
// green is compression, blue/alpha encode lateral deflection in XZ.
// The gridded origin stays fixed as the camera turns.
import * as T from 'three';
import {chosenForFocus} from './sightings.js';
import {windField,windUniform} from './wind-field.js';
const size=384,px=4,span=size/px;
const data=new Uint8Array(size*size*4);
const field=new T.DataTexture(data,size,size,T.RGBAFormat);
field.magFilter=field.minFilter=T.LinearFilter;
field.needsUpdate=true;
const origin=new T.Vector3(0,0,1/span);
const grassStudy={value:new T.Vector3()};
const uniforms={trampled:{value:field},grassOrigin:{value:origin},grassStudy};
const world=new T.Vector3(),foot=new T.Vector3();
const {cos,sin,abs,floor,max,min}=Math;
const dimensions={
  Giraffe:[2.19,1.03,.33],Zebra:[1.58,.94,.28],Wildebeest:[1.54,.91,.24],
  Elephant:[3.43,1.98,.63],Lion:[1.69,1.01,.32],Leopard:[1.42,.85,.28],
  'Spotted hyena':[1.24,.79,.23],Hippo:[2.54,1.61,.42],'Thomson’s gazelle':[.83,.56,.17]
};
function press(x,z,c,s,length,width,shade,force,wake=false){
  const u=(x-origin.x)*px-.5,v=(z-origin.y)*px-.5;
  const radius=1+px*max(length,width);
  const i0=max(1,floor(u-radius)),j0=max(1,floor(v-radius));
  const i1=min(size-2,u+radius),j1=min(size-2,v+radius);
  const along=1/(px*length),across=1/(px*width);
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
    const a=((i-u)*c-(j-v)*s)*along,b=((j-v)*c+(i-u)*s)*across;
    const fall=1-a*a-b*b;
    if(fall<=0)continue;
    const k=4*(i+size*j);
    data[k]=max(data[k],shade*fall*fall);
    const weight=force*fall;
    if(weight<=data[k+1])continue;
    // Blades fan out around a foot. In the animal's wake they stay
    // combed sideways and slightly forward. Premultiply by compression
    // so interpolation recovers a neutral vector at the edge.
    const forward=wake?.34:a,side=wake?b*.92:b;
    data[k+1]=weight;
    data[k+2]=weight*(.5+.5*(c*forward+s*side));
    data[k+3]=weight*(.5+.5*(c*side-s*forward));
  }
}
// A short recovery time expressed as distance, so the grass springs back
// at the same instant when a photograph is scrubbed or played in reverse.
function trail(animal,x,z,c,s,length,width,fall){
  if(!(animal?.speed>.36)||animal.inRiver)return;
  // A turning runner's shoulders can point away from its path.
  const motion=Math.hypot(animal.vx,animal.vz);
  if(motion>.36){c=animal.vx/motion;s=-animal.vz/motion}
  const speed=min(13,animal.speed),rush=animal.rush||0;
  const reach=length*.6+speed*(.24+.16*rush);
  fall*=1-T.MathUtils.smoothstep(animal.lift||0,.05,.71);
  if(!fall)return;
  const force=fall*T.MathUtils.smoothstep(speed,.36,1.9)*(91+speed*5+66*rush);
  press(x-reach*c,z+reach*s,c,s,reach,width*(.95+.08*rush),0,force,true);
}
// The outer fringe springs aside first. Stems in the centre of each
// footprint stay pressed after the foot moves on, even as the calf brakes.
function pressedPads({time,hits},fall){
  for(const {x,z,angle,side,size,rush,at} of hits){
    const age=time-at,c=cos(angle),s=sin(angle);
    const load=fall*T.MathUtils.smoothstep(age,0,.084);
    const flex=load*(1-T.MathUtils.smoothstep(age,.12,.63));
    const held=load*(1-T.MathUtils.smoothstep(age,.28,1.8));
    const r=.23+.49*size;
    if(flex>0){
      const out=side*r*(.51+.47*T.MathUtils.smoothstep(age,0,.38));
      press(x+s*out,z+c*out,c,s,r*1.36,r*1.03,0,(101+61*rush)*flex,true);
    }
    press(x,z,c,s,r*1.15,r,39*held,(173+39*size+45*rush)*held);
  }
}
let active=false;
const visited=new Set();
const tracks=new WeakMap();
const aim=new T.Vector3(),delta=new T.Vector3();
export const closePatch={x:0,z:0,strength:0};
export function groundContact(eye,items,light,zoom=1,lens=0,column=null,report){
  eye.getWorldPosition(world);
  closePatch.strength=0;
  let focus=0;
  if(light&&lens>.43&&zoom>1.32){
    // A long lens can be observing an animal outside the near shadow
    // map. Centre both maps on the living subject during the lift. Move
    // the sun and its target together to preserve its bearing.
    const target=items.find(a=>a.body&&chosenForFocus(a));
    if(target){
      target.body.getWorldPosition(aim);
      if(aim.distanceToSquared(world)<155**2){
        const mix=T.MathUtils.smoothstep(lens,.43,.96)*T.MathUtils.smoothstep(zoom,1.32,3.18);
        focus=mix;
        delta.subVectors(aim,light.target.position).multiplyScalar(mix);
        light.position.add(delta);light.target.position.add(delta);
        closePatch.x=aim.x;closePatch.z=aim.z;
        closePatch.strength=mix*T.MathUtils.smoothstep(world.distanceTo(aim),4,10);
        world.lerp(aim,mix);
      }
    }
  }
  grassStudy.value.set(closePatch.x,closePatch.z,closePatch.strength);
  origin.set(floor(world.x)-span*.5,floor(world.z)-span*.5,1/span);
  if(active)data.fill(0);
  const was=active;active=false;visited.clear();
  for(const target of items){
    const form=target.body;
    if(!form||target.object!==form)continue;
    const base=dimensions[target.species];
    if(!base)continue;
    let rig=form;
    while(rig&&!rig.isSkinnedMesh)rig=rig.parent;
    if(!rig||!rig.visible||visited.has(rig))continue;
    visited.add(rig);
    const {x,z,y}=rig.position;
    const edge=max(abs(x-world.x),abs(z-world.z));
    if(edge>=46||world.y-y>61)continue;
    // A sighting farther out than the driving shadow budget still
    // casts into the refocused map. The actor pass restores its normal
    // distance rule when the binoculars are lowered.
    if(closePatch.strength>.43&&edge<35)rig.castShadow=true;
    const turn=rig.rotation.y,c=cos(turn),s=sin(turn),scale=rig.scale.x;
    let fall=1-T.MathUtils.smoothstep(edge,35,46);
    const [length,width,toe]=base;
    active=true;
    const a=target.animal;
    if(a?.perch||a?.jump)continue;
    const cubs=report==='cubs'&&a?.invitation,foal=report==='stripes'&&a?.shelter;
    const gazelle=report==='gazelle'&&a?.landings!=null;
    const leap=gazelle&&a.stot;
    const leopard=report==='spotted'&&target.species==='Leopard';
    if(leap){
      // The tuft left at take-off springs up *there*, not under the
      // airborne gazelle. Invert the same parabola used by its legs.
      const f=a.flight,air=T.MathUtils.smoothstep(a.lift,.004,.093);
      if(f>0&&f<.5){
        const age=Math.sqrt(a.lift*f/(4.905*(1-f)));
        const release=1-T.MathUtils.smoothstep(age,.02,.26);
        if(release)press(x-a.vx*age,z-a.vz*age,c,s,.72*scale,.42*scale,0,157*air*release*fall,true);
      }
      fall*=1-air;
      if(!fall)continue;
    }
    const fine=cubs||foal||gazelle||leopard;
    const load=leap?a.spring/.068:leopard?a.land:0;
    press(x,z,c,s,scale*length,scale*width,183*fall,(fine?43+105*load:93)*fall);
    // A resting cat presses a longer bed beneath the ribs and forepaws.
    const settle=a?.rest||0;
    if(settle>.015&&target.species==='Lion'){
      const head=scale*.396;
      const bed=cubs?.73:1;
      press(x+head*c,z-head*s,c,s,scale*2.136*bed,scale*1.486*bed,211*fall*settle,244*fall*settle);
      // A cat lying down has rolled and turned before settling. Blades on
      // that wider patch bend further than the animal's actual shadow.
      press(x+head*c,z-head*s,c,s,scale*2.87*bed,scale*2.383*bed,51*fall*settle,181*fall*settle);
    }
    // Keep a rushing family's flattened wake visible at the edge of
    // the field too, as the viewer lifts the binoculars.
    const nearby=1-T.MathUtils.smoothstep(edge,28,35);
    const wake=nearby+(fall-nearby)*(a?.rush||0);
    if(wake&&!leap){
      const pads=a?.padTrail;
      if(pads)pressedPads(pads,wake);
      trail(a,x,z,c,s,scale*length,scale*width,wake*(pads?.43:1));
    }
    if(edge>35)continue;
    let feet=tracks.get(rig);
    if(!feet){
      feet=rig.skeleton.bones.filter(b=>['pad','pastern','paw'].includes(b.name));
      tracks.set(rig,feet);
    }
    const grade=fine?Math.tan(rig.rotation.z):0;
    const planted=gazelle?.048:fine?.084:.12,lifted=gazelle?.106:fine?.159:.49;
    const r=fine?.117+.58*toe*scale:toe*scale+.146;
    for(const f of feet){
      f.getWorldPosition(foot);
      // Short paws and slender pasterns clear the ground sooner than
      // an elephant's pad. Measure them above the tilted ground plane.
      const along=fine?(foot.x-x)*c-(foot.z-z)*s:0;
      const height=(foot.y-y-grade*along)/scale;
      const pressure=fall*(1-T.MathUtils.smoothstep(height,planted,lifted));
      if(pressure<.02)continue;
      // The mare leans on her hind legs to set off, then brakes on her
      // forelegs. Only broaden the bend under a loaded, planted hoof.
      const push=foal?(along>0?foal.brake:foal.load)*.65:load;
      if(push)press(foot.x,foot.z,c,s,r*1.94,r*1.66,0,215*push*pressure);
      press(foot.x,foot.z,c,s,r*1.17,r,244*pressure,231*pressure);
    }
  }
  if(column)for(const animal of column){
    if(!animal.passage||animal.detail||!animal.foot||animal.foot.soak>.21||animal.lift>.91)continue;
    const {x,z,angle,size,lift}=animal;
    const d=max(abs(x-world.x),abs(z-world.z));
    if(d>=46)continue;
    const fall=(1-T.MathUtils.smoothstep(d,35,46))*(1-.64*lift);
    const c=cos(angle),s=sin(angle);
    press(x,z,c,s,size*1.55,size*.89,191*fall,124*fall);
    if(d<35)trail(animal,x,z,c,s,size*1.55,size*.89,fall*(1-T.MathUtils.smoothstep(d,28,35)));
    active=true;
  }
  if(active||was)field.needsUpdate=true;
  return focus;
}
const sample=`
  uniform highp sampler2D trampled;
  uniform vec3 grassOrigin,grassStudy;
  float nearTuft(vec2 p){return grassStudy.z*(1.-smoothstep(3.6,8.5,length(p-grassStudy.xy)));}
  float studyAt(vec2 p){return grassStudy.z*(1.-smoothstep(9.,29.,length(p-grassStudy.xy)));}
  vec4 weightAt(vec2 point) {
    return texture2D(trampled,(point-grassOrigin.xy)*grassOrigin.z);
  }
`;
export function contactGrass(shader,clock,instance=false){
  Object.assign(shader.uniforms,uniforms);
  shader.uniforms.windStrength=windUniform(clock);
  if(instance){
    // A blade may only cover a single sample off the centre of a pixel.
    // Interpolating at the centre can extrapolate the bright folded edge
    // by several blade widths. Interpolate inside the covered triangle.
    for(const stage of ['vertex','fragment']){
      const source=stage+'Shader';
      for(const field of ['color','normal']){
        const chunk=field+'_pars_'+stage;
        shader[source]=shader[source].replace('#include <'+chunk+'>',T.ShaderChunk[chunk].replaceAll('varying ','centroid varying '));
      }
    }
  }
  // Material hooks for the grass clumps and individual curved stalks
  // both retain their wind, rain and seasonal growth terms.
  shader.vertexShader=sample+windField+shader.vertexShader.replace('void main() {',`void main() {
    vec4 crush=weightAt(${instance?'instanceMatrix[3].xz':'position.xz'});
    vec2 parted=crush.ba*2.-crush.gg;
  `).replace('#include <color_vertex>',`
    #include <color_vertex>
    vColor.rgb*=1.-crush.r*vec3(.79,.74,.63);
  `);
  if(instance)shader.vertexShader=shader.vertexShader.replace('transformed.y*=keep','transformed.y*=(1.-.77*crush.g)*keep');
  else shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
    float exposed=stem*${shader.vertexShader.includes('float bladeHeight')?'bladeHeight*(1.-distanceFade)':'rise*(1.-fade)'};
    transformed.xz+=exposed*parted;
    transformed.y-=.69*exposed*crush.g;
    #include <project_vertex>
  `);
}
export function contactSoil(shader,point){
  Object.assign(shader.uniforms,uniforms);
  shader.fragmentShader=sample+shader.fragmentShader.replace('#include <opaque_fragment>',`
    outgoingLight*=1.-weightAt(${point}).r*vec3(.872,.849,.73);
    #include <opaque_fragment>
  `);
}
