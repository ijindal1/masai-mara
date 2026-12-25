import * as T from 'three';
import {scans} from './surfaces.js';

// The four views were captured in the actual game at window height.
// Rotate the rays back into the original forecourt space when Sarova
// is reparented from the guided road to the regional map.
const court={value:new T.Vector4(1,0,1,0)};
const outside={value:new T.Vector4(1,0,1,0)};
export function courtLight(angle,evening,night){
  court.value.set(Math.cos(angle),Math.sin(angle),1-.37*evening-.58*night,night);
}
const reflect= `
  varying vec3 carPoint;
  uniform highp sampler2D scenery,roadDust;
  uniform vec4 reflectionFrame;
  uniform float bay;
  vec3 nearSky(vec3 d,float blur){
    vec3 u=abs(d);
    vec2 uv,cell;
    if(u.x>u.z&&u.x>u.y){
      uv=vec2(sign(d.x)*d.z,d.y)/u.x;
      cell=vec2(d.x>0.?0.:1.,0.);
    }else if(u.z>u.y){
      uv=vec2(-sign(d.z)*d.x,d.y)/u.z;
      cell=d.z>0.?vec2(2.,0.):vec2(0.,1.);
    }else{
      uv=vec2(d.x,d.z*sign(d.y))/u.y;
      cell=vec2(d.y>0.?1.:2.,1.);
    }
    vec2 tile=cell+vec2(mod(bay,2.)*3.,floor(bay*.5)*2.);
    vec2 coord=(tile+vec2(.5)+uv*vec2(.494,-.494))/vec2(6.,4.);
    vec3 colour=textureLod(scenery,vec2(coord.x,1.-coord.y),blur).rgb;
    float ambient=1.;
    #if NUM_HEMI_LIGHTS > 0
      ambient=clamp(hemisphereLights[0].skyColor.g*1.5,.045,1.);
    #endif
    return colour*reflectionFrame.z*ambient;
  }
`;
export function finishCar(material,bay,kind){
  const glass=kind==='clear'||kind==='mirror',metal=kind==='paint';
  material.customProgramCacheKey=()=> 'coachwork-'+kind;
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{reflectionFrame:bay>=0&&bay<3?court:outside,
      bay:{value:bay<0?3:bay},scenery:{value:scans.bays},roadDust:{value:scans.scree}});
    s.vertexShader='varying vec3 carPoint;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      carPoint=position;
    `);
    const sample=`
      vec2 sheet=vec2(carPoint.x+.726*carPoint.z,carPoint.y+.21*carPoint.z);
      vec2 grime=texture2D(roadDust,sheet*.72).rg-.45;
      vec2 grit=texture2D(roadDust,sheet*3.6).rb-.41;
      vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      ray.xz=mat2(reflectionFrame.x,-reflectionFrame.y,reflectionFrame.y,reflectionFrame.x)*ray.xz;
      ray.xy+=grime*.017+grit*.006;
      float grazing=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
      vec3 canopy=nearSky(ray,${glass?'.26':metal?'1.7':'2.2'});
    `;
    const coat=glass?`
      float film=clamp(.168+grime.y*.25+grit.x*.19,.016,.42);
      vec3 glassTone=outgoingLight*(.78+grit.x*.7);
      vec3 bounce=canopy*vec3(.85,.936,1.)*(1.-film);
      outgoingLight=mix(glassTone,bounce,${kind==='clear'?'.56+.38*grazing':'.68+.24*grazing'});
      outgoingLight+=film*glassTone*vec3(.64,.34,.14);
      ${kind==='clear'?'diffuseColor.a=.413+.475*grazing+film*.28;':''}
    `:`
      float mud=(1.-smoothstep(.56,1.03,carPoint.y+grime.x*.29+grit.x*.11));
      float worn=.86+.32*grime.x+.24*grit.y;
      vec3 dirt=outgoingLight*vec3(.86,.716,.535)*worn;
      outgoingLight=mix(outgoingLight*(1.+.083*grit.x+.162*grime.y),dirt,.68*mud);
      float polish=(1.-mud*.81)*smoothstep(.045,.314,diffuseColor.g);
      outgoingLight+=canopy*polish*(${metal?'.069+.196*grazing':'.048+.118*grazing'});
    `;
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',sample+coat+'\n#include <opaque_fragment>')
      .replace('void main() {',reflect+'\nvoid main() {');
  };
  return material;
}
