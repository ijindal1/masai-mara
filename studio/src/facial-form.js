// Millimetre adjustments in the rest frame of the head. Keep the mouth,
// teeth, lash lines and eyes in the same continuous deformation field.
import * as T from 'three';
const {abs,exp}=Math;
const {smoothstep}=T.MathUtils;
const features={
  // Cheek width, jaw width and length, cheek relief, bridge width and
  // projection, mouth width and height at corners, eye spacing, brow.
  driver:[1.02,-3.7,1.1,2.34,-1.32,-1.65,.017,1.62,.91,1.2],
  ranger:[1.38,2.73,.37,1.13,1.46,.76,.048,.638,-1.05,-.63],
  desk:[3.08,1.84,-1.48,3.24,.31,-1.34,.077,2.06,.33,2.31],
  maker:[2.91,-1.15,2.32,2.42,1.23,-.16,.087,.56,1.15,-1.37],
  host:[2.12,.37,-1.47,2.57,.87,-1.55,.027,2.33,1.16,1.73],
  guide:[1.43,3.16,.68,1.17,1.39,1.45,.079,.72,-.71,-1.13],
  naturalist:[3.78,-3.16,3.41,3.11,.72,1.41,.077,.93,-1.29,-.73],
  server:[-1.13,-2.42,-2.21,2.54,-.73,-.82,.057,2.49,.09,.67]
};
const falloff=x=>exp(-x*x);
export function facialForm(g,kind,type,head){
  if(!features[kind]||!['skin','eyes','brow','lash','teeth','tongue'].includes(type))return;
  const [width,jaw,length,cheek,nose,bridge,lip,lift,gap,brow]=features[kind];
  const lower=['naturalist','guide','host','server'].includes(kind);
  const form=(x,y,z,target)=>{
    if(lower)y=y*.865+12.64;
    const side=abs(x);
    const cover=smoothstep(z,11,49)*(1-smoothstep(side,61,78))*(1-smoothstep(y,78,98));
    const middle=falloff((y-23)/25)*falloff((side-47)/18);
    const low=falloff((y+28)/24)*smoothstep(side,21,57);
    const chin=(1-smoothstep(y,-45,-21))*smoothstep(y,-76,-61);
    const face=smoothstep(z,51,79);
    const base=face*falloff((y-15)/17)*falloff(x/21);
    const lipPlane=face*falloff((y+13)/15);
    const lips=lipPlane*(1-smoothstep(side,23,51));
    const corner=smoothstep(side,4,23)*lips;
    const eye=face*falloff((y-46)/21)*smoothstep(side,3,19)*(1-smoothstep(side,43,66));
    const arch=falloff((y-69)/13)*smoothstep(side,3,22)*(1-smoothstep(side,46,65));
    const shift=(x<0?-1:1)*cover;
    const dx=shift*(width*middle+jaw*low+gap*eye)+cover*(x*lip*lips+x*nose*.102*base);
    const dy=cover*(corner*lift+.48*middle+brow*arch-length*chin-.148*eye+.31*eye*(x/38));
    const dz=cover*(cheek*middle+bridge*base-.831*lipPlane-.96*eye+.637*arch+1.36*chin);
    return target.set(dx,dy,dz);
  };
  const p=g.attributes.position,n=g.attributes.normal;
  const d=new T.Vector3(),da=new T.Vector3(),db=new T.Vector3(),dc=new T.Vector3();
  const map=new T.Matrix3(),temp=new T.Vector3(),h=.37;
  for(let i=0;i<p.count;i++){
    const x=(p.getX(i)-head[0])*1000,y=(p.getY(i)-head[1])*1000,z=(p.getZ(i)-head[2])*1000;
    if(z<10||y< -107||y>103||abs(x)>80)continue;
    form(x,y,z,d);
    p.setXYZ(i,p.getX(i)+d.x*.001,p.getY(i)+d.y*.001,p.getZ(i)+d.z*.001);
    // Transport the normal and expression differentials consistently.
    form(x+h,y,z,da).sub(d).multiplyScalar(1/h);
    form(x,y+h,z,db).sub(d).multiplyScalar(1/h);
    form(x,y,z+h,dc).sub(d).multiplyScalar(1/h);
    map.set(1+da.x,db.x,dc.x,da.y,1+db.y,dc.y,da.z,db.z,1+dc.z);
    for(const delta of g.morphAttributes.position||[]){
      temp.fromBufferAttribute(delta,i).applyMatrix3(map);
      delta.setXYZ(i,temp.x,temp.y,temp.z);
    }
    temp.fromBufferAttribute(n,i).applyMatrix3(map.invert().transpose()).normalize();
    n.setXYZ(i,temp.x,temp.y,temp.z);
  }
}
