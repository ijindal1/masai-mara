import {passenger} from './rail-grip.js';
import {landscapeMap} from './land-texture.js';
import {castArray} from './cast-array.js';
import {unpackLand} from './land-files.js';
// All residents share fitted meshes, each keeps an independent skeleton,
// eye blinks, posture and sight line. Camp units are metres, +Z is forward.
import {rangerPost} from './entry.js';
import * as T from 'three';
import {strideLength,footPhase,footPose,wrapForNight} from './night-guard.js';
import {receptionPose} from './front-desk.js';
import {checkInHands} from './room-key.js';
import {travellers} from './travellers.js';
import {carCompany,crop} from './cabin.js';
import {shareTea} from './tea.js';
import {servingTray,carry,serve} from './veranda.js';
import {fieldShirt,nameTape} from './field-shirt.js';
import {bushHat,twoWay} from './field-gear.js';
import {fieldKit} from './guides.js';
import {sandals} from './sandals.js';
import {relaxHand} from './handwork.js';
import {sandalStep,stride as sandalStride} from './sandal-step.js';
import {dress} from './wraps.js';
import {picnicParty} from './fig-actors.js';
import {marketCues} from './market.js';
import {seat as workshopSeat} from './market-path.js';
import {beadwork} from './beadwork.js';
import {local,table as bench} from './workbench.js';
import {verge} from './verge.js';
import {styled,styleHair} from './hair.js';
import {facialForm} from './facial-form.js';
import {complexion} from './complexion.js';
import {portrait,settleBrow,fitTeeth} from './portrait.js';
import {expression,connected} from './expression.js';

const V=(...v)=>new T.Vector3(...v);
const {PI,sin,cos,atan2,hypot}=Math;
const {clamp,lerp,smoothstep}=T.MathUtils;
const wrap=x=>atan2(sin(x),cos(x));

function shape(part,kind,head,table){
  const bytes=ref=>castArray(table,ref);
  const g=new T.BufferGeometry();
  const attr=(name,s,Type,n,normal=false)=>g.setAttribute(name,new T.BufferAttribute(new Type(bytes(s).buffer),n,normal));
  const metres=s=>new T.BufferAttribute(Float32Array.from(new Int16Array(bytes(s).buffer),n=>n*.0001),3);
  g.setAttribute('position',metres(part.p));
  if(part.seam!=null)attr('edgeMM',part.seam,Uint8Array,1);
  if(part.shade!=null)attr('sunAccess',part.shade,Uint8Array,1,true);
  if(part.type==='brow')settleBrow(g,kind);
  attr('normal',part.n,Int8Array,3,true);
  attr('uv',part.uv,Uint16Array,2,true);
  attr('skinIndex',part.b,Uint8Array,4);
  attr('skinWeight',part.w,Uint8Array,4,true);
  g.setIndex(new T.BufferAttribute(new Uint16Array(bytes(part.i).buffer),1));
  if(part.expression){
    g.morphAttributes.position=Object.entries(part.expression).map(([name,d])=>Object.assign(metres(d),{name}));
    g.morphTargetsRelative=true;
    if(part.type==='teeth'){
      fitTeeth(g);
    }
  }
  if(part.type==='skin')complexion(g,kind,head);
  facialForm(g,kind,part.type,head);
  return g;
}
// The stored hand shade includes contact with the original shirt cuffs.
// Replace only that strip for bare wrists. Both outfits share the same
// deformations and UVs and keep the shadows between the fingers.
function bareWrists(covered,rest,names){
  const g=new T.BufferGeometry();
  for(const [name,attribute] of Object.entries(covered.attributes))
    g.setAttribute(name,name==='sunAccess'?attribute.clone():attribute);
  g.morphAttributes=covered.morphAttributes;g.morphTargetsRelative=covered.morphTargetsRelative;
  g.setIndex(covered.index);
  const {position:p,sunAccess}=g.attributes;
  const wrist=V(...rest[names.indexOf('hand_l')]),forearm=V(...rest[names.indexOf('lowerarm_l')]);
  const axis=wrist.clone().sub(forearm).normalize(),v=V();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);v.x=Math.abs(v.x);
    if(v.x<.4)continue;
    const distance=v.sub(wrist).dot(axis);
    const blend=smoothstep(distance,.015,.036);
    sunAccess.setX(i,lerp(234/255,sunAccess.getX(i),blend));
  }
  return g;
}
export async function createCast(){
  const [db,wardrobe]=await Promise.all([unpackLand('visitors','json'),unpackLand('wardrobe','json')]);
  const textures={};
  await Promise.all(Object.entries(db.maps).map(async([id,url])=>{
    const map=await landscapeMap(url);
    if(!/_(normal|ao)$/.test(id))map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;
    textures[id]=map;
  }));
  for(const [kind,actor] of Object.entries(db.actors))actor.parts=actor.parts.map(p=>({
    type:p.type,geometry:shape(p,kind,actor.bind[db.names.indexOf('head')],db.arrays),map:textures[p.map],normal:textures[p.normal],occlusion:textures[p.ao]
  }));
  // The two walkers share their existing heads, hands and skeletons with
  // their seated versions. The roadside outfit remains a separate choice.
  for(const [kind,patches] of Object.entries(wardrobe)){
    const actor=db.actors[kind],head=actor.bind[db.names.indexOf('head')];
    const skin=actor.parts.find(p=>p.type==='skin');
    actor.day=actor.parts.filter(p=>p.type!=='shoes'&&p.type!=='outfit');
    if(kind==='naturalist'){
      actor.day[actor.day.indexOf(skin)]={...skin,geometry:bareWrists(skin.geometry,actor.bind,db.names)};
    }
    if(kind==='maker'){
      const shirt=actor.parts.find(p=>p.type==='outfit');
      // The last trouser vertex is at .942 m. Keep the entire blouse
      // above the high waist, including the strip beneath the binding.
      const g=shirt.geometry,p=g.attributes.position,ix=g.index.array,top=[];
      for(let i=0;i<ix.length;i+=3){
        if(Math.max(p.getY(ix[i]),p.getY(ix[i+1]),p.getY(ix[i+2]))>.95)
          top.push(ix[i],ix[i+1],ix[i+2]);
      }
      for(let i=0;i<p.count;i++){
        const t=.26*(1-smoothstep(p.getY(i),.977,1.033));
        if(t)p.setXYZ(i,p.getX(i)*(1-t),p.getY(i),.018+(p.getZ(i)-.018)*(1-t));
      }
      g.setIndex(top);
      actor.day.push(shirt);
    }
    for(const patch of patches){
      const geometry=shape(patch,kind,head);
      if(patch.type==='limbs'){
        const shade=new Uint8Array(geometry.attributes.position.count).fill(234);
        geometry.setAttribute('sunAccess',new T.BufferAttribute(shade,1,true));
        actor.day.push({type:'skin',geometry,map:skin.map});
      }else actor.day.push({type:'jersey',geometry,
        normal:textures.male_casualsuit06_normal,occlusion:textures.male_casualsuit06_ao});
    }
  }
  delete db.arrays;
  return Object.assign(camp=>populate(camp,db),{
    passenger:()=>passenger(db),
    vehicle:group=>carCompany(group,character(db,'driver',0xbda16a,{inCabin:true}),character(db,'friend',0x8c9185),pose),
    gate:group=>gateKeeper(group,db),
    convoy:scene=>travellers(scene,(kind,dye)=>character(db,kind,dye),pose),
    roadside:group=>roadside(group,db),
    market:group=>artisan(group,db),
    lunch:scene=>picnicParty(scene,(kind,color)=>character(db,kind,color),pose),
    picnic:group=>picnicCompanion(group,db)
  });
}

