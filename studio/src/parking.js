import * as T from 'three';
import {buildParked,glazing} from './parked.js';

const V=(...p)=>new T.Vector3(...p);
const {PI,sin,cos}=Math;
const sides=[-1,1],rubber=0x222021,iron=0x433c36,chrome=0xbab8a6;
const paints=[0xd0b886,0x526c58,0xe5dfc9,0x9c6042,0x48565c,0xb5aa90];

// The turnout has its own lower-detail vehicles. Bake each whole chassis
// into batches; the moving cars on the road still need separate wheel rigs.
function vehicle(parent,materials,workshop,paint,utility){
  materials.windows??=glazing(materials);
  const g=new T.Group();parent.add(g);
  g.name=utility?'Camp estate car':'Safari jeep';
  const {box,beam,quad,contact,finish,tone}=workshop(g,materials,paint);
  const panel=(c,...p)=>box('plain',c,...p);
  const rod=(a,b,r,c=iron)=>beam('iron',c,a,b,r,r,6);
  contact(0,0,1.98,3.67,.68,.025);
  contact(0,0,1.34,3.18,.92,.028);
  panel(rubber,0,.481,.03,1.47,.281,4.4);
  // Folded sheet metal, chamfered corners and a sloping bonnet.
  let prev;
  for(const [y,w,a,b,c] of [
    [.53,.8,-2.19,2.27,iron],[.67,.93,-2.32,2.37,paint],[1.05,.95,-2.34,2.37,paint],
    [1.165,.897,-2.28,2.37,paint],[1.27,.873,-1.06,2.37,paint],[1.31,.88,-1.04,2.37,rubber]
  ]){
    const ring=[[-w,a+.11],[.12-w,a],[w-.12,a],[w,a+.11],[w,b-.14],[w-.1,b],[.1-w,b],[-w,b-.14]].map(([x,z])=>V(x,y,z));
    if(prev)for(let j=0;j<8;j++){
      const i=(j+1)%8;
      quad('plain',c,prev[j],ring[j],ring[i],prev[i]);
    }
    prev=ring;
  }
  const glass=(a,b,c,d)=>quad('windows',0x263637,a,b,c,d);
  const h=utility?2.03:2.13,slope=utility?.526:.327;
  const at=(s,y,z)=>V(s*(.883-.066*(y-1.31)),y,z);
  const f=-1.04+slope,b=utility?2.08:2.315;
  glass(at(-1,1.31,-1.04),at(1,1.31,-1.04),at(1,h,f),at(-1,h,f));
  glass(at(1,1.31,2.37),at(-1,1.31,2.37),at(-1,h,b),at(1,h,b));
  for(const s of sides){
    glass(at(s,1.31,2.37),at(s,1.31,-1.04),at(s,h,f),at(s,h,b));
    rod(V(s*.435-.297,1.38,-1.041),V(s*.435+.293,1.373,-1.04),.014,rubber);
    rod(V(s*.435-.074,1.377,-1.048),V(s*.435+.278,1.319,-1.071),.011,rubber);
    rod(V(s*.886,1.31,-1.036),V(s*.886,1.31,2.366),.029,rubber);
    for(const [a,z,r] of [[-1.04,f,.064],[.238,.238,.055],[1.36,1.36,.05],[2.37,b,.079]])
      rod(at(s,1.28,a),at(s,h,z),r,paint);
    for(const z of [-.029,1.102]){
      panel(rubber,s*.959,1.003,z,.028,.081,.192);
      panel(chrome,s*.978,1.022,z,.019,.023,.169);
      panel(iron,s*.95,.854,z+.186,.009,.448,.013);
    }
    panel(iron,s*.949,.789,.142,.025,.068,2.061);
    panel(iron,s*.945,.48,.012,.169,.05,2.026);
    rod(V(s*.86,1.26,-.714),V(s*1.052,1.387,-.8),.026);
    panel(rubber,s*1.088,1.406,-.808,.201,.193,.081);
    panel(chrome,s*1.088,1.406,-.758,.164,.152,.022);
    for(const z of [-1.474,1.576]){
      const x=s*.852;
      contact(x,z,.461,.63,.94,.031);
      const disc=(c,r,u,v,n=16)=>beam('plain',c,V(s*u,.404,z),V(s*v,.404,z),r,r,n);
      disc(rubber,.401,.71,1.01);disc(iron,.259,1.011,1.036);
      disc(chrome,.202,1.037,1.041);disc(iron,.101,1.046,1.071,8);
      const arc=(j,r,m)=>V(s*m,.404+r*sin(j*PI/12),z+r*cos(j*PI/12));
      for(let j=0;j<12;j++){
        quad('plain',rubber,arc(j,.403,1.017),arc(j,.485,1.017),arc(j+1,.485,1.017),arc(j+1,.403,1.017));
        quad('plain',paint,arc(j,.485,1.017),arc(j,.485,.87),arc(j+1,.485,.87),arc(j+1,.485,1.017));
      }
      for(let i=0;i<12;i+=2)rod(arc(i,.153,1.044),arc(i,.153,1.051),.029,rubber);
    }
    panel(chrome,s*.713,.924,-2.358,.349,.217,.056);
    panel(0xeee8cc,s*.696,.932,-2.398,.252,.153,.025);
    for(let k=0;k<9;k++)panel(0xa4957e,s*.696-.112+k*.028,.932,-2.414,.006,.151,.002);
    panel(0xd58537,s*.878,.932,-2.361,.062,.199,.034);
    for(const [i,c] of [0xb3240e,0xe0921c,0x9d2113].entries())panel(c,s*.768,.876+i*.106,2.383,.189,.098,.051);
  }
  panel(iron,0,.892,-2.378,1.026,.328,.041);
  for(let j=0;j<5;j++)panel(chrome,0,.788+j*.057,-2.411,1.032,.017,.022);
  for(const s of sides){
    panel(iron,0,.571,s*2.409,1.964,.18,.142);
    panel(s>0?0xe9ad32:0xd8cfbb,0,.57,s*2.489,.442,.107,.019);
    for(let j=0;j<7;j++)panel(0x4d4337,.144-.048*j,.573,s*2.501,.024,.058,.003);
  }
  panel(paint,0,h+.024,.5*(f+b),1.782,.113,b-f+.112);
  for(const s of sides)rod(V(s*.74,h+.141,f),V(s*.74,h+.141,b),.026);
  if(!utility){
    for(const s of sides){
      rod(V(s*.513,.643,-2.5),V(s*.513,1.199,-2.5),.038);
      rod(V(s*.513,1.162,-2.498),V(s*.945,1.121,-2.498),.026);
      rod(V(s*.945,1.121,-2.498),V(s*.945,.641,-2.47),.024);
      rod(V(s*.75,h+.078,f),V(s*.75,h+.196,f),.02);
      rod(V(s*.75,h+.078,b),V(s*.75,h+.196,b),.02);
    }
    rod(V(-.513,1.199,-2.5),V(.513,1.199,-2.5),.038);
    for(let i=0;i<8;i++)rod(V(-.75,h+.127,f+i*.43),V(.75,h+.127,f+i*.43),.023);
    panel(tone(paint,.62),0,h+.226,.378,1.62,.156,2.061);
    beam('plain',rubber,V(.064,1.148,2.373),V(.064,1.148,2.66),.395,.395,20);
    beam('plain',iron,V(.064,1.148,2.66),V(.064,1.148,2.67),.195,.195,16);
  }
  finish();
  if(utility)g.scale.set(.94,.867,.9);
  return g;
}

