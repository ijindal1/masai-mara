import {yieldToBrowser} from './scene-loading.js';
import {finishSurface} from './mesh-surface.js';
import {morningStand} from './verge.js';
import {height as approachGround} from './route.js';
import {hewnLogs} from './adze.js';
import {roomLight} from './room-light.js';
import {localCamp,drop} from './forecourt.js';
import {localFinishes} from './surfaces.js';
import {buildReception} from './reception.js';
import {buildParked} from './parked.js';
import {courtLight} from './coachwork.js';
import {campParking} from './parking.js';
import {buildGarden} from './flora.js';
import {buildFootpaths} from './footpaths.js';
import {gardenTable,breakfastService} from './hospitality.js';
import {buildIsokon} from './isokon.js';
import {eveningCanvas} from './lamplight.js';
import {buildHearth} from './hearth.js';
import {tents} from './camp-layout.js';
import {nesting} from './nesting.js';
import {morningFlock} from './weavers.js';
import {dressTent} from './guest.js';
import * as T from 'three';
import {keyMotion} from './room-key.js';

// World dimensions are metres. +Z is the incoming approach, Y is up.
const V = (x,y,z) => new T.Vector3(x,y,z);
const tau = Math.PI*2;
function seed(n) {
  return () => (n = Math.imul(1664525,n) + 1013904223 >>> 0) / 4294967296;
}

// Periodic value noise. Keeping the fibres in texture space lets the logs,
// canvas and reed courses read at the scale of the object, even on the move.
const cloths=new Map(),textureSize=384;
function weave(mode) {
  const rand=seed(731);
  const size=textureSize,texels=new Uint8Array(size*size*4);
  const field=new Float32Array(size*size);
  const octaves = mode==='timber' ? [[8,2,28],[32,4,40],[96,9,49],[212,22,51],[354,148,22]]
    : mode==='thatch' ? [[14,3,42],[64,5,56],[168,11,65],[320,8,52],[373,82,31]]
    : mode==='cloth' ? [[8,9,14],[45,53,14],[270,304,10]]
    : [[6,6,19],[21,21,20],[48,48,22],[127,126,35],[342,342,84]];
  for (const [nx,ny,a] of octaves) {
    const g=Float32Array.from({length:nx*ny},()=>a*(rand()-.5));
    for(let y=0;y<size;y++){
      const v=y/size*ny, i= Math.floor(v), i0=i*nx, i1=(i+1)%ny*nx, b=v-i;
      for(let x=0;x<size;x++){
        const u=x/size*nx,j=Math.floor(u),j1=(j+1)%nx,f=u-j;
        field[y*size+x]+= (1-b)*(g[i0+j]*(1-f)+g[i0+j1]*f) + b*(g[i1+j]*(1-f)+g[i1+j1]*f);
      }
    }
  }
  for(let k=0;k<field.length;k++){
    let n=field[k],x=k%size,y=(k-x)/size;
    if(mode==='cloth')n+=6*((x%3)+(y%3)-2);
    if(mode==='timber')n+=12*Math.cos(tau*11*x/size + .6*Math.sin(tau*3*y/size) + n*.01);
    if(mode==='thatch')n+=12*Math.abs(Math.sin(tau*y*2/size))-3;
    const light=Math.max(26,Math.min(255, (mode==='thatch'?187:218)+n+ (rand()-.5)*18));
    texels[k*4]=texels[k*4+1]=texels[k*4+2]=light;
    texels[k*4+3]=255;
  }
  return texels;
}
function surface(mode, grain, roughness=0.94) {
  // The four seeded patterns never change between camps. Reuse the
  // pixels, keeping each region's GPU handles independently disposable.
  if(!cloths.has(mode))cloths.set(mode,weave(mode));
  const tex=new T.DataTexture(cloths.get(mode),textureSize,textureSize,T.RGBAFormat);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.generateMipmaps=true;
  tex.anisotropy=4;
  tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.needsUpdate=true;
  return new T.MeshStandardMaterial({
    vertexColors:true, map:tex, bumpMap:tex, bumpScale:grain, side:T.DoubleSide,
    roughness, metalness:0
  });
}

function paintedSign() {
  const el=document.createElement('canvas');
  el.width=2048;el.height=256;
  const c=el.getContext('2d'), rand=seed(207);
  const bg=c.createLinearGradient(0,0,0,256);
  bg.addColorStop(0,'#352823'); bg.addColorStop(.17,'#674334');
  bg.addColorStop(.88,'#543830'); bg.addColorStop(1,'#38251b');
  c.fillStyle=bg;c.fillRect(0,0,2048,256);
  for(let i=0;i<2000;i++){
    c.fillStyle=rand()<.52?'rgba(0,0,0,.07)':'rgba(245,207,168,.053)';
    c.fillRect(rand()*2220-180,rand()*256,2+rand()*330,.4+rand()*1.7);
  }
  c.fillStyle='#30231d';c.fillRect(0,142,2048,3);
  // Paint each letter onto one of two horizontal planks. A small
  // variation in baseline and stroke width remains legible up close.
  const legend=(name,y,height,width,tracking)=>{
    c.font='500 '+height+'px Arial, Helvetica, sans-serif';
    c.textAlign='center';
    const letters=Array.from(name),advance=letters.map(ch=>c.measureText(ch).width+tracking);
    c.save();c.translate(1024,y);c.scale(width/advance.reduce((s,a)=>s+a,0),1);
    let x=-advance.reduce((s,a)=>s+a,0)*.5;
    for(let j=0;j<letters.length;j++){
      c.save();c.translate(x+advance[j]*.5,rand()*3-1.5);c.rotate(rand()*.026-.013);
      c.fillStyle=c.strokeStyle=rand()<.51?'#f5f0dc':'#fff8e7';
      c.lineWidth=2.1+rand()*1.65;
      c.strokeText(letters[j],0,0);c.fillText(letters[j],0,0);
      c.restore();x+=advance[j];
    }
    c.restore();
  };
  c.shadowColor='#160f0d';c.shadowOffsetY=2.1;c.shadowBlur=.5;
  legend('MASAI MARA NATIONAL RESERVE',120,134,1924,12.1);
  legend('SEKENANI GATE',224,92,814,12);
  c.shadowBlur=0;c.shadowOffsetY=0;
  c.fillStyle='rgba(60,40,20,0.3)';
  for(let i=0;i<8700;i++)c.fillRect(rand()*2048,rand()*256,rand()*8,rand()*2.6);
  for(let i=0;i<290;i++){
    const x=rand()*2048,y=rand()*256;
    c.fillStyle=rand()<.62?'rgba(39,26,19,.32)':'rgba(243,191,123,.18)';
    c.fillRect(x,y,9+rand()*73,.8+rand()*1.1);
    c.fillRect(x+9,y-1.2,4+rand()*21,.8);
  }
  const map=new T.CanvasTexture(el);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=8;
  return new T.MeshStandardMaterial({map,roughness:.83,side:T.DoubleSide,vertexColors:true});
}

