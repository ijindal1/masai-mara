import * as T from 'three';
import {scans} from './surfaces.js';
const {smoothstep,lerp}=T.MathUtils;
const {abs,max,min,exp}=Math;

// Coordinates on the two sets of character colour swatches. The lengths along
// each face are independent. These are UV landmarks for transferring skin
// pigment only. The lip split, nostrils, eyes and brows are all geometry.
const atlas={
  driver:{cx:320,top:0,lid:421,brow:344,seam:664,chin:843,
          rows:[52,159,211,260,302,349,378,411,450,488,550],scale:[.713,.72,.778,.811,.803,.749,.726,.73,.768,.744,.689]},
  ranger:{cx:950,top:0,lid:410,brow:339,seam:661,chin:841,
          rows:[48,154,212,254,295,339,365,404,444,482,551],scale:[.729,.754,.777,.803,.787,.812,.856,.806,.79,.776,.693]},
  desk:{cx:324,top:627,lid:421,brow:356,seam:663,chin:855,
          rows:[57,163,209,265,306,348,375,407,445,483,547],scale:[.717,.729,.815,.818,.821,.802,.776,.778,.796,.762,.681]},
  maker:{cx:953,top:627,lid:416,brow:345,seam:661,chin:829,
          rows:[40,145,201,248,297,338,365,399,444,484,544],scale:[.756,.742,.777,.827,.817,.822,.836,.813,.809,.776,.719]},
  host:{men:true,cx:321,top:0,lid:461,brow:407,seam:741,chin:943,
          rows:[43,148,206,264,299,347,375,407,449,489,557],scale:[.716,.762,.766,.803,.794,.824,.831,.819,.803,.794,.702]},
  guide:{men:true,cx:953,top:0,lid:463,brow:405,seam:743,chin:938,
          rows:[40,146,206,252,288,338,361,395,439,473,533],scale:[.721,.754,.797,.808,.813,.853,.856,.875,.847,.836,.72]},
  naturalist:{men:true,cx:323,top:627,lid:457,brow:404,seam:743,chin:938,
          rows:[33,155,217,256,302,359,382,414,460,498,567],scale:[.729,.759,.812,.812,.811,.816,.83,.834,.82,.795,.724]},
  server:{men:true,cx:954,top:627,lid:461,brow:405,seam:741,chin:928,
          rows:[47,153,211,264,300,348,378,409,450,486,549],scale:[.716,.731,.751,.776,.767,.78,.808,.8,.779,.753,.689]}
};
function atLevel(rows,n){
  return lerp(rows[Math.floor(n)],rows[Math.floor(n)+1],n-Math.floor(n));
}
const bump=x=>exp(-x*x);

// Use the metric bind pose to unwrap each head once. These attributes
// move with skinning and every individual expression, including a blink.
// Position in this small studio view is four samples per millimetre.
export function complexion(g,kind,rest){
  const fit=atlas[kind];if(!fit)return;
  const p=g.attributes.position;
  const tex=new T.Float32BufferAttribute(new Float32Array(4*p.count),4);
  const levels=fit.men?[212,323,fit.brow,fit.lid,fit.lid+56,597,640,688,fit.seam,793,fit.chin-31]:[212,292,fit.brow,fit.lid,fit.lid+56,531,564,606,fit.seam,710,fit.chin-28];
  for(let i=0;i<p.count;i++){
    const dx=4000*(p.getX(i)-rest[0]),x=abs(dx),z=4000*(p.getZ(i)-rest[2]);
    const y=612-4000*(p.getY(i)-rest[1]);
    if(y<92||y>950||x>352||z<50){
      tex.setXYZW(i,fit.cx/1254,1-(fit.top+310)/1254,0,0);
      continue;
    }
    let k=0;
    while(k<levels.length-2&&y>levels[k+1])k++;
    const n=max(0,min(9.999,k+(y-levels[k])/(levels[k+1]-levels[k])));
    const widening=smoothstep(x,129,278);
    const vs=atLevel(fit.rows,n);
    const us=atLevel(fit.scale,n);
    const u=fit.cx+dx*lerp(us,.706,widening);
    const v=fit.top+vs+smoothstep(x,134,231)*3;
    const q=fit.men?421+243*(y-fit.lid)/(fit.seam-fit.lid):y;
    const half=(fit.men?264:252)-46*smoothstep(q,465,707)-126*smoothstep(q,674,842);
    const rim=smoothstep(z,145,306)*(1-smoothstep(x,.671*half,half));
    const oval=smoothstep(y,197,272)*(1-smoothstep(y,fit.chin-92,fit.chin-23));
    const lid=1-smoothstep(Math.hypot((x-(fit.men?121:117))/54,(y-fit.lid)/24.7),.943,1.54);
    const nose=bump((x-41)/27)*bump((q-566)/12);
    const brow=bump((y-fit.brow-11*smoothstep(x,140,184))/22)*smoothstep(x,31,65)*(1-smoothstep(x,183,211));
    const seam=bump((y-fit.seam)/12)*(1-smoothstep(x,85,121));
    const lip=bump((y-fit.seam-3)/49)*(1-smoothstep(x,69,108));
    const eyeArea=bump((x-117)/67)*bump((y-fit.lid-29)/42);
    const weight=rim*oval*(1-lid)*(1-.91*nose)*(1-.72*seam)*(1-.36*eyeArea);
    const whiskers=(kind==='guide'||kind==='naturalist')?bump((q-616-.25*x)/18)*(1-smoothstep(x,99,134)):0;
    tex.setXYZW(i,u/1254,1-v/1254,weight,.82*brow+.48*lip+whiskers);
  }
  g.setAttribute('pigmentUV',tex);
}

// Retain broad variations in vascular colour and warm folds. Divide out
// most of the low-frequency lighting before applying the diffuse texture.
// The regular skin normals and the light in the scene drive all shading.
export function pigment(shader,kind){
  shader.uniforms.complexion={value:atlas[kind].men?scans.portraits2:scans.portraits};
  shader.vertexShader='attribute vec4 pigmentUV; varying vec4 feb;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\nfeb=pigmentUV;');
  shader.fragmentShader='uniform sampler2D complexion; varying vec4 feb;\n'+shader.fragmentShader.replace(
    '#include <color_fragment>',`
      float skinMask=clamp(feb.b,0.,1.);
      float granularity=0.;
      vec2 uvSkin=feb.xy,duSkin=dFdx(feb.xy),dvSkin=dFdy(feb.xy);
      if(skinMask>.001){
        vec3 fine=textureGrad(complexion,uvSkin,duSkin,dvSkin).rgb;
        vec3 baseTone=textureLod(complexion,uvSkin,4.296).rgb;
        vec3 relief=clamp((fine+.024)/(baseTone+.024),.483,1.949);
        granularity=dot(fine-baseTone,vec3(.55,.37,.16));
        vec3 tint=clamp((baseTone+.008)/vec3(.292,.12,.073),.644,1.39);
        float colourStrength=.343+.274*feb.w;
        vec3 colour=diffuseColor.rgb*mix(vec3(1.),tint,colourStrength)*vec3(.912,.995,1.071);
        vec3 detail=mix(vec3(1.),relief,.798+.229*feb.w);
        diffuseColor.rgb=mix(diffuseColor.rgb,detail*colour,skinMask);
      }
      #include <color_fragment>`).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor+=clamp(granularity*.293,-.063,.064);`);
}
