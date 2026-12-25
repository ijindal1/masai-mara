// A lilac-breasted roller hunts from two exposed perches at the edge of
// the shade. Its path runs on the world clock whether a lens is up or not.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const {sin,cos,atan2,hypot,PI,max,min,floor}=Math;
const {smoothstep}=T.MathUtils;
const tau=2*PI;
const V=(...p)=>new T.Vector3(...p);
const midnight=0x173756,ink=0x161b20,sky=0x53beda,water=0x58cad2,smoke=0x575352;
const flight=0x2a53a0,throat=0xc582ab,ivory=0xf2dfc4,crown=0x90b5a9;
export function plumage(tone){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.81,side:T.DoubleSide,color:tone});
  m.customProgramCacheKey=()=> 'Roller · down';
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 featherPos;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nfeatherPos=position;');
    s.fragmentShader='varying vec3 featherPos;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float r=abs(featherPos.x)+.1*featherPos.y;
      vec2 flow=vec2(r*413.,featherPos.z*63.+r*143.);
      float plumes=fract(sin(dot(floor(flow),vec2(47.13,19.91)))*1584.37);
      float fade=1.-smoothstep(.0014,.006,length(fwidth(featherPos)));
      diffuseColor.rgb*=1.+(plumes-.5)*.44*fade;
    `);
  };
  return m;
}
export function layer(parent,mat){
  const pieces=[];
  function add(g,color){
    const a=g.attributes.position,b=new Float32Array(a.count*3);
    for(let i=0;i<a.count;i++){
      const tone=new T.Color(typeof color==='function'?color(a.getX(i),a.getY(i),a.getZ(i)):color);
      tone.toArray(b,i*3);
    }
    g.setAttribute('color',new T.BufferAttribute(b,3));
    pieces.push(g);
  }
  function oval(t,x,y,z,w,h,d,pitch=0,yaw=0,roll=0,n=14){
    const g=new T.SphereGeometry(1,n,n);
    g.scale(w,h,d);g.rotateX(pitch);g.rotateY(yaw);g.rotateZ(roll);g.translate(x,y,z);add(g,t);
  }
  function taper(t,a,b,from,to,n=7){
    const g=new T.CylinderGeometry(to,from,a.distanceTo(b),n,1);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize()));
    const c=a.clone().lerp(b,.5);g.translate(c.x,c.y,c.z);add(g,t);
  }
  function finish(){
    const obj=new T.Mesh(mergeGeometries(pieces),mat);obj.castShadow=obj.receiveShadow=true;
    parent.add(obj);
    for(const p of pieces)p.dispose();
    return obj;
  }
  return {oval,taper,add,finish};
}

function bird(parent){
  const root=new T.Group(),body=new T.Group(),head=new T.Group(),tail=new T.Group(),feet=new T.Group();
  root.name='Lilac-breasted roller';parent.add(root);root.add(body,feet);body.add(head,tail);
  body.position.y=.091;head.position.set(0,.061,.051);tail.position.set(0,-.022,-.066);
  const mat=plumage(0xffffff),trunk=layer(body,mat),face=layer(head,mat),stream=layer(tail,mat),legs=layer(feet,mat);
  const breast=(x,y,z)=>{
    const side=smoothstep(y-.52*z,.008,.024);
    const bib=smoothstep(z+y*.3+.0025*cos(260*x),.006,.047);
    return new T.Color(water).lerp(new T.Color(0xad718c),bib).lerp(new T.Color(0x886b46),side);
  };
  trunk.oval(breast,0,0,0,.045,.048,.094,-.39,0,0,22);
  trunk.oval((x,y,z)=>new T.Color(0x9193b4).lerp(new T.Color(throat),smoothstep(y+z,-.003,.091)),
    0,.023,.043,.0405,.0405,.048,-.59,0,0,20);
  face.oval((x,y,z)=>y>.008?crown:y<-.008?0xbd829a:0x9d6e64,0,0,0,.038,.037,.044,-.22,0,0,19);
  face.oval(0xd5c5aa,0,.015,.029,.033,.012,.016,-.37);
  face.taper(ink,V(0,.002,.031),V(0,.002,.074),.0107,.0022,11);
  face.taper(ink,V(0,.005,.067),V(0,-.004,.076),.0035,.0002);
  face.taper(0x332f2c,V(0,-.009,.032),V(0,-.001,.071),.0067,.0006);
  for(const s of [-1,1]){
    face.oval(0x5d443a,.031*s,.002,.011,.005,.009,.03,-.14,-.38*s);
    face.oval(ivory,.031*s,.011,.012,.004,.003,.023,-.14,-.36*s);
    face.oval(0x573d2b,.035*s,.002,.012,.004,.0065,.0064);
    face.oval(0x141515,.037*s,.002,.013,.003,.005,.005);
    face.oval(0xf2eeea,.0398*s,.0042,.014,.0011,.001,.001,0,0,0,7);
    for(let i=0;i<9;i++){
      const k=i/9;
      face.oval(i%2?0xc69e96:0xe0bfb3,s*(.024+.009*k),-.012-.004*sin(2*i),.023-.038*k,.0018,.006,.0037,-.34,-.24*s,0,7);
    }
    for(let i=0;i<10;i++){
      const a=i*.132;
      trunk.oval(i%2?0xe4b9ca:0xd19abc,s*(.024*sin(a)),.032-.009*cos(i*7.2),.086-.009*sin(a),.001,.009,.0018,-.12,0,0,6);
    }
    for(let i=0;i<5;i++){
      stream.oval(i%2?flight:midnight,s*(.004+i*.006),0,-.051,.0061,.002,.067-i*.004,0,-s*(.03+.026*i));
    }
    stream.taper(midnight,V(.019*s,0,-.043),V(.036*s,.018,-.192),.0025,.0018);
    stream.oval(ink,.036*s,.017,-.184,.004,.0014,.021,.125,-s*.07);
    legs.taper(smoke,V(s*.019,.065,.008),V(s*.018,.032,-.016),.0055,.0035);
    legs.taper(0x8a7256,V(s*.018,.032,-.016),V(.018*s,0,.003),.0035,.0025);
    for(const k of [-1,0,1]){
      legs.taper(smoke,V(s*.018,.003,.004),V(.018*s+k*.008,-.004,.016),.0021,.0016,5);
      legs.taper(ink,V(.018*s+k*.008,-.004,.016),V(.018*s+k*.009,-.012,.012),.0017,.0002,5);
    }
    legs.taper(smoke,V(s*.018,.003,.003),V(.018*s,-.009,-.014),.0024,.0012);
  }
  trunk.finish();face.finish();stream.finish();legs.finish();
  const wings=[];
  for(const s of [-1,1]){
    const shoulder=new T.Group(),wrist=new T.Group();
    body.add(shoulder);shoulder.add(wrist);
    shoulder.position.set(.033*s,.019,.022);
    wrist.position.set(.081*s,0,.012);
    const inner=layer(shoulder,mat),outer=layer(wrist,mat);
    inner.oval(0x648b91,.043*s,0,-.018,.055,.009,.043,0,-s*.27);
    for(let i=0;i<12;i++){
      const f=i/11;
      inner.oval(i%2?sky:0x438aa9,s*(.012+.063*f),.002-.007*f,-.047+.026*f,.009,.0036,.059-.018*f,-.08,-s*.21);
      inner.oval(i%2?0x927864:0x816955,s*(.012+.058*f),.006,-.018+.029*f,.01,.004,.037,-.11,-s*.21);
      outer.oval(i%2?0x273976:0x254883,s*(.016+.039*f),-.004,-.044+.036*f,.008,.0035,.06+.029*sin(PI*f*.76),0,-s*(.2+f*1.28));
      outer.oval(i%2?0x3d9cc9:0x4589bb,s*(.013+.02*f),0,-.022+.027*f,.008,.003,.047,0,-s*(.14+f*1.2));
    }
    inner.finish();outer.finish();wings.push({shoulder,wrist,s});
  }
  function pose(t,f,bank,peck,flap,calling){
    const glance=sin(.91*t)+.29*sin(2.86*t+.63);
    head.rotation.set(.04*cos(4.3*t)+.71*peck-.32*calling,.98*Math.tanh(glance*4)*(1-f),.16*cos(t*2.74),'YXZ');
    body.rotation.set(.024*sin(3.4*t)+.75*peck+.29*f,0,bank);
    body.scale.y=1+.009*cos(5.4*t);
    tail.rotation.x=.024+.05*sin(3*t)+.19*f-.18*peck;
    feet.rotation.x=-1.12*f;
    feet.position.y=.046*f;
    for(const {s,shoulder,wrist} of wings){
      // Fold the primaries back over the secondaries and down along the flank.
      shoulder.rotation.set(-1.839*(1-f),0,s*(1.46*(1-f)+flap),'XZY');
      shoulder.position.y=.039-.023*f;
      shoulder.scale.z=.56+.44*f;
      shoulder.scale.x=.667+.333*f;
      wrist.rotation.set(-.01,-s*.27*(1-f),s*(.32*flap-.17*f));
      wrist.scale.setScalar(.748+.252*f);
    }
  }
  return {root,body,pose};
}

export function roller(parent,ground){
  const {root,body,pose}=bird(parent);
  const a=V(.557,1.443,-3.251),b=V(-2.76,ground(-2.76,-5.06)+1.143,-5.06);
  const snag=layer(parent,plumage(0xe5d3b8));
  const wood=0x74654e,sap=0x9a8866;
  function stick(points,r){
    for(let i=0;i<points.length-1;i++)snag.taper(i%2?sap:wood,points[i],points[i+1],r[i],r[i+1]);
  }
  const joint=V(1.32,1.133,-2.911);
  stick([V(2.31,.934,-2.56),V(1.83,1.12,-2.77),joint,V(1.02,1.343,-3.093),
    a.clone().add(V(.054,-.015,.017)),a.clone().add(V(-.15,-.01,-.049)),V(.24,1.58,-3.41)],
    [.077,.062,.046,.039,.023,.016,.003]);
  stick([joint,V(1.16,1.2,-2.82),V(.971,1.183,-2.71)],[.03,.017,.003]);
  const low=V(-3.04,b.y-.349,-5.11);
  stick([V(-3.36,b.y-1.29,-5.23),V(-3.24,b.y-.53,-5.14),low,V(-2.81,b.y-.03,-5.06),
    V(-2.52,b.y+.032,-5.04)],[.061,.048,.028,.018,.004]);
  stick([low,V(-3.16,b.y-.166,-5.21),V(-3.24,b.y+.101,-5.3)],[.023,.012,.002]);
  snag.finish();
  const grass=V(-3.326,ground(-3.326,-8.61)+.113,-8.61);
  const sweep=points=>new T.CatmullRomCurve3(points,false,'centripetal',.42);
  // Locations are relative to the blanket. The two rapid low passes
  // have a flared finish. The return is higher against the treeline.
  const legs=[
    [12.25,1.79,sweep([a,V(.35,1.47,-3.72),V(-.65,.92,-5.4),V(-2.91,.334,-8.26),grass])],
    [15.54,1.36,sweep([grass,V(-3.366,.79,-7.77),V(-2.911,1.46,-5.824),b])],
    [26.44,2.64,sweep([b,V(-3.34,2.021,-6.36),V(-3.77,2.75,-10.9),V(.598,2.37,-8.48),V(.692,1.633,-3.97),a])]
  ];
  const target={object:body,species:'Lilac-breasted roller'};
  let cue=false,near=false;
  function update(t){
    const lap=floor(t/37),time=t-37*lap;
    const event=legs.find(q=>time>=q[0]&&time<q[0]+q[1]);
    const feed=time>=14&&time<=15.61,far=time>=16.9&&time<26.44;
    const fixed=feed?grass:far?b:a;
    let spread=0,flap=0,bank=0,tilt=0,angle=feed?.82:far?1.32:-1.04;
    if(event){
      const [start,len,curve]=event;
      const u=(time-start)/len,roll=u*u*(3-2*u);
      const f=.31*u+.69*roll;
      spread=smoothstep(u,0,.11)*smoothstep(1-u,0,.105);
      flap=sin((time-start)*tau*6.93)*spread*(1-.77*smoothstep(u,.27,.42)*smoothstep(1-u,.12,.39));
      root.position.copy(curve.getPointAt(f));root.position.y+=.013*flap;
      const d=curve.getTangentAt(f);
      const direction=atan2(d.x,d.z);
      const from=start===12.25?-1.04:start<25?.82:1.32,to=start===12.25?.82:start<25?1.32:-1.04;
      const wrap=u=>atan2(sin(u),cos(u));
      angle=direction+wrap(from-direction)*(1-smoothstep(u,0,.19))+wrap(to-direction)*smoothstep(u,.83,1);
      tilt=spread*(-atan2(d.y,hypot(d.x,d.z))-.41*smoothstep(u,.66,.91));
      bank=spread*(start>26?.52:.21)*sin(u*tau);
    }else root.position.copy(fixed);
    const peck=feed?max(0,cos((time-14.82)*5.28))**3:0;
    const call=time>2&&time<2.7||time>10.16&&time<10.74||time>19.28&&time<20.1||time>30&&time<30.8;
    const chirp=call&&!near;near=call;
    cue=chirp;
    root.rotation.set(tilt,angle+.046*(1-spread)*cos(1.36*t),0,'YXZ');
    pose(t,spread,bank,peck,flap,call?max(0,sin(t*23)):0);
    root.position.y-=peck*.027;
  }
  function aim(){
    const {x,y,z}=root.position;
    return {yaw:atan2(x,-z),pitch:atan2(y+.102-.851,hypot(x,z))+.096,range:hypot(x,z),cue};
  }
  return {target,update,aim};
}
