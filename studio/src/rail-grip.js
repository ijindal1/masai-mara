import * as T from 'three';

// The same visitor skin and twenty-three centimetre forearm as at the
// wheel. Pose the left hand once in a local frame tangent to the leather.
// A short section of rolled canvas lies just above the wrist.
const V=(...q)=>new T.Vector3(...q);
const fit=[
  -10.19347,59.41708,108.5405,0.34652,-0.19342,0.00799,
  0.41027,0.10078,-0.26891,-0.02808,-0.17957,
  0.17059,-0.03458,-0.39517,-0.06382,-0.14535,
  0.05285,-0.08633,-0.4684,0.11085,-0.03314,
  -0.0733,0.0326,-0.37631,0.12637,0.06493,
  -0.47704,-0.15776,0.22193,0.15815,0.11331,0.89366,-0.28666
];
const digits=['index','middle','ring','pinky','thumb'];

function grasp(db){
  const source=db.actors.friend;
  const hand={},bind=[],parts=[];
  db.names.forEach((name,i)=>{
    bind[i]=V(...source.bind[i]);
    if(!name.endsWith('_l')||!/^(hand|lowerarm|thumb|pinky|ring|index|middle)/.test(name))return;
    hand[name]=parts[i]=new T.Object3D();
  });
  parts.forEach((joint,i)=>{
    const previous=hand[db.parent[i]];
    if(!previous)return;
    previous.add(joint);
    joint.position.copy(bind[i]).sub(bind[parts.indexOf(previous)]);
  });
  const palm=hand.hand_l,arm=hand.lowerarm_l;
  const chain=digits.map(k=>[1,2,3].map(j=>hand[k+'_0'+j+'_l']));
  const a=hand.index_01_l.position.clone().sub(hand.pinky_01_l.position).normalize();
  const c=hand.middle_01_l.position.clone().normalize().negate();
  const b=c.clone().cross(a).normalize();
  const frame=new T.Matrix4().makeBasis(b.clone().cross(c),b,c).invert();
  const wrist=V(fit[0],fit[1],fit[2]).multiplyScalar(.001);
  const align=new T.Quaternion().setFromRotationMatrix(frame);
  const grip=new T.Quaternion().setFromEuler(new T.Euler(...fit.slice(3,6))).multiply(align);
  arm.quaternion.setFromUnitVectors(palm.position.clone().normalize().applyQuaternion(grip),
    V(-.188,-.312,-.932).normalize()).multiply(grip);
  arm.position.copy(wrist).sub(palm.position.clone().applyQuaternion(arm.quaternion));
  palm.quaternion.copy(arm.quaternion).invert().multiply(grip);
  let i=6;
  for(let j=0;j<4;j++){
    const [base,mid,end]=chain[j];
    base.rotation.set(fit[i++],fit[i++],fit[i++]);
    mid.rotation.z=fit[i++];end.rotation.z=fit[i++];
  }
  chain[4][0].rotation.set(...fit.slice(26,29));
  chain[4][1].rotation.set(...fit.slice(29,32));
  chain[4][2].rotation.y=fit[32];
  arm.updateMatrixWorld(true);

  // Subset the source once, with the original normals, texture
  // coordinates and bone weights. No extra full-body animation pass.
  const skin=source.parts.find(p=>p.type==='skin');
  const geo=skin.geometry,attr=geo.attributes;
  const remap=new Int32Array(attr.position.count).fill(-1);
  const pos=[],normal=[],uv=[],indices=[],tints=[];
  const point=V(),dir=V(),work=V();
  for(let j=0;j<attr.position.count;j++){
    if(!parts[attr.skinIndex.getX(j)])continue;
    point.set(0,0,0);dir.set(0,0,0);
    let total=0;
    for(let k=0;k<4;k++){
      const i=attr.skinIndex.getComponent(j,k);
      const w=attr.skinWeight.getComponent(j,k);
      if(!w||!parts[i])continue;
      total+=w;
      const m=parts[i].matrixWorld;
      point.addScaledVector(work.fromBufferAttribute(attr.position,j).sub(bind[i]).applyMatrix4(m),w);
      dir.addScaledVector(work.fromBufferAttribute(attr.normal,j).transformDirection(m),w);
    }
    if(total<.996||point.z>.231||point.y<-.036)continue;
    remap[j]=pos.length/3;
    pos.push(...point.toArray());normal.push(...dir.normalize().toArray());
    uv.push(attr.uv.getX(j),attr.uv.getY(j));
    const gap=Math.hypot(point.y/.066,point.z/.078)-1;
    const soft=.465+.535*T.MathUtils.smoothstep(gap,.01,.267);
    tints.push(soft,.956*soft,.901*soft);
  }
  const order=geo.index.array;
  for(let j=0;j<order.length;j+=3){
    const a=remap[order[j]],b=remap[order[j+1]],c=remap[order[j+2]];
    if(a>=0&&b>=0&&c>=0)indices.push(a,b,c);
  }
  const mesh=new T.BufferGeometry();
  for(const [name,array,n]of [['position',pos,3],['normal',normal,3],['uv',uv,2],['color',tints,3]]){
    mesh.setAttribute(name,new T.Float32BufferAttribute(array,n));
  }
  mesh.setIndex(indices);
  const material=new T.MeshStandardMaterial({
    map:skin.map,vertexColors:true,roughness:.68,emissiveMap:skin.map,emissive:0xffbea4,emissiveIntensity:.115
  });
  if(skin.normal){material.normalMap=skin.normal;material.normalScale.setScalar(.493)}
  finishHand(material);
  return {palm:new T.Mesh(mesh,material),wrist,elbow:arm.position.clone()};
}

