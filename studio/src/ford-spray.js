// The ballistic crown stays behind at the hoof strike. Displaced water
// wraps the chest, then breaks away to either side with each foreleg.
import * as T from 'three';
import {gust} from './gust.js';
import {hoofPhase} from './wildlife.js';

// Share the shoulder spray's instance buffer. Each section runs from
// water level under the chest over the crest and down into the wake.
function bowWash(root,light,poses,states,drive){
  const g=new T.InstancedBufferGeometry(),vertices=[],profile=[],indices=[];
  for(let i=-16;i<=16;i++){
    const angle=Math.PI*.5*T.MathUtils.clamp(i/4,-1,1);
    const aft=3.25*(Math.max(0,Math.abs(i)-4)/12)**1.54;
    for(let j=0;j<5;j++){
      const k=vertices.length/3;
      vertices.push(Math.cos(angle),Math.sin(angle),aft);
      profile.push(j*.25,[0,.7,1,.52,0][j]);
      if(i>-16&&j>0)indices.push(k-6,k-5,k-1,k-1,k-5,k);
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(profile,2));
  g.setAttribute('entry',poses);g.setAttribute('stroke',states);g.setAttribute('drive',drive);
  g.setIndex(indices);
  const mat=new T.ShaderMaterial({
    uniforms:light,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:`
      attribute vec4 entry,stroke,drive;
      uniform vec3 riverSun;
      varying vec2 flow;
      varying vec4 crest;
      void main(){
        float d=position.z,u=uv.x;
        // Forefeet pull in alternation. Carry the older pulses aft,
        // delaying their arrival progressively along each arm of the V.
        float phase=drive.x-1.52-3.28*d+.5*(1.-position.y)*drive.y;
        float pull=.5+.5*cos(phase);
        float surge=drive.z*(1.-smoothstep(.49,2.28,d));
        float depth=drive.w*(1.-smoothstep(entry.w-.62,entry.w,d));
        float roll=drive.x-3.74*d+stroke.z+1.72*position.y;
        float chop=.1*sin(1.28*roll+7.37*position.y)+.08*cos(2.11*roll-6.31*u);
        float width=.38+.17*pull+.075*d+.45*surge;
        float root=.178+.233*d;
        vec2 q=vec2(.489-d,0.)+position.xy*(root+u*width*(1.+.45*chop));
        float lift=(.094+.089*pull+.208*surge)*(1.-.64*smoothstep(.0,2.84,d));
        float height=lift*uv.y*depth*(1.+chop);
        mat2 basis=mat2(stroke.xy,vec2(-stroke.y,stroke.x));
        vec2 off=basis*q*stroke.w;
        vec3 point=entry.xyz+vec3(off.x,height*stroke.w-.018,off.y);
        // Crests roll backwards through the swimmer's local frame.
        flow=vec2(q.x+.231*drive.x,q.y)+vec2(.034*roll,stroke.z);
        float rim=max(0.,dot(normalize(point-cameraPosition),riverSun));
        crest=vec4(uv.y,depth*(1.-smoothstep(1.13,3.25,d)),.57*pull+.64*surge,rim*rim);
        vec4 eye=viewMatrix*vec4(point,1.);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 flow;
      varying vec4 crest;
      uniform float sun,warmth;
      uniform sampler2D currentNoise;
      void main(){
        vec2 eddy=texture2D(currentNoise,flow*.132).rg-.5;
        vec2 grain=texture2D(currentNoise,flow*.477+.038*eddy).rg-.5;
        // Dissolve the broken lip into the same moving silt as the river.
        // Keep a thin, translucent face below each patch of white water.
        float rim=min(.96,.72+.52*eddy.y+.46*grain.y+.12*eddy.x);
        float broken=1.-smoothstep(rim-.22,min(1.,rim+.21),crest.x);
        float foam=smoothstep(.15,.82,.51*crest.x+.155*crest.z+1.21*eddy.x+.71*grain.y+.38*grain.x);
        float alpha=crest.y*broken*smoothstep(.01,.53,crest.x+.29*eddy.y)*(.24+.55*foam);
        vec3 light=mix(vec3(.94,.855,.69),vec3(1.42,.78,.32),warmth);
        vec3 silt=mix(vec3(.126,.081,.048),vec3(.47,.354,.245),crest.x+.42*eddy.y);
        vec3 colour=mix(silt,light*(.91+.44*crest.w+.28*grain.x),foam);
        gl_FragColor=vec4(sun*colour,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(g,mat);
  mesh.name='Bow wash';mesh.frustumCulled=false;mesh.renderOrder=2;root.add(mesh);
  return mesh;
}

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
  const drive=burst?null:new T.InstancedBufferAttribute(new Float32Array(limit*4),4).setUsage(T.DynamicDrawUsage);
  if(drive)g.setAttribute('drive',drive);
  const bow=drive&&bowWash(root,light,poses,states,drive);
  g.setIndex(index);
  const mat=new T.ShaderMaterial({uniforms:light,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec4 jet, fleck, launch, entry, stroke;
      ${burst?'':'attribute vec4 drive;'}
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
          float burst=.51+.49*cos(drive.x-1.52+(speed.z<0.?drive.y:0.));
          t=fract(drive.x*(.392+.15*fleck.x)+launch.w+id)*.38;
          offset.x=.31+.68*offset.x;
          offset.y*=1.28;
          speed.x=speed.x*.29-1.78;
          speed.z*=.48;
          speed.y*=.174+.28*burst;
          radius*=.86;
          intensity=drive.w*(.53+.41*burst);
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
    add(x,y,z,c,s,t,a,rise,depth){
      if(count>=limit)return;
      poses.setXYZW(count,x,y,z,t);
      states.setXYZW(count,c,s,a.phase,a.size);
      if(drive)drive.setXYZW(count,a.step,hoofPhase(0,0,a.run,true,-1),rise,depth);
      count++;
    },
    end(){
      g.instanceCount=count;mesh.visible=count>0;
      if(count)poses.needsUpdate=states.needsUpdate=true;
      if(bow){
        bow.geometry.instanceCount=count;bow.visible=mesh.visible;
        if(count)drive.needsUpdate=true;
      }
      count=0;
    }
  };
}

export function fordSpray(root,ctx){
  const light={sun:{value:1},breeze:{value:0},warmth:{value:0},riverSun:ctx.riverSun??{value:new T.Vector3(0,1,0)},currentNoise:ctx.flow};
  const burst=sheets(root,true,light),swim=sheets(root,false,light);
  return {
    add(a,f,reach){
      if(a.range>132||!a.passage)return;
      const h=a.splash;
      if(h&&h.age>-.14&&h.age<1.49){
        burst.add(h.x,f.stage,h.z,h.c,h.s,h.age,a);
      }
      if(f.soak>.22){
        const depth=T.MathUtils.smoothstep(f.soak,.22,.71);
        const rise=h?T.MathUtils.smoothstep(h.age,.11,.26)*(1-T.MathUtils.smoothstep(h.age,.34,.86)):0;
        swim.add(a.x,f.stage,a.z,Math.cos(a.angle),-Math.sin(a.angle),reach,a,rise,depth);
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
