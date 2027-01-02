// A hoof's support interval has a physical consequence. Deposit the print
// where the foot lands and release dust on toe-off, at the same spot.
import * as T from 'three';
import {hoofPhase,hoofLead} from './wildlife.js';
import {support,foothold} from './pasture-loop.js';
import {hyenaPhase,hyenaSupport} from './hyena.js';
import {heavySupport,elephantLeg,elephantRelease} from './heavy.js';
import {contactTime,pawPhase} from './feline.js';
const {sin,cos,hypot,min,max,PI,floor}=Math;
const tau=PI*2;
const specs={
  'Thomson’s gazelle':[.041,.032,3],Elephant:[.263,.229,0],Hippo:[.218,.161,1],Zebra:[.091,.08,2],Giraffe:[.124,.104,3],
  Wildebeest:[.089,.068,3],Lion:[.085,.079,4],Leopard:[.063,.056,4],'Spotted hyena':[.07,.059,5]
};
const find=new WeakMap(),point=new T.Vector3();
function legMap(rig){
  let legs=find.get(rig);
  if(legs)return legs;
  legs=[];
  for(const foot of rig.mesh.skeleton.bones){
    if(!['paw','pad','pastern'].includes(foot.name))continue;
    const feline=foot.name==='paw',heavy=foot.name==='pad';
    const hip=feline?foot.parent.parent.parent:foot.parent.parent;
    const fore=hip.name==='shoulder';
    legs.push({foot,feline,heavy,fore,side:hip.position.z<0?-1:1});
  }
  find.set(rig,legs);
  return legs;
}
function where(rig,foot,lead=0,drop=0){
  point.set(lead,-drop,0);
  for(let b=foot;b;b=b.parent){
    point.multiply(b.scale).applyQuaternion(b.quaternion).add(b.position);
    if(b===rig.mesh)break;
  }
  return point;
}
// Place the tightest contact under the posed pad, including the last
// planted foot before a turn. The ground still receives a broader shadow
// from the belly. Release the contact as the foot lifts off the ground.
export function footShade(rig,a,ground,shadow,fx,fz,slope,weight){
  const spec=specs[a.kind];
  if(!spec)return;
  const size=a.size,wide=a.kind==='Elephant',long=a.kind==='Giraffe';
  for(const {foot,feline,heavy} of legMap(rig)){
    const pad=heavy?(wide?.198:.139):feline?.059:long?.099:.077;
    const tip=feline?.051:heavy?.059:long?.033:.024;
    const {x,y,z}=where(rig,foot,tip,pad);
    const floor=ground(x,z),rise=(y-floor)/size;
    const touch=1-T.MathUtils.smoothstep(rise,.009,wide?.214:.125);
    if(touch<=0)continue;
    const spread=size*(2.24+.63*(1-touch));
    shadow.add(x,floor,z,fx,fz,slope,spread*spec[0],spread*spec[1],.684*touch*weight,.013);
  }
}

