import * as T from 'three';
import {plumage,layer} from './roller.js';
import {plume} from './primaries.js';
import {landmarks} from './sightings.js';

const {sin,cos,hypot,atan2,atan,abs,max,min}=Math;
const {smoothstep}=T.MathUtils;
const v=(...a)=>new T.Vector3(...a);
const black=0x271e1b,brown=0x4a3727,umber=0x684f37,cream=0xddcfb2;
const group=(p,x=0,y=0,z=0)=>{
  const a=new T.Group();p.add(a);a.position.set(x,y,z);return a;
};

// The alula and the slotted tips can flex separately from the shoulder.
// The wrist carries the primaries. The broad secondaries belong to the arm.
function mantle(body,mat,side){
  const arm=group(body,.078*side,.035,.071),wrist=group(arm,.449*side,0,.055);
  const inner=layer(arm,mat),outer=layer(wrist,mat);
  const flank=(x,y,z)=>[x*side,y,z];
  inner.oval(umber,side*.211,0,-.044,.306,.043,.137,0,-side*.158,0,12);
  outer.oval(brown,side*.112,0,-.043,.181,.036,.116,0,side*.197,0,11);
  inner.oval(0x332927,.201*side,-.006,-.114,.289,.019,.184,0,-side*.047,0,11);
  outer.oval(0x322920,.125*side,.004,-.104,.219,.018,.173,0,side*.281,0,11);
  for(let j=0;j<16;j++){
    const f=j/15;
    const tone=[0x30292a,0x332821,0x383028][j%3];
    const dx=.446*f;
    plume(inner,flank(dx,-.003,.051*f),flank(dx-.044+.088*f,-.016,-.317+.067*f**3),tone,.029,.016);
    for(const s of [-1,1]){
      const feather=s===1?[0x765439,0x644731,0x866643][j%3]:[0xe4d6bc,0xe5d6bf,0xd2c2a7][j%3];
      plume(inner,flank(dx,.025*s,.063*f),flank(dx-.04+.064*f,.022*s,-.206+.049*f+.015*sin(j*1.3)),feather,.027,.034*s);
    }
  }
  for(let j=0;j<10;j++){
    const [x,z,w]=[[.077,-.317,.038],[.182,-.313,.048],[.298,-.293,.05],[.41,-.259,.058],
      [.468,-.211,.059],[.528,-.154,.059],[.572,-.083,.055],[.547,-.012,.052],[.512,.046,.047],[.443,.089,.041]][j];
    const tip=j/9;
    const start=flank(.04+.109*tip,-.004,.01-.041*tip);
    plume(outer,start,flank(x,.012+.068*tip+.016*cos(j*1.71),z),j%3===0?0x281f1b:0x272322,w,-.011,j>2?.54:.21);
    for(const s of [-1,1]){
      const tone=s===1?0x614933:j>6?0x715a49:0xb9a890;
      plume(outer,flank(.116*tip,.024*s,.025),flank(x*.616,s*.01,z*.68),tone,.058,s*.024,.14);
    }
  }
  plume(outer,flank(.054,.016,.023),flank(.288,.047,.072),black,.028,.016,.15);
  inner.finish();outer.finish();
  return {arm,wrist,side};
}

function glider(parent,mat){
  const root=group(parent),body=group(root),tail=group(body,0,0,-.211),head=group(body,0,-.006,.254);
  root.name='White-backed vulture';
  const breast=layer(body,mat),face=layer(head,mat),fan=layer(tail,mat);
  breast.oval(umber,0,-.01,-.037,.136,.125,.284,.06);
  breast.oval(brown,0,-.058,.056,.119,.094,.178,-.081);
  breast.oval(cream,0,.066,-.14,.117,.043,.124);
  breast.oval(0xe5dcca,0,.016,.151,.112,.108,.074);
  breast.taper(0x705f56,v(0,.016,.148),v(0,-.016,.272),.071,.041);
  for(let i=0;i<33;i++){
    const a=i*6.283/33;
    plume(breast,[.069*cos(a),.07*sin(a),.194],[.119*cos(a),.121*sin(a),.1+.029*sin(i*4)],
      i%3===0?0xdbcaad:0xeee7d8,.016,.003);
  }
  for(const s of [-1,1]){
    breast.oval(0x6b5846,s*.054,-.076,-.189,.042,.038,.08);
    breast.taper(0x514538,v(.051*s,-.087,-.178),v(.046*s,-.078,-.283),.019,.012);
    for(let k=-1;k<=1;k++)breast.taper(black,v(.046*s,-.078,-.267),v(.046*s+k*.014,-.069,-.31),.006,.003,5);
  }
  for(let j=-6;j<=6;j++)plume(fan,[.008*j,0,0],[.026*j,.01-.002*abs(j),-.22+.00087*j*j],j%2?0x2a211d:0x372822,.024,.008);
  face.oval(0x514239,0,-.009,.036,.052,.036,.071,-.15);
  face.oval(0x44342e,0,.002,.018,.052,.051,.079);
  face.oval(0x66554b,0,.034,.021,.043,.022,.048);
  face.oval(0x252322,0,-.031,.053,.034,.019,.058);
  face.taper(0x1c1a19,v(0,.002,.062),v(0,-.008,.124),.032,.018);
  face.taper(0x171515,v(0,-.008,.124),v(0,-.03,.136),.019,.011);
  face.taper(0x161617,v(0,-.028,.136),v(0,-.049,.13),.011,.002);
  for(const s of [-1,1]){
    face.oval(0x251711,s*.045,.011,.044,.011,.011,.011,0,0,0,8);
    face.oval(0x0d0c0b,s*.052,.011,.045,.006,.006,.006,0,0,0,8);
    face.oval(0xc7aa87,s*.056,.013,.046,.0017,.0017,.0017,0,0,0,6);
  }
  breast.finish();face.finish();fan.finish();
  const wings=[-1,1].map(side=>mantle(body,mat,side));
  root.traverse(m=>{m.castShadow=false});
  return {root,head,tail,wings,targets:landmarks(root.name,body,head)};
}