function clothes(type,map,color,kind,extra){
  const skin=type==='skin',eyes=type==='eyes',fine=['hair','brow','lash'].includes(type);
  const mat=new T.MeshStandardMaterial({
    map,color:0xffffff,side:skin||eyes?T.FrontSide:T.DoubleSide,
    roughness:eyes?.49:skin?.66:.85,alphaTest:eyes?.65:fine?.34:0
  });
  if(fine)mat.color.setHex(type==='hair'?0x917c70:0x503122);
  if(type==='teeth'||type==='tongue'){
    mat.side=T.FrontSide;
    mat.roughness=.57;
    mat.color.setHex(type==='teeth'?0xe9dccd:0x713632);
    mat.emissiveMap=map;
    mat.emissive.setHex(type==='teeth'?0xc6b0a0:0x411e19);
    mat.emissiveIntensity=.096;
  }
  if(type==='outfit'&&color&&kind!=='maker'){
    // Dye just the fabric. Retain folds, seams and the dark value of trousers.
    const tint=new T.Color(color);
    const uniform=['host','guide','naturalist','driver','ranger'].includes(kind);
    const trouser=new T.Color(kind==='guide'||kind==='ranger'?0x484637:kind==='naturalist'?0x37405a:kind==='driver'?0x454632:0x6c5a44);
    mat.onBeforeCompile=shader=>{
      shader.uniforms.dye={value:tint};
      if(uniform){
        shader.uniforms.trouser={value:trouser};
        shader.vertexShader='varying float clothHeight;\n'+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nclothHeight=position.y;');
        shader.fragmentShader='varying float clothHeight; uniform vec3 trouser;\n'+shader.fragmentShader;
      }
      shader.fragmentShader='uniform vec3 dye;\n'+shader.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>\nfloat fabric = dot(diffuseColor.rgb,vec3(.28,.49,.23));\n'+
        (uniform?
          (kind==='driver'||kind==='ranger'?
            'diffuseColor.rgb = mix(trouser*(.46+3.7*fabric),dye*clamp(.226+5.54*fabric,.19,1.42),smoothstep(.902,.974,clothHeight));':
            'diffuseColor.rgb = mix(trouser*(.43+2.4*fabric),dye*min(1.8,.17+5.1*fabric),smoothstep(.971,1.025,clothHeight));'):
          'diffuseColor.rgb = mix(vec3(fabric)*vec3(.78,.75,.73),dye*min(1.45,4.4*fabric+.055), smoothstep(.012,.069,fabric));'));
    };
    mat.customProgramCacheKey=()=>kind==='driver'||kind==='ranger'?'fieldshirt':uniform?'uniform':'dyed linen';
  }
  if(type==='jersey'){
    mat.onBeforeCompile=sh=>{
      sh.vertexShader='attribute float edgeMM; varying float seam;\n'+sh.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\nseam=edgeMM*.5;');
      sh.fragmentShader='varying float seam;\n'+sh.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float weave=sin(43.*vAoMapUv.y+9.*vAoMapUv.x)*sin(71.*vAoMapUv.x);
        float edgeWidth=clamp(fwidth(seam)*.67,.51,3.);
        float rib=1.-smoothstep(13.-edgeWidth,13.+edgeWidth,seam);
        float stitch=1.-smoothstep(.35,.91+edgeWidth,abs(seam-11.7));
        float channel=1.-smoothstep(.51,1.41+edgeWidth,abs(seam-13.9));
        float cotton=(.68+weave*.04)*(1.-.38*rib+.23*stitch-.23*channel);
        float shelter=texture2D(aoMap,vAoMapUv).r;
        diffuseColor.rgb=cotton*vec3(.36,.035,.024)*(.38+.62*shelter);
      `);
    };
    mat.customProgramCacheKey=()=>'red cotton';
  }
  if(type==='outfit'&&kind==='maker'){
    mat.onBeforeCompile=shader=>{
      shader.uniforms.weft={value:new T.Color(extra?0xb97436:0x247478)};
      shader.vertexShader='varying vec3 textile;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntextile=position;');
      shader.fragmentShader='uniform vec3 weft; varying vec3 textile;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float fibre=.79+.69*dot(diffuseColor.rgb,vec3(.31,.48,.21));
        vec2 point=vec2(textile.x+.352*textile.z,textile.y)*28.;
        vec2 motif=abs(fract(point)-.5);
        float ink=1.-smoothstep(.027,.044,abs(motif.x+motif.y-.29));
        vec3 shirt=weft*(.91+.634*ink)+vec3(.022)*ink;
        float level=abs(textile.y-1.064);
        float stripe=(1.-smoothstep(.013,.015,level))+ (1.-smoothstep(.002,.003,abs(level-.024)));
        shirt=mix(shirt,vec3(.834,.331,.07),stripe*.88);
        diffuseColor.rgb=fibre*shirt;
      `);
    };
    mat.customProgramCacheKey=()=>'market cotton';
  }
  if(type==='outfit'&&kind==='server')mat.color.setHex(0xfceaca);
  if(type==='shoes'&&['guide','desk','steward','server'].includes(kind))mat.color.setHex(0x614f45);
  if(eyes)mat.userData.eye=true;
  if(skin||eyes){
    if(skin)mat.emissiveMap=map;
    mat.emissive.setHex(skin?0xffccb2:0xfff6eb);
    mat.emissiveIntensity=.11;
  }
  return mat;
}

