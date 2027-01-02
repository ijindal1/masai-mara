// Two original Maasai guides. The wrap is carried over the left shoulder,
// leaving the right arm free to gesture. Measurements are local to each rig.
import * as T from 'three';
import {fieldGlasses} from './field-gear.js';
import {palmFrame,reachFor,curlFingers} from './handwork.js';

const {PI,sin,cos}=Math;
const V=(...v)=>new T.Vector3(...v);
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
const grip=[
  ['index',[-.259,-.076,1],[-.96,-.08,.54],[-.94,-.092,-.47]],
  ['middle',[-.313,-.015,1],[-.91,.038,.47],[-.98,.022,-.4]],
  ['ring',[-.282,-.128,1],[-.95,-.06,.56],[-.996,.055,-.24]],
  ['pinky',[-.19,-.22,1],[-.71,-.091,.77],[-.84,-.18,.143]],
  ['thumb',[-.94,.16,.27],[-.86,-.03,.48],[-.65,-.07,.772]]
];
export function fieldKit(o,detail){
  const {bones:b,kind}=o,chest=b.spine_03,axis=b.hand_r.position.clone().normalize();
  for(let i=0;i<3;i++)
    band(b.lowerarm_r,(kind==='maker'?.032:.036)+i*.001,axis,b.hand_r.position.clone().addScaledVector(axis,-.024-i*.0062),i);
  if(kind!=='driver'||o.extra)return;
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

  }
  if(o.inCabin)return;
  fieldGlasses(chest);
  const barrel=V(),aim=V(),top=V(),handle=V(.041,0,.102),pole=V(-.78,-1,-.86);
  o.holdGlasses=()=>{
    // The right hand steadies one barrel as she talks beside the jeep.
    // Track the actual chest transform, including her breathing and turn.
    barrel.set(-.043,-.052,.193);
    aim.set(.738,.09,.684);top.set(.05,1,-.071);
    for(let joint=chest;joint!==o.group;joint=joint.parent){
      barrel.applyQuaternion(joint.quaternion).add(joint.position);
      aim.applyQuaternion(joint.quaternion);top.applyQuaternion(joint.quaternion);
    }
    palmFrame(o,-1,aim,top);
    reachFor(o,-1,barrel,handle,pole,1);
    curlFingers(o,-1,grip,1);
  };
}
