// The nearest branches already cast real shadows. Project the openings
// in two *higher* layers of the crown, with the same sunlight on bark,
// leaves, moving limbs and individual hairs. Never anchor a patch of
// light to the animal's skin. The coordinates here are tree-local metres.
import {Vector3} from 'three';
import {scans} from './surfaces.js';

export function throughCrown(mat){
  const prior=mat.onBeforeRender;
  const root={value:new Vector3()},clock={value:0},cover={value:0};
  mat.onBeforeRender=function(r,scene,camera,geometry,object,group){
    prior?.call(this,r,scene,camera,geometry,object,group);
    const site=object.userData.riverTree||object.parent?.userData.riverTree;
    cover.value=site?1:0;
    if(site){
      root.value.copy(site.position);clock.value=site.time;
    }
  };
  const custom=mat.onBeforeCompile;
  mat.onBeforeCompile=function(s,renderer){
    custom.call(this,s,renderer);
    if(!scans.brush)return;
    s.uniforms.riverTree=root;
    s.uniforms.crownT=clock;
    s.uniforms.highCover=cover;
    s.uniforms.highLeaves={value:scans.brush};
    s.vertexShader='uniform vec3 riverTree; varying vec3 crownPoint;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      crownPoint=mat3(modelMatrix)*transformed+(modelMatrix[3].xyz-riverTree);
    `);
    s.fragmentShader=`
      uniform float highCover,crownT;
      uniform sampler2D highLeaves;
      varying vec3 crownPoint;
    `+s.fragmentShader.replace('#include <opaque_fragment>',`
      #if NUM_DIR_LIGHTS > 0
        float forestRange=1.-smoothstep(52.,97.,length(vViewPosition));
        float shadowCover=highCover*forestRange*(1.-smoothstep(4.7,6.94,crownPoint.y))
            *(1.-smoothstep(4.69,7.69,length(crownPoint.xz)));
        if(shadowCover>.005){
          vec3 lightDir=inverseTransformDirection(directionalLights[0].direction,viewMatrix);
          float lift=smoothstep(.037,.421,lightDir.y);
          vec2 sunSlope=lightDir.xz/max(.481,lightDir.y);
          vec2 gap=crownPoint.xz+sunSlope*(6.28-crownPoint.y);
          float gust=.53+.47*sin(.37*crownT+1.71);
          vec2 wave=gust*vec2(sin(1.63*crownT+gap.y),cos(1.87*crownT+gap.x));
          vec2 stem=gap*vec2(.372,.456)+wave*.012+vec2(.148,-.009);
          vec2 twigs=(mat2(.492,-.871,.871,.492)*(gap+sunSlope*.739))*vec2(.614,.581)-wave*.022;
          float foil=textureLod(highLeaves,fract(stem),4.41).a;
          float fern=textureLod(highLeaves,fract(twigs),5.08).a;
          float beam=1.-smoothstep(.17,.66,.68*foil+.691*fern);
          vec3 cool=vec3(.513,.631,.632);
          vec3 filterLight=mix(cool,vec3(1.317,1.258,1.),beam);
          float direct=max(0.,dot(normal,directionalLights[0].direction));
          // Include warm light from the clearings under the fringe
          // even when the main sun shadow falls on the lower bough.
          vec3 fleck=diffuseColor.rgb*directionalLights[0].color*beam*(.046+.176*direct);
          outgoingLight=mix(outgoingLight,outgoingLight*filterLight+fleck,shadowCover*(.59+.41*lift));
        }
      #endif
      #include <opaque_fragment>
    `);
  };
  return mat;
}
