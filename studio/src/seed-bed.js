import * as T from 'three';
import {closePatch,contactGrass} from './underfoot.js';
import {fineLayer} from './view-layers.js';

// In the few metres resolved by a long lens the gaps between the tufts
// contain last season's collapsed leaves and scattered flowering stalks.
// The same plant grows at the same spot if we come back from another side.
const {cos,sin,PI,floor,min,max,sqrt}=Math;
const roll=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
function inflorescence(index){
  const r=roll(70311+3907*index),p=[],n=[],col=[],ix=[],V=(...v)=>new T.Vector3(...v);
  const vertex=(v,w,c)=>{p.push(...v);n.push(...w);col.push(c.r,c.g,c.b);return p.length/3-1};
  const old=new T.Color(.244,.137,.046),leaf=new T.Color(.48,.369,.124);
  const glow=new T.Color(.87,.666,.319),dry=new T.Color(.625,.391,.171);
  for(let i=0;i<19;i++){
    const stem=i<2,pressed=i%4===2;
    const turn=r()*PI*2,dist=r()*.119,sy=sin(turn),cy=cos(turn);
    const root=V(cy*dist,-.019,sy*dist),up=V(0,1,0),across=V(sy,0,-cy),wind=V(cy,0,sy);
    const grain=stem&&(i===0||index%2);
    const height=stem?.273+.204*r():pressed?.092+.057*r():.101+.255*r();
    const reach=(.084+r()*.311)*(stem?.58:pressed?1.14:.842);
    const pitch=stem?.68+r()*.48:pressed?1.416:.37+r()*.616;
    const bow=pressed?1.23:stem?.15:.49+.52*r(),spiral=r()-.45,sag=stem?.079*r():0;
    const point=t=>root.clone().addScaledVector(up,height*t*(1.+bow*(1.-t))-sag*t**4)
      .addScaledVector(wind,reach*(t*(1.-pitch)+pitch*t*t)).addScaledVector(across,t*t*.16*spiral);
    const tint=r(),middle=(tint<.27?leaf:dry).clone().lerp(glow,r()*.56);
    const value=.565+.685*r(),curve=stem?5:3;
    const width=stem?.0014+.00047*r():.0021+.00176*r();
    let last;
    for(let j=0;j<=curve;j++){
      const t=j/curve,at=point(t),k=t*spiral*3;
      const d=across.clone().multiplyScalar(cos(k)).addScaledVector(wind,sin(k));
      const normal=up.clone().addScaledVector(wind,.52-t*.77).addScaledVector(across,.54*spiral).normalize();
      const edge=width*(stem?1.-.38*t:1.-.983*t*t);
      const c=old.clone().lerp(middle,min(1,1.71*t)).lerp(glow,t*t*.77).multiplyScalar((.372+.79*sqrt(t))*value);
      const a=vertex(at.clone().addScaledVector(d,-edge),normal,c);
      vertex(at.addScaledVector(d,edge),normal,c.clone().multiplyScalar(1.37));
      if(j)ix.push(last,last+1,a,a,last+1,a+1);
      last=a;
    }
    if(!grain)continue;
    // The spike is a leaning spray of awns. Alternate short and long
    // ones, so the light finds individual edges when the wind turns.
    const top=point(1),axis=top.clone().sub(point(.96)).normalize().multiplyScalar(.045+.027*r());
    const corn=middle.clone().lerp(glow,.635).multiplyScalar(value);
    for(let j=0;j<13;j++){
      const f=j/13,start=top.clone().addScaledVector(axis,f),dir=j*2.4+turn;
      const out=V(sin(dir),0,cos(dir));
      const along=out.clone().cross(axis).normalize();
      const side=out.clone().multiplyScalar(.005+.007*r());
      const end=start.clone().add(side).addScaledVector(axis,r()*.375+.265);
      const face=up.clone().addScaledVector(out,.43).normalize();
      const c=corn.clone().multiplyScalar(.91+.47*r()),a=vertex(start,face,c);
      const joint=end.clone().lerp(start,.657);
      vertex(joint.clone().addScaledVector(along,-.0021),face,c);
      vertex(end,face,glow);
      vertex(joint.addScaledVector(along,.0021),face,c.clone().multiplyScalar(.73));
      ix.push(a,a+1,a+2,a,a+2,a+3);
    }
  }
  const g=new T.BufferGeometry();
  for(const [key,v] of [['position',p],['normal',n],['color',col]])g.setAttribute(key,new T.Float32BufferAttribute(v,3));
  g.setIndex(ix);return g;
}

