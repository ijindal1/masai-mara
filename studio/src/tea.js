import * as T from 'three';
const {sin,PI,max,sqrt}=Math;
const {clamp,smoothstep}=T.MathUtils;
const V=(...args)=>new T.Vector3(...args),Q=()=>new T.Quaternion();
const axis=V(),line=V(),pole=V(),origin=V(),hand=V(),bend=V(),palm=V(),thumb=V();
const q=Q(),fore=Q(),trunk=Q(),wrist=Q();
const frame=new T.Matrix4();
const digits=[
  ['thumb',[-.55,.2,1],[-.16,.14,1],[.09,-.21,1]],
  ['index',[-.68,-.52,.075],[-.42,-.08,-1],[.63,-.01,-.74]],
  ['middle',[-.72,-.16,.09],[-.26,-.03,-1],[.68,-.02,-.54]],
  ['ring',[-.78,.06,.12],[-.29,.04,-1],[.66,.02,-.47]],
  ['pinky',[-.73,.055,.37],[-.52,.12,-1],[.59,.23,-.87]]
].map(([d,...v])=>[d,...v.map(x=>V(...x).normalize())]);
const first=Q(),joint=Q(),dir=V();
function finger(hinge,segment,bearing,before){
  const local=dir.copy(segment).normalize().applyQuaternion(wrist);
  joint.setFromUnitVectors(local,bearing).multiply(wrist);
  hinge.quaternion.copy(before).invert().multiply(joint);
  first.copy(joint);
}

export function enamel(parent,blue){
  const root=new T.Group();
  parent.add(root);
  function make(geo,c,x=0,y=0,z=0){
    const m=new T.Mesh(geo,new T.MeshStandardMaterial({color:c,side:T.DoubleSide,roughness:.31}));
    m.position.set(x,y,z);
    m.castShadow=m.receiveShadow=true;
    root.add(m);return m;
  }
  const ivory=0xfff1d4,rim=blue?0x203456:0x584434;
  const profile=[[0,0],[.036,0],[.04,.004],[.044,.091],[.044,.096],[.041,.096],[.038,.008],[0,.008]];
  make(new T.LatheGeometry(profile.map(row=>new T.Vector2(...row)),48),ivory);
  make(new T.TorusGeometry(.043,.0027,8,54),rim,0,.095).rotation.x=PI/2;
  const tea=make(new T.CylinderGeometry(.0406,.038,.005,42),0x914625,0,.069);
  tea.material.roughness=.14;
  const curve=new T.CatmullRomCurve3([[.041,.079,0],[.065,.079,0],[.079,.066,0],[.074,.03,0],[.042,.017,0]].map(p=>V(...p)));
  make(new T.TubeGeometry(curve,24,.0056,9,false),ivory);
  return {root,tea};
}