function detail(parent,geo,color,x,y,z,shine=0){
  const m=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.78-shine*.4,metalness:shine}));
  m.position.set(x,y,z);parent.add(m);return m;
}
function accessories(o){
  const {bones:b,kind}=o;
  if(kind==='maker'&&!o.extra)beadwork(o);
  if(o.extra&&kind==='friend')bushHat(b.head);
  if(o.wrapped)sandals(o);
  dress(o);
  if(kind==='naturalist'||kind==='driver'||kind==='maker')fieldKit(o,detail);
  if(kind==='desk'){
    o.hoops=[];
    for(const s of [-1,1]){
      const hoop=new T.Mesh(new T.TorusGeometry(.016,.00148,9,48),new T.MeshStandardMaterial({color:0xe5af58,metalness:.48,roughness:.4}));
      hoop.position.set(s*.08,-.013,.006);hoop.rotation.y=s*.26;b.head.add(hoop);o.hoops.push(hoop);
    }
  }
  if(kind==='steward'||kind==='server')servingTray(o);
  if(kind!=='guide')return;
  wrapForNight(o);
  const head=b.head;
  const hat=detail(head,new T.SphereGeometry(.106,24,12,0,2*PI,0,PI*.52),0x363b2c,0,.089,.009);
  hat.scale.set(.91,.82,1.13);
  const bill=detail(head,new T.SphereGeometry(1,20,10),0x3f4732,0,.078,.127);
  bill.scale.set(.084,.007,.069);bill.rotation.x=.12;
  detail(head,new T.BoxGeometry(.032,.022,.004),0xae8c4b,0,.117,.117,.37);
  twoWay(b.spine_03,-.13,.14,.17);
  const torch=o.torch=new T.Group();b.hand_r.add(torch);
  const tube=(r,r2,length,z,c)=>{const m=detail(torch,new T.CylinderGeometry(r,r2,length,20),c,0,0,z,.42);m.rotation.x=PI/2;return m};
  tube(.024,.024,.23,0,0x282622);
  tube(.045,.028,.071,.126,0x171c1c);
  tube(.043,.045,.009,.16,0x967949);
  const bulb=tube(.038,.038,.004,.166,0xfff2be);
  bulb.material.emissive.setHex(0xffe3aa);
}
function shadowTexture(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64);
  grad.addColorStop(0,'#231712e0');grad.addColorStop(.46,'#21120966');grad.addColorStop(1,'#180e0300');
  ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
  return new T.CanvasTexture(c);
}
function character(db,kind,color,{extra=false,inCabin=false}={}){
  const model=db.actors[kind],group=new T.Group(),bones={},rest={},blink=[],skin=[];
  const rig=db.names.map((name,i)=>{
    const b=bones[name]=new T.Bone();b.name=name;
    rest[name]=V(...model.bind[i]);return b;
  });
  rig.forEach((bone,i)=>{
    const parent=db.parent[i];
    bone.position.copy(rest[bone.name]);
    if(parent)bone.position.sub(rest[parent]);
    (bones[parent]??group).add(bone);
  });
  group.updateMatrixWorld(true);
  const skeleton=new T.Skeleton(rig);
  const wrapped=!!model.day&&(!extra||kind==='maker');
  const result={group,bones,blink,skin,rest,kind,extra,wrapped,inCabin,mouth:[]};
  for(const {type,geometry,map,normal,occlusion} of wrapped?model.day:model.parts){
    if(type==='hair'&&styled(kind))continue;
    const material=clothes(type,map,color,kind,extra);
    if(normal){material.normalMap=normal;material.normalScale.setScalar(type==='jersey'?.87:.47)}
    if(occlusion){material.aoMap=occlusion;material.aoMapIntensity=.61}
    const mesh=new T.SkinnedMesh(geometry,material);
    portrait(result,mesh,type);
    mesh.name=kind+' · '+type;
    mesh.castShadow=!['brow','lash','eyes','teeth','tongue'].includes(type);
    mesh.receiveShadow=true;
    // Static conservative bounds include raised hands, seated and reclined legs.
    mesh.boundingSphere=new T.Sphere(V(0,1,.2),1.55);
    group.add(mesh);mesh.bind(skeleton);
    if(type==='outfit'&&(kind==='driver'||kind==='ranger'||kind==='desk'))fieldShirt(result,mesh,color);
    if(mesh.morphTargetInfluences)blink.push(mesh);
    if(type==='teeth'||type==='tongue'){
      material.userData.mouth=true;result.mouth.push(mesh);
    }
    if(['skin','eyes','teeth','tongue'].includes(type))skin.push(mesh.material);
  }
  styleHair(result);
  accessories(result);
  return result;
}

