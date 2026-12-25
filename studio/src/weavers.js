// A small feeding party outside Tent 17. Each bird keeps its own
// vigilance rhythm and takes off at a different distance from a visitor.
import * as T from 'three';
import {layer,plumage} from './roller.js';
const {PI,sin,cos,atan2,abs,max,min,hypot}=Math;
const {smoothstep,clamp}=T.MathUtils;
const tau=PI*2;
const V=(...p)=>new T.Vector3(...p);
export function weaver(parent,material,bright,seed){
  const root=new T.Group(),head=new T.Group(),chest=new T.Group();
  root.name='Weaver';root.add(chest);chest.add(head);parent.add(root);
  const bill=bright?0x2d2418:0x735740,iris=bright?0xc34313:0x865332;
  const mask=bright?0x161713:0x877639;
  const breast=bright?0xffc20b:0xd4c272,back=bright?0xc89715:0x978843;
  const crown=bright?0xffb805:0xa79652,belly=bright?0xffdd26:0xf6e0ab;
  const dark=0x383122,edge=bright?0xd9b935:0xa59257;
  const body=layer(chest,material),face=layer(head,material),feet=layer(root,material);
  chest.position.y=.044;
  body.oval((x,y)=>y>.013?back:y<-.01?belly:breast,0,.005,0,.027,.029,.044,-.43);
  body.oval(breast,0,.014,.021,.024,.021,.024);
  head.position.set(0,.034,.026);
  face.oval((x,y,z)=>z>.004&&y<.006?mask:y>.003?crown:breast,0,0,0,.019,.019,.021);
  face.oval(mask,0,-.004,.012,.016,.014,.011);
  face.taper(bill,V(0,.0006,.017),V(0,-.002,.038),.0085,.0002,9);
  face.taper(0x201b13,V(0,-.005,.016),V(0,-.002,.037),.0054,.0002,8);
  for(let k=-1;k<=1;k++){
    body.oval(dark,k*.006,-.018,-.053,.0065,.0028,.035,-.276,k*.13);
    body.oval(edge,k*.006,-.017,-.055,.0049,.0029,.033,-.26,k*.13);
  }
  const wings=[];
  for(const s of [-1,1]){
    face.oval(mask,s*.0147,.001,.006,.0049,.0068,.009,0,0,0,10);
    face.oval(iris,s*.0175,.0011,.0065,.00323,.00351,.0039,0,0,0,11);
    face.oval(0x110f09,s*.0183,.0011,.0065,.0029,.0025,.0027,0,0,0,9);
    face.oval(0xfffaef,s*.02083,.0025,.007,.0006,.0006,.0006,0,0,0,6);
    const shank=0x835842;
    feet.taper(shank,V(s*.009,.029,0),V(s*.012,.013,-.008),.0025,.0011);
    feet.taper(shank,V(s*.012,.013,-.008),V(s*.012,.002,0),.00145,.001);
    for(let k=0;k<4;k++)feet.taper(shank,V(s*.012,.002,0),V(s*.012+(k<3?k-1:0)*.005,.0003,k<3?.014:-.01),.001,.00033,5);
    const joint=new T.Group();chest.add(joint);joint.position.set(s*.019,.018,.01);
    const wing=layer(joint,material);
    wing.oval(dark,s*.028,0,-.01,.036,.006,.021,.16,.17*s,0,10);
    for(let i=0;i<8;i++){
      const t=i/7;
      const z=-.005-.034*t;
      const w=.070-.035*t,angle=s*(.04+.52*t);
      wing.oval(dark,s*w,-.006,z,.044-.015*t,.0021,.0051,.1,angle,0,9);
      wing.oval(edge,s*(w+.004),-.0044,z-.003,.037-.012*t,.0011,.0017,.1,angle,0,9);
    }
    for(let i=0;i<6;i++){
      const z=.008-i*.0064;
      wing.oval(i%2?back:edge,.039*s,.004,z,.023,.0023,.0063,.005,.23*s,0,8);
    }
    wing.finish();wings.push({joint,s});
  }
  body.finish();face.finish();feet.finish();
  const scale=.93+.11*sin(seed*2.6);root.scale.setScalar(scale);
  const phase=11.7*seed;
  function pose(time,age,look,nibble){
    const f=smoothstep(age,-.042,.094);
    const lift=sin(tau*time*12.8+phase),rest=sin(time*1.7+phase)*.056;
    chest.rotation.x=.064+.051*cos(3*time+phase)+.85*nibble-.16*f;
    chest.position.y=.044+.001*sin(6*time+phase)-.007*nibble+.002*f*lift;
    head.rotation.y=look*(1-f);
    head.rotation.x=.095+.085*cos(time*7.45+phase)+.1*nibble;
    head.rotation.z=.114*sin(2*time+phase);
    for(const {joint,s} of wings){
      joint.rotation.order='YXZ';
      joint.rotation.y=s*(1.22*(1-f)+.08);
      joint.rotation.z=s*((-.50+rest)*(1-f)+f*(.35+1.15*lift));
      joint.rotation.x=(1-f)*.54+f*.24*cos(tau*time*12.8+phase);
      joint.scale.set(.63+.37*f,.82+.18*f,.68+.32*f);
    }
  }
  return {root,head,pose};
}
const marks=[
  [.552,1.154,5.19,1.14],[.812,1.154,5.6,3.91],
  [-.39,.635,5.87,-.52],[-.21,.635,5.61,1.07],[.28,.635,5.96,4.91],
  [-.79,.635,5.67,.94],[1.19,.635,6.09,3.93],[-1.34,.635,5.99,2.11],
  [.12,0,8.18,-1.43],[-.36,0,8.32,3.82],[-1.58,0,8.26,.55],[1.79,0,8.5,3.15],
  [.51,0,8.67,-.11],[2.49,0,8.23,.95]
];
export function morningFlock(parent){
  const family=new T.Group();family.position.set(38,0,-90);
  family.visible=false;parent.add(family);
  let flock;
  function build(){
    const mat=plumage(0xffffff);
    flock=marks.map(([x,y,z,angle],i)=>{
      const bird=weaver(family,mat,i%3!==1,i+1);
      const limit=2.23+.29*cos(i*3.75)+(i===1?.23:0);
      return {...bird,i,x,y,z,face:angle,limit};
    });
  }
  let active=null;
  return function update(t,w){
    if(!w?.morning||!w.unlocked||hypot(w.x-38,w.z+86)>13){
      family.visible=false;active=null;
      if(w)w.flock=null;
      return;
    }
    if(!flock)build();
    if(active!==w.wake){
      active=w.wake;
      for(const m of flock){m.start=null;m.oldYaw=m.face}
    }
    family.visible=true;
    w.flock??={targets:[],flutter:0};
    const state=w.flock;state.targets.length=0;
    for(const b of flock){
      const {i,x,y,z,root}=b;
      const at=t+i*14.72,side=sin(1.78*i+2.46);
      const dx=w.x-38-x,dz=w.z+90-z;
      if(b.start===null&&hypot(dx,dz)<b.limit){
        b.start=t+.018*(i%5);state.flutter++;
      }
      const age=b.start===null?-1:t-b.start;
      root.visible=age<3.6;
      if(!root.visible)continue;
      const flying=max(0,age),turn=smoothstep(age,-.04,.18);
      const eager=smoothstep(cos(at*2.61),.21,.95);
      const peck=smoothstep(cos(at*3.56),.74,1)*.69*(1-turn);
      const hop=max(0,(cos(at*1.56)-.991)*111)*(1-turn);
      const shift=.034*sin(2.15*at)*(1-turn),height=.023*hop;
      const forward=2.3*flying+3.9*flying*flying/(.7+flying);
      const lateral=forward*side*(.32+.44*smoothstep(forward,.9,4));
      const up=flying*(y>.6?1.74:1.13)+.047*turn*sin(53*at);
      root.position.set(x+lateral,y+height+up,z+forward+shift);
      const launch=atan2(side*.7,1),face=b.face+.14*sin(at*1.53);
      root.rotation.y=face+turn*atan2(sin(launch-face),cos(launch-face));
      root.rotation.z=-.28*side*sin(min(PI,age*4))*turn;
      b.pose(at,age,1.31*(eager-.4),peck);
      state.targets.push({species:'Weaver',object:b.head});
    }
    if(!state.targets.length){family.visible=false;state.finished=true}
  };
}
