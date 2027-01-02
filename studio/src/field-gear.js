import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const {sin,cos,PI,pow}=Math;

// Batch the hardware by the bone it rides on. Units are metres in the
// bind pose of the local cast. The radio moves with the pocket, the
// crown and its rolled brim follow the skin just above the brows.
function fitting(){
  const group=[];
  function add(g,tint,x=0,y=0,z=0,rx=0,ry=0,rz=0){
    const col=new T.Color(tint),n=g.attributes.position.count;
    if(!g.attributes.color){
      const arr=new T.BufferAttribute(new Float32Array(3*n),3);
      for(let i=0;i<n;i++)arr.setXYZ(i,col.r,col.g,col.b);
      g.setAttribute('color',arr);
    }
    g.rotateZ(rz);g.rotateX(rx);g.rotateY(ry);g.translate(x,y,z);
    g.deleteAttribute('uv');group.push(g.index?g.toNonIndexed():g);
  }
  function build(parent,label){
    const geo=mergeGeometries(group);
    const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({
      vertexColors:true,roughness:.724,side:T.DoubleSide
    }));
    mesh.castShadow=mesh.receiveShadow=true;mesh.name=label;parent.add(mesh);
    return mesh;
  }
  function box(tint,x,y,z,w,h,d,b=.0012,a=0){
    add(new RoundedBoxGeometry(w,h,d,1,b),tint,x,y,z,0,0,a);
  }
  return {add,build,box};
}

export function bushHat(head){
  const {add,build}=fitting();
  const shade=0x4c4d33,edge=0x757253,faded=0x686944,main=0x555838;
  // The crown opens at the foot. The front and sides of the brim curl
  // independently. A shallow pinch runs down each side at the front.
  const curve=[
    [.128,.158,.074,shade],[.148,.175,.071,0x40432a],[.152,.179,.072,edge],
    [.152,.179,.074,edge],[.15,.177,.075,0x4c482f],[.144,.173,.075,faded],
    [.14,.169,.075,main],[.135,.163,.075,faded],[.116,.136,.076,faded],
    [.102,.118,.078,shade],[.099,.116,.079,0x2e2d20],[.105,.119,.08,0x494634],
    [.106,.12,.083,0x373727],[.104,.12,.093,0x30301f],[.103,.119,.102,0x43402c],
    [.103,.119,.105,0x686244],[.1,.117,.105,shade],[.098,.115,.114,main],
    [.096,.111,.124,0x666648],[.093,.108,.134,faded],[.089,.107,.144,main],
    [.085,.102,.153,faded],[.077,.099,.159,faded],[.069,.094,.161,edge],
    [.054,.084,.158,faded],[.041,.071,.148,main],[.028,.053,.144,shade],
    [.019,.035,.141,shade],[.013,.02,.141,shade],[0,0,.142,shade]
  ];
  const vertices=[],index=[],colour=[];
  const n=72;
  for(let j=0;j<curve.length;j++)for(let i=0;i<n;i++){
    const [w,d,y,tint]=curve[j],a=i*PI*2/n,c=cos(a),s=sin(a);
    const up=j>=16?Math.min(1,(j-16)/6):0;
    const brim=j<9?Math.min(1,(w-.108)*23):0;
    const pinch=1-up*.184*pow(Math.max(0,cos(2.4*(Math.abs(Math.atan2(s,c))-.73))),6);
    const fold=.0021*sin(7*a+.48*j)+.0016*sin(12*a-.53*j);
    const k=(1.+.109*brim*s*s)*pinch;
    const rim=brim*(.011*sin(2*a-.62)-.005*c+.005*cos(3*a)+.004*sin(a*5+.54));
    vertices.push(s*(w+.0017*sin(2*a-.23)+.63*up*fold)*k,
      y+rim+fold*up-.0036*c+.0032*s,.012+c*(d+up*fold));
    const grain=.961+.038*cos(6.4*j)+.05*sin(7*a-.33*j)+.056*sin(j*9.3+23*a);
    colour.push(...new T.Color(tint).multiplyScalar(grain).toArray());
    if(j){
      const p=j*n+i,q=j*n+(i+1)%n;
      index.push(p-n,q-n,p,p,q-n,q);
    }
  }
  const shape=new T.BufferGeometry();
  shape.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  shape.setAttribute('color',new T.Float32BufferAttribute(colour,3));
  shape.setIndex(index);shape.computeVertexNormals();
  add(shape,shade);
  // Twin eyelets, a bronze stud on the band and the small sewn overlap.
  for(const s of [-1,1])for(const z of [-.027,.002]){
    const x=s*.0965,y=.122+.007*s;
    add(new T.TorusGeometry(.0044,.001,5,12),0xa18e51,x,y,z,0,PI/2);
    add(new T.CylinderGeometry(.0035,.0035,.001,10),0x211b13,x,y,z,0,0,PI/2);
  }
  add(new T.CylinderGeometry(.012,.011,.003,18),0xa58843,0,.09,.132,PI/2);
  add(new T.TorusGeometry(.0098,.001,6,22),0xd6b75e,0,.09,.1337);
  add(new T.OctahedronGeometry(.006),0x675434,0,.09,.134);
  const cap=build(head,'Field hat');
  // Tip the front lip above the eyeline while keeping the back of
  // the crown seated, even on the deepest nod in a conversation.
  cap.rotation.x=-.117;
  cap.position.set(0,.011,.006);
}

