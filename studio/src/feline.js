// The gait is sampled by distance, like the hoofed mammals. Walk has a
// four-beat lateral sequence. In flight the trailing, then leading front
// paws land first, then the two hind paws in the reverse order.
// https://vanat.ahc.umn.edu/gaits/rotGallop.html
// Distances below are an animation fit to this particular rig, in metres.
import {Quaternion,Vector3} from 'three';
import {support as placements} from './pasture-loop.js';
import {muscle} from './mantle.js';
const {PI,sin,cos,atan2,acos,hypot,min,max,abs,floor}=Math;
const tau=2*PI;
const lerp=(a,b,t)=>a+(b-a)*t;
const clamp=(x,l=0,h=1)=>max(l,min(h,x));
const ease=t=>t*t*(3-2*t);
export const walkRate=5.2,boundRate=1.374;
export function pawPhase(step,run,fore,side){
  const walk=(side>0?.5:0)-(fore?0:.234);
  const bound=fore?(side>0?.106:0):side>0?.451:-.442;
  return step-tau*lerp(walk,bound,run);
}
export const contactTime=(fore,r)=>lerp(fore?.611:.591,fore?.151:.144,r);
const xyAngle=(x,y)=>atan2(x,-y);

export function catBack(m,body,profile,coat,spotted){
  const hips=m.bone('lumbar',body,[-.149,.741,0]);
  const chest=m.bone('chest',body,[.123,.712,0]);
  muscle(m,'Lion',profile.map(([x,y,h,w])=>[x,y,0,h,w,ease(clamp((x+.354)/.535))]),chest,0,coat,0,25,4,hips);
  const blades=spotted?null:[-1,1].map(s=>m.bone('scapula',chest,[.358,.836,s*.133]));
  return {hips,chest,blades};
}