// Orient each limb in local character coordinates. The forearm starts in
// a bent bind pose, so the elbow and wrist need distinct rest directions.
const target=V(),axis=V(),rot=new T.Quaternion(),tmp=new T.Quaternion();
function align(bone,next,parent,x,y,z){
  rot.setFromUnitVectors(axis.copy(next.position).normalize(),target.set(x,y,z).normalize());
  bone.quaternion.copy(parent).invert().multiply(rot);
  return rot;
}
const identity=new T.Quaternion(),trunk=new T.Quaternion();
function pose(o,t,x,z,w,night,dt){
  const {group,bones:b,rest:r,mode,kind,scale,seed}=o;
  const seated=mode==='dine'||mode==='sofa'||mode==='fire'||mode==='wheel',lying=mode==='sun',wet=mode==='pool';
  const guard=kind==='guide',desk=kind==='desk',host=kind==='host'||kind==='ranger';
  const fold=seated?(kind==='maker'?o.sit:1):0;
  const a=t+seed,breath=sin(a*1.51),chat=sin(a*1.36)*sin(a*.67);
  // A guide turns to indicate the way out as the other guide listens.
  const point=o.id==='birdwalk'?(w.nature?.ready&&!w.speaker?.63+.34*sin(t*1.32):0):mode==='briefing'&&!connected(o.id)?smoothstep(sin(.66*t+.75),.37,.89):0;
  const e=w?.escort,stage=e?.phase;
  const pace=guard?e.distance*2*PI/strideLength:(o.travel||0)*2*PI/(o.wrapped?sandalStride(o)*scale:1.458);
  o.motion=lerp(o.motion,+(guard&&e.walking||!!o.stepping),1-Math.exp(-dt*10));
  const walk=o.motion,step=guard?footPhase(pace,1,walk):o.wrapped?cos(pace-.25)*walk:sin(pace)*walk,shift=sin(a*.91);
  if(guard)o.checks(t,step);
  const dist=hypot(x-group.position.x,z-group.position.z);
  const facing=wrap(atan2(x-group.position.x,z-group.position.z)-group.rotation.y);
  for(const part of o.mouth)part.visible=dist<8;
  const eyeContact=!!connected(o.id);
  const watch=eyeContact||o.lensContact>.41||(host||desk||guard||kind==='server'||kind==='steward')&&Math.abs(facing)<1.6&&dist<(host?16:5);
  o.clock=t;
  o.contact=lerp(o.contact||0,+!!watch,1-Math.exp(-dt*9));
  const gesture=expression(o,t,dt,dist<13,watch);
  const greeting=host&&!eyeContact&&mode==='welcome'&&watch&&!w?.hasKey&&dist>1.6;
  // Welcome the arriving jeep once and greet the visitor again on foot.
  // Rest the arm between gestures, including when the visitor waits.
  if(!greeting||o.onFoot!==!!w)o.greetTime=0;
  o.onFoot=!!w;
  o.greetTime=(o.greetTime||0)+dt;
  const wave=greeting&&(o.greetTime<3.1||(dist<4.3&&dist>2.25&&o.greetTime<8));
  o.wave=lerp(o.wave,+wave,1-Math.exp(-dt*6));
  const hello=o.handWave??(o.salute>0?.92+.08*sin(a*1.9):o.wave*(.88+.12*sin(a*1.9)));
  const reach=desk&&dist<3.95&&(!w?.hasKey||w?.handover?.time<1.66);
  o.reach=lerp(o.reach,+reach,1-Math.exp(-dt*4));
  const handover=o.reach;
  o.offer=Math.max(0,o.offer-dt);
  let yaw=watch?clamp(facing,-.83,.83):.18*sin(.72*a)+.08*sin(1.7*a);
  yaw-=.73*point;
  if(mode==='listen'&&!eyeContact)yaw+=.58*smoothstep(sin(.66*t+.42),.49,.96);
  if(seated||wet)yaw+=(o.turn+.095*shift)*(1-(o.lensContact||0));
  // The two nearest seats share glances. Listen, then answer, with a
  // different rhythm from the person watching the embers across the pit.
  const pairs=mode==='fire'&&kind!=='friend'&&!eyeContact;
  const join=pairs?smoothstep(sin(.61*t+(kind==='reader'?0:.75)),-.47,.7):0;
  const answer=pairs?join*smoothstep(sin(1.047*t+(kind==='reader'?0:PI)),-.23,.56):0;
  if(pairs)yaw+=(kind==='reader'?-1:1)*.96*join;
  if(guard){
    const checking=smoothstep(cos(a*.628),.706,.971);
    const look=stage==='leading'?-.097+.16*shift-1.28*checking:
      watch?clamp(facing,-.903,.903):.24*sin(a*.54);
    o.bearing=lerp(o.bearing??look,look,1-Math.exp(-dt*5.45));
    yaw=o.bearing;
  }
  const leah=kind==='ranger';
  const guiding=leah&&watch?o.wave*(1-smoothstep(dist,5.4,15)):0;
  const shoulder=leah?clamp(facing*.36,-.363,.363)*o.contact:0;
  if(leah&&watch)yaw=clamp(facing-shoulder,-.82,.82);
  const nod=eyeContact?.049*sin(2.6*a)+.089*gesture:watch?.065*sin(2.9*a):mode==='listen'?.093*sin(4*t)*smoothstep(sin(.66*t),-.5,.62):.054*chat;
  b.head.rotation.set(nod+(lying?.35:desk?.015:.085*fold),.74*yaw-.079*guiding,.032*sin(.92*a)-.044*guiding+(o.tilt||0),'YXZ');
  b.neck_01.rotation.y=.23*yaw;
  if(pairs)b.head.rotation.x+=.122*(1-join)+.089*answer*sin(4.9*t);
  for(const mat of o.skin)mat.emissiveIntensity=.12-.094*night;
  const lean=lying?-.93:seated?lerp(.026,.108+.072*chat,fold):desk?.145*handover:.026;
  if(desk&&o.offer>0)b.head.rotation.x+=.17*sin((1-o.offer/1.9)*PI);
  const present=desk&&w?.handover?w.handover.reach:0;
  b.spine_01.rotation.set(lean+breath*.009+.311*present,.078*step+.028*shift+.523*shoulder,-.026*shift,'YXZ');
  b.spine_03.rotation.set(.011*breath+.024*gesture,.039*shift-.063*gesture+.477*shoulder+.106*guiding,.014*shift-.029*guiding);
  if(pairs){
    b.spine_03.rotation.y+=yaw*.244;
    b.spine_01.rotation.x+=.093*answer+(kind==='reader'?-.154:.045);
  }
  if(guard){
    // Keep the torch low. Turn the upper body before a brief check
    // over the shoulder, then return the light to the path.
    b.spine_01.rotation.y+=.084*step+.17*yaw;
    b.spine_03.rotation.y+=.109*yaw;
    b.head.rotation.x+=.092*walk-.066*(1-walk);
    b.head.rotation.y*=.89;
  }
  if(desk)receptionPose(o,w,dt,dist,facing,watch,eyeContact,t);
  trunk.copy(b.spine_01.quaternion).multiply(b.spine_03.quaternion);
  if(seated||lying)group.position.y=o.y+scale*(.103-r.thigh_l.y);
  else if(wet)group.position.y=.088-scale*(r.neck_01.y-.081)+sin(1.77*a)*.018;
  else group.position.y=o.y+scale*(walk*(.022*cos(2*pace)-.021)-.004*shift);
  const hips=guard?walk*(-.054-.022*cos(2*pace-.27))-.006*(1-walk)*(.5+.5*shift):0;
  if(guard)group.position.y=o.y+scale*hips;
  b.pelvis.position.x=guard?.018*shift*(1-walk)+.028*walk*sin(pace-.418):.014*shift+.032*walk*cos(pace);
  if(o.wrapped)sandalStep(o,walk,pace,fold,shift);
  for(const s of [-1,1]){
    const side=s===1?'_l':'_r',thigh=b['thigh'+side],knee=b['calf'+side],ankle=b['foot'+side];
    const upper=b['upperarm'+side],elbow=b['lowerarm'+side],hand=b['hand'+side];
    const stride=step*s,lift=Math.max(0,s*cos(pace))*walk;
    if(!o.wrapped&&(seated||lying)){
      tmp.copy(align(thigh,knee,identity,s*.07,lying?-.12:lerp(-1,.01,fold),fold));
      tmp.copy(align(knee,ankle,tmp,s*.03,lying?-.15:-1,lying?1:.16+.1*s));
      ankle.quaternion.copy(tmp).invert();
      if(lying)ankle.rotateX(-1.14);
    }else if(guard){
      footPose(o,s,pace,walk,hips,thigh,knee,ankle);
    }else if(!wet&&!o.wrapped){
      tmp.copy(align(thigh,knee,identity,s*.07,-1,.035+stride*.39+lift*.36));
      tmp.copy(align(knee,ankle,tmp,s*.05,-1,-.036+stride*.36-lift*.73));
      ankle.quaternion.copy(tmp).invert();ankle.rotateX(lift*.6);
    }
    let armX=s*.18,armY=-1,armZ=.06-.48*stride,foreX=-s*.14,foreY=-1,foreZ=.28+.093*chat-.5*stride;
    if(seated||wet){
      armX=s*.24;armZ=.24+.14*chat;
      foreX=-s*.34;foreY=(mode==='dine'?.15:-.25)+.25*chat;foreZ=1;
    }
    if(mode==='fire'){
      const gesture=(kind==='reader'?s>0:s<0)?answer:0;
      armZ=-.076+.37*gesture;armX=s*(.38-.18*gesture+.056*chat);
      foreX=-s*(.21+.06*shift+.15*gesture);foreY=-.114+.93*gesture+.089*chat;
    }
    if(o.atLunch){
      // Rest elbows on the folding chair, hands on different knees.
      const lift=(s<0?.81*gesture:0)+(o.pensive&&s>0?.52:0);
      armX=s*(.25+.075*shift);armY=-1;armZ=-.165+.26*lift;
      foreX=-s*(.56+.23*chat);foreY=-.251+.073*chat+.96*lift;foreZ=.94;
    }
    if(lying){armX=s*.26;armZ=-.83;foreX=-s*.28;foreY=-.35;foreZ=1}
    if(guard&&s===-1){armX=-.213-.031*shift;armZ=.15+.157*step;foreX=-.074+.132*shift;foreY=-.36+.113*step;foreZ=1}
    if((host||o.handWave)&&s===-1&&hello>.001){
      armX=lerp(armX,-.83,hello);armY=lerp(armY,-.19,hello);armZ=lerp(armZ,.49,hello);
      foreX=lerp(foreX,.23*sin(6.5*a)-.12,hello);foreY=lerp(foreY,1,hello);foreZ=lerp(foreZ,.19,hello)+.47*sin(PI*hello);
    }
    if(guiding&&s===-1&&hello>.001){
      armY+=.172*guiding;
      foreY=lerp(foreY,.872,guiding);
      foreX-=.194*guiding*cos(4.82*t);
      foreZ+=.102*guiding;
    }
    if(desk){
      armZ=.39+.3*handover;armX=s*.2;
      foreX=-s*.19;foreZ=1;foreY=.026-(s===1?.095:.13)*handover+.046*chat;
    }
    if(mode==='service'&&s===1){armZ=.22;foreX=-.18;foreZ=1;foreY=.12}
    if(o.extra&&!seated){armX=s*.218;foreX=s*.051;armZ-=.041}
    if(o.wrapped&&mode==='stroll'){armX=s*.229;foreX=s*.081;armZ=-.043-.395*stride;foreZ=.242-.43*stride}
    if(mode==='briefing'){
      if(s===1){armX=o.wrapped?.244:.194;armZ=-.04;foreZ=.112;foreX=o.wrapped?.113:.041}
      else{
        armX=-.31-.6*point;armY=-1+.84*point;armZ=.166+.31*point;
        foreX=.47-1.19*point;foreZ=.84;foreY=.14*chat+.27*point;
      }
    }
    if(kind==='maker'&&fold<1){
      armX=lerp(s*(.262+.022*shift),armX,fold);armZ=lerp(-.064-.36*stride,armZ,fold);
      foreX=lerp(s*(.126+.014*chat),foreX,fold);foreZ=lerp(.248-.48*stride+.025*chat,foreZ,fold);
      if(seated)foreY=lerp(-1,foreY,fold);
      if(o.contact&&s>0){
        const present=o.contact*(.64+.35*chat)*(1-fold);
        foreX-=present*.37;foreZ+=present*1.31;foreY+=present*1.08;
      }
    }
    if(kind==='driver'&&!o.extra&&s<0){armZ=.22;foreX=.53;foreZ=.78;foreY=.085+.21*chat}
    if(kind==='driver'&&seated){
      armX=s*.21;armZ=.115;
      foreX=-s*.29;foreY=-.39+.037*chat;foreZ=.91;
    }
    if(o.mode==='talk'&&!o.stepping&&s>0&&kind!=='maker'){
      const motion=smoothstep(chat,-.28,.49);
      foreY+=motion*1.225;foreZ+=motion*.68;foreX-=motion*.19;
    }
    if(gesture>.001&&!seated&&s<0&&!guard&&!desk){
      armZ+=.22*gesture;armX-=.14*gesture;
      foreX=lerp(foreX,.22,gesture);foreZ+=gesture;
      foreY=lerp(foreY,.65,gesture);
    }
    if(seated&&s===1&&mode==='dine'&&!o.atLunch)foreY+=.76*smoothstep(chat,.24,.97);
    if(leah){
      const a=armX,b=foreX;
      armX+=armZ*sin(shoulder);foreX+=foreZ*sin(shoulder);
      armZ-=a*sin(shoulder);foreZ-=b*sin(shoulder);
    }
    tmp.copy(align(upper,elbow,trunk,armX,armY,armZ));
    const forearm=align(elbow,hand,tmp,foreX,foreY,foreZ);
    // The neutral hand extends along the forearm. Rotate the palm to greet.
    hand.rotation.set(0,0,0);
    if((host||o.handWave)&&s===-1)hand.rotateOnAxis(axis.copy(hand.position).normalize(),-1.48*hello);
    for(const finger of ['index','middle','ring','pinky']){
      const curl=guard&&s<0?.92:s<0&&finger!=='index'&&point?.17+.61*point:(.17+.09*chat)*(1-hello);
      for(const joint of ['01','02','03'])b[finger+'_'+joint+side].rotation.set(0,0,-s*curl);
    }
    if(kind==='maker')for(const joint of ['01','02','03'])b['thumb_'+joint+side].quaternion.identity();
    if(o.wrapped&&fold<1){
      const rest=(kind==='maker'?(s>0?1-o.contact:1-gesture):mode==='stroll'||s>0?1:0)*(1-fold);
      if(rest>0)relaxHand(o,s,tmp,foreX,foreY,foreZ,rest);
    }
    if(guard&&s<0){
      o.torch.position.set(-.014,-.052,.077);
      o.torch.quaternion.copy(forearm).invert();
      o.torch.rotateY(.103*sin(1.26*t)+.056*sin(.693*t)+.036*step+.11*yaw);
      o.torch.rotateX(.501+.044*step+.046*sin(t*.828));
    }
  }
  if(mode==='listen')o.holdGlasses?.();
  if(o.stitch){b.neck_01.rotation.x=0;o.stitch(t,fold)}
  o.drape?.(t,dt,walk,step,fold);
  if(o.tray?.visible&&mode==='service')carry(o,t,w,dt);
  if(mode!=='wheel')o.swingBeads?.(dt,t);
}

