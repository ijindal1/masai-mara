import {chosenForFocus} from './sightings.js';
import {crossingView} from './crossing-view.js';
import {fordSpray} from './ford-spray.js';
import {columnMesh} from './column-skin.js';
import * as T from 'three';
const {cos,sin,abs,max,min,atan,PI}=Math;
const {smoothstep,clamp}=T.MathUtils;

// Ground and water share one surface definition. Feet follow the reach
// under the river until buoyancy takes the body's weight. A push off the
// lip is followed by a short pitched descent, then the head comes back up.
export function footing(a,ctx){
  const {x,z,angle,size,launch}=a,c=cos(angle),s=-sin(angle);
  const width=.61*size;
  const f=ctx.height(x+c*width,z+s*width),b=ctx.height(x-c*width,z-s*width);
  const y=(b+f)*.5-.012;
  const bed=ctx.bank(x,z),r=bed?.r;
  const u=r?abs((x-r.x)*r.nx+(z-r.z)*r.nz):Infinity;
  const stage=bed&&u<bed.width+2.5?bed.level+.02:y-4;
  const afloat=stage-size*(.952+.041*sin(a.step*.91)+.077*a.impact);
  let feet=max(afloat,y),tilt=atan((f-b)/(2*width));
  if(launch){
    // Pitch about the last hind-foot plant. In flight the trajectory is
    // measured between two fixed heights, independent of the riverbed.
    const {duration,age}=launch,elapsed=age+duration;
    const rear=1.08*size;
    const push=ctx.height(launch.x-launch.c*rear,launch.z-launch.s*rear)+.06*size;
    const touch=bed.level+.02+.158*size;
    const dy=(touch-push)/duration;
    const release=smoothstep(elapsed,-.15,0);
    const airborne=push+elapsed*(dy-4.905*age);
    // Keep downward momentum as the forefeet enter. Water resistance
    // transfers support to buoyancy over the first swimming stroke.
    const sink=touch+age*(dy-4.905*duration+3.8*age);
    const settle=smoothstep(age,.04,.48);
    if(elapsed<0)feet+=(push-feet)*release;
    else if(age<=0)feet=airborne;
    else feet+=(sink-feet)*(1-settle);
    tilt+=(.045-.26*a.leap-tilt)*release*(1-settle);
  }
  const soak=clamp((stage-feet)/size,0,1);
  tilt=tilt*(1-smoothstep(soak,.04,.85))+.046*soak;
  return {feet,tilt,stage,soak};
}

function middleDistance(root,ctx){
  const n=512,mesh=columnMesh(n,true,'passage');
  const step=new T.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage);
  mesh.geometry.setAttribute('signal',step);
  mesh.name='Moving column on the river banks';
  mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.count=0;root.add(mesh);
  const item=new T.Object3D(),tint=new T.Color();
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.setColorAt(0,tint);
  const animals=[],bounds=new T.Sphere();
  // Keep the full simulation and its ripples. Compact only the bodies
  // drawn by this camera, including offscreen animals casting shadows.
  ctx.frameColumn=(view,light,lamp)=>{
    mesh.count=0;
    for(const a of animals){
      const f=a.foot;
      bounds.center.set(a.x,f.feet+.91*a.size,a.z);
      bounds.radius=2.3*a.size;
      if(!view.intersectsSphere(bounds)&&!light?.intersectsSphere(bounds)&&
         !(lamp&&bounds.distanceToPoint(lamp)<57))continue;
      const i=mesh.count++;
      item.position.set(a.x,f.feet,a.z);
      item.rotation.set(0,a.angle,f.tilt,'YXZ');
      item.scale.setScalar(a.size);
      item.updateMatrix();mesh.setMatrixAt(i,item.matrix);
      mesh.setColorAt(i,tint.setScalar(a.coat*(1-.34*f.soak)));
      step.setXYZW(i,a.step,a.run,a.stride,f.soak);
    }
    mesh.visible=mesh.count>0;
    if(!mesh.visible)return;
    for(const attr of [step,mesh.instanceMatrix,mesh.instanceColor]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,mesh.count*attr.itemSize);
      attr.needsUpdate=true;
    }
  };
  return {
    add(a){animals.push(a)},
    begin(){animals.length=0}
  };
}