// Each leg has four joints. The wrists and hocks can fold while the
// distal pads remain horizontal against the earth. Body-side weights
// keep the shoulder blade moving under the skin.
export function catLegs(m,body,spine,coat){
  const legs=[];
  for(const side of [-1,1])for(const fore of [true,false]){
    const z=side*(fore?.108:.125);
    const [x,y,kx,ky,hx,hy,px]=fore?
      [.442,.762,.348,.446,.452,.129,.48]:
      [-.557,.769,-.372,.51,-.667,.294,-.597];
    const footY=.059;
    const hip=m.bone(fore?'shoulder':'hip',body,[x,y,z]);
    const elbow=m.bone(fore?'elbow':'stifle',hip,[kx,ky,z]);
    const ankle=m.bone(fore?'wrist':'hock',elbow,[hx,hy,z]);
    const paw=m.bone('paw',ankle,[px,footY,z]);
    const surface=!spine.blades?(fore?
      [[.367,.954,.019],[.389,.889,.101],[.425,.779,.15],[.411,.669,.137],[.389,.561,.114],
       [.35,.45,.091],[.374,.373,.081],[.405,.277,.079],[.436,.186,.069],[.452,.125,.067],[.47,.087,.054],[.48,.056,.05]]:
      [[-.585,.923,.035],[-.574,.853,.118],[-.558,.755,.157],[-.499,.64,.174],[-.441,.55,.142],
       [-.412,.505,.114],[-.484,.442,.095],[-.589,.371,.082],[-.662,.302,.059],[-.657,.244,.048],[-.634,.16,.043],[-.614,.089,.044],[-.594,.048,.044]]):fore?
      [[.31,.957,.019],[.34,.893,.083],[.397,.817,.126],[.439,.734,.145],[.414,.662,.139],[.379,.552,.115],
       [.342,.473,.095],[.339,.445,.092],[.361,.365,.083],[.399,.275,.068],[.434,.177,.061],[.454,.127,.064],[.473,.091,.057],[.48,.058,.043]]:
      [[-.581,.938,.027],[-.584,.871,.117],[-.581,.756,.172],[-.524,.656,.194],[-.473,.549,.169],
       [-.453,.51,.142],[-.492,.456,.114],[-.588,.367,.084],[-.673,.302,.058],[-.664,.246,.046],[-.64,.161,.042],[-.614,.089,.046],[-.594,.048,.044]];
    const first=m.pos.length/3;
    muscle(m,'Lion',surface.map(([a,b,r])=>[a,b,z+(fore&&spine.blades?side*.024*sin(PI*clamp((b-.332)/.595)):0),r,r*(b<.44?.88:.684)]),hip,1,coat,-PI/2,13,3);
    for(let j=first;j<m.pos.length/3;j++){
      const v=m.pos[3*j+1];
      const t=ease(clamp((v-.62)/.293));
      const w=ease(clamp((ky+.109-v)/.203));
      const a=ease(clamp((hy+.061-v)/.12));
      const bone=fore?spine.chest:spine.hips;
      m.joints.splice(4*j,4,hip.slot,elbow.slot,ankle.slot,bone.slot);
      m.weights.splice(4*j,4,(1-t)*(1-w),(1-t)*w*(1-a),(1-t)*w*a,t);
    }
    if(spine.blades){
      // Roll the carpal pad into the four separate, arched toes.
      const size=fore?1.045:.95;
      m.oval(paw,0xb68657,px+.024,.053,z,.086,.053,.072*size,-.088,13,1);
      for(let digit=0;digit<4;digit++){
        const w=digit-1.5,h=.039-.005*abs(w);
        m.oval(paw,0xb7895d,px+.092-.014*abs(w),h+.002,z+.032*w*size,.049,h,.024*size,-.163,10,1);
      }
    }else{
      m.oval(paw,0xaa7950,px+.02,.045,z,.078,.044,.071,-.07,11,1);
      for(let digit=0;digit<4;digit++){
        const w=digit-1.5;
        m.oval(paw,0xb28158,px+.09-abs(w)*.013,.035+abs(w)*.001,z+.032*w,.046,.035,.024,-.108,9,1);
      }
    }
    const base=a=>xyAngle(a.position.x,a.position.y);
    legs.push({side,fore,hip,elbow,ankle,paw,x,y,z,px,footY,
      upper:elbow.position.length(),lower:ankle.position.length(),pastern:paw.position.length(),
      baseA:base(elbow),baseB:base(ankle),baseC:base(paw)});
  }
  return legs;
}

export function flexSpine(spine,step,stride,run,rest,stalk,cub=false){
  const gather=cos(step-2.34)*run;
  const arch=.112*gather+.035*stalk-.017*rest;
  const walk=.0083*sin(2*step)*stride*(1-run);
  const {chest,hips,blades}=spine;
  hips.position.set(-.149+.054*gather,.741+walk+arch*.174,0);
  hips.rotation.z=arch+.03*run*sin(step);
  if(blades){
    const curl=rest**1.38;
    hips.position.x+=.029*curl;
    // Roll onto the side of the pelvis, then tip the rump into the
    // grass. Avoid lowering the entire belly through the ground.
    hips.position.y-=(cub?.084:.069)*curl;
    hips.rotation.z+=(cub?.178:.137)*curl;
    hips.rotation.x=.13*curl;
    hips.position.z=.021*curl;
    hips.rotation.y=.089*curl;
    for(let j=0;j<2;j++){
      const s=j?1:-1,b=blades[j],phase=pawPhase(step,run,true,s);
      const amount=stride*(1-.421*run)*(1-rest);
      const load=.5+.5*cos(phase-1.37+.78*run);
      b.position.x=.235+amount*(.041*cos(phase+.25)-.024);
      b.position.y=.124+amount*(.055*load-.022)+.012*stalk+.009*rest;
      b.position.z=s*(.133+.011*load*amount+.013*rest);
      b.rotation.z=-.219*amount*cos(phase)+.073*rest;
    }
  }
  chest.position.set(.123-.052*gather,.712-walk+.047*arch,0);
  chest.rotation.z=-arch*.81-.038*run*sin(step+.38);
}