const pressure=`
  varying vec2 local;
  varying float age,code;
  float pad(vec2 p,vec2 r){
    float d=length(p/r);
    float a=clamp(fwidth(d),.05,.47);
    return 1.-smoothstep(.79-a,1.+a,d);
  }
  void main(){
    vec2 p=local;
    vec2 cell=floor(31.*p);
    float grain=fract(sin(dot(cell,vec2(57.31,15.73)))*3653.417);
    p+=.053*(grain-.5);
    float shape=0.;
    if(code<.5){
      shape=pad(p,vec2(.91,.88));
      shape*=.84+.16*sin(p.x*36.+cos(p.y*17.));
      p.y=abs(p.y);
      shape=max(shape,pad(p-vec2(.81-.21*step(.45,p.y),.29+.295*step(.45,p.y)),vec2(.21,.19)));
    }else if(code<1.5){
      shape=pad(p+vec2(.27,0.),vec2(.61,.77));
      p.y=abs(p.y);
      shape=max(shape,max(pad(p-vec2(.52,.24),vec2(.45,.26)),pad(p-vec2(.26,.689),vec2(.39,.24))));
    }else if(code<2.5){
      shape=pad(p,vec2(.89,.87));
      shape*=smoothstep(.024,.21,abs(p.y)+.36*p.x+.09);
    }else if(code<3.5){
      p.y=abs(p.y);
      shape=pad(vec2(p.x,p.y-.37+.117*p.x),vec2(.92,.32));
    }else{
      p.y=abs(p.y);
      shape=max(pad(p+vec2(.376,0.),vec2(.486,.579)),pad(p+vec2(.56,-.36),vec2(.29,.28)));
      shape=max(shape,max(pad(p-vec2(.517,.218),vec2(.308,.212)),pad(p-vec2(.193,.63),vec2(.326,.228))));
      if(code>4.5){
        shape=max(shape,max(pad(p-vec2(.896,.224),vec2(.103,.063)),pad(p-vec2(.626,.649),vec2(.1,.061))));
      }
    }
    float edge=dFdy(shape)-.35*dFdx(shape);
    float rim=smoothstep(.21,.86,-edge)*(1.-.4*shape);
    vec3 pigment=mix(vec3(.009,.0045,.0021),vec3(.46,.325,.218),rim);
    gl_FragColor=vec4(pigment,age*max(rim,shape)*(.84+.29*grain));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
function softGround(root,ctx){
  const count=640,record=new Array(count);
  const geometry=new T.BufferGeometry(),indices=[];
  const location=new T.BufferAttribute(new Float32Array(12*count),3).setUsage(T.DynamicDrawUsage);
  const stamp=new T.BufferAttribute(new Float32Array(16*count),4).setUsage(T.DynamicDrawUsage);
  for(let i=0;i<count;i++){let j=i*4;indices.push(j,j+1,j+2,j,j+2,j+3)}
  geometry.setIndex(indices);geometry.setAttribute('position',location);geometry.setAttribute('track',stamp);
  const clock={value:0},life={value:120};
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,side:T.DoubleSide,
    uniforms:{clock,life},
    vertexShader:`
      attribute vec4 track;
      varying vec2 local;
      varying float age,code;
      uniform float clock,life;
      void main(){
        local=track.xy;code=track.z;
        float gone=(clock-track.w)/life;
        age=track.w==0.||gone<0.?0.:.763*(1.-smoothstep(.26,1.,gone));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:pressure});
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Tracks in the dust';mesh.frustumCulled=false;mesh.visible=false;
  root.add(mesh);
  let slot=0,dirty=false,last=-999;
  let sampled=ctx.animalTime,wear=1;
  return {
    advance(){
      const elapsed=ctx.animalTime-sampled;
      sampled=ctx.animalTime;
      // Keep a local erosion clock so a dry spell cannot restore a
      // washed-out trail. Large waits and returning to an earlier tape
      // clear old impressions. No epoch time goes into a float32 shader.
      if(elapsed<0||elapsed>162){
        record.fill(undefined);stamp.array.fill(0);
        dirty=true;wear=1;last=-999;slot=0;
      }else wear+=elapsed*(ctx.conditions?.wet?4.05:1);
    },
    write(a,x,z,angle){
      const [rx,rz,id]=specs[a.kind];
      const fx=cos(angle),fz=-sin(angle);
      const at=wear;
      for(let j=0;j<4;j++){
        const u=j===0||j===3?-1:1,v=j<2?-1:1;
        const dx=rx*a.size*u,dz=rz*a.size*v;
        const ax=x+fx*dx-fz*dz,az=z+fz*dx+fx*dz;
        location.setXYZ(slot*4+j,ax,ctx.height(ax,az)+.022,az);
        stamp.setXYZW(slot*4+j,u,v,id,at);
      }
      record[slot]={kind:a.kind,x,z,angle,at,source:a.id};
      slot=(slot+1)%count;
      dirty=true;last=wear;
    },
    update(){
      const t=wear,car=ctx.driver;
      clock.value=t;life.value=162;
      mesh.visible=last+life.value>t;
      if(dirty){location.needsUpdate=stamp.needsUpdate=true;dirty=false}
      ctx.spoor=null;
      if(!mesh.visible||ctx.flight||ctx.guidedNight||ctx.log)return;
      const dirX=-sin(car.angle),dirZ=-cos(car.angle);
      let best=Infinity;
      for(const r of record){
        if(!r||r.at>t||t-r.at>life.value*.82)continue;
        const dx=r.x-car.x,dz=r.z-car.z;
        const ahead=dx*dirX+dz*dirZ;
        if(ahead<6||ahead>26)continue;
        const distance=hypot(dx,dz);
        if(distance>ahead*1.36)continue;
        const score=Math.abs(distance-11)+.033*(t-r.at)-(r.kind==='Lion'?3:0);
        if(score<best){best=score;ctx.spoor=r}
      }
    }
  };
}
// Water movement is sampled from the posed ankles, including short
// steps while turning. The pressure wave stays at the old footprint.
export function wading(ctx){
  const contacts=new Map(),waves=[];
  const ease=T.MathUtils.smoothstep;
  let clock;
  return {
    begin(time){
      if(time<clock||time-clock>1.7){contacts.clear();waves.length=0}
      clock=time;
    },
    feet(rig,a,river){
      if(!ctx.rings||!ctx.water)return;
      const near=ctx.water(a.x,a.z,false);
      if(!near||near.d>near.width+3.3)return;
      const feet=legMap(rig),stamp=ctx.rings.ankles(a,clock);
      if(!stamp)return;
      const previous=contacts.get(a.id),pads=[];
      for(let i=0;i<feet.length;i++){
        const part=feet[i],ankle=where(rig,part.foot);
        const {x,z}=ankle,y=ankle.y-.19*a.size;
        const pool=ctx.water(x,z);
        const depth=pool?pool.y-y:-1;
        const wet=pool?ease(depth,-.009,.107)*(1-ease(pool.d,pool.width-.62,pool.width+.02)):0;
        const p=previous?.pads[i],dt=clock-previous?.at,continuous=p&&dt>0&&dt<.34;
        const pace=continuous?min(1,hypot(p.x-x,p.z-z)/(dt*3.08)):0;
        pads.push({x,z,wet,pace});
        stamp(i,x,z,wet,pace);
        if(!continuous||!wet)continue;
        if((pace<.24&&p.pace>=.24)||wet>.37&&p.wet<=.37){
          const force=a.size*min(1,.61+pace)*(.54+.46*a.stride);
          waves.push({x,z,at:clock,force});
        }
        if(pace>.18)river.ripple({...a,x,z,size:.356*a.size,angle:Math.atan2(p.z-z,x-p.x),impact:pace},
          {stage:pool.y,soak:depth},clock,.68*wet*pace);
      }
      contacts.set(a.id,{pads,at:clock});
    },
    end(){
      for(const [id,p] of contacts)if(clock-p.at>.35)contacts.delete(id);
      while(waves.length&&clock-waves[0].at>1.7)waves.shift();
      for(let i=waves.length-1;i>=0;i--){
        const p=waves[i];ctx.rings?.impulse(p.x,p.z,clock-p.at,p.force);
      }
    }
  };
}

