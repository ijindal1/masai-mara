// Elephant and hippo motion. Distance is measured in model metres.
// Slow elephant steps follow a lateral sequence, with longer contact in
// front. Timing informed by Hutchinson et al. (2006), doi:10.1242/jeb.02443.
import * as T from 'three';
import {foothold,contactHeight,landingDelay,support} from './pasture-loop.js';
import {hoofLead,hoofPhase} from './wildlife.js';
const {sin,cos,PI,min,max,atan2,sqrt,floor,abs}=Math;
const tau=2*PI,unit=x=>min(1,max(0,x)),ease=x=>unit(x)**2*(3-2*unit(x));
export const heavySupport=(elephant,fore)=>elephant?(fore?.727:.688):(fore?.664:.621);

// The physical rig and the dust sampler use the same bind coordinates.
const foreX=.953,hindX=-1.285;
export function elephantLeg(front,side){
  return {front,side,padded:true,restX:front?foreX:hindX,restZ:side*(front?.41:.403)};
}
export const elephantRelease=fore=>fore?.073:.085;

// In a turn the foot sidesteps directly. A short acceleration and
// deceleration leave most of the swing for covering the arc at speed.
function pivotPad(track,leg,duty,release){
  const {side,fore,restX,restZ}=leg;
  const {first,k,u}=support(track,fore,side,duty,hoofLead('Elephant'));
  const {steps,turn,travel}=track;
  const progress=travel?.bearing??track.progress;
  const t=unit((u-release)/(1-release));
  const a=fore?.175:.152,b=min(t,1-t)/a;
  const edge=b<1?a*b*b*b*(1-.5*b):min(t,1-t)-.5*a;
  const f=t<.5?edge/(1-a):1-edge/(1-a);
  // Keep the same resting anchors as foothold() at both ends. The
  // positive side steps first, closing the gap between the front
  // pads on one turn and between the hind pads on the opposite turn.
  // Stagger those two feet to leave room for the advancing ankle.
  const step=turn/steps,spread=ease(abs(step)/.48);
  const broad=ease((abs(step)-.46)/.16);
  const close=fore?turn>0:turn<0;
  // Draw the forefeet closer for the middle stance. A foot moving
  // inward has to pass the supporting ankle before the second push.
  let along,across,advance=0;
  if(fore){
    along=close?side*(.218+.079*broad):.111-.016*side;
    across=side*(close?-.092:-.171);
  }else{
    const stagger=side>0?.225+.057*broad:.138+.068*broad;
    along=side*(close?stagger:.021);
    across=side*(close?.046:.01);
    advance=side>0?.1-.113*broad:.1;
  }
  // Travel between the two world plants with a small outward bow.
  // Swinging rigidly about the spine would whip the toe in at the end.
  const arc=f*(1-f)*step*step*(close?.496:.15);
  const x=(restX+(first-.5)*.84)*(1+arc),z=restZ+side*.058;
  const start=k===0?0:spread,end=k+1===steps?0:spread;
  const from=(k-progress+advance*start)*step,to=(k+1-progress+advance*end)*step;
  const xa=x-start*along,za=z+start*across,xb=x-end*along,zb=z+end*across;
  const ca=cos(from),sa=sin(from),cb=cos(to),sb=sin(to);
  const advanceBy=travel&&k+1===steps?f:0;
  const dx=travel?travel.from.x+advanceBy*(travel.to.x-travel.from.x):0;
  const dz=travel?travel.from.z+advanceBy*(travel.to.z-travel.from.z):0;
  return {u,yaw:from+f*(to-from),
    reach:dx+(1-f)*(ca*xa+sa*za)+f*(cb*xb+sb*zb)-restX,
    lateral:dz+(1-f)*(ca*za-sa*xa)+f*(cb*zb-sb*xb)-restZ};
}