export function catLeg(leg,body,spine,step,stride,run,stalk,state,seed){
  const {side,fore,hip,elbow,ankle,paw,x,y,z,px,footY,upper,lower,pastern,baseA,baseB,baseC}=leg;
  const rest=state.rest||0,leap=state.recoil||0,braced=state.lock||0;
  const support=contactTime(fore,run);
  const phase=pawPhase(step,run,fore,side)/tau,cycle=phase-floor(phase);
  const recover=clamp((cycle-support)/(1-support)),arc=sin(PI*recover);
  // The ends have the ground's rearward velocity. Reduce overshoot in
  // the longer bound to leave room for the reach of the next shoulder.
  const metres=lerp(tau/walkRate,tau/boundRate,run);
  const correction=(.5-recover)*recover**2*(1-recover)**2*run*2.7;
  let reach=(.5*support-cycle+ease(recover)+correction)*metres*stride*(1-2*(state.backstep||0));
  let plantZ=0,raise=0;
  const pivot=state.pivot;
  if(pivot){
    const {at,angle,steps,amount}=pivot;
    const {k,u,first}=placements({long:false,progress:at,steps},fore,side,.55,1.52);
    const from=k===0?0:k+first-.5,to=k+1===steps?steps:k+first+.5;
    const d=angle*(lerp(from,to,ease(u))-at);
    const hold=(1-stride*.79)*(1-rest);
    raise=amount*sin(PI*u)**2*hold;
    reach+=((cos(d)-1)*px+sin(d)*z)*hold;
    plantZ+=clamp(((cos(d)-1)*z-sin(d)*px)*hold,-.198,.198);
  }
  const idle=(1-stride)*(side*(fore?.042:.053)+.011*sin(seed*3.41));
  const invitation=state.invitation;
  const measured=invitation&&state.young&&state.track;
  if(measured||state.rising){
    // Finish the approach on a stable stance before raising a paw.
    const track=measured?state.track:{progress:state.rising.progress,steps:Infinity};
    const {first,k,u}=placements(track,fore,side,support,-.234*tau);
    const from=k===0?0:k+first-.5,to=k+1===track.steps?track.steps:k+first+.5;
    const spacing=measured?track.arc.len/(track.steps*track.size):metres;
    reach=(lerp(from,to,ease(u))-track.progress)*spacing;
    raise=sin(PI*u)**2*(track.steps===1?.52:1);
  }
  const jump=state.jump||0;
  // A descending leopard reaches with one forepaw first. Open the
  // folded wrists in the last third as the hind legs swing under.
  const dive=state.descent||0,open=dive?ease(clamp((dive-.42)/.46)):0;
  const launch=jump*(fore?.366:-.313);
  const extension=(fore?.086:-.045)*braced+launch+(fore&&state.landing?state.landing.reach:0)+(dive?
    jump*(fore?.061-.103*side+.113*open:.246*open-.068*side):0);
  const tuck=(dive?jump*(fore?.051+.035*side+.038*(1-open):.049-.074*open):0)
    +(!fore&&state.landing ? .249*state.landing.lift : 0);
  const lift=measured||state.rising?raise:arc*arc*stride+.65*raise;
  const bat=invitation&&state.young&&fore&&side>0;
  const tap=bat?invitation.pair.tap:0,ask=bat?invitation.pair.ask:0,arcUp=bat?invitation.pair.arc:0;
  // Draw the hind paws in one after the other, then reach forward with
  // each forepaw. The cub's chest falls between two planted wrists.
  let place=rest,pad=0;
  if(state.rising&&rest>0&&rest<1){
    const start=fore?(side<0?.47:.69):(side<0?.07:.24);
    place=ease(clamp((rest-start)/(fore?.24:.21)));
    pad=sin(PI*place)**2;
  }else if(invitation&&state.young&&rest>0&&rest<1){
    const start=fore?(side<0?.13:.38):(side<0?.01:.22);
    place=ease(clamp((rest-start)/(fore?.36:.19)));
    pad=sin(PI*place)**2;
  }
  const lounge=spine.blades?1:0;
  const targetX=lerp(px+reach+(invitation||state.rising?0:idle*(dive?1-jump:1))+.608*tap+.623*ask-.082*arcUp+extension+(fore?.294:-.175)*leap,fore?.827+.047*side+.041*lounge:spine.blades?-.424+.028*side:-.402+.054*side,place);
  const targetY=footY+tuck+.385*tap+.517*ask+.125*arcUp+(fore?.056:.035)*pad+(lift*((fore?.112:.125)+run*(fore?.184:.141)-stalk*.048)
    +leap*(fore?.38:.184)+jump*(fore?.085:.213))*(1-rest);
  const flex=dive?jump*(fore?-.61+.71*open:.41-.43*open):0;
  // Lower the hock with the pelvis. Leaving the heel high here would
  // force the stifle up through the flank as the paw comes underneath.
  const heel=!fore&&invitation?.fold?rest+.48*place*invitation.fold:rest;
  const angle=lerp(baseC+flex+.493*tap+.674*ask+reach*(fore?.71:.94)
    -lift*(fore?1.52+.52*run:.26)+stalk*(fore?-.39:.58)
    +braced*(fore?.065:.47),fore?1.443:1.366,heel);
  const endX=targetX-pastern*sin(angle),endY=targetY+pastern*cos(angle);
  const frame=fore?spine.chest:spine.hips;
  const angleRoot=body.rotation.z,turn=frame.rotation.z;
  const u=x-(fore?.123:-.149),v=y-(fore?.712:.741);
  const ax=frame.position.x+cos(turn)*u-sin(turn)*v+reach*(fore?.226:.117);
  const ay=frame.position.y+sin(turn)*u+cos(turn)*v+stride*.019*cos(phase*tau);
  const rc=cos(angleRoot),rs=sin(angleRoot);
  const bed=!fore&&spine.blades?rest*rest:0;
  // As the chest settles between the paws the scapula rides up the
  // flank. Keep the elbow just clear of the ground on both sides.
  let originX=rc*ax-rs*ay+(fore?.078-.014*lounge:0)*rest;
  let originY=rs*ax+rc*ay+body.position.y+(fore?(spine.blades?.076+.013*side:.108):.035)*rest**3;
  originY+=bed*(.022*side+.048);
  originX+=bed*(.019*side-.018)+.076*tap+.084*ask;
  if(fore&&spine.blades)originX+=.061*(state.crouch||0);
  let dx=endX-originX,dy=originY-endY;
  const extent=upper+lower-.0035;
  let length=hypot(dx,dy);
  if(length>extent){
    const slide=extent/length;
    originX=endX-dx*slide;originY=endY+dy*slide;
    dx*=slide;dy*=slide;length=extent;
  }
  // Bend the elbow backwards and the stifle forwards. The shoulder
  // slides to keep the limb within reach without letting the paw skate.
  const bend=acos(clamp((length*length-upper*upper-lower*lower)/(2*upper*lower),-1,1))*(fore?1:-1);
  const a=atan2(dx,dy)-atan2(lower*sin(bend),upper+lower*cos(bend));
  const b=a+bend;
  hip.position.set(rc*originX+rs*(originY-body.position.y),rc*(originY-body.position.y)-rs*originX,
    (z-body.position.z+side*((spine.blades&&fore?.064:.034)*place+bed*(-.029+.042*side)+.034*lift*run+.021*braced-.042*(state.gather||0)))/body.scale.z);
  hip.rotation.set(0,0,a-angleRoot-baseA);
  if(bed){
    const roll=.076*bed;
    hip.rotation.x=roll;
    // The pastern and pads rotate back to level as the haunch rolls.
    // Compensate the small change of height about the hip.
    hip.position.y-=(originY-footY)*(1-cos(roll));
  }
  if(plantZ)hip.rotation.x=-atan2(plantZ,max(.27,originY-targetY));
  elbow.rotation.set(0,0,b-baseB-a+baseA);
  ankle.rotation.set(0,0,angle-baseC-b+baseB);
  paw.rotation.set(0,0,baseC-angle-lift*(.53+.26*cos(PI*recover))-.497*arcUp-.12*(tap+ask+pad));
  if(bat&&(tap||ask||arcUp)){
    // The elbow swings away from the ribs before the pad turns in.
    // Rotate about the shoulder-to-wrist axis, then remove the twist
    // at the wrist to keep both the pad and its contact point fixed.
    from.set(dx,-dy,0).applyAxisAngle(to.set(0,0,1),-angleRoot).normalize();
    target.setFromAxisAngle(from,-.54*tap-.57*ask-.29*arcUp);
    parent.copy(hip.quaternion).multiply(elbow.quaternion);
    hip.quaternion.premultiply(target);
    target.invert().multiply(parent);
    ankle.quaternion.premultiply(parent.invert().multiply(target));
  }
  if(bed) {
    parent.copy(body.quaternion).multiply(hip.quaternion).multiply(elbow.quaternion).multiply(ankle.quaternion);
    paw.quaternion.slerp(parent.invert(),bed);
  }
  if(fore&&state.perch&&rest>.49)drape(leg,body,rest,seed);
}

