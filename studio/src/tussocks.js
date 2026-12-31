import {contactGrass} from './underfoot.js';
import {fineLayer} from './view-layers.js';
import * as T from 'three';
import {scans} from './surfaces.js';

// The low continuous sward must survive beyond the hand-sized stems and
// below the shrub layer. Root positions are survey-fixed, including their
// shadows. Raising the balloon reveals the patchwork from overhead.
const {sin,cos,floor,max,min}=Math;
function random(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
}
const perf=()=>matchMedia('(max-width: 730px)').matches;
const shades=new WeakMap();
function shadeField(green){
  if(shades.has(green))return shades.get(green);
  const data=new Uint8Array(864*864);
  const texture=new T.DataTexture(data,864,864,T.RedFormat);
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.magFilter=T.LinearFilter;
  texture.generateMipmaps=true;
  const origin=new T.Vector2();
  const uniforms={tuftCover:{value:texture},tuftOrigin:{value:origin}};
  function update(tiles,x,z){
    origin.set(x-216,z-216);
    data.fill(0);
    for(const {points}of tiles.values())for(const [u,v,w,a,width,h]of points){
      const px=(u-origin.x)*2-.5,pz=(w-origin.y)*2-.5;
      const d=width*1.033;
      const k=1/(d*d),hue=min(1,.34+h*.71);
      for(let i=max(0,floor(pz-d));i<=min(863,pz+d);i++){
        for(let j=max(0,floor(px-d));j<=min(863,px+d);j++){
          const shade=1.-((j-px)*(j-px)+(i-pz)*(i-pz))*k;
          if(shade>0){
            const l=i*864+j;
            data[l]+=floor((255-data[l])*shade*shade*hue);
          }
        }
      }
    }
    texture.needsUpdate=true;
  }
  function dispose(){texture.dispose();shades.delete(green)}
  const map={uniforms,update,dispose};
  shades.set(green,map);
  return map;
}
export function tuftShade(shader,green,point){
  Object.assign(shader.uniforms,shadeField(green).uniforms);
  shader.fragmentShader='uniform sampler2D tuftCover;uniform vec2 tuftOrigin;\n'+shader.fragmentShader
    .replace('#include <opaque_fragment>',`
      vec2 tuftUv=(${point}-tuftOrigin)/432.;
      float tuftDepth=length(${point}-cameraPosition.xz);
      float coverShade=texture2D(tuftCover,tuftUv).r*smoothstep(12.,46.,tuftDepth)
         *(1.-smoothstep(126.,184.,tuftDepth));
      float up=smoothstep(5.,17.,-airPath.y)*smoothstep(.105,.361,-airPath.y/max(1.,length(airPath)));
      if(up>.001){
        // Seen from the basket, each crown has a cool root, a lit face
        // and a soft shadow on the leeward side. The height and pressure
        // texture remains anchored to the real position of the clump.
        vec2 light=lowSunDir.xz*(.387+.47*lowWarmth)/432.;
        float crown=texture2D(tuftCover,tuftUv).r;
        float towards=texture2D(tuftCover,tuftUv+light).r;
        float facing=texture2D(tuftCover,tuftUv-light).r;
        float coverFall=1.-smoothstep(128.,183.,tuftDepth);
        float offset=smoothstep(.014,.385,lowSunDir.y);
        vec3 shade=vec3(.68,.595,.514)*towards;
        shade-=vec3(.57,.39,.231)*facing;
        shade*=mix(1.,.69,offset);
        outgoingLight*=1.-up*coverFall*shade;
        #ifdef MARA_RIVER_GRASS
          // Keep a trace of the same crowns on the bank as the lift
          // carries the camera beyond the reach of individual stems.
          outgoingLight*=mix(vec3(1.),vec3(.61,1.04,.72),up*coverFall*crown);
        #endif
        coverShade=mix(coverShade,crown*coverFall*.62,up);
      }
      outgoingLight*=1.-coverShade*vec3(.415,.378,.315);
      #include <opaque_fragment>
    `);
}
export function tussocks(parent,time,climate,soil,photo=false,replay=false){
  const lean=perf(),cell=48,n=lean?3:4,count=lean?313:538;
  const shade=shadeField(climate.greenAmount);
  const model=new T.BufferGeometry(),p=[],u=[],col=[],norm=[],ix=[];
  // Crossed banks of grass at different heights. Shear the seed heads so
  // the group lies along the wind even on a sheltered side of the hill.
  for(let i=0;i<3;i++){
    const a=i*2.31,c=cos(a),s=sin(a),b=p.length/3;
    for(let j=0;j<3;j++)for(let k=0;k<2;k++){
      const t=j*.5-.5,v=k,arch=.18*(1.-4.*t*t);
      const h=i===2?.748+.31*arch:i?.935-.316*t+.88*arch:.984+.263*t+.397*arch,w=i===1?.83:1;
      const bend=(k-.4)*(i===2?.58:.136)+arch;
      p.push(c*t*w-s*bend+.115*k,v*h-.158,s*t*w+c*bend);
      norm.push(-s*.24,.967,c*.24);
      u.push(.013+.974*j*.5,.011+.977*v);
      const shade=.81+i*.088;
      col.push(shade*(.483+v*.821),shade*(.443+v*.842),shade*(.391+v*.981));
    }
    for(let k=0;k<2;k++){const j=b+2*k;ix.push(j,j+2,j+1,j+2,j+3,j+1)}
  }
  for(const [name,array,dim]of [['position',p,3],['normal',norm,3],['uv',u,2],['color',col,3]])model.setAttribute(name,new T.Float32BufferAttribute(array,dim));
  model.setIndex(ix);
  const mat=new T.MeshLambertMaterial({map:scans.themeda,side:T.DoubleSide,alphaTest:.117,alphaToCoverage:true,vertexColors:true});
  if(photo)mat.defines={...mat.defines,MARA_RIVER_GRASS:1};
  mat.onBeforeCompile=s=>{
    s.uniforms.tuftTime=time;
    s.uniforms.tuftGreen=climate?.greenAmount??{value:0};
    s.vertexShader='uniform float tuftTime;varying vec2 station;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 root=instanceMatrix[3].xyz;
      float depth=length(root-cameraPosition);
      float scale=smoothstep(6.88,22.38,depth)*(1.-smoothstep(${lean?'93.,143.':'126.,189.'},depth));
      float down=(cameraPosition.y-root.y)/max(1.,depth);
      #ifdef MARA_RIVER_GRASS
        float fromAir=smoothstep(12.,48.,cameraPosition.y-root.y)*smoothstep(.083,.292,down);
      #else
        float fromAir=smoothstep(5.,17.,cameraPosition.y-root.y)*smoothstep(.083,.292,down);
      #endif
      scale*=(1.-fromAir)*(1.-crush.g*.88)*(1.-nearTuft(root.xz));
      float gust=windLean(windPhase(root.xz,tuftTime));
      float salt=fract(sin(dot(root.xz,vec2(.352,.715)))*52.6);
      station=vec2(salt,scale);
      #ifdef MARA_RIVER_GRASS
        // Keep the plant's proportions through the fade. Wide, flattened
        // cards on the sloping riverbank look like pale streaks of litter.
        transformed.xz*=.57+.32*scale;
        transformed.y=position.y*(.58+.42*scale)-.19*(1.-scale);
      #else
      transformed.y=position.y*scale-.33*(1.-scale);
      #endif
      transformed.x-=uv.y*.197*salt;
      transformed.y*=.918+.178*salt;
      if(scale<.007)transformed=vec3(0.,-5.,0.);
    `).replace('#include <project_vertex>',`
      // Apply the wind after the clump's random yaw, in world coordinates.
      vec4 mvPosition=instanceMatrix*vec4(transformed,1.);
      mvPosition.xz+=(downwind*gust+parted)*uv.y*scale*instanceMatrix[1].y;
      mvPosition=modelViewMatrix*mvPosition;
      gl_Position=projectionMatrix*mvPosition;
    `);
    s.fragmentShader='uniform float tuftGreen;varying vec2 station;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 cell=vec2(step(.5,station.x),step(.5,fract(station.x*2.)));
      vec4 sample1=texture2D(map,.5*(cell+vMapUv),-.731);
      float lateral=abs(vMapUv.x-.5);
      float edge=1.-smoothstep(.217,.491,lateral);
      float roots=vMapUv.y-1.47*lateral*lateral+.021*sin(vMapUv.x*45.);
      edge*=smoothstep(.036,.274,roots)*(1.-smoothstep(.868,.97,vMapUv.y));
      float fade=smoothstep(.14,.27,vMapUv.y)+.61*edge;
      float wisps=smoothstep(.07,.48,sample1.a);
      vec3 blade=clamp(sample1.rgb/max(.16,sample1.a),vec3(.025),vec3(.748));
      vec3 straw=mix(vec3(.393,.287,.142),blade,.548*wisps);
      straw*=.85+.28*station.x;
      float lush=tuftGreen*(.42+.28*station.x);
      diffuseColor.rgb*=straw*mix(vec3(1.126,1.107,.97),vec3(.802,1.084,.801),lush);
      float scatter=.34+.236*station.x+.411*wisps;
      diffuseColor.a*=smoothstep(.049,.886,sample1.a)*smoothstep(.0,.41,station.y)*edge*min(1.,fade)*scatter;
      #ifdef MARA_RIVER_GRASS
        diffuseColor.a*=smoothstep(.24,.95,station.y);
      #endif
    `).replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
    contactGrass(s,time,true);
  };
  const pose=new T.Object3D(),tint=new T.Color();
  function plant(i,j){
    const r=random(130439+Math.imul(i,634111)+Math.imul(j,31139)),points=[];
    for(let k=0;k<count;k++){
      const x=(i+r())*cell,z=(j+r())*cell;
      const q=.46*sin(x*.172+z*.027)+.26*cos(z*.34-x*.051)+.41*cos(x*.067+z*.13)+.22*sin(z*.57+x*.672);
      const patch=T.MathUtils.smoothstep(q,-.723,.863);
      const strength=.64+.36*patch+.19*r(),chance=.632+.671*patch;
      const h=(.268+.56*r())*strength,angle=6.28*r(),tint=.778+.346*r();
      const width=(lean?1.828:1.445)+r()*.832;
      if(r()>chance)continue;
      const ground=soil(x,z);
      if(!ground)continue;
      const wet=(.083+.146*patch)+.53*ground.green;
      const span=photo?min(width,.28+2.18*h*ground.h):width;
      points.push([x,ground.y,z,angle,span,h*ground.h,tint*(1-.384*wet),tint*(1.023+.11*wet),tint*(1.16-.53*wet)]);
    }
    return points;
  }
  let ix0,iz0;
  const cache=new Map(),retired=[],offscreen=new Map();
  function remember(key,points,mesh){
    offscreen.set(key,{points,mesh});
    if(offscreen.size>(replay?64:(2*n+1)**2)){
      const oldest=offscreen.keys().next().value;
      const spare=offscreen.get(oldest).mesh;
      if(spare)retired.push(spare);
      offscreen.delete(oldest);
    }
  }
  function fill(points){
    const mesh=retired.pop()??new T.InstancedMesh(model,mat,count);
    mesh.name='Mara · seed drifts';mesh.layers.set(fineLayer);mesh.receiveShadow=true;
    let k=0;
    for(const [xx,y,zz,angle,w,h,r,g,b]of points){
      pose.position.set(xx,y-.026,zz);pose.rotation.y=angle;pose.scale.set(w,h,w*.72);pose.updateMatrix();
      mesh.setMatrixAt(k,pose.matrix);mesh.setColorAt(k++,tint.setRGB(r,g,b));
    }
    mesh.count=k;mesh.instanceMatrix.needsUpdate=true;
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    mesh.computeBoundingSphere();
    return mesh;
  }
  function* refresh(x,z){
    const i0=floor(x/cell),j0=floor(z/cell);
    if(ix0===i0&&iz0===j0)return;
    ix0=i0;iz0=j0;
    const wanted=new Map();
    for(let i=i0-n;i<=i0+n;i++)for(let j=j0-n;j<=j0+n;j++){
      if((i-i0)**2+(j-j0)**2>(n+1.04)**2)continue;
      wanted.set(i*100000+j,[i,j]);
    }
    for(const [key,{mesh,points}]of cache)if(!wanted.has(key)){
      mesh.removeFromParent();cache.delete(key);
      // A drive replay can jump back here on the next frame.
      if(replay)remember(key,points,mesh);
      else retired.push(mesh);
    }
    for(const [key,[i,j]]of wanted){
      if(cache.has(key))continue;
      const pending=offscreen.get(key);
      offscreen.delete(key);
      const points=pending?.points??plant(i,j);
      const mesh=pending?.mesh??fill(points);
      parent.add(mesh);
      cache.set(key,{points,mesh});
      yield;
    }
    shade.update(cache,(i0+.5)*cell,(j0+.5)*cell);
  }
  function update(x,z){for(const _ of refresh(x,z)){}}
  update.prepare=refresh;
  // Sample an upcoming piece of road before the camera lands there.
  // Keep the live meshes, contact shadows and material uniforms intact.
  update.ahead=function*(x,z){
    const i0=floor(x/cell),j0=floor(z/cell);
    for(let i=i0-n;i<=i0+n;i++)for(let j=j0-n;j<=j0+n;j++){
      if((i-i0)**2+(j-j0)**2>(n+1.04)**2)continue;
      const key=i*100000+j;
      if(cache.has(key)||offscreen.has(key))continue;
      const points=plant(i,j);
      remember(key,points,fill(points));
      yield;
    }
  };
  update.dispose=()=>{
    for(const {mesh}of offscreen.values())mesh?.dispose();
    offscreen.clear();
    for(const {mesh}of cache.values()){mesh.removeFromParent();mesh.dispose()}
    for(const mesh of retired)mesh.dispose();
    model.dispose();mat.dispose();shade.dispose();cache.clear();retired.length=0;
  };
  return update;
}