function wakes(root,ctx){
  const plane=new T.PlaneGeometry(1,1).rotateX(-PI/2);
  const count=260,params=new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage);
  plane.setAttribute('crest',params);
  // A shallow trough down the centre between a pair of diverging wakes.
  // Shadows are drawn into the same plane so a swimmer feels immersed.
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{riverSun:ctx.riverSun??{value:new T.Vector3(0,1,0)}},
    vertexShader:`
      uniform vec3 riverSun;
      attribute vec4 crest;
      varying vec4 state;
      varying float gold;
      varying vec2 st;
      void main(){
        state=crest;st=uv;
        vec3 ray=normalize(instanceMatrix[3].xyz-cameraPosition);
        gold=(1.-smoothstep(.06,.54,riverSun.y))*smoothstep(.16,.95,dot(ray,riverSun));
        // The crossing is 34 km from the world origin. Apply projection
        // last to resolve the few centimetres between foam and water.
        vec4 eye=(viewMatrix*instanceMatrix)*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec4 state;
      varying float gold;
      varying vec2 st;
      float hash(vec2 p){
        vec3 p3=fract(vec3(p.xyx)*.1031);
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float field(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      // A pair of broken crests at the actual hoof strike. Unlike the
      // pressure waves below they stay behind as the swimmer moves off.
      vec4 landing(float age){
        vec2 p=(st-.5)*vec2(6.5,6.5);
        float edge=field(4.3*p+state.x);
        float foam=field(21.*p+vec2(3.6*age,state.x));
        float radius=.19+2.47*age/(1.+.32*age);
        float d=length(p*vec2(.94,1.05))-radius+.19*(edge-.5)+.075*(foam-.5);
        float w=.085+min(.16,.55*fwidth(d));
        float first=1.-smoothstep(.0,w,abs(d));
        float second=1.-smoothstep(.0,w,abs(d+.17+.22*age));
        float trough=1.-smoothstep(.0,w*1.28,abs(d-.121));
        float froth=(first+.65*second)*smoothstep(.16,.8,.42*edge+.87*foam);
        float alpha=state.y*clamp(.82*froth+.28*trough,0.,.87);
        vec3 lit=mix(vec3(.9,.79,.62),vec3(1.8,1.,.37),gold);
        return vec4(mix(vec3(.042,.026,.013),lit,smoothstep(.02,.63,froth)),alpha);
      }
      vec4 wake(){
        float t=state.x;
        vec2 p=vec2(st.x-.76,(st.y-.5)*.58);
        float s=length(p*vec2(1.,1.27));
        // Follow the two shoulders out onto the flat water. Older
        // pulses spread and break up as they pass behind the animal.
        bool swimming=state.w<0.;
        float d=max(0.,-5.25*p.x);
        float pull=swimming?.5+.5*cos(state.z-1.52-3.28*d+(p.y>0.?3.14159:0.)):0.;
        float slide=.045*state.z;
        float v=field(76.*p+vec2(swimming?76.*slide:5.*t,.2*t));
        float froth=field(p*vec2(27.,41.)+vec2(swimming?27.*slide:1.97*t,6.14));
        float spread=.065+.288*max(.0,-p.x)+.019*pull;
        float side=abs(p.y)-spread+.033*(v-.5);
        float trail=(1.-smoothstep(.001,.04+.032*froth+.031*pull,abs(side)))*(1.-smoothstep(.01,.10,p.x))*smoothstep(-.76,swimming?-.35:.0,p.x);
        float arc=(1.-smoothstep(.0,.046,abs(s-.073+.017*v)))*smoothstep(-.04,.07,p.x);
        float ring=1.-smoothstep(.0,.024,abs(s-.24+.033*froth));
        float sideWave=(1.-smoothstep(.001,.032,abs(side-.058+.029*froth)))*smoothstep(-.768,-.165,p.x)*(1.-smoothstep(-.1,.061,p.x));
        float bubbles=field(169.*p+vec2(swimming?slide*163.:t*6.8,-.5*t));
        float frothy=smoothstep(.306,.85,v*.6+froth*.52+.37*(bubbles-.42));
        float foam=max(max(trail,arc),max(swimming?0.:ring*state.z,(.58+.31*pull)*sideWave))*frothy;
        float eddy=1.-smoothstep(.025,.294,length((p+vec2(.095,0.))*vec2(.65,1.63)));
        float wash=smoothstep(.6,.82,.64*froth+.52*bubbles)*(1.-smoothstep(.024,.085,abs(side+.04)));
        foam=clamp(foam+.43*wash*eddy+.31*eddy*max(0.,bubbles-.38),0.,1.);
        float life=swimming?(1.-smoothstep(-state.w-.62,-state.w,d))*(1.-smoothstep(.24,.289,abs(p.y))):1.;
        float alpha=clamp((.532*eddy+.96*foam+.143*sideWave)*state.y*life,0.,.93);
        vec3 lit=mix(vec3(.76,.70,.57),vec3(1.34,.82,.41),gold);
        return vec4(mix(vec3(.032,.023,.017),lit,clamp(foam*1.42,0.,1.)),alpha);
      }
      void main(){
        gl_FragColor=state.w>0.?landing(state.w):wake();
        if(gl_FragColor.a<.018)discard;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.InstancedMesh(plane,mat,count);
  mesh.name='Pressure waves and swirling surface foam';
  mesh.frustumCulled=false;root.add(mesh);
  const obj=new T.Object3D();
  const spray=fordSpray(root,ctx);
  return {
    begin(){mesh.count=0},
    add(a,f,time,light=1){
      const h=a.splash;
      // Grow the wake only as far as the swimmer has travelled since
      // impact. A seek uses the same point on the bank as live playback.
      const reach=h?.54+Math.hypot(a.x-h.x,a.z-h.z)/a.size:4.62;
      spray.add(a,f,reach);
      if(h&&h.age>0&&h.age<1.58&&mesh.count<count){
        const i=mesh.count++,u=.59*a.size;
        obj.position.set(h.x+h.c*u,f.stage+.029,h.z+h.s*u);
        obj.rotation.y=-Math.atan2(h.s,h.c);
        obj.scale.set(6.5*a.size,1,6.5*a.size);obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);
        const energy=smoothstep(h.age,0,.075)*(1-smoothstep(h.age,.31,1.58));
        params.setXYZW(i,a.phase,energy*light,0,h.age);
      }
      const depth=smoothstep(f.soak,.005,.36);
      if(!depth||mesh.count>=count)return;
      const i=mesh.count++,size=a.size;
      const c=cos(a.angle),s=-sin(a.angle);
      obj.position.set(a.x-c*size*.79,f.stage+.022+(i%5)*.002,a.z-s*size*.79);
      obj.rotation.y=a.angle;
      obj.scale.set(5.25*size,1,3.14*size);obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);
      params.setXYZW(i,time%1024+a.phase,depth*light,a.passage?a.step:a.impact||0,a.passage?-reach:0);
    },
    end(){
      mesh.visible=mesh.count>0;
      if(mesh.visible)params.needsUpdate=mesh.instanceMatrix.needsUpdate=true;
      spray.end();
    }
  };
}

export function riverLife(root,ctx){
  const column=middleDistance(root,ctx),water=wakes(root,ctx);
  return {
    begin(){
      column.begin();water.begin();ctx.splash=0;ctx.surge=0;
      if(!ctx.passage)return;
      const herd=ctx.creatures.filter(a=>a.passage&&a.range<=245);
      herd.sort((a,b)=>a.range-b.range);
      // The distant column normally draws as one batch. Give the visible
      // swimmer and the particular animal chosen through the glasses a
      // rig with real optical landmarks even after passing the usual LOD.
      const lead=crossingView(ctx)?.animal?.id;
      let i=0;
      for(const a of herd){
        a.detail=i++<17&&a.range<69||(a.id===ctx.passage.leader||a.head>.015)&&a.range<128||
          a.id===lead||a.id===ctx.riverPhoto?.subject?.id||a.id===ctx.glassTarget||chosenForFocus({species:a.kind,animal:a});
        const f=a.foot=footing(a,ctx);
        if(!a.detail)column.add(a);
        water.add(a,f,ctx.animalTime);
        const gain=1-smoothstep(a.range,21,104);
        ctx.splash+=gain*(a.impact*.83+min(1,f.soak)*.037);
        ctx.surge+=gain*min(1,a.speed*.41)*.013;
      }
      ctx.splash=min(1,ctx.splash);
      ctx.surge=min(1,ctx.surge);
    },
    ripple:water.add,
    end(){water.end()}
  };
}