// The bough is wider than the paw tracks. A reclining leopard rolls
// each elbow out before releasing the wrist below the bark. The two
// front legs settle at slightly different heights. Everything from
// the knuckles up remains the original, continuously skinned limb.
const from=new Vector3(),to=new Vector3(),target=new Quaternion(),parent=new Quaternion();
function drape(leg,body,rest,seed){
  const {hip,elbow,ankle,paw,side:s}=leg;
  const f=ease(clamp((rest-.51-.018*s)/.455));
  const fold=ease(clamp((f-.18)/.82));
  const grip=sin(PI*f);
  const reach=.045*sin(seed*5.93+.488*s);
  hip.position.x=lerp(hip.position.x,.473+.028*s,f);
  hip.position.z=lerp(hip.position.z,.203*s-.002,f)+s*.07*grip;
  hip.position.y=lerp(hip.position.y,.776-.024*s,f)+.141*grip;
  function aim(joint,child,dx,dy,dz){
    from.copy(child.position).normalize();
    to.set(dx,dy,dz).normalize();
    target.setFromUnitVectors(from,to);
    joint.quaternion.slerp(parent.invert().multiply(target),fold);
    parent.copy(target);
  }
  parent.copy(body.quaternion);
  aim(hip,elbow,.097-.037*s+reach,-.201+.167*grip,.253*s-.048+.139*s*grip);
  aim(elbow,ankle,.047-.035*s+reach,-.306,.056*s-.016+.247*s*grip);
  aim(ankle,paw,-.018-.012*s,-.066,-.003*s);
  target.setFromAxisAngle(to.set(0,0,1),-1.678-.069*s+reach);
  paw.quaternion.slerp(parent.invert().multiply(target),fold);
}
// A chain of vertebrae carries the brush. When prone the tail settles
// on the ground. The last segments can still flick at insects.
export function brush(m,hips,coat,tuft,spotted=false){
  const count=9,len=spotted?.124:.102,chain=[];
  let base=hips;
  for(let i=0;i<count;i++){
    const x=-.697,y=.776-i*len;
    const bone=m.bone(i?'caudal':'tail',base,[x,y,0]);
    const a=i/count,r=(spotted?.043:.036)-a*(spotted?.018:.018);
    m.sweep([
      [x,y,0,r,r,i?0:1],
      [x,y-len*.3,0,r,r,.71],
      [x,y-len,0,r-.0019,r-.0019,1]
    ],bone,spotted?7:1,coat,-PI/2,9,2,base);
    base=bone;
    chain.push(bone);
  }
  const tipY=.776-count*len;
  if(spotted)m.oval(base,0xe3d9bd,-.697,tipY+.012,0,.026,.041,.026);
  else{
    m.oval(base,tuft,-.697,tipY-.008,0,.028,.068,.03);
    for(let i=0;i<16;i++){
      const a=i*tau/16;
      m.sweep([[-.697,tipY+.037,0,.009,.009],[-.699+.024*cos(a),tipY+.001,.025*sin(a),.008,.009],
        [-.702+.014*cos(a),tipY-.069+.012*cos(i*31),.017*sin(a),.0007,.0008]],base,-1,tuft,-PI/2,4,1);
    }
  }
  return chain;
}