export function heavyLeg(leg,body,step,stride,elephant,seed,track,ground){
  const {hip,fore,shin,foot,ankle,s,restX,restZ}=leg;
  const phase=hoofPhase(step,hoofLead(elephant?'Elephant':'Hippo'),0,fore,s)/tau;
  const cycle=phase-floor(phase),duty=heavySupport(elephant,fore);
  // Let the heel come up while the front of the pad still bears weight.
  // The free swing begins slightly later in the longer hind stride.
  const release=elephant?elephantRelease(fore):0;
  const turn=elephant&&track?.turn;
  const pin=turn?pivotPad(track,leg,duty,release):
    track?foothold(track,leg,duty,hoofLead('Elephant'),release):null;
  const gait=elephant?(track?.gait??track?.rush??0):0;
  // Vary the effort and wrist timing inside the existing swing. The
  // landing stays in sync with the dust and footfall on every replay.
  const pulse=elephant?sin(seed*2.73+.5*step+.24*s):0;
  const drive=pin?(turn?(.42+.25*stride)*ease(track.weight/.57):1+(.044+.107*gait)*pulse):stride;
  const f=pin?pin.u:unit((cycle-duty)/(1-duty)),arc=sin(PI*f),lift=arc*arc*drive;
  const swing=unit((f-release)/(1-release));
  const reach=pin?pin.reach:(duty*.5-cycle+ease(swing))*tau/(elephant?2.68:4.1)*stride;
  const stance=pin?0:(.066*s+.035*sin(seed*2.87))*(1-stride);
  let toeX=restX+reach+stance,toeY=ankle+(elephant?.137:.096)*lift;
  let across=pin?.lateral||0,rock=lift*(.13+.29*cos(f*PI));
  if(elephant){
    // The wrist folds under the forearm in early swing. The ankle
    // rolls less, and the hind foot clears the ground by swinging out.
    // See Ren et al. (2008), doi:10.1242/jeb.018820, figs 2–4.
    const peak=(fore?.353:.301)+.021*pulse;
    const angle=drive*(turn&&fore?.281:fore?.61+.238*gait:.403+.102*gait)*
      ease(f/peak)*(1-ease((f-peak)/(fore?.408:.32)));
    const heel=(fore?.117:.059)*drive*ease((f-.612)/.164)*(1-ease((f-.776)/.224));
    const pad=.19,tip=.296;
    const foreShift=tip*(1-cos(angle))+pad*sin(angle);
    const push=foreShift*(1-ease((f-.173)/.587));
    rock=angle-heel;
    across-=push*sin(pin?.yaw||0);
    toeX+=push*cos(pin?.yaw||0);
    const clearance=turn&&fore?.122:fore?.074+.056*gait:.089+.038*gait;
    toeY=ankle+tip*sin(angle)-pad*(1-cos(angle))+.147*sin(heel)+clearance*drive*sin(PI*swing)**2;
  }
  if(ground){
    pin.lateral=across;
    ({x:toeX,y:toeY}=contactHeight(leg,ground,pin,toeX,toeY,.351));
  }
  if(elephant&&fore){leg.frontX=toeX;leg.frontZ=restZ+across}
  // The scapula slides over the ribs. The hip stays closer to the rump
  // and opens slightly to the outside as the knee comes forward.
  const slide=elephant?(fore?.257+.117*gait:.172+.096*gait):(fore?.152:.092);
  // A shoulder starts to come through before the pad passes underneath,
  // spreading the movement over the stance and swing.
  const carry=pin&&!turn?.56*stride*ease(min(track.progress,track.steps-track.progress)/.86):0;
  const swingX=carry?-(.983+.208*gait)*sin(tau*(phase-.5*duty)):0;
  const pivot=turn?ease(track.weight):0;
  const swingSlide=(fore?.233:.27)*pivot;
  const shoulder=restX+(slide+swingSlide)*(reach+carry*(swingX-reach));
  const outward=elephant&&pin?body.position.z*.69+(fore?0:s*(.058*lift+.054*pivot)):0;
  // Solve in the yawed frame of the chest, then cancel the twist back
  // out of the planted foot. Its heading remains fixed on the ground.
  const yaw=turn?body.rotation.y:0;
  let dx=toeX-shoulder,dz=across-outward;
  if(yaw){
    const cy=cos(yaw),sy=sin(yaw);
    const x0=toeX-body.position.x,z0=restZ+across-body.position.z;
    dx+=(cy-1)*x0-sy*z0;
    dz+=sy*x0+(cy-1)*z0;
  }
  dz/=body.scale.z;
  // The forearm swings forward under a tucked wrist. The hind shank
  // trails the thigh in early swing, then the foot comes almost level
  // under the hip. The two legs have opposite folds at their joints.
  const span=Math.tanh(reach*1.29);
  const fold=arc**1.6*drive;
  const bend=elephant?
    fore?.099-.061*span+(.55+.215*gait)*fold*(1+.275*cos(f*PI)):
      -.151+.097*span-(.422+.172*gait)*fold*(1+.53*cos(f*PI)):
    (fore?-.56:.72)*1.17*arc*drive*(1+.12*cos(f*PI));
  const x=-sin(bend)*foot.position.y;
  const y=shin.position.y+cos(bend)*foot.position.y;
  const height=sqrt(max(.01,x*x+y*y-dx*dx-dz*dz));
  const roll=pin?-atan2(dz,height):0;
  const angle=atan2(dx,Math.hypot(height,dz))-atan2(x,-y);
  const a=shoulder-body.position.x;
  const h=toeY+height-body.position.y;
  const c=cos(body.rotation.z),u=sin(body.rotation.z);
  hip.position.set(c*a+u*h,c*h-u*a,(restZ+outward-body.position.z)/body.scale.z);
  // A broad foot stays square with the place it landed. On a curve
  // the inside legs take shorter steps while the outside ones reach.
  if(pin){
    hip.rotation.set(0,0,-body.rotation.z);
    hip.rotateX(roll).rotateZ(angle);
  }else hip.rotation.set(0,0,angle-body.rotation.z);
  shin.rotation.z=bend;
  foot.rotation.set(-roll,(pin?.yaw??0)-yaw,-(angle+bend),'ZXY');
  if(rock)foot.rotateZ(-rock);
}

