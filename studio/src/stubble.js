import * as T from 'three';
import {fineLayer} from './view-layers.js';

// Short dry material lives on the crowns between wheel imprints and
// the shoulders of each road. Tufts are rooted in the relieved ground.
// No time or camera input enters a plant's position.
const {abs,sin,cos,min,max,floor}=Math;
const seed=n=>()=>((n=Math.imul(1664525,n)+1013904223|0)>>>0)/4294967296;
function tuft(){
  const r=seed(1521),p=[],col=[],norm=[],ix=[];
  for(let i=0;i<19;i++){
    const a=2.4*i+.61*r(),u=cos(a),v=sin(a),l=.022+r()*.082;
    const w=(.0038+r()*.0061)*(i%7?.88:1.46),high=i%4?.033+.083*r():.146*r();
    const dry=.63+.83*r(),lean=.013+.069*r(),tip=.66+.3*r(),k=p.length/3;
    const bent=i%3===0;
    const stem=(t,b,c)=>{
      const z=lean*t*t+l;
      const h=high*t*(bent?1.19-.86*t*t:1-.19*t);
      p.push(u*z+w*b*v+.23*h,h-.009*(1.-t),v*z-w*b*u);
      norm.push(.49*u,.87,.49*v);
      col.push(dry*c*(.24+.31*t),dry*c*(.16+.228*t),dry*c*(.052+.103*t));
    };
    stem(0,1,.38);stem(0,-1,.42);stem(.56,.66,.85);stem(.56,-.66,.92);stem(tip,0,1.38);
    ix.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4);
  }
  const shape=new T.BufferGeometry();
  for(const [name,data]of [['position',p],['color',col],['normal',norm]])shape.setAttribute(name,new T.Float32BufferAttribute(data,3));
  shape.setIndex(ix);return shape;
}

export function roadTufts(parent,sample,climate){
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  mat.onBeforeCompile=s=>{
    s.uniforms.growth=climate.greenAmount;
    s.vertexShader='uniform float growth;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 foot=instanceMatrix[3].xyz;
      float longGrass=1.-smoothstep(15.,34.,distance(foot,cameraPosition));
      transformed.y=position.y*(1.+.27*growth)*longGrass-.073*(1.-longGrass);
    `).replace('#include <color_vertex>',`
      #include <color_vertex>
      vColor.rgb*=mix(vec3(1.),vec3(.385,1.02,.321),growth);
    `);
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;');
  };
  const limit=937,patch=new T.InstancedMesh(tuft(),mat,limit);
  patch.name='Shorn grass between wheel tracks';
  patch.frustumCulled=false;patch.layers.set(fineLayer);patch.receiveShadow=true;
  // Keep the shader identical on the paved approach and the dirt track
  // even though the approach starts with zero instances.
  patch.setColorAt(0,new T.Color(1,1,1));
  patch.instanceMatrix.setUsage(T.DynamicDrawUsage);parent.add(patch);
  const tiles=new Map(),tmp=new T.Object3D(),shade=new T.Color();
  function grow(a,b){
    const r=seed(Math.imul(a,33983111)^Math.imul(b,868393)^4787);
    const list=[];
    if(!sample.crosses(16*a+8,16*b+8))return list;
    for(let i=0;i<814;i++){
      const x=(a+r())*16,z=(b+r())*16;
      const s=sample(x,z);
      if(!s)continue;
      const {height,offset,along,extent}=s;
      const rib=abs(offset),fringe=rib>1.128;
      if(rib>(fringe?2.13:.426)||fringe&&rib<1.242)continue;
      // Islands of grass survive in sheltered patches. Traffic strips
      // these clumps off the ridge, sometimes for many metres in a row.
      const w=.59*sin(along*.693+offset*1.2)+.33*cos(along*.238-.8*offset)+.22*sin(along*2.83+offset*4.2);
      const space=fringe?min(1,max(0,(rib-1.23)*2.2)):1-min(1,rib*2.27);
      if(w+.42*r()+.78*space<(fringe?.358:.409))continue;
      const h=extent*min(1,space+.19)*(.462+r()*.886)*(fringe?1.814:1.384);
      if(h<.18)continue;
      const scale=.73+.87*r();
      tmp.scale.set(scale,h,scale);tmp.rotation.y=r()*6.28;
      tmp.position.set(x,height()-.005,z);tmp.updateMatrix();
      shade.setRGB(.65+.48*r(),.74+.43*r(),.62+.49*r());
      list.push({x,z,matrix:tmp.matrix.clone(),colour:shade.clone()});
    }
    return list;
  }
  let oldX,oldZ;
  return (x,z,flying)=>{
    patch.visible=!flying;
    if(flying)return;
    const u=floor(x/8),v=floor(z/8);
    if(oldX===u&&oldZ===v)return;
    oldX=u;oldZ=v;
    const keep=new Set(),plants=[];
    const centreX=8*u+4,centreZ=8*v+4;
    for(let i=floor(u/2)-2;i<=floor(u/2)+2;i++)for(let j=floor(v/2)-2;j<=floor(v/2)+2;j++){
      const key=i*131072+j;
      keep.add(key);
      if(!tiles.has(key))tiles.set(key,grow(i,j));
      for(const p of tiles.get(key)){
        p.depth=(p.x-centreX)**2+(p.z-centreZ)**2;
        if(p.depth<41*41)plants.push(p);
      }
    }
    for(const key of tiles.keys())if(!keep.has(key))tiles.delete(key);
    if(plants.length>limit)plants.sort((a,b)=>a.depth-b.depth);
    patch.count=min(plants.length,limit);
    for(let i=0;i<patch.count;i++){
      patch.setMatrixAt(i,plants[i].matrix);patch.setColorAt(i,plants[i].colour);
    }
    patch.instanceMatrix.needsUpdate=true;
    if(patch.instanceColor)patch.instanceColor.needsUpdate=true;
  };
}