export function flickTail(chain,body,hips,time,step,stride,run,stalk,state){
  const rest=state.rest||0,lock=state.lock||0;
  const travel=stride*sin(step-.77);
  const twitch=sin(6.81*time)*max(0,cos(.61*time+.42))**4;
  const low=!state.perch&&-chain[1].position.y<.11;
  const root=lerp(-.923-.113*travel-.273*stalk-.459*run-.41*lock+(low?.249*(1-run)+.183*stalk:0),-.5,rest);
  const tr=body.rotation.z,start=tr+hips.rotation.z;
  let vx=sin(start),vy=cos(start),vz=0;
  let floorY=body.position.y+sin(tr)*hips.position.x+cos(tr)*hips.position.y
    +vx*chain[0].position.x+vy*chain[0].position.y;
  for(let i=0;i<chain.length;i++){
    const f=i/(chain.length-1),joint=chain[i];
    const wave=sin(time*1.49-2.25*f+.71*stride);
    joint.rotation.x=i===0?.143*sin(1.16*time)+.24*rest:.048*wave+f*f*(.27*twitch+.126*run*sin(step-2*f));
    joint.rotation.z=i?
      lerp((.044+.039*cos(1.67*time-2*f))*(1-run)-.03*stalk+.055*run*sin(step-1.8*f)
        +f*f*(.243*wave-.075-.2*lock),-.243*(1-f)-.038*cos(2.46*time-.93*f),rest):
      root-start;
    if(low&&i)joint.rotation.z-=f*f*(.099+.087*cos(time*.637-.4))*(1-run)*(1-rest);
    const hang=state.perch&&rest>0?ease(clamp((rest-.062)*1.995)):0;
    if(hang){
      // Slide sideways over the branch, then let gravity straighten
      // the suspended end. The tip still moves while her head rests.
      joint.rotation.x=lerp(joint.rotation.x,
        [-1.221,-.145,-.04,.173,.321,.361,.254,.137,-.036][i]+.013*wave+.091*twitch*f*f,hang);
      joint.rotation.z=lerp(joint.rotation.z,i?.077*twitch*f+.031*wave:-.488-start,hang);
    }
    // Propagate just the vertical row of the joint frame. Place the
    // brush on, or clear of, the surface for every pose and phase.
    const rx=joint.rotation.x,uy=vy*cos(rx)+vz*sin(rx),uz=vz*cos(rx)-vy*sin(rx);
    const last=i===chain.length-1;
    const len=-chain[1].position.y;
    const guard=lerp(.065+.126*(1-f)**2,.036,rest)-hang*1.32;
    const bound=(floorY-guard)/(len+(last?.081:0));
    let rz=joint.rotation.z;
    if(-vx*sin(rz)+uy*cos(rz)>bound){
      rz=-acos(clamp(bound/max(.00001,hypot(vx,uy)),-1,1))-atan2(vx,uy);
      joint.rotation.z=rz;
    }
    vy=-vx*sin(rz)+uy*cos(rz);
    vx=vx*cos(rz)+uy*sin(rz);vz=uz;
    floorY-=vy*len;
  }
}