// Rings are perpendicular to the centreline, including around the curl.
// Each ring follows two adjacent muscles. A continuous skin across all the
// segments keeps the outside of a tightly flexed bend from opening up.
export function proboscis(m,head,hide,upperFace){
  const path=[[1.91,2.79,.124],[2.054,2.616,.275],[2.136,2.408,.292],[2.193,2.207,.251],
    [2.233,1.994,.205],[2.235,1.777,.183],[2.215,1.557,.165],
    [2.19,1.338,.146],[2.167,1.119,.131],[2.161,.903,.12],
    [2.176,.7,.108],[2.209,.513,.097],[2.267,.347,.085],
    [2.352,.222,.074],[2.473,.172,.069],[2.596,.174,.064],[2.675,.22,.05]];
  const curve=new T.CatmullRomCurve3(path.map(([x,y])=>new T.Vector3(x,y,0)),false,'catmullrom',.47);
  const n=path.length-1,rings=n*9,sections=48,color=new T.Color(hide);
  // Derive the succession of muscle bends for a calf sampling the air
  // from a continuous line. The base stays attached to the forehead.
  const aim=[-.884,-1.192,-1.29,-1.17,-.95,-.72,-.44,-.16,.06,.24,.42,.597,.704,.728,.65,.526];
  let prev=0;
  const scent=aim.map((angle,i)=>{
    const [x,y]=path[i],q=path[i+1],offset=angle-atan2(q[1]-y,q[0]-x);
    const turn=offset-prev;prev=offset;
    return turn;
  });
  scent.push(0);
  const joints=[];
  for(const [x,y] of path)joints.push(m.bone('trunk',joints.at(-1)??head,[x,y,0]));
  upperFace(joints,sections);
  for(let j=5*9;j<=rings;j++){
    const t=j/rings,p=curve.getPoint(t),d=curve.getTangent(t);
    const i=min(n-1,floor(t*n)),f=t*n-i;
    const blend=path[i][2]*(1-f)+path[i+1][2]*f;
    const groove=ease((t-.114)/.17)*(.75+.25*cos(47*t+m.seed));
    const shift=112*t+76*t*t+.97*sin(t*37)+.53*sin(t*73);
    const r=blend*(1+.008*cos(t*251)+.013*sin(t*86));
    const start=m.pos.length/3;
    for(let k=0;k<sections;k++){
      const a=tau*k/sections,frontal=cos(a);
      const pleat=sin(shift+.55*cos(2*a+t*19)+.21*sin(a*4+t*21));
      const size=r*(1+groove*(.027*pleat+.009*cos(t*263+sin(a*2+t*9))));
      const dx=size*frontal*(1+.013*sin(5*a+t*27)+.012*sin(9*a+2.21*t));
      const q=new T.Vector3(p.x-d.y*dx,p.y+d.x*dx,.936*size*sin(a));
      m.skin(q,color,3,joints[i+1],f,joints[i],.964+.048*frontal+.052*pleat*groove,t,frontal);
      const b=start+k,c=start+(k+1)%sections;
      m.indices.push(b-sections,c-sections,b,c-sections,c,b);
    }
  }
  const tip=joints.at(-1);
  const pinch=[];
  for(const s of [-1,1]){
    // Two opposed mobile projections around the paired nostrils.
    const a=m.bone('finger',tip,[2.675-.02*s,.22+.034*s,0]);pinch.push(a);
    m.oval(a,hide,2.683-.019*s,.224+.031*s,0,.037,.021,.032,.51,12,3);
    m.oval(tip,0x2f241f,2.686,.227,.018*s,.009,.016,.013,.51,10);
  }
  m.oval(tip,0x605445,2.669,.216,0,.018,.049,.046,.51);
  const mouth=m.bone('mandible',head,[1.663,2.11,0]);
  // The lower lip tapers forward between the tusks. Round its rear
  // attachment into the cheek so only the moving lip opens in profile.
  m.sweep([[1.313,2.108,0,.13,.177],[1.516,1.982,0,.184,.245],
    [1.665,1.936,0,.151,.24],[1.781,1.868,0,.139,.159],
    [1.855,1.813,0,.122,.129],[1.921,1.794,0,.071,.098],
    [1.962,1.781,0,.008,.015]],mouth,2,0x6d5c4a,-.12,24,4);
  for(const s of [-1,1])m.sweep([[1.684,2.013,s*.306,.007,.008],
    [1.803,1.961,s*.268,.021,.016],[1.886,1.893,s*.176,.023,.017],
    [1.946,1.851,s*.069,.009,.005]],mouth,-1,0x3f3127,-.126,10,3);
  return {joints,pinch,mouth,scent,along:joints.map(j=>j.position.clone())};
}