const pads=[true,false].flatMap(fore=>[-1,1].map(side=>elephantLeg(fore,side)));
const landed=(before,after)=>after.u===1&&(before.u<1||before.k<after.k);

// Sample the last few seconds of the actual family trail on a fixed
// clock. The same support intervals and planted centres drive the rig,
// even if the viewer arrives here by dragging the replay playhead.
function familyDust(ctx,dust,ticks,trails){
  const rate=32,t=ctx.log.sec,now=floor(t*rate+1e-7);
  const from=now-Math.ceil(dust.lifetime*rate);
  const herd=ctx.creatures.filter(a=>a.kind==='Elephant'&&a.trailAt);
  if(!herd.length)return;
  const lead=hoofLead('Elephant');
  const calf=herd.find(a=>a.id===ctx.log.entry.actors[1]);
  const eye=ctx.log.eye??ctx.driver;
  dust.rewind(t,calf?hypot(calf.x-eye.x,calf.z-eye.z):0);
  // Reuse the exact contact centres for the short-lived bend in the
  // grass. The cache outlives individual snapshots of the animals.
  for(const a of herd){
    let trail=trails.get(a.id);
    if(!trail)trails.set(a.id,trail={hits:[]});
    trail.time=t;trail.hits.length=0;
    a.padTrail=trail;
  }
  for(const tick of ticks.keys())if(tick<from||tick>now)ticks.delete(tick);
  for(let tick=from;tick<=now;tick++){
    const at=tick/rate;
    if(!ticks.has(tick)){
      const hits=[];
      for(const animal of herd){
        const a=animal.trailAt(t-at);
        if(!a?.track.arc||a.speed<=.65)continue;
        const prev=animal.trailAt(t-at+1/rate)?.track;
        if(!prev?.arc||prev.progress>a.track.progress)continue;
        for(const leg of pads){
          const {front,side}=leg,duty=heavySupport(true,front);
          const after=support(a.track,front,side,duty,lead);
          if(after.u<1||!landed(support(prev,front,side,duty,lead),after))continue;
          const p=foothold(a.track,leg,duty,lead,elephantRelease(front));
          const u=leg.restX+p.reach,v=leg.restZ+p.lateral;
          const c=cos(a.angle),s=sin(a.angle);
          const x=a.x+a.size*(u*c+v*s),z=a.z+a.size*(v*c-u*s);
          hits.push({id:animal.id,x,y:ctx.height(x,z),z,at,angle:a.angle,side,size:a.size,speed:a.speed,rush:a.rush});
        }
      }
      ticks.set(tick,hits);
    }
    for(const hit of ticks.get(tick)){
      const {id,x,y,z,angle,side,size,speed,rush}=hit;
      dust.landing(x,y,z,at,angle,side,size,speed,rush);
      if(t-at<1.8)trails.get(id)?.hits.push(hit);
    }
  }
}

