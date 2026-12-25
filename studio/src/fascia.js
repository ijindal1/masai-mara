import * as T from 'three';

// One continuous, moulded dash skin. Sweep the return from the lower
// edge of the glass around the front lip above the glove compartment.
// The shallow change of section at the binnacle has no open ends.
const {smoothstep}=T.MathUtils;
const roll=[
 //     Z         Y     instrument rise
    [-.952,1.399,.000],[-.917,1.424,.000],[-.896,1.429,.000],
    [-.875,1.430,.000],[-.858,1.431,.001],[-.850,1.432,.003],
    [-.839,1.440,.008],[-.829,1.447,.014],[-.817,1.451,.020],
    [-.798,1.454,.028],[-.767,1.455,.035],[-.742,1.454,.038],
    [-.730,1.452,.042],[-.721,1.449,.045],[-.714,1.445,.049],
    [-.707,1.440,.053],[-.700,1.433,.058],[-.694,1.425,.065],
    [-.688,1.419,.071],[-.681,1.415,.076],[-.671,1.413,.079],
    [-.627,1.411,.082],[-.574,1.407,.085],[-.543,1.403,.086],
    [-.526,1.401,.086],[-.510,1.398,.086],[-.494,1.394,.086],
    [-.482,1.388,.083],[-.474,1.378,.080],[-.470,1.365,.077],
    [-.468,1.325,.068],[-.469,1.294,.057],[-.473,1.277,.046],
    [-.483,1.267,.038],[-.502,1.262,.025],[-.581,1.259,.008],
    [-.907,1.259,.000]
];
function mould(){
  const g=new T.BufferGeometry(),pos=[],uv=[],indices=[];
  const strips=[-.908,-.907,-.904,-.898,-.888,-.873];
  for(let x=-.85;x<.858;x+=.017)strips.push(x);
  for(const c of [-.585,-.189,.103,.697]){
    for(const d of [-.006,-.0027,-.0018,-.001,0,.001,.0018,.0027,.006])strips.push(c+d);
  }
  for(const x of [-.707,.796])for(const d of [-.074,-.064,-.058,-.053,-.049,-.043,.043,.049,.053,.058,.064,.074])strips.push(x+d);
  strips.push(.873,.888,.898,.904,.907,.908);
  strips.sort((a,b)=>a-b);
  const n=roll.length;
  for(let i=0;i<strips.length;i++){
    let x=strips[i],edge=smoothstep(Math.abs(x),.867,.912);
    const visor=smoothstep(x,.063,.184)*(1-smoothstep(x,.63,.738));
    const line=1-smoothstep(Math.min(Math.abs(x+.585),Math.abs(x+.189)),.00085,.003);
    const join=1-smoothstep(Math.min(Math.abs(x-.103),Math.abs(x-.697)),.00092,.0038);
    let length=0,prevY,prevZ;
    for(let j=0;j<n;j++){
      const [depth,height,lift]=roll[j];
      const panel=smoothstep(depth,-.848,-.824)*(1-smoothstep(depth,-.689,-.668));
      const step=.0039*line*panel+.0033*join*smoothstep(depth,-.872,-.797);
      const bow=1-.47*Math.abs(x)-x*x;
      // Recess the outlet into the dash. Both the sunward edge and
      // the drop into the duct are part of the continuous vinyl pad.
      const lip=Math.abs(x-(x<0?-.707:.796));
      const cut=smoothstep(depth,-.818,-.74)*(1-smoothstep(depth,-.699,-.668))*smoothstep(height,1.366,1.405);
      const dip=cut*.034*(1-smoothstep(lip,.045,.059));
      const rim=.0027*cut*(1-smoothstep(Math.abs(lip-.062),.001,.016));
      const y=height+lift*visor+.0031*bow-.018*edge-step-dip+rim;
      const z=depth+.021*(bow-.46)*smoothstep(depth,-.93,-.65)-.026*edge+.91*step;
      if(j)length+=Math.hypot(y-prevY,z-prevZ);
      prevZ=z;prevY=y;
      pos.push(x,y,z);uv.push(3.18*x,3.18*length);
      if(i&&j){
        const k=pos.length/3-1;
        indices.push(k-n-1,k-n,k,k,k-1,k-n-1);
      }
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);
  g.computeVertexNormals();return g;
}
function round(w,h,r){
  const path=new T.Shape();
  path.moveTo(-w+r,-h);
  path.lineTo(w-r,-h);path.absarc(w-r,-h+r,r,-Math.PI/2,0);
  path.lineTo(w,h-r);path.absarc(w-r,h-r,r,0,Math.PI/2);
  path.lineTo(-w+r,h);path.absarc(-w+r,h-r,r,Math.PI/2,Math.PI);
  path.lineTo(-w,-h+r);path.absarc(-w+r,-h+r,r,Math.PI,Math.PI*1.5);
  return path;
}
function sideDuct({box,pipe,add,trim,black,rubber,steel},side){
  const x=side<0?-.707:.796,y=1.431,z=-.702;
  const angle=-.923,c=Math.cos(angle),s=Math.sin(angle);
  const at=(u,v,d)=>[x+u,y+c*v-s*d,z+s*v+c*d];
  const fit=(m,w,h,d,u,v,b,r,a=0)=>{
    box(m,at(u,v,b),[w,h,d],r).rotation.x=angle+a;
  };
  // A rolled bezel with an actual cutout. Its side and rear walls
  // recede behind the pivoting blades and thumb wheel.
  const face=round(.055,.034,.0095),hole=round(.049,.0269,.0061);
  face.holes.push(hole);
  const g=new T.ExtrudeGeometry(face,{depth:.013,curveSegments:6,
    bevelEnabled:true,bevelSegments:3,bevelSize:.00132,bevelThickness:.00147});
  add(g,trim,...at(0,0,-.013)).rotation.x=angle;
  fit(trim,.105,.009,.014,0,-.031,-.005,.0031);
  fit(black,.109,.067,.007,0,0,-.017,.0021);
  for(const k of [-1,0,1])fit(trim,.0019,.054,.009,k*.025,0,-.01,.00097);
  for(let k=-1;k<=1;k++){
    const v=k*.0146;
    fit(rubber,.094,.0018,.013,0,v,-.0061,.00071,-.309);
    pipe(steel,at(-.046,v+.0019,.00047),at(.046,v+.0019,.00047),.00078,.00081,8);
  }
  const wheel=side*.027;
  fit(trim,.02,.0069,.011,wheel,-.011,.0018,.0023);
  for(let i=0;i<5;i++)fit(rubber,.001,.005,.0007,wheel-.006+i*.003,-.011,.0075,.00031);
  // Sun-facing cap tapers down to a deep shadow below the upper edge.
  box(trim,[x,1.448,-.753],[.111,.018,.071],.0087).rotation.x=.071;
  pipe(steel,[x-.049,1.451,-.729],[x+.049,1.451,-.729],.00078);
}
function socket({box,pipe,black,trim,rubber,steel},x,y,z,w){
  box(trim,[x,y,z],[w+.013,.089,.031],.011);
  box(black,[x,y,z+.014],[w,.074,.01],.005);
  for(let i=-2;i<=2;i++){
    const a=y+i*.013;
    box(rubber,[x,a,z+.019],[w-.008,.004,.012],.002).rotation.x=-.37;
  }
  for(let i=-1;i<=1;i++){
    box(rubber,[x+i*w*.237,y,z+.019],[.0028,.069,.014],.001);
  }
  box(trim,[x+.013,y,z+.027],[.028,.01,.012],.003);
  pipe(steel,[x+.003,y+.002,z+.034],[x+.024,y+.002,z+.034],.00078);
}

export function padCabin(parts){
  const {add,box,pipe,black,trim,dash,rubber,steel,faded,lip,stud}=parts;
  // Dark core also closes both ends at the doors.
  box(trim,[0,1.299,-.718],[1.816,.18,.442],.027);
  add(mould(),dash,0,0,0);
  box(rubber,[0,1.435,-.944],[1.799,.018,.03],.007);
  box(trim,[0,1.433,-.916],[1.788,.012,.02],.004);
  pipe(steel,[-.9,1.433,-.903],[.9,1.433,-.903],.0021);
  for(const side of [-1,1]){
    const x=side*.389;
    box(trim,[x,1.431,-.873],[.485,.015,.035],.007);
    box(black,[x,1.439,-.874],[.459,.003,.021],.001);
    for(let i=-9;i<=9;i++)box(rubber,[x+i*.0242,1.441,-.874],[.0033,.0032,.017],.001).rotation.z=-.27;
    pipe(faded,[x-.231,1.44,-.859],[x+.231,1.44,-.859],.0013);
    stud(side*.657,1.43,-.864,.004);
    box(trim,[side*.886,1.427,-.888],[.076,.091,.089],.022).rotation.x=.29;
    sideDuct(parts,side);
    socket(parts,side*.786,1.322,-.467,.119);
    socket(parts,side*.067,1.33,-.433,.114);
  }
  box(dash,[0,1.185,-.521],[.313,.39,.153],.023);
  box(trim,[0,1.17,-.439],[.28,.39,.019],.009);
  box(black,[.42,1.332,-.483],[.557,.228,.099],.023);
  box(trim,[.42,1.34,-.434],[.503,.201,.013],.007);
  // Ridge over the dial well, folded back into the shoulder of the dash.
  box(trim,[.42,1.442,-.474],[.53,.029,.114],.014);
  for(const i of [-1,1])box(trim,[.42+i*.251,1.351,-.45],[.019,.187,.056],.008);
}
