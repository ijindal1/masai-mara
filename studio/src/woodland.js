import {canopyView} from './canopy-view.js';
import {fineLayer} from './view-layers.js';
import * as T from 'three';
import {airColumn,airAt,horizonUniforms} from './air.js';
import {woody,densityAt} from './worldcover.js';
import route from './road.json' with {type:'json'};
import {elevation} from './reserve.js';
import {nearest,height} from './route.js';
const {east,north}=route;
let canopy;
export function canopyMap(){
  if(canopy)return canopy;
  const values=new Uint8Array(2880*2400);
  for(let j=0,n=0;j<2400;j++)for(let i=0;i<2880;i++,n++){
    values[n]=Math.min(255,Math.round(255*woody(-71985+i*30,-38985+j*30)));
  }
  canopy=new T.DataTexture(values,2880,2400,T.RedFormat);
  canopy.magFilter=T.LinearFilter;
  canopy.minFilter=T.LinearMipmapLinearFilter;
  canopy.generateMipmaps=true;
  canopy.needsUpdate=true;
  return canopy;
}
export const landSampling=`
  uniform sampler2D habitatMap;
  float habitat(vec2 world){
    return texture2D(habitatMap,(world+vec2(72000.,39000.))/vec2(86400.,72000.)).r;
  }
  float gateHabitat(vec2 p){
    return habitat(mat2(${north},${east},${-east},${north})*p);
  }
`;
export {densityAt};
// At the crest of the ridge one treetop is only a few pixels across.
// A light, irregular silhouette breaks the skyline. The denser lower
// woodland uses the same projected coverage as these crowns.
export function woodline(scene,sky,small){
  const patches=new Map(),step=small?23:16;
  const ground=elevation(0,0);
  let seed=14095;
  const r=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  for(let x=-1570;x<3440;x+=step)for(let z=-3070;z<1460;z+=step){
    const a=x+r()*step,b=z+r()*step;
    const density=densityAt(a,b);
    if(density<.04||r()>density*1.31)continue;
    const h=(2.1+r()*4)+density*(3.1+r()*4.1);
    const u=north*a-east*b,v=east*a+north*b;
    const near=nearest(a,b);
    if(near.dist<83||near.branch<32)continue;
    const here=height(a,b,near);
    const alt=elevation(u,v)-ground;
    const y=here+(alt-here)*T.MathUtils.smoothstep(near.dist,546,796);
    const key=Math.floor(a/512)*100+Math.floor(b/512);
    if(!patches.has(key))patches.set(key,[]);
    patches.get(key).push({x:a,y,z:b,h,spread:h*(.81+r()*.48)*(small?1.23:1),turn:r()*6.2832,
      light:.66+r()*.71,colour:r()});
  }
  const {shape,material}=ridgeCrown(scene,r,sky.sphere.material.uniforms);
  const matrix=new T.Object3D(),shadeColour=new T.Color(),groups=[];
  let total=0;
  for(const patch of patches.values()){
    const group=new T.InstancedMesh(shape,material,patch.length);
    group.name='Wooded ridge';group.layers.set(fineLayer);
    for(let k=0;k<patch.length;k++){
      const h=patch[k];
      matrix.position.set(h.x,h.y,h.z);matrix.rotation.y=h.turn;matrix.scale.set(h.spread,h.h,h.spread*.72);
      matrix.updateMatrix();group.setMatrixAt(k,matrix.matrix);
      shadeColour.setRGB(.054+h.colour*.041,.071+.041*h.colour,.029+h.colour*.012).multiplyScalar(h.light);
      group.setColorAt(k,shadeColour);
    }
    group.computeBoundingSphere();
    total+=patch.length;
    groups.push(group);
  }
  const crowns=canopyView(scene,shape,material,total,'Wooded ridge',fineLayer);
  return (x,z,camera)=>{
    airAt(material,scene);
    crowns.begin(camera);
    for(const g of groups){
      const {center:c,radius}=g.boundingSphere;
      if((c.x-x)**2+(c.z-z)**2<(radius+1560)**2)crowns.add(g);
    }
    crowns.finish();
  };
}

