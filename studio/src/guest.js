import * as T from 'three';
import {roll,pageShots} from './album.js';

// A print from this stay, resting against a small timber support on the
// bedside table. Use the guest's own frame at its uncropped aspect ratio.
function bedsidePrint(room){
  const easel=new T.Group();easel.name='A photograph from my stay';
  easel.position.set(-.46,1.236,-2.76);
  easel.rotation.set(-.16,.18,0,'YXZ');
  room.add(easel);
  const backing=new T.Mesh(new T.BoxGeometry(1,1,.017),new T.MeshStandardMaterial({color:0xe6d5b6,roughness:.84}));
  const paper=new T.Mesh(new T.PlaneGeometry(),new T.MeshStandardMaterial({roughness:.67,emissive:0x120e08,emissiveIntensity:.04}));
  easel.add(backing,paper);
  const loader=new T.TextureLoader();
  let photo=null,latest=null;
  return ()=>{
    const p=pageShots()[0]??roll[0];
    if(!p){easel.visible=false;return}
    if(p===latest)return;
    latest=p;easel.visible=false;
    loader.load(p.url,map=>{
      if(p!==latest){map.dispose();return}
      const ratio=map.image.width/map.image.height;
      const width=Math.min(.295,.266*ratio),height=width/ratio;
      map.colorSpace=T.SRGBColorSpace;
      photo?.dispose();photo=map;
      paper.material.map=map;paper.material.needsUpdate=true;
      paper.scale.set(width,height,1);paper.position.set(0,height*.5+.031,.0093);
      backing.scale.set(width+.027,height+.045,1);backing.position.y=height*.5+.0225;
      easel.visible=true;
    });
  };
}
const V=(x,y,z)=>new T.Vector3(x,y,z);
const TAU=Math.PI*2;
export function dressTent(parent,materials,workshop,guest){
  const {box,quad,beam,contact,tone,range,finish}=workshop(parent,materials,630);
  const wood=0x71432a,ivory=0xfff1d7,brass=0xb78342;
  const timber=(x,y,z,w,h,d,c=wood)=>box('wood',c,x,y,z,w,h,d);
  const cushion=(x,y,z,w,h,d,col,angle=0)=>{
    // Lofted pillows with a separate piped edge.
    const make=(u,v,side)=>{
      const p=Math.max(0,Math.cos(Math.PI*u)*Math.cos(Math.PI*v));
      const offset=side*h*(.052+.448*Math.pow(p,.42))+.011*Math.sin(39*u+5*v)*Math.exp(-p*5);
      return V(x+u*w*(1-.07*(2*v)**4),y+offset*Math.cos(angle)-v*d*Math.sin(angle),z+offset*Math.sin(angle)+v*d*Math.cos(angle));
    };
    for(const sign of [-1,1])for(let i=0;i<16;i++)for(let j=0;j<10;j++){
      const u=i/16-.5,v=j/10-.5;
      const a=make(u,v,sign),b=make(u,v+.1,sign),c=make(u+.0625,v+.1,sign),e=make(u+.0625,v,sign);
      quad('cloth',col,a,b,c,e,w/16,d/10,u*w,v*d);
      if(i===0||i===15)beam('cloth',col,i===0?a:e,i===0?b:c,.013,.013,4);
      if(j===0||j===9)beam('cloth',col,j===0?a:b,j===0?e:c,.013,.013,4);
    }
  };
  // Timber-framed doors open from a raised veranda.
  for(const s of [-1,1]){
    timber(s*.91,1.96,3.796,.145,2.68,.157);
    timber(s*2.45,.8,3.796,3,.31,.14);
    timber(s*2.45,2.97,3.796,3,.46,.14);
    for(let j=0;j<26;j++){
      const xx=s*(1+j*.116);
      quad('cloth',tone(guest?0xd8b784:0x98794d,range(.84,1.08)),V(xx,.94,3.75),V(xx+.116*s,.94,3.75),
        V(xx+.116*s,2.8,3.79),V(xx,2.8,3.79));
    }
  }
  timber(0,3.05,3.79,2,.33,.14);
  const shutters=[];
  for(const s of [-1,1]){
    const leaf=new T.Group();parent.add(leaf);shutters.push(leaf);
    leaf.position.set(s*.843,.647,3.843);
    const w=workshop(leaf,materials,710+s);
    for(const x of [.049,.42,.79])w.box('wood',wood,-s*x,1.117,0,.078,2.23,.075);
    for(const y of [.05,.48,1.29,2.18])w.box('wood',wood,-s*.423,y,0,.846,.095,.079);
    w.box('wood',0x573622,-s*.422,.27,0,.79,.40,.041);
    w.box('iron',brass,-s*.773,1,0.044,.069,.29,.032);
    w.beam('iron',brass,V(-s*.772,1,.05),V(-s*.772,1,.143),.026,.042);
    w.beam('iron',brass,V(-s*.772,1,.144),V(-s*.638,1,.144),.026,.024);
    w.finish();
    const pane=new T.Mesh(new T.PlaneGeometry(.785,1.69),new T.MeshStandardMaterial({
      color:guest?0x79918a:0x181c1a,transparent:guest,opacity:guest?.32:1,side:T.DoubleSide,roughness:.25}));
    pane.position.set(-s*.422,1.318,0);leaf.add(pane);
  }
  if(!guest){finish();return}
  // Woven runner, a row of hand knotted tassels and thin borders.
  box('cloth',0xa23e23,.12,.647,-.99,1.66,.018,4.85);
  for(const s of [-1,1]){
    for(let i=0;i<6;i++)box('cloth',[0xf5deb3,0x512824,0xb6672c][i%3],.12+s*(.8-i*.035),.659,-.99,.023,.004,4.82);
    for(let i=0;i<42;i++)beam('cloth',0xe7c493,V(-.68+i*.039,.65,-.99+s*2.43),V(-.68+i*.039+range(-.022,.026),.64,-.99+s*range(2.47,2.54)),.009,.009,4);
  }
  for(let j=0;j<7;j++){
    const a=-3+j*.656;
    for(const [width,col,yy] of [[.47,0xf1c584,.665],[.38,0x2c3131,.668],[.24,0xb44c2d,.671],[.12,0xefb762,.674]])
      quad('cloth',col,V(.12-width,yy,a),V(.12,yy,a+.59*width),V(.12+width,yy,a),V(.12,yy,a-.59*width));
  }
  // Four-poster bed. Its long axis runs into the room, clear of the visitor.
  const bx=-2.15,bz=-1.95;
  contact(bx,bz,2.3,2.08,.82,.64);
  timber(bx,.88,bz,2.29,.34,2.57);
  timber(bx,1.35,bz-1.23,2.28,1.19,.115);
  for(let i=0;i<19;i++)timber(bx-1+i*.111,1.53,bz-1.16,.097,.787,.074,tone(wood,range(.84,1.4)));
  for(const s of [-1,1]){
    for(const k of [-1,1]){
      const a=bx+1.1*s,b=bz+1.23*k;
      beam('wood',wood,V(a,.64,b),V(a,3.16,b),.057,.044,10);
      beam('iron',brass,V(a,3.12,b),V(a,3.20,b),.066,.041,10);
      // Cotton mosquito net drawn into a knot, then flaring below the tie.
      const folds=(u,v)=>{
        const g=.19+2.36*(v-.45)**2;
        return V(a-s*(g*u*.67-.081+Math.sin(23*u)*g*.12),.718+2.433*v,b+k*(g*Math.sin(27*u)*.129+.067));
      };
      for(let j=0;j<26;j++)for(let h=0;h<18;h++){
        const u=j/26,v=h/18;
        quad('cloth',0xeadfc8,folds(u,v),folds(u+1/26,v),folds(u+1/26,v+1/18),folds(u,v+1/18),.08,.1);
      }
      beam('cloth',0x9e7248,V(a,1.754,b),V(a,1.826,b),.135,.135,10);
    }
    timber(bx+1.1*s,3.094,bz,.062,.07,2.53);
    timber(bx,3.094,bz+s*1.23,2.21,.07,.068);
    cushion(bx+s*.509,1.595,bz-.96,1.03,.33,.778,ivory,1.13);
    cushion(bx+s*.458,1.493,bz-.657,.76,.28,.565,s>0?0x963819:0xc88d4d,1.17);
  }
  box('cloth',ivory,bx,1.156,bz,2.132,.254,2.367);
  cushion(bx,1.264,bz+.15,2.16,.248,2.069,ivory);
  for(let i=0;i<26;i++){
    const col=[0x922711,0xb0351c,0x963220,0xcc491d,0x3d2720,0xeca348][i%6];
    const p=(u,v)=>V(bx+u*2.14,1.396-.064*(u*2)**4+.008*Math.sin(u*33+v),bz+.51+v*.024);
    for(let k=0;k<22;k++){
      const u=k/22-.5;
      quad('cloth',col,p(u,i),p(u,i+1),p(u+1/22,i+1),p(u+1/22,i),.086,.02);
    }
  }
  // Woven wall panel and a hand-carved wooden rail on the canvas side.
  const colours=[0x7c241d,0xcd5832,0x38231c,0xffcf80,0x8d301f,0x29342f];
  beam('wood',wood,V(-3.842,2.928,-2.687),V(-3.842,2.928,.184),.042,.042);
  for(let i=0;i<53;i++){
    const z=-2.53+.048*i,xx=-3.85+.018*Math.sin(i*.65);
    for(let j=0;j<23;j++){
      const q=Math.abs((i%18)-9)+Math.abs(j-11);
      const color=colours[(j===0||j===22||i<2||i>50)?2:(q%11<2?3:q%11<4?2:q%11===5?1:q%11>8?4:0)];
      box('cloth',tone(color,range(.86,1.14)),xx,2.89-j*.063,z,.009,.064,.049);
    }
    beam('cloth',0xc48753,V(xx,1.48,z),V(xx+.004,range(1.34,1.41),z),.012,.008,4);
  }
  // Fine brass reading-lamp shades with a stitched seam and trim.
  // Writing table, guidebooks and a lit reading lamp.
  timber(2.39,1.374,-2.2,2.39,.085,.846);
  for(const a of [1.33,3.45])for(const b of [-2.52,-1.91])timber(a,1,b,.079,.78,.079);
  for(let i=0;i<4;i++)box('cloth',[0x344536,0x792512,0xae6e32,0xe6dbbb][i],1.67,1.437+i*.057,-2.11,.43,.052,.355);
  for(const [x,z,h] of [[3.14,-2.355,1.43],[-.627,-2.986,1.235]]){
    if(x<0)timber(x,.927,z,.654,.61,.58);
    beam('iron',brass,V(x,h,z),V(x,h+.133,z),.153,.065,12);
    beam('iron',brass,V(x,h+.13,z),V(x,h+.536,z),.027,.019);
    beam('flame',0xffdc9f,V(x,h+.415,z),V(x,h+.729,z),.253,.158,32);
    for(const [y,r] of [[.415,.255],[.729,.162]]){
      beam('iron',brass,V(x,h+y,z),V(x,h+y+.012,z),r,r,32);
    }
    contact(x,z,.261,.247,.62,h+.012);
  }
  for(let i=0;i<5;i++)timber(1.12+i*.53,1.76,-5.5,.514,2.27,.215,0x6c4629);
  for(let i=0;i<9;i++)timber(-3.8+i*.485,1.9,-5.54,.046,2.55,.051);
  finish();
  const print=bedsidePrint(parent);
  let angle=0;
  return unlocked=>{
    if(unlocked)print();
    angle+=((unlocked?1.53:0)-angle)*.12;
    shutters[0].rotation.y=angle;shutters[1].rotation.y=-angle;
  };
}
