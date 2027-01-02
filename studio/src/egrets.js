// Cattle egrets use a moving elephant to flush insects from the grass.
// Time the next short relocation by the adult's progress down its own
// trail. On the ground the birds forage from a fixed patch, so a change
// in the elephant's speed does not slide their feet along the grass.
import * as T from 'three';
import {layer,plumage} from './roller.js';
import {landmarks} from './sightings.js';
import {flightPatch,flushedBird} from './startle.js';
import {followTrail} from './herd-trail.js';
const {PI,sin,cos,abs,floor,hypot,max,min,atan2}=Math;
const {smoothstep:ease,lerp}=T.MathUtils;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const snow=0xf6f2de,shade=0xdcdacb;
const turn=(a,b,u)=>a+atan2(sin(b-a),cos(b-a))*u;

// The inverse of the grassland walk's acceleration and braking curve.
function fraction(f){
  if(f<.075/.85)return Math.sqrt(f*.255);
  if(f>1-.075/.85)return 1-Math.sqrt(.255*(1-f));
  return .075+.85*f;
}

// Evaluate the swept area of a moving body in local coordinates. Leave
// a little extra room on the trunk side and at the tips of the wings.
function gap(x,z,p){
  const dx=x-p.x,dz=z-p.z;
  const l=dx*p.c-dz*p.s,v=dx*p.s+dz*p.c;
  return hypot(max(0,abs(l-.38*p.size)-1.82*p.size),v)-1.06*p.size;
}
const routes=new WeakMap();
function dart(guide,i,k,n,phase,side){
  const {trail,start,end}=guide.escortPath;
  let cache=routes.get(trail);
  if(!cache){cache=[[],[]];routes.set(trail,cache)}
  const hops=cache[i];
  if(hops[k])return hops[k];
  const secs=max(.01,end-start),at=guide.escortPath.pace?.when??fraction;
  const motion=j=>{
    if(j===0&&trail.length>.001)return {takeoff:start-1.24+.26*i,duration:min(3.3,1.36+trail.length/n*.182)};
    const lift=.256+.325*i+.072*sin(3.103*phase+2.237*j);
    const when=at((j+lift)/n),span=at((j+1)/n)-when;
    const takeoff=start+secs*when;
    const duration=min(span*secs*.938,1.08+trail.length/n*.106);
    return {takeoff,duration};
  };
  let {takeoff,duration}=motion(k);
  const station=j=>{
    const p=followTrail(trail,j/n);
    // Endpoints must agree across successive walks, including an
    // interval in which the family decides to stay put.
    const fixed=!j||j===n;
    const d=fixed?guide.restAngle:atan2(p.s,p.c);
    const visit=motion(max(0,j-1));
    const from=visit.takeoff+visit.duration-.1;
    const to=motion(j).takeoff+.12;
    const samples=[];
    if(fixed)samples.push(...trail.familyAt(j?trail.period:0));
    else for(let s=0;s<=Math.ceil((to-from)*4);s++)samples.push(...trail.familyAt(min(to,from+s*.25)));
    const near=trail.cover.filter(q=>abs(q.x-p.x)<10+q.r&&abs(q.z-p.z)<10+q.r);
    const offset=fixed?3.82:2.084+.37*sin(j*2.11+phase);
    let best=Infinity,chosen;
    for(let trial=0;trial<96;trial++){
      const r=offset+.57*floor(trial/8),spin=trial%8;
      const yaw=d+.245*floor((spin+1)/2)*(spin%2?-1:1);
      const x=p.x+r*side*sin(yaw),z=p.z+r*side*cos(yaw);
      let cost=(r-offset)**2+(yaw-d)**2*6;
      if(cost>=best)continue;
      for(const q of near)cost+=max(0,q.r+.26-hypot(q.x-x,q.z-z))**2*164;
      for(const q of samples){
        const clearance=fixed?hypot(x-q.x,z-q.z)-3.4*q.size:gap(x,z,q);
        cost+=max(0,.393-clearance)**2*85;
        if(cost>best)break;
      }
      if(cost<best){best=cost;chosen={x,z,d}}
      if(!best)break;
    }
    return chosen;
  };
  const a=hops[k-1]?.b??station(k),b=hops[k+1]?.a??station(k+1);
  // A waiting adult can pause between two foraging patches. Look for
  // the calf running up behind the nearer bird. Solve once in trail time
  // so rewinding and playing the approach give the same launch.
  let flushed=false;
  const pace=guide.escortPath.pace;
  if(i===0&&pace?.cue&&k>0&&k===floor(n*pace.position(start+12))){
    let previous=Infinity;
    for(let u=start+10.5;u<min(takeoff,start+13.4);u+=.125){
      let distance=Infinity;
      for(const animal of trail.familyAt(u))if(animal.young)
        distance=min(distance,hypot(a.x-animal.x,a.z-animal.z));
      if(distance<2.92&&previous-distance>.18&&previous<Infinity){
        takeoff=u;flushed=true;
        break;
      }
      previous=distance;
    }
  }
  const flight=atan2(a.z-b.z,b.x-a.x);
  const shift=1.041*sin(phase*2.399+k*2.417);
  const next=1.041*sin(phase*2.399+(k+1===n?0:k+1)*2.417);
  const lo=sin(flight),hi=cos(flight);
  const points=[];
  for(let j=1;j<22;j++){
    const t=j/22,u=ease(t,0,1),s=sin(PI*u);
    points.push({x:lerp(a.x,b.x,u),z:lerp(a.z,b.z,u),r:s**.742,
      company:trail.familyAt(takeoff+t*duration),drift:sin(u*PI*.917)*s});
  }
  const normal=flushed?.642:min(1,.129*trail.length/n)*(1.18+.83*(1+cos(phase*5+k*1.185)));
  let best=Infinity,arc;
  for(const turn of [.53,-.46,1.37,-1.37,2.57,-2.57,3.89,-3.89]){
    const bank=turn*side;
    let height=normal,cost=(turn-.53)**2*.76;
    for(const p of points){
      const x=p.x+lo*p.drift*bank,z=p.z+hi*p.drift*bank;
      for(const elephant of p.company){
        const clear=gap(x,z,elephant);
        if(clear<.395){
          // When the family changes direction the shortest course can
          // be over their backs. Lift over them or choose another arc.
          const above=(elephant.size*3.68+.372)/p.r;
          height=max(height,above);
        }
      }
      if(cost+(height-normal)**2>=best)break;
    }
    cost+=(height-normal)**2;
    if(cost<best){best=cost;arc={bank,height:min(5.41,height)}}
  }
  return hops[k]={a,b,flight,shift,next,takeoff,duration,...arc};
}