// Each feeding sweep goes from feeling along the grass to pinching a tuft,
// rolling the tip inside the tusks and releasing it at the lower lip.
const rollWeights=[.06,.155,.24,.25,.2,.095];
const gather=[0,0,.066,.374,.261,-.110,-.597,-.599,-.617,-.602,-.541,-.561,-.661,-.882,-.568,-.691,-.11];
export function elephantPose(b,f,step,stride,graze,t,seed,young,rush=0,gait=rush,reunion,track){
  const {body,head}=b,{joints,pinch,mouth}=f;
  const u=t*.89+seed;
  // Shift weight over the supporting side. The shoulders rise over
  // a planted foreleg. At faster speeds the rump yields more deeply
  // and rebounds later. Keep the quicker calf's head relatively steady.
  const fore=step-tau*landingDelay(true,gait);
  const hind=step+hoofLead('Elephant')-tau*landingDelay(false,gait);
  const response=1-(young?.614:.23)*gait;
  const strideSway=stride*(.61*sin(fore-.25)+.39*sin(hind-.31));
  // Compression comes just after landing. The rump follows a different
  // load cycle, so a forefoot does not bounce the entire animal.
  // Alternate effort over two strides. A two-step turn hands the
  // same phase to the forward walk, without a jolt in the shoulders.
  const beat=sin(seed*2.73+.5*step);
  const load=cos(2*fore-.95);
  const chest=-(.036+.018*gait)*(load+.125*(2*load*load-1))*(1+.133*beat);
  const rump=-(.033+.038*gait)*cos(2*hind-1.12-.95*gait)*(1-.116*beat);
  let pitch=stride*(response*(chest-rump)/(foreX-hindX)-.009*gait);
  let rise=stride*(response*(.57*chest+.43*rump)-.017-.028*gait);
  let forward=stride*(.016-.012*gait)*cos(2*fore-.24);
  let lateral=(.103-.058*gait)*strideSway,yaw=0;
  if(track?.turn){
    // Let one shoulder lead and the quarters catch up. Between the two
    // sidesteps, slow the turn as both forefeet briefly carry weight.
    const weight=ease(track.weight),at=tau*track.progress;
    const transfer=ease(track.weight/.55),brace=cos(at+.71)*transfer;
    yaw=Math.sign(track.turn)*weight*(.05-.034*sin(at));
    lateral=(1-.29*weight)*lateral-.021*transfer*sin(at+.33);
    forward=(1-.76*weight)*forward-.051*weight+.013*brace;
    rise=(1-.46*weight)*rise-.027*weight-.017*brace;
    pitch=(1-.53*weight)*pitch+.009*weight-.009*brace;
  }
  if(reunion?.small){
    // Rock back onto the hocks, push off, then take the last short
    // step under the chest. Momentum carries on after all four plants.
    const age=reunion.age;
    const coil=ease((age-9.72)/.43)*(1-ease((age-10.15)/.5));
    const check=ease((age-12.31)/.94)*(1-ease((age-13.25)/.62));
    forward+=.083*check-.087*coil;
    rise-=.051*coil+.052*check;
    pitch+=.023*coil-.024*check;
  }else if(reunion){
    // Carry the last turn through into the walk. Transfer onto the
    // opposite foreleg while the trailing hindfoot is still grounded.
    const depart=ease((reunion.age-17.18)/.82)*(1-ease((reunion.age-18)/1.08));
    forward+=.091*depart;
    lateral-=.042*depart;
    rise-=.026*depart;
    pitch-=.012*depart;
  }
  body.rotation.set(0,yaw,pitch,'YXZ');
  body.position.set(1.94*sin(pitch)+forward,rise+.003*sin(1.69*u),lateral);
  head.position.y=2.382-(young?.047:.102)+.012*sin(.71*u)+.014*stride*response*cos(step*2.0-.36);
  head.rotation.y+=.041*strideSway;
  head.rotation.z+=.022*stride*response*cos(2*step+.18)-body.rotation.z*.77;
  if(rush){
    // The neck takes up part of the vertical impulse before the head
    // follows. Limit looking from side to side when moving at speed.
    head.position.y+=rush*(.032+response*.016*cos(2*fore-1.11));
    head.rotation.z+=rush*(.043-response*.031*cos(2*fore-1.97));
    head.rotation.y*=1-.56*rush;
  }
  const clock=.146*t+seed*.426,n=floor(clock),p=clock-n;
  // A calf sometimes interrupts a feed to investigate the air. Its own
  // clock and phase govern the gesture, including when no one is near.
  const sample=young&&sin(n*2.41+seed*6.118)>.81;
  const curious=sample?ease((p-.056)/.116)*(1-ease((p-.87)/.13)):0;
  // Lift to greet the adult as the calf plants its final step.
  const sniff=reunion?.small?ease((reunion.age-13.18)/1.43)*(1-ease((reunion.age-15.5)/1.37)):sample?ease((p-.173)/.29)*(1-ease((p-.585)/.309)):0;
  const reach=unit(graze*1.5)*(1-stride)*(1-curious);
  const lift=ease((p-.23)/.26)*(1-ease((p-.636)/.27))*reach;
  const grasp=ease((p-.12)/.095)*(1-ease((p-.527)/.08))*reach;
  const sweep=sin(PI*lift);
  head.rotation.z+=.13*sweep+.025*reach*(1-lift)+sniff*(.115+.028*cos(u*3.9));
  head.rotation.y+=sniff*.06*sin(u*2.1);
  const swing=(.59+.41*stride)*(1-.82*reach);
  const coil=max(0,sin(.725*u+1.83))**4;
  // A trunk does not swing like a rigid pendulum. Roll the lower
  // section around its length to turn the last curl in, out or sideways.
  // Spread the twist over several rings so it cannot kink at a hinge.
  const side=sin(seed*7.472)>.0?1:-1;
  const roll=side*(1.29+1.05*sin(.41*u+seed*3.09)+.352*cos(step*.5)*stride+.25*sin(seed*26.4));
  const down=(1-reach)*(1-lift);
  const twist=down*roll*(1-.68*rush);
  const shorten=(1-lift)*(young?.051:.094)+down*((young?.096:.035)+.014*cos(u*1.13)-.01*strideSway);
  joints.forEach((joint,i)=>{
    const k=i/(joints.length-1),bias=(young?1.21:1);
    const a=(.023*sin(1.38*u+3*k)+.022*stride*cos(step-2.53*k))*(1-.69*k)
       +stride*.017*ease((i-1)/2)*(1-ease((i-5)/3));
    const bend=swing*(a+(.028+.206*coil+.037*cos(seed*4.19))*k**3*bias);
    joint.rotation.y=twist*(rollWeights[i-5]||0)*(1-sniff);
    joint.position.copy(f.along[i]);
    if(i>=5&&i<13)joint.position.multiplyScalar(1-shorten);
    const flex=i<5?ease(lift*4):lift;
    joint.rotation.z=bend*(1-lift)+flex*gather[i]+(i===3?.34:0)*sweep+reach*(1-lift)*.006*sin(u*1.47-k*4.5)*k;
    joint.rotation.x=.019*cos(u*1.17+seed+k*3.06)*(1-lift)+strideSway*.012+.009*down*side*sin(step-2.3*k);
    if(rush){
      // Carry the trunk off the ground. The root reacts to the stride
      // while the lower curl follows later, keeping clear of the toes.
      const delay=step-2.88*k-.33;
      joint.rotation.z+=rush*(.081*k*k+.015*sin(delay)+.019*ease((k-.34)/.42));
      joint.rotation.x+=rush*.017*cos(delay-.63);
    }
    if(sniff>0){
      // Curl the last few centimetres into the breeze. Lead slightly
      // with the root on the way up and let the tip follow it down.
      const drift=.073*sin(2.87*u-3.6*k+seed)*k**4;
      const weight=sniff+.528*sniff*(1-sniff)*(.54-k)*cos(PI*2*(p-.34));
      joint.rotation.z+=weight*(f.scent[i]+drift-joint.rotation.z);
      joint.rotation.x+=weight*.039*k*sin(2.03*u-3*k);
    }
  });
  const fingers=.53*grasp-sniff*(.177+.083*sin(6.24*u));
  pinch[0].rotation.z=fingers;pinch[1].rotation.z=-fingers;
  mouth.rotation.z=-.135*lift-.023*(1+sin(u*5.7))-.061*sniff;
  for(let i=0;i<2;i++){
    const s=i?1:-1;
    // Flex and hold between flaps. Left and right have separate lag.
    const lag=u+i*.239+.227*sin(seed*31.+i),beat=lag*1.42+1.03*cos(lag*.86)+.245*sin(seed*.77+i);
    // Sample successive parts of the same beat. The rolled edge
    // straightens first. The thinner lower margin keeps moving after
    // the hinge has reversed. The delayed poses also work on a seek.
    const {hinge,fold,fringe,lobe,outer,corner}=f.fans[i];
    const flap=max(0,cos(beat))**3,tip=max(0,cos(beat-.285))**3;
    const tail=max(0,cos(beat-.561))**3,hem=max(0,cos(beat-.877))**3;
    const rest=-.21+.351*flap+.131*sniff+.051*sin(lag*.79)+.022*strideSway+.049*sin(seed*2.69+i*2.11);
    const limit=-.19-.856*s*head.rotation.y;
    // Blend the shoulder limit into the free swing over a few degrees.
    const angle=.5*(rest+limit+sqrt((rest-limit)**2+.0044));
    const sweep=tip-flap,wave=tail-tip,trail=hem-tail;
    hinge.rotation.y=s*angle;
    hinge.rotation.x=s*(.051*sin(lag*2.1)+.031*strideSway+.068*(1-flap));
    fold.rotation.y=s*(-.078+.331*sweep+.049*cos(lag*1.872)+.021*strideSway);
    fold.rotation.x=s*(.04*sin(lag*2.27)+.049*tip);
    outer.rotation.set(s*(.046*sin(lag*2.27-.51)+.076*tail),
      s*(-.064+.342*wave+.048*cos(lag*1.872-.52)),.044*sin(lag*1.728+.37));
    const trailing=.229*wave+.153*sweep+.041*cos(lag*2.01-.72)-.038*strideSway+.051*rush*cos(step-1.64);
    const flutter=.274*trail+.18*wave+.045*cos(lag*1.86-.92)-.039*strideSway;
    lobe.rotation.set(-s*trailing,s*(.061*sweep+.035*sin(lag*1.62)),.56*trailing);
    fringe.rotation.set(-s*(.89*trailing+.12*trail),s*(-.033+.125*wave+.035*sin(lag*1.62)+.113*rush*sin(step-1.4)),.627*trailing);
    corner.rotation.set(-s*.81*flutter,s*(-.028+.13*trail+.035*sin(lag*1.62)),.699*flutter);
    if(rush){
      // A soft rim trails the cartilage at the root as the weight shifts.
      const beat=step-.34-.17*s+.08*sin(seed);
      hinge.rotation.y+=s*rush*(.074+.072*sin(beat));
      hinge.rotation.x+=s*rush*.066*cos(beat-.24);
      fold.rotation.y+=s*rush*(.108*sin(beat-.91)-.068);
      fold.rotation.x+=s*rush*.073*cos(beat-1.13);
    }
    f.eyes[i].scale.y=1-.863*ease((cos(1.193*u+.469*sin(.817*u))-.977)/.021);
  }
}

