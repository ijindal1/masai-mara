import * as T from 'three';
import {attach,panel} from './textiles.js';
const {PI,cos,sin}=Math;
export const waistHeight=maker=>maker?1.022:1.105;
export function waist(maker,x,z){
  return waistHeight(maker)+(maker?.004:.011)*x-.005*z;
}
const cache=new Map();
const leather=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.73});
const brass=new T.MeshStandardMaterial({color:0xb98a48,metalness:.36,roughness:.41});
const catchBox=new T.BoxGeometry(1,1,1);

function cut(maker){
  const edge=maker?
    [[-14,0,0x151e28],[-12,2,0x27182b],[-9,3,0xd05f2a],[-7,3,0xf7bc3d],
      [6,3,0x9f301e],[8,3,0xf4c14d],[10,2,0x161d2c],[13,0,0x161d2c],[12,-21,0x663214],[5,-24,0x522617]]:
    [[-24,-5,0x241819],[-23,1,0x241819],[-21,3,0x75412a],[-19,4,0x351e19],
      [-17,4,0xc68947],[-15,4,0x48251a],[-12,4,0x523222],[-11,5,0xefe1b1],
      [11,5,0xefe1b1],[12,4,0x482715],[15,4,0x331811],[17,4,0xb37b40],
      [19,4,0x351e19],[21,3,0x75412a],[23,1,0x1f110e],[24,-5,0x241819],[22,-28,0x372219]];
  const n=maker?96:288,g=panel(n,edge.length-1);
  const {position,color}=g.attributes,tint=new T.Color();
  const beads=[0x17344e,0x1e6ca3,0xf1e2bf,0xd78218,0xd83218,0xa3241d,0xd83218,0xd78218,
    0xf1e2bf,0x21334a,0x137b7e,0x137b7e];
  for(let i=0;i<=n;i++){
    const theta=i*2*PI/n,x=sin(theta),z=cos(theta);
    for(const [j,[offset,depth,c]] of edge.entries()){
      const k=j*(n+1)+i;
      const raised=!maker&&(j===7||j===8);
      const d=.001*depth+(raised&&i%2?.001:0);
      position.setXYZ(k,x*((maker?.148:.186)+d),waist(maker,x,z)+offset*.001,
        (maker?.022:.02)+z*((maker?.11:.154)+d));
      tint.setHex(raised?beads[(i+(j===7?2:0))%beads.length]:c);
      tint.multiplyScalar(raised&&i%2?.82:1);
      color.setXYZ(k,tint.r,tint.g,tint.b);
    }
  }
  g.computeVertexNormals();return g;
}

export function belt(o){
  const maker=o.kind==='maker';
  if(!cache.has(maker))cache.set(maker,cut(maker));
  const bone=maker?'spine_01':'pelvis';
  const m=attach(o.bones[bone],cache.get(maker),leather,maker?'Skirt binding':'Beaded belt');
  m.position.copy(o.rest[bone]).negate();
  if(maker)return;
  const clasp=new T.Group();
  clasp.position.set(-.052,waist(false,-.27,.95),.174);
  clasp.rotation.set(0,-.24,.057,'YXZ');m.add(clasp);
  for(const [x,y,w,h] of [[0,-.019,.054,.005],[0,.019,.054,.005],[-.026,0,.005,.038],
    [.026,0,.005,.038],[-.006,0,.045,.004]]){
    const bar=attach(clasp,catchBox,brass,'Brass buckle');
    bar.position.set(x,y,.001);bar.scale.set(w,h,.005);
  }
}