// Curl a hand around the side of the mug. All transforms are in character
// coordinates, with the eyes, mug and shoulder on the same metre scale.
export function hold(o,mug){
  const {group,bones:b}=o;
  const shoulder=b.upperarm_l,elbow=b.lowerarm_l,grasp=b.hand_l;
  const a=elbow.position.length(),f=grasp.position.length();
  origin.copy(shoulder.position);
  for(let p=shoulder.parent;p!==group;p=p.parent)origin.applyQuaternion(p.quaternion).add(p.position);
  // The heel of the hand sits outboard of the handle, behind the knuckles.
  hand.set(.093,.054,-.086).applyQuaternion(mug.quaternion).add(mug.position);
  line.subVectors(hand,origin);
  const length=clamp(line.length(),Math.abs(a-f)+.001,a+f-.00002);
  line.normalize();
  const h=(length*length+a*a-f*f)/(2*length);
  pole.set(.82,-1,-.31).addScaledVector(line,-pole.dot(line)).normalize();
  bend.copy(line).multiplyScalar(h).addScaledVector(pole,sqrt(max(0,a*a-h*h)));
  trunk.copy(b.spine_01.quaternion).multiply(b.spine_03.quaternion);
  q.setFromUnitVectors(axis.copy(elbow.position).normalize(),bend.normalize());
  shoulder.quaternion.copy(trunk).invert().multiply(q);
  fore.setFromUnitVectors(axis.copy(grasp.position).normalize(),line.multiplyScalar(length).addScaledVector(bend,-a).normalize());
  elbow.quaternion.copy(q).invert().multiply(fore);
  palm.copy(b.middle_01_l.position).normalize();
  thumb.subVectors(b.index_01_l.position,b.pinky_01_l.position);
  thumb.addScaledVector(palm,-thumb.dot(palm)).normalize();
  frame.makeBasis(axis.crossVectors(thumb,palm).normalize(),thumb,palm);
  wrist.setFromRotationMatrix(frame).invert();
  grasp.quaternion.copy(fore).invert().multiply(mug.quaternion).multiply(wrist);
  // Pose each phalanx against the handle in the cup's coordinates. The
  // palm faces inwards. Curling about one shared bone axis would instead
  // send the fingertips above the rim on the first-person mesh.
  for(const digit of digits){
    const [name,bend1,bend2,bend3]=digit;
    const one=b[name+'_01_l'],two=b[name+'_02_l'],three=b[name+'_03_l'];
    finger(one,two.position,bend1,wrist);
    finger(two,three.position,bend2,first);
    finger(three,three.position,bend3,first);
  }

}
function lift(cup,x,y,z,tip,sip,o){
  cup.root.position.set(x,y-o.group.position.y,z);
  cup.root.rotation.set(-tip,.03,0,'YXZ');
  cup.tea.position.y=.07-.016*sip;
  cup.tea.rotation.x=tip;
  hold(o,cup.root);
}

export function shareTea(guide,visitor,seat,crop,pose,align){
  const guest=enamel(visitor.group,true),host=enamel(guide.group,false);
  Object.assign(visitor,{id:'',mode:'sofa',turn:0,seed:4.31,scale:1,y:0,motion:0,wave:0,reach:0,offer:0});
  seat.add(visitor.group);
  crop(visitor);guest.root.visible=true;
  visitor.group.position.z=.108;
  visitor.group.rotation.y=PI;
  const identity=Q(),joint=Q();
  let start=-99;
  function begin(t){start=t}
  function update(t,dt,active){
    visitor.group.visible=active;
    if(!active){start=-99;host.root.visible=false;return}
    const n=t-start;
    const liftMine=smoothstep(n,.41,1.86)*(1-smoothstep(n,4.68,6.39));
    const taste=smoothstep(n,2.46,3.41)*(1-smoothstep(n,3.85,4.61));
    const cheers=smoothstep(n,.21,1.51)*(1-smoothstep(n,3.47,5.18));
    const sip=smoothstep(n,1.74,2.4)*(1-smoothstep(n,2.85,3.39));
    host.root.visible=true;
    guide.bones.head.rotation.x-=.093*sip;
    const cupY=.662+.247*cheers+.181*sip;
    const cupZ=.349-.022*cheers-.108*sip;
    lift(host,.174-.081*cheers-.071*sip,cupY,cupZ,.36*sip,smoothstep(n,2.3,2.73),guide);
    pose(visitor,t,0,0,null,0,dt);
    // Legs folded on the blanket with the knees turned out.
    const b=visitor.bones;
    for(const s of [1,-1]){
      const side=s===1?'_l':'_r',hip=b['thigh'+side],knee=b['calf'+side],foot=b['foot'+side];
      joint.copy(align(hip,knee,identity,.69*s,.064,1));
      joint.copy(align(knee,foot,joint,-s,s>0?-.11:-.13,s>0?.33:.09));
      foot.quaternion.copy(joint).invert();foot.rotateZ(-s*1.42);
    }
    const rock=.007*sin(2.81*t);
    lift(guest,.235-.319*liftMine-.012*taste,.094+.492*liftMine+.028*taste+rock,.214+.233*liftMine-.099*taste,
      .353*taste,smoothstep(n,3.2,3.81),visitor);
  }
  return {begin,update};
}
