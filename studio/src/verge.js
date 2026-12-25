// Outside Sekenani. The lane follows the surveyed road. A fruit stand
// and a bicycle left by the fence give the few metres behind us a use.
import * as T from 'three';
import {entryAngle,fromGate} from './entry.js';
const V=(...v)=>new T.Vector3(...v);
const {sin,cos,PI}=Math;
export const verge={...fromGate(0,57),angle:entryAngle,s:-1,id:'fruit',type:'village'};
export function morningStand(parent,ctx,mats,workshop,local=false){
  const street=new T.Group();street.name='Sekenani · Roadside';
  street.position.set(0,ctx.height(0,0),0);street.rotation.y=local?0:entryAngle;parent.add(street);
  const {box,beam,log,quad,range,tone,contact,finish}=workshop(street,mats,1210);
  const ground=(x,z)=>{
    const p=local?{x,z}:fromGate(x,z);
    return ctx.height(p.x,p.z)-street.position.y;
  };
  const post=0x70543e;
  const x=9.18,z=61.73,y=ground(x,z),leaf=0x43634b;
  const q=(a,b,c)=>V(x+a,y+b,z+c);
  const wide=2.44;
  for(const i of [-1,1]){
    for(const j of [-1,1]){
      const u=1.4*i,w=j*wide*.9;
      log(q(u,-.4,w),q(u,2.38-.078*i,w),.061,post);
      log(q(u,1.68,w),q(u,2.26-.078*i,w-j*.68),.034,post);
    }
    log(q(i*1.4,2.26-.078*i,-wide),q(i*1.4,2.26-.078*i,wide),.067,post);
  }
  for(let k=0;k<9;k++){
    const a=2*wide*k/9-wide,b=a+2*wide/9,h=2.429;
    const c=tone(k%2?0xf3d8a0:0x9e5323,range(.76,1.09));
    quad('cloth',c,q(-1.68,h,a),q(0,h-.148,a),q(0,h-.148,b),q(-1.68,h,b),1.5,.54);
    quad('cloth',c,q(0,h-.148,a),q(1.68,h-.192,a),q(1.68,h-.192,b),q(0,h-.148,b),1.49,.52);
    quad('cloth',c,q(-1.68,h,a),q(-1.69,h-.27,a),q(-1.69,h-.26,b),q(-1.68,h,b),.23,.52);
  }
  box('wood',0x8d5736,x-.8,y+.75,z,.986,.047,3.88);
  for(const u of [-1.2,-.41])for(const w of [-1.76,1.67])
    log(q(u,-.26,w),q(u,.749,w),.057);
  for(let i=0;i<5;i++){
    const w=(i-2)*.755;
    for(const j of [-1,1]){
      box('wood',0x94633b,x-.8,y+.874,z+w+.36*j,1,.21,.026);
      box('wood',0xa97243,x-.8+.47*j,y+.85,z+w,.043,.14,.738);
    }
    const fruit=[0xf4c249,0x436a18,0xed7723,0x859728,0xc94215][i];
    for(let layer=0;layer<3;layer++)for(let k=-2+layer;k<=2-layer;k++)for(let l=-2+layer;l<=2-layer;l++){
      if(layer>0&&range(0,1)<.22)continue;
      const c=tone(fruit,range(.77,1.32)),center=.927+.104*layer+range(-.021,.017);
      const size=range(.061,.078);
      const a=-.78+.143*k+range(-.041,.042),b=w+.126*l+range(-.024,.021);
      const pt=r=>q(a,center+size*r,b);
      beam('plain',tone(c,.74),pt(-1),pt(.14),.015,size,7);
      beam('plain',c,pt(.14),pt(.75),size,.72*size,7);
      beam('plain',tone(c,1.13),pt(.75),pt(1),.72*size,.014,7);
      if(range(0,1)<.5)beam('plain',leaf,pt(1),q(a+.028,center+size+.026,b+.012),.013,.005,4);
    }
  }
  contact(x,z,3.1,4.2,.64,y+.046);
  const line=(u,v,end)=>{
    let old;
    for(let w=v;w<end;w+=2.64){
      const a=u+.11*sin(4.7*w),h=ground(a,w),b=V(a,h+range(.91,1.26),w);
      log(V(u,h-.32,w),b,.059,post,.6);
      if(old)for(const m of [.26,.58,.9]){
        const A=old.clone(),B=b.clone();
        A.y-=m;B.y-=m;
        if(m<.9)log(A,B,.036,0x8e6a49);
        else beam('iron',0x414034,A,B,.008,.008,4);
      }
      old=b;
    }
  };
  line(10.75,32,55);line(-10.14,42,69);line(-10.06,78,101);line(11.8,87,112);
  // Spoked wheels, rack, saddle, chain and two curved handlebars.
  function bicycle(u,v,paint){
    const h=ground(u,v);
    const p=(a,b,c=0)=>V(u+c-b*.117,h+b,v+a);
    const bar=(a,b,c=.018,color=paint)=>beam('iron',color,p(...a),p(...b),c,c,5);
    for(const wheel of [-.563,.563]){
      for(let i=0;i<24;i++){
        const a=i*PI/12,b=a+PI/12,at=t=>[wheel+.34*cos(t),.36+.34*sin(t)];
        bar(at(a),at(b),.025,0x211f1b);
        bar([wheel,.36],at(a),.003,0xa6ada8);
      }
    }
    for(const [a,b] of [
      [[-.56,.36],[-.21,.95]], [[-.56,.36],[.01,.32]], [[-.21,.95],[.01,.32]],
      [[.01,.32],[.34,.91]],[[.34,.91],[.56,.36]],[[-.188,.89],[.34,.91]],
      [[.34,.91],[.29,1.08]],[[.29,1.08],[.39,1.1]],
      [[-.23,.96],[-.23,1.02]],[[-.74,.746],[-.21,.746]],[[-.74,.746],[-.56,.36]]])bar(a,b);
    for(const sign of [-1,1]){
      bar([.39,1.1],[.29,1.11,.284*sign],.016,0x969486);
      bar([.29,1.11,.284*sign],[.18,1.117,.285*sign],.023,0x201d19);
    }
    bar([-.33,1],[-.119,1],.063,0x2d251c);
    contact(u,v,.3,1.15,.49,h+.016);
  }
  bicycle(-9.91,48.27,0x336b6d);bicycle(10.57,52.34,0xa74a23);
  finish();
  return street;
}
