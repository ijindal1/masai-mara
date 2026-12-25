// The shadow of a 20 m balloon can fall hundreds of metres outside
// the shadow map at sunrise. Intersect the three volumes along the real
// sun vector. The projection bends over each rise in the ground and the
// blur at the edge grows with the distance from the envelope.
import {Vector3} from 'three';
const sets=new WeakMap();

export function flightLight(sky){
  if(!sets.has(sky))sets.set(sky,{
    aloft:{value:false},envelopes:{value:[new Vector3(),new Vector3(),new Vector3()]}
  });
  return sets.get(sky);
}
export function shadeFromBalloons(shader,sky){
  Object.assign(shader.uniforms,flightLight(sky));
  shader.fragmentShader=shader.fragmentShader.replace('void main() {',`
    uniform bool aloft;
    uniform vec3 envelopes[3];
    float shadowThroughAir(){
      if(!aloft||lowSunDir.y<.003)return 1.;
      vec3 site=airPath+cameraPosition;
      float openLight=1.;
      for(int i=0;i<3;i++){
        vec3 ray=envelopes[i]-site;
        float along=dot(ray,lowSunDir);
        if(along<1.9)continue;
        vec3 slice=ray-along*lowSunDir;
        float lower=max(0.,slice.y);
        slice.y*=slice.y>0.?.728:.939;
        slice.xz*=1.+.028*lower;
        float width=.24+.00503*along;
        float coverage=1.-smoothstep(10.1-width,10.1+width,length(slice));
        openLight*=1.-coverage*.91*(1.-smoothstep(590.,1470.,along));
      }
      return openLight;
    }
    void main() {`)
    .replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      float balloonLight=shadowThroughAir();
      reflectedLight.directDiffuse*=balloonLight;
      reflectedLight.directSpecular*=balloonLight;
    `);
}
