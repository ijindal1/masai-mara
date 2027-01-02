import * as T from 'three';
import {palette} from './bead-colours.js';
import {palmFrame,reachFor,curlFingers} from './handwork.js';
import {attach,panel} from './textiles.js';
const {PI,sin,cos}=Math,{smoothstep}=T.MathUtils;
const V=(...a)=>new T.Vector3(...a);
const pinch=[
  ['index',[-.46,.16,.92],[-.86,.061,.46],[-.69,-.18,-.76]],
  ['thumb',[-.87,.41,.31],[-.52,-.1,.91],[.12,-.27,.97]],
  ['middle',[-.44,-.1,.76],[-.91,.03,.25],[-.67,.05,-.71]],
  ['ring',[-.51,-.06,.61],[-.91,.09,.05],[-.62,.11,-.84]],
  ['pinky',[-.54,-.06,.62],[-.96,.145,-.09],[-.51,.18,-.93]]
];

// Sian is finishing a leather bag strap. The player's own loop stays on
// the table. The sample flexes away from her fingers as it hangs down.
function strap(parent){
  const n=37,g=panel(4,n),{position,color}=g.attributes;
  const leather=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.76});
  const back=attach(parent,g,leather,'Leather strap');
  const count=5*n,bead=new T.SphereGeometry(1,9,7);
  const rows=new T.InstancedMesh(bead,new T.MeshStandardMaterial({roughness:.35}),count);
  const matrix=new T.Matrix4(),tint=new T.Color();
  for(let j=0;j<=n;j++){
    for(let i=0;i<5;i++){
      const k=j*5+i;
      const shade=i===0||i===4?.091:.037;
      color.setXYZ(k,shade,shade*.46,shade*.26);
      if(j===n)continue;
      const band=(j+Math.abs(i-2))%12;
      const slot=[2,5,2,4,4,5,2,0,0,1,0,5][band];
      rows.setColorAt(k,tint.setHex(palette[slot][1]).multiplyScalar(.94+.09*sin(k*378.1)));
    }
  }
  rows.name='Seed beads';rows.castShadow=rows.receiveShadow=true;back.add(rows);
  g.boundingSphere=new T.Sphere(V(0,-.11,.06),.24);
  rows.boundingSphere=g.boundingSphere.clone();
  const wide=V(),down=V(),norm=V(),up=V(),centre=V(),beadAt=V(),scale=V(.0031,.00335,.003);
  // Preserve the length of the leather as it rounds onto the wood. The
  // extra length moves along the surface when she lowers her left hand.
  const bend=.029;
  function settle(floor,lift,t){
    const height=Math.max(.003,back.position.y-floor-.004);
    const tilt=Math.max(.183+.052*lift+.039*cos(3.7*t),Math.asin(Math.max(0,1-height/bend)));
    const a=cos(tilt),b=sin(tilt);
    const straight=Math.max(0,(height-bend*(1-b))/a);
    const twist=-.21+.116*lift+.063*cos(3.9*t);
    for(let j=0;j<=n;j++){
      const s=j*.00625,arc=Math.max(0,Math.min(PI/2-tilt,(s-straight)/bend));
      const fall=Math.min(straight,s),angle=tilt+arc;
      const z=fall*b+bend*(a-cos(angle))+Math.max(0,s-straight-arc*bend);
      const y=-fall*a-bend*(sin(angle)-b);
      centre.set(-.21*z-.007*sin(j/n*4.58),y,z);
      down.set(-.21*sin(angle),-cos(angle),sin(angle)).normalize();
      wide.set(cos(twist),0,-sin(twist));
      wide.addScaledVector(down,-wide.dot(down)).normalize();
      norm.crossVectors(down,wide).normalize();
      up.copy(down).negate();
      for(let i=0;i<5;i++){
        const k=j*5+i;
        beadAt.copy(centre).addScaledVector(wide,(i-2)*.009).addScaledVector(norm,-.003);
        position.setXYZ(k,beadAt.x,beadAt.y,beadAt.z);
        if(j===n)continue;
        beadAt.copy(centre).addScaledVector(wide,(i-2)*.00625);
        matrix.makeBasis(wide,up,norm).scale(scale).setPosition(beadAt);
        rows.setMatrixAt(k,matrix);
      }
    }
    position.needsUpdate=rows.instanceMatrix.needsUpdate=true;
    g.computeVertexNormals();
  }
  return {back,settle};
}