// A shared silhouette for distant stands, viewed from road or basket.
// The mobile layer uses a coarser grid but the same canopy and haze.
let fringe;
function fringeMap(){
  const size=384,field=new Uint8Array(2*size*size);
  let state=2413601;
  const r=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296;
  function tuft(x,y,w,h,tone,alpha=1){
    const angle=r()*1.85-.925,c=Math.cos(angle),s=Math.sin(angle),span=Math.max(w,h);
    for(let i=Math.max(3,Math.floor(y-span));i<Math.min(size-3,y+span);i++){
      for(let j=Math.max(3,Math.floor(x-span));j<Math.min(size-3,x+span);j++){
        const u=(j-x)*c+(i-y)*s,v=(i-y)*c-(j-x)*s;
        const d=(u/w)**2+(v/h)**2;
        if(d>1.18)continue;
        const k=2*(i*size+j);
        const a=Math.min(1,1.19-.58*d)*alpha;
        const newTone=Math.min(255,tone*(.66+.43*r())*(1.-.33*d));
        field[k]=Math.max(field[k],a*255);
        field[k+1]=Math.max(field[k+1],a*newTone);
      }
    }
  }
  // One plume contains several overlapping groups of leaflets with
  // pale upper edges. The lower density at its rim survives filtering.
  for(let i=0;i<22;i++){
    const a=i*2.4+r()*.75,d=.14+r()**.71*.68;
    const x=191+Math.cos(a)*d*174,y=202+Math.sin(a)*d*148;
    const radius=35+r()*38,brightness=116+r()*96;
    tuft(x,y,radius*.63,radius*.56,brightness*.58,.72);
    for(let j=0;j<35;j++){
      const b=r()*6.28,t=r()**.57*radius;
      const u=x+Math.cos(b)*t,v=y+Math.sin(b)*t;
      const light=brightness*(.73+.46*r()+.36*Math.sin(b));
      const w=6+r()*18;
      if(j%3)tuft(u,v,w*.67,w*.47,light*.74);
      for(let k=0;k<14;k++){
        const s=r()*6.28,l=(.31+r())*w;
        tuft(u+l*Math.cos(s),v+l*Math.sin(s),1+r()*4.6,1.1+r()*2.78,light*(.72+.58*r()));
      }
    }
  }
  const tex=new T.DataTexture(field,size,size,T.RGFormat);
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}
export function ridgeCrown(scene,r,sky){
  // At binocular magnification the hillside fills the view. A forked
  // skeleton and porous crowns carry the silhouette right down to a few
  // pixels. Mipmaps integrate tiny gaps between sprays of leaves.
  // The painted silhouette is deterministic. The passenger, balloon
  // and replay cameras can sample the same texture for the whole visit.
  const coverage=fringe??=fringeMap();
  const shape=new T.BufferGeometry(),pos=[],shade=[],faces=[],foliage=[];
  const branchFaces=[];
  function vertex(x,y,z,c,u=-1,v=-1){
    pos.push(x,y,z);shade.push(c);foliage.push(u,v);return shade.length-1;
  }
  function fork(from,to,rad,endRadius,wide=false){
    const [x,y,z]=from,[u,v,w]=to;
    const a=Math.atan2(w-z,u-x)+1.571;
    for(const t of wide?[a,a+1.57]:[a]){
      const dx=Math.cos(t),dz=Math.sin(t),q=shade.length;
      vertex(x-rad*dx,y,z-rad*dz,.43);vertex(x+rad*dx,y,z+rad*dz,.94);
      vertex(u+endRadius*dx,v,w+endRadius*dz,1.01);vertex(u-endRadius*dx,v,w-endRadius*dz,.59);
      faces.push(q,q+1,q+2,q,q+2,q+3);
    }
  }
  const knee=[-.046,.316,.015],point=[.087,.575,-.062],lead=[-.222,.531,.047];
  fork([.016,-.42,-.03],knee,.031,.023,true);
  fork(knee,point,.026,.014,true);fork(knee,lead,.022,.012,true);
  // The three primary stems remain at distance. Keep both crossing
  // foliage planes and omit only the small forks and horizontal sprays.
  for(let start=0;start<faces.length;start+=12)branchFaces.push(...faces.slice(start,start+6));
  for(let i=0;i<8;i++){
    const a=i*2.4+.34,d=i?.28+.32*r():.085;
    const x=d*Math.cos(a),z=d*Math.sin(a),y=(i?.98:1.03)-.46*d*d-.116*r();
    const from=x<-.03?lead:point;
    const mid=[from[0]*.51+x*.49+.103*r()-.04,from[1]*.51+y*.49-.097+r()*.072,from[2]*.42+z*.58];
    fork(from,mid,.013,.009);
    fork(mid,[x,y+.021,z],.009,.004);
    for(let j=0;j<3;j++){
      const dir=a+j*2.284,c=Math.cos(dir),s=Math.sin(dir);
      const span=.286+.224*r(),arch=.179+.127*r();
      const k=j===2?.36:1,flat=j===2?.328:.074;
      const lift=.082*r()-.049;
      const q=shade.length;
      for(const [u,v]of[[-1,-1],[1,-1],[1,1],[-1,1]]){
        vertex(x+c*span*u-s*flat*v,y+arch*k*v+u*lift,z+s*span*u+c*flat*v,
          1.164+.682*v+.36*r(),.5+.5*u,.5+.5*v);
      }
      faces.push(q,q+1,q+2,q,q+2,q+3);
      if(j<2)branchFaces.push(q,q+1,q+2,q,q+2,q+3);
    }
  }
  shape.userData.distantIndex=branchFaces;
  shape.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  shape.setAttribute('brightness',new T.Float32BufferAttribute(shade,1));
  shape.setAttribute('uv',new T.Float32BufferAttribute(foliage,2));shape.setIndex(faces);
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{crowns:{value:coverage},...horizonUniforms(scene,sky)},
    vertexShader:`
      attribute float brightness;
      varying vec3 airPath;
      varying vec3 tint; varying vec2 st;
      varying float depth;
      void main(){
        vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
        airPath=p-cameraPosition;
        depth=length(airPath.xz);
        float grow=smoothstep(152.,283.,depth);
        st=uv;
        float offset=.044*sin(p.x*17.21+p.z*5.13);
        float treeGroup=sin(instanceMatrix[3].x*.062+instanceMatrix[3].z*.033);
        float breakLine=.872+.165*treeGroup+.116*sin(p.x*.239-p.z*.613);
        p.y=instanceMatrix[3].y+(p.y-instanceMatrix[3].y)*breakLine;
        p.y+=instanceMatrix[1].y*(offset-1.48*(1.-grow));
        p.y-=1.68*smoothstep(602.,782.,depth);
        tint=brightness*(uv.x<0.?vec3(.11,.067,.038):instanceColor)*(.841+.163*treeGroup);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:airColumn+`
      varying vec3 tint; varying float depth; varying vec2 st;uniform sampler2D crowns;
      uniform vec3 mistColour;uniform float airDensity;
      void main(){
        // The high-detail trees cover the observer's near field. A canopy
        // card from the ridge layer must never enter a tent or the cabin.
        if(depth<152.)discard;
        float weight=1.;
        if(st.x>-.5){
          vec2 sampleLeaf=texture2D(crowns,st).rg;
          float tiny=smoothstep(.025,.186,length(fwidth(st)));
          if(sampleLeaf.r<.464-.294*tiny)discard;
          float leaf=sampleLeaf.g/max(.112,sampleLeaf.r);
          weight=.29+1.75*leaf;
        }
        vec3 colour=inAir(tint*weight,mistColour,depth,.87,airDensity*1.32);
        float raking=morningPart();
        if(raking>.001){
          vec3 deep=tint*weight*vec3(.546,.311,.293);
          colour=mix(colour,rakingAir(deep,airDensity)*.903,raking);
        }
        if(lowNight>.083){
          float blue=smoothstep(.083,.487,lowNight);
          float dark=smoothstep(.51,.962,lowNight);
          vec3 shade=mix(vec3(.073,.08,.129),vec3(.006,.012,.031),dark);
          float t=1.-exp(-depth*.00086);
          colour=mix(colour,mix(.247*tint*weight*(1.-.92*dark),shade,t),blue);
        }
        gl_FragColor=vec4(colour,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  return {shape,material};
}
