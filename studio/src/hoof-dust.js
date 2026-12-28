import * as T from 'three';
import {apparent} from './night-sky.js';
import {passage} from './passage.js';
import {driftField,windTravel} from './wind-field.js';

// Fine dust takes time to settle. Once a hoof has left the ground its
// plume moves with the crosswind, independently of the animal and camera.
const capacity=1152,lifetime=5.4;
const {sin,cos,min,max}=Math;
let grain;
function turbulence(){
  if(grain)return grain;
  const n=128,pixels=new Uint8Array(n*n*2);
  let i=4701;
  const random=()=>((i=Math.imul(i,1664525)+1013904223|0)>>>0)/4294967296;
  for(let c=0;c<2;c++){
    const all=new Float32Array(n*n);
    for(let freq=4,weight=.54;freq<=n;freq*=2,weight*=.48){
      const layer=Float32Array.from({length:freq*freq},random);
      const q=(x,y)=>layer[(x%freq)+(y%freq)*freq];
      const smooth=x=>x*x*(3-2*x);
      const mix=(a,b,t)=>a+(b-a)*t;
      for(let j=0;j<n;j++)for(let k=0;k<n;k++){
        const u=k*freq/n,v=j*freq/n,x=u|0,y=v|0;
        const g=smooth(u-x),h=smooth(v-y);
        all[j*n+k]+=weight*mix(mix(q(x,y),q(x+1,y),g),mix(q(x,y+1),q(x+1,y+1),g),h);
      }
    }
    for(let j=0;j<all.length;j++)pixels[2*j+c]=min(255,max(0,(all[j]-.5)*382+128));
  }
  grain=new T.DataTexture(pixels,n,n,T.RGFormat);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter;
  grain.generateMipmaps=true;grain.needsUpdate=true;
  return grain;
}
export function hoofDust(root){
  const geo=new T.InstancedBufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  geo.setIndex([0,1,2,0,2,3]);geo.instanceCount=0;
  const banks=()=>new T.InstancedBufferAttribute(new Float32Array(4*capacity).fill(-80),4).setUsage(T.DynamicDrawUsage);
  const plant=banks(),kick=banks();
  geo.setAttribute('plant',plant);geo.setAttribute('kick',kick);
  const clock={value:0},amount={value:1},daylight={value:1},sun={value:new T.Vector3()};
  const windRun=windTravel();
  const mat=new T.ShaderMaterial({
    uniforms:{clock,amount,daylight,sun,windRun,eddy:{value:turbulence()}},transparent:true,depthWrite:false,
    vertexShader:driftField+`
      uniform float clock,amount,daylight;
      uniform vec3 sun;
      attribute vec4 plant,kick;
      varying vec2 uvLocal,drift;
      varying float opacity,incident;
      void main(){
        float t=clock-plant.w,r=kick.z;
        float f=t/(1.85+min(1.,kick.w)*2.33+r*1.18);
        if(f<0.||f>=1.||amount<.001){gl_Position=vec4(2.,2.,2.,1.);return;}
        float root=sqrt(f);
        // The heaviest grains stay low while fine dust peels away.
        vec2 travel=driftAt(t)*(.53+.69*r);
        vec2 driftXZ=travel+kick.xy*(1.-exp(-3.7*t));
        float rise=(.26+.97*r)*root+f*min(1.,kick.w)*.89+.08*travel.x;
        vec3 p=plant.xyz+vec3(driftXZ.x,rise,driftXZ.y);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        float backscatter=pow(max(dot(normalize(p-cameraPosition),sun),0.),4.);
        float width=.067+(.65+.54*r)*root+f*(.62+kick.w);
        float height=.62+.17*r+f*.16;
        vec2 slip=(viewMatrix*vec4(travel.x,0.,travel.y,0.)).xy;
        eye.xy+=position.xy*vec2(1.32,height)*width+slip*position.y*.21;
        uvLocal=position.xy;
        drift=vec2(r*12.+kick.x-t*.051,kick.y+r*.917-t*.127);
        float visibility=smoothstep(.28,2.1,-eye.z)*(1.-smoothstep(82.,185.,-eye.z));
        float sustain=1.-f;
        opacity=visibility*amount*kick.w*(.312+.233*backscatter)*smoothstep(.003,.034,f)*sustain*sustain;
        incident=daylight*(.76+.32*r+.67*backscatter);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      uniform sampler2D eddy;
      varying vec2 uvLocal,drift;
      varying float opacity,incident;
      void main(){
        float d=dot(uvLocal,uvLocal);
        if(d>1.)discard;
        vec2 noise=texture2D(eddy,.33*uvLocal+drift).rg;
        float detail=texture2D(eddy,.76*uvLocal-.5*drift+.1*noise).r;
        float falloff=clamp(1.-d+d*(noise.g-.51)*.79,0.,1.);
        float density=falloff*falloff*(.12+1.15*noise.r+.54*detail)*(.74+.58*noise.g);
        vec3 colour=vec3(.683,.473,.286)*incident*(.88+.24*noise.g+.19*uvLocal.y);
        gl_FragColor=vec4(colour,opacity*density);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const dust=new T.Mesh(geo,mat);
  dust.frustumCulled=false;dust.name='Dust from hooves';dust.visible=false;root.add(dust);
  let cursor=0,latest=-100,random=12821,changed=false;
  const roll=()=>((random=Math.imul(random,1664525)+1013904223|0)>>>0)/4294967296;
  function clear(){cursor=geo.instanceCount=0;latest=-100;dust.visible=false}
  function puff(x,y,z,t,angle,velocity,strength){
    const r=roll(),back=velocity*(.19+.6*roll()),side=(roll()-.5)*(.41+.46*velocity);
    const u=cos(angle),v=-sin(angle);
    plant.setXYZW(cursor,x,y+.074,z,t);
    kick.setXYZW(cursor,-back*u-side*v,-back*v+side*u,r,strength*(.73+roll()*.57));
    cursor=(cursor+1)%capacity;geo.instanceCount=min(capacity,geo.instanceCount+1);
    latest=t;changed=true;
  }
  // A photograph can be opened at a different frame rate or run in
  // reverse. Sample the last few seconds on a fixed grid in herd time,
  // keeping only the running animals' dry contacts, not a frame history.
  const contacts=new Map();
  let crossing;
  function photograph(ctx){
    const {r,age,group}=ctx.hunt?{age:ctx.huntTime}:ctx.passage;
    if(!ctx.hunt)crossing??=passage(ctx.wildlifeSeed);
    clear();
    const rate=ctx.hunt?8:4;
    const now=Math.floor(age*rate),from=now-Math.ceil(rate*lifetime);
    for(const tick of contacts.keys())if(tick<from||tick>now)contacts.delete(tick);
    for(let tick=from;tick<=now;tick++){
      const t=tick/rate;
      if(!contacts.has(tick)){
        const list=ctx.hunt?ctx.hunt.sample(t).animals:[],here=[];
        if(!ctx.hunt)crossing(r.stop.x,r.stop.z,ctx.animalTime-age+t,ctx.conditions,list);
        for(const a of list){
          if((!ctx.hunt&&a.group!==group)||a.run<.16||a.lift>.04||a.inRiver||cos(a.step*2)<-.12)continue;
          const x=a.x-.46*cos(a.angle),z=a.z+.46*sin(a.angle);
          const bed=ctx.bank(x,z);
          if(!ctx.hunt&&(!bed||Math.abs(bed.u)<bed.width+.2))continue;
          here.push({x,z,y:ctx.height(x,z),angle:a.angle,force:ctx.hunt?a.run*(a.kind==='Lion'?.46:1.1):.29+.38*a.run});
        }
        contacts.set(tick,here);
      }
      random=Math.imul(tick,7919)+12821;
      for(const h of contacts.get(tick))puff(h.x,h.y,h.z,t,h.angle,.79,h.force);
    }
    clock.value=age;
  }
  return {
    emit(x,y,z,t,strong,power=1,angle=0){
      if(t<latest)clear();
      puff(x,y,z,t,angle,strong?1:.39,power*(strong?.92:.39));
      if(strong&&power>=.57)puff(x,y,z,t,angle,.56,power*.57);
    },
    update(t,day,photo,animalTime=t){
      if(photo&&Number.isFinite(photo.huntTime??photo.passage?.age)){
        t=photo.huntTime??photo.passage.age;
        photograph(photo);
      }else if(crossing){clear();contacts.clear();crossing=null}
      if(t<clock.value||!day.dust||t-latest>lifetime)clear();
      clock.value=t;amount.value=day.dust;
      dust.visible=geo.instanceCount>0;
      if(!dust.visible)return;
      windRun.update(animalTime);
      apparent('Sun',day.hour,day.green,sun.value);
      daylight.value=day.afterDark?.055:1-.51*day.evening;
      if(changed){plant.needsUpdate=kick.needsUpdate=true;changed=false}
    }
  };
}