export function beadwork(o){
  const kit=new T.Group();o.group.add(kit);kit.visible=false;
  const {back:work,settle}=strap(kit);
  const thread=attach(kit,new T.CylinderGeometry(.00105,.00105,1,7,19,true),
    new T.MeshStandardMaterial({color:0xefd2a1,roughness:.82}),'Waxed thread');
  const needle=attach(kit,new T.CylinderGeometry(.00093,.00072,.051,8),
    new T.MeshStandardMaterial({color:0xdbd7c2,metalness:.32,roughness:.25}),'Needle');
  const left=V(),right=V(),facing=V(),thumb=V(),hold=V(),pole=V();
  const through=V(),pull=V(),up=V(0,1,0),side=V(),over=V();
  const p=thread.geometry.attributes.position;
  const original=p.clone();
  thread.frustumCulled=false;
  o.stitch=(t,sit)=>{
    const amount=smoothstep(sit,.39,.995);
    // The strap lies on the far side of the table until her fingers
    // reach it. Move the same mesh into the seated frame before lifting.
    const anchor=amount?o.group:o.sampleHome;
    kit.visible=!!anchor;
    if(!anchor){o.gazeX=o.gazeY=o.followDown=0;return}
    const pickup=amount?(o.pickup??1):0;
    if(anchor!==kit.parent)anchor.add(kit);
    if(!amount&&kit.userData.resting)return;
    kit.userData.resting=!amount;
    const table=amount?(o.tableHeight==null?1.12:(o.tableHeight-o.group.position.y)/o.scale):0;
    const phase=(t+.37*sin(t*.54))%3.58;
    const lift=pickup*smoothstep(phase,.56,1.48)*(1-smoothstep(phase,2.1,3.5));
    const slip=pickup*smoothstep(phase,.24,.63)*(1-smoothstep(phase,.65,.97));
    const bob=.008*sin(3.53*t)+.003*sin(8*t);
    const focus=o.working?.965-.59*smoothstep(sin(.94*t),.79,1):
      (1-.81*o.contact)*(.31+.69*smoothstep(cos(1.77*t),-.74,.13));
    const glance=amount*(1-pickup*(1-focus));
    const raised=.026*(1-glance);
    left.set(.044+.018*lift+pickup*.004*cos(4.7*t),
      T.MathUtils.lerp(table+.017,1.28+bob+raised-.016*lift,pickup),.413+pickup*.008*cos(t*2));
    right.set(left.x-.071-.146*lift+.027*slip,left.y+.007+.074*lift-.013*slip,
      left.z+.011-.054*lift-.01*slip);
    if(amount)for(const s of [1,-1]){
      const pulling=s<0?lift:0;
      facing.set(-s*(.87-.23*pulling),-.14+.27*pulling,.575+.21*pulling);
      thumb.set(.026*s,1,-.26+.17*slip);
      palmFrame(o,s,facing,thumb);
      hold.set(-.05*s,.029,.109);
      pole.set(s*.71,-1,-.33);
      reachFor(o,s,s>0?left:right,hold,pole,amount);
      curlFingers(o,s,pinch,amount);
    }
    work.position.copy(left);
    settle(table,lift,t*pickup);
    through.set(-.011,-.007,.004).add(left);
    pull.subVectors(right,through);
    needle.position.copy(right).addScaledVector(side.copy(pull).normalize(),-.012);
    needle.quaternion.setFromUnitVectors(up,side);
    side.crossVectors(pull,up).normalize();over.crossVectors(side,pull).normalize();
    for(let i=0;i<p.count;i++){
      const f=original.getY(i)+.5,a=original.getX(i),b=original.getZ(i);
      const slack=(1-lift)*sin(PI*f)*(.005+pickup*(.022+.005*sin(t*5)));
      p.setXYZ(i,through.x+f*pull.x+side.x*a+over.x*b,
        through.y+f*pull.y+side.y*a+over.y*b-slack,through.z+f*pull.z+side.z*a+over.z*b+.27*slack);
    }
    p.needsUpdate=true;thread.geometry.computeVertexNormals();
    // Her eyes lead the head down to the row, then back to the visitor.
    o.bones.head.rotation.x+=.004*amount+.244*glance;
    o.bones.head.rotation.y*=1-.86*glance;
    o.bones.neck_01.rotation.x=.066*glance;
    o.followDown=glance;
    o.gazeX=(-.035-.049*lift)*glance;
    o.gazeY=-.193*glance;
  };
}
