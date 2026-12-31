import {fineLayer} from './view-layers.js';
import * as T from 'three';
import {contactGrass,closePatch} from './underfoot.js';

// Last year's stems fold in on themselves below the taller seed heads.
// These short leaves and the longer runners are individual curved ribbons.
// Each tuft has a centre, with gaps and drooping blades at its perimeter.
// The observer can see straight down through the leaves from the window.
const {floor,cos,sin,sqrt}=Math;
function field(k){return ()=>((k=Math.imul(k,1664525)+1013904223|0)>>>0)/4294967296}
function bentLeaves(seed,n){
  const rand=field(seed),pos=[],colour=[],norm=[],ix=[],reed=[];
  const add=(x,y,z,a,c,f)=>{
    pos.push(x,y,z);norm.push(.38*cos(a),.924,.38*sin(a));
    colour.push(c.r*f,c.g*f,c.b*f);
  };
  const dry=new T.Color(.557,.381,.167),old=new T.Color(.292,.191,.088),spring=new T.Color(.238,.255,.079);
  for(let j=0;j<n;j++){
    const s=6.28*rand(),d=.239*sqrt(rand());
    const x=cos(s)*d,z=sin(s)*d,y=-.051-rand()*.039;
    const a=s+(rand()-.5)*2.09;
    const pressed=j%6===1,green=j%4===0;
    const height=pressed?.111+rand()*.119: .191+.325*rand()+.073*(1.-4.42*d);
    const reach=pressed?.411+rand()*.224:.121+rand()*.371;
    const bend=sin(a)*.037+.034*rand(),swivel=rand()*1.65-.85;
    const w=(.00388+.00463*rand())*(1-.31*+pressed); // full tufts at road distance
    const dye=(green?spring:dry).clone().lerp(old,.41*rand());
    const luma=.665+.615*rand();
    let first;
    for(let l=0;l<3;l++){
      const k=[0,.487,1][l],t=1-k;
      const rise=2*t*k*(pressed?.86:1.052)+k*k*(pressed?.31:.65+rand()*.41);
      const drift=reach*(.34*k+.66*k*k);
      const u=x+drift*cos(a)+bend*k,v=y+height*rise,b=z+drift*sin(a);
      const turn=a+swivel*k;
      const dx=w*sin(turn)*(1.-.41*k),dz=-w*cos(turn)*(1.-.41*k);
      const light=(.248+1.098*k)*luma;
      // Store the centreline and growth stage so a close-up can
      // resolve the grass into finer, tapering leaves.
      const index=pos.length/3;
      reed.push(u,b,k);
      if(l!==2)reed.push(u,b,k);
      if(l===2){
        add(u,v,b,a,dye,light);
        ix.push(first,first+1,index);
      }else{
        add(u+dx,v,b+dz,a,dye,light*.694);
        add(u-dx,v,b-dz,a,dye,light*1.37);
        if(l)ix.push(first,first+1,index,index,first+1,index+1);
      }
      first=index;
    }
  }
  const g=new T.BufferGeometry();
  for(const [key,val] of [['position',pos],['normal',norm],['color',colour],['reed',reed]])g.setAttribute(key,new T.Float32BufferAttribute(val,3));
  g.setIndex(ix);return g;
}