// On a clear approach the first egret forages beside the stopped calf
// before hopping ahead of it. Cache both endpoints in trail coordinates
// so a seek during the flight gives exactly the same wingbeat and arc.
const visits=new WeakMap();
function calfVisit(guide,n,phase){
  const {trail,start,pace}=guide.escortPath;
  if(visits.has(trail))return visits.get(trail);
  visits.set(trail,null);
  const herd=trail.familyAt(start+7);
  const calf=herd.find(q=>q.young);
  if(!calf||n<2||pace.position(start+10)*n>=2||pace.position(start+9.92)*n<1)return;
  const first=dart(guide,0,0,n,phase,1),second=dart(guide,0,1,n,phase,1);
  const land=first.takeoff+first.duration;
  if(land>start+3.32||second.takeoff<start+10.12)return;
  const {x,z,c,s}=calf;
  const patch={x:x+1.86*c+.68*s,z:z-1.86*s+.68*c,d:calf.angle};
  const ahead=first.b;
  if(hypot(ahead.x-patch.x,ahead.z-patch.z)>7||
     trail.cover.some(q=>hypot(q.x-patch.x,q.z-patch.z)<q.r+.42)||
     herd.some(q=>q!==calf&&gap(patch.x,patch.z,q)<.6))return;
  const hop=(a,b,when,duration,shift,next)=>({a,b,shift,next,takeoff:start+when,
    duration,flight:atan2(a.z-b.z,b.x-a.x),height:.69,bank:.44});
  const visit={inbound:hop(ahead,patch,3.32,1.63,first.next,2.66),
    outbound:hop(patch,ahead,8.23,1.69,2.66,second.shift)};
  visits.set(trail,visit);
  return visit;
}

