// Rendering only. Wildlife exists in the world model before any rig is made.
import * as T from 'three';
import {riverBreath} from './river-breath.js';
import {surfacing} from './surfacing.js';
import {greetCalf} from './family-gesture.js';
import {greetCub} from './cub-contact.js';
import {interlock} from './interlock.js';
import {feedingParty} from './egrets.js';
import {thermals} from './thermals.js';
import {treelineAttention} from './treeline-attention.js';
import {leafContact} from './browse.js';
import {closestWarning} from './warnings.js';
import {watching} from './gate-family.js';
import {leapEvents} from './leap-events.js';
import {stepMarks,wading,footShade} from './prints.js';
import {riverLife} from './river-life.js';
import {hoofDust} from './hoof-dust.js';
import {tommy} from './tommies.js';
import {wrap} from './wheel.js';
const {cos,sin,atan2,min,max,hypot,abs,random}=Math;
const {smoothstep,clamp}=T.MathUtils;

// Soft contact directly beneath animals also beyond the sun shadow map.
// Align the patch with the slope under the animal.
function shade(parent){
  const count=576,vertices=new Float32Array(count*12),uv=[],indices=[];
  for(let i=0;i<count;i++){
    uv.push(-1,-1,1,-1,1,1,-1,1);
    const k=i*4;indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  const g=new T.BufferGeometry();
  g.setIndex(indices);
  const pos=new T.BufferAttribute(vertices,3).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',pos);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const strength=new T.BufferAttribute(new Float32Array(count*4),1).setUsage(T.DynamicDrawUsage);
  g.setAttribute('strength',strength);
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,
    vertexShader:'attribute float strength; varying vec3 st; void main(){st=vec3(uv,strength);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec3 st;void main(){float q=dot(st.xy,st.xy);gl_FragColor=vec4(.038,.021,.013,st.z*pow(max(0.,1.-q),2.1));}'});
  const patches=new T.Mesh(g,m);patches.frustumCulled=false;parent.add(patches);
  let n=0;
  return {
    add(x,y,z,fx,fz,slope,width,size,alpha=.43,lift=.047){
      if(n===count)return;
      for(let j=0;j<4;j++){
        const across=(j<2?-1:1)*size;
        const a=(j===0||j===3?-1:1)*width;
        pos.setXYZ(n*4+j,x+a*fx-across*fz,y+lift+a*slope,z+a*fz+across*fx);
        strength.setX(n*4+j,alpha);
      }
      n++;
    },
    finish(){g.setDrawRange(0,n*6);patches.visible=n>0;pos.needsUpdate=strength.needsUpdate=true;n=0}
  };
}