export function stepMarks(root,ctx,dust){
  const ground=softGround(root,ctx);
  const ticks=new Map(),trails=new Map();
  let previous=new Map(),active=new Map();
  return {
    begin:ground.advance,
    step(rig,a,driver,t,dt,angle,range){
      const kind=a.kind;
      if(!specs[kind])return;
      const legs=legMap(rig);
      let trace=previous.get(a.id);
      if(!trace||dt<0||dt>.28||a.step<trace.step){
        trace={step:a.step,run:a.run,track:a.track,landings:a.landings,launches:a.launches,stot:a.stot,feet:[null,null,null,null]};
        active.set(a.id,trace);return;
      }
      const soft=ctx.conditions?.wet;
      // Match the cub's planted hind paws in feline.catLeg.
      const lead=a.invitation&&a.young?-.234*tau:hoofLead(kind);
      let road;
      for(let i=0;i<legs.length;i++){
        const {foot,fore,side,feline,heavy}=legs[i];
        const cycle=p=>(a.trot!=null?hyenaPhase(p.step,a.trot,fore,side):feline?pawPhase(p.step,p.run,fore,side):hoofPhase(p.step,lead,p.run,fore,side))/tau;
        const duty=r=>a.trot!=null?hyenaSupport(a.trot):feline?contactTime(fore,r):heavy?heavySupport(kind==='Elephant',fore):
          kind==='Giraffe'?(fore?.707:.658):.57-.315*r;
        const cur=cycle(a),last=cycle(trace);
        const jumping=a.stot||trace.stot;
        let land=jumping?a.landings>trace.landings:floor(cur)>floor(last);
        let lift=jumping?a.launches>trace.launches:floor(cur-duty(a.run))>floor(last-duty(trace.run));
        if(a.track&&trace.track){
          const before=support(trace.track,fore,side,duty(trace.run),lead);
          const after=support(a.track,fore,side,duty(a.run),lead);
          land=kind==='Elephant'?landed(before,after):before.u>0&&before.u<1&&after.u===1;
          lift=after.u>0&&after.u<1&&(before.u===0||before.u===1);
        }
        if(!land&&!lift)continue;
        const here=where(rig,foot),x=here.x,z=here.z;
        if(!Number.isFinite(x+z))continue;
        road??=ctx.nearest(x,z,0).d;
        if(land){
          trace.feet[i]={x,z};
          if(road<3.04&&range<70)ground.write(a,x,z,angle);
          // A broad elephant pad pushes loose soil out as it lands. Its
          // weight can lift dust even at a walk, well before toe-off.
          if(kind==='Elephant'&&!soft&&range<72&&a.speed>.65&&!(a.trailAt&&ctx.log?.entry.id==='family')){
            dust.landing(x,ctx.height(x,z),z,t,angle,side,a.size,a.speed,a.rush);
          }
          if(land&&jumping&&!soft&&fore&&a.variant){
            dust.emit(x,ctx.height(x,z),z,t,false,.41*a.size,angle);
          }
          // The recorded lens may watch from the far side of the road.
          // Keep the ground print relative to the jeep for suspension,
          // but measure what we can hear from the actual viewing place.
          const eye=ctx.log?.eye;
          const distance=eye?hypot(x-eye.x,z-eye.z):range;
          if(distance<38||kind==='Elephant'&&distance<72){
            const level=(a.landings!=null?(jumping&&a.variant?.58:.223):kind==='Elephant'?1.48:kind==='Hippo'?1.24:kind==='Giraffe'?1.12:feline?.27:.81)*a.size*(.7+.46*a.run);
            const featured=eye&&ctx.log.entry.actors.includes(a.id);
            const accent=featured?(feline?1.8:1.43):1;
            ctx.impacts.push({pad:feline||heavy,cat:feline,fore,side,featured,elephant:kind==='Elephant'?a:null,dx:x-driver.x,dz:z-driver.z,range:distance,
              volume:accent*level*min(1,8/max(1,distance))*(1-T.MathUtils.smoothstep(distance,19,38)),grass:road>3});
          }
        }
        if(lift&&!soft&&kind!=='Elephant'&&(a.run>.18||road<3.08)){
          const p=trace.feet[i]||{x,z};
          if(!feline||a.run>.24)dust.emit(p.x,ctx.height(p.x,p.z),p.z,t,a.run>.2,(a.landings!=null?.302:feline?.55:.86)*(road>3?.8:1),angle);
          trace.feet[i]=null;
        }
      }
      trace.step=a.step;trace.run=a.run;trace.track=a.track;trace.stot=a.stot;trace.landings=a.landings;trace.launches=a.launches;
      active.set(a.id,trace);
    },
    finish(){
      previous.clear();
      [active,previous]=[previous,active];
      if(ctx.log?.entry.id==='family'&&!ctx.conditions.wet)familyDust(ctx,dust,ticks,trails);
      else {ticks.clear();trails.clear()}
      ground.update();
    }
  };
}

// The lenses are out over the bonnet. At ten metres the displacement from
// the centre of the jeep is enough to look past a hoofprint completely.
export function trackAim(ctx,p){
  const car=ctx.driver,dx=p.x-car.x,dz=p.z-car.z;
  const s=sin(car.angle),c=cos(car.angle);
  const right=dx*c-dz*s,front=-dx*s-dz*c;
  const range=hypot(dx,dz);
  let yaw=Math.atan2(right,front),distance=range;
  for(let i=0;i<4;i++){
    const side=sin(yaw),r=T.MathUtils.smoothstep(side,.28,.79),l=T.MathUtils.smoothstep(-side,.24,.78);
    const x=ctx.passenger?-.32+r*.99-l*.38:.32+r*.38-l*.99;
    const u=right-x-.77*side,v=front-.04-1.22*cos(yaw);
    distance=hypot(u,v);
    yaw=Math.atan2(u,v);
  }
  const up=ctx.height(p.x,p.z)-car.y-2.05;
  return {range,yaw,pitch:Math.atan2(up,distance)-car.grade+.078};
}