// Use the same driver on a field stool and at the camp parking area.
// The stool already carries the local position, height and bearing.
function picnicCompanion(stool,db){
  const seated=Object.assign(character(db,'driver',0xbc9a62),{
    id:'picnic',mode:'sofa',turn:0,seed:3.2,scale:1,y:.424,motion:0,wave:0,reach:0,offer:0
  });
  const boots=seated.group.children.find(o=>o.name==='driver · shoes');
  if(boots)boots.material.color.setHex(0x655740);
  stool.add(seated.group);
  const drink=shareTea(seated,character(db,'friend',0x8e9275),stool.parent,crop,pose,align);
  let last=0,watch=0;
  const update=(t,yaw)=>{
    const dt=clamp(t-last,0,.125);
    const eye=yaw===null?0:smoothstep(cos(yaw-.75),.94,.99);
    watch=lerp(watch,eye,1-Math.exp(-dt*3.5));
    seated.turn=lerp(-.67+.22*sin(t*.46)+.13*sin(t*.27),.94,watch);
    pose(seated,t,0,0,null,0,dt);
    seated.bones.head.rotation.x+=.24*watch;
    seated.contact=watch;
    drink.update(t,dt,yaw!==null);
    last=t;
  };
  update.tea=drink.begin;
  return update;
}