// The river photograph stays at the ford even when the lens swings
// behind an animal. Do not construct unrelated herds in distant cells.
// Free drives keep the full viewing distance and guide search radius.
function inRange(ctx,a,range){
  if(range>245)return false;
  const ford=ctx.riverPhoto&&ctx.passage?.r;
  return !ford||a.passage||hypot(ford.x-a.x,ford.z-a.z)<134;
}
function cast(obtain,a){
  if(a.kind==='Crocodile')return obtain(a.kind,false,a.id);
  const fixed=a.gate||a.kind==='Leopard'||a.kind==='Spotted hyena';
  const variant=a.kind==='Zebra'?a.young:a.variant;
  return obtain(a.kind,variant,a.id,fixed?a.phase:null,a.kind==='Lion'&&a.young,fixed?null:a.phase);
}
// A long lens can fill the whole frame with a cat several dozen
// metres away. Keep its fine coat present through the entire shot.
function furRange(ctx,a,eye){
  const range=hypot(eye.x-a.x,eye.z-a.z);
  return a.kind==='Lion'&&ctx.log?.entry.actors?.includes(a.id)?Math.min(range,22):range;
}
export function* prepareAnimals(ctx,obtain){
  const eye=ctx.flight?.ground??ctx.driver;
  for(const a of ctx.creatures){
    if(a.passage&&!a.detail)continue;
    const range=hypot(eye.x-a.x,eye.z-a.z);
    if(!inRange(ctx,a,range))continue;
    const rig=cast(obtain,a);
    const view=ctx.log?.eye??eye;
    rig.fur?.(furRange(ctx,a,view),!!ctx.flight);
    yield;
  }
}
export function encounters(root,ctx,obtain,targets){
  const dust=hoofDust(root),shadow=shade(root),river=riverLife(root,ctx);
  const contacts=new Map(),bulls=new Map(),pairs=new Map();
  const party=feedingParty(root,ctx),breaths=riverBreath(root);
  const lift=thermals(root,ctx),walker=wading(ctx),marks=stepMarks(root,ctx,dust),leaps=leapEvents(root,ctx,dust);
  let bearings=new Map();
  let lastTime=ctx.animalTime;
  return t=>{
    const {animalTime}=ctx,driver=ctx.flight?.ground??ctx.driver;
    const dt=animalTime-lastTime;
    lastTime=animalTime;
    const call=ctx.heard=closestWarning(ctx,driver);
    ctx.cue=call&&call.age<.89?(call.zebra?'Zebra whinny':'Alarm snort'):'';
    ctx.hooves=0;ctx.impacts=[];
    const next=new Map();bulls.clear();pairs.clear();
    marks.begin();river.begin();breaths.begin();leaps.begin();ctx.pod=null;ctx.rings?.begin();walker.begin(animalTime);
    for(const a of ctx.creatures){
      // A first-person replay uses this animal's position for the eye.
      // Omit its own rig from the shot without changing the simulation.
      if(ctx.huntMode==='zebra'&&a.id===ctx.hunt.firstId)continue;
      if(a.passage&&!a.detail){
        if(a.foot&&a.range<123&&a.foot.soak<.12){
          const {x,z,angle,size,foot}=a;
          shadow.add(x,foot.feet,z,cos(angle),-sin(angle),Math.tan(foot.tilt),1.32*size,.83*size);
          if(!ctx.riverPhoto&&a.run>.32&&!ctx.conditions.wet&&(contacts.get(a.id)??-1)<t){
            dust.emit(x,foot.feet,z,t,true,.69,angle);contacts.set(a.id,t+.31+random()*.29);
          }
        }
        continue;
      }
      let {x,z,angle,kind,size,graze,look}=a;
      const small=kind===tommy;
      const range=hypot(driver.x-x,driver.z-z);
      if(!inRange(ctx,a,range))continue;
      if(kind==='Crocodile'){
        const stage=ctx.bank(x,z).level+.019;
        const rig=cast(obtain,a);
        rig.mesh.visible=true;rig.mesh.castShadow=false;
        const feet=stage-size*(.439+.048*sin(animalTime*.59+a.phase)+a.dive*.71);
        rig.mesh.position.set(x,feet,z);
        rig.mesh.scale.setScalar(size);
        rig.mesh.rotation.set(0,angle,.016*cos(a.phase+.54*animalTime),'YXZ');
        rig.pose(animalTime,0,a.stride,a.step,0,0,0,a);
        if(a.dive<.18&&range<137)for(const target of rig.targets){target.animal=a;targets.push(target)}
        // The pressure ridge keeps travelling after the last scute goes under.
        if(range<142&&a.dive<.91)ctx.rings?.add(a,angle,animalTime,.439);
        continue;
      }
      // The head can respond rapidly to danger. The whole body needs
      // time to pivot, especially when coming to rest or leaving cover.
      const previous=bearings.get(a.id);
      if(previous!==undefined&&!ctx.riverPhoto&&kind!=='Leopard'&&dt>=0&&dt<.55){
        const speed=dt*(small?6.1:a.activity==='stand'||a.spar>.05?5.5:1.05+1.24*a.stride+1.6*a.run);
        angle=previous+clamp(wrap(angle-previous),-speed,speed);
      }
      next.set(a.id,angle);
      const elephant=kind==='Elephant',giraffe=kind==='Giraffe',hippo=kind==='Hippo';
      const width=(small?.26:elephant?1.24:giraffe?.82:hippo?.83:.57)*size;
      const w=hippo&&ctx.water?.(x,z);
      const submerged=a.foot?a.foot.soak>.08:w&&w.d<w.width&&Number.isFinite(w.y);
      const fx=cos(angle),fz=-sin(angle);
      const front=ctx.height(x+width*fx,z+width*fz),rear=ctx.height(x-width*fx,z-width*fz);
      const slope=(front-rear)/(2*width),y=(front+rear)*.5;
      let feet=a.feet??a.foot?.feet??(y-.009);
      let wetBody=0;
      if(hippo&&w&&w.d<w.width+2){
        const stage=w.y+.025;
        const dive=a.submerge??0;
        const surface=a.surfacing=surfacing(a,animalTime);
        const immersion=surface.immersion;
        wetBody=1-smoothstep(w.d,w.width-2.25,w.width+1.62);
        feet+=(stage-immersion*size-feet)*wetBody;
        if(submerged){
          if(!ctx.pod||range<ctx.pod.range)ctx.pod={x,z,level:w.y,range};
          if(range<157)ctx.rings?.add(a,angle,animalTime,immersion);
          // Displace the surface at the muzzle first. Low circles travel
          // outward on exhalation, even if the animal isn't translating.
          const kick=(1-smoothstep(dive,.29,.76));
          const impulse=surface.breath;
          const d=1.61*size;
          river.ripple({...a,x:x+d*fx,z:z+d*fz,angle,impact:impulse*.91},{stage,soak:wetBody},animalTime,kick*(.057+.24*a.stride+.2*impulse));
          river.ripple({...a,angle,size:size*1.39,impact:.18},{stage,soak:wetBody},animalTime,.083*kick);
          graze=0;
        }
      }
      const rig=cast(obtain,a);
      rig.mesh.visible=true;
      rig.mesh.castShadow=range<77||a.id===ctx.riverPhoto?.subject?.id;
      rig.mesh.position.set(x,feet,z);
      rig.mesh.scale.setScalar(size);
      rig.mesh.rotation.set(0,angle,a.foot?.tilt??(a.feet!=null?a.tilt:submerged?0:Math.atan(slope)),'YXZ');
      if(!submerged&&feet-y<.97){
        // Let the cast shadow separate from airborne hooves and paws.
        const lift=small&&ctx.log?.entry.id==='gazelle'?a.lift:kind==='Leopard'&&ctx.log?.entry.id==='spotted'?feet-y:0;
        const contact=lift>0?1-smoothstep(lift,.01,.22):1;
        if(contact)shadow.add(x,y,z,fx,fz,slope,2.42*width*contact,(small?.441:elephant?1.53:giraffe?1.01:.84)*size*contact);
      }
      // Keep the guide’s full 132 m search radius inside the optical range.
      if(range<(a.passage?222:137)&&!(hippo&&submerged&&a.submerge>.42))for(const target of rig.targets){target.animal=a;targets.push(target)}
      // Head turns and small startles respond locally to a motor, without
      // resetting the group's travel, or requiring an audience to move.
      const facing=wrap(atan2(z-driver.z,driver.x-x)-angle);
      const motor=ctx.flight||ctx.hunt?0:1-smoothstep(range,6,18+abs(driver.speed)*1.7);
      const inView=1-smoothstep(abs(facing),2.13,3.029);
      const attention=inView*(a.activity==='stand'?0:(1-a.stride)*(1-(a.spar||0)))*motor*(.53+.45*cos(animalTime*.71+size*212));
      if(a.gate&&!ctx.flight)({graze,look}=watching(a,driver.x,driver.z,range));
      else if(kind==='Leopard'&&a.perch){
        // The cat scans in the fork on its own time. A nearby motor
        // can draw one ear, then the eyes. Never swivel the whole body.
        const phase=animalTime*.548+1.73*a.phase;
        const near=ctx.flight?0:1-smoothstep(range,13,38+abs(driver.speed)*1.7);
        const curious=inView*near*(1-a.alert)*smoothstep(a.rest,.58,.98);
        a.listen=curious*smoothstep(sin(phase+.208+.22*cos(.768*phase)),.43,.97);
        a.nearMotor=curious*smoothstep(sin(phase+.22*cos(.768*phase)),.47,.96);
        // The natural look value for this model points to its right.
        look+=(-clamp(facing,-1.44,1.44)-look)*a.nearMotor*.975;
      }else {graze*=1-attention;look+=clamp(facing,-1,1)*(kind==='Leopard'?-1:1)*attention}
      if(a.browse)a.branchContact=leafContact(a.browse,x,z,angle)*(1-(a.listen||0))*(1-motor);
      if(hippo)a.inWater=wetBody;
      if(kind==='Lion')a.nearMotor=motor;
      const settling=rig.pose(animalTime,graze,a.stride,a.step,look,a.run,a.stalk,a,range<137?ctx.height:null);
      if(a.invitation)greetCub(rig,a);
      if(giraffe||kind==='Leopard')treelineAttention(rig,a,ctx);
      if(hippo&&submerged&&a.blow!=null&&range<80){
        const age=a.blow,d=1.68*size;
        for(let i=0;i<3;i++){
          const wave=age+3.37-.66*i;
          if(wave>0&&wave<1.65){
            const offset=(i%2?-.21:.18)*size;
            const lead=(1.08+.23*i)*size;
            ctx.rings?.impulse(x+lead*fx-fz*offset,z+lead*fz+fx*offset,wave,(.37+.12*i)*smoothstep(wave,0,.19));
          }
        }
        if(age>-.94&&age<.86)ctx.rings?.impulse(x+d*fx,z+d*fz,age+.94,.72*smoothstep(age,-.94,-.53));
        if(age>0&&age<1.65)ctx.rings?.impulse(x+d*fx,z+d*fz,age,1.37*smoothstep(age,0,.09));
        if(age>=-.07&&age<1.06)breaths.exhale(rig,a,w.y);
      }
      const eye=ctx.log?.eye;
      if(!ctx.flight&&!a.passage&&!a.perch&&!submerged&&feet-y<.44){
        const near=eye?hypot(x-eye.x,z-eye.z):range;
        if(near<41)footShade(rig,a,ctx.height,shadow,fx,fz,slope,1-smoothstep(near,21,41));
      }
      rig.fur?.(eye?furRange(ctx,a,eye):range,!!ctx.flight);
      if(kind==='Lion')a.chinDown=settling;
      if(a.press>.844&&kind==='Wildebeest'){
        const other=bulls.get(a.group);
        if(other)interlock(rig,other,a.press);
        else bulls.set(a.group,rig);
      }
      if(a.reunion&&a.reunion.age>12&&a.reunion.age<16.5){
        const companion=pairs.get(a.group);
        if(!companion)pairs.set(a.group,rig);
        else if(a.reunion.small)greetCalf(companion,rig,a.reunion);
        else greetCalf(rig,companion,a.reunion);
      }
      if(elephant&&range<113)walker.feet(rig,a,river);
      if(kind==='Leopard'){
        rig.mesh.userData.riverTree=null;
        if(range<93)ctx.boughContact?.(a,rig.mesh);
        leaps.near(a,animalTime,dt,t,range);
      }
      // A final planted step can land after the body has slowed to rest.
      const settlingStep=eye&&a.track&&(a.shelter||a.invitation);
      if(!submerged&&!a.perch&&a.feet==null&&range<86&&(a.speed>.5||a.clash>.58||settlingStep)){
        // Resolve the individual steps close to the jeep. Farther hoof
        // sounds and the bodies of large groups blend into a soft rumble.
        const feline=kind==='Lion'||kind==='Leopard'||kind==='Spotted hyena';
        ctx.hooves+=(range<38?.009:.045)*min(3,a.speed)*(1-smoothstep(range,8,61))*(small?a.lift>0?0:.15:feline?.14:1);
        if(!ctx.riverPhoto)marks.step(rig,a,driver,t,dt,angle,range);
        if(a.clash>.58&&!ctx.conditions.wet&&(contacts.get(a.id)??-1)<t){
          dust.emit(x-.32*fx,y,z-.32*fz,t,true,1,angle);
          contacts.set(a.id,t+.32);
        }
      }
    }
    party(animalTime,driver,targets,shadow);
    lift(animalTime,driver,targets);
    walker.end();river.end();
    bearings=next;marks.finish();
    if(contacts.size>96)for(const [id,until] of contacts)if(until<t)contacts.delete(id);
    ctx.hooves=min(1,ctx.hooves);dust.update(t,ctx.conditions,ctx.riverPhoto?ctx:null,ctx.animalTime);shadow.finish();
  };
}