// x is across the road and -z along it. A grade through all four
// wheel contact points keeps the tyres planted on sloping shoulders.
function bay(parent,materials,workshop,x,z,a,paint,small,height,walkable=false){
  const car=walkable&&!small?buildParked(parent,materials,workshop,{paint,bay:x<0?0:2}):vehicle(parent,materials,workshop,paint,small);
  const c=cos(a),s=sin(a);
  const y=(u,v)=>height(x+c*u+s*v,z-s*u+c*v);
  const [fl,fr,rl,rr]=[y(-.85,-1.5),y(.85,-1.5),y(-.85,1.5),y(.85,1.5)];
  car.position.set(x,(fl+fr+rl+rr)/4+.01,z);
  car.rotation.set(Math.atan2(fl+fr-rl-rr,6),a,Math.atan2(fr+rr-fl-rl,3.4),'YXZ');
  const b=workshop(car,materials,171);
  b.log(V(-1.14,.063,2.213),V(1.14,.063,2.213),.089,0x6a4929);
  for(const u of sides)b.contact(u*.86,2.21,.26,.23,.67);
  b.finish();
}

function bags(group,materials,workshop,x,z){
  const b=workshop(group,materials,722);
  for(let j=0;j<2;j++){
    const u=x+j*.39,v=z+j*.215,y=j?.177:.33,w=j?.321:.393;
    b.box('cloth',j?0x8b5837:0x5e6452,u,y,v,w,2*y,.28);
    b.contact(u,v,.48,.342,.74);
    for(const s of sides){
      b.box('cloth',0x482f1c,u+s*.097,y,v,.023,2*y+.01,.293);
      b.box('iron',0xe3b473,u+s*.097,1.45*y,v+.152,.034,.048,.012);
      b.box('iron',0x2c2320,u+s*.063,2*y+.023,v,.018,.046,.016);
    }
    b.box('iron',0x2c2320,u,2*y+.046,v,.149,.026,.018);
  }
  b.finish();
}

