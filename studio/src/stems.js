import {fineLayer} from './view-layers.js';
import {seedBed} from './seed-bed.js';
import {understory} from './sward.js';
import {closePatch,contactGrass} from './underfoot.js';
import * as T from 'three';
// Fine foreground grasses grow between the larger tufts. Their roots never
// move when the viewpoint changes. Each leaf has its own arch and dry tip.
const {sin,cos,floor,PI,max,min}=Math;
function field(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
}
const tone=hex=>new T.Color(hex);
function stalks(seed){
  const p=[],cs=[],n=[],ix=[],rand=field(seed);
  const root=tone(0x5e481b),green=tone(0x929049),amber=tone(0xdcb16a),paper=tone(0xffdda1);
  const V=(...q)=>new T.Vector3(...q);
  const point=(v,normal,c,light)=>{
    p.push(...v);n.push(...normal);cs.push(c.r*light,c.g*light,c.b*light);
    return cs.length/3-1;
  };
  for(let i=0;i<25;i++){
    const flower=i<4,s=rand()*2*PI,w=(flower?.00395:.00759)*(.64+rand()*.63);
    const spread=flower?.146+rand()*.32:.361+rand()*.386;
    const base=V(cos(s)*rand()*.14,-.045,sin(s)*rand()*.14);
    const up=V(0,1,0),side=V(-sin(s),0,cos(s)),forward=V(cos(s),0,sin(s));
    const height=flower?.57+rand()*.487:.378+rand()*.561;
    const hook=rand()*(flower?.052:.262)-.033,twist=(rand()-.5)*1.8;
    const light=.63+rand()*.57,colour=amber.clone().lerp(green,rand()*.635);
    let last=0,top;
    for(let j=0;j<=3;j++){
      const t=j/3,lean=t*t;
      const at=base.clone().addScaledVector(forward,lean*spread).addScaledVector(up,height*(t-(flower?.032:.19)*lean-hook*t*lean));
      const normal=V(.0,.91,.0).addScaledVector(forward,.45-.64*t).addScaledVector(side,.37*twist*t).normalize();
      const edge=side.clone().multiplyScalar(cos(t*twist)).addScaledVector(forward,sin(t*twist));
      const col=root.clone().lerp(colour,min(1,t*1.46)).lerp(paper,lean*.75);
      const r=w*(1.-(flower?.45:.95)*t);
      const a=point(at.clone().addScaledVector(edge,-r),normal,col,light*(.341+t*.53));
      point(at.clone().addScaledVector(edge,r),normal,col,light*(.584+t*.773));
      if(j)ix.push(last,last+1,a,a,a+1,last+1);
      top=at;last=a;
    }
    if(flower){
      const length=.067+rand()*.103;
      const tip=top.clone().addScaledVector(up,length).addScaledVector(forward,spread*.24);
      const mid=top.clone().lerp(tip,.47);
      const husk=paper.clone().lerp(amber,rand()*.94);
      const normal=V(.18,.96,.23);
      for(const along of [forward,side]){
        const i=point(top,normal,amber,.71);
        point(mid.clone().addScaledVector(along,.0093),normal,husk,.86);
        point(tip,normal,paper,1);
        point(mid.clone().addScaledVector(along,-.0093),normal,husk,.99);
        ix.push(i,i+1,i+2,i,i+2,i+3);
      }
      for(let j=0;j<5;j++){
        const k=(j+.63)/6,base=top.clone().lerp(tip,k);
        const end=base.clone().addScaledVector(side,(j%2?1:-1)*(.023+rand()*.019)).addScaledVector(up,.063);
        const m=point(base,normal,husk,.97);
        point(base.clone().addScaledVector(side,.0082),normal,husk,.98);point(end,normal,paper,1.);
        ix.push(m,m+1,m+2);
      }
    }
  }
  const g=new T.BufferGeometry();
  for(const [id,v] of [['position',p],['normal',n],['color',cs]])g.setAttribute(id,new T.Float32BufferAttribute(v,3));
  g.setIndex(ix);return g;
}
export function seedHeads(scene,time,place,climate,follow=false){
  const small=matchMedia('(pointer: coarse)').matches;
  const step=6,limit=follow?2:small?3:4,tries=small?15:30;
  const bed=follow?null:seedBed(scene,time,place,climate);
  const understoryLayer=follow?null:understory(scene,time,place,climate);
  const close=follow?null:seedHeads(scene,time,place,climate,true);
  const patch={value:new T.Vector3()};
  const edge=small?'10.,17.':'13.,23.';
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  mat.customProgramCacheKey=()=>follow?'seed-study':'seed-near';
  mat.onBeforeCompile=s=>{
    s.uniforms.breeze=time;
    s.uniforms.grassPatch=patch;
    s.uniforms.greenTips=climate?.greenAmount??{value:0};
    s.uniforms.shower=climate?.rainAmount??{value:0};
    s.vertexShader='uniform vec3 grassPatch;uniform float breeze,greenTips,shower;\n'+s.vertexShader
    .replace('#include <color_vertex>',`
      #include <color_vertex>
      vec2 stemRoot=instanceMatrix[3].xz;
      float d=distance(cameraPosition.xz,stemRoot);
      float proximity=1.-smoothstep(${edge},d);
      float fine=nearTuft(stemRoot);
      // The pair of buffers contains identical stems. Let only one
      // draw each full clump in the overlap instead of two short ones.
      float view=grassPatch.z*(1.-smoothstep(5.,10.,distance(stemRoot,grassPatch.xy)));
      float keep=${follow?'(1.-step(view,proximity))*view':'step(view,proximity)*proximity'};
      float growth=greenTips*(.5+.43*sin(.69*stemRoot.x-.23*stemRoot.y));
      vColor.rgb*=mix(vec3(1.),vec3(.32,1.1,.43),growth*.95)*(1.-.21*shower);
    `)
    .replace('#include <project_vertex>',`
      transformed.y*=keep*(1.+growth*.18+.18*fine);
      transformed.y+=keep*fine*(.024+.104*clamp(position.y*1.68,0.,1.))*(1.-.63*crush.g);
      vec4 mvPosition=instanceMatrix*vec4(transformed,1.);
      float gust=windLean(windPhase(stemRoot,breeze));
      float bend=transformed.y*transformed.y;
      mvPosition.xz+=downwind*(1.28*gust+.058*shower+.018*sin(breeze*4.3+position.z*8.))*bend;
      mvPosition.xz+=parted*(position.y*keep*instanceMatrix[1].y);
      mvPosition=modelViewMatrix*mvPosition;
      gl_Position=projectionMatrix*mvPosition;
    `);
    contactGrass(s,time,true);
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;');
  };
  const batches=Array.from({length:3},(_,k)=>{
    const m=new T.InstancedMesh(stalks(3349+931*k),mat,tries*(2*limit+1)**2);
    m.name='Seed heads';m.layers.set(fineLayer);m.frustumCulled=false;m.receiveShadow=true;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.count=0;scene.add(m);return m;
  });
  let lastX,lastZ,tiles=new Map();
  const tmp=new T.Object3D(),shade=new T.Color();
  function update(x,z,hide=false){
    bed?.(hide);
    if(understoryLayer)understoryLayer(x,z,hide);
    if(close)close(closePatch.x,closePatch.z,hide||closePatch.strength<.015);
    patch.value.set(closePatch.x,closePatch.z,closePatch.strength);
    for(const m of batches)m.visible=!hide;
    if(hide)return;
    const X=floor(x/step),Z=floor(z/step);
    if(X===lastX&&Z===lastZ)return;
    lastX=X;lastZ=Z;
    const next=new Map();
    for(const m of batches)m.count=0;
    for(let i=X-limit;i<=X+limit;i++)for(let j=Z-limit;j<=Z+limit;j++){
      const key=(i+55000)*120001+j;
      let items=tiles.get(key);
      if(!items){
        items=[];
        const r=field(Math.imul(i,1949101)^Math.imul(j,357781)^51572);
        const count=floor(tries*(.21+.79*r()));
        for(let a=0;a<count;a++){
          const u=(i+r())*step,v=(j+r())*step;
          const at=place(u,v);if(!at)continue;
          const patch=.804+.236*sin(u*.57+v*.19)+.163*cos(.47*v-.13*u);
          const crown=.57+.57*r();
          const h=at.h*crown*patch;
          if(h<.132)continue;
          tmp.position.set(u,at.y-.023,v);
          tmp.rotation.y=r()*6.28;
          tmp.scale.set(.64+r()*.74,h,.63+r()*.73);
          tmp.updateMatrix();
          const f=.449+.682*r();
          items.push([floor(r()*3),tmp.matrix.clone(),shade.setRGB(at.green?.6*f:f,f,at.green?.56*f:.93*f).clone()]);
        }
      }
      next.set(key,items);
      for(const [n,matrix,tint] of items){
        const m=batches[n],k=m.count++;
        m.setMatrixAt(k,matrix);m.setColorAt(k,tint);
      }
    }
    for(const m of batches){
      m.instanceMatrix.needsUpdate=true;
      if(m.instanceColor)m.instanceColor.needsUpdate=true;
    }
    tiles=next;
  }
  update.ahead=understoryLayer?.ahead;
  update.dispose=()=>{bed?.dispose();understoryLayer?.dispose();close?.dispose();for(const m of batches){m.removeFromParent();m.dispose();m.geometry.dispose()}mat.dispose();tiles.clear()};
  return update;
}
