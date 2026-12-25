import * as T from 'three';
const {cos,sin,PI}=Math,tau=2*PI;
const cream=0xfff6da;
const tableX=-30.45,tableZ=-60.63;
const seat=.48+1.5*PI;

// Build place settings in the same coordinates as the chairs in isokon.js.
// The guest's plate changes course. All food shares a few instanced meshes.
function dishware(parent,material,geometry,x,y,z){
  const m=new T.Mesh(geometry,material);
  m.castShadow=m.receiveShadow=true;
  m.position.set(x,y,z);parent.add(m);return m;
}
function glazed(hex,roughness=.42){
  return new T.MeshStandardMaterial({color:hex,roughness,side:T.DoubleSide});
}
function morsels(parent,capacity,cubes=false){
  const g=cubes?new T.BoxGeometry(1,1,1,1,1,1):new T.IcosahedronGeometry(1,1);
  const m=new T.InstancedMesh(g,glazed(0xffffff,.51),capacity);
  const item=new T.Object3D(),color=new T.Color();
  m.count=0;m.castShadow=m.receiveShadow=true;parent.add(m);
  return (x,y,z,w,h,d,tint,angle=0,tilt=0,light=1)=>{
    item.position.set(x,y,z);
    item.scale.set(w,h,d);item.rotation.set(0,angle,tilt,'YXZ');
    item.updateMatrix();
    m.setMatrixAt(m.count,item.matrix);m.setColorAt(m.count++,color.setHex(tint).multiplyScalar(light));
  };
}
export function gardenTable(room){
  const meal=new T.Group(),fruit=new T.Group(),tea=new T.Group();
  room.add(meal,fruit,tea);
  const x0=tableX+.564*cos(seat),z0=tableZ+.564*sin(seat);
  for(const group of [meal,fruit])group.position.set(x0,.884,z0);
  const food=morsels(meal,440);
  const cut=morsels(fruit,80,true),fresh=morsels(fruit,40);
  let state=733;
  const r=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296;
  // Flatbread with blisters and toast marks, a mound of rice, stewed
  // beans, greens and a little tomato and onion salad.
  for(let i=0;i<3;i++){
    const x=.051-.014*i,z=.042+.004*i;
    food(x,.004+.005*i,z,.051,.004,.046,0xeab670,.72,.022,1-.09*i);
    for(let j=0;j<14;j++){
      const s=r()*.042,q=r()*tau;
      food(x+s*cos(q),.0073+.005*i,z+s*sin(q),.002+r()*.005,.001,.002,0x965327,r()*PI);
    }
  }
  food(-.015,.015,-.031,.043,.029,.042,0xf8e9ca);
  for(let j=0;j<89;j++){
    const a=r()*tau,s=.044*Math.sqrt(r());
    const y=.014+.029*Math.sqrt(1-(s/.045)**2);
    food(-.015+s*cos(a),y,.001-.032+s*sin(a),.0046,.0024,.002,0xfff3db,PI*r(),.41*cos(a),.78+.27*r());
  }
  for(const [x,z,count,colours] of [
    [-.065,.018,47,[0x8d391f,0x793117,0xa75521,0xc2642c]],
    [-.024,.071,45,[0x497024,0x416521,0x708033,0x697e32]],
    [.054,-.048,39,[0xb42f17,0xdda57d,0x88a03e,0xc84928,0xb23421,0xeba7a1]]
  ]){
    for(let j=0;j<count;j++){
      const a=r()*tau,s=r()*.032;
      food(x+s*cos(a),.005+r()*.012+(.028-s)*.49,z+s*sin(a),.006+.004*r(),.004+.004*r(),.006,
        colours[j%colours.length],PI*r(),r(),.83+.24*r());
    }
  }
  // Mango, melon, pineapple, passion fruit and a small mint sprig.
  for(let i=0;i<21;i++){
    const a=2.39996*i,s=.093*Math.sqrt((i+1)/21);
    cut(s*cos(a),.019+.025*(1-s/.093),s*sin(a),.028+.015*r(),.032,.032,[0xfaae12,0xf04a33,0xffdc67,0xf6921f][i%4],a,.39*(r()-.5),.81+.24*r());
  }
  fresh(.014,.04,0,.033,.015,.03,0x64352b);
  fresh(.014,.049,0,.03,.009,.029,0xffefb1);
  fresh(.014,.054,0,.024,.009,.022,0xf5a701);
  for(let j=0;j<19;j++){
    const a=r()*tau,s=.019*r();
    fresh(.014+s*cos(a),.063-s*.16,s*sin(a),.002,.0011,.0014,0x312419,a);
  }
  for(let i=0;i<3;i++)fresh(.045+.014*i,.058,-.012,.013,.002,.007,0x6f8933,.97*i,-.24);
  tea.position.set(tableX+.412*cos(seat)+.233*sin(seat),.852,tableZ+.412*sin(seat)-.233*cos(seat));
  const serve=hotCup(tea);
  return (t,w)=>{
    meal.visible=w?.moment==='lunch';
    fruit.visible=w?.moment==='fruit';
    tea.visible=meal.visible||fruit.visible;
    serve(t);
  };
}