function gateKeeper(scene,db){
  const {x:postX,z:postZ}=rangerPost;
  const o=character(db,'ranger',0xaca67b);o.id='ranger';
  bushHat(o.bones.head);
  twoWay(o.bones.spine_03,-.107,.14,.156);
  Object.assign(o,{mode:'welcome',scale:1.03,turn:0,y:.149,seed:5.17,motion:0,wave:0,reach:0,offer:0});
  o.group.scale.setScalar(o.scale);
  o.group.position.set(postX,o.y,postZ);
  o.group.rotation.y=-.49;
  o.group.name='Sekenani · checkpoint ranger';
  const shade=new T.Mesh(new T.PlaneGeometry(.76,.51),new T.MeshBasicMaterial({
    map:shadowTexture(),transparent:true,opacity:.68,depthWrite:false
  }));
  shade.rotation.x=-PI/2;shade.position.set(postX,.151,postZ);
  scene.add(o.group,shade);
  return (t,s,dt,x,z)=>{
    o.group.visible=shade.visible=s<67;
    if(s>=67)return;
    pose(o,t,x,z,null,0,Math.min(dt,.1));
  };
}

function populate(camp,db){
  const list=[],shade=shadowTexture();
  function add(kind,mode,x,y,z,yaw,scale=1,dye=null,turn=0){
    const o=character(db,kind,dye);
    Object.assign(o,{mode,scale,turn,y,seed:1.274+list.length*4.67,motion:0,wave:0,reach:0,offer:0});
    o.group.name=mode+' · '+kind;
    o.homeAngle=yaw;
    o.group.position.set(x,y,z);o.group.rotation.y=yaw;o.group.scale.setScalar(scale);
    camp.add(o.group);
    if(mode!=='pool'&&mode!=='sun'){
      const s=o.shadow=new T.Mesh(new T.PlaneGeometry(.97,.79),new T.MeshBasicMaterial({
        map:shade,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,opacity:.78
      }));
      s.rotation.x=-PI/2;s.position.set(x,.007+(mode==='fire'?.022:mode==='sofa'?.096:mode==='dine'?.097:y),z);
      camp.add(s);
    }
    list.push(o);return o;
  }
  const host=add('host','welcome',-1.47,.082,-7.43,.12,1,0xe0c397);
  const desk=add('desk','check-in',2.998,.086,-13.014,-PI/2,1.036,0xaf6345);
  const welcome=add('steward','service',1.61,.084,-9.18,-.52,1.015,0xd2a66d);
  // Keep the footpath between the parked jeep and the porch open.
  const naturalist=add('naturalist','briefing',-4.21,.008,-4.18,-.52,1,0x899869);
  add('visitor','listen',-5.27,.008,-3.09,2.19,1,0xd09262);
  const driver=add('driver','listen',3.92,.008,-3.61,-.89,1.02,0xc3a572);
  add('friend','talk',2.93,.008,-2.98,2.31,1.04,0x91acb1);
  add('reader','sofa',-5.86,.565,-15.23,.24,1,0xecc486,.33);
  add('visitor','sofa',-4.7,.565,-15.23,-.31,1,0xa8bdbe,-.33);

  // Chairs, table and pool coordinates match the furniture in isokon.js.
  function table(dx,dz,chairs){
    for(const [seat,kind,dye,turn] of chairs){
      const a=.48+seat*PI/2;
      add(kind,'dine',-26+dx+cos(a),.535,dz+sin(a),-PI/2-a,kind==='traveller'?1.09:1,dye,turn);
    }
  }
  table(4.45,-60.63,[[0,'reader',0xe29762,.14],[1,'friend',0xede3c7,-.31],[3,'visitor',0x88abbb,.1]]);
  table(-4.45,-60.63,[[0,'visitor',0xe8d8a8,.21],[2,'guest',0xa75038,-.02]]);
  table(-8.64,-63.95,[[1,'traveller',0x819f9f,.24],[3,'friend',0xf2d6b3,-.13]]);
  table(8.64,-63.95,[[1,'guest',0xe3c07a,.09],[2,'friend',0x84674d,.37]]);
  add('host','service',-24.65,.097,-67.5,.1,1.03,0x853c24);
  const dining=add('server','service',-28.4,.097,-62.25,1.89,.978,0xe4d3ad);
  add('steward','service',-19.42,.097,-62.25,-.93,1,0x9c5638);

  for(const [x,z,a,k,kind,dye] of [
    [-32.45,-40.53,-.41,1,'visitor',0xe6c78b],
    [-19.14,-39.84,.43,1,'reader',0xec8960],
    [-37.45,-46.65,-PI/2,1,'guest',0xecd9bb]
  ])add(kind,'sun',x+k*.95*cos(a),.495,z-k*.95*sin(a),a+PI,1,dye);
  add('guest','pool',-29.3,.08,-44.22,1.42,1,0x426887,.04);
  add('friend','pool',-28.04,.08,-44.43,-1.16,1,0xb9d0cd,-.19);
  add('reader','pool',-21.2,.08,-48.52,-.66,1.03,0xbb6748,0);
  const pool=add('steward','service',-29.95,.094,-40.48,.72,.975,0x77c5c4);
  pool.bones.head.scale.set(.941,1.024,1.031);
  for(const s of [-1,1]){
    const ring=detail(pool.bones.head,new T.TorusGeometry(.015,.0024,7,16),0xd7993c,.082*s,-.016,.002,.58);
    ring.rotation.y=s*.42;
    detail(ring,new T.SphereGeometry(.0064,8,6),0x45a59d,0,-.017,0,.12);
  }

  for(const [a,kind,dye] of [[1.25*PI-.149,'visitor',0xe2d4bc],[1.25*PI+.149,'reader',0xdb6748],[1.75*PI+.149,'friend',0x93a6b7]]){
    add(kind,'fire',-2+5.18*cos(a),.396,-51+5.18*sin(a),-PI/2-a,1,dye,kind==='reader'?-.07:.11);
  }
  const guard=add('guide','escort',0,.04,0,0,1,0x777353);
  const team={naturalist,driver,dining,welcome:host,drinks:welcome,desk,pool,escort:guard};
  for(const [id,actor] of Object.entries(team))actor.id=id;
  const tape={desk:'Grace',dining:'Joseph',welcome:'Kamau',drinks:'Faith',pool:'Zawadi',escort:'Peter'};
  for(const [id,name] of Object.entries(tape))nameTape(team[id],name);
  const rotating=[naturalist,driver,host,dining,welcome,pool];
  const light=new T.SpotLight(0xffe6b0,0,10,.42,.62,1.75);
  const origin=V(),direction=V();
  const bounce=new T.PointLight(0xffd195,0,2.15,1.6);
  camp.add(light,light.target,bounce);
  const traveller=character(db,'friend',0x8c9185);
  const handover=checkInHands(camp,desk,traveller,crop,pose);
  const welcomeDrink=serve(camp,welcome,traveller,pose);
  let lastTime=0,hadKey=false;
  return (t,w,night,x,z)=>{
    const dt=clamp(t-lastTime,0,.16);lastTime=t;
    if(w?.hasKey&&!hadKey)desk.offer=1.9;
    hadKey=!!w?.hasKey;
    const n=w?.nature;
    naturalist.id=n?'birdwalk':'naturalist';
    naturalist.mode=n&&!n.ready?'stroll':'briefing';
    naturalist.stepping=!!n?.step;naturalist.travel=n?.distance??0;
    naturalist.y=n&&n.z< -6&&n.z>-20.4?.083:.008;
    const nx=n?.x??-4.21,nz=n?.z??-4.18;
    naturalist.group.position.set(nx,naturalist.y,nz);
    naturalist.shadow.position.set(nx,naturalist.y+.007,nz);
    const e=w?.escort;
    if(e){
      const ground=e.z<-6&&e.z>-20.4?.083:guard.y;
      guard.group.position.set(e.x,ground,e.z);
      guard.shadow.position.set(e.x,ground+.014,e.z);
      guard.group.rotation.y=e.angle;
    }
    for(const o of rotating){
      const p=o.group.position;
      const speaking=w?.speaker===o.id;
      const following=w&&((o===dining&&w.moment==='lunch')||(o===pool&&w.moment==='pool')||(o===welcome&&w.moment==='welcome'));
      const target=speaking||following?atan2(w.x-p.x,w.z-p.z):
        o===naturalist&&n?n.angle:o.homeAngle;
      o.group.rotation.y+=wrap(target-o.group.rotation.y)*(1-Math.exp(-dt*(o===naturalist&&n?10:4.6)));
    }
    for(const o of list){
      const p=o.group.position,d=hypot(x-p.x,z-p.z);
      const available=(o!==guard||!!e)&&!(night>.47&&o===pool)&&!(night>.47&&['sun','pool','briefing','talk','listen'].includes(o.mode));
      o.group.visible=available&&d<44;
      if(o.shadow)o.shadow.visible=o.group.visible;
      if(!o.group.visible)continue;
      if(d<18||!o.last||t-o.last>.14){
        pose(o,t,x,z,w,night,dt);
        o.last=t;
      }
    }
    handover(w,t,dt,night);
    welcomeDrink(w,t,dt,night);
    // Close warm fill from the torch and the lamps peers under his cap.
    bounce.intensity=e&&guard.group.visible?(e.walking?.23:.62)+.48*(1-night):0;
    if(e)bounce.position.set(e.x+.92*sin(e.angle+.32),1.58,e.z+.92*cos(e.angle+.32));
    light.intensity=guard.group.visible?night*31.8:0;
    if(light.intensity>0){
      // The torch follows the actual wrist, including the bob of a step.
      guard.torch.updateWorldMatrix(true,false);
      origin.set(0,0,.168).applyMatrix4(guard.torch.matrixWorld);
      direction.set(0,0,3.2).applyMatrix4(guard.torch.matrixWorld);
      light.position.copy(camp.worldToLocal(origin));
      light.target.position.copy(camp.worldToLocal(direction));
    }
  };
}