export function seedBed(parent,clock,place,climate){
  const low=matchMedia('(pointer: coarse)').matches;
  const count=low?20:34,step=1.8,n=4;
  const material=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{plantClock:clock,bedRain:climate?.rainAmount??{value:0},bedGreen:climate?.greenAmount??{value:0}});
    s.vertexShader='uniform float plantClock,bedRain,bedGreen;\n'+s.vertexShader
      .replace('#include <color_vertex>',`
        #include <color_vertex>
        vec2 root=instanceMatrix[3].xz;
        float show=grassStudy.z*(1.-smoothstep(3.52,6.35,distance(root,grassStudy.xy)));
        float keep=show*(1.+.21*bedGreen);
        float drench=.64+.28*sin(.43*root.x+root.y*.79);
        vColor.rgb*=mix(vec3(1.),vec3(.31,1.15,.553),bedGreen*drench)*(1.-.24*bedRain);
        vColor.rgb*=1.-vec3(.12,.166,.19)*crush.g;
      `).replace('#include <project_vertex>',`
        transformed.y*=keep;
        transformed.y-=.093*(1.-show);
        transformed.y+=.009*crush.g*show;
        vec4 mvPosition=instanceMatrix*vec4(transformed,1.);
        float roll=windLean(windPhase(root,plantClock));
        float flutter=sin(plantClock*3.88+root.x+position.z*19.);
        float spring=max(0.,transformed.y);
        float shift=spring*spring*(.12+1.65*roll+.24*bedRain+.027*flutter);
        mvPosition.xz+=downwind*shift+parted*(position.y*show*instanceMatrix[1].y);
        mvPosition.y-=.083*abs(shift);
        mvPosition=modelViewMatrix*mvPosition;
        gl_Position=projectionMatrix*mvPosition;
      `);
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
    contactGrass(s,clock,true);
  };
  const pose=new T.Object3D(),tint=new T.Color();
  const batches=Array.from({length:4},(_,k)=>{
    const mesh=new T.InstancedMesh(inflorescence(k),material,count*22);
    mesh.name='Mara · bent stems';mesh.layers.set(fineLayer);
    mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.visible=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);parent.add(mesh);return mesh;
  });
  const fill=(x,z,m)=>{
    const r=roll(Math.imul(x,3657349)^Math.imul(z,159817)^423041);
    for(let k=0;k<count;k++){
      const dx=(x+r())*step,dz=(z+r())*step,angle=r()*PI*2;
      const patch=.38*sin(.61*dx-.94*dz)+.27*cos(dx*1.72+dz*.54)+.26*sin(.64*dz+dx*2.68);
      const size=.54+.56*r()+.274*patch,span=.67+r()*.613;
      const f=.557+.673*r();
      if(r()>.824+.39*patch)continue;
      const soil=place(dx,dz);
      if(!soil||soil.h<.086)continue;
      pose.position.set(dx,soil.y-.002,dz);pose.rotation.y=angle;
      pose.scale.set(span,size*(.48+.48*min(1.3,soil.h)),span);pose.updateMatrix();
      m.setMatrixAt(m.count,pose.matrix);
      m.setColorAt(m.count++,tint.setRGB(soil.green?.494*f:f,soil.green?.92*f:f,soil.green?.45*f:.891*f));
    }
  };
  let a,b;
  function update(hide){
    const show=!hide&&closePatch.strength>.011;
    for(const m of batches)m.visible=show;
    if(!show)return;
    const u=floor(closePatch.x/step),v=floor(closePatch.z/step);
    if(a===u&&b===v)return;
    a=u;b=v;
    for(const m of batches)m.count=0;
    for(let x=a-n;x<=a+n;x++)for(let z=b-n;z<=b+n;z++){
      if((x-a)**2+(z-b)**2>24)continue;
      fill(x,z,batches[(x&1)+2*(z&1)]);
    }
    for(const m of batches){
      m.instanceMatrix.needsUpdate=true;
      if(m.instanceColor)m.instanceColor.needsUpdate=true;
    }
  }
  update.dispose=()=>{
    for(const m of batches){m.removeFromParent();m.dispose();m.geometry.dispose()}
    material.dispose();
  };
  return update;
}
