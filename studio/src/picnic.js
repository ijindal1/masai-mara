// The stop, the road and the balloon share one tree, a single terrain
// sampler, and the same migrating animals. Blanket space faces the valley.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {roller} from './roller.js';
import {along,height,HERD} from './route.js';
import {rng,smooth} from './land.js';
import {materials,grove,Batch} from './flora.js';
import {buildParked} from './parked.js';
import {kit,workshop} from './places.js';

const {sin,cos,PI,hypot}=Math;
const V=(...x)=>new T.Vector3(...x);
const finish=(color,roughness=.85,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
function put(parent,geometry,material,x=0,y=0,z=0){
  const m=new T.Mesh(geometry,material);
  m.castShadow=m.receiveShadow=true;m.position.set(x,y,z);parent.add(m);return m;
}
function group(parent,x=0,y=0,z=0,turn=0){
  const g=new T.Group();g.position.set(x,y,z);g.rotation.y=turn;parent.add(g);return g;
}
function round(parent,mat,x,y,z,w,h,d,r){
  return put(parent,new RoundedBoxGeometry(w,h,d,3,r),mat,x,y,z);
}
function rod(parent,mat,a,b,r){
  const p=V(...a),q=V(...b);
  const m=put(parent,new T.CylinderGeometry(r,r,p.distanceTo(q),9),mat);
  m.position.lerpVectors(p,q,.5);
  m.quaternion.setFromUnitVectors(V(0,1,0),q.sub(p).normalize());
  return m;
}
function tube(parent,mat,path,r,closed=false){
  const curve=new T.CatmullRomCurve3(path.map(p=>V(...p)),closed);
  return put(parent,new T.TubeGeometry(curve,48,r,8,closed),mat);
}
function spindle(parent,mat,profile,x=0,y=0,z=0){
  return put(parent,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),48),mat,x,y,z);
}

// Woven lengths of chalk, blue-black and scarlet thread. Fine variations are
// tied to the cloth's UVs, so grazing angles preserve a subdued check.
function textile(){
  const n=512,pixels=new Uint8Array(n*n*4),rand=rng(8475);
  function stripe(t){
    const d=Math.abs((t%256)-128);
    if(d<2)return [215,129,79];
    if(d<21)return [33,30,37];
    if(d<25||d>123)return [135,39,22];
    if(d<48)return [31,26,34];
    if(d<54)return [83,29,28];
    if(d>66&&d<71)return [29,23,25];
    if(d>95&&d<98)return [229,155,117];
    return [174,36,33];
  }
  const palette=Array.from({length:n},(_,i)=>stripe(i));
  const grain=palette.map(()=>rand()*.13+.91);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(x+y*n)*4,f=(x+y)%4<2?.16:.84;
    const l=(.73+.41*rand())*grain[x]*grain[y];
    for(let k=0;k<3;k++)pixels[i+k]=(palette[x][k]*f+palette[y][k]*(1-f))*l;
    pixels[i+3]=255;
  }
  const map=new T.DataTexture(pixels,n,n);
  map.colorSpace=T.SRGBColorSpace;
  map.generateMipmaps=true;map.needsUpdate=true;map.anisotropy=4;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  return map;
}
function matting(parent,ground){
  const geom=new T.PlaneGeometry(2.65,2.32,128,112);
  const pos=geom.attributes.position,uv=geom.attributes.uv;
  const shade=new T.BufferAttribute(new Float32Array(pos.count*3),3);
  geom.setAttribute('color',shade);
  function seam(x,z){
    const fold=sin(14*x-7*z+sin(z*14))*.007+sin(5*z+23*x)*.004;
    const wave=sin(20*z+4*x+sin(x*5))*.006;
    return ground(x,z)+.052+fold+wave+.036*Math.max(0,sin(9*x+6*z))**7
      *(.18+.82*smooth(-1.18,-.6,z));
  }
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i)-.205,z=-pos.getY(i)-.42;
    pos.setXYZ(i,x+.016*sin(z*9+x*4),seam(x,z),z+.019*cos(x*13+z));
    uv.setXY(i,x*3.6,z*3.6+.14*x);
    const tin=1-smooth(.015,.09,Math.max(Math.abs(x+.795)-.16,Math.abs(z+1.305)-.117));
    const cup=1-smooth(.035,.101,hypot(x+.436,z+1.355));
    const value=1-.65*Math.max(tin,cup);
    shade.setXYZ(i,value,value,value);
  }
  geom.computeVertexNormals();
  const cotton=new T.MeshStandardMaterial({map:textile(),vertexColors:true,roughness:1,side:T.DoubleSide});
  put(parent,geom,cotton);
  const edge=finish(0x822620);
  for(const z of [-1.58,.74]){
    const path=Array.from({length:128},(_,i)=>{
      const x=i*2.65/127-.205-1.325;
      return [x+.016*sin(z*9+x*4),seam(x,z),z+.019*cos(x*13+z)];
    });
    tube(parent,edge,path,.006);
  }
  return seam;
}