// Sian is at the threshold in the morning. On a visit she leads the guest
// along the open aisle and takes the far stool at the workbench.
function artisan(parent,db){
  const o=Object.assign(character(db,'maker',0xfae4c2),{
    id:'maker',mode:'talk',scale:1.01,turn:0,seed:6.24,motion:0,wave:0,reach:0,offer:0
  });
  o.group.name='Talek · Sian';o.group.scale.setScalar(o.scale);
  o.sampleHome=new T.Group();o.sampleHome.scale.setScalar(o.scale);
  parent.add(o.sampleHome);
  const palette=[0xbb301c,0xf6b833,0xffeed0,0x216c97,0x18314f];
  const arc=[[0,1.272,.146],[.057,1.286,.14],[.099,1.324,.114],[.109,1.362,.096],
    [.102,1.388,.069],[.092,1.404,.026],[.078,1.41,-.051],[.047,1.408,-.083],[0,1.401,-.092]];
  const half=arc.map(([x,y,z])=>V(x,y,z).sub(o.rest.spine_03));
  const curve=new T.CatmullRomCurve3([...half,...half.slice(1,-1).reverse().map(v=>V(-v.x,v.y,v.z))],true);
  const beads=2*Math.round(curve.getLength()/.016);
  const chain=new T.InstancedMesh(new T.SphereGeometry(.00425,8,6),new T.MeshStandardMaterial({roughness:.33}),beads);
  const matrix=new T.Matrix4(),col=new T.Color();
  for(let j=0;j<beads;j++){
    const i=Math.min(j,beads-j);
    chain.setMatrixAt(j,matrix.makeTranslation(curve.getPointAt(j/beads)));
    chain.setColorAt(j,col.setHex(palette[Math.floor((i+2)/4)%5]));
  }
  o.bones.spine_03.add(chain);
  for(const s of [-1,1]){
    const ring=detail(o.bones.head,new T.TorusGeometry(.014,.002,7,14),0xc48b3b,.082*s,-.018,.013,.67);
    ring.rotation.y=s*.41;
    detail(ring,new T.SphereGeometry(.006,8,7),0x1784be,0,-.015,0,.1);
  }
  const shadow=new T.Mesh(new T.PlaneGeometry(.98,.77),new T.MeshBasicMaterial({
    map:shadowTexture(),transparent:true,depthWrite:false,opacity:.7
  }));
  shadow.rotation.x=-PI/2;parent.add(o.group,shadow);
  let last=0,site,cache;
  return (ctx,t,aspect)=>{
    const dt=clamp(t-last,0,.16);last=t;
    if(ctx!==cache){
      site=ctx.free&&ctx.stops.find(q=>q.id==='town1');cache=ctx;
      if(site){
        const q=local(site,bench.u,bench.v),seat=local(site,...workshopSeat);
        o.tableHeight=ctx.height(q.x,q.z)+.794;
        o.sampleHome.position.set(seat.x,o.tableHeight,seat.z);
        o.sampleHome.rotation.y=site.angle-Math.PI/2;
      }
    }
    const v=ctx.visit?.kind==='figs'?null:ctx.visit;
    const show=site&&(v||ctx.hour>=7&&ctx.hour<18&&hypot(ctx.driver.x-site.x,ctx.driver.z-site.z)<82);
    o.sampleHome.visible=o.group.visible=shadow.visible=!!show;
    if(!show)return;
    const {host,u,f}=marketCues(v,aspect);
    const p=local(site,host.u,host.f);
    const eye=v?local(site,u,f):ctx.driver;
    const h=ctx.height(p.x,p.z);
    o.y=h+(host.desk?.434:0);
    o.sit=host.desk?host.sit:0;
    o.working=v?.stage==='make'||v?.watchAt!=null;
    o.pickup=host.pickup;
    o.id=host.desk?(connected('goodbye')?'goodbye':'table'):'maker';
    o.mode=host.desk?'dine':'talk';o.travel=host.walk;o.stepping=host.step;
    o.group.position.set(p.x,h,p.z);o.group.rotation.y=site.angle+host.angle;
    shadow.position.set(p.x,h+.014,p.z);
    pose(o,t,eye.x,eye.z,null,0,dt);
    if(host.desk){
      // Warm indirect light from the timber and table under the awning.
      for(const mat of o.skin)mat.emissiveIntensity+=o.sit*(mat.userData.eye?.069:.126);
    }
    if(host.step){
      o.bones.head.rotation.y+=.72*smoothstep(sin(t*1.32),.66,.98);
    }
  };
}

