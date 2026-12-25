import * as T from 'three';
const {PI,sin,cos}=Math;

// An injection-moulded shell, rolled lip, rubber bead and separate,
// slightly convex silvering. Dimensions in the frame of the metal hinge.
export const pane={w:.0785,h:.1388,r:.0295,z:.0417};
const arc=10;
function loop(w,h,r){
  const points=[];
  for(let j=0;j<4;j++){
    const x=(j===1||j===2?-1:1)*(w-r),y=(j<2?1:-1)*(h-r);
    for(let k=0;k<=arc;k++){
      const a=(j+k/arc)*PI*.5;
      points.push([x+r*cos(a),y+r*sin(a)]);
    }
  }
  return points;
}

function shell(rows,side){
  const vertices=[],uv=[],index=[],n=4*(arc+1);
  for(const [depth,w,h,r,dx=0,dy=0] of rows){
    const start=vertices.length/3;
    for(const [x,y] of loop(w,h,r)){
      const i=vertices.length/3,j=start+(i-start+1)%n;
      vertices.push(x-side*dx,y+dy,depth);
      // Keep a continuous grain around the return of the housing.
      uv.push(x*2.95+1.398*depth,y*2.95-3.313*depth);
      if(start)index.push(i-n,j-n,i,j-n,j,i);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeVertexNormals();return g;
}

export function doorSkin(grain,reflections){
  const mat=new T.MeshStandardMaterial({color:0x242326,roughness:.388,metalness:.167,bumpMap:grain,bumpScale:.00026});
  mat.onBeforeCompile=s=>{
    s.uniforms.paintWeather=reflections.paintWeather;
    s.fragmentShader='uniform vec3 paintWeather;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 patina=texture2D(bumpMap,vBumpMapUv).rgb;
      vec3 speck=texture2D(bumpMap,vBumpMapUv*3.21).rgb;
      float grit=smoothstep(.44,.739,patina.r+.107*(speck.g-.5));
      diffuseColor.rgb*=.69+.372*speck.g+patina.g*.212;
      diffuseColor.rgb+=vec3(.038,.027,.017)*grit;
    `).replace('#include <opaque_fragment>',`
      vec3 v=normalize(vViewPosition);
      vec3 r=inverseTransformDirection(reflect(-v,normal),viewMatrix);
      float f=pow(1.-clamp(dot(v,normal),0.,1.),3.21);
      float air=smoothstep(.026,.263,r.y);
      float light=(.075+f*.269)*(.893+.24*patina.g)*(1.-.55*grit);
      vec3 land=mix(vec3(.19,.12,.056),vec3(.598,.738,.961),air);
      float glint=.217*smoothstep(.447,.97,r.y);
      outgoingLight+=land*(light+glint*f)*(1.-.977*paintWeather.x);
      #include <opaque_fragment>
    `);
  };
  return mat;
}

export function wing({add,box,pipe,bent,trim,black,steel,hardware,casework},side){
  const x=side*1.253,z=-1.112;
  const mount=new T.Object3D();
  mount.position.set(x,1.482,z);
  mount.rotation.set(-.039,-side*.35,side*.064,'YXZ');
  const at=(...p)=>new T.Vector3(...p).applyQuaternion(mount.quaternion).add(mount.position).toArray();
  const place=(m,rows)=>{
    const part=add(shell(rows,side),m,...mount.position.toArray());
    part.quaternion.copy(mount.quaternion);
  };
  place(casework,[
    [-.063,.001,.002,.0007,.013],[-.062,.034,.064,.014,.013],
    [-.058,.06,.106,.028,.012],[-.047,.077,.134,.036,.01],
    [-.033,.087,.146,.041,.007],[-.011,.092,.153,.041,.004],
    [.016,.094,.155,.041,.002],[.03,.094,.155,.041],
    [.039,.093,.154,.04],[.0436,.09,.151,.037],
    [.045,.087,.148,.035],[.044,.084,.145,.033],[.039,.079,.14,.029],
    [.022,.076,.137,.027]
  ]);
  place(black,[
    [.039,.085,.146,.033],[.043,.084,.145,.033],
    [.045,.082,.143,.032],[.0453,.08,.141,.031],
    [.043,.078,.138,.029],[.037,.076,.136,.027],[.034,.073,.132,.026]
  ]);
  // A narrow mould line glints under the top edge in raking sun.
  place(trim,[
    [.0121,.093,.154,.04,.0024],[.0131,.0946,.1555,.041,.0023],
    [.0146,.0946,.1555,.041,.0022],[.0158,.093,.154,.04,.0021]
  ]);
  const u=-side*.103;
  const pivot=at(u,-.112,.001);
  const base=at(u,-.208,.001);
  bent(steel,[[side*.882,1.159,-.734],[side*.984,1.159,-.822],
    [base[0]+.015*-side,1.176,base[2]+.069],[base[0],1.201,base[2]+.011],
    [base[0],1.224,base[2]],base],.0132);
  pipe(black,[base[0],1.208,base[2]],base,.0221,.017);
  pipe(steel,base,pivot,.0127,.0132,16);
  pipe(black,at(u,-.204,.001),at(u,-.192,.001),.0166,.0166,16);
  pipe(trim,at(-side*.067,-.108,.001),at(-side*.115,-.108,.001),.024,.015,16);
  pipe(steel,at(-side*.112,-.108,.001),at(-side*.117,-.108,.001),.0131,.012,16);
  pipe(hardware,at(-side*.116,-.108,.001),at(-side*.119,-.108,.001),.008,.006,6);
  pipe(steel,at(u,-.108,.008),at(u,-.108,.016),.0091,.0078,18);
  pipe(trim,at(u,-.108,.016),at(u,-.108,.0169),.0031,.0031,6);
  box(trim,[side*.933,1.156,-.776],[.076,.136,.069],.016).rotation.y=.58*side;
  return mount;
}

export function silvering(){
  const {w,h,r}=pane;
  const shape=new T.Shape(loop(w,h,r).map(([x,y])=>new T.Vector2(x,y)));
  const g=new T.ShapeGeometry(shape),uv=g.getAttribute('uv');
  for(let k=0;k<uv.count;k++)uv.setXY(k,.5+uv.getX(k)/(2*w),.5+uv.getY(k)/(2*h));
  return g;
}