// Fine blades and fallen straw soften the trampled patch around the meal.
// Fade back into the existing managed grass density beyond the tree.
function straw(parent,mat,ground){
  const rand=rng(874),tufts=new Batch();
  const palette=[0xaa894a,0xc39b5c,0x847641,0x69783d,0xecd18a].map(x=>new T.Color(x));
  for(let i=0;i<2450;i++){
    const x=rand()*11-5.5,z=rand()*10-7;
    const edge=Math.max(Math.abs(x+.2)-1.37,Math.abs(z+.42)-1.17);
    if(edge<.095||hypot(x,z)>6.1)continue;
    const base=ground(x,z)-.024;
    const tone=palette[Math.floor(rand()*palette.length)];
    const h=(.056+rand()*.28)*(.65+.35*sin(x*2-z))*smooth(-.2,.76,edge);
    for(let j=0;j<7;j++){
      const a=rand()*2*PI,u=cos(a),v=sin(a);
      const len=h*(.65+rand()*.58),fold=.09+rand()**2;
      const w=.0018+.0032*rand();
      const first=tufts.p.length/3;
      const n=V(.53*u,.85,.53*v);
      for(const [t,side] of [[0,-1],[0,1],[.55,1],[.55,-1],[1,0]]){
        const d=.023+len*t*t*fold,y=base+t*len*(1-.39*t*fold);
        const p=V(x+u*d-v*side*w,y,z+v*d+u*side*w);
        tufts.add(p,n,tone,.39+.69*t,0,0,.36*len*t,.38*len*t*t);
      }
      tufts.quad(first,first+1,first+2,first+3);
      tufts.index[0].push(first+2,first+4,first+3);
    }
  }
  tufts.commit(parent,'Wiry grass',mat.blades,mat.woodDepth,true);
}

// The guide's scuffed enamel mug and a lunch tin open towards the shade.
function breakfast(parent){
  const white=finish(0xede0c2,.37,.09),navy=finish(0x242c55,.28,.22);
  const brown=finish(0x362217,.19);
  const steel=finish(0xb7b6a9,.39,.41);
  const mug=group(parent,-.436,0,-.078,.33);
  spindle(mug,white,[[0,0],[.038,0],[.041,.004],[.045,.096],[.042,.098],[.039,.012],[0,.012]]);
  put(mug,new T.TorusGeometry(.043,.003,8,48),navy,0,.097).rotation.x=PI/2;
  put(mug,new T.CylinderGeometry(.042,.04,.004,40),brown,0,.079);
  tube(mug,white,[[-.04,.077,0],[-.065,.083,0],[-.074,.058,0],[-.062,.027,0],[-.04,.02,0]],.005);
  rod(mug,steel,[.007,.027,-.022],[.057,.143,-.026],.003);
  const box=group(parent,-.795,.012,-.026,-.13);
  round(box,steel,0,0,0,.34,.011,.235,.005);
  for(const side of [-1,1]){
    round(box,steel,.167*side,.033,0,.006,.071,.229,.002);
    round(box,steel,0,.033,side*.115,.334,.071,.006,.002);
  }
  const lid=group(box,0,.069,-.115);
  lid.rotation.x=.184;
  round(lid,steel,0,.005,-.114,.346,.014,.24,.008);
  round(lid,steel,0,.013,-.115,.302,.008,.197,.004);
  // Orange wedges. Pith under the skin, fine divisions between segments.
  const skin=finish(0xf79216,.66),pith=finish(0xfbe5ad),juice=finish(0xf9a71d,.48);
  for(let k=0;k<7;k++){
    const orange=group(box,(k%3)*.095-.106,.052+Math.floor(k/3)*.026,
      (k%2)*.064-.036,.63*sin(k*4.56)+.43);
    orange.rotation.x=.84+.23*sin(k);
    orange.rotation.z=-.16*sin(.47*k);
    for(const [radius,z,mat] of [[.061,0,skin],[.058,.004,pith],[.054,.005,juice]]){
      const disk=put(orange,new T.CylinderGeometry(radius,radius,.025,22,1,false,PI/2,PI),mat,0,0,z);
      disk.rotation.x=PI/2;
    }
    for(let j=1;j<5;j++){
      const angle=j*PI/5;
      rod(orange,pith,[0,0,.0178],[cos(angle)*.054,sin(angle)*.054,.0178],.0006);
    }
  }
}