function kit(){
  return {
    stone:surface('stone',.016), wood:surface('timber',.011),
    reeds:surface('thatch',.022), cloth:surface('cloth',.004),
    plain:new T.MeshStandardMaterial({vertexColors:true,roughness:.8,side:T.DoubleSide}),
    iron:new T.MeshStandardMaterial({vertexColors:true,roughness:.53,metalness:.31,side:T.DoubleSide}),
    sign:paintedSign(),
    flame:new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),
    shadow:new T.MeshBasicMaterial({
      vertexColors:true,transparent:true,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
      side:T.FrontSide
    })
  };
}

// One batch per finish per building. UV V always points along the beam or plank.
function workshop(parent,materials,n,onLantern) {
  const surfaces=new Map(), colors=new Map();
  const rand=seed(n),range=(a,b)=>a+(b-a)*rand();
  const tone=(col,s=1)=>{
    if(col.isColor)return s===1?col:col.clone().multiplyScalar(s);
    if(!colors.has(col))colors.set(col,new T.Color(col));
    const c=colors.get(col);
    return s===1?c:c.clone().multiplyScalar(s);
  };
  function sheet(m) {
    if(!surfaces.has(m))surfaces.set(m,{p:[],u:[],c:[],i:[]});
    return surfaces.get(m);
  }
  function vertex(buf,point,u,v,color,alpha) {
    buf.p.push(point.x,point.y,point.z);
    buf.u.push(u,v);
    const c=tone(color);
    buf.c.push(c.r,c.g,c.b);
    if(alpha!==undefined)buf.c.push(alpha);
  }
  function quad(m,color,a,b,c,d,u=1,v=1,du=0,dv=0) {
    const buf=sheet(m), i=buf.p.length/3;
    vertex(buf,a,du,dv,color);vertex(buf,b,du+u,dv,color);
    vertex(buf,c,du+u,dv+v,color);vertex(buf,d,du,dv+v,color);
    buf.i.push(i,i+1,i+2,i,i+2,i+3);
  }
  // A graded strip between two neighbouring rows. The four colours
  // are linear vertex samples, with a common edge across each seam.
  function ribbon(m,a,b,c,d,A,B,C,D) {
    const buf=sheet(m),i=buf.p.length/3;
    vertex(buf,a,0,0,A);vertex(buf,b,1,0,B);
    vertex(buf,c,1,1,C);vertex(buf,d,0,1,D);
    buf.i.push(i,i+1,i+2,i,i+2,i+3);
  }
  function tri(m,color,a,b,c,u=1,v=1) {
    const buf=sheet(m), i=buf.p.length/3;
    vertex(buf,a,0,0,color); vertex(buf,b,u,0,color);vertex(buf,c,u*.5,v,color);
    buf.i.push(i,i+1,i+2);
  }
  function box(m,color,x,y,z,w,h,d) {
    const X=x-w/2,Y=y-h/2,Z=z-d/2;
    const x1=X+w,y1=Y+h,z1=Z+d;
    const du=rand(),dv=rand();
    const face=(a,b,c,e,s,t,bias=1)=>{
      const col=tone(color,bias);
      if(m==='wood' && s>t)quad(m,col,b,c,e,a,t,s,du,dv);
      else quad(m,col,a,b,c,e,s,t,du,dv);
    };
    face(V(X,Y,z1),V(x1,Y,z1),V(x1,y1,z1),V(X,y1,z1),w,h);
    face(V(x1,Y,Z),V(X,Y,Z),V(X,y1,Z),V(x1,y1,Z),w,h);
    face(V(x1,Y,z1),V(x1,Y,Z),V(x1,y1,Z),V(x1,y1,z1),d,h);
    face(V(X,Y,Z),V(X,Y,z1),V(X,y1,z1),V(X,y1,Z),d,h);
    face(V(X,y1,z1),V(x1,y1,z1),V(x1,y1,Z),V(X,y1,Z),w,d,1.05);
    face(V(X,Y,Z),V(x1,Y,Z),V(x1,Y,z1),V(X,Y,z1),w,d,.69);
  }
  function beam(m,color,a,b,r1,r2=r1,sides=9,rough=0) {
    if(onLantern&&m==='flame')onLantern(a,b);
    const z=b.clone().sub(a),len=z.length();z.normalize();
    const tangent=z.clone().cross(Math.abs(z.x)<.91?V(1,0,0):V(0,0,1)).normalize();
    const normal=z.clone().cross(tangent);
    const edge=[],du=rand(),dv=rand(),s=Math.max(.15,(r1+r2)*Math.PI);
    for(let j=0;j<sides;j++){
      const t=tau*j/sides;
      const dir=tangent.clone().multiplyScalar(Math.cos(t)).addScaledVector(normal,Math.sin(t));
      edge.push([a.clone().addScaledVector(dir,r1*range(1-rough,1+rough)),b.clone().addScaledVector(dir,r2*range(1-rough,1+rough))]);
    }
    for(let k=0;k<sides;k++){
      const i=edge[k],j=edge[(k+1)%sides];
      quad(m,tone(color,range(1-rough,1+rough)),i[0],j[0],j[1],i[1],s/sides,len*.6,du+s*k/sides,dv);
      tri(m,tone(color,.68),a,j[0],i[0],r1,r1);
      tri(m,tone(color,.83),b,i[1],j[1],r2,r2);
    }
  }
  const log=(a,b,r,c=0x966541,taper=.95)=>beam('wood',c,a,b,r,r*taper,11,.075);
  function contact(x,z,w,d,alpha,y=.009) {
    const buf=sheet('shadow'),i=buf.p.length/3;
    vertex(buf,V(x,y,z),0,0,0x210e06,alpha);
    for(let j=0;j<20;j++){
      const t=tau*j/20;
      vertex(buf,V(x+w*Math.cos(t),y,z+d*Math.sin(t)),0,0,0x210e06,0);
      buf.i.push(i,i+1+(j+1)%20,i+j+1);
    }
  }
  function finish() {
    for(const [m,buf] of surfaces){
      const geom=new T.BufferGeometry();
      geom.setAttribute('position',new T.Float32BufferAttribute(buf.p,3));
      geom.setAttribute('color',new T.Float32BufferAttribute(buf.c,m==='shadow'?4:3));
      geom.setAttribute('uv',new T.Float32BufferAttribute(buf.u,2));
      geom.setIndex(buf.i);
      finishSurface(geom);
      const mesh=new T.Mesh(geom,materials[m]);
      mesh.name=parent.name+' · '+m;
      mesh.castShadow=mesh.receiveShadow= !['shadow','flame'].includes(m);
      parent.add(mesh);
    }
  }
  return {range,rand,tone,tri,quad,ribbon,box,beam,log,contact,finish};
}