export function hotCup(tea){
  const porcelain=glazed(cream,.23),edge=glazed(0xbb894b,.26);
  const bowl=(profile,mat)=>{
    const lathe=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),40);
    return dishware(tea,mat,lathe,0,0,0);
  };
  bowl([[0,.003],[.056,.004],[.079,.012],[.078,.014],[.052,.009],[0,.008]],porcelain);
  bowl([[0,.01],[.031,.01],[.034,.017],[.044,.026],[.047,.068],[.047,.085],[.044,.085],[.041,.019],[0,.012]],porcelain);
  bowl([[.0471,.077],[.0472,.081]],edge);
  dishware(tea,porcelain,new T.TorusGeometry(.025,.005,9,24),-.048,.052,0);
  dishware(tea,glazed(0x99502a,.09),new T.CylinderGeometry(.044,.043,.004,36),0,.073,0);
  const steamMat=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{clock:{value:0}},
    vertexShader:`
      varying vec2 st;
      void main(){
        st=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
        p.xy+=position.xy;gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 st;uniform float clock;
      void main(){
        float trail=st.y*10.-clock*2.;
        float x=st.x-.51+.21*st.y+.067*sin(trail)+.028*cos(trail*2.);
        float alpha=exp(-x*x*135.)*(.037+.041*sin(trail*1.4))*(1.-st.y);
        gl_FragColor=vec4(1.,.95,.86,alpha);
      }`
  });
  const steam=dishware(tea,steamMat,new T.PlaneGeometry(.17,.193),0,.172,0);
  steam.castShadow=steam.receiveShadow=false;
  return t=>{steamMat.uniforms.clock.value=t};
}

// The slim neck, reflective shoulder, cap and rattan sleeve stay readable
// through the binoculars even at the other end of the veranda.
export function breakfastService(tent){
  const tray=new T.Group(),cup=new T.Group(),flask=new T.Group();
  tent.add(tray);tray.position.set(.805,1.155,5.29);
  tray.add(cup,flask);
  cup.rotation.y=-.54;
  cup.scale.setScalar(1.24);
  const steam=hotCup(cup);
  flask.position.set(.157,0,.121);
  const body=glazed(0x1c3f34,.22),metal=glazed(0xb89868,.3);
  metal.metalness=.27;
  const rings=(m,points)=>dishware(flask,m,new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),36),0,0,0);
  rings(body,[[.068,.007],[.069,.215],[.064,.239],[.036,.263],[.036,.298],[0,.298]]);
  rings(metal,[[.067,0],[.07,.005],[.07,.017],[.068,.019]]);
  rings(metal,[[.068,.214],[.07,.219],[.062,.24],[.035,.261],[.035,.272]]);
  rings(metal,[[.038,.284],[.04,.29],[.04,.31],[.036,.311],[0,.311]]);
  const handle=new T.CatmullRomCurve3([[.061,.195,0],[.105,.193,0],[.122,.168,0],[.111,.076,0],[.067,.06,0]].map(row=>new T.Vector3(...row)));
  dishware(flask,body,new T.TubeGeometry(handle,32,.0091,7,false),0,0,0);
  const bands=morsels(flask,768);
  for(let i=0;i<48;i++)for(let j=0;j<16;j++){
    const a=i*tau/48,r=.0697+.001*cos(j*PI+i*PI);
    const colour=(j===2||j===13||i%12===3||i%12===9)?0x894e2e:j===7||j===8?0xb67f44:0xddb674;
    bands(cos(a)*r,.04+.0106*j,sin(a)*r,.0039,.0066,.0076,colour,-a,0,.8+.18*cos(i*3.7+j));
  }
  const cloth=glazed(0xecd9b8);
  dishware(tray,cloth,new T.BoxGeometry(.146,.008,.183),.113,.005,-.128).rotation.y=-.24;
  dishware(tray,cloth,new T.BoxGeometry(.12,.005,.18),.12,.011,-.128).rotation.y=-.27;
  const spoon=glazed(0x969589,.14);
  spoon.metalness=.45;
  dishware(tray,spoon,new T.BoxGeometry(.01,.005,.122),.008,.008,-.132).rotation.y=.33;
  dishware(tray,spoon,new T.SphereGeometry(1,20,14),-.014,.011,-.195).scale.set(.018,.005,.026);
  tray.visible=false;
  return (t,w)=>{tray.visible=!!w?.morning&&w.z<-64;if(tray.visible)steam(t)};
}
