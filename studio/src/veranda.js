// Service on the veranda. The same glass sits on the tray, comes up
// in the visitor's hand and goes back down. All dimensions are metres.
import * as T from 'three';
import {reach,wrapFingers} from './room-key.js';
const {sin,cos,PI,atan2,hypot}=Math;
const {smoothstep,lerp}=T.MathUtils;
const V=(...v)=>new T.Vector3(...v);
const q=new T.Quaternion(),up=V(0,1,0),p=V(),front=V(),side=V(),elbow=V();
const material=(color,extra)=>new T.MeshStandardMaterial({color,roughness:.34,...extra});
const wood=material(0x99613b,{vertexColors:true,roughness:.51});
const rind=material(0x638038),membrane=material(0xf7f4c2),flesh=material(0xdfe683);
const brass=material(0xe4aa63,{metalness:.6});
const liquid=material(0xe17108,{vertexColors:true,roughness:.17});
const crystal=material(0xedfff7,{transparent:true,depthWrite:false,opacity:.106,roughness:.15});
const edge=material(0xd6ebe8,{transparent:true,depthWrite:false,opacity:.38,roughness:.135});
const beads=material(0xffedc8,{transparent:true,depthWrite:false,opacity:.49,roughness:.07});
const shadow=new T.MeshBasicMaterial({color:0x1a0e04,transparent:true,opacity:.29,depthWrite:false});
const lathe=(points,n=48)=>new T.LatheGeometry(points.map(([x,y])=>new T.Vector2(x*.001,y*.001)),n);
function attach(parent,geometry,mat,x=0,y=0,z=0){
  const m=new T.Mesh(geometry,mat);
  parent.add(m);m.position.set(x,y,z);
  m.castShadow=!mat.transparent;m.receiveShadow=true;
  return m;
}
function colours(g,fn){
  const p=g.attributes.position,rgb=[];
  for(let i=0;i<p.count;i++)rgb.push(...fn(p.getX(i),p.getY(i),p.getZ(i)));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  return g;
}
// Turned, oiled serving tray, fine brass inlay, shallow rolled edge.
const bowl=colours(lathe([[0,-12],[137,-12],[158,-11],[174,-7],[184,0],[190,14],
  [190,24],[188,26],[184,26],[181,22],[179,14],[174,6],[167,2],[152,0],
  ...Array.from({length:31},(_,i)=>[145-i*145/30,0])],76),(x,y,z)=>{
  const r=hypot(x,z),cut=sin(153*z+9*x+.099*sin(90*x)+3*sin(28*z+23*x));
  const tone=(.73+.12*sin(99*z+8*x)+.115*cut+.044*sin(11*cut))*
    (1+.31*smoothstep(y,.002,.024)-.48*smoothstep(r,.149,.176)*(1-smoothstep(y,.002,.017)));
  return [tone,tone*.92,tone*.91];
});
const trim=lathe([[189.9,15],[190.4,15.5],[190.4,17.5],[189.9,18]],76);
const shell=lathe([[0,0],[31,0],[33,2],[33,4],[38,133],[38,135],[36.4,135],[36.4,133],[31.1,8],[0,8]]);
const rim=lathe([[37.9,133],[38.15,134.4],[37.8,135.2],[36.6,135.2],[36.15,134.3],[36.4,133]]);
const base=lathe([[28,.5],[32,0],[33.2,2.3],[33.2,4.3],[32.6,7.5],[31.2,8.5],[27,7.5]]);
const pulp=colours(lathe([[0,8],[30,8],[31,9],[34.9,101],[35,105],[34.8,106],[33.9,105],[31,104],[0,104]]),
 (x,y,z)=>[.762+.63*smoothstep(y,.009,.1),.617+.783*smoothstep(y,.032,.103),.25+.65*smoothstep(y,.044,.105)]);
