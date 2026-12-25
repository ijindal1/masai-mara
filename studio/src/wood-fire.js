import * as T from 'three';

// The light field is evaluated inside the fire pit. Hardware trilinear
// interpolation of this repeating 3D random field is much cheaper than
// generating a separate procedural hash for every sample along a view ray.
export function woodFireNoise(){
  let rng=1049;
  const data=Uint8Array.from({length:64**3},()=>((rng=Math.imul(1664525,rng)+1013904223|0)>>>24));
  const tex=new T.Data3DTexture(data,64,64,64);
  tex.format=T.RedFormat;tex.magFilter=tex.minFilter=T.LinearFilter;
  tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping;
  tex.needsUpdate=true;return tex;
}

export const woodFire=small=>`
uniform highp sampler3D swirls;
uniform vec4 hearth;
float turbulence(vec3 p){
  return textureLod(swirls,p*(1./64.),0.).r;
}
vec3 inFlames(vec3 original,vec3 eye,vec3 d,float limit){
  // Slab intersection in metres. Stop on the actual surface of each
  // branch, the hand of a visitor, or the stones at the edge of the fire.
  // Scatter light from the exposed tips in smoke immediately above the
  // timber. Clip against the scene depth and keep the eye free to turn.
  vec3 focus=eye-vec3(.036,.749,-.03);
  float nearRay=-dot(focus,d)/dot(d,d);
  vec3 sep=focus+d*nearRay;
  sep.y*=.835;
  float fall=dot(sep,sep);
  float mist=(.144*exp(-2.84*fall)+.026*exp(-.62*fall))*smoothstep(.08,.79,nearRay)
    *smoothstep(-.58,.18,limit-nearRay);
  original+=hearth.w*mist*vec3(1.,.314,.043)*(1.+.116*sin(airTime*8.4)+.048*sin(airTime*17.4));
  vec3 lo=(vec3(-1.145,.13,-1.145)-eye)/d;
  vec3 hi=(vec3(1.416,3.769,1.316)-eye)/d;
  vec3 a=min(lo,hi),b=max(lo,hi);
  float start=max(max(max(a.x,a.y),a.z),0.);
  float end=min(min(min(b.x,b.y),b.z),limit);
  if(end<=start)return original;
  float dt=(end-start)/float(${small?24:43});
  float stride=length(d)*dt;
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  vec3 point=eye+d*(start+dt*jitter);
  float time=airTime;
  vec3 through=vec3(0.);
  float thick=0.,air=1.;
  for(int i=0;i<${small?24:43};i++,point+=d*dt){
    float h=point.y;
    vec2 axis=point.xz-vec2(.071,-.027)*h*h;
    // Lift and stretch as the gases rise. Move the large eddies more
    // slowly than the filaments and soot at the edge of a flame.
    float base=length(axis);
    if(base>.95)continue;
    vec3 up=vec3(axis.x,h-.98*time,axis.y);
    vec3 flow=up*vec3(4.2,2.45,4.2);
    float x=turbulence(flow+6.415)-.5;
    float z=turbulence(flow.yzx-2.15)-.5;
    vec2 curl=axis+vec2(x,z)*(.07+.28*min(h,1.3));
    float radius=length(curl);
    vec3 fuel=vec3(curl.x,h*1.06-1.61*time,curl.y);
    float fine=turbulence(fuel*vec3(11.,4.1,11.)+x)-.5;
    float lick=turbulence(fuel*vec3(24.,9.,24.)+z*1.2)-.5;
    float pulse=turbulence(vec3(flow.x*.52,time*2.5,flow.z*.52))-.5;
    float height=(.21+.91*hearth.w)*(.88+.38*pulse);
    // Combustion is strongest in the hot gas just above the wood. Let
    // the orange fringe curl free of the yellow core.
    float edge=1.03-(h-.37)/height-radius*1.8+.58*x+.34*z+.91*fine+.59*lick;
    float gate=(1.-smoothstep(.66,.91,base))*smoothstep(.13,.39,h);
    float density=smoothstep(.02,.16,edge)*gate;
    float temp=clamp(.032+edge*1.16+.40*fine+.19*lick,0.,1.);
    vec3 colour=mix(vec3(.85,.044,.003),vec3(1.32,.37,.005),smoothstep(.0,.48,temp));
    colour=mix(colour,vec3(1.88,1.56,.48),smoothstep(.37,.93,temp));
    float flame=1.-exp(-stride*density*(3.2+3.4*temp)*hearth.w);
    float smoke=clamp((x+z*.57+fine*.62)*1.26+.34,0.,1.)*(1.-smoothstep(.24,.65+.054*h,radius))
      *smoothstep(.78,1.46,h)*(1.-smoothstep(1.86,3.73,h))*stride*.52*hearth.w;
    vec3 ash=mix(vec3(.41,.19,.057),vec3(.068,.061,.072),smoothstep(.93,2.29,h));
    through+=air*(flame*colour+smoke*ash);
    thick+=stride*gate*smoothstep(-.38,.07,edge);
    air*=max(0.,1.-flame-smoke);
    if(air<.02)break;
  }
  vec3 glow=vec3(.18,.048,.008)*thick*hearth.w;
  return air*original+through+glow;
}`;

export function pitMaterials(materials,scans,flicker){
  const wood=materials.wood.clone(),stone=materials.stone.clone();
  for(const [mat,bark] of [[wood,true],[stone,false]]){
    mat.map=bark?scans.bark:scans.scree;
    if(!bark){
      mat.normalMap=scans.rough;mat.normalScale=new T.Vector2(1.3,1.1);mat.bumpMap=null;
    }
    mat.customProgramCacheKey=()=>bark?'charcoal':'pit';
    mat.onBeforeCompile=sh=>{
      sh.uniforms.coals=flicker;
      sh.vertexShader='varying vec3 logLocal;\n'+sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nlogLocal=position;');
      sh.fragmentShader='uniform float coals; varying vec3 logLocal;\n'+sh.fragmentShader
        .replace('#include <map_fragment>',bark?`
          float heat=1.-smoothstep(.17,.91,length(logLocal.xz));
          vec3 groove=texture2D(map,vMapUv*vec2(2.1,1.03)).rgb;
          float bark=dot(groove,vec3(.54,.37,.09));
          float crack=smoothstep(.45,.78,bark)*heat;
          diffuseColor.rgb*=clamp(.94+3.*(groove-.46),.17,1.65)*(1.-heat*.53);
          diffuseColor.rgb+=vec3(.078,.071,.064)*step(.58,bark)*heat;
        `:`
          vec3 chip=texture2D(map,vMapUv*1.92).rgb;
          diffuseColor.rgb*=clamp(1.04+4.18*(chip-.57),.23,1.57);
          diffuseColor.rgb*=.56+.48*smoothstep(.034,.35,logLocal.y);
        `)
        .replace('#include <opaque_fragment>',bark?`
          outgoingLight+=vec3(1.72,.217,.018)*crack*coals+vec3(.105,.025,.004)*heat*coals;
          #include <opaque_fragment>
        `:`
          outgoingLight+=vec3(.116,.029,.006)*diffuseColor.rgb*coals;
          #include <opaque_fragment>
        `);
    };
  }
  return {...materials,stone,wood};
}