// Vary course depths. A beveled, often chipped edge on each individual slab
// catches sidelight across the portal, including when the jeep passes under it.
export function buildGate(scene,materials) {
  const group=new T.Group();
  group.name='Sekenani Gate';
  scene.add(group);
  const tools=workshop(group,materials,471);
  const {range,rand,tone,tri,quad,box,beam,contact,finish}=tools;
  const log=hewnLogs(tools,472);
  const cx=3.2, cStone=[0xb49679,0xab7d56,0xb78b65,0xa37e5c,0xb99978,0xb3815d,0xb19b7d,0xa68165,0xb99d77,0x907863];
  function veneer(x,z,span,y0,y1,axis=1,side=0,brightness=1){
    const pos=(u,v,d)=>V(x+axis*u+side*d,v,z-side*u+axis*d);
    let y=y0;
    while(y<y1-.052){
      let h=range(.062,.179);
      if(y1-y-h<.09)h=y1-y;
      let u0=0;
      while(u0<span-.03){
        let w=range(.119,.542);
        if(span-u0-w<.18)w=span-u0;
        const x0=u0+.004,x1=u0+w-.004,b=y+.004,t=y+h-.004;
        const col=tone(cStone[Math.floor(rand()*cStone.length)],brightness*range(.74,1.17));
        const bevel=range(.005,.017),depth=range(.013,.046),du=rand(),dv=rand();
        const corners=[[x0,b+range(.01,.025)],[x0+range(.012,.045),b],[x1-range(.012,.05),b],[x1,b+range(.01,.025)],[x1,t-range(.01,.03)],[x1-range(.01,.04),t],[x0+range(.02,.05),t],[x0,t-range(.01,.03)]];
        const ring=corners.map(([u,v])=>{
          const ix=u+(u<(x0+x1)*.5?bevel:-bevel),iy=v+(v<(t+b)*.5?bevel:-bevel);
          return [pos(u,v,-.002),pos(ix,iy,depth+range(-.011,.011))];
        });
        for(let i=0;i<8;i++){
          const a=ring[i],d=ring[(i+1)%8];
          quad('stone',tone(col,i===5?.97:.72),a[0],d[0],d[1],a[1],w,h,du,dv);
        }
        const r=ring.map(p=>p[1]);
        quad('stone',col,r[1],r[2],r[5],r[6],w,h,du,dv);
        quad('stone',col,r[0],r[1],r[6],r[7],.035,h,du,dv);
        quad('stone',col,r[2],r[3],r[4],r[5],.035,h,du,dv);
        u0+=w;
      }
      y+=h;
    }
  }
  // Full-depth portals, limewashed tunnel walls, stonework on both ends.
  for (const [a,b] of [[-4.25,-2.8],[2.8,3.6],[9.2,10.65]]){
    const x=(a+b)*.5, w=b-a;
    box('stone',0xb8916a,x,2.25,0,w,4.5,6.4);
    box('stone',0x82634b,x,.285,0,w+.007,.57,6.41);
    contact(x,0,w+1.2,5.2,.78);
    for(const k of [-1,1]){
      box('stone',0x6d4e37,x,2.25,2.895*k,w+.018,4.5,.65);
      veneer(x-k*(w+.018)/2,3.22*k,w+.018,0,4.5,k);
      for(const s of [-1,1]) veneer(x+s*(w/2+.009),k*2.895+s*.325,.65,0,4.5,0,s,.94);
      box('wood',0x754932,x,4.45,k*3.3,w+.06,.14,.25);
    }
  }
  box('stone',0x76513b,cx,5.135,0,14.9,1.32,6.44);
  veneer(-4.25,3.22,14.9,4.5,5.8);
  veneer(10.65,-3.22,14.9,4.5,5.8,-1);
  for(let j=0;j<33;j++){
    box('wood',tone(0x744c35,range(.62,.89)),cx,4.45,3.11-j*.195,14.91,.066,.188);
  }
  for(const z of [3.12,1.47,0,-1.47,-3.12]){
    log(V(-4.4,4.324,z),V(10.8,4.324,z),.146,0x7c5038);
  }
  for(const s of [-1,1]){
    const x=s*2.776;
    box('wood',0x482f20,x,2.06,-.34,.09,1.72,.87);
    box('iron',0x202925,x-s*.045,2.06,-.34,.028,1.52,.68);
    box('stone',0xbba483,x-s*.042,1.20,-.34,.29,.088,1.01);
    for(const z of [-1.75,1.54])box('stone',0x9d7b5b,x,2.2,z,.05,4.38,.075);
    contact(0,2.2*s,4.2,3.1,.52);
  }
  for(const z of [-3.38,3.38]){
    const s=Math.sign(z);
    box('wood',0x533831,cx,5.15,z,8.02,1.045,.175);
    quad('sign',0xffffff,V(cx-s*3.96,4.65,z+s*.09),V(cx+s*3.96,4.65,z+s*.09),V(cx+s*3.96,5.65,z+s*.09),V(cx-s*3.96,5.65,z+s*.09));
    for(const i of [-1,1]) for(const y of [4.74,5.57]){
      const x=cx+3.9*i;
      beam('iron',0x8b7d64,V(x,y,z+s*.09),V(x,y,z+s*.11),.026,.026,6);
    }
  }
  // A setback of rough boards behind the front truss stops the
  // visitor looking right through the ridge into the sky at the back.
  for(const k of [-1,1]){
    const z=k*3.29;
    tri('wood',0x382719,V(cx-k*6.1,5.725,z),V(cx+k*6.1,5.725,z),V(cx,9.576,z),11,4);
    const r=seed(k+5127);
    for(let j=0;j<20;j++){
      const y=5.74+.181*j,v=y+.168+r()*.014;
      const lo=(9.574-y)/.629,hi=(9.574-v)/.629;
      const u=z+k*(.022+.029*r());
      const face=(x,h)=>V(cx+k*x,h,u);
      quad('wood',tone(0x34251c,.351+r()*.373),face(lo,y),face(hi,v),face(-hi,v),face(-lo,y),.21,hi*2,r(),r());
    }
    for(const s of [-1,1]){
      const run=(x,dy,dx=0)=>V(cx+s*(x+dx),9.53-.614*x+dy,k*3.546);
      log(run(.09,-.386),run(5.457,-.386),.092,0x523c2d);
      log(run(.09,-.76),run(4.733,-.76),.084,0x403125);
      log(run(.11,-1.09),run(3.98,-1.09),.07,0x403228);
    }
  }
  const roofH=x=>9.69-.614*x;
  for(let j=0;j<9;j++){
    const z=-3.81+.95*j;
    log(V(-3.13,5.923,z),V(9.53,5.889,z),.115,0x8e7656);
    log(V(cx-.012,5.83,z),V(cx+.046,9.53,z),.112,0xa0937e);
    for(const s of [-1,1]){
      log(V(cx,9.51,z),V(cx+s*8.14,4.51,z),.127,0x806248);
      log(V(cx+.039*s,5.91,z),V(cx+s*2.586,7.854,z),.094,0x94816d);
      if(j===0||j===8) {
        log(V(cx+s*5.72,5.88,z*.835),V(cx+s*5.72,5.88,z*1.05),.156,0x8d775e);
        for(let p=0;p<4;p++)beam('plain',0x3c281d,V(cx+s*(.18+.045*p),5.914,z),V(cx+s*(.19+.045*p),5.914,z),.129,.129,10);
      }
    }
  }
  box('wood',0x533722,cx,5.80,0,11.8,.1,6.58);
  for(const s of [-1,1]){
    for(let j=0;j<=10;j++){
      const x=j*.786;
      log(V(cx+s*x,roofH(x)-.095,-3.95),V(cx+s*x,roofH(x)-.095,3.95),.085,0x855632);
    }
    const place=(x,z,dy=0)=>V(cx+s*x,roofH(x)+dy,z);
    const L=8.29;
    // Reed mats are laid in overlapping courses.
    quad('reeds',0x805834,place(L,-4.1),place(L,4.1),place(0,4.1),place(0,-4.1),5,6);
    for(let i=0;i<12;i++){
      const a=i*L/12,b=(i+1)*L/12;
      quad('reeds',tone(0xb28857,range(.84,1.11)),place(b,-4.1,.2),place(b,4.1,.2),place(a,4.1,.134),place(a,-4.1,.134),6,1,rand(),rand());
      quad('reeds',0x684427,place(b,-4.1),place(b,4.1),place(b,4.1,.2),place(b,-4.1,.2),6,.17);
    }
    for(const q of [-1,1]){
      quad('wood',0x784e2c,place(0,q*4.09),place(0,q*4.09,.18),place(L,q*4.09,.18),place(L,q*4.09),.18,8);
      for(let j=0;j<1030;j++){
        const x=range(0,L),d=range(.11,.451)+.068*Math.cos(x*7)+.022*Math.sin(x*23),off=range(4.095,4.19)*q;
        const t=place(x,off,range(.1,.19));
        tri('plain',tone(0xa8835b,range(.16,1.63)*(.837+.163*Math.cos(x*7))),t,t.clone().add(V(.023*s,0,0)),place(x+d,off+range(-.06,.06),range(-.228,.093)));
      }
    }
    for(let j=0;j<580;j++){
      const z=range(-4.13,4.13);
      tri('plain',tone(0xba985f,range(.37,1.24)),place(L-.22,z,.2),place(L-.24,z+.04,.21),place(L+range(.02,.36),z+range(-.08,.08),range(-.31,.08)));
    }
  }
  // Loose ends weather from straw to grey along the exposed verge.
  for(const k of [-1,1]){
    const rr=seed(k+7975);
    for(let j=0;j<576;j++){
      const s=rr()>.5?1:-1,x=rr()*.77,edge=k*(4.1+rr()*.157);
      const fibre=(dx,y,d)=>V(cx+s*dx,roofH(dx)+y,edge+k*d);
      tri('plain',tone(0xb09670,.34+rr()*.81),fibre(x*.46,.17,.01),fibre(x*.46+.037,.18,.01),
        fibre(x+.09,-.31+rr()*.35,rr()*.108));
    }
  }
  log(V(cx,9.79,-4.17),V(cx,9.79,4.17),.182,0x795739);

  // Low side offices. Timber glazing bars divide six small dark panes.
  for(const s of [-1,1]){
    const x=cx+s*10.1;
    box('stone',0x6c543a,x,1.96,0,5.4,3.92,5.7);
    veneer(x-2.7,2.85,5.4,0,3.92);
    veneer(x+2.7,-2.85,5.4,0,3.92,-1);
    veneer(x+s*2.7,2.85*s,5.7,0,3.92,0,s);
    contact(x,0,5.1,5.1,.72);
    for(const k of [-1,1]){
      const outer=x+s*3.18;
      const inner=x-s*3.7;
      quad('reeds',0x887258,V(inner,3.86,k*3.26),V(outer,3.86,k*3.26),V(outer-s*2.06,5.75,0),V(inner,5.75,0),4,2.5);
      log(V(inner,3.79,k*3.19),V(outer,3.79,k*3.19),.112);
      for(const n of [-1,1]){
        const wx=x+n*1.33;
        box('wood',0x573725,wx,2.35,2.95*k,1.06,1.58,.16);
        box('iron',0x202828,wx,2.35,3.04*k,.91,1.39,.026);
        for(const y of [2.11,2.59])box('wood',0x704c2c,wx,y,3.063*k,.93,.054,.03);
        box('wood',0x704c2c,wx,2.35,3.07*k,.059,1.47,.04);
        box('stone',0xb49b7c,wx,1.55,k*3.016,1.28,.121,.285);
      }
    }
    tri('reeds',0x866747,V(x+s*3.18,3.86,3.26),V(x+s*3.18,3.86,-3.26),V(x+s*1.12,5.75,0),4,2);
    for(let j=0;j<7;j++){
      const z=4+j*1.81, xx=cx+s*(6.93+j*.153);
      const dx=.024*Math.sin(z*19),dz=.014*Math.cos(z*43);
      beam('stone',0xf3e6c9,V(xx,0,z),V(xx+dx,.802+dz,z+dz),.084,.077,10,.056);
      beam('stone',0x4e7759,V(xx+dx*.32,.266,z+dz*.32),V(xx+dx*.79,.623,z+dz*.79),.086,.084,10,.063);
      contact(xx,z,.24,.23,.44);
    }
  }
  // Left gate folds back against the wall. The other pair meets at the red shield.
  const iron=0x2e594f;
  for(const open of [false,true])for(const s of [-1,1]){
    const p=(u,y)=> open?V(s*2.54,y,2.41-u):V(6.4+s*u,y,2.59);
    for(let j=0;j<=16;j++){
      const u=.028+j*.165;
      const r=j%16?.022:.044;
      beam('iron',iron,p(u,.12),p(u,2.84),r,r,6);
      beam('iron',iron,p(u,2.79),p(u,2.98),.042,.003,5);
    }
    for (const y of [.166,1.42,2.63])beam('iron',iron,p(0,y),p(2.695,y),.052,.052,5);
    beam('iron',iron,p(2.68,2.54),p(.02,.91),.049,.049,5);
  }
  const badge=(x,y,z=.03)=>V(6.4+x,1.52+y,2.684+z);
  for(let i=0;i<32;i++){
    const edge=k=>badge(Math.cos(k*tau/32)*.42,Math.sin(k*tau/32)*.57,0);
    tri('iron',0x994434,badge(0,0,0),edge(i),edge(i+1));
  }
  // Hand-painted antelope silhouette.
  const ivory=0xf1e6cb;
  for(let j=0;j<18;j++){
    const rim=k=>badge(-.034+Math.cos(k*tau/18)*.189,.014+Math.sin(k*tau/18)*.071);
    tri('plain',ivory,badge(-.04,.014),rim(j),rim(j+1));
  }
  const stroke=(a,b,r,r2=r)=>beam('plain',ivory,badge(...a),badge(...b),r,r2,5);
  for(const x of [-.18,-.12,.079,.131]) {
    stroke([x,0],[x-.01,-.11],.017,.011);
    stroke([x-.01,-.11],[x+.007,-.231],.011,.007);
  }
  stroke([-.19,.056],[-.262,-.055],.013,.006);
  stroke([.095,.029],[.17,.18],.054,.029);
  stroke([.143,.184],[.254,.154],.042,.019);
  for(const x of [.12,.178]){
    stroke([x,.182],[x-.05,.27],.012,.009);
    stroke([x-.05,.27],[x-.058,.343],.009,.002);
  }
  // Wheel islands and chipped paint.
  for(const x of [-2.56,3.2,8.96]){
    const centre=x===3.2,w=centre?1.52:.66;
    const reach=centre?4.25:10;
    box('stone',0xb29b7a,x,.07,0,w,.14,reach*2);
    if(centre) for(const z of [-reach,reach])beam('stone',0xf1bc54,V(x,0,z),V(x,.146,z),w*.5,w*.5,18);
    for(let z=-reach;z<reach;z+=.5)for(const k of [-1,1]){
      const X=x+k*(w-.12)/2;
      const col=(x!==8.96||z>1||Math.floor(z)%2)?0xe8b552:0x534d45;
      box('stone',tone(col,range(.86,1.1)),X,.094,z+.25,.134,.164,.491);
      if(rand()<.77)box('stone',0x8d806c,X,.184,z+range(.04,.445),.097,.006,range(.023,.068));
    }
  }
  // Past the booths the centre island ends first. The right lane sweeps
  // in, then both outside kerbs disappear under loose gravel at the bend.
  // The returned edge runs at the level of the local survey up to 30 m.
  const blend=(t,lo,hi)=>T.MathUtils.smoothstep(t,lo,hi);
  // On approach the wheel islands continue beside the two rows of
  // marker posts. The near ends taper into the dust, behind the bonnet.
  for(const [aisle,start,end,entry] of [
    [-1,10,29.6],[0,4.25,15.48],[1,10,28.4],[-1,10,23.25,true],[1,10,22.7,true]
  ]){
    const side=aisle||1;
    const edge=(d,off,h)=>{
      if(entry){
        const v=blend(d,10,24.6);
        const x=side<0?-2.297-.974*v:9.19+1.02*v;
        return V(x+side*off,h,d);
      }
      const v=blend(d,9.89,28.4);
      const x=aisle<0?-2.296-.27*Math.sin(v*4.1):!aisle?
        2.336+.52*blend(d,6,16):9.19-5.94*v;
      return V(x+side*off,h-.00091*Math.max(0,d-22)**2,-d);
    };
    for(let z=start;z<end;){
      const length=range(.354,.618),u=range(-.012,.016),far=z+length;
      const worn=blend(z,end-(entry?3.74:aisle?7.76:2.36),end);
      const h=range(.113,.166)*(1-.879*worn);
      const lid=h+range(-.018,.018),height=range(.004,.02);
      const w=range(.162,.191);
      const p=edge(z,u,h),q=edge(far,u,lid);
      const r=edge(far,w+u,lid-height),s=edge(z,w+u,h-height);
      const chip=range(.702,1.136),peel=rand()<.251+.38*worn;
      const col=tone(peel?0xb5a282:0xf3be5c,chip);
      const tint=peel?0x897658:0xcfa45a;
      // The incoming strip follows +Z, the inner strip -Z. Match
      // the upper normals and keep a mottled return at both ends.
      const stripQuad=(color,a,b,c,d,u,v,x=0,y=0)=>{
        if(entry)quad('stone',color,b,a,d,c,u,v,x,y);
        else quad('stone',color,a,b,c,d,u,v,x,y);
      };
      stripQuad(col,p,q,r,s,length,w,rand(),rand());
      stripQuad(tone(col,.762),edge(z,u,-.076),edge(far,u,-.076),q,p,length,.163,rand(),rand());
      stripQuad(tone(col,.817),s,r,edge(far,u+w,-.076),edge(z,u+w,-.076),length,.15,rand(),rand());
      stripQuad(tone(tint,.67),s,p,edge(z,u,-.071),edge(z,u+w,-.071),w,.149);
      stripQuad(tone(tint,.73),q,r,edge(far,u+w,-.071),edge(far,u,-.071),w,.143);
      if(rand()<.76)contact(p.x,p.z+length*(entry?.4:-.4),.21,length*.86,.521);
      // Small chips at the exposed corner and chips caught in the dust.
      for(let j=0;j<3;j++){
        const a=range(.052,.851);
        const x=p.clone().lerp(q,a);x.y+=.0016;
        const b=x.clone().lerp(q,range(.046,.178));b.y+=.001;
        const c=x.clone().lerp(s.clone().lerp(r,a),range(.13,.51));
        tri('stone',tone(0xa89b83,range(.57,1.062)),x,b,c);
        const n=edge(z+length*rand(),u-range(.052,.244),.006);
        const size=range(.008,.039);
        const v=n.clone().add(V(size*.36,size*.5,size*.12));
        tri('stone',tone(0xae8762,range(.65,1.11)),n,v,n.clone().add(V(size,.001,size*.17)));
        tri('stone',0x78594b,n,v,n.clone().add(V(-.006,-.001,-size)));
      }
      z=far+range(.004,.015)+(rand()<.14?worn*range(.02,.197):0);
    }
  }
  finish();
}


