import * as T from 'three';

// Directional shadows alone vanish in the shade of the canopy. Even
// there, the sleeping cat blocks some light from the sky. Measure the
// distance from the bark to the body, two wrists and loose tail.
const jointSets=new WeakMap();
function contacts(mesh){
  let points=jointSets.get(mesh);
  if(!points){
    const bones=mesh.skeleton.bones;
    const limb=bones.filter(b=>b.name==='elbow');
    const tail=bones.filter(b=>b.name==='caudal');
    points=[bones.find(b=>b.name==='lumbar'),bones.find(b=>b.name==='chest'),
      ...limb.flatMap(b=>[b,b.children[0],b.children[0].children[0]]),
      bones.find(b=>b.name==='tail'),tail[2],tail[5],tail.at(-1)];
    jointSets.set(mesh,points);
  }
  return points;
}
export function onBark(wood,tree,site){
  const weight={value:0};
  const points=Array.from({length:12},()=>new T.Vector3());
  const mat=wood.clone();
  mat.customProgramCacheKey=()=>wood.customProgramCacheKey()+'/contact';
  mat.onBeforeCompile=(s,renderer)=>{
    wood.onBeforeCompile(s,renderer);
    s.uniforms.restingCat=weight;
    s.uniforms.bonesOnBranch={value:points};
    s.vertexShader='varying vec3 vBark;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vBark=position;
    `);
    s.fragmentShader=`
      varying vec3 vBark;
      uniform float restingCat;
      uniform vec3 bonesOnBranch[12];
      float crust(vec3 p){
        vec3 cell=floor(p),d=fract(p);
        d=d*d*(3.-2.*d);
        vec4 idx=dot(cell,vec3(1.,67.,127.))+vec4(0.,1.,67.,68.);
        vec4 lo=fract(sin(idx)*1543.42);
        vec4 hi=fract(sin(idx+127.)*1543.42);
        vec4 v=mix(lo,hi,d.z);
        return mix(mix(v.x,v.y,d.x),mix(v.z,v.w,d.x),d.y);
      }
      float coverOnBark(vec3 x,vec3 a,vec3 b,vec2 width){
        vec3 r=b-a;
        float t=clamp(dot(x-a,r)/max(1.e-5,dot(r,r)),0.,1.);
        float d=length(x-a-r*t);
        return 1.-smoothstep(width.x,width.y,d);
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      // Small islands of lichen on wet sides. Coordinates are in the
      // frame of the tree so patches cross the bark texture seam.
      if(length(vViewPosition)<80.){
        float close=1.-smoothstep(38.,79.,length(vViewPosition));
        vec3 a=vBark*vec3(.89,1.17,1.04);
        float deposit=crust(a*4.76);
        float rinds=crust(a*14.21+3.13*deposit);
        float dust=crust(a*67.21+1.47*rinds);
        float humidity=deposit*.571+rinds*.316+dust*.288;
        float moss=smoothstep(.373,.724,humidity);
        float lobe=smoothstep(.737,.824,humidity+.041*sin(58.1*a.y+5.32*dust));
        vec3 leather=diffuseColor.rgb*mix(vec3(.823,.887,.863),vec3(.397,.538,.312),moss);
        vec3 bloom=vec3(.139,.164,.122)*(.437+1.327*dust+.346*rinds)*(.5+2.3*diffuseColor.g);
        diffuseColor.rgb=mix(diffuseColor.rgb, mix(leather,bloom,lobe*.774),close);
      }
    `).replace('#include <opaque_fragment>',`
      if(restingCat>.001&&vBark.y>1.7&&vBark.y<3.65){
        vec3 back=bonesOnBranch[0],chest=bonesOnBranch[1];
        float trunk=coverOnBark(vBark,back-vec3(.292,.033,0.),chest+vec3(.32,-.058,0.),vec2(.135,.414));
        float shade=trunk*trunk;
        for(int j=2;j<7;j+=3){
          float limb=coverOnBark(vBark,bonesOnBranch[j],bonesOnBranch[j+1],vec2(.055,.254));
          float paw=coverOnBark(vBark,bonesOnBranch[j+1],bonesOnBranch[j+2],vec2(.029,.167));
          shade=max(shade,.838*limb);
          shade=max(shade,.75*paw);
        }
        for(int j=8;j<11;j++){
          float brush=coverOnBark(vBark,bonesOnBranch[j],bonesOnBranch[j+1],vec2(.018,.131));
          shade=max(shade,.67*brush);
        }
        outgoingLight*=1.-vec3(.907,.859,.791)*shade*restingCat;
      }
      #include <opaque_fragment>
    `);
  };
  function pose(a,mesh){
    mesh.userData.riverTree=tree.userData.light;
    if(!a.perch||a.rest<.005)return;
    weight.value=T.MathUtils.smoothstep(a.rest,.16,.98);
    const chain=contacts(mesh);
    for(let j=0;j<points.length;j++){
      const p=chain[j].getWorldPosition(points[j]).sub(tree.position);
      p.set(site.c*p.x-site.s*p.z,p.y,site.s*p.x+site.c*p.z);
    }
  }
  return {mat,pose,clear(){weight.value=0}};
}