// Fine broken threads in the cuff, plus raised piping at the ends.
// A mip chain keeps the weave quiet at small display sizes.
function twillMap(){
  let k=7874;
  const rnd=()=>((k=Math.imul(1664525,k)+1013904223|0)>>>0)/4294967296;
  const n=512,d=new Uint8Array(n*n*4),slub=Float32Array.from({length:n},()=>rnd()*41-20);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const ridge=((x>>1)+(y>>1)*3)&3;
    const fibre=(ridge<2?(x&1?1:-1):(y&1?1:-1))*.58;
    const thread=ridge<2?slub[x]:slub[y];
    const granular=Math.round(178+34*fibre+thread+83*(rnd()-.5)+(ridge<2?11:-11));
    const bright=T.MathUtils.clamp(granular,28,255);
    d.set([bright,bright,bright-5,255],(y*n+x)*4);
  }
  const map=new T.DataTexture(d,n,n,T.RGBAFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true;
  return map;
}

function sleeve(wrist,elbow){
  const {sin,cos,PI}=Math;
  const forward=elbow.clone().sub(wrist).normalize();
  const sleeve=new T.CatmullRomCurve3([
    wrist,wrist.clone().addScaledVector(forward,.132),elbow,elbow.clone().add(V(.052,.052,.058)),
    wrist.clone().add(V(.25,.211,.381))
  ]);
  const length=sleeve.getLength(),geo=new T.BufferGeometry();
  const pos=[],col=[],indices=[],uv=[];
  let section=0;
  const dye=new T.Color();
  const n=68;
  function circle(dist,r,fold,colour,dim){
    const u=dist/length;
    const centre=sleeve.getPointAt(u),axis=sleeve.getTangentAt(u);
    const right=V(0,1,0).cross(axis).normalize(),up=axis.clone().cross(right);
    dye.setHex(colour).multiplyScalar(dim);
    for(let j=0;j<=n;j++){
      const theta=j*2*PI/n;
      const edge=sin(theta*3+.75)+.55*cos(theta*4);
      const lobe=sin(theta*7+u*14)+.31*sin(theta*3+u*54)+.48*cos(theta*13-4*u);
      const wrinkles=sin(dist*87+theta*2.3+2.*cos(theta*4))*sin(theta);
      const radius=r+.0013*edge+fold*(.00272*lobe+.0027*wrinkles+.00113*sin(32.*theta+u*9));
      const p=centre.clone().addScaledVector(right,1.097*radius*cos(theta))
        .addScaledVector(up,.922*radius*sin(theta)).addScaledVector(axis,.0013*lobe+.0024*edge);
      const light=.952+.075*edge+.117*fold*lobe+.103*wrinkles;
      pos.push(...p.toArray());uv.push(.881*j/n,dist*2.86);col.push(dye.r*light,dye.g*light,dye.b*light);
      if(section&&j){
        const k=pos.length/3-1,i=k-n-1;
        indices.push(i-1,i,k,k,k-1,i-1);
      }
    }
    section++;
  }
  const twill=0xaba184;
  for(const [s,r,v]of [[55,19,.41],[51,38,.5],[54,44,1.04],[58,45,1.02],[59,44,.69],
    [61,45,.94],[65,45,1.2],[75,44,.89],[86,46,.92],[99,46,1.04],[106,46,.79],[108,46,1.02],
    [111,46,1.14],[113,42,.56],[114,39,.42]]){
    circle(s*.001,r*.001,.3,twill,v);
  }
  for(let i=0;i<=96;i++){
    const s=.119+(length-.119)*i/96;
    const r=.037+.024*T.MathUtils.smoothstep(s,.105,.235)+.014*T.MathUtils.smoothstep(s,.284,.428);
    circle(s,r,1,twill,(.98+.121*sin(87*s))*(.53+.49*T.MathUtils.smoothstep(s,.117,.131)));
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  const weave=twillMap();
  const mat=new T.MeshStandardMaterial({
    vertexColors:true,roughness:.934,side:T.DoubleSide,
    map:weave,bumpMap:weave,bumpScale:.00083
  });
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 thread=vMapUv/vec2(.881,2.86);
      float row=min(abs(thread.y-.063),abs(thread.y-.105));
      float stripe=1.-smoothstep(.0005,.0014,row);
      float stitch=smoothstep(-.63,.1,cos(thread.x*414.69));
      float opening=1.-smoothstep(.003,.009,abs(thread.x-.177));
      float cord=1.-smoothstep(.0012,.0027,abs(thread.x-.186));
      diffuseColor.rgb*=1.-.493*opening+.36*cord;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.331,.21),stripe*stitch);
    `).replace('#include <opaque_fragment>',`
      float glancing=pow(max(.0,1.-abs(dot(normal,normalize(vViewPosition)))),2.);
      outgoingLight+=.265*diffuseColor.rgb*glancing;
      outgoingLight+=.078*diffuseColor.rgb;
      #include <opaque_fragment>
    `);
  };
  return new T.Mesh(geo,mat);
}

export function passenger(db){
  const group=new T.Group();
  const {palm,wrist,elbow}=grasp(db);
  const coat=sleeve(wrist,elbow);
  group.add(palm,coat);
  group.name='Visitor at the rail';
  return group;
}

// A separate reflectance for keratin, a compressed pad at the heel of
// the hand, and broken low highlights across the knuckles. Everything
// stays in the grip's coordinates as the gondola moves beneath the sun.
function finishHand(material){
  material.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 atRail;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\natRail=position*1000.;');
    s.fragmentShader=`
      varying vec3 atRail;
      float pore(vec2 p){
        vec3 u=fract(vec3(p.xyx)*vec3(.0971,.1083,.1187));
        u+=dot(u,u.zyx+39.721);
        return fract((u.x+u.z)*u.y);
      }
      float grain(vec2 p){
        vec2 r=floor(p),f=fract(p);
        f*=f*(3.-2.*f);
        return mix(mix(pore(r),pore(r+vec2(1.,0.)),f.x),
          mix(pore(r+vec2(0.,1.)),pore(r+1.),f.x),f.y)-.5;
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 skinSite=atRail.xz+vec2(-.24,-.43)*atRail.y;
      float reach=length(fwidth(skinSite));
      float visiblePores=1.-smoothstep(.46,1.46,reach);
      float detail=grain(skinSite*1.31);
      float stipple=(detail+.45*grain(skinSite*.638))*visiblePores;
      float mottle=grain(skinSite*.127);
      float uneven=grain(skinSite*.052);
      float pebble=grain(skinSite*.34+uneven);
      float spot=smoothstep(.333,.502,pebble+mottle*.124+detail*.126);
      vec3 delta=atRail-vec3(70.,63.,41.);
      float t=dot(delta,vec3(.294,.496,-.817));
      float u=dot(delta,vec3(-.907,.415,-.074))+.325*(t-16.);
      float v=dot(delta,vec3(.303,.762,.572));
      // The nail bed wraps a little way around the fingertip.
      vec2 nail=abs(vec2(u+1.,t-17.25))-vec2(2.38,4.65);
      float slit=length(max(nail,vec2(0.)))-4.03;
      float upper=smoothstep(.92,4.46,v+.475*(t-24.));
      float plate=upper*(1.-smoothstep(-.43,.4,slit));
      float cuticle=upper*(1.-smoothstep(.12,1.28,abs(slit)));
      float pale=smoothstep(23.19,25.41,t+.086*u*u);
      float cuff=smoothstep(91.,125.,atRail.z);
      float vein=1.-smoothstep(.036,.095,abs(.22*mottle+uneven+.78*sin(.176*atRail.x+.081*atRail.z+uneven)));
      vein*=smoothstep(20.,59.,atRail.z)*(1.-cuff)*.086;
      diffuseColor.rgb*=vec3(1.029,.93,.88)+vec3(.186,.219,.233)*stipple
        +vec3(.066,.104,.125)*(mottle+uneven)+.106*pebble-.173*spot;
      diffuseColor.rgb*=vec3(1.)-vec3(.41,.38,.36)*cuff-vein*vec3(1.,.42,.28);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.544,.237,.156),vec3(.784,.556,.384),pale),.88*plate);
      diffuseColor.rgb*=1.-.38*cuticle;
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.573-.093*stipple-.056*mottle,.329,plate);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      normal=normalize(normal+vec3(.097*stipple,.12*visiblePores*grain(skinSite*.937),.119*stipple)*(1.-plate));
    `).replace('#include <opaque_fragment>',`
      float grazing=pow(1.-max(.0,dot(normal,normalize(vViewPosition))),3.);
      outgoingLight+=vec3(.076,.042,.031)*grazing*(.88+.38*stipple);
      outgoingLight*=.962+.066*pebble;
      #include <opaque_fragment>
    `);
  };
}
