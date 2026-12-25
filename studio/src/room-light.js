import {bytes} from './inline-bytes.js';
import * as T from 'three';
import {cells,rooms} from './room-grids.js';

// Two channels share the same volume. R is diffuse access to open sky, G
// is visibility of the hanging fixtures. The sun, lamps and people still
// change at run time and the field is shared with the self-drive scene.
const [w,h,d]=cells;
let volume;
export async function loadRooms(){
  const encoded=globalThis.__MARA_ASSETS__?.rooms;
  const response=encoded?new Response(bytes(encoded)):
    await fetch('./land/rooms.bin');
  if(!response.ok)throw Error('Missing the interior lighting data');
  const packed=new Uint8Array(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const stride=w*h*d*rooms.length;
  if(packed.length!==stride*2)throw Error('Incomplete interior lighting data');
  const field=new Uint8Array(packed.length);
  for(let i=0;i<stride;i+=w){
    let a=0,b=0;
    for(let j=i;j<i+w;j++){
      a=(a+packed[j])&255;b=(b+packed[stride+j])&255;
      field[2*j]=Math.round(a*255/63);field[2*j+1]=Math.round(b*255/31);
    }
  }
  volume=new T.Data3DTexture(field,w,h*rooms.length,d);
  volume.format=T.RGFormat;volume.type=T.UnsignedByteType;
  volume.minFilter=volume.magFilter=T.LinearFilter;
  volume.unpackAlignment=1;volume.needsUpdate=true;
}

const access=`
  uniform highp sampler3D roomLight;
  uniform mat4 floorFrame;
  varying vec3 campPoint;
  uniform vec4 buildings[${rooms.length}];
  vec2 shelterInBuilding(vec3 p,vec3 n){
    vec3 extent=vec3(${w}.,${h}.,${d}.);
    for(int k=0;k<${rooms.length};k++){
      vec3 q=(p-buildings[k].xyz)*buildings[k].w;
      vec3 edge=min(q,extent-q);
      if(min(edge.x,min(edge.y,edge.z))<.01)continue;
      // Move to the lit side of a thin plank or canvas. The offset
      // scales with this building's reconstruction resolution.
      vec3 tile=clamp((q+.67*n)/extent,vec3(.006,.009,.006),vec3(.994,.991,.994));
      tile.y=(tile.y+float(k))/${rooms.length}.;
      float side=min(edge.x,edge.z);
      vec2 ambient=texture(roomLight,tile).rg;
      return mix(vec2(1.),ambient,smoothstep(.5,10.,side)*smoothstep(.06,2.,edge.y));
    }
    return vec2(1.);
  }
`;
export function roomLight(camp,groups){
  const frame={value:new T.Matrix4()};
  const bounds={value:rooms.map(r=>new T.Vector4(...r.lo,1/r.step))};
  const seen=new Set();
  function apply(o){
    const mat=o.material;
    if(!o.isMesh||o.isInstancedMesh||!(mat?.isMeshStandardMaterial||mat?.isMeshLambertMaterial)||
       seen.has(mat)||mat.transparent)return;
    seen.add(mat);
    const old=mat.onBeforeCompile,base=mat.customProgramCacheKey();
    const skin=o.isSkinnedMesh;
    mat.customProgramCacheKey=()=>base+(skin?' indoor-cast':' interior');
    mat.onBeforeCompile=(shader,...args)=>{
      old.call(mat,shader,...args);
      Object.assign(shader.uniforms,{roomLight:{value:volume},floorFrame:frame,buildings:bounds});
      shader.vertexShader='uniform mat4 floorFrame;varying vec3 campPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        campPoint=(floorFrame*modelMatrix*vec4(transformed,1.)).xyz;
      `);
      shader.fragmentShader=access+shader.fragmentShader.replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        vec3 upriver=mat3(floorFrame)*inverseTransformDirection(normal,viewMatrix);
        vec2 exposureInRoom=shelterInBuilding(campPoint,upriver);
        vec2 indoor=mix(vec2(1.),exposureInRoom,${skin?'.61':'1.'});
        vec3 fillTint=mix(vec3(.167,.116,.077),vec3(1.),smoothstep(.07,.85,indoor.x));
        float directAccess=.34+.66*smoothstep(.02,.92,indoor.y);
        reflectedLight.indirectDiffuse*=fillTint;
        reflectedLight.indirectSpecular*=fillTint.g;
        reflectedLight.directDiffuse*=directAccess*(.74+.26*smoothstep(.01,.454,indoor.x));
        reflectedLight.directSpecular*=directAccess;
      `);
    };
  }
  for(const group of groups)group.traverse(apply);
  camp.traverse(o=>{if(o.isSkinnedMesh&&!o.material?.userData.eye)apply(o)});
  return ()=>{
    camp.updateWorldMatrix(true,false);
    frame.value.copy(camp.matrixWorld).invert();
  };
}
