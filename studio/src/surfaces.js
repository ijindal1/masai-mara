import {installSkins} from './animal-skin.js';
import {landscapeMap} from './land-texture.js';
import {unpackLand} from './land-files.js';
import * as T from 'three';
import {loadRooms} from './room-light.js';
import {gateLight} from './probe.js';
export const scans={};
export async function loadSurfaces(){
  const images=['road','wood','rough','scree','bark','pasture','bays','laterite','rut','lioness','lion','pelt','spots','hippo','cub','panther','rosettes','vinyl','graphite','hide','matriarch','bridge','silt','flank','vine','muzzle','giraffe','quagga','mare','brindled','tawny','oats','portraits','portraits2','themeda','thorn','brush'].map(async name=>{
    const alpha=['themeda','thorn','brush'].includes(name);
    const file=name+(alpha?'.webp':'.jpg');
    const branch=name==='thorn'||name==='brush';
    const map=await landscapeMap(file,branch);
    map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
    if(alpha||['bays','laterite','rut','lioness','lion','pelt','spots','hippo','cub','panther','rosettes','hide','matriarch','bridge','silt','flank','vine','muzzle','giraffe','quagga','mare','brindled','tawny','oats','portraits','portraits2'].includes(name))map.colorSpace=T.SRGBColorSpace;
    if(name==='oats'||name==='laterite'||name==='rut'||name==='vinyl'||name==='graphite')map.anisotropy=10;
    if(name==='vine'||name==='tawny'||name==='graphite'||name==='oats')map.wrapS=map.wrapT=T.MirroredRepeatWrapping;
    if(branch)map.premultiplyAlpha=true;
    if(alpha||name==='muzzle'||name==='giraffe'||name==='quagga'||name==='mare'||name==='brindled'||name==='matriarch'||name==='bridge'||name==='silt'||name==='flank'||name==='portraits'||name==='portraits2'||name==='panther'||name==='cub'||name==='pelt'||name==='spots'||name==='hippo'||name==='lioness'||name==='lion'){
      map.wrapS=map.wrapT=T.ClampToEdgeWrapping;
      map.anisotropy=2;
    }
    scans[name]=map;
  });
  async function visibility(){
    const raw=await unpackLand('portal');
    const map=new T.Data3DTexture(new Uint8Array(raw),...gateLight.size);
    map.format=T.RedFormat;map.type=T.UnsignedByteType;
    map.minFilter=map.magFilter=T.LinearFilter;
    map.unpackAlignment=1;map.needsUpdate=true;
    scans.portal=map;
  }
  await Promise.all([...images,visibility(),loadRooms(),unpackLand('skins').then(installSkins)]);
}
const access=`
  uniform highp sampler3D gateSky;
  uniform vec3 gateStart,gateSize;
  float accessAt(vec3 world){
    vec3 uv=(world-gateStart)/gateSize;
    float f=max(abs(uv.x-.5),abs(uv.z-.5));
    if(f>=.5||uv.y>1.)return 1.;
    return mix(texture(gateSky,uv).r,1.,smoothstep(.382,.5,f));
  }
`;
export function portalLight(shader,road=false,frame=null){
  shader.uniforms.gateSky={value:scans.portal};
  shader.uniforms.gateStart={value:new T.Vector3(...gateLight.lo)};
  shader.uniforms.gateSize={value:new T.Vector3(...gateLight.size).multiplyScalar(gateLight.step)};
  const local=frame==='local',mapped=frame&&!local;
  if(mapped)shader.uniforms.toPortal={value:frame};
  const transform=local?'':mapped?'toPortal * modelMatrix * ':'modelMatrix * ';
  shader.vertexShader=(mapped?'uniform mat4 toPortal;\n':'')+'varying vec3 gateAt;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\ngateAt=('+transform+'vec4(position+normal*.096,1.)).xyz;');
  shader.fragmentShader=access+'varying vec3 gateAt;\n'+shader.fragmentShader
    .replace('#include <aomap_fragment>',`
      #include <aomap_fragment>
      float exposure=accessAt(gateAt);
      float illuminated=smoothstep(.0,${road?'.894':'.482'},exposure);
      float shelter=mix(${road?'.158':'.321'},1.,illuminated);
      vec3 bounce=mix(vec3(1.012,.913,.881),vec3(1.),shelter);
      reflectedLight.indirectDiffuse*=shelter*bounce;
      reflectedLight.indirectSpecular*=shelter;
    `);
}
export function inShade(material,frame=null){
  const old=material.onBeforeCompile.bind(material),id=material.customProgramCacheKey();
  material.onBeforeCompile=(s,r)=>{
    old(s,r);portalLight(s,true,frame);
  };
  material.customProgramCacheKey=()=>id+(frame?' jeep-terrain':' jeep-shade');
}
export function localFinishes(base){
  // Shelter and sun both contribute to the stone. Sample the photographed
  // mineral grain on individual blocks, not across their mortar joints.
  const materials={...base};
  for(const name of ['stone','wood','reeds','plain','sign','iron']){
    const mat=materials[name]=base[name].clone();
    if(name==='stone'){
      mat.map=scans.scree;mat.normalMap=scans.rough;
      mat.normalScale=new T.Vector2(.405,.405);
      mat.bumpMap=null;
    }
    if(name==='wood'){mat.map=scans.wood;mat.bumpMap=scans.bark;mat.bumpScale=.004;}
    mat.onBeforeCompile=shader=>{
      portalLight(shader,false,'local');
      if(name==='wood'){
        shader.uniforms.gnarled={value:scans.bark};
        shader.fragmentShader='uniform sampler2D gnarled;\n'+shader.fragmentShader;
      }
      if(name==='sign')shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        vec3 paint=textureGrad(map,vMapUv,.616*dFdx(vMapUv),.616*dFdy(vMapUv)).rgb;
        vec3 pigment=texture2D(map,vMapUv).rgb;
        paint=clamp(1.288*paint-.288*pigment,vec3(.012),vec3(.998));
        diffuseColor.rgb*=mix(paint,paint*vec3(.897,.961,1.046),.68);
      `);
      if(name==='wood'||name==='stone')shader.fragmentShader=shader.fragmentShader.replace(
        '#include <map_fragment>',name==='wood'?`
          vec3 logs=texture2D(map,vMapUv*vec2(2.09,.52)).rgb;
          vec3 rings=texture2D(map,vMapUv*vec2(.83,.79)).rgb;
          vec3 raw=texture2D(gnarled,vMapUv*vec2(.962,.72)).rgb;
          float weather=texture2D(gnarled,vMapUv*vec2(.42,.19)+logs.r*.19).r;
          float grain=dot(raw,vec3(.71,.25,.04));
          float accent=.968+(logs.r-.229)*2.67+(rings.r-.229)*1.83
            +(grain-.475)*2.073+(weather-.475)*.87;
          vec3 honey=vec3(.989,1.062,1.133)+(logs-.213)*.77;
          honey=mix(honey,vec3(.92,1.,1.192),smoothstep(.385,.649,weather));
          diffuseColor.rgb*=honey*clamp(accent+.103,.194,1.912);
        `:`
          vec3 vein=texture2D(map,vMapUv*.894).rgb;
          float ash=texture2D(map,vMapUv*4.54+.291).r-.579;
          vec3 stone=vec3(1.016,1.031,1.043)+(vein-vec3(.578,.503,.414))*4.826+ash*1.98;
          float splash=1.-smoothstep(.124,.861,gateAt.y+ash*.39);
          float dirt=1.-smoothstep(.075,.481,gateAt.y+ash*.22);
          vec2 face=vec2(gateAt.x+gateAt.z,gateAt.y);
          float age=texture2D(map,face*vec2(.187,.051)+.36*ash).r;
          float drip=texture2D(map,face*vec2(2.66,.37)).r;
          float high=smoothstep(3.49,4.69,gateAt.y);
          float mark=smoothstep(.53,.81,age*.51+drip*.54);
          stone*=1.045-.273*high*mark+clamp((drip-.58)*.9,-.259,.268);
          float plaster=(1.-smoothstep(2.39,2.55,abs(gateAt.z)))*smoothstep(.4,.89,gateAt.y);
          stone=mix(stone,vec3(1.04)+(stone-1.)*.283,plaster);
          float tide=smoothstep(.31,.75,age+.72*ash+.25*drip);
          // The yellow paint and lime on the roadside take dust along
          // the bottom, while the upper edge stays in the sun.
          float line=smoothstep(3.3,5.1,abs(gateAt.z));
          float wearing=(1.-.18*splash-.32*tide*splash-.29*dirt);
          wearing=mix(wearing,1.-.136*splash-.153*tide*splash-.133*dirt,line);
          diffuseColor.rgb*=clamp(stone,.215,2.12)*wearing*(1.036+.068*line);
        `);
    };
    mat.customProgramCacheKey=()=>('gateway-'+name);
  }
  return materials;
}