// Thermal centres in reserve metres. The steep western scarp can support
// ridge lift close to the road. Over the flat grasslands birds circle
// much higher. These flight paths continue when the player is elsewhere.
export const cores=[
  [-51460,-18522,374,4],[-51638,-18448,399,2],[-51112,-18619,402,2],
  [-50192,-5665,null,3],[-26722,-17469,null,2],[-5888,-1932,null,1],[-9420,7109,null,2],
  [-20446,-14492,null,1],[-39143,-10154,null,4],[-24962,-32344,null,2]
];
const tau=Math.PI*2;
export function thermalFlight(ctx,seed,index){
  const [x,z,h,count]=cores[index];
  let k=seed^Math.imul(4139,index+71);
  const random=()=>((k=Math.imul(k,1664525)+1013904223|0)>>>0)/4294967296;
  const height=h??ctx.height(x,z)+72+random()*39;
  const sense=random()<.5?-1:1,angle=tau*random(),spread=random()*9;
  return Array.from({length:count},(_,i)=>{
    const radius=29+12*i+random()*7;
    const speed=10.6+random()*2.23;
    const w=sense*speed/radius,phase=angle+i*2.23+.82*random();
    const flapPhase=random()*tau;
    const y=height+i*10+(i===0?0:spread);
    const size=.931+.098*random();
    const id='updraft'+index+'/'+i;
    return {id,size,at(time,soar){
      const t=time+37*i;
      const p=w*t+phase+.062*sin(.31*t+flapPhase);
      // A moving column of rising air allows birds in the same thermal
      // to share the drift without locking the turns to one another.
      const a=.019*time+angle,b=.047*time+angle;
      const X=x+12.3*sin(a)+radius*cos(p),Z=z+11.9*cos(b)+radius*sin(p);
      const u=.084*t+phase;
      const Y=y+9*sin(u)+3.6*sin(.94*p+flapPhase)+soar;
      const rate=w+.01922*cos(.31*t+flapPhase);
      const vx=-radius*sin(p)*rate+.234*cos(a),vz=radius*cos(p)*rate-.559*sin(b);
      const vy=.756*cos(u)+3.384*cos(.94*p+flapPhase)*rate;
      const roll=atan(hypot(vx,vz)*rate/9.81);
      const flex=.73*sin(.84*t+phase)+.27*sin(2.11*t);
      const burst=smoothstep(cos(.172*t+flapPhase),.89,.987);
      return {id,kind:'White-backed vulture',x:X,y:Y,z:Z,velocity:hypot(vx,vz,vy),angle:atan2(vx,vz),pitch:-atan2(vy,hypot(vx,vz)),
        roll,flex,burst,beat:15.1*t+flapPhase,gaze:.165*sin(1.45*t+phase),size};
    }};
  });
}
export function thermals(root,ctx){
  const sites=new Map(),pool=[];
  let material;
  return (time,eye,targets)=>{
    for(const rig of pool)rig.root.visible=false;
    const day=ctx.conditions;
    if(!day||day.afterDark||day.hour<7.2||day.hour>18.15)return;
    const soar=(1-smoothstep(day.hour,7.2,8.82)+smoothstep(day.hour,16.52,18.15))*196;
    let n=0;
    for(let i=0;i<cores.length;i++){
      const [x,z]=cores[i];
      if(abs(eye.x-x)>501||abs(eye.z-z)>501)continue;
      if(!sites.has(i))sites.set(i,thermalFlight(ctx,ctx.wildlifeSeed,i));
      for(const path of sites.get(i)){
        const air=soar+day.wet*141;
        const a=path.at(time,air);
        const d=hypot(a.x-eye.x,a.z-eye.z);
        if(d>391)continue;
        a.flight={path,time,air};
        material??=plumage(0xffffff);
        const rig=pool[n]??=glider(root,material);n++;
        const heading=a.angle,tilt=a.roll+.041*a.flex;
        rig.root.visible=true;
        rig.root.scale.setScalar(a.size);
        rig.root.position.set(a.x,a.y,a.z);
        rig.root.rotation.set(a.pitch,heading,tilt,'YXZ');
        rig.head.rotation.set(.218+.83*a.gaze,.45*tilt+a.gaze,-tilt*.84,'YXZ');
        rig.tail.rotation.y=.071*a.flex;
        rig.tail.rotation.x=.058-.43*a.pitch;
        for(const {arm,wrist,side} of rig.wings){
          arm.rotation.z=side*(.043+.44*a.burst*sin(a.beat))+.054*a.flex;
          wrist.rotation.z=side*(.039+.27*a.burst*sin(a.beat-1.04))-.041*a.flex;
          wrist.rotation.y=side*(.025+.011*a.flex+.139*a.burst*(1+cos(a.beat)));
        }
        for(const target of rig.targets){
          target.animal=a;
          targets.push(target);
        }
      }
    }
  };
}
