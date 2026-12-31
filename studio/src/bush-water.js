import {riverMargin} from './river-margin.js';
import * as T from 'three';
import {poolRings,ringUniforms,ringSurface} from './pool-rings.js';
import {waterPlan} from './water-plan.js';
import {scans} from './surfaces.js';
import {riverMirror} from './river-reflection.js';
import {workshop} from './places.js';
const V=(...a)=>new T.Vector3(...a);
const {cos,sin,hypot,min,max,floor,ceil}=Math;
const clamp=(v,a,b)=>max(a,min(b,v));

// Narrow strips stream with the jeep. At a bridge the road grade takes
// precedence, and the river drops beneath the existing road surface.
import {horizonLight} from './air.js';
export function waterways(parent,ctx,clock,sky){
  const active=new Map(),bridges=new Map();
  const {chunks,cell,id,wet,level}=waterPlan(ctx);
  const sightings=(ctx.free?ctx.stops:ctx.encounters||[]).filter(e=>e.species==='Hippo').map(e=>ctx.along(e.s));
  const layers={'river':new T.MeshStandardMaterial({color:0x80664b,roughness:.33,side:T.DoubleSide,vertexColors:true}),
    'earth':new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})};
  layers.earth.onBeforeCompile=s=>{
    horizonLight(s,sky);
    s.uniforms.mudMap={value:scans.road};
    s.uniforms.fleck={value:scans.pasture};
    s.uniforms.gravel={value:scans.scree};
    s.vertexShader='varying vec3 riverside;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n riverside=position;');
    s.fragmentShader='varying vec3 riverside; uniform sampler2D mudMap,fleck,gravel;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 q=riverside.xz+.59*riverside.y;
      float grain=texture2D(mudMap,q*.59).r;
      float grit=texture2D(fleck,q*1.24).r;
      float textureTone=texture2D(gravel,q*.42).r;
      float cut=texture2D(gravel,mat2(.4,.74,-.74,.4)*q).r;
      float wear=texture2D(mudMap,mat2(.1,.16,-.16,.1)*q).r;
      float base=.37+.96*grain+.69*grit;
      diffuseColor.rgb*=base*clamp(.8+1.31*(textureTone-.47)+.94*(cut-.48)+.92*(wear-.45),.29,1.53);
    `);
  };
  const rings=ctx.rings=poolRings();
  const mirror=riverMirror(ctx,layers.river,layers.earth);
  layers.river.onBeforeCompile=shader=>{
    horizonLight(shader,sky);
    Object.assign(shader.uniforms,mirror.uniforms,rings.uniforms,ctx.climate);
    shader.uniforms.moonAmount??={value:0};
    shader.uniforms.flowTime=clock;
    shader.uniforms.streamNoise={value:ctx.texture};
    shader.uniforms.currentNoise=ctx.flow;
    shader.vertexShader='varying vec3 pos; varying vec2 meander;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npos=position;meander=uv;');
    shader.fragmentShader=ringUniforms+'varying vec3 pos; varying vec2 meander; uniform float flowTime,rainAmount,greenAmount; uniform sampler2D streamNoise,currentNoise,riverGlass; uniform mat4 riverMatrix; uniform float baseStage,mirrorWeight,moonAmount; uniform vec3 riverSun;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=normalize(cameraPosition-pos);
      float a=flowTime*.92;
      vec2 p=pos.xz;
      // Strips carry signed distance across the channel and metres
      // along it. Slower water at the margins meets the faster threads.
      float bank=smoothstep(.53,1.02,abs(meander.x));
      vec2 line=vec2(meander.x*15.,meander.y);
      float time=a*(1.+greenAmount*.24+rainAmount*.17);
      vec2 silt=texture2D(currentNoise,(line-vec2(.0,time*.98))*vec2(.00144,.00058)).rg-.5;
      vec2 turn=texture2D(currentNoise,(line+4.4*silt-vec2(.0,time*.68))*vec2(.0045,.00185)).rg-.5;
      float current=1.-.45*bank;
      vec2 foamUV=line+3.6*silt+turn*1.46;
      vec2 swell=texture2D(currentNoise,(foamUV-vec2(.0,time*.92))*vec2(.018,.0081)).rg-.5;
      vec2 disturbed=texture2D(currentNoise,(foamUV-vec2(.0,time*.58))*vec2(.0095,.021)).rg-.5;
      vec2 flow=mix(disturbed,swell,current);
      vec2 wind=texture2D(streamNoise,p*vec2(.119,.23)+vec2(.002,a*.017)+flow*.063).rg-.5;
      vec2 tiny=texture2D(currentNoise,p*.073+vec2(.03,-.081)*time).rg-.5;
      // Wind crosses the channel almost at right angles. Bands with two
      // wavelengths move at different speeds and break around a point bar.
      vec2 run=mat2(.89,.456,-.456,.89)*p+.076*flow+.09*turn;
      vec2 waves=texture2D(currentNoise,(run-vec2(-.073,.206)*time)*vec2(.012,.058)).rg-.5;
      vec2 caps=texture2D(currentNoise,(run+.019*waves+vec2(.038,-.144)*time)*vec2(.048,.152)).rg-.5;
      float chop=.091+.047*turn.x+.083*rainAmount+.012*greenAmount;
      vec2 slope=(flow*.75+turn*.23+disturbed*.62+tiny*(.54+.66*rainAmount)+wind*.47)*chop;
      slope+=mat2(.89,-.456,.456,.89)*((waves*.163+caps*.116)*vec2(.47,.94))*(.86+1.04*flow.x);
      ${ringSurface}
      vec3 n=normalize(vec3(slope.x,1.,slope.y));
      vec3 bounce=reflect(-eye,n);
      float slopeEye=clamp(dot(n,eye),0.,1.);
      float fresnel=pow(1.-slopeEye,4.41);
      float day=1.-.978*moonAmount;
      vec3 sunRay=length(riverSun)>.1?normalize(riverSun):normalize(vec3(-.28,.42,.9));
      float evening=1.-smoothstep(.064,.52,sunRay.y);
      float alignment=clamp(dot(bounce,sunRay),0.,1.);
      float glint=.19*pow(alignment,116.)+3.42*pow(alignment,1960.);
      vec3 haze=mix(vec3(.43,.55,.62),vec3(.88,.52,.31),evening*.67);
      vec3 sky=mix(vec3(.103,.109,.067),haze,smoothstep(-.08,.41,bounce.y));
      vec3 reflection=mix(sky,vec3(.27,.30,.31),rainAmount*.72)*day;
      if(mirrorWeight>.001){
        vec4 pt=riverMatrix*vec4(pos.x,baseStage,pos.z,1.);
        vec2 uv=pt.xy/pt.w*.5+.5;
        float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
        vec2 jitter=vec2(.113,.487)*slope+vec2(.0038,.012)*wind;
        jitter*=1.-.76*waterShade;
        vec3 glass=texture2D(riverGlass,uv+jitter).rgb;
        float weight=mirrorWeight*smoothstep(.0,.055,edge)*(1.-smoothstep(.36,1.7,abs(pos.y-baseStage)));
        reflection=mix(reflection,glass,weight*.93);
      }
      // The Mara carries brown suspended sediment. Sky appears in the
      // shallower facets between swells, even close to the opposite bank.
      float ripple=dot(slope,eye.xz);
      float mud=smoothstep(-.59,.61,silt.x+.52*turn.y+.14*swell.x+bank*.19);
      float thread=smoothstep(.45,.68,swell.x+.48*turn.y+.37*silt.x+.22*tiny.x);
      float seam=smoothstep(.73,1.06,abs(meander.x)+.053*turn.x+.064*silt.y);
      vec3 body=mix(vec3(.114,.088,.045),vec3(.249,.149,.072),mud);
      body*=.92+.22*turn.x+.12*flow.y+.74*ripple;
      vec3 water=outgoingLight*vec3(.42,.326,.225)+day*body*(.68+.10*greenAmount);
      water=mix(water,vec3(.156,.091,.047)*day,seam*.28);
      float dust=thread*(.19+.48*bank)+.05*seam;
      vec3 spume=vec3(.59,.50,.34)*dust*day;
      float gain=clamp(.045+.412*fresnel+.54*max(0.,-ripple)-.059*bank+.037*contact,.04,.73);
      // Very short crests catch the open sky. Fade this detail before
      // it becomes smaller than a pixel in the balloon view.
      float fine=1.-smoothstep(.026,.146,length(fwidth(p)));
      float silver=smoothstep(.048,.187,-ripple+.054*caps.y+.031*tiny.x);
      float tip=smoothstep(.32,.68,caps.y+.55*wind.y+.69*tiny.x+.23*waves.y);
      float flash=(silver*silver*(.29+tip*2.22)+tip*contact*.71+wakeLight*(.66+2.1*tip))*fine;
      outgoingLight=mix(water,reflection,gain)*(1.-.45*bank)+spume*.29;
      outgoingLight*=1.-waterShade*.87;
      outgoingLight+=day*(rimFoam*vec3(.59,.52,.41)+flash*haze*(1.-.81*rainAmount)
        +glint*vec3(1.81,1.53,1.09)*(1.-.97*rainAmount));
      #include <opaque_fragment>
    `);
  };
  ctx.water=wet;
  function rail(draw,at,s,end){
    draw.beam('earth',0x6f594a,at(s,-.18),at(s,.78),.102,.092,7);
    draw.beam('earth',0xb7a077,at(s,.74),at(end,.74),.079,.079,8);
    draw.beam('earth',0x584432,at(s,.33),at(end,.33),.054,.054,7);
    draw.beam('earth',0x9f7145,at(s,-.2),at(end,-.2),.32,.32,6);
  }
  // Each mapped segment has its own chainage. Anchor posts to the segment
  // geometry so the same bridge is present from either direction of travel.
  function mappedCrossing(key,scene,q,draw){
    const p=q.segment;
    if(!p)return;
    const dx=p.dx/p.l,dz=p.dz/p.l;
    const from=4*floor(max(0,q.s-p.s-26)/4),to=min(p.l,q.s-p.s+26);
    for(let s=from;s<to;s+=4){
      const end=min(p.l,s+4),mid=(s+end)*.5;
      const x=p.x+dx*mid,z=p.z+dz*mid;
      const tag=x+':'+z;
      if(bridges.has(tag))continue;
      const w=wet(x,z,false);
      if(!w||w.d>w.width+1.4)continue;
      for(const side of [-3.52,3.52]){
        // Leave the mouths of nearby junctions open.
        if(ctx.nearest(x-side*dz,z+side*dx,0).d<3.25)continue;
        const at=(t,h)=>{
          const u=p.x+t*dx-side*dz,v=p.z+t*dz+side*dx;
          return V(u,ctx.height(u,v)+h,v);
        };
        rail(draw,at,s,end);
      }
      bridges.set(tag,key);
      (scene.userData.segments??=[]).push(tag);
    }
  }
  // Low timber guard rails at actual crossings. The central road mesh
  // remains the vehicle surface. Build only pieces beside an active river.
  function crossing(key,scene,a,b,draw){
    const x=(a.x+b.x)*.5,z=(a.z+b.z)*.5,q=ctx.nearest(x,z,0);
    if(q.d>11)return;
    if(ctx.free)return mappedCrossing(key,scene,q,draw);
    const from=4*floor(max(0,q.s-34)/4),to=min(ctx.length,q.s+34);
    const segments=[];
    for(let s=from;s<to;s+=4){
      if(bridges.has(s))continue;
      const p=ctx.along(s),w=wet(p.x,p.z,false);
      if(!w||w.d>w.width+1.4)continue;
      const end=min(ctx.length,s+4);
      for(const side of [-1,1]){
        const at=(t,h)=>{const v=ctx.along(t,side*3.52);return V(v.x,v.y+h,v.z)};
        rail(draw,at,s,end);
      }
      segments.push(s);bridges.set(s,key);
    }
    if(!scene.userData.segments)scene.userData.segments=[];
    scene.userData.segments.push(...segments);
  }
  function draw(key,list){
    const scene=new T.Group();scene.name='Watercourse';parent.add(scene);
    const geometry=workshop(scene,layers,key),{quad,finish}=geometry;
    const shore=riverMargin(geometry,ctx,sightings);
    for(const {a,b,pan} of list){
      if(!pan)crossing(key,scene,a,b,geometry);
      const count=ceil((b.t-a.t)/(pan?.91:1.49));
      const sides=[-1.31,-1,-.6,0,.6,1,1.31];
      const dt=(b.t-a.t)/count;
      let prev;
      for(let j=0;j<=count;j++){
        const k=j/count,x=a.x+k*(b.x-a.x),z=a.z+k*(b.z-a.z);
        const nx=a.ax+k*(b.ax-a.ax),nz=a.az+k*(b.az-a.az);
        const bed=ctx.bank?.(x,z);
        const w=bed?.k===1?bed.width+1.23:a.w+(b.w-a.w)*k;
        const h=pan?ctx.marsh.level:level(x,z);
        const row=[];
        for(const f of sides){
          const rough=Math.abs(f)<.9?0:.37*Math.sin(.87*x+z*1.4+f)+.27*cos(2.3*z+.71*x);
          const u=x+nx*(w*f+rough),v=z+nz*(w*f+rough),q=ctx.nearest(u,v,0),d=q.d,ground=ctx.height(u,v,q);
          const high=max(h,ground+.12);
          const natural=Math.abs(f)>1?ground-.127:d<5.7?ground-.52:Math.abs(f)===1?max(h+.018,ground+.042):high;
          const y=pan?(Math.abs(f)>1?ground-.19:Math.abs(f)===1?h+.017:h):bed?.k?natural+bed.k*((Math.abs(f)>1?ground-.32:h+.013)-natural):natural;
          row.push(V(u,y,v));
          if(Math.abs(f)===1&&w>1.21)shore.plant(row.at(-1),nx*f,nz*f,h,bed,d,pan);
        }
        const banks=bed?.k>.94?null:[shore.section(row[1],row[0],pan),shore.section(row[5],row[6],pan)];
        if(prev){
          for(let n=1;n<5;n++){
            quad('river',0xe2dfcf,prev[n],prev[n+1],row[n+1],row[n],sides[n+1]-sides[n],dt,sides[n],a.t+dt*(j-1));
          }
          if(banks||prev.banks){
            const before=prev.banks??[shore.section(prev[1],prev[0],pan),shore.section(prev[5],prev[6],pan)];
            const after=banks??[shore.section(row[1],row[0],pan),shore.section(row[5],row[6],pan)];
            shore.connect(before[0],after[0]);shore.connect(after[1],before[1]);
          }
        }
        row.banks=banks;
        prev=row;
      }
    }
    finish();
    for(const m of scene.children)m.castShadow=false;
    return ()=>{
      for(const s of scene.userData.segments||[])bridges.delete(s);
      for(const m of scene.children)m.geometry.dispose();scene.removeFromParent();
    };
  }
  let x0,z0;
  function* prepare(x,z){
    const col=floor(x/cell),row=floor(z/cell);
    if(col===x0&&row===z0)return;
    x0=col;z0=row;
    const keep=new Set();
    for(let i=col-4;i<=col+4;i++)for(let j=row-4;j<=row+4;j++){
      const key=id(i,j);if(!chunks.has(key))continue;
      keep.add(key);
      if(!active.has(key)){
        active.set(key,draw(key,chunks.get(key)));
        yield;
      }
    }
    for(const [k,clear] of active)if(!keep.has(k)){clear();active.delete(k)}
  }
  return {
    prepare,
    update(x,z){for(const _ of prepare(x,z)){}},
    dispose(){mirror.dispose();for(const clear of active.values())clear();for(const m of Object.values(layers))m.dispose();active.clear();delete ctx.water;delete ctx.rings}
  };
}
