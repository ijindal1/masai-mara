// Local occlusion in the front seats. The rim and the pads of the hands
// travel together. The field stays in the actual steering column frame.
import * as T from 'three';
import {scans} from './surfaces.js';
export function gripLight(occupant){
  const reach=new T.Vector3();
  const visitor=occupant.kind==='friend';
  const skin=occupant.group.children.find(m=>m.name.endsWith(' · skin')).material;
  const base=skin.onBeforeCompile,key=skin.customProgramCacheKey();
  skin.customProgramCacheKey=()=>key+'-grip'+Number(visitor);
  skin.onBeforeCompile=(s,r)=>{
    base(s,r);s.uniforms.wheelAt={value:reach};
    s.vertexShader='varying vec3 handAt;uniform vec3 wheelAt;\n'+s.vertexShader
      .replace('#include <skinning_vertex>',`
        #include <skinning_vertex>
        vec3 toHand=transformed-wheelAt;
        handAt=vec3(toHand.x,.891568*toHand.y+.452886*toHand.z,.891568*toHand.z-.452886*toHand.y);
      `);
    s.fragmentShader='varying vec3 handAt;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
       float nearRim=length(vec2(length(handAt.xy)-.216,handAt.z));
       float cabinShadow=1.-smoothstep(.018,.052,nearRim);
       float occludedHand=1.-smoothstep(.03,.32,nearRim);
       float facingArm=smoothstep(-.49,.62,normal.y);
       float contact=1.-.67*cabinShadow;
       float scatter=dot(outgoingLight,vec3(.26,.62,.12));
       outgoingLight*=contact*mix(${visitor?'.37':'1.'},(${visitor?'.345':'.78'}+.174*facingArm)/(1.+.42*scatter),occludedHand);
       #include <opaque_fragment>
    `);
  };
  return driven=>{
    const p=occupant.group.position;
    reach.set(driven?0:-.84,1.268-p.y,p.z+.314);
  };
}
export function wheelCover(){
  const t=new T.MeshStandardMaterial({color:0x312e29,metalness:.045,roughness:.55,
    bumpMap:scans.vinyl,bumpScale:.00028});
  t.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 ringPt;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nringPt=position;');
    s.fragmentShader='varying vec3 ringPt;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float phase=atan(ringPt.y,ringPt.x);
        float around=atan(ringPt.z,length(ringPt.xy)-.216);
        float tread=8.6*phase;
        vec3 dye=texture2D(bumpMap,vBumpMapUv*vec2(4.,1.)).rgb;
        float speck=clamp((dye.g-.27)*1.78,-.22,.53);
        float burnish=1.-smoothstep(.16,.91,abs(ringPt.y/.216));
        float seam=1.-smoothstep(.013,.078,3.142-abs(around));
        float stitch=smoothstep(-.45,.32,sin(232.*phase))*(1.-smoothstep(.022,.091,abs(around-2.89)));
        float underFingers=abs(atan(ringPt.y,abs(ringPt.x))-.324);
        float cupped=1.-smoothstep(.061,.343,underFingers);
        float spoke=1.-smoothstep(.012,.052,abs(ringPt.y));
        diffuseColor.rgb*=(.736+.338*burnish+.062*sin(tread)+speck)*(1.-.62*seam);
        diffuseColor.rgb+=.013*vec3(1.,.74,.52)*(1.+speck*3.3);
        diffuseColor.rgb+=vec3(.079,.053,.036)*stitch;
      `)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor+=.071*speck-.138*burnish;')
      .replace('#include <opaque_fragment>',`
        outgoingLight*=(1.-.81*cupped)*(1.-.45*spoke)*(.984+.66*speck);
        #include <opaque_fragment>
      `);
  };
  return t;
}