export function amongFeet(guide,t,i){
  const {trail,f}=guide.escortPath;
  if(!trail?.familyAt)return null;
  const phase=guide.phase+3.178*i,side=i===0?1:-1;
  const n=max(1,Math.round(trail.length/(8.63+.877*sin(phase*9.131))));
  const k=min(n-1,floor(n*f));
  let hop=dart(guide,i,k,n,phase,side);
  const age=guide.elapsed-guide.escortPath.start;
  if(!i&&guide.escortPath.pace?.cue&&age>=3.32&&age<9.92){
    const visit=calfVisit(guide,n,phase);
    if(visit)hop=age<6?visit.inbound:visit.outbound;
  }
  const {a,b,flight,shift,next,takeoff,duration,height,bank}=hop;
  const time=guide.elapsed-takeoff;
  const u=trail.length<.001?0:ease(time,0,duration);
  const beat=time*PI*6.067;
  const rising=sin(u*PI);
  const stretch=ease(u,0,.146)*(1-ease(u,.813,1));
  const drift=sin(u*PI*.917)*rising;
  const dev=atan2(1.82*PI*bank*sin(1.917*PI*u),max(.1,hypot(a.z-b.z,b.x-a.x))*2);
  const angle=(u<.5?turn(a.d+shift,flight,ease(u,0,.195)):
    turn(flight,b.d+next,ease(u,.803,1)))-dev;
  const x=lerp(a.x,b.x,u)+sin(flight)*drift*bank;
  const z=lerp(a.z,b.z,u)+cos(flight)*drift*bank;
  const peak=u<1?height*rising**.742:0;
  const peck=max(0,sin(4.733*t+phase+.627*cos(1.047*t+phase)))**6*(1-stretch)*ease(cos(1.52*t+phase),-.32,.3);
  const watch=(1-stretch)*cos(t*2.184+phase);
  return {id:guide.id+'/egret/'+i,kind:'Cattle egret',x,z,angle,peck,beat,watch,stretch,airTime:time,
    size:.957+.07*sin(phase),u,peak,activity:stretch>.2?'flying':'feed'};
}
function wingtips(body,mat,s){
  const wing=new T.Group();body.add(wing);
  wing.position.set(.034*s,.037,.038);
  const fore=new T.Group();wing.add(fore);fore.position.set(.196*s,0,.021);
  const arm=layer(wing,mat),hand=layer(fore,mat);
  arm.oval(snow,.1*s,.001,.001,.132,.019,.079,.09,-s*.194,0,10);
  for(let i=0;i<11;i++){
    const d=i/10;
    arm.oval(i%2?0xfbf8e7:0xe5e3d7,s*(.021+.176*d),-.003,.017-.071,.022,.007,.089,0,s*(.217-.17*d),0,7);
    const a=-.323+1.631*d;
    const length=.123-.024*sin(4.81*d);
    hand.oval(i<4?shade:i%3?snow:0xfffcf2,s*(.082*d+length*sin(a)),.008*d,-.027-length*cos(a),.0254-.006*d,.006,length,
      .095*sin(9*d),-a*s,0,8);
  }
  hand.oval(snow,s*.076,.001,-.013,.125,.014,.059,.09,-s*.016,0,9);
  arm.finish();hand.finish();return {wing,fore,s};
}
function egret(parent,mat){
  const body=new T.Group(),root=new T.Group(),face=new T.Group();
  parent.add(root);root.add(body);body.add(face);root.name='Cattle egret';
  const bush=layer(body,mat),brow=layer(face,mat),legs=[],wings=[];
  bush.oval((x,y,z)=>y>-.032?snow:shade,0,0,0,.076,.078,.162,.091);
  bush.oval(shade,0,-.019,-.143,.062,.012,.087,-.083);
  bush.oval(snow,0,.027,.073,.063,.085,.071,-.359);
  brow.oval((x,y)=>y>.028?0xf9d9a1:snow,0,.006,.006,.035,.039,.057,-.231);
  brow.taper(0xd99122,V(0,.006,.044),V(.001,.001,.137),.014,.001,10);
  brow.taper(0x502915,V(0,-.002,.042),V(0,.001,.134),.007,.0005,8);
  for(const s of [-1,1]){
    brow.oval(0xd5b243,s*.032,.012,.024,.006,.009,.01,0,0,0,8);
    brow.oval(0x27231e,s*.036,.013,.024,.0043,.005,.005,0,0,0,8);
    const stick=new T.Group();body.add(stick);stick.position.set(s*.023,-.043,-.024);
    const leg=layer(stick,mat);
    const joint=V(0,-.079,-.028),pad=V(0,-.195,-.001);
    leg.taper(0x504334,V(0,0,0),joint,.0074,.0059);
    leg.taper(0x584437,joint,pad,.0056,.0041);
    for(const k of [-1,0,1])leg.taper(0x544437,pad,V(.021*k,-.196,.052-.013*abs(k)),.0029,.0015,4);
    leg.finish();legs.push(stick);
    wings.push(wingtips(body,mat,s));
  }
  const feathers=layer(body,mat);
  feathers.oval(0xf1ede1,0,.035,-.031,.079,.059,.161,.263);
  const folded=feathers.finish();
  bush.finish();brow.finish();
  // Three parts of the folded neck lengthen as the bill strikes.
  const neck=[];
  for(let i=0;i<3;i++){
    const piece=layer(body,mat);
    piece.oval(i===1?0xe8e5d6:snow,0,0,0, .035-.004*i,1,.037-.004*i,0,0,0,10);
    neck.push(piece.finish());
  }
  const up=V(0,1,0),path=[V(0,.021,.092),V(),V(),face.position],delta=V();
  const targets=landmarks('Cattle egret',body,face);
  const pose=a=>{
    const {stretch:f,peck,peak,beat,watch,u}=a;
    const bow=sin(PI*u);
    const push=f*cos(PI*u);
    body.position.y=.238+.019*f-.017*peck;
    body.rotation.x=-.25*push;
    face.position.set(.02*watch,.185-.228*peck-.134*f+.009*watch,.163+.092*peck+.022*f);
    path[1].set(.006*watch,.086-.093*peck-.044*f,.122+.078*peck);
    path[2].set(.013*watch,.143-.17*peck-.077*f,.088+.142*peck+.027*f);
    for(let i=0;i<3;i++){
      const p=neck[i],l=path[i],r=path[i+1];
      p.position.lerpVectors(l,r,.5);
      delta.subVectors(r,l);p.scale.y=.5*delta.length()+.026;
      p.quaternion.setFromUnitVectors(up,delta.normalize());
    }
    face.rotation.set(.121+.94*peck+.22*push,.357*watch,0,'YXZ');
    for(const leg of legs)leg.rotation.x=f*1.31;
    folded.visible=f<.56;
    for(const {wing,fore,s} of wings){
      wing.visible=f>.04;
      wing.rotation.set(-.086*f,s*1.369*(1-f),s*(.073+f*.976*sin(beat)),'YXZ');
      fore.rotation.set(-.019,s*(.122+.21*cos(beat))*f+s*(1-f)*1.923,s*f*.42*sin(beat-.98),'YXZ');
      wing.scale.x=.46+.54*f;
    }
    root.visible=true;root.position.set(a.x,a.y+peak,a.z);
    root.scale.setScalar(a.size);root.rotation.set(0,a.angle+PI/2,.052*bow,'YXZ');
    for(const target of targets)target.animal=a;
  };
  return {root,targets,pose};
}