export function twoWay(chest,x,y,z){
  const {add,box,build}=fitting();
  box(0x242621,0,0,0,.062,.108,.036,.007);
  box(0x101512,0,-.035,.002,.063,.04,.036,.004);
  box(0x343a34,0,.011,.015,.053,.071,.012,.004);
  box(0x2f3127,0,-.015,-.02,.046,.129,.022,.003);
  box(0x484934,-.001,.038,-.004,.061,.012,.029);
  for(let i=0;i<7;i++){
    box(0x151713,0,.032-.005*i,.021,.041,.003,.0022);
    box(0x55564b,0,.0335-.005*i,.021,.041,.001,.0014);
  }
  box(0x6d7567,0,-.012,.021,.038,.012,.002);
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)box(i===1&&j===0?0x947542:0x474541,(j-1)*.013,-.026-.008*i,.02,.01,.006,.003);
  box(0x4e4d41,-.032,.01,.001,.005,.027,.012);
  add(new T.CylinderGeometry(.007,.007,.018,10),0x151714,-.019,.057,-.004);
  add(new T.CylinderGeometry(.003,.005,.113,9),0x181916,-.023,.117,-.006,0,0,.078);
  add(new T.CylinderGeometry(.007,.008,.016,12),0x151713,.017,.058,-.004);
  add(new T.CylinderGeometry(.0025,.0025,.003,8),0xba6933,.002,.055,0);
  const unit=build(chest,'Shoulder radio');
  unit.position.set(x,y,z);
  unit.rotation.set(-.042,-.418,.039);
}

// Joined barrels, recessed glass and a ridged centre focus wheel. These
// ride on the chest only while the guide is on foot.
export function fieldGlasses(chest){
  const {add,box,build}=fitting();
  const metal=0x242827,rubber=0x171a18,rim=0x545548,green=0x373e33;
  const glass=0x243b42;
  const ring=(x,y,z,top,bottom,height,dye)=>
    add(new T.CylinderGeometry(top,bottom,height,28),dye,x,y,z);
  for(const s of [-1,1]){
    const x=.043*s,z=.193;
    ring(x,-.045,z,.028,.034,.103,green);
    ring(x,-.092,z,.034,.037,.027,rubber);
    ring(x,-.103,z,.037,.038,.006,metal);
    ring(x,-.109,z,.038,.038,.006,rubber);
    ring(x,-.113,z,.035,.035,.002,glass);
    ring(x,-.09,z,.035,.035,.002,rim);
    ring(x,-.015,z,.029,.03,.01,rubber);
    ring(x,.002,z,.025,.029,.014,metal);
    ring(x,.012,z,.022,.023,.014,rubber);
    ring(x,.021,z,.0227,.0227,.005,rim);
    ring(x,.025,z,.023,.023,.006,rubber);
    ring(x,.0287,z,.018,.018,.002,glass);
    for(let i=0;i<5;i++)ring(x,-.064+i*.006,z,.0328-i*.00036,.0328-i*.00036,.002,metal);
    box(metal,x+s*.022,-.001,z,.017,.012,.018);
    box(0x59452d,x,.009,z-.006,.015,.025,.012);
  }
  box(metal,0,-.026,.19,.061,.033,.04,.006);
  box(rubber,0,-.059,.188,.06,.014,.031,.004);
  ring(0,-.038,.192,.011,.011,.061,rim);
  ring(0,-.009,.2,.014,.014,.027,rubber);
  for(let i=0;i<20;i++){
    const a=2*PI*i/20;
    ring(.014*cos(a),-.008,.2+.014*sin(a),.001,.001,.023,0x49483e);
  }
  ring(0,.005,.2,.01,.01,.001,metal);
  return build(chest,'Field glasses');
}