const limeSkin=new T.CylinderGeometry(.0225,.0225,.0053,36);
const limePith=new T.CylinderGeometry(.0209,.0209,.00562,36);
const segments=new T.CylinderGeometry(.01967,.01967,.00578,32);
const vein=new T.BoxGeometry(.0013,.00593,.039);
const foot=new T.CircleGeometry(.0375,46);
const drop=new T.SphereGeometry(1,6,4);
function tumbler(parent,x,z,near){
  const glass=new T.Group();glass.position.set(x,0,z);parent.add(glass);
  const ring=attach(parent,foot,shadow,x,.0006,z);ring.rotation.x=-PI/2;
  attach(glass,shell,crystal);
  attach(glass,base,edge);attach(glass,rim,edge);
  const drink=attach(glass,near?pulp.clone():pulp,liquid);
  const wedge=new T.Group();glass.add(wedge);
  wedge.position.set(-.022,.133,.029);wedge.rotation.set(-.31,.42,-.44);
  attach(wedge,limeSkin,rind);attach(wedge,limePith,membrane);attach(wedge,segments,flesh);
  for(let i=0;i<5;i++)attach(wedge,vein,membrane).rotation.y=i*PI/5;
  if(!near)return;
  const points=new T.InstancedMesh(drop,beads,142),pin=new T.Object3D();
  for(let i=0;i<points.count;i++){
    const a=i*5.748,h=.017+.083*(.5+.5*sin(1.73*i+2*sin(11*i))),r=.033+.005*h/.135;
    const d=.00029+.00087*(.5+.5*cos(i*4.23))**6;
    pin.position.set(r*cos(a),h,r*sin(a));
    pin.scale.set(d,d*(1+.49*sin(i*.29)),d);pin.updateMatrix();points.setMatrixAt(i,pin.matrix);
  }
  glass.add(points);
  // Keep the free surface horizontal while the glass tips. Only the
  // meniscus and its top ring move, leaving the weighted foot alone.
  const src=pulp.attributes.position,dst=drink.geometry.attributes.position;
  function tip(angle,sip){
    for(let i=0;i<src.count;i++){
      const y=src.getY(i);
      if(y<.1)continue;
      const h=y-.029*sip+src.getZ(i)*Math.tan(angle);
      const ratio=(31+40*(h-.008))/(31+40*(y-.008));
      dst.setXYZ(i,src.getX(i)*ratio,h,src.getZ(i)*ratio);
    }
    dst.needsUpdate=true;
    drink.geometry.computeVertexNormals();
  }
  return {glass,ring,tip,home:glass.position.clone()};
}
export function servingTray(o){
  const tray=o.tray=new T.Group();
  o.group.add(tray);tray.name='Welcome tray';
  attach(tray,bowl,wood);
  attach(tray,trim,brass);
  o.drink=tumbler(tray,.075,.052,true);
  tumbler(tray,-.068,-.027,false);
}
const flat=[-.171,-.143,-.08,-.072];
export function carry(o,t,w,dt){
  const {group,tray}=o;
  const accepting=o.id==='drinks'&&w?.moment==='welcome';
  const offered=o.id==='drinks'&&(w?.speaker==='drinks'||accepting&&(w.momentTime<1.58||w.momentTime>3.12&&w.momentTime<4.71));
  o.presenting=lerp(o.presenting||0,+offered,1-Math.exp(-dt*4.6));
  const lift=o.presenting,breath=sin(t*1.52+o.seed);
  tray.position.set(.007*sin(t+o.seed),1.062+.078*lift+.005*breath,.368+.118*lift);
  const empty=accepting;
  o.drink.glass.visible=!empty;
  o.drink.ring.visible=!empty;
  for(const s of [-1,1]){
    p.set(s*.195,o.kind==='server'?-.039:-.035,-.077).add(tray.position);
    p.multiplyScalar(group.scale.y).applyQuaternion(group.quaternion).add(group.position);
    front.set(-s*.714,-.029,1).applyQuaternion(group.quaternion);
    side.set(s,.06,.714).applyQuaternion(group.quaternion);
    reach(o,s>0?'l':'r',p,front,side,1,1,flat,elbow.set(s*.55,-1,-.27));
  }
}