export function campParking(parent,materials,workshop){
  for(const [x,z,a,color,small] of [
    [-6.72,-.998,-1.48,0x4e6249,false],[6.77,-.876,1.65,0xb68e54,false],[6.46,2.64,1.52,0xdfddcf,true]
  ])bay(parent,materials,workshop,x,z,a,color,small,()=>0,true);
  bags(parent,materials,workshop,-4.4,-2.607);
}

export function parking(parent,materials,workshop,ctx,p,id){
  const group=new T.Group();group.name='Reception parking';
  group.position.set(p.x,p.y,p.z);group.rotation.y=p.angle;parent.add(group);
  const c=cos(p.angle),s=sin(p.angle);
  const world=(u,v)=>[p.x+c*u+s*v,p.z-s*u+c*v];
  const height=(u,v)=>ctx.height(...world(u,v))-p.y;
  function clear(u,v){
    const [x,z]=world(u,v),w=ctx.water?.(x,z);
    return (!w||w.d>w.width+.6)&&(ctx.trackMargin?.(x,z)??ctx.nearest(x,z,0).d-3.24)>.46;
  }
  const bed=workshop(group,materials,id);
  let count=0;
  const slots=[-14.8,5.41,-18.39,9.13,-21.87,12.72];
  for(const z of slots){
    // Omit bays that would obstruct a junction or enter water.
    // A road can curve around the forecourt, particularly at Sarova.
    // Let the southern row step back with the bend.
    const offset=(z>0?[0,1,2,3,4,5,6]:[0]).find(d=>
      [4.68,7.58,10.47].every(u=>[-1.39,0,1.39].every(v=>clear(u+d,z+v))));
    if(offset===undefined)continue;
    const yaw=PI/2+.12*sin(id+z);
    const paint=paints[(id+count*5)%paints.length];
    bay(group,materials,workshop,7.62+offset,z,yaw,paint,count===2,height);
    for(let i=0;i<8;i++)for(let j=0;j<4;j++){
      const corner=(a,b)=>{
        const u=3.13+a+offset,v=z+(b-2)*.901;
        return V(u,height(u,v)+.016,v);
      };
      bed.quad('stone',bed.tone(0xb48c65,bed.range(.92,1.07)),corner(i,j),corner(i,j+1),corner(i+1,j+1),corner(i+1,j));
    }
    if(++count>=3+id%2)break;
  }
  bed.finish();
}

// Vehicles along Talek's west shoulder sit between the row of shops and
// the public footpath. They use the grade beneath their own wheels.
export function parkAtMarket(parent,materials,workshop,height){
  for(const [x,z,yaw,color,estate] of [
    [-8.27,-3.2,.15,0xceccc5,true],[-8.41,-13.05,3.29,0x4a5c48,false],
    [-8.31,-21.93,-.23,0xe2ddc8,true],[10.69,-28.48,1.687,0x8f533c,true]
  ])bay(parent,materials,workshop,x,z,yaw,color,estate,height);
}
