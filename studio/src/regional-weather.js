import {mapPhase} from './skydome.js';
import * as T from 'three';
import {nightMap} from './night-sky.js';
import {clearsGlass} from './wipers.js';
import {weather} from './conditions.js';
import {rng} from './land.js';
import {drop} from './forecourt.js';
import {tents} from './camp-layout.js';

const {lerp,smoothstep}=T.MathUtils;

// The moving field stays fixed in world space. Fade drops before they
// wrap to another cell, and exclude the inside of the vehicle.
// Keep the falling drops out of the hall, restaurant and tents even
// when looking out from a covered deck. Both scenes share those roofs.
const tentRoofs=tents.map(([,x,z,a])=>{
  const c=Math.cos(a).toFixed(5),s=Math.sin(a).toFixed(5);
  return 'covered=covered||inside(mat2('+[c,s,(-Math.sin(a)).toFixed(5),c].join(',')+
    ')*(p.xz-vec2('+x+'.,'+z+'.)),vec2(5.1,6.9));';
}).join('\n');
function shelter(frame,site){
  return frame.makeRotationY(site.angle).setPosition(site.x,site.y,site.z).invert();
}
function rainStreaks(scene,climate,small,campFrame,gateFrame){
  const count=small?3900:8600,r=rng(223);
  const geometry=new T.BufferGeometry(),position=[],meta=[];
  for(let i=0;i<count;i++){
    const x=r()*32,y=r()*11,z=r()*32,l=r(),a=r();
    for(let j=0;j<2;j++){
      position.push(x,y,z);meta.push(l,a,j);
    }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(position,3));
  geometry.setAttribute('seed',new T.Float32BufferAttribute(meta,3));
  const mat=new T.ShaderMaterial({
    uniforms:{...climate,campFrame:{value:campFrame},gateFrame:{value:gateFrame}},transparent:true,depthWrite:false,
    vertexShader:`
      uniform float rainAmount,rainClock;
      uniform mat4 campFrame,gateFrame;
      bool inside(vec2 q,vec2 halfSize){return all(lessThan(abs(q),halfSize));}
      bool sheltered(vec3 world){
        vec3 g=(gateFrame*vec4(world,1.)).xyz;
        if(g.y<5.8&&inside(g.xz-vec2(3.2,0.),vec2(7.6,3.34)))return true;
        vec3 p=(campFrame*vec4(world,1.)).xyz;
        if(p.y>7.6||!inside(p.xz+vec2(0.,56.),vec2(68.,53.)))return false;
        bool covered=inside(p.xz+vec2(0.,13.45),vec2(9.7,7.55))
          ||inside(p.xz+vec2(26.,63.),vec2(13.,7.1));
        if(p.y<5.8&&p.z< -43.){
          ${tentRoofs}
        }
        return covered;
      }
      attribute vec3 seed;
      varying float strength;
      void main(){
        vec3 span=vec3(32.,11.,32.);
        vec3 wind=vec3(1.29,-6.4-seed.x*2.4,.61);
        vec3 delta=mod(position+wind*rainClock-cameraPosition+span*.5,span)-span*.5;
        delta+=wind*seed.z*(.011+.014*seed.y);
        vec4 eye=viewMatrix*vec4(cameraPosition+delta,1.);
        float d=length(delta.xz);
        float closeFade=smoothstep(1.7,3.5,d);
        float fade=(1.-smoothstep(8.,16.,d))*(1.-smoothstep(3.3,5.3,abs(delta.y)));
        strength=rainAmount*closeFade*fade*(.1+.25*seed.x)*(.44+.56*seed.z);
        if(sheltered(cameraPosition+delta))strength=0.;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying float strength;
      void main(){
        gl_FragColor=vec4(.71,.82,.89,strength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.LineSegments(geometry,mat);
  mesh.frustumCulled=false;mesh.name='Passing shower';scene.add(mesh);
  mesh.visible=false;
  return mesh;
}

// Tiny glints and dark undersides on the existing windscreen plane,
// fading as the camera is raised or the viewer leans out of the cabin.
function beads(jeep,climate){
  const material=new T.ShaderMaterial({
    uniforms:climate,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 v;
      void main(){
        v=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:clearsGlass+`
      varying vec2 v;
      uniform float rainClock,rainAmount;
      void main(){
        vec2 q=v*vec2(91.,44.);
        vec3 h=fract(floor(q).xyx*vec3(.1031,.1030,.0973));
        h+=dot(h,h.yzx+33.33);
        h=fract((h.xxy+h.yzz)*h.zyx);
        float life=fract(rainClock*(.18+.12*h.x)+h.y);
        float grow=smoothstep(.0,.09,life)*(1.-smoothstep(.61,1.,life));
        vec2 p=fract(q)-(.22+.56*h.xy);
        p.y+=.1*life*life;
        p.y*=.87;
        float rim=length(p)/(.056+.156*h.z*h.z);
        if(rim>1.35||h.z<.37)discard;
        float elapsed=lastSweep(v);
        grow*=smoothstep(.0,.31,elapsed-.87*h.y)*.94;
        if(grow<.005)discard;
        float light=smoothstep(-.02,.069,p.x-p.y);
        float a=.48*smoothstep(.08,.97,rim)*(1.-smoothstep(.94,1.34,rim));
        gl_FragColor=vec4(mix(vec3(.028,.038,.037),vec3(.79,.86,.92),light),a*grow*rainAmount);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const pane=new T.Mesh(new T.PlaneGeometry(1.754,.79),material);
  pane.position.set(0,1.821,-.82);pane.rotation.x=.29;
  pane.renderOrder=15;pane.visible=false;
  jeep.add(pane);
  return pane;
}

// Two fixed, red-filtered lights. Each points down the track, never
// following the camera or an animal. The moon provides the cool fill.
function lowBeams(scene,jeep,small){
  const pair=[-1,1].map(side=>{
    const lamp=new T.SpotLight(0xff5033,0,53,.303,.79,1.42);
    lamp.name='Low beam';lamp.visible=false;
    if(side===1&&!small){
      lamp.castShadow=true;lamp.shadow.mapSize.set(768,768);
      lamp.shadow.camera.near=.45;lamp.shadow.bias=-.00022;
      lamp.shadow.normalBias=.018;
    }
    scene.add(lamp,lamp.target);
    return {lamp,side};
  });
  return amount=>{
    for(const {lamp,side} of pair){
      lamp.visible=amount>.005;
      if(!lamp.visible)continue;
      lamp.intensity=110*amount;
      lamp.position.set(.68*side,.94,-2.47).applyMatrix4(jeep.matrixWorld);
      lamp.target.position.set(1.41*side,-1.12,-21.5).applyMatrix4(jeep.matrixWorld);
    }
  };
}

export function campWeather(scene,sky,small,end){
  const climate={rainAmount:sky.sphere.material.uniforms.rainAmount,rainClock:{value:0},moonAmount:{value:0}};
  const drops=rainStreaks(scene,climate,small,shelter(new T.Matrix4(),end),new T.Matrix4());
  const cloud=new T.Color(0xc5d3de),overcast=new T.Color(0xa4b2bd);
  const reduce=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let here=false;
  return (walk,t,dt,sun,fill,night)=>{
    const target=walk&&weather.rain?1:0;
    const a=climate.rainAmount;
    a.value=walk&&here&&!reduce?.matches?lerp(a.value,target,1-Math.exp(-2.65*dt)):target;
    if(Math.abs(a.value-target)<.001)a.value=target;
    here=!!walk;
    if(walk)walk.climate=climate;
    climate.moonAmount.value=night;
    climate.rainClock.value=reduce?.matches?0:t;
    drops.visible=a.value>.006;
    if(!drops.visible)return;
    sun.intensity*=1-a.value*(.85-night*.48);
    sun.color.lerp(cloud,a.value*(1-night)*.81);
    fill.color.lerp(cloud,a.value*(1-night)*.78);
    fill.intensity*=1+.16*a.value;
    scene.fog.color.lerp(overcast,a.value*(1-night)*.79);
    scene.fog.density+=a.value*.003;
  };
}

export function regionalWeather(scene,jeep,sky,small,wipe,gateFrame){
  const climate={wipeTime:{value:0},wipeBeat:{value:0},rainAmount:{value:0},greenAmount:{value:0},rainClock:{value:0},moonAmount:{value:0}};
  const {geometry,material}=sky.sphere;
  // Share the atmosphere while keeping the rain transition local.
  const dome=new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms:{...material.uniforms,...climate,cloudPhase:{value:mapPhase}},side:T.BackSide,depthWrite:false,
    vertexShader:material.vertexShader,fragmentShader:material.fragmentShader
  }));
  dome.frustumCulled=false;dome.renderOrder=10;scene.add(dome);
  const skyUniforms=dome.material.uniforms;
  for(const name of ['moonDir','sunOccult','galacticPole','galacticCore','night']){
    const v=skyUniforms[name].value;
    skyUniforms[name]={value:v.clone?.()??0};
  }
  const clock=nightMap(scene,dome);
  const campFrame=new T.Matrix4();
  function sync(ctx){shelter(campFrame,{...drop,y:ctx.height(drop.x,drop.z)})}
  const drops=rainStreaks(scene,climate,small,campFrame,gateFrame),glass=beads(jeep,climate);
  const beams=lowBeams(scene,jeep,small);
  const moon=new T.Color(0xb4c9ff),deep=new T.Color(0x192949),loam=new T.Color(0x767990);
  const storm=new T.Color(0xa4b2bd),clouds=new T.Color(0xc5d3de),reflected=new T.Color(0xb4ac95);
  const twilight=new T.Color(0x535e7b),lampDir=new T.Vector3();
  const reduce=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  function update(t,dt,free,first,lens,sun,fill,hunting,darkness,hour){
    function approach(uniform,enabled,rate){
      const k=free?Number(enabled):0;
      const f=first||!free||reduce?.matches?1:1-Math.exp(-rate*dt);
      uniform.value=lerp(uniform.value,k,f);
      if(Math.abs(uniform.value-k)<.001)uniform.value=k;
      return uniform.value;
    }
    const night=approach(climate.moonAmount,weather.night?1:darkness,4);
    const rain=approach(climate.rainAmount,weather.rain,2.65);
    approach(climate.greenAmount,weather.green,4.8);
    climate.rainClock.value=reduce?.matches?0:t;
    drops.visible=rain>.006;
    glass.visible=drops.visible&&lens<.18;
    wipe(climate,dt,reduce?.matches);
    skyUniforms.night.value=night;
    clock(hour);
    beams(hunting||!weather.night?0:night);
    if(rain>0){
      sun.intensity*=1-.86*rain;sun.color.lerp(clouds,rain);
      fill.intensity*=1+.18*rain;fill.color.lerp(clouds,rain);
      fill.groundColor.lerp(reflected,rain);
      scene.fog.color.lerp(storm,rain);scene.fog.density+=.00265*rain;
    }
    if(night>0){
      lampDir.copy(skyUniforms.moonDir.value);
      lampDir.y=Math.max(lampDir.y,.32);
      lampDir.normalize().multiplyScalar(110).add(sun.target.position);
      sun.position.lerp(lampDir,night);
      const high=T.MathUtils.smoothstep(skyUniforms.moonDir.value.y,-.042,.22);
      sun.intensity=lerp(sun.intensity,(.108+.465*high)*(1-.61*rain),night);
      sun.color.lerp(moon,night);
      fill.color.lerp(moon,night);fill.groundColor.lerp(loam,night);
      fill.intensity=lerp(fill.intensity,.287+.071*high,night);
      // The sky reaches blue hour before the last direct light is gone.
      // Matching extinction prevents a luminous line of distant trees.
      scene.fog.color.lerp(deep,1-Math.pow(1-night,3.52));
      scene.fog.color.lerp(twilight,.748*Math.sin(Math.PI*night));
      scene.fog.density=lerp(scene.fog.density,.0079,night);
    }
    return night;
  }
  return {climate,dome,update,sync};
}