const around=[
  ['thumb',[-.986,.185,.185],[-.987,.125,.034],[-.89,.14,-.43]],
  ['index',[-.68,-.1,-.74],[-.95,-.04,-.28],[-.98,.025,.05]],
  ['middle',[-.722,-.034,-.668],[-.94,-.02,-.25],[-.98,.023,.22]],
  ['ring',[-.61,.01,-.81],[-.96,.043,-.25],[-.98,.076,.183]],
  ['pinky',[-.643,.06,-.77],[-.812,.086,-.592],[-.95,.101,-.28]]
].map(([name,...path])=>[name,...path.map(d=>V(...d).normalize())]);
const folded=[.43,.58,.65,.75];
const here=V(),there=V(),toward=V(),tipAxis=V(1,0,0),turn=new T.Quaternion(),rotate=new T.Quaternion();
export function serve(camp,faith,visitor,pose){
  const tray=faith.tray,{home,glass,ring,tip}=faith.drink;
  const {group}=visitor;
  const rest=glass.quaternion.clone();
  let sharing=false;
  return (w,t,dt,night)=>{
    const taking=w?.moment==='welcome';
    if(!taking){
      if(sharing){
        tray.add(glass);
        glass.position.copy(home);glass.rotation.set(0,0,0);glass.scale.setScalar(1);
        glass.visible=ring.visible=true;
        tip(0,1);sharing=false;
      }
      return;
    }
    if(!sharing){camp.add(glass);sharing=true}
    const s=w.momentTime;
    const grip=smoothstep(s,.12,.74)*(1-smoothstep(s,4.15,4.72));
    const lift=smoothstep(s,.73,1.69)*(1-smoothstep(s,3.12,4.14));
    const sip=smoothstep(s,1.77,2.54)*(1-smoothstep(s,2.71,3.48));
    const offered=faith.group;
    const angle=atan2(offered.position.x-w.x,offered.position.z-w.z);
    q.setFromAxisAngle(up,angle);
    const tilt=sip*.449;
    // Keep the guest in the camp frame so looking away never takes
    // the glass off its route. The rim tilts towards the guest.
    here.copy(home).add(tray.position).multiplyScalar(offered.scale.y)
      .applyQuaternion(offered.quaternion).add(offered.position);
    there.set(-.078+.052*sip,-.346+.122*sip,.376-.208*sip).applyQuaternion(q);
    there.x+=w.x;there.y+=w.y;there.z+=w.z;
    glass.visible=true;
    glass.scale.setScalar(offered.scale.y);
    glass.position.lerpVectors(here,there,lift);
    glass.position.y+=.086*sin(lift*PI);
    turn.copy(q).multiply(rotate.setFromAxisAngle(tipAxis,-tilt));
    glass.quaternion.copy(turn).multiply(rest.setFromAxisAngle(up,PI));
    tip(tilt,smoothstep(s,2.33,2.76));
    ring.visible=lift<.24;
    if(grip<=0)return;
    group.visible=true;
    group.rotation.set(0,angle,0);
    const lean=(1-lift)*grip;
    group.position.set(-.043*lean,0,.195*lean-.061).applyQuaternion(q);
    group.position.x+=w.x;group.position.z+=w.z;
    visitor.y=w.y-1.657-.077*lean;
    pose(visitor,t,w.x,w.z,null,night,dt);
    visitor.bones.spine_01.rotation.x=.24*lean;
    // Thumb above, wrist under the bottom half of the tumbler.
    toward.set(-.074-.203*(1-grip),.056-.32*(1-grip),-.084-.216*(1-grip));
    toward.applyQuaternion(turn).add(glass.position);
    front.set(.147,.013,1).applyQuaternion(turn);
    side.set(.091,1,-.12).applyQuaternion(turn);
    reach(visitor,'r',toward,front,side,1,grip,folded,elbow.set(-.62,-1,-.49));
    wrapFingers(visitor,glass.quaternion,around,grip);
  };
}