function binoculars(parent){
  const shell=finish(0x26251f,.75,.18),ring=finish(0x191916,.49,.12),brass=finish(0x8b7450,.37,.42);
  const glass=finish(0x19232a,.16,.51);
  glass.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 d=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      outgoingLight+=mix(vec3(.01,.008,.006),vec3(.076,.112,.16),smoothstep(.04,.56,d.y));
      #include <opaque_fragment>
    `);
  };
  const pair=group(parent);
  const strap=finish(0x553c2a,.9);
  const path=[[.094,.024,-.015],[.16,.001,.04],[.31,.005,.005],[.422,.021,.09],
    [.412,.005,.213],[.24,.018,.226],[.12,.015,.18],[-.067,.01,.156],[-.157,.005,.11],[-.1,.024,-.04]];
  tube(pair,strap,path,.006);
  for(const side of [-1,1]){
    const body=group(pair,.057*side,0,0);
    const turn=(axis,geo,mat,z)=>{
      const m=put(body,geo,mat,0,.051,z);
      m.rotation.x=axis;return m;
    };
    turn(PI/2,new T.CylinderGeometry(.047,.034,.144,32),shell,.014);
    turn(PI/2,new T.CylinderGeometry(.048,.048,.016,32),ring,.086);
    turn(PI/2,new T.CylinderGeometry(.045,.045,.003,32),brass,.078);
    turn(PI/2,new T.CylinderGeometry(.025,.025,.046,32),ring,-.078);
    turn(0,new T.SphereGeometry(.042,32,16),glass,.094).scale.z=.14;
    round(body,shell,-.01*side,.056,-.028,.073,.081,.07,.019);
  }
  round(pair,ring,0,.061,-.015,.1,.039,.065,.009);
  put(pair,new T.CylinderGeometry(.019,.019,.043,32),brass,0,.073,.012).rotation.x=PI/2;
  put(pair,new T.CylinderGeometry(.018,.018,.047,32),ring,0,.073,.012).rotation.x=PI/2;
  return pair;
}

function stool(parent,cast){
  const wood=finish(0x65452a,.77),sling=finish(0x695b41,.95),pin=finish(0x594d3b,.48,.31);
  for(const side of [-1,1]){
    for(const k of [-1,1]){
      const z=.147*side;
      const a=side*(.2+k*.012);
      rod(parent,wood,[a,.004,k*z],[a,.421,-k*z],.018);
      rod(parent,pin,[a-.026,.209,0],[a+.026,.209,0],.009);
    }
    rod(parent,wood,[-.232,.421,side*.147],[.232,.421,side*.147],.021);
  }
  round(parent,sling,0,.422,0,.369,.036,.337,.012);
  return cast.picnic(parent);
}

// A low lateral limb breaks the sky over the sitting place. Its twigs
// and feathery fans use the same wind and shadow materials as the crown.
function shelter({wood,leaves}){
  const rand=rng(119);
  const bark=new T.Color(0x756153),olive=new T.Color(0x748454);
  function branch(points,radius){
    const curve=new T.CatmullRomCurve3(points);
    const n=points.length*3,sides=radius>.03?12:5;
    const {normals,binormals}=curve.computeFrenetFrames(n,false);
    const base=wood.p.length/3;
    for(let i=0;i<=n;i++){
      const t=i/n,p=curve.getPointAt(t);
      for(let j=0;j<=sides;j++){
        const a=2*PI*j/sides,rough=1+.08*sin(7*a+4*t)+.043*sin(4*a);
        const normal=normals[i].clone().multiplyScalar(cos(a)).addScaledVector(binormals[i],sin(a));
        const v=p.clone().addScaledVector(normal,radius*(1.04-.997*t)*rough);
        wood.add(v,normal,bark,.88*rough,j/sides,3*t,.05*t);
        if(i&&j){
          const q=base+(i-1)*(sides+1)+j-1;
          wood.quad(q,q+1,q+sides+2,q+sides+1);
        }
      }
    }
    return curve;
  }
  const limb=branch([V(1.64,1.34,-2.78),V(1.33,1.93,-3.18),V(.61,2.28,-3.69),
    V(-.38,2.35,-4.08),V(-1.26,2.46,-4.56),V(-2.58,2.08,-4.77),V(-3.76,2.43,-4.49)],.148);
  for(let i=1;i<=16;i++){
    const at=limb.getPointAt(.14+i*.052);
    const tip=at.clone().add(V(.73-1.4*rand(),-.27+.56*rand(),-1.85+2.75*rand()));
    const bend=tip.clone().lerp(at,.55).add(V(.14,.13,-.11));
    const twig=branch([at,bend,tip],.012+.032*rand());
    for(let j=0;j<9;j++){
      const start=twig.getPointAt(.29+.71*rand()),a=rand()*2*PI;
      const end=start.clone().add(V(.39*cos(a),rand()*.56-.25,.37*sin(a)));
      branch([start,start.clone().lerp(end,.51).add(V(.04,.035,0)),end],.008);
      for(let k=0;k<6;k++){
        const theta=a+k*2.4,w=.13+.125*rand();
        const forward=V(cos(theta),.45-rand(),sin(theta)).multiplyScalar(w);
        const right=V(-sin(theta),0,cos(theta)).multiplyScalar(w*.56);
        const tint=.7+.8*rand(),q=leaves.p.length/3;
        const u=Math.floor(rand()*4)/4,v=.25+Math.floor(rand()*3)/4;
        const n=V(.1,.9,.23).normalize();
        for(const [x,y] of [[-1,0],[1,0],[1,1],[-1,1]]){
          const p=end.clone().addScaledVector(forward,y).addScaledVector(right,x);
          leaves.add(p,n,olive,tint,u+(x+1)/8,v+y*.25,.055+.13*y,.19*y);
        }
        leaves.quad(q,q+1,q+2,q+3);
      }
    }
  }
}

export function createPicnic(scene,cast){
  const stop=along(HERD-19,-10.6),a=stop.angle+.257,c=cos(a),s=sin(a);
  const root=group(scene,stop.x,stop.y,stop.z,a);
  root.name='The picnic tree';
  const ground=(x,z)=>height(stop.x+x*c+z*s,stop.z-x*s+z*c)-stop.y;
  const clock={value:0},mat=materials(clock);
  const parts={wood:new Batch(),leaves:new Batch()};
  const base=V(2.22,ground(2.22,-2.53),-2.53);
  grove(38291,parts).acacia(base,7.85,1.38,3.48,true,true,{
    width:1.38,lean:.09,arch:.244,slope:.064,leaf:0x6a743c,bark:0x756153,fork:.248,flush:.96
  });
  shelter(parts);
  parts.wood.commit(root,'Umbrella thorn',mat.wood,mat.woodDepth,true);
  parts.leaves.commit(root,'Wind in the canopy',mat.leaves,mat.leafDepth,true);
  const bird=roller(root,ground);
  const chair=group(root,1.25,ground(1.25,-1.35)+.02,-1.35,-1.71);
  const seated=stool(chair,cast);
  const blanket=group(root),seam=matting(blanket,ground);
  straw(blanket,mat,ground);
  const mug=group(blanket,0,seam(-.436,-1.355)+.008,-1.277);
  breakfast(mug);
  const fieldGlasses=group(blanket,.044,seam(.044,-1.268)+.005,-1.268,.31);
  binoculars(fieldGlasses);
  const parked=along(HERD-24,-3.76);
  const cruiser=buildParked(scene,kit(),workshop,{bay:3});
  cruiser.position.set(parked.x,parked.y,parked.z);
  cruiser.rotation.set(parked.grade,parked.angle-.08,-.055,'YXZ');
  cruiser.visible=false;
  function clearance(x,z){
    const dx=x-stop.x,dz=z-stop.z;
    if(Math.abs(dx)>23||Math.abs(dz)>23)return 1;
    const u=dx*c-dz*s,v=dx*s+dz*c;
    const reach=hypot(u,v);
    const field=.54+.095*sin(u+v)+.055*sin(4*u-v);
    const view=field+(1-field)*smooth(7.,19.,reach);
    // A patch of closely grazed stems where the roller picks up food.
    // Lower the intervening tips along the sightline from the blanket.
    const k=Math.max(0,Math.min(1,(-3.326*u-8.61*v)/85.195));
    const short=smooth(.29,1.31,hypot(u+3.326*k,v+8.61*k));
    return view*(1-(1-short)*.95*smooth(.18,.72,k))*Math.min(smooth(.12,1.12,Math.max(Math.abs(u+.07)-1.54,Math.abs(v+.57)-1.13)),
      smooth(.65,1.48,hypot(u-base.x,v-base.z)));
  }
  function update(t,station,active,above,lens,yaw){
    clock.value=t;
    root.visible=active||above||Math.abs(station-HERD)<325;
    cruiser.visible=active||above;
    if(!root.visible)return;
    const close=active||above||Math.abs(station-HERD)<78;
    chair.visible=blanket.visible=close;
    fieldGlasses.visible=lens<.28||!active;
    if(close){seated(t,active?yaw:null);bird.update(t)}
  }
  function view(camera,yaw,pitch,aspect,lens){
    camera.position.set(0,.757+.094*lens,0);
    camera.rotation.set(pitch-.096,-yaw,0,'YXZ');
    camera.fov=60+Math.max(0,1.56-aspect)*20;
    root.updateMatrixWorld(true);
  }
  return {root,view,update,clearance,bird,mug,fieldGlasses,tea:seated.tea};
}
