// Talek's shops face the road, under deep sheet-metal eaves. The nearby
// footprints and junction come from the map. The counters, lettering and
// street furniture are a study of market life, not surveyed businesses.
import * as T from 'three';
import {workshop} from './places.js';
import {local} from './workbench.js';
import {parkAtMarket} from './parking.js';
import {streetSurfaces} from './shopfronts.js';
const V=(...a)=>new T.Vector3(...a);
const {sin,cos,PI}=Math;
const iron=0x533e30,shade=0x291f19,umber=0x693e23,wheat=0xe4cb93;
const frontage=[
  ['REPAIRS','#dfb15c','#242523',0xe5c576,0x5f6554],
  ['DUKA','#246461','#ffe6aa',0x97bfac,0x277975],
  ['MARA STORES','#ad3922','#fff1dc',0xeecc9c,0xaf4630],
  ['CHAI','#f2dca2','#80352d',0xf0e1af,0x227582],
  ['FRESH PRODUCE','#355536','#fff2c6',0xe1c457,0x637a43],
  ['TALEK MARKET','#a53629','#fff1ce',0xecbb91,0xb7453f],
  ['TAILOR','#e8cd90','#363449',0xb5cccd,0x3b5d6d]
];
function signs(){
  const sheet=document.createElement('canvas');sheet.width=1024;sheet.height=176*frontage.length;
  const g=sheet.getContext('2d');
  let r=1212;const random=()=>((r=Math.imul(1664525,r)+1013904223|0)>>>0)/4294967296;
  for(const [i,[name,bg,ink]] of frontage.entries()){
    g.save();g.translate(0,i*176);
    g.fillStyle=bg;g.fillRect(0,0,1024,176);
    g.strokeStyle=ink;g.lineWidth=4;g.strokeRect(11,12,1002,152);
    g.textAlign='center';g.textBaseline='middle';
    g.font=i%3===0?'bold 133px Georgia':'900 128px Arial';
    g.shadowOffsetX=5;g.shadowOffsetY=3;g.shadowColor='#29180f77';
    g.fillStyle=ink;g.fillText(name,512,97,916);
    g.shadowColor='transparent';
    for(let j=0;j<3400;j++){
      g.fillStyle=random()>.38?'#461e0c24':'#ffedcb26';
      const u=random()*1024,v=random()*176;
      g.fillRect(u,v,random()**4*15+1,random()*4+1);
    }
    for(let j=0;j<11;j++){
      g.fillStyle='#582b181f';g.fillRect(random()*1024,0,random()*19,random()*127);
    }
    g.restore();
  }
  const map=new T.CanvasTexture(sheet);map.anisotropy=8;map.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({map,roughness:.85,vertexColors:true,side:T.DoubleSide});
}
function shops(b,n,x,y,z,width){
  const {box,beam,quad,range:r,contact,tone}=b;
  const [, , ,plaster,trim]=frontage[n],h=r(2.73,3.2);
  const span=width*.5,roof=n%2?0x968d7d:0x995d41;
  const p=(u,v,d)=>V(x+u,y+v,z+d);
  const panel=(m,c,u,v,d,w,t,f)=>box(m,c,x+u,y+v,z+d,w,t,f);
  panel('plaster',plaster,0,1.26,-1.54,width-.02,h+.7,3.1);
  panel('stone',0x947466,0,-.1,.7,width,.36,1.5);
  panel('plain',trim,0,.37,.03,width,.69,.085);
  panel('plain',shade,0,1.12,.09,width*.71,2.09,.062);
  // Counter and tins glimpsed inside. Deep jambs, iron gates and netting
  // leave strips of light, even when the awning is in direct sunlight.
  panel('wood',umber,.72,.51,.48,width*.45,.94,.68);
  panel('wood',0xb37741,.72,.993,.51,width*.46,.07,.73);
  for(let j=0;j<3;j++){
    const line=1.08+j*.37;
    panel('wood',0x764325,.37,line,.197,width*.51,.051,.173);
    for(let k=0;k<12;k++){
      const c=[0xd4bc5b,0x9d4026,0x718468,0xd8b892,0x32696a,0xe4a337][Math.floor(k/3+j+n)%6];
      panel('plain',tone(c,r(.36,.78)),.37+(k-5.5)*.18,line+.13,.172,.156,r(.15,.27),.081);
    }
  }
  for(const s of [-1,1]){
    const f=span*.88*s;
    panel('tin',trim,s*width*.408,1.12,.111,.137*width,2.13,.082);
    panel('iron',iron,s*width*.348,1.12,.15,.071,2.16,.094);
    beam('wood',0x5a3c2d,p(f,-.53,1.8),p(f,2.35,1.8),.068,.064,7,.025);
    beam('wood',0x704b31,p(f,1.8,1.8),p(f,2.36,1.12),.042,.038,6);
  }
  quad('tin',roof,p(-span,2.36,2.12),p(span,2.36,2.12),p(span,h-.33,-.06),p(-span,h-.33,-.06),width,2.2);
  quad('tin',roof,p(-span,h+.12,.22),p(span,h+.12,.22),p(span,h-.13,-3.5),p(-span,h-.13,-3.5),width,3.75);
  panel('wood',trim,0,2.284,2.09,width,.156,.092);
  panel('wood',iron,0,h-.18,.11,width,.84,.096);
  const scale=1/frontage.length;
  quad('marketPaint',0xfff3df,p(-span+.05,h-.566,.17),p(span-.05,h-.566,.17),
    p(span-.05,h+.21,.17),p(-span+.05,h+.21,.17),.996,scale-.002,.002,(frontage.length-1-n)*scale+.001);
  contact(x,z+.47,span*1.43,2.88,.69,y-.124);
  if(n===0)for(let i=0;i<7;i++){
    const a=x+span-1-(i>=4?.77:0),d=z+2.218+.07*sin(i),k=y+.013+.184*(i%4);
    // Leave a real hole through the spare tyres.
    const rim=(j,u,h)=>V(a+u*cos(j*PI/9),k+h,d+u*sin(j*PI/9));
    for(let j=0;j<18;j++){
      const u=j+1;
      quad('plain',0x262423,rim(j,.36,0),rim(j,.36,.17),rim(u,.36,.17),rim(u,.36,0));
      quad('plain',0x363230,rim(j,.36,.17),rim(j,.214,.178),rim(u,.214,.178),rim(u,.36,.17));
      quad('plain',0x151413,rim(j,.214,.178),rim(j,.214,0),rim(u,.214,0),rim(u,.214,.178));
    }
  }
}

