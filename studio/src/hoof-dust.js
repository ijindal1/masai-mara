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
  const pad=new T.InstancedBufferAttribute(new Float32Array(3*capacity),3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('plant',plant);geo.setAttribute('kick',kick);geo.setAttribute('pad',pad);
  const clock={value:0},amount={value:1},daylight={value:1},sun={value:new T.Vector3()};
  const windRun=windTravel(),calfRange={value:0};
  const mat=new T.ShaderMaterial({
    uniforms:{clock,amount,daylight,sun,windRun,calfRange,eddy:{value:turbulence()}},transparent:true,depthWrite:false,
    vertexShader:driftField+`
      uniform float clock,amount,daylight,calfRange;
      uniform vec3 sun;
      attribute vec4 plant,kick;
      attribute vec3 pad;
      varying vec2 uvLocal,drift;
      varying float opacity,incident,amber,grit;
      void main(){
        float t=clock-plant.w,r=kick.z;
        float size=pad.x,hurry=pad.y,fine=max(0.,pad.z);
        grit=pad.z<0.?1.:0.;
        float life=1.85+min(1.,kick.w)*2.33+r*1.18;
        if(size>0.)life=grit>.5?.26+.18*r+.055*hurry:1.17+.81*r+3.31*fine;
        float f=t/life;
        if(f<0.||f>=1.||amount<.001){gl_Position=vec4(2.,2.,2.,1.);return;}
        float root=sqrt(f);
        // The heaviest grains stay low while fine dust peels away.
        vec2 travel=driftAt(t)*(.53+.69*r);
        float spread=1.-exp(-3.7*t);
        float rise=(.26+.97*r)*root+f*min(1.,kick.w)*.89+.08*travel.x;
        float width=.067+(.65+.54*r)*root+f*(.62+kick.w);
        float height=.62+.17*r+f*.16;
        float soil=amount;
        amber=0.;
        if(size>0.){
          // Coarse grains fan out at the ankle. Finer dust catches
          // the wind, rolls over and settles.
          float energy=mix(size,sqrt(size),.55*hurry)*(.62+.38*hurry);
          spread=1.-exp(-8.6*t);
          float roll=sin(3.14159*pow(f,.72));
          if(grit>.5){
            // Grit follows a short ballistic arc from the rim of the pad.
            spread=.33+.67*f;
            rise=4.905*t*(life-t)-.044;
            travel*=.13*t;
            width=(.006+.009*r)*sqrt(size);
            height=.73+.42*r;
          }else if(calfRange>0.){
            // Low lobes roll off the pad. Silt slips downwind in a
            // shallow ribbon, settling even as it continues to spread.
            travel*=.19+.63*fine;
            rise=energy*((.14+.10*r)*spread*(1.-f)+(.12+fine*(.24+.18*r))*roll);
            width=energy*(.17+(.44+.37*r)*root+(.23+.62*fine)*spread+f*.47*fine);
            height=.34+.13*r-.09*f;
          }else{
            travel*=.37+.83*fine;
            rise=energy*((.22+.19*r)*spread+(.11+fine*(.69+.51*r))*roll);
            width=energy*(.18+(.44+.36*r+fine*.87)*root+f*(.37+.58*fine));
            height=.51+.18*r+.26*fine;
          }
          soil=mix(amount,min(1.,1.53*sqrt(amount)),hurry);
          amber=hurry*(.76+.24*fine);
        }
        vec2 driftXZ=travel+kick.xy*spread;
        vec3 p=plant.xyz+vec3(driftXZ.x,rise,driftXZ.y);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        float backscatter=pow(max(dot(normalize(p-cameraPosition),sun),0.),4.);
        vec2 slip=(viewMatrix*vec4(travel.x,0.,travel.y,0.)).xy;
        eye.xy+=position.xy*vec2(1.32,height)*width+slip*position.y*(grit>.5?0.:.21);
        uvLocal=position.xy;
        drift=vec2(r*12.+kick.x-t*.051,kick.y+r*.917-t*.127);
        float visibility=smoothstep(.28,2.1,-eye.z)*(1.-smoothstep(82.,185.,-eye.z));
        // Feather the layer passing through the legs, where a flat
        // particle can otherwise cut a hard line across a moving shin.
        if(calfRange>0.&&grit<.5){
          float gap=calfRange+eye.z;
          visibility*=.69+.31*smoothstep(.05,.66,abs(gap));
          visibility*=1.-.81*fine*smoothstep(-1.,2.4,gap);
        }
        float sustain=1.-f;
        opacity=visibility*soil*kick.w*(.312+.233*backscatter)*smoothstep(.003,.034,f)*sustain*sustain;
        if(grit>.5)opacity=visibility*sqrt(soil)*kick.w*smoothstep(0.,.09,f)*(1.-smoothstep(.73,1.,f));
        incident=daylight*(.76+.32*r+.67*backscatter);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      uniform sampler2D eddy;
      varying vec2 uvLocal,drift;
      varying float opacity,incident,amber,grit;
      void main(){
        float d=dot(uvLocal,uvLocal);
        if(d>1.)discard;
        if(grit>.5){
          vec3 earth=vec3(.34,.179,.071)*incident*(.89+.66*uvLocal.y);
          gl_FragColor=vec4(earth,opacity*(1.-smoothstep(.21,1.,d)));
        }else{
          vec2 noise=texture2D(eddy,.33*uvLocal+drift).rg;
          float detail=texture2D(eddy,.76*uvLocal-.5*drift+.1*noise).r;
          float falloff=clamp(1.-d+d*(noise.g-.51)*.79,0.,1.);
          float density=falloff*falloff*(.12+1.15*noise.r+.54*detail)*(.74+.58*noise.g);
          vec3 soil=mix(vec3(.683,.473,.286),vec3(1.09,.685,.326),amber);
          vec3 colour=soil*incident*(.88+.24*noise.g+.19*uvLocal.y);
          gl_FragColor=vec4(colour,min(1.-.57*amber,opacity*density));
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const dust=new T.Mesh(geo,mat);
  dust.frustumCulled=false;dust.name='Dust from hooves';dust.visible=false;root.add(dust);
  let cursor=0,latest=-100,random=12821,changed=false;
  const roll=()=>((random=Math.imul(random,1664525)+1013904223|0)>>>0)/4294967296;
  function clear(){cursor=geo.instanceCount=0;latest=-100;dust.visible=false;calfRange.value=0}
  function deposit(x,y,z,t,angle,back,side,r,strength,size=0,rush=0,fine=0){
    const u=cos(angle),v=-sin(angle);
    plant.setXYZW(cursor,x,y+.074,z,t);
    kick.setXYZW(cursor,-back*u-side*v,-back*v+side*u,r,strength);
    pad.setXYZ(cursor,size,rush,fine);
    cursor=(cursor+1)%capacity;geo.instanceCount=min(capacity,geo.instanceCount+1);
    latest=t;changed=true;
  }
  function puff(x,y,z,t,angle,velocity,strength){
    const r=roll(),back=velocity*(.19+.6*roll()),side=(roll()-.5)*(.41+.46*velocity);
    deposit(x,y,z,t,angle,back,side,r,strength*(.73+roll()*.57));
  }
  function landing(x,y,z,t,angle,side,size,speed,rush=0){
    // Seed by the planted pad so replay order cannot change the shape.
    let seed=Math.imul(Math.round(x*100),73856093)^Math.imul(Math.round(z*100),19349663);
    const sample=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
    const push=(.23+.27*T.MathUtils.smoothstep(speed,.65,2.7)+.82*rush)*Math.sqrt(size);
    const back=(.14+.39*sample())*size,fan=(.14+.32*sample())*size*side;
    // Replays reconstruct several seconds at once. Skip settled soil
    // without changing the random samples that drive the finer cloud.
    const family=calfRange.value>0,age=family?Math.fround(clock.value)-t:0;
    const r=sample(),force=push*(.81+.41*sample());
    if(age<2)deposit(x,y,z,t,angle,back,fan,r,force,size,rush);
    if(rush>.01)deposit(x,y,z,t,angle,back*1.42,fan*.62,sample(),(.55+.49*sample())*rush*(.5+.5*size),size,rush,1);
    if(family&&age<2){
      // The pad also shoves soil out to the side as it spreads under
      // load. Only retain the short-lived grains while they can be seen.
      deposit(x,y,z,t,angle,-back*.6,fan*1.33,sample(),.72*push,size,rush);
      if(age<.5)for(let i=0,n=1+Math.round(5*rush);i<n;i++){
        const radius=(.4+.49*sample())*Math.sqrt(size)+.19*rush;
        const a=.32+2.25*sample();
        deposit(x,y,z,t,angle,radius*cos(a),side*radius*sin(a),sample(),.58+.38*sample(),size,rush,-1);
      }
    }
  }
  // The outside hoof shears soil across the slope. The pursuing paws
  // still have forward momentum, so their scuffs travel ahead of them.
  // Anchor both to the planted feet even when scrubbing backwards.
  function scuff(ctx,h,age){
    const dt=age-h.t;
    if(dt<0||dt>1.98)return;
    const turn=h.kind==='cut',brake=h.kind==='check'||h.kind==='brace';
    const weight=turn?1:brake?.84:.75;
    const y=ctx.height(h.x,h.z);
    const forward=brake?-.56:turn?.19:.69;
    const side=turn?.49:0;
    random=Math.round(h.t*1000)*7919+1783;
    for(let i=0;i<2;i++){
      const r=roll(),fan=side+(roll()-.5)*.53;
      deposit(h.x,y,h.z,h.t,h.angle,forward*(.52+.44*roll()),fan,r,weight*(i?.49:.85),.78,.67);
    }
    if(dt<.5)for(let i=0;i<7;i++){
      const fan=side+(roll()-.5)*.93;
      deposit(h.x,y,h.z,h.t,h.angle,forward*(.41+.68*roll()),fan,roll(),.72*weight,.79,.74,-1);
    }
  }
  // A photograph can be opened at a different frame rate or run in
  // reverse. Sample the last few seconds on a fixed grid in herd time,
  // keeping only the running animals' dry contacts, not a frame history.
  const contacts=new Map();
  let crossing,recording;
  function photograph(ctx){
    const {r,age,group}=ctx.hunt?{age:ctx.huntTime}:ctx.passage;
    // Time zero on the river and the hunt are different patches of
    // earth. A return to the title can reuse the same renderer.
    const story=ctx.hunt??r;
    if(recording!==story){contacts.clear();recording=story}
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
      for(const h of contacts.get(tick)){
        // Let some of the herd's displaced earth tumble at ankle height.
        // Only the finer fraction crosses the path of the pursuing cat.
        if(ctx.hunt&&(tick&1)){
          deposit(h.x,h.y,h.z,t,h.angle,.23+.49*roll(),(roll()-.5)*.68,
            roll(),1.05*h.force,.84,.57);
        }else puff(h.x,h.y,h.z,t,h.angle,.79,h.force);
      }
    }
    if(ctx.hunt?.contacts)for(const hit of ctx.hunt.contacts)scuff(ctx,hit,age);
    clock.value=age;
  }
  return {
    lifetime,
    rewind(t,range){clear();clock.value=t;calfRange.value=range},
    landing,
    emit(x,y,z,t,strong,power=1,angle=0){
      if(t<latest)clear();
      puff(x,y,z,t,angle,strong?1:.39,power*(strong?.92:.39));
      if(strong&&power>=.57)puff(x,y,z,t,angle,.56,power*.57);
    },
    update(t,day,photo,animalTime=t){
      if(photo&&Number.isFinite(photo.huntTime??photo.passage?.age)){
        t=photo.huntTime??photo.passage.age;
        photograph(photo);
      }else if(crossing||recording){clear();contacts.clear();crossing=recording=null}
      if(t<clock.value||!day.dust||t-latest>lifetime)clear();
      clock.value=t;amount.value=day.dust;
      dust.visible=geo.instanceCount>0;
      if(!dust.visible)return;
      windRun.update(animalTime);
      apparent('Sun',day.hour,day.green,sun.value);
      daylight.value=day.afterDark?.055:1-.51*day.evening;
      if(changed){plant.needsUpdate=kick.needsUpdate=pad.needsUpdate=true;changed=false}
    }
  };
}
