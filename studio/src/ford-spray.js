// Two scales of water driven by the actual time and place of entry.
// The crown is a fan of ballistic jets and fine break-up. Small, repeating
// sheets travel at shoulder level between strokes on the way across.
// One instance per swimmer, independent of frame rate and playback speed.
import * as T from 'three';
import {gust} from './gust.js';

function sheets(root,burst,light){
  const limit=burst?19:94,n=burst?1848:94;
  const g=new T.InstancedBufferGeometry();
  const seed=[],velocity=[],style=[],vertices=[],index=[];
  let bits=burst?40762:892;
  const rnd=()=>((bits=Math.imul(bits,1664525)+1013904223|0)>>>0)/4294967296;
  // Drops in one jet share the main vector but separate in flight.
  const rays=Array.from({length:burst?83:16},(_,i)=>{
    const az=rnd()*2.87+.05,side=i%2?1:-1;
    const delay=rnd(),speed=.52+2.17*rnd(),lift=(1.19+3.15*rnd()+.8*rnd())*(i%8?.92:1.13);
    return {advance:.204+(.974-.43*delay)*rnd(),x:Math.cos(az)*speed+1.14,y:lift,z:side*(.31+Math.sin(az)*speed),delay,side};
  });
  for(let i=0;i<n;i++){
    const r=rays[i%rays.length],m=rnd(),scatter=.08+.59*m;
    const dx=rnd()-.5,dz=rnd()-.5;
    const thick=rnd(),foam=burst&&i%6===0,fog=burst&&i%17===0;
    const w=fog?.104+.086*rnd():foam?.028+.038*rnd():.0023+.0118*thick**2;
    const h=r.y*(.4+.67*rnd())*(foam?.71:1);
    const vx=r.x+.9*scatter*dx,vy=h,vz=r.z+scatter*dz;
    const offset=.251*r.delay+.033*rnd();
    const side=r.side*(.12+.084*rnd());
    const tint=rnd(),rand=rnd(),delay=rnd();
    const k=i*4;
    for(let j=0;j<4;j++){
      vertices.push(j===1||j===2?1:-1,j>1?1:-1,0);
      seed.push(r.advance+.197*dx,side+.141*dz,offset,delay);
      velocity.push(vx,vy,vz,w);
      style.push(tint,rand,foam?1:0,fog?1:0);
    }
    index.push(k,k+1,k+2,k,k+2,k+3);
  }
  const poses=new T.InstancedBufferAttribute(new Float32Array(limit*4),4).setUsage(T.DynamicDrawUsage);
  const states=new T.InstancedBufferAttribute(new Float32Array(limit*4),4).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('launch',new T.Float32BufferAttribute(seed,4));
  g.setAttribute('jet',new T.Float32BufferAttribute(velocity,4));
  g.setAttribute('fleck',new T.Float32BufferAttribute(style,4));
  g.setAttribute('entry',poses);g.setAttribute('stroke',states);
  g.setIndex(index);
  const mat=new T.ShaderMaterial({uniforms:light,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec4 jet, fleck, launch, entry, stroke;
      uniform vec3 riverSun;
      uniform float breeze;
      varying vec2 loc;
      varying vec4 spume;
      varying vec2 rime;
      void main(){
        float age=entry.w,scale=stroke.w;
        float id=stroke.z;
        float cloud=fleck.w;
        float body=fleck.z;
        vec3 speed=jet.xyz;
        float radius=jet.w;
        vec2 offset=launch.xy;
        float t=age-launch.z;
        float intensity=1.;
        ${burst?`
          float yaw=sin(id*2.49);
          speed.x+=.54*yaw*(.5-fleck.x);
          speed.z*=.89+.163*sin(1.71*id);
          speed.y*=.974+.121*cos(1.34*id)+.159*scale;
          if(yaw<0.){
            speed.z=-speed.z;
            offset.y=-offset.y;
          }
          offset.x+=1.84*launch.z;
        `:`
          float burst=.51+.49*cos(id+sign(speed.z)*1.59+age*10.4);
          t=fract(age*(2.47+fleck.x)+launch.w+id)*.38;
          offset.x=.31+.68*offset.x;
          offset.y*=1.28;
          speed.x=speed.x*.29-1.78;
          speed.z*=.48;
          speed.y*=.174+.28*burst;
          radius*=.86;
          intensity=.53+.41*burst;
        `}
        float e=max(t,0.);
        float drag=(1.-exp(-e*1.52))/1.52;
        vec3 p=vec3(offset.x+speed.x*drag,.016+speed.y*e-4.905*e*e,offset.y+speed.z*drag);
        float living=smoothstep(.0,.036,t)*smoothstep(.0,.066,p.y)*(1.-smoothstep(.39,1.27,e));
        if(living<.003){
          gl_Position=vec4(2.,2.,2.,1.);
          loc=vec2(0.);spume=vec4(0.);rime=vec2(0.);return;
        }
        mat2 basis=mat2(stroke.xy,vec2(-stroke.y,stroke.x));
        p.xz=basis*p.xz*scale;
        // The drop leaves the animal with its original velocity and
        // accelerates into the moving air. Let fine mist carry furthest.
        vec2 wind=vec2(1.,.34)*breeze*(.12+.29*(1.-body)+.7*cloud);
        p.xz+=wind*(e-drag);
        // Bright transmission through the droplets, strongest looking
        // upriver into a low sun. Use the same sun as the water below.
        float forward=max(0.,dot(normalize(entry.xyz+p-cameraPosition),riverSun));
        float rim=forward*forward*(.28+.72*forward*forward);
        vec4 eye=viewMatrix*vec4(entry.xyz+p,1.);
        vec3 vel=vec3(speed.x*exp(-e*1.52),speed.y-9.81*e,speed.z*exp(-e*1.52));
        vel.xz=basis*vel.xz*scale+wind*(1.52*drag);
        vec2 axis=(viewMatrix*vec4(vel,0.)).xy;
        float shift=max(.001,length(axis));
        vec2 dir=axis/shift;
        float pixel=(-eye.z)/(391.*projectionMatrix[1][1]);
        float width=max(.69*pixel,radius*(1.+.24*rim));
        float stretch=width+.0038*shift*(1.-cloud);
        eye.xy+=position.y*dir*stretch+position.x*vec2(dir.y,-dir.x)*width;
        gl_Position=projectionMatrix*eye;
        loc=position.xy;
        float alpha=mix(.94,.48,body)*(1.-.88*cloud);
        float opacity=intensity*living*alpha*clamp(radius/width,.16,1.);
        float sparkle=sin((fleck.x+.03*id)*118.+4.*t);
        spume=vec4(opacity,clamp(fleck.y+.13*sparkle,0.,1.),body,cloud);
        rime=vec2(launch.w,rim);
      }
    `,
    fragmentShader:`
      varying vec2 loc;
      varying vec4 spume;
      varying vec2 rime;
      uniform float sun,warmth;
      void main(){
        float r=dot(loc,loc);
        if(r>1.)discard;
        float mask=1.-smoothstep(.018,.96,r);
        float a=mix(sqrt(mask),mask*mask,max(spume.z,spume.w))*spume.x;
        float hue=spume.y-.23*spume.z;
        vec3 colour=mix(vec3(.092,.056,.032),vec3(.85,.775,.632),smoothstep(.04,.79,hue));
        colour+=vec3(1.35,1.39,1.44)*smoothstep(.73,.954,hue)*(1.-smoothstep(.0,.88,r));
        if(spume.w>.5||spume.z>.5){
          float lump=sin(6.13*loc.x+13.17*rime.x)+cos(8.47*loc.y-1.93*loc.x+9.8*rime.x);
          a*=max(.0,.94+.28*lump+.33*sin(16.*loc.y+3.67*lump)*sin(20.*loc.x+2.1*lump));
          colour+=vec3(.194,.168,.133);
        }
        vec3 beam=mix(vec3(1.,.93,.82),vec3(1.,.52,.18),warmth);
        float mist=.23+.73*spume.w+.29*spume.z;
        float pin=3.8*smoothstep(.65,.97,hue)*mask*mask;
        colour*=sun*mix(vec3(1.),beam,.47*warmth);
        colour+=beam*sun*rime.y*(mist+pin)*(.94+2.4*warmth);
        gl_FragColor=vec4(colour,min(1.,a*(1.+.37*rime.y)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(g,mat);
  mesh.name=burst?'Water thrown up on entry':'Drops off the shoulders';
  mesh.frustumCulled=false;mesh.renderOrder=3;root.add(mesh);
  let count=0;
  return {
    add(x,y,z,c,s,t,a){
      if(count>=limit)return;
      poses.setXYZW(count,x,y,z,t);
      states.setXYZW(count,c,s,a.phase,a.size);
      count++;
    },
    end(){
      g.instanceCount=count;mesh.visible=count>0;
      if(count)poses.needsUpdate=states.needsUpdate=true;
      count=0;
    }
  };
}

export function fordSpray(root,ctx){
  const light={sun:{value:1},breeze:{value:0},warmth:{value:0},riverSun:ctx.riverSun??{value:new T.Vector3(0,1,0)}};
  const burst=sheets(root,true,light),swim=sheets(root,false,light);
  return {
    add(a,f,t){
      if(a.range>132||!a.passage)return;
      const h=a.splash;
      if(h&&h.age>-.14&&h.age<1.49){
        burst.add(h.x,f.stage,h.z,h.c,h.s,h.age,a);
      }
      if(f.soak>.084&&(!h||h.age>.215)){
        swim.add(a.x,f.stage,a.z,Math.cos(a.angle),-Math.sin(a.angle),t%4096,a);
      }
    },
    end(){
      const day=ctx.conditions;
      light.breeze.value=.19+1.06*gust(ctx.animalTime);
      light.sun.value=day.afterDark?.04:1-.58*(day.evening||0)-.17*(day.wet||0);
      light.warmth.value=day.afterDark?0:(day.evening||0)*(1-(day.wet||0));
      burst.end();swim.end();
    }
  };
}
