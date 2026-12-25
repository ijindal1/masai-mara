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
  const {x,z,angle,size,phase}=a,c=cos(angle),s=-sin(angle);
  const width=.61*size;
  const f=ctx.height(x+c*width,z+s*width),b=ctx.height(x-c*width,z-s*width);
  const y=(b+f)*.5-.012;
  const bed=ctx.bank(x,z),r=bed?.r;
  const u=r?abs((x-r.x)*r.nx+(z-r.z)*r.nz):Infinity;
  const stage=bed&&u<bed.width+2.5?bed.level+.02:y-4;
  const afloat=stage-size*(.952+.041*sin(a.step*.91)+.077*a.impact);
  const bob=a.lift*(.54+.19*sin(phase)+.77*smoothstep(a.leap,.15,.85));
  const feet=max(afloat,y)+bob;
  const soak=clamp((stage-feet)/size,0,1);
  const tilt=atan((f-b)/(2*width))*(1-smoothstep(soak,.04,.85))*(1-a.lift)
    +.10*a.lift*cos(a.leap*PI)-.105*a.lift+.046*soak;
  return {feet,tilt,stage,soak};
}

function middleDistance(root){
  const n=512,mesh=columnMesh(n,true,'passage');
  const step=new T.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage);
  mesh.geometry.setAttribute('signal',step);
  mesh.name='Moving column on the river banks';
  mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.count=0;root.add(mesh);
  const item=new T.Object3D(),tint=new T.Color();
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return {
    add(a,f){
      const i=mesh.count++;
      item.position.set(a.x,f.feet,a.z);
      item.rotation.set(0,a.angle,f.tilt,'YXZ');
      item.scale.setScalar(a.size);
      item.updateMatrix();mesh.setMatrixAt(i,item.matrix);
      mesh.setColorAt(i,tint.setScalar(a.coat*(1-.34*f.soak)));
      step.setXYZW(i,a.step,a.run,a.stride,f.soak);
    },
    begin(){mesh.count=0},
    end(){
      mesh.visible=mesh.count>0;
      if(mesh.visible)step.needsUpdate=mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
    }
  };
}

function wakes(root,ctx){
  const plane=new T.PlaneGeometry(1,1).rotateX(-PI/2);
  const count=260,params=new T.InstancedBufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
  plane.setAttribute('crest',params);
  // A shallow trough down the centre between a pair of diverging wakes.
  // Shadows are drawn into the same plane so a swimmer feels immersed.
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      attribute vec3 crest;
      varying vec3 state;
      varying vec2 st;
      void main(){
        state=crest;st=uv;
        gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 state;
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
      void main(){
        float t=state.x;
        vec2 p=vec2(st.x-.76,(st.y-.5)*.58);
        float s=length(p*vec2(1.,1.27));
        float v=field(76.*p+vec2(t*5.,.2*t));
        float froth=field(p*vec2(27.,41.)+vec2(t*1.97,6.14));
        float spread=.065+.288*max(.0,-p.x);
        float side=abs(p.y)-spread+.033*(v-.5);
        float trail=(1.-smoothstep(.001,.04+.032*froth,abs(side)))*(1.-smoothstep(.01,.10,p.x))*smoothstep(-.76,.0,p.x);
        float arc=(1.-smoothstep(.0,.046,abs(s-.073+.017*v)))*smoothstep(-.04,.07,p.x);
        float ring=1.-smoothstep(.0,.024,abs(s-.24+.033*froth));
        float sideWave=(1.-smoothstep(.001,.032,abs(side-.058+.029*froth)))*smoothstep(-.768,-.165,p.x)*(1.-smoothstep(-.1,.061,p.x));
        float bubbles=field(169.*p+vec2(t*6.8,-.5*t));
        float frothy=smoothstep(.306,.85,v*.6+froth*.52+.37*(bubbles-.42));
        float foam=max(max(trail,arc),max(ring*state.z,.58*sideWave))*frothy;
        float eddy=1.-smoothstep(.025,.294,length((p+vec2(.095,0.))*vec2(.65,1.63)));
        float wash=smoothstep(.6,.82,.64*froth+.52*bubbles)*(1.-smoothstep(.024,.085,abs(side+.04)));
        foam=clamp(foam+.43*wash*eddy+.31*eddy*max(0.,bubbles-.38),0.,1.);
        float alpha=clamp((.532*eddy+.96*foam+.143*sideWave)*state.y,0.,.93);
        if(alpha<.018)discard;
        gl_FragColor=vec4(mix(vec3(.032,.023,.017),vec3(.76,.70,.57),clamp(foam*1.42,0.,1.)),alpha);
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
      spray.add(a,f,time);
      const depth=smoothstep(f.soak,.005,.36);
      if(!depth||mesh.count>=count)return;
      const impact=a.impact||0;
      const i=mesh.count++,size=a.size;
      const c=cos(a.angle),s=-sin(a.angle);
      obj.position.set(a.x-c*size*.79,f.stage+.022+(i%5)*.002,a.z-s*size*.79);
      obj.rotation.y=a.angle;
      obj.scale.set(5.25*size,1,3.14*size);obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);
      params.setXYZ(i,time%1024+a.phase,depth*light,impact);
    },
    end(){
      mesh.visible=mesh.count>0;
      if(mesh.visible)params.needsUpdate=mesh.instanceMatrix.needsUpdate=true;
      spray.end();
    }
  };
}

export function riverLife(root,ctx){
  const column=middleDistance(root),water=wakes(root,ctx);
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
          a.id===lead||a.id===ctx.glassTarget||chosenForFocus({species:a.kind,animal:a});
        const f=a.foot=footing(a,ctx);
        if(!a.detail)column.add(a,f);
        water.add(a,f,ctx.animalTime);
        const gain=1-smoothstep(a.range,21,104);
        ctx.splash+=gain*(a.impact*.83+min(1,f.soak)*.037);
        ctx.surge+=gain*min(1,a.speed*.41)*.013;
      }
      ctx.splash=min(1,ctx.splash);
      ctx.surge=min(1,ctx.surge);
    },
    ripple:water.add,
    end(){water.end();column.end()}
  };
}