// Avoid the advancing toe, including when a glance or coil brings the
// tip toward a foreleg. Work within the animal, before world transforms.
const where=new T.Vector3(),link=new T.Vector3(),turn=new T.Quaternion();
const rounded=x=>.5*(x+sqrt(x*x+.000157));
export function trunkRoom(body,head,joints,legs,stride){
  if(stride<.001)return;
  turn.copy(body.quaternion);
  where.copy(head.position).applyQuaternion(turn).add(body.position);
  turn.multiply(head.quaternion);
  let lift=0;
  for(let k=0;k<joints.length;k++){
    const muscle=joints[k];
    where.add(link.copy(muscle.position).applyQuaternion(turn));
    turn.multiply(muscle.quaternion);
    if(k<6||where.y>1.458)continue;
    const radius=.093+.063*unit(where.y);
    for(const leg of legs)if(leg.fore){
      const retreat=1.-.76*ease((where.y-.16)/1.37);
      const dz=where.z-(leg.restZ+(leg.frontZ-leg.restZ)*retreat);
      const influence=ease((.511-abs(dz))/.206);
      if(!influence)continue;
      const toe=leg.restX+(leg.frontX-leg.restX)*retreat;
      const side=sqrt(rounded(.316**2-dz*dz));
      const space=rounded(toe+.122+side+radius-where.x);
      const advance=space*influence*ease((1.458-where.y)/.392)/max(.379,1.72-where.y);
      lift+=advance**6;
    }
  }
  // Share a small correction between five roots of the pendulum.
  const arc=.416*Math.tanh(2.832*lift**(1/6))*ease(stride/.42);
  joints[1].rotation.z+=arc*.08;joints[2].rotation.z+=arc*.177;
  joints[3].rotation.z+=arc*.298;joints[4].rotation.z+=arc*.271;
  joints[5].rotation.z+=arc*.174;
}
