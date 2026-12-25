import * as T from 'three';
import {links,tents} from './camp-layout.js';
const V=(x,y,z)=>new T.Vector3(x,y,z);

function lettering(parent,text,x,y,z,width,angle=0,colour='#482f1d'){
  const el=document.createElement('canvas');
  el.width=Math.round(225*width);el.height=64;
  const ctx=el.getContext('2d');
  ctx.fillStyle=colour;ctx.fillRect(0,0,el.width,64);
  for(let i=0;i<200;i++){
    ctx.fillStyle=i%2?'#f2c5850c':'#240e0624';
    ctx.fillRect((i*821)%el.width,(i*17)%64,el.width*.45,1);
  }
  ctx.fillStyle='#fff0c4';ctx.font='bold 40px Georgia,serif';ctx.textAlign='center';
  ctx.fillText(text,el.width/2,46,el.width-12);
  const map=new T.CanvasTexture(el);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const m=new T.Mesh(new T.PlaneGeometry(width,.28),new T.MeshStandardMaterial({map}));
  m.rotation.y=angle;m.position.set(x,y,z);
  parent.add(m);
}

// Uneven flagstones follow the same edges as the walking routes.
export function buildFootpaths(group,materials,workshop){
  const {quad,beam,box,tone,log,range,rand,contact,finish}=workshop(group,materials,5877);
  const tones=[0xc5a17b,0xc8ad88,0xd4b38a,0xb89975,0xcba582,0xb9946d];
  function lamp(x,z){
    contact(x,z,.4,.4,.74);
    log(V(x,.012,z),V(x,.69,z),.089,0x613b23);
    beam('iron',0x3d2e21,V(x,.61,z),V(x,.68,z),.14,.14);
    beam('flame',0xffe2a2,V(x,.68,z),V(x,.91,z),.105,.092);
    for(let k=0;k<4;k++){
      const a=x+.1*Math.cos(1.57*k),b=z+.1*Math.sin(1.57*k);
      beam('iron',0x4e4130,V(a,.67,b),V(a,.92,b),.012);
    }
    beam('iron',0x59422d,V(x,.91,z),V(x,1.025,z),.19,.021);
  }
  const stone=()=>tone(tones[Math.floor(rand()*tones.length)],range(.89,1.09));
  let side=1;
  for(const {x,z,dx,dz,len,a,b} of links){
    if(a==='jeep'||a==='entry'||a==='desk'||a==='steps'&&b==='deck'||a==='door'||a==='deck'||
      x<=-12||['fire','benches','embers','logs'].includes(a))continue;
    const f=(u,v,h)=>V(x+(u*dx-v*dz)/len,h,z+(u*dz+v*dx)/len);
    const width=b==='entry'?1.68:1.26;
    const rows=Math.ceil(len/.56);
    const height=b==='entry'?.028:range(.031,.042);
    let prev=[-width,-width*.51,0,width*.51,width];
    const end=b==='entry'?len+.98:len+.19;
    const from=a==='porch'?-.31:-.21;
    function paver(u,v,w,e,v2,e2,c,h){
      const p=[f(u,v,h),f(u,e,h),f(w,e2,h),f(w,v2,h)];
      quad('stone',c,...p,e-v,w-u,rand(),rand());
      for(let j=0;j<4;j++){
        const d=p[(j+1)%4],n=p[j];quad('stone',tone(c,.64),n,d,d.clone().setY(-.015),n.clone().setY(-.015));
      }
    }
    for(let i=0;i<rows;i++){
      const u=from+(end-from)*i/rows,w=from+(end-from)*(i+1)/rows;
      const next=[-width,range(-.68,-.39)*width,range(-.16,.16)*width,range(.39,.68)*width,width];
      for(let j=0;j<4;j++){
        paver(u+.003,prev[j]+.006,w-.003,prev[j+1]-.006,next[j]+.006,next[j+1]-.006,stone(),height+range(-.003,.003));
      }
      if(i>0&&i<rows-1)for(const k of [-1,1]){
        const edge=k*(width+.082);
        paver(u+.006,edge-.077,w-.007,edge+.077,edge-.077,edge+.077,tone(0x86694b,range(.79,1.1)),height+.026);
      }
      prev=next;
    }
    if(z<-19&&len>5&&b!=='fire'){
      const lampPoint=f(len*.42,side*1.71,0);
      lamp(lampPoint.x,lampPoint.z);side*=-1;
    }
  }
  // Landmark at the garden junction, visible from the back of the lodge.
  log(V(2.15,0,-29),V(2.15,2.27,-29),.107);
  const boards=['←   ISOKON  ·  POOL','FIRE CIRCLE   ↑','TENTS  15 – 20   →'];
  boards.forEach((label,i)=>{
    const y=2.01-i*.343;
    box('wood',0x5c432b,2.15,y,-28.89,2.34,.315,.093);
    lettering(group,label,2.15,y,-28.841,2.30);
  });
  for(const [id,x,z,a] of tents){
    const c=Math.cos(a),s=Math.sin(a);
    const u=x-1.76*c+s*8.4,v=z+1.76*s+c*8.4;
    log(V(u,0,v),V(u,1.4,v),.095);
    lettering(group,String(id),u+s*.158,1.12,v+c*.158,.58,a);
    const plate=new T.Mesh(new T.BoxGeometry(.63,.334,.085),new T.MeshStandardMaterial({color:0x4e3321}));
    plate.position.set(u+s*.111,1.12,v+c*.111);plate.rotation.y=a;group.add(plate);
    if(id===17)lamp(x+1.92,z+8.47);
  }
  finish();
}