// A small, reusable roadside ensemble. The reception party wears work
// uniforms, while village residents and other travellers meet in small groups.
function roadside(parent,db){
  // Wildlife replays far from a settlement need no roadside characters.
  let people;
  const makePeople=()=>[
    ['host','welcome',0xe0c397],['steward','service',0xba6a38],['reader','talk',0xbf5e3a],
    ['friend','talk',0xd1cfc2],['visitor','talk',0x96a5a6],['server','talk',0x836542],
    ['traveller','talk',0xb0573d],['maker','talk',0xd99c46],
    ['naturalist','briefing',0x979978],['driver','listen',0x8e4631]
  ].map(([kind,mode,dye],i)=>{
    const o=character(db,kind,dye,{extra:true});o.group.visible=false;parent.add(o.group);
    if(o.tray&&mode!=='service')o.tray.visible=false;
    const scale=[1.03,.99,1.04,1.068,.994,.973,1.11,.948,.963,1.072][i];
    o.group.scale.setScalar(scale);
    if(kind==='maker'||kind==='naturalist')o.group.scale.x*=1.067;
    if(kind==='driver')o.group.scale.x*=.938;
    return Object.assign(o,{mode,y:0,scale,turn:0,seed:i*3.72,reach:0,motion:0,wave:0,offer:0});
  });
  let last,time=0;
  return (ctx,t,s)=>{
    const dt=Math.min(.12,t-time);time=t;
    const eye=ctx.free?ctx.along(0):ctx.along(s,-1.18);
    let station,near=92;
    for(const place of ctx.stops){
      if(ctx.free&&(place.id==='gate0'||place.id==='sarova'))continue;
      if(!['gate','village','lodge','hotel','camp'].includes(place.type))continue;
      const p=ctx.along(place.s),d=hypot(eye.x-p.x,eye.z-p.z);
      if(d<near){station=place;near=d}
    }
    if(ctx.free&&hypot(eye.x-verge.x,eye.z-verge.z)<near)station=verge;
    const onStreet=station===verge;
    if(ctx.free&&station?.type==='village'&&(ctx.hour<6||ctx.hour>18.75))station=null;
    if(!people&&!station)return;
    people??=makePeople();
    if(last!==station){
      last=station;
      for(const o of people)o.group.visible=false;
      if(station){
        const p=onStreet?verge:ctx.along(station.s),sn=Math.sin(p.angle),cs=Math.cos(p.angle);
        function put(i,u,v,look){
          const o=people[i],x=p.x+u*cs-v*sn,z=p.z-u*sn-v*cs;
          const water=ctx.water?.(x,z);
          if((ctx.trackMargin?.(x,z)??ctx.nearest(x,z,0).d-3.24)<.46||water&&water.d<water.width)return;
          o.group.visible=true;o.y=ctx.height(x,z)+.005;o.greetTime=0;
          o.group.position.set(x,o.y,z);o.group.rotation.y=p.angle+look;
        }
        if(onStreet){
          put(5,9.37,-4.62,-1.74);
          put(3,7.1,-4.12,1.69);
          put(8,-10.34,-14.81,1.86);
          put(6,-8.91,-14.59,-1.66);
        }else if(station.type==='village'){
          put(2,6.2,3,-.54);put(5,5.6,5.4,-1.16);put(7,7.9,4.2,-1.25);
          put(8,6.65,7,-1.04);put(6,5.4,6.3,2.23);
          put(9,7.78,13.06,-1.4);put(3,6.42,13.35,1.37);
        }else if(station.type==='gate'){
          put(0,5.2,4,-1.15);put(4,-6,2,1.15);put(2,-6.5,3,1.3);
          put(9,6.03,6.85,-.61);put(6,5.18,5.8,2.31);
        }else{
          put(0,6.1,3,-1.15);put(1,8,3.8,-1.14);
          put(8,5.77,.56,-.76);put(3,4.89,-.64,2.29);
          put(9,6.31,12.35,-.97);put(4,5.11,11.8,1.89);
        }
      }
    }
    if(!station)return;
    const market=ctx.free&&(station.id==='town1'||onStreet);
    if(market){
      // Two distinct public footpaths with a turn and pause at either end.
      // They do not cross the vehicle lane or the guest's walking line.
      const a=station.angle;
      const paths=onStreet?[[7,-5.2,-41,64,46.4,1.19],[2,6.18,-48,71,5.71,1.09]]:
        [[2,4.46,-12,29,6.27,1.28],[7,5.08,-4.8,26,21,.97],[0,-5.08,-19.4,34,15,1.04]];
      for(const [i,u,v,span,phase,speed] of paths){
        const o=people[i],run=span/speed;
        const cycle=(t+phase)%(run*2+4),back=cycle>=run+2;
        const progress=cycle-(back?run+2:0);
        const m=Math.min(run,progress)*speed;
        const q=local(station,u,v+(back?span-m:m));
        o.group.visible=ctx.hour>=6&&ctx.hour<18.75;
        o.y=ctx.height(q.x,q.z)+.004;
        o.group.position.set(q.x,o.y,q.z);
        o.group.rotation.y=a+(back?0:PI)+PI*smoothstep(progress,run+.49,run+1.66);
        o.stepping=progress<run;o.travel=m;
      }
    }
    for(const o of people)if(o.group.visible){
      if(!market){o.stepping=false;o.travel=0}
      pose(o,t,eye.x,eye.z,null,0,dt);
    }
  };
}