export function marketStreet(parent,ctx,site,materials){
  streetSurfaces(materials);
  materials.marketPaint??=signs();
  const street=new T.Group();
  street.name='Talek · Corner';street.position.set(site.x,site.y,site.z);street.rotation.y=site.angle;
  parent.add(street);
  const ground=(u,z)=>{
    const a=local(site,u,-z);return ctx.height(a.x,a.z)-site.y;
  };
  const across=new T.Group();
  across.name='Talek · Opposite the stalls';across.rotation.y=PI/2;street.add(across);
  const shopsLeft=workshop(across,materials,3321),b=workshop(street,materials,1094);
  for(const [i,v] of [0,5.6,11.2,16.8,22.4].entries()){
    shops(shopsLeft,i,v,ground(-13.5,-v)+.08,-13.5,5.6);
  }
  for(const [i,u] of [[5,10.3],[6,16.54]])shops(b,i,u,ground(u,-32.86)+.08,-32.86,6.24);
  shopsLeft.finish();
  const {box,beam,log,range:r,tri,contact,tone}=b;
  // A low service line across the shops. Every post and lead stays on
  // the same side of the through road and outside Sian's path.
  for(const [u,first,last] of [[-10.5,3,-26],[15.65,5.08,-28.7]]){
    for(const z of [first,last]){
      log(V(u,-.62,z),V(u-.18,6.86,z),.122,0x604530,.69);
      box('wood',iron,u,6.49,z,1.5,.11,.12);
      for(const off of [-.56,.5])beam('plain',0xc0b8a5,V(u+off,6.5,z),V(u+off,6.75,z),.066,.054,7);
    }
    for(const off of [-.56,.5])for(let j=0;j<10;j++){
      const a=t=>V(u+off,6.71-Math.sin(t*PI)*.75,first+(last-first)*t);
      beam('plain',0x2b221f,a(j/10),a((j+1)/10),.014,.014,4);
    }
  }
  // Grainy shoulder, broken stones, wheel ruts and pale grass next to
  // the swept market aisle. Keep the souvenir table and through road clear.
  for(let j=0;j<470;j++){
    const u=r(5.4,14),z=r(-26,8),a=r(0,6.28),h=ground(u,z);
    if((u>8&&u<10.5&&j%7!==0)||u>11&&z>-15&&z< -10)continue;
    const m=r(.021,.081),c=tone(0xbe9c6c,r(.52,1.38));
    if(j%3){
      const rim=t=>V(u+cos(a+t)*m,h-.007,z+sin(a+t)*m*.65);
      for(let i=0;i<4;i++)tri('stone',c,rim((i+1)*PI/2),rim(i*PI/2),V(u,h+m*.55,z));
    }else if(u<8.24||u>10.2){
      for(let i=0;i<6;i++){
        const x=cos(a+i),d=sin(a+i);
        tri('plain',tone(i%2?wheat:0x99934f,r(.63,1.12)),V(u-.014*d,h-.02,z+.014*x),V(u+.014*d,h-.02,z-.014*x),
          V(u+x*.082,h+r(.03,.16),z+d*.082));
      }
    }
  }
  for(const a of [[-11,2,1.3,2.4],[-13,-15,1.9,6],[12,-4,2.32,5],[12,-18,2.2,4.25],[8,-26,3.5,4.02]]){
    const [x,z,w,d]=a;contact(x,z,w,d,.38,ground(x,z)+.016);
  }
  b.finish();
  parkAtMarket(street,materials,workshop,ground);
}
