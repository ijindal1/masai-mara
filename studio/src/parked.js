import * as T from 'three';
import {finishCar} from './coachwork.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const v=(x,y,z)=>new T.Vector3(x,y,z);
const {sin,cos,PI}=Math;

export function glazing(materials,clear=false,bay=-1){
  const windows=materials.iron.clone();
  windows.metalness=.16;windows.roughness=.21;
  if(clear){windows.transparent=true;windows.depthWrite=false;windows.opacity=.47;windows.forceSinglePass=true}
  return finishCar(windows,bay,clear?'clear':'mirror');
}

// The exterior replaces the passenger-seat rig only after disembarking.
// Locations share that rig's ground, windscreen and bonnet dimensions.
export function buildParked(parent,materials,workshop,drive=null){
  const car=new T.Group();
  car.name='Parked safari jeep';
  parent.add(car);
  const paint=drive?.paint??0xc9b997,trim=0x23211e,rubber=0x282522,steel=0x45413c,
    chrome=0xb2aa96,dust=0x78634c,glass=0x25363a;
  const bay=drive?.bay??-1,occupied=!!drive?.occupied,cabin=occupied||bay>=0;
  const windows=bay<0&&materials.windows||glazing(materials,false,bay);
  const pane=cabin?glazing(materials,true,bay):null;
  const plain=finishCar(materials.plain.clone(),bay,'panels');
  const body=workshop(car,{...materials,plain,windows,pane},174);
  const {quad,box,beam,contact,tone,finish,range}=body;
  const panel=(c,x,y,z,w,h,d)=>box('plain',c,x,y,z,w,h,d);
  const pipe=(a,b,r=.022,c=steel)=>beam('iron',c,a,b,r,r,8);
  const enamel=finishCar(new T.MeshStandardMaterial({color:paint,roughness:.385,metalness:.11}),bay,'paint');
  function shell(x,y,z,w,h,d,r){
    const m=new T.Mesh(new RoundedBoxGeometry(w,h,d,2,r),enamel);
    m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;car.add(m);
    return m;
  }
  contact(0,.04,1.94,3.61,.78,.02);
  contact(0,.04,1.28,3.02,.89,.024);
  panel(trim,0,.49,.02,1.46,.31,4.75);
  shell(0,.966,.083,1.82,.628,4.94,.078);
  shell(0,1.065,-1.546,1.87,.334,1.76,.066);
  shell(0,1.208,-1.67,1.55,.108,1.406,.051).rotation.x=.035;
  panel(trim,0,1.335,.8,1.85,.11,3.47);
  panel(steel,0,2.20,.974,1.89,.085,3.21);
  shell(0,2.257,.98,1.938,.123,3.33,.052);
  // Sloped glass set into gaskets, with twin wipers.
  const wind=(x,y,z=0)=>v(x,y,-.964+(y-1.341)*.344+z);
  if(cabin){
    for(const [lo,hi] of [[1.29,1.39],[2.124,2.21]])
      quad('plain',trim,wind(-.94,lo),wind(-.94,hi),wind(.94,hi),wind(.94,lo));
    for(const s of [-1,1])
      quad('plain',trim,wind(.937*s,1.31),wind(.937*s,2.209),wind(.844*s,2.209),wind(.844*s,1.31));
    quad('pane',glass,wind(-.852,1.386),wind(-.852,2.13),wind(.852,2.13),wind(.852,1.386));
    panel(0x35312d,0,1.363,-.648,1.817,.143,.461);
    panel(trim,0,2.038,-.568,.245,.088,.039);
    pipe(v(0,2.015,-.568),v(0,2.189,-.577),.012);
    for(const s of [-1,1])for(const row of [0,1,2]){
      const x=s*.421,z=.423+row*.914;
      panel(0x423930,x,1.359,z,.523,.6,.116);
      panel(0x453c2f,x,1.694,z,.336,.184,.13);
      for(const j of [-1,1])pipe(v(x+.08*j,1.606,z),v(x+.08*j,1.682,z),.009);
    }
    const wheel=new T.Mesh(new T.TorusGeometry(.216,.014,7,26),new T.MeshStandardMaterial({color:trim}));
    wheel.rotation.x=-.47;wheel.position.set(.42,1.268,-.314);
    car.add(wheel);
  }else for(const [w,a,b,offset,material,color] of [[.93,1.29,2.21,0,'plain',trim],[.851,1.388,2.128,-.009,'windows',glass]]){
    quad(material,color,wind(-w,a,offset),wind(-w,b,offset),wind(w,b,offset),wind(w,a,offset));
  }
  for(const s of [-1,1]){
    const x=s*.455;
    pipe(wind(x-.34,1.445,-.037),wind(x+.31,1.445,-.037),.012,trim);
    pipe(wind(x-.08,1.445,-.046),wind(x+.19,1.34,-.052),.012,trim);
    pipe(wind(s*.895,1.29,-.007),wind(s*.895,2.23,-.007),.063,paint);
    panel(steel,s*.77,1.254,-1.69,.009,.004,1.21);
    panel(paint,s*.625,1.261,-1.68,.025,.016,1.16);
    panel(trim,s*.474,1.262,-1.59,.036,.017,.031);
  }

  // Revolve a curved sidewall and dished rim around any axle, including
  // the spare on the tailgate. Individual blocks break up the tyre edge.
  function wheel(origin,normal,spare=false){
    // On regional drives, spin around the axle independently of the chassis.
    const pivot=drive?.wheels&&!spare?new T.Group():null;
    const batch=pivot?workshop(pivot,materials,71):body;
    const {quad,beam}=batch;
    const up=v(0,1,0),across=normal.clone().cross(up);
    const p=(a,r,d)=>origin.clone().addScaledVector(normal,d)
      .addScaledVector(up,r*cos(a)).addScaledVector(across,r*sin(a));
    const lathe=(finish,colour,profile,n=32)=>{
      for(let i=0;i<n;i++){
        const a=i*2*PI/n,b=(i+1)*2*PI/n;
        for(let j=1;j<profile.length;j++){
          const m=profile[j-1],q=profile[j];
          quad(finish,colour,p(a,...m),p(b,...m),p(b,...q),p(a,...q),.23,.11);
        }
      }
    };
    lathe('plain',rubber,[[.2,-.129],[.344,-.14],[.424,-.103],[.424,.103],[.399,.135],[.339,.155],[.249,.15],[.216,.129]]);
    lathe('iron',0x8c8575,[[.222,.126],[.22,.154],[.19,.153],[.17,.101],[.118,.101],[.101,.141],[0,.141]]);
    const disc=(a,r,d,h,size,c,sides=10)=>beam('iron',c,p(a,r,d),p(a,r,d+h),size,size,sides);
    disc(0,0,.139,.038,.061,steel);
    disc(0,0,.17,.011,.036,chrome);
    for(let i=0;i<6;i++){
      const a=i*PI/3;
      disc(a,.084,.14,.021,.014,chrome,6);
      disc(a+.35,.145,.101,.008,.026,trim);
    }
    for(let j=0;j<36;j++){
      for(const side of [-1,1]){
        const a=j*PI/18+.026*side,b=a+.135;
        const c=tone(0x43392e,range(.74,1.16));
        const A=p(a,.433,0),B=p(b,.433,0),C=p(b+.036,.433,side*.115),D=p(a+.036,.433,side*.115);
        quad('plain',c,A,B,C,D);
        quad('plain',c,D,C,p(b+.034,.384,side*.142),p(a+.034,.384,side*.142));
        quad('plain',trim,A,D,p(a+.036,.412,side*.115),p(a,.412,0));
      }
    }
    if(pivot){
      batch.finish();
      for(const mesh of pivot.children)mesh.geometry.translate(-origin.x,-origin.y,-origin.z);
      pivot.position.copy(origin);car.add(pivot);drive.wheels.push(pivot);
    }
    if(!spare)contact(origin.x,origin.z,.39,.61,.92,.028);
  }
  for(const z of [-1.57,1.67]){
    pipe(v(-.82,.427,z),v(.82,.427,z),.091,trim);
    for(const s of [-1,1]){
      wheel(v(.851*s,.427,z),v(s,0,0));
      // Rolled fender lip and recessed black wheel well.
      const arc=(i,r,x)=>v(s*x,.427+r*sin(i*PI/16),z+r*cos(i*PI/16));
      for(let j=0;j<16;j++){
        quad('plain',trim,v(.94*s,.427,z),arc(j,.484,.94),arc(j+1,.484,.94),v(.94*s,.427,z));
        quad('stone',dust,arc(j,.465,1.016),arc(j,.519,1.016),arc(j+1,.519,1.016),arc(j+1,.465,1.016));
        quad('plain',paint,arc(j,.519,.901),arc(j,.519,1.016),arc(j+1,.519,1.016),arc(j+1,.519,.901));
      }
      panel(trim,s*.863,.38,z+.48,.25,.38,.046);
    }
  }
  for(const s of [-1,1]){
    const x=s*.921;
    // Slightly tapered side windows and sliding quarter lights.
    if(!cabin)panel(paint,s*.9,1.758,1.02,.063,.876,3.034);
    else {
      for(const mid of [.484,1.556,2.468])panel(paint,s*.901,1.752,mid,.076,.882,.104);
      panel(trim,s*.913,1.379,.79,.086,.052,3.24);
      panel(trim,s*.913,2.148,.884,.086,.045,3.078);
    }
    for(const [a,b] of [[-.88,.436],[.532,1.514],[1.598,2.44]]){
      const border=(d,offset,material,color)=>{
        const l=a+d,r=b-d,u=1.319+d,h=2.163-d,X=x+offset*s;
        quad(material,color,v(X,u,l),v(X,h,l+(a<0?.255:0)),v(X,h,r),v(X,u,r));
      };
      if(cabin&&!occupied){
        border(.051,.009,'pane',glass);
        panel(trim,s*.944,1.736,a<0?-.451:(a+b)*.5,.028,.759,.026);
        panel(trim,s*.94,1.751,b,.018,.844,.055);
        panel(trim,s*.94,1.378,(a+b)/2,.022,.058,b-a);
      }else if(occupied){
        // The sliding panes sit at the back of their runners. The driver's
        // window stays open so both guides can see each other's hands.
        const X=x+.007*s,left=(a+b)*.49;
        if(a>0){
          quad('pane',glass,v(X,1.389,left),v(X,2.131,left),v(X,2.131,b),v(X,1.389,b));
          panel(trim,s*.941,1.763,left,.017,.746,.022);
        }
        panel(trim,s*.941,1.754,b-.009,.024,.838,.026);
        panel(trim,s*.934,1.36,(a+b)/2,.037,.052,b-a);
        panel(trim,s*.934,2.148,(a+b)/2+(a<0?.136:0),.04,.05,b-a-(a<0?.261:0));
      }else {
        border(0,.018,'plain',trim);
        border(.036,.021,'windows',glass);
        panel(trim,s*.949,1.739,a<0?-.451:(a+b)*.5,.014,.807,.023);
      }
    }
    panel(trim,x,1.287,.786,.042,.035,3.47);
    panel(trim,x,.962,.074,.028,.734,2.052);
    for(const [a,b] of [[-.938,.48],[.49,1.039]]){
      panel(paint,s*.944,.96,(a+b)/2,.028,.687,b-a);
      const start=b-.265;
      box('iron',steel,.969*s,1.164,start,.022,.071,.191);
      pipe(v(s*.991,1.168,start-.078),v(s*.991,1.168,start+.078),.016,chrome);
      for(const h of [.789,1.18])panel(0x94866c,.964*s,h,a+.068,.033,.055,.103);
    }
    for(const [h,c] of [[.891,0x65503a],[.863,0xad6836],[.828,0x5a4232]])
      panel(c,s*.962,h,.046,.01,.024,2.156);
    box('stone',dust,s*.955,.656,.038,.022,.095,2.083);
    box('iron',steel,s*.982,.474,.026,.174,.061,2.076);
    pipe(v(s*1.069,.487,-1.004),v(s*1.069,.487,1.055),.026,chrome);
    for(let j=0;j<15;j++)panel(trim,s*.991,.511,-.93+j*.136,.126,.014,.017);
    pipe(v(.866*s,1.14,-.714),v(1.086*s,1.47,-.82),.025,trim);
    panel(trim,1.086*s,1.47,-.851,.225,.274,.079);
    box('windows',0x8699a2,1.086*s,1.47,-.809,.195,.239,.011);
    // Roof cage, gutter clamps and luggage rails.
    for(const h of [2.36,2.55])pipe(v(.815*s,h,-.462),v(.815*s,h,2.451));
    for(let i=0;i<5;i++){
      const z=-.462+i*.728;
      pipe(v(.815*s,2.314,z),v(.815*s,2.545,z),.024);
      pipe(v(.815*s,2.353,z),v(.941*s,2.224,z),.022);
    }
  }
  for(let j=0;j<=9;j++)pipe(v(-.817,2.36,-.462+j*.323),v(.817,2.36,-.462+j*.323));
  for(const z of [-.462,2.451])pipe(v(-.817,2.55,z),v(.817,2.55,z));
  // Folded canvas and leather webbing.
  beam('cloth',0x7f7951,v(-.747,2.488,2.14),v(.747,2.488,2.14),.126,.126,16);
  for(const x of [-.52,.52])beam('cloth',0x533420,v(x-.026,2.488,2.14),v(x+.026,2.488,2.14),.132,.132,16);

  // Grille, headlights, bash plate and a tubular brush guard.
  panel(trim,0,.978,-2.423,1.727,.427,.097);
  for(let i=0;i<8;i++)box('iron',steel,0,.813+i*.041,-2.478,1.056,.02,.034);
  box('iron',chrome,0,1.193,-2.454,1.71,.036,.079);
  for(const s of [-1,1]){
    const x=.686*s;
    const lens=(z,r,c)=>beam('iron',c,v(x,.993,z+.039),v(x,.993,z),r,r,22);
    lens(-2.494,.151,chrome);lens(-2.504,.132,trim);lens(-2.516,.114,0xe2dcc5);
    for(let j=-4;j<=4;j++){
      const dy=Math.sqrt(.112**2-(j*.024)**2);
      pipe(v(x+j*.024,.993-dy,-2.518),v(x+j*.024,.993+dy,-2.518),.003,0xa9a28e);
    }
    panel(0xd77c29,s*.872,.97,-2.425,.077,.16,.065);
    pipe(v(.508*s,.55,-2.516),v(.508*s,1.244,-2.552),.043);
    pipe(v(.508*s,1.184,-2.552),v(.948*s,1.143,-2.526),.023);
    pipe(v(.948*s,1.143,-2.526),v(.948*s,.742,-2.524),.023);
    for(let i=0;i<3;i++)panel([0xe39a2c,0x942918,0xe4d7c1][i],s*.769,.923+i*.09,2.567,.178,.083,.041);
  }
  pipe(v(-.503,1.244,-2.552),v(.503,1.244,-2.552),.043);
  for(const z of [-2.486,2.592])box('iron',steel,0,.635,z,1.948,.187,.19);
  panel(0xb09965,0,.635,-2.591,.468,.117,.024);
  box('iron',trim,0,.446,-2.404,.98,.191,.087);
  panel(paint,0,1.707,2.483,1.856,.984,.124);
  for(const s of [-1,1]){
    panel(trim,s*.433,1.729,2.551,.818,.773,.037);
    box('windows',glass,s*.433,1.729,2.574,.746,.707,.018);
    for(const h of [1.14,1.97])box('iron',steel,s*.889,h,2.568,.108,.057,.039);
  }
  wheel(v(.156,1.251,2.723),v(0,0,1),true);
  for(const x of [-.788,-.445])pipe(v(x,.751,2.652),v(x,2.538,2.652));
  for(let j=0;j<8;j++)pipe(v(-.788,.841+j*.229,2.652),v(-.445,.841+j*.229,2.652),.019);
  finish();
  if(cabin)for(const m of car.children)if(m.material===pane){
    m.castShadow=false;m.renderOrder=2;
  }
  return car;
}