// Capture the lantern centres while the paths are built. Every paver gets
// a static pool of warm light, including the lamps far ahead of the visitor.
// Nearby posts also illuminate the actual plants, clothing and faces.
function lightCamp(camp,paths,materials){
  const sources=[],pathLights=[];
  const add=(x,y,z,day,power,reach,colour=0xffb769,halo=0,priority=1)=>{
    const source={x,y,z,day,power,reach,colour,halo,priority,score:0,brightness:0};
    sources.push(source);
    return source;
  };
  const spill={value:0},paving=materials.stone.clone();
  paving.onBeforeCompile=shader=>{
    shader.uniforms.spill=spill;
    shader.vertexShader='attribute float warmPool; varying float warmth;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nwarmth=warmPool;');
    shader.fragmentShader='uniform float spill; varying float warmth;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
        outgoingLight+=diffuseColor.rgb*vec3(1.,.48,.18)*warmth*spill;
        #include <opaque_fragment>
      `);
  };
  buildFootpaths(paths,{...materials,stone:paving},(group,kit,seed)=>
    workshop(group,kit,seed,(a,b)=>{
      pathLights.push(add(a.x,(a.y+b.y)/2,a.z,0,3.6,5.6,0xffaf60,.87));
    }));
  for(const mesh of paths.children){
    if(mesh.material!==paving)continue;
    const g=mesh.geometry,p=g.attributes.position,values=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i);
      for(const post of pathLights){
        const d2=(x-post.x)**2+(z-post.z)**2;
        if(d2<36)values[i]+=.96*(1-d2/36)/(1+.94*d2);
      }
    }
    g.setAttribute('warmPool',new T.BufferAttribute(values,1));
  }
  // Reception, dining room, tent lamps and hurricane lanterns on the deck.
  add(-1.05,2.48,-5.75,9,5.6,5.9,0xffefdb);
  add(.18,2.73,-9.98,9,14,9,0xffc58d);
  // Window light from the garden, a smaller amber pendant to the right
  // and a soft rim from the airy passage behind the host's shoulder.
  add(1.38,2.47,-14.76,11.4,9.4,6.4,0xffefd7);
  add(2.24,2.21,-11.94,1.45,5.46,3.619,0xffbc77);
  add(3.37,2.48,-13.89,2.65,1.09,1.96,0xffdfb9,0,.73);
  add(0,3.1,-17.27,0,9,8);
  add(-29,2.7,-62,9,16,9,0xffc68d);
  add(-22.5,2.7,-62,9,16,9,0xffd8ab);
  // Table lanterns at the fire circle. They light the company on either
  // side, keeping their faces visible when the central flames subside.
  for(let i=0;i<4;i++){
    const a=Math.PI*(.25+.5*i);
    add(-2+4.97*Math.cos(a),.778,-51+4.97*Math.sin(a),0,.94,2.73,0xffb96d,1.02,2.1);
  }
  // Keep the room lit in the doorway while the deck still fills the view.
  add(37.37,2.13,-92.98,5,8.4,7.8,0xffc47b,0,1.92);
  add(41.14,2.30,-92.35,4.5,7.8,7.8,0xffcf94,0,1.92);
  for(const [id,x,z,yaw] of tents){
    for(const k of [-1,1]){
      const side=2.318*k;
      add(x+side*Math.cos(yaw)+6.266*Math.sin(yaw),.93,
        z-side*Math.sin(yaw)+6.266*Math.cos(yaw),0,id===17?5.6:3.6,6.4,0xffad57,.79);
    }
  }
  // A single additive draw for the scatter around the lantern glass. Keep
  // depth testing so a lamp behind a tent never shines through its walls.
  const points=[],diameters=[];
  for(const source of sources)if(source.halo){
    points.push(source.x,source.y,source.z);diameters.push(source.halo);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setAttribute('diameter',new T.Float32BufferAttribute(diameters,1));
  const pixels={value:720},resolution=new T.Vector2();
  const halos=new T.Points(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{pixels,spill},
    vertexShader:`
      attribute float diameter;
      uniform float pixels;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        p.xyz*=1.-.15/max(.2,length(p.xyz));
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(diameter*pixels*.5*projectionMatrix[1][1]/max(.1,-p.z),1.,230.);
      }`,
    fragmentShader:`
      uniform float spill;
      void main(){
        vec2 delta=gl_PointCoord-.5;
        float q=dot(delta,delta);
        float light=.71*exp(-82.*q)+.24*exp(-20.*q);
        gl_FragColor=vec4(1.,.51,.18,spill*light);
      }`
  }));
  halos.onBeforeRender=renderer=>{pixels.value=renderer.getDrawingBufferSize(resolution).y};
  camp.add(halos);

  // A fixed number of non-shadowing lights follows the nearest fixtures.
  // Fade each contribution before it gives its slot to a different source.
  const lamps=Array.from({length:4},()=>new T.PointLight(0xffb469,0,8,1.78));
  camp.add(...lamps);
  return (t,x,z,evening,night)=>{
    const warm=.24*evening+.76*night;
    spill.value=warm;
    halos.visible=warm>.001;
    for(const light of sources){
      const d2=(x-light.x)**2+(z-light.z)**2;
      light.brightness=T.MathUtils.lerp(light.day,light.power,warm)*(1-T.MathUtils.smoothstep(d2,81,289));
      light.score=light.priority*light.brightness/(4+d2);
    }
    sources.sort((a,b)=>b.score-a.score);
    const threshold=sources[lamps.length].score;
    lamps.forEach((lamp,i)=>{
      const src=sources[i];
      const gain=src.score>0?T.MathUtils.smoothstep(1-threshold/src.score,0,.17):0;
      lamp.position.set(src.x,src.y,src.z);
      lamp.color.setHex(src.colour);
      lamp.distance=src.reach;
      lamp.intensity=gain*src.brightness*(src.halo?1+.025*Math.sin(t*7.4+src.x):1);
    });
  };
}

export async function addPlaces(scene,end,cast) {
  const materials=kit();
  const gate=new T.Group(),camp=new T.Group();
  scene.add(gate,camp);
  gate.name='Sekenani · portal';
  buildGate(gate,localFinishes(materials));
  // This copy belongs only to the transfer. The regional scene already
  // has this same fruit stand with its fence and bicycles in town7.
  const kiosk=morningStand(scene,{height:approachGround},materials,workshop,true);
  await yieldToBrowser();
  camp.name='Sarova grounds';
  camp.position.set(end.x,end.y,end.z);
  camp.rotation.y=end.angle;
  const section=(name)=>{
    const area=new T.Group();area.name=name;camp.add(area);return area;
  };
  const entry=section('Arrival lodge'),pool=section('Isokon terrace'),fire=section('Fire circle');
  const garden=buildGarden(camp);
  await yieldToBrowser();
  const people=cast(camp),lunch=gardenTable(pool);
  const {key,receptionLight}=buildReception(entry,materials,workshop);
  const offer=keyMotion(key);
  await yieldToBrowser();
  const car=buildParked(camp,materials,workshop,{bay:1});
  const turnout=section('Reception parking');
  campParking(turnout,materials,workshop);
  const lights=lightCamp(camp,section('Paths and lanterns'),materials);
  const water=buildIsokon(pool,materials,workshop),hearth=buildHearth(fire,materials,workshop);
  await yieldToBrowser();
  // Keep the hearth light in the lighting rig even when its mesh is culled.
  const firelight=fire.getObjectByProperty('isPointLight',true);
  if(firelight)camp.attach(firelight);
  const weavers=morningFlock(camp),tree=nesting(camp);
  const linen=eveningCanvas(materials);
  const plots=tents.map(([id,x,z,yaw])=>tent(camp,[15,16,20].includes(id)?linen.material:materials,x,z,yaw,1,id===17));
  const setRoomLight=roomLight(camp,[entry,pool,plots[0].group]);
  function animate(t,x,z,walk,evening,night){
    setRoomLight();
    courtLight(end.angle-camp.rotation.y,evening,night);
    garden(t,x,z);
    linen.light.value=(.064*evening+.82*night)*(1+.011*Math.sin(t*7));
    weavers(t,walk);tree(walk,t,night);
    people(t,walk,night,x,z);
    lights(t,x,z,evening,night);
    receptionLight(evening,night);
    car.visible=!!walk&&z>-43;
    turnout.visible=z>-43;
    entry.visible=z>-72;
    offer(walk);
    pool.visible=Math.hypot(x+26,z+47)<72;
    fire.visible=Math.hypot(x+2,z+51)<56;
    if(pool.visible){water(t,night);lunch(t,walk)}
    hearth(t,evening);
    for(const {group,door,serve} of plots){
      if(serve)serve(t,walk);
      group.visible=Math.hypot(x-group.position.x,z-group.position.z)<68;
      if(door)door(walk?.unlocked);
    }
    const glow=1+.07*Math.sin(t*13)+.04*Math.sin(t*24.7);
    materials.flame.color.setRGB(glow*(1+night*.55),glow*(.94+night*.24),glow*.8);
  }
  // Keep a single set of people, lanterns and garden geometry. Moving
  // between car and foot changes the observer and the coordinate frame.
  function update(t,s,remaining,above,walk,evening,night=0){
    if(camp.parent!==scene){
      scene.add(camp);
      camp.position.set(end.x,end.y,end.z);
      camp.rotation.y=end.angle;
    }
    gate.visible=!above&&s<580;
    kiosk.visible=gate.visible&&s<324;
    camp.visible=!above&&remaining<127;
    if(camp.visible)animate(t,walk?.x??0,walk?.z??remaining,walk,evening,night);
  }
  update.onMap=(world,ctx,t,p,night)=>{
    const d=Math.hypot(p.x-drop.x,p.z-drop.z);
    if(!ctx.free||d>292){
      if(camp.parent===world)camp.visible=false;
      return;
    }
    if(camp.parent!==world){
      world.add(camp);
      camp.position.set(drop.x,ctx.height(drop.x,drop.z),drop.z);
      camp.rotation.y=drop.angle;
    }
    camp.visible=true;
    const point=localCamp(p.x,p.z);
    const evening=T.MathUtils.smoothstep(Math.abs((ctx.hour??14)-12),4.9,6.42);
    animate(t,point.x,point.z,null,evening,night);
    if(d>88){
      pool.visible=fire.visible=false;
      for(const {group} of plots)group.visible=false;
    }
  };
  update.grounds=camp;
  update.hearth=hearth;
  return update;
}

function tent(scene,materials,x,z,angle,scale,main) {
  const group=new T.Group();
  group.name=main?'Tent 17':'Guest tent';
  group.position.set(x,0,z);group.rotation.y=angle;
  group.scale.setScalar(scale);
  scene.add(group);
  const {range,rand,tone,tri,quad,box,beam,log,contact,finish}=workshop(group,materials,5523+x);
  const timber=0x815334, canvas=main?0xe2c395:0xc5a780;
  const deck=.635;
  // A raised, weathered timber deck. Leave seams between the individual boards.
  contact(0,0,8.3,9.9,.97);
  contact(0,5.5,7.2,3.95,.67);
  box('wood',0x301e19,0,.239,0,8.04,.46,11.15);
  for(let i=0;i<52;i++){
    const a=i*.244-6.07;
    box('wood',tone(0x986d4d,range(.69,1.14)),0,.579,a,9.14,.107,.239);
  }
  for(const s of [-1,1]){
    box('wood',0x734a34,0,.45,s*6.49,9.16,.18,.138);
    box('wood',0x72482c,s*4.46,.45,0,.14,.19,12.88);
    for(let i=-2;i<=2;i++){
      log(V(i*2.19,0,6.31*s),V(i*2.19,.47,6.31*s),.122,timber);
      log(V(s*4.33,0,i*2.85),V(s*4.33,.49,i*2.85),.139,timber);
    }
  }
  for(let j=0;j<3;j++){
    const d=7.52-j*.396, h=.157*(j+1);
    box('wood',0x74432b,0,h*.5,d,2.63,h,.392);
    box('wood',tone(0xac8061,range(.78,1.1)),0,h-.023,d+.025,2.71,.061,.437);
    for(const s of [-1,1])for(let i=0;i<2;i++){
      beam('iron',0x4d372b,V(s*1.226,h,d-.115+i*.23),V(s*1.226,h+.012,d-.115+i*.23),.015,.015,6);
    }
  }
  contact(0,7.37,2.52,1.172,.55);

  // Quadrilateral fabrics. Each tie-down draws a long crease to the corner.
  function fabric(nx,ny,material,tint,p,u,v,du=0,dv=0){
    let a=[];
    for(let j=0;j<=ny;j++){
      const b=[];
      for(let i=0;i<=nx;i++){
        b[i]=p(i/nx,j/ny);
        if(i*j)quad(material,tint,a[i-1],a[i],b[i],b[i-1],u/nx,v/ny,du+u*(i-1)/nx,dv+v*(j-1)/ny);
      }
      a=b;
    }
  }
  const corner=(i)=>[[-5.07,6.27],[5.07,6.27],[5.07,-6.03],[-5.07,-6.03]][i%4];
  for(let j=0;j<4;j++){
    const [x1,z1]=corner(j),[x2,z2]=corner(j+1), len=Math.hypot(x2-x1,z2-z1);
    const fly=(u,v)=>{
      const sag=Math.sin(Math.PI*u), tension=Math.sin(v*Math.PI);
      const folds=(.045*Math.sin(u*17*Math.PI)+.021*Math.sin(u*49*Math.PI))*(1-sag*.68);
      const h=6.62-2.82*v-.65*tension-.34*v*sag+.05*v*Math.sin(u*7*Math.PI)+v*folds;
      return V(v*(x1+u*(x2-x1)),h,v*(z1+u*(z2-z1))+.61*(1-v));
    };
    const n=main?56:20;
    fabric(n,main?18:7,'cloth',tone(canvas,[1,.86,.92,.98][j]),fly,len,6.2);
    fabric(n,2,'cloth',0xb79069,(u,v)=>fly(u,1).add(V(.025*Math.sin(u*tau*10)*v,-.145*v-.025*Math.sin(u*tau*9)*v,0)),len,.17);
    for(let u=0;u<1;u+=.25){
      for(let q=0;q<8;q++)beam('cloth',0xaa885f,fly(u,q/8),fly(u,(q+1)/8),.016,.015,4);
    }
    const tip=fly(0,1);
    const base=V(x1*.91,deck,z1*.92),top=V(x1*.938,3.758,z1*.966);
    log(base,top,.102,timber);
    log(top,tip,.058,timber);
    // Guylines, wooden sliders, and stakes.
    const foot=V(x1*1.49,.16,z1*1.41);
    const rope=(a,b,r=.012)=>beam('cloth',0xc6ae78,a,b,r,r,5);
    const along=t=>tip.clone().lerp(foot,t);
    rope(tip,foot);
    beam('wood',0x6c482b,foot.clone().add(V(-.06,-.19,0)),foot.clone().add(V(.06,.14,0)),.04);
    beam('wood',0x9b744e,along(.72),along(.77),.03);
    rope(foot,along(.73).add(V(.045,0,.043)));
    for(let i=0;i<5;i++){
      const p=base.clone().lerp(top,.86+i*.014);
      rope(p,p.clone().add(V(0,.028,0)),.104);
    }
    if(j===0)for(const s of [-1,1]){
      const p=V(2*s,3.45,6.29),b=V(3.5*s,.11,8.935);
      rope(p,b,.01);
      log(b.clone().add(V(-.05,-.125,0)),b.clone().add(V(.06,.15,0)),.036);
    }
  }
  log(V(0,3.63,.61),V(0,6.815,.61),.123);
  beam('iron',0x775338,V(0,6.48,.61),V(0,6.79,.61),.211,.038,8);
  // Cotton walls, scalloped rolled shades and curtains gathered at the post.
  for(const s of [-1,1]){
    const shade=s>0?0x886447:0x775537;
    log(V(s*3.99,.53,3.84),V(s*4.01,3.59,3.84),.093);
    log(V(s*3.99,.53,-5.53),V(s*3.99,3.62,-5.53),.093);
    fabric(main?50:16,6,'cloth',shade,
      (u,v)=>V(s*(3.986+.055*Math.sin(20*tau*u)*Math.sin(Math.PI*v)),deck+v*2.88,-5.62+9.43*u),9.45,3);
    fabric(22,10,'cloth',0xc6a077,(u,v)=>{
      const gather=1-.71*Math.pow(Math.sin((v*.77+.14)*Math.PI),2);
      return V(s*(4.046-gather*(.19+u*1.68)),deck+v*2.924,3.931+.111*Math.sin(15.1*u)*(1-.37*v));
    },1.58,2.95);
    for(let i=0;i<3;i++){
      const y=1.76+i*.029;
      beam('wood',0x815e3d,V(s*4.13,y,3.995),V(s*3.38,y,4.027),.02);
    }
    // Low cream canvas safari chairs in shade.
    log(V(s*4.02,.62,6.126),V(s*4.05,3.64,6.13),.105,0x986645);
    contact(s*4.02,6.13,.35,.42,.5,.64);
  }
  box('cloth',0x55402e,0,2.02,-5.75,8.12,2.92,.051);
  quad('cloth',0x60452e,V(-4,3.58,-5.68),V(4,3.58,-5.68),V(4,3.58,3.79),V(-4,3.58,3.79),5,7);
  for(const z of [3.89,6.082]){
    log(V(-4.2,3.319,z),V(4.17,3.319,z),.079);
    for(let i=-2;i<=2;i++){
      const centre=i*1.63;
      fabric(18,8,'cloth',tone(0xc09c73,range(.78,.96)),(u,v)=>{
        const droop=Math.sin(u*Math.PI),p=v*tau;
        return V(centre+(u-.5)*1.659,3.307-.103*droop+.109*Math.cos(p)+.018*Math.sin(u*13.82),z+.155*Math.sin(p));
      },1.55,.7);
      beam('wood',0x805235,V(centre+.77,3.19,z+.125),V(centre+.77,3.49,z+.088),.024,.019,5);
    }
  }
  // Safari chairs with canted backs and crossed legs.
  function chair(x,z,angle,blanket) {
    const P=(a,h,d)=>V(Math.cos(angle)*a+Math.sin(angle)*d+x,deck+h,z+Math.cos(angle)*d-Math.sin(angle)*a);
    const slat=(a,b,r)=>beam('wood',0xb07944,P(...a),P(...b),r,r,5);
    contact(x,z,.83,.82,.79,.641);
    for(const k of [-1,1]){
      const a=.343*k;
      slat([a,.002,-.236],[a,.681,.284],.039);
      slat([a,.002,.283],[a,.678,-.246],.037);
      slat([a,.267,-.164],[a,.962,-.378],.031);
      slat([a,.675,.346],[a,.675,-.343],.038);
      slat([-.348,.042,k*.25],[.348,.042,k*.25],.024);
      beam('iron',0x857661,P(a,.36,0),P(a*1.155,.36,0),.024,.023,7);
    }
    slat([-.34,.912,-.354],[.34,.912,-.354],.02);
    const col=0xb69565;
    fabric(12,4,'cloth',col,(u,v)=>P((u-.5)*.65,.409-.042*Math.sin(Math.PI*u),v*.529-.23),.66,.48);
    fabric(14,5,'cloth',0xc5a574,(u,v)=>P((u-.5)*.72,.48+v*.466,-.209-.123*v-.072*Math.sin(u*Math.PI)),.72,.48);
    if(!blanket)return;
    // Woven patterned wool throw draped over the right side.
    const wool=(u,v)=>{
      const d=Math.min(1,v/.53),h=Math.max(0,(v-.53)/.47);
      return P(.001+u*.344+.022*Math.sin(v*13),1.016-.527*d-.071*h+.012*Math.cos(u*22),-.395+.189*d+.512*h+.027*Math.cos(u*23));
    };
    const swatch=[0xcd3821,0xb11f1c,0x90211b,0x402324,0xe89753,0x752123,0xcc341e,0xc72718];
    const N=34,M=31;
    for(let j=0;j<M;j++)for(let k=0;k<N;k++){
      const u=k/N,v=j/M;
      const c=tone(swatch[k%8],(j%9===2?.48:1)*(k%7?1:.73));
      quad('cloth',c,wool(u,v),wool(u+1/N,v),wool(u+1/N,v+1/M),wool(u,v+1/M));
    }
    for(let k=0;k<31;k++){
      const p=wool(k/31,1);
      beam('cloth',0xc3371f,p,p.clone().add(V(0,range(-.18,-.087),.041)),.008,.002,4);
    }
  }
  chair(-1.938,4.957,.31,false);
  chair(1.736,5.121,-.47,true);
  const topY=1.154;
  beam('wood',0x906039,V(.76,topY-.065,5.312),V(.76,topY,5.312),.417,.416,21);
  for(let j=0;j<3;j++){
    const a=j*tau/3;
    log(V(.76+.321*Math.cos(a),deck,5.312+.321*Math.sin(a)),V(.76+.223*Math.cos(a),topY-.03,5.312+.223*Math.sin(a)),.034);
  }
  if(!main){
  beam('plain',0xf0e9d6,V(.805,topY,5.29),V(.805,topY+.123,5.29),.057,.06,12);
  beam('plain',0x21314c,V(.805,topY+.121,5.29),V(.805,topY+.13,5.29),.062,.062,12);
  }
  contact(.76,5.312,.67,.62,.53,.641);
  // Hurricane lanterns on the deck. Their lights come from the nearby fixture pool.
  for(const s of [-1,1]){
    const p=(d,h)=>V(s*2.318+d,deck+h,6.266);
    const iron=0x444138;
    contact(s*2.318,6.266,.282,.25,.66,.641);
    beam('iron',iron,p(0,0),p(0,.12),.143,.112,16);
    beam('plain',0xcdad76,p(0,.111),p(0,.319),.089,.073,12);
    beam('iron',iron,p(0,.316),p(0,.425),.132,.072,16);
    beam('iron',iron,p(0,.427),p(0,.454),.083,.061,14);
    for(const k of [-1,1]) {
      beam('iron',iron,p(.12*k,.068),p(.111*k,.354),.014,.013,6);
      beam('iron',iron,p(.111*k,.354),p(.063*k,.516),.009,.008,6);
      beam('iron',iron,p(.063*k,.516),p(0,.536),.008,.006,6);
    }
    beam('flame',0xffd79b,p(0,.149).add(V(0,0,.076)),p(0,.24).add(V(0,0,.081)),.031,.006,8);
  }
  finish();
  return {group,door:dressTent(group,materials,workshop,main),serve:main?breakfastService(group):null};
}

export {kit,workshop};