export function understory(parent,time,place,climate){
  const lean=matchMedia('(max-width: 730px)').matches;
  const near=lean?11:15,step=6,range=lean?2:3,n=lean?118:193;
  const geometry=Array.from({length:4},(_,i)=>bentLeaves(896+i*713,lean?26:43));
  const patch={value:new T.Vector3()};
  const material=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{
      nearGrass:patch,tuftWind:time,growth:climate?.greenAmount??{value:0},shower:climate?.rainAmount??{value:0}
    });
    s.vertexShader='attribute vec3 reed;uniform vec3 nearGrass;uniform float tuftWind,growth,shower;\n'+s.vertexShader
    .replace('#include <color_vertex>',`
      #include <color_vertex>
      vec3 root=instanceMatrix[3].xyz;
      float depth=length(cameraPosition-root);
      float keep=max(1.-smoothstep(${near-5}.,${near}.,depth),
        nearGrass.z*(1.-smoothstep(5.,9.4,length(root.xz-nearGrass.xy))));
      float fine=nearTuft(root.xz);
      float variety=fract(dot(reed.xy,vec2(4.13,2.11))+root.y);
      float wave=windLean(windPhase(root.xz,tuftWind));
      float wet=growth*(.72+.21*cos(root.z*.46-root.x*.83));
      vec3 dryStalk=mix(vec3(.235,.147,.072),vec3(.767,.538,.267),pow(reed.z,.59));
      #ifdef USE_INSTANCING_COLOR
        vColor.rgb=mix(vColor.rgb,dryStalk*(.74+.54*variety)*instanceColor,.61*fine);
      #endif
      vColor.rgb*=mix(vec3(1.),vec3(.399,1.109,.518),wet)*(1.-.189*shower);
    `)
    .replace('#include <project_vertex>',`
      transformed.xz=mix(position.xz,reed.xy,fine*(.425+.219*reed.z));
      transformed.y*=keep*(1.+wet*.32+.057*fine);
      transformed.y+=keep*fine*(.011+.084*reed.z*reed.z)*(.22+1.14*clamp(position.y*2.153,0.,1.))*(1.-.44*crush.g);
      transformed.y-=.075*(1.-keep);
      vec4 mvPosition=instanceMatrix*vec4(transformed,1.);
      float breeze=(1.36*wave+.078*shower+.017*sin(tuftWind*3.8+root.z*6.1+position.z*12.))*transformed.y*transformed.y;
      mvPosition.xz+=downwind*breeze+parted*(position.y*keep*instanceMatrix[1].y);
      mvPosition=modelViewMatrix*mvPosition;
      gl_Position=projectionMatrix*mvPosition;
    `);
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
    contactGrass(s,time,true);
  };
  // The tiles stay anchored to the ground. Move only the outer rows as
  // the car advances. Frustum culling skips the grass behind the passenger.
  const tiles=new Map(),prepared=new Map(),reuse=[],pose=new T.Object3D(),tint=new T.Color();
  function tile(i,j){
    const seed=Math.imul(i,1579873)+Math.imul(j,793243)+18951;
    const r=field(seed);
    const g=geometry[(seed>>4)&3];
    const m=reuse.pop()??new T.InstancedMesh(g,material,n);
    m.geometry=g;m.receiveShadow=true;m.name='Mara · undergrowth';m.layers.set(fineLayer);m.count=0;
    for(let k=0;k<n;k++){
      const x=(i+r())*step,z=(j+r())*step;
      const q=place(x,z);
      const local=.55*sin(x*.81+z*.74)+.23*cos(z*3.3+x*.64)+.42*sin(.53*x-.23*z);
      const keep=.83+.23*local;
      const size=.741+.298*local+.462*r(),span=.74+.589*r();
      const a=r()*6.283,light=.541+.629*r()+.096*local;
      if(r()>keep||!q||q.h<.09)continue;
      pose.position.set(x,q.y-.007,z);pose.rotation.y=a;
      pose.scale.set(span,size*q.h,span);pose.updateMatrix();
      m.setMatrixAt(m.count,pose.matrix);
      m.setColorAt(m.count++,tint.setRGB(light*(q.green?.54:1.),light*(q.green?.92:.972),light*(q.green?.488:.946)));
    }
    m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;
    m.computeBoundingSphere();
    return m;
  }
  let a,b,c,d;
  function spool(x,z,hide=false){
    patch.value.set(closePatch.x,closePatch.z,closePatch.strength);
    const i=floor(x/step),j=floor(z/step);
    const follow=closePatch.strength>.012;
    const u=follow?floor(closePatch.x/step):null,v=follow?floor(closePatch.z/step):null;
    if(!hide&&i===a&&j===b&&u===c&&v===d)return;
    a=hide?null:i;b=j;c=u;d=v;
    const wanted=new Map();
    const add=(x,z,k)=>{
      for(let l=-k;l<=k;l++)for(let m=-k;m<=k;m++){
        if(l*l+m*m>(k+.28)**2)continue;
        wanted.set((x+l)*100000+z+m,[x+l,z+m]);
      }
    };
    if(!hide){add(i,j,range);if(follow)add(u,v,2)}
    for(const [key,m] of tiles)if(!wanted.has(key)){
      m.removeFromParent();reuse.push(m);tiles.delete(key);
    }
    for(const [key,[x,z]] of wanted)if(!tiles.has(key)){
      const m=prepared.get(key)??tile(x,z);
      prepared.delete(key);
      parent.add(m);tiles.set(key,m);
    }
  }
  // Keep prepared leaves out of the scene until the jeep reaches them.
  spool.ahead=function*(x,z){
    const i=floor(x/step),j=floor(z/step);
    for(let l=-range;l<=range;l++)for(let m=-range;m<=range;m++){
      if(l*l+m*m>(range+.28)**2)continue;
      const key=(i+l)*100000+j+m;
      if(tiles.has(key)||prepared.has(key))continue;
      prepared.set(key,tile(i+l,j+m));
      if(prepared.size>(2*range+1)**2){
        const oldest=prepared.keys().next().value;
        reuse.push(prepared.get(oldest));prepared.delete(oldest);
      }
      yield;
    }
  };
  spool.dispose=()=>{
    for(const m of [...tiles.values(),...reuse,...prepared.values()]){m.removeFromParent();m.dispose()}
    for(const g of geometry)g.dispose();
    material.dispose();tiles.clear();prepared.clear();reuse.length=0;
  };
  return spool;
}
