// Two original Maasai guides. The wrap is carried over the left shoulder,
// leaving the right arm free to gesture. Measurements are local to each rig.
import * as T from 'three';

const {PI,sin,cos}=Math;
const V=(...v)=>new T.Vector3(...v);
let weave;
function checks(){
  if(weave)return weave;
  const pixels=new Uint8Array(256*256*4);
  const line=i=>i<26?.72:i<32?.32:i<42?.96:i>78&&i<86?.86:i>100&&i<105?.2:0;
  for(let x=0;x<256;x++)for(let y=0;y<256;y++){
    const u=x%128,v=y%128;
    const warp=line(u),weft=line(v);
    const indigo=(warp+weft)*.52+.16*((x+y)%2?warp-weft:weft-warp);
    const c=(u===55||v===55)?[245,124,52]:(u===37||v===37)?[82,111,159]:[202-171*indigo,32-13*indigo,27+31*indigo];
    const shine=1+.057*sin(4.1*x)+.051*sin(3.7*y)+.03*sin(x*3+y*7);
    for(let i=0;i<3;i++)pixels[4*(x+y*256)+i]=c[i]*shine;
    pixels[4*(x+y*256)+3]=255;
  }
  weave=new T.DataTexture(pixels,256,256);
  weave.wrapS=weave.wrapT=T.RepeatWrapping;
  weave.colorSpace=T.SRGBColorSpace;
  weave.generateMipmaps=true;weave.anisotropy=4;
  weave.magFilter=T.LinearFilter;weave.minFilter=T.LinearMipmapLinearFilter;
  weave.needsUpdate=true;
  return weave;
}
function shuka(chest){
  const p=[],uv=[],triangles=[];
  const columns=104,rows=20;
  for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
    const u=i/columns,v=j/rows;
    // The overlap comes off the left shoulder in a loose, uneven fold.
    const a=u*2*PI*1.18-.67+.46*v,k=cos(a);
    const ridge=sin(a*11+.3*sin(v*5))+.48*cos(a*17-2*v);
    const slack=.013*ridge+.011*v*sin(a*13)+.023*Math.max(0,1-u*8);
    const cap=.087+.215*k+.071*sin(a)**2-.011*ridge;
    const hem=-.432-.141*k-.047*sin(a*3)+.026*ridge-.074*(1-u);
    const rx=.251+.052*v+.017*sin(PI*v)+slack;
    const rz=.191+.036*v+slack-.042*(1-v)**12;
    p.push(.053+rx*k,cap+(hem-cap)*v,.042+rz*sin(a));
    uv.push(8.16*u+.14*v,.24*k-4.15*v);
    const n=p.length/3-1;
    if(i&&j)triangles.push(n-1,n-columns-2,n,n-columns-2,n-columns-1,n);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(triangles);g.computeVertexNormals();
  const m=new T.Mesh(g,new T.MeshStandardMaterial({map:checks(),side:T.DoubleSide,roughness:1}));
  m.name='Woven shuka';m.castShadow=m.receiveShadow=true;chest.add(m);
}
// Fitted seed beads. Share the geometry across the seated, walking and
// picnic versions of the guide. The recesses stay dark in the skylight.
const strands=new Map();
const glaze=new T.MeshStandardMaterial({vertexColors:true,roughness:.295,metalness:.107});
const shades=[0x1e375b,0xb53519,0xfcbb36,0xece2ca,0x148192,0x221c19,0x2367af,0x942716].map(c=>new T.Color(c));
const patterns=[
  [0,0,4,4,4,3,3,5,3,3,1,1,1,1,1,2,2,3,1,1,1,5,5,3],
  [3,4,4,6,6,3,2,1,1,1,5,3,3,3,5,1,1,1,2,3,6,6,4,4],
  [1,1,7,1,3,3,3,5,3,3,3,1,1,1,1,1,1,2,2,5,2,2,1,1]
];
function band(parent,radius,axis,at,record=0){
  const ear=radius<.032,key=radius+':'+record;
  if(!strands.has(key)){
    const pos=[],norm=[],tint=[],indices=[],counts=ear?[40,48]:[72];
    const c=new T.Color(),sides=7;
    for(let row=0;row<counts.length;row++){
      const count=counts[row],r=radius+row*.00353;
      const pattern=ear&&row===0?[3,3,3,5,3,3,4,4,6,6]:patterns[record];
      for(let i=0;i<count;i++){
        const angle=i*PI*2/count,ca=cos(angle),sa=sin(angle);
        const mark=sin(i*133.21+.42*row);
        const x=r+.0002*mark,z=.00019*cos(i*329.1);
        const size=(ear?.00196:.00288)*(1+.068*mark);
        const span=PI*r/count;
        const face=.022*mark;
        const start=pos.length/3;
        for(const [k,wide,steep,light] of [[-.997,.64,-1.06,.41],[-.711,.95,-.52,.94],[.041,1,.01,1],[.741,.931,.52,.94],[.997,.64,1.06,.41]]){
          for(let j=0;j<sides;j++){
            const a=j*PI*2/sides+face,u=cos(a),v=sin(a);
            const dx=x+size*wide*u,dy=span*k;
            pos.push(ca*dx-sa*dy,sa*dx+ca*dy,z+size*wide*v);
            const nl=1/Math.sqrt(1+steep*steep);
            norm.push((u*ca-steep*sa)*nl,(u*sa+steep*ca)*nl,v*nl);
            c.copy(shades[pattern[i%pattern.length]]).multiplyScalar(light*(.855+.14*mark));
            tint.push(c.r,c.g,c.b);
            const n=pos.length/3-1,m=j<sides-1?n+1:n-j;
            if(n>=start+sides)indices.push(n-sides,n,m,m,m-sides,n-sides);
          }
        }
      }
    }
    const g=new T.BufferGeometry();
    for(const [k,a] of [['position',pos],['color',tint],['normal',norm]])g.setAttribute(k,new T.Float32BufferAttribute(a,3));
    g.setIndex(indices);strands.set(key,g);
  }
  const mesh=new T.Mesh(strands.get(key),glaze);
  mesh.quaternion.setFromUnitVectors(V(0,0,1),axis);
  mesh.position.copy(at);parent.add(mesh);return mesh;
}
export function fieldKit(o,detail){
  const {bones:b,kind}=o,chest=b.spine_03,axis=b.hand_r.position.clone().normalize();
  for(let i=0;i<3;i++)
    band(b.lowerarm_r,.036+i*.001,axis,b.hand_r.position.clone().addScaledVector(axis,-.024-i*.0062),i);
  if(kind==='naturalist'){
    shuka(chest);
    return;
  }
  const drops=[];
  let last=0;
  o.swingBeads=(dt,t)=>{
    const h=b.head.rotation;
    const turn=T.MathUtils.clamp(h.y-last,-.16,.16);
    last=h.y;
    for(const d of drops){
      const {pivot,side}=d;
      // A small pendulum with air damping. Integrate in short steps even
      // during accelerated time so the earring cannot whip through a neck.
      d.rate+=turn*side*.83;
      let left=Math.min(dt,.15);
      while(left>0){
        const step=Math.min(left,.016);
        const delta=-h.x+.01*cos(3.7*t+side)-d.angle;
        d.rate+=(delta*292.-d.rate*9.4)*step;
        d.angle+=d.rate*step;left-=step;
      }
      pivot.rotation.set(d.angle,.61*side+.035*cos(t*2.63)+d.rate*.051,.034*side-h.z*.6,'ZXY');
    }
  };
  for(const s of [-1,1]){
    const pivot=new T.Group();
    pivot.position.set(s*.076,.0009,.007);
    b.head.add(pivot);
    drops.push({pivot,side:s,rate:0,angle:0});
    const joint=detail(pivot,new T.TorusGeometry(.0039,.00081,5,14),0xb58941,0,-.0022,0,.48);
    joint.rotation.y=1.57;
    band(pivot,.0156,V(0,0,1),V(0,-.0229,0));

    const x=s*.043;
    detail(chest,new T.CylinderGeometry(.028,.038,.129,14),0x292d24,x,-.052,.193);
    detail(chest,new T.CylinderGeometry(.022,.022,.024,12),0x181813,x,.019,.193);
    detail(chest,new T.CylinderGeometry(.036,.038,.016,14),0x141712,x,-.112,.193);
    detail(chest,new T.CylinderGeometry(.032,.032,.003,14),0x547774,x,-.121,.193,.48);
  }
  detail(chest,new T.BoxGeometry(.103,.047,.04),0x21221e,0,-.036,.189);
}