export function feedingParty(root,ctx){
  let mat;const pool=[];
  return (time,eye,targets,shadow)=>{
    let n=0;
    ctx.egretLift=null;
    for(const bird of pool)bird.root.visible=false;
    const patch=ctx.flush=flightPatch(ctx,eye);
    if(ctx.conditions?.afterDark||ctx.conditions?.wet)return;
    if(patch){
      for(let i=0;i<patch.count;i++){
        const a=flushedBird(ctx,patch,i);
        if(a.size<.04)continue;
        mat??=plumage(0xfffef8);
        const bird=pool[n++]??=egret(root,mat);
        bird.pose(a);
        if(!ctx.riverPhoto){
          a.flight={time,path:{at(at){
            const b=flushedBird(ctx,patch,i,patch.age+at-time);
            return {x:b.x,y:b.y+b.peak+.237,z:b.z};
          }}};
          targets.push(...bird.targets);
        }
        if(a.peak<.43)shadow.add(a.x,a.y,a.z,cos(a.angle),-sin(a.angle),0,.341,.209);
      }
    }
    for(const guide of ctx.creatures){
      if(!guide.escortPath||hypot(eye.x-guide.x,eye.z-guide.z)>108)continue;
      const count=ctx.conditions.green?2:1;
      for(let i=0;i<count;i++){
        const a=amongFeet(guide,time,i);
        if(!a)continue;
        if(!i&&guide.reunion&&a.airTime>=0&&a.airTime<.35)
          ctx.egretLift={x:a.x,z:a.z,age:a.airTime};
        a.y=ctx.height(a.x,a.z);
        // When the bird flits across a narrow lens, lead the camera
        // by the change in its bearing rather than chasing the last frame.
        a.flight={time,path:{at(at){
          const offset=at-time;
          const p=amongFeet({...guide,elapsed:guide.elapsed+offset},at,i);
          return {x:p.x,y:ctx.height(p.x,p.z)+p.peak+.237,z:p.z};
        }}};
        mat??=plumage(0xfffef8);
        const bird=pool[n]??=egret(root,mat);
        n++;
        bird.pose(a);
        targets.push(...bird.targets);
        if(a.peak<.43)shadow.add(a.x,a.y,a.z,cos(a.angle),-sin(a.angle),0,.341,.209);
      }
    }
  };
}
