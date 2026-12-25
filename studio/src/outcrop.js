// Light catches the planes of a fractured surface. Keep the ground contact
// heavy and round the weathered edges without smoothing away the ledges.
import * as T from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {scans} from './surfaces.js';
import {weather} from './conditions.js';
const {abs,sin,cos,max,min}=Math;

export function outcrop(index=0){
  // Intersect a weathered shell with tilted joint planes. Vertex normals
  // are creased between seams but blend across the smaller chips.
  const source=new T.IcosahedronGeometry(1,10);
  source.deleteAttribute('uv');source.deleteAttribute('normal');
  const g=mergeVertices(source);source.dispose();
  const p=g.getAttribute('position');
  const squeeze=[.447,.326,.519,.316,.431][index];
  const breadth=[.697,.893,.743,.774,.637][index];
  const k=index*2.77;
  for(let i=0;i<p.count;i++){
    const a=p.getX(i),b=p.getY(i),c=p.getZ(i);
    const up=b+.21*a+.153*c;
    const chip=.066*sin(8.01*a+3.78*c+5.26*b+1.6*k)+.029*sin(12.41*a-7.64*b+c*6.17+k);
    const cleft=abs(.53*a-.378*c+.343*b+.12*sin(4*c+k)+.124*cos(k));
    const cut=abs(up-.219*sin(k)-.13*a+.08*c);
    const limit=max(
      .91*a+.47*c-.224*b,-1.16*a+.219*c+.108*b,.76*a-.657*c+.35*b,
      -.884*a-.627*c+.28*b,1.128*c+.119*a+.169*b,
      -.333*a-.983*c-.263*b,.712*b-.752*a+.294*c,
      1.262*up-.483*a+.172*c,1.137*b+.53*a+.142*c,
      1.284*b-.057*a-.142*c-.112*cos(k)*b,.963*b+.408*a-.519*c
    );
    const shell=.98+.146*cos(4.6*b-2.18*c+1.2*k);
    const d=min(shell,.946/max(limit,.3))+.472*chip+.021*sin(18*b-8*a+6*c+k)
        -.071*(1-T.MathUtils.smoothstep(cleft,.017,.112))-.052*(1-T.MathUtils.smoothstep(cut,.012,.09));
    p.setXYZ(i,a*d+.115*b*cos(k),squeeze*b*d+.133*a*cos(1.61*k)+.056*c,breadth*c*d);
  }
  g.computeVertexNormals();g.computeBoundingSphere();
  return g;
}
export function mineral(){
  const mat=new T.MeshStandardMaterial({roughness:.934});
  const wet={value:0};
  mat.onBeforeRender=()=>{wet.value=+weather.rain};
  mat.customProgramCacheKey=()=> 'regional-stone';
  mat.onBeforeCompile=s=>{
    s.uniforms.mineral={value:scans.scree};s.uniforms.waterFilm=wet;
    s.vertexShader='varying vec3 formation,faceNormal; varying float relativeHeight;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 worldScale=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      formation=position*worldScale+mod(instanceMatrix[3].xyz,8.);
      relativeHeight=position.y;
      faceNormal=normal/worldScale;
    `);
    s.fragmentShader=`
      uniform sampler2D mineral;
      uniform float waterFilm;
      varying vec3 formation,faceNormal;
      varying float relativeHeight;
      vec3 mineralAt(vec3 p,vec3 w){
        return texture2D(mineral,p.zy).rgb*w.x+texture2D(mineral,p.xz).rgb*w.y+texture2D(mineral,p.xy).rgb*w.z;
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 w=normalize(faceNormal);
      vec3 faceWeight=w*w;faceWeight*=faceWeight;faceWeight/=dot(faceWeight,vec3(1.));
      vec3 grain=mineralAt(formation*.641,faceWeight);
      vec3 chips=mineralAt(formation*2.41,faceWeight);
      float level=relativeHeight+.071*(grain.r-.568)+.057*(chips.r-.51);
      float veins=smoothstep(.623,.761,grain.g+.32*(chips.r-.54));
      float split=formation.y+.142*formation.x-.093*formation.z+.043*grain.g+.019*chips.r;
      float cracks=(1.-smoothstep(.035,.14+fwidth(split)*3.,abs(sin(split*13.+.75*grain.g))))*
        (1.-smoothstep(.021,.11,fwidth(split)));
      float moss=smoothstep(.656,.79,grain.r+.48*(chips.g-.44))*smoothstep(-.13,.99,w.y);
      float dirt=1.-smoothstep(.011,.37,level);
      vec3 shade=vec3(1.07)+(grain-vec3(.578,.508,.414))*2.7+vec3(chips.r-.537)*1.31;
      diffuseColor.rgb*=max(vec3(.156),shade)*(1.-.33*dirt-.29*waterFilm);
      diffuseColor.rgb+=vec3(.094,.084,.063)*veins*(1.-dirt);
      diffuseColor.rgb*=1.-.391*cracks-.233*dirt;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.207,.215,.117)*(.86+chips.r*.47),moss*.47);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(.918+.23*(chips.r-.52)-waterFilm*.42,.41,.991);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 eyeDx=dFdx(-vViewPosition),eyeDy=dFdy(-vViewPosition);
      vec3 u=cross(eyeDy,normal),v=cross(normal,eyeDx);
      float det=dot(u,eyeDx);
      float profile=.039*grain.r+.012*chips.r-.005*cracks;
      vec3 grad=(u*dFdx(profile)+v*dFdy(profile))*sign(det);
      normal=normalize(normal-grad/max(.0000001,abs(det)));
    `);
  };
  return mat;
}
