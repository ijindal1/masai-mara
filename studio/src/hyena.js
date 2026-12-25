// Spotted hyena. Metres in bind pose. Long forelimbs, considerably lower
// hip, blunt muzzle, rounded pinnae, dark tail brush and coarse nuchal hair.
import * as T from 'three';
import {Form,coatSheen} from './wildlife.js';
import {hyenaCycle} from './clans.js';
import {weather} from './conditions.js';
const {PI,sin,cos,min,max,hypot,atan2,acos,abs,floor}=Math,tau=PI*2;
const {clamp,lerp}=T.MathUtils;
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const colour=0xbd9e75,umber=0x422e23,ink=0x241c19;
const freckles=`
  // Bent, uneven spots locked in rest coordinates.
  vec3 p=bindCoord;
  vec2 uv=p.xy+vec2(.16,.53)*abs(p.z)+region.y;
  uv.x+=p.z*.49;
  uv.y+=.053*sin(6.*p.x+.107*region.y);
  float stripe=noiseHide((uv+vec2(uv.y*.52,0.))*vec2(510.,138.));
  float shade=noiseHide(uv*5.6);
  float spots=0.;
  vec2 hair=uv*vec2(10.1,10.92)+.31*(noiseHide(uv*22.)-.5)+.14*(stripe-.5);
  vec2 at=floor(hair);
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    vec2 cell=at+vec2(float(i),float(j));
    vec2 centre=cell+.16+.68*vec2(speckle(cell+3.),speckle(cell*11.6));
    float rad=.172+.207*speckle(cell-.411);
    float d=length(hair-centre);
    float edge=.068+min(.27,length(fwidth(hair))*.39);
    spots=max(spots,(1.-smoothstep(rad-edge,rad+edge,d))*smoothstep(.09,.24,speckle(cell+4.18)));
  }
  if(region.x>-.5&&region.x<2.5){
    float haunch=smoothstep(.09,.32,p.y)*(1.-smoothstep(.36,.632,p.x));
    float soot=(1.-smoothstep(.11,.35,p.y))*.73;
    float collar=smoothstep(.21,.56,p.x)*(1.-smoothstep(.49,.74,p.x));
    diffuseColor.rgb*=mix(vec3(.188,.139,.134),vec3(1.),1.-spots*haunch);
    diffuseColor.rgb*=1.-soot-.19*collar;
    diffuseColor.rgb*=.773+.24*shade+.255*stripe;
    diffuseColor.rgb*=mix(vec3(.59,.54,.5),vec3(1.),1.-smoothstep(.72,.91,p.y));
    if(region.x>1.6){
      float dark=smoothstep(.702,.832,p.x-.034*shade-.01*stripe);
      float lid=length((p.xy-vec2(.742,.737))*vec2(13.1,15.1))-.246*shade-.16*stripe;
      dark=max(dark,(1.-smoothstep(.05,.884,lid))*smoothstep(.044,.106,abs(p.z))*.81);
      float ear=length((p.xy-vec2(.589,.833))*vec2(20.3,14.4));
      dark=max(dark,.52*(1.-smoothstep(.33,1.,ear))*smoothstep(.058,.108,abs(p.z)));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.093,.087,.097),dark);
    }
  }
  diffuseColor.rgb*=region.z;
`;
export function roughCoat(){
  const mat=new T.MeshStandardMaterial({roughness:.91,vertexColors:true,side:T.DoubleSide});
  const wet={value:0};
  mat.onBeforeRender=()=>{wet.value=+weather.rain};
  mat.customProgramCacheKey=()=>'coarse-hyena-1';
  mat.onBeforeCompile=s=>{
    s.uniforms.wetHyena=wet;
    s.vertexShader='attribute vec3 zone; varying vec3 bindCoord,region;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n bindCoord=position;region=zone;');
    s.fragmentShader=`
      uniform float wetHyena;
      varying vec3 bindCoord,region;
      float speckle(vec2 a){
        vec3 p=fract(a.xyx*vec3(.1031,.11369,.13787));p+=dot(p,p.yzx+19.19);
        return fract((p.x+p.y)*p.z);
      }
      float noiseHide(vec2 p){
        vec2 v=floor(p),w=fract(p);w=w*w*(3.-2.*w);
        return mix(mix(speckle(v),speckle(v+vec2(1,0)),w.x),mix(speckle(v+vec2(0,1)),speckle(v+1.),w.x),w.y);
      }
    `+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+freckles)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=region.x>2.7?.189:mix(.897,.69,wetHyena);
      `)
      .replace('#include <opaque_fragment>',`
        if(region.x>2.8)outgoingLight+=vec3(.067,.044,.009)*pow(max(0.,dot(normal,normalize(vViewPosition))),6.);
      `+coatSheen);
  };
  return mat;
}

export const hyenaPhase=(step,trot,fore,side)=>step-tau*((side>0?.5:0)-(fore?0:.22+.28*trot));
export const hyenaSupport=trot=>.617-.147*trot;
function limbs(m,body){
  const joints=[];
  for(const side of [-1,1])for(const fore of [true,false]){
    const z=side*(fore?.087:.093);
    const [x,y,kx,ky,hx,hy,px]=fore?
      [.293,.65,.169,.405,.308,.139,.328]:
      [-.392,.564,-.228,.399,-.45,.225,-.399];
    const hip=m.bone(fore?'shoulder':'pelvis',body,[x,y,z]);
    const elbow=m.bone(fore?'elbow':'knee',hip,[kx,ky,z]);
    const hock=m.bone(fore?'carpus':'hock',elbow,[hx,hy,z]);
    const paw=m.bone('paw',hock,[px,.041,z]);
    const points=fore?
      [[.282,.813,.028],[.299,.718,.102],[.297,.606,.123],[.253,.508,.104],[.18,.421,.069],
       [.189,.354,.052],[.265,.231,.039],[.305,.14,.034],[.313,.093,.031],[.328,.039,.036]]:
      [[-.44,.679,.02],[-.408,.618,.104],[-.387,.541,.132],[-.287,.439,.116],[-.244,.395,.087],
       [-.327,.319,.067],[-.402,.271,.045],[-.447,.23,.038],[-.438,.165,.026],[-.414,.097,.024],[-.397,.039,.031]];
    const at=m.pos.length/3;
    m.sweep(points.map(([a,b,r])=>[a,b,z,r,r*(b>.37?.64:.791)]),hip,1,colour,-PI/2,14,3);
    for(let j=at;j<m.pos.length/3;j++){
      const v=m.pos[3*j+1];
      const w=smooth((ky+.091-v)/.154),a=smooth((hy+.056-v)/.113);
      const top=smooth((v-y+.16)/.298);
      m.joints.splice(j*4,4,hip.slot,elbow.slot,hock.slot,body.slot);
      m.weights.splice(j*4,4,(1-w)*(1-top),w*(1-a)*(1-top),w*a*(1-top),top);
    }
    m.oval(paw,0x65503d,px+.023,.034,z,.059,.033,.042,-.04,10);
    for(let k=0;k<4;k++){
      const v=k-1.5,r=px+.076-abs(v)*.011;
      m.oval(paw,0x564335,r,.022,z+v*.0187,.031,.022,.012,-.112,9);
      m.oval(paw,ink,r+.028,.013,z+v*.0187,.011,.006,.006,-.43,6);
    }
    const angle=b=>atan2(b.position.x,-b.position.y);
    joints.push({hip,elbow,hock,paw,fore,side,x,y,z,px,l1:elbow.position.length(),l2:hock.position.length(),
      l3:paw.position.length(),a1:angle(elbow),a2:angle(hock),a3:angle(paw)});
  }
  return joints;
}
function plant(j,body,step,stride,trot,rest){
  const {hip,elbow,hock,paw,fore,side,x,y,z,px,l1,l2,l3,a1,a2,a3}=j;
  const u=hyenaPhase(step,trot,fore,side)/tau,f=u-floor(u),contact=hyenaSupport(trot);
  const move=clamp((f-contact)/(1-contact),0,1);
  const reach=(contact*.5-f+smooth(move))*stride*tau/hyenaCycle;
  const lift=sin(PI*move)**2*stride;
  const toeX=lerp(px+reach+(1-stride)*side*.041,fore?.602+side*.056:-.286+side*.027,rest);
  const toeY=.041+lift*(fore?.094:.086)*(1+.35*trot);
  const heel=lerp(a3+reach*(fore?.85:1.25)-lift*(fore?1.25:.37),fore?1.169:1.265,rest);
  const endX=toeX-l3*sin(heel),endY=toeY+l3*cos(heel);
  const rc=cos(body.rotation.z),rs=sin(body.rotation.z);
  let sx=x*rc-y*rs+reach*(fore?.27:.145)+(fore?.068:.008)*rest;
  let sy=y*rc+x*rs+body.position.y+.01*stride*cos(tau*u)+rest*(fore?.074:.019);
  let dx=endX-sx,dy=sy-endY,length=hypot(dx,dy);
  if(length>l1+l2-.0025){
    const ratio=(l1+l2-.0025)/length;
    dx*=ratio;dy*=ratio;length*=ratio;
    sx=endX-dx;sy=endY+dy;
  }
  const b=acos(clamp((length*length-l1*l1-l2*l2)/(2*l1*l2),-1,1))*(fore?1:-1);
  const a=atan2(dx,dy)-atan2(l2*sin(b),l1+l2*cos(b));
  hip.position.set(sx*rc+(sy-body.position.y)*rs,-sx*rs+(sy-body.position.y)*rc,z+side*rest*.042);
  hip.rotation.z=a-body.rotation.z-a1;
  elbow.rotation.z=b-a2+a1;
  hock.rotation.z=heel-a3-(a+b)+a2;
  paw.rotation.z=a3-heel-lift*(.41+.21*cos(PI*move));
}

function features(m,body){
  const neck=m.bone('neck',body,[.279,.65,0]);
  const head=m.bone('head',neck,[.581,.697,0]);
  m.sweep([[.167,.602,0,.198,.145,0],[.314,.638,0,.206,.148,.17],[.383,.646,0,.184,.14,.357],
    [.492,.656,0,.159,.135,.784],[.57,.679,0,.12,.117,.935],[.62,.697,0,.072,.07,1]],neck,0,0xc3a882,0,19,3,body);
  m.sweep([[.517,.669,0,.05,.06],[.559,.679,0,.123,.116],[.632,.692,0,.15,.133],
    [.681,.701,0,.147,.128],[.735,.695,0,.119,.109],[.78,.682,0,.092,.086],
    [.813,.666,0,.068,.078],[.878,.653,0,.057,.072],[.913,.65,0,.032,.049],[.918,.648,0,.008,.012]],head,2,0xb3986e,0,24,4);
  const jaw=m.bone('mandible',head,[.678,.61,0]);
  m.oval(jaw,0x362825,.773,.58,0,.119,.052,.076,-.033,16);
  m.oval(jaw,0x1b1414,.826,.602,0,.094,.027,.072,.021,14);
  m.oval(jaw,0x83514c,.822,.609,0,.069,.016,.053,-.033,12);
  m.oval(head,0x241f1f,.899,.686,0,.037,.024,.06,-.09,14,3);
  const ears=[],eyes=[];
  for(const s of [-1,1]){
    m.oval(head,ink,.924,.683,s*.033,.011,.012,.015,.05);
    m.oval(head,0x55402e,.788,.628,s*.058,.106,.04,.033,.007,10);
    m.oval(head,ink,.829,.606,s*.06,.077,.012,.017,-.066,10);
    m.oval(head,0x473325,.727,.738,s*.094,.047,.027,.021,-.352,13,2);
    m.oval(head,0x917250,.703,.776,s*.091,.054,.013,.022,-.29,11,2);
    const b=m.bone('eye',head,[.742,.739,.107*s]);eyes.push(b);
    m.oval(b,0x171310,.742,.74,s*.104,.026,.016,.018,-.202,14,3);
    m.oval(b,0x916432,.752,.739,s*.113,.012,.01,.01,0,12,3);
    m.oval(b,0x120f0c,.757,.74,s*.117,.009,.008,.007,0,11);
    m.oval(b,0xffecce,.763,.744,s*.122,.0025,.002,.002,0,8);
    // A curved, rounded pinna, dark inside, with a pale fur rim.
    const ear=m.bone('auricle',head,[.592,.78,s*.085]);ears.push(ear);
    for(const inner of [false,true]){
      const n=m.pos.length/3;
      m.oval(ear,inner?0x4b372f:0x967858,.581+(inner?.014:0),.841,s*.112,inner?.021:.026,
        inner?.062:.079,inner?.046:.063,.326,17,inner?-1:2);
      for(let j=n;j<m.pos.length/3;j++){
        const dy=m.pos[j*3+1]-.78,dz=m.pos[j*3+2]*s-.112;
        m.pos[j*3]+=.022*(1-(dz/.067)**2)-(inner?.003:0)-dz*.53;
        m.pos[j*3+2]+=s*(dy-.041)*.4;
      }
    }
    for(let i=0;i<24;i++){
      const z=s*(.068+.087*((i*7)%23)/23),y=.782+.027*cos(34*i);
      const x=.612-.51*(abs(z)-.11);
      m.sweep([[x,y,z,.005,.004],[x+.012,y+.033,z+s*.008,.004,.003],
        [x+.005,y+.054+.016*sin(i*15),z+s*.014,.0002,.0002]],ear,-1,i%2?0x89735d:0x9e896f,PI/2,4,1);
    }
    for(let i=0;i<10;i++){
      const a=i*.702;
      m.sweep([[.83-.036*i/10,.633+.014*sin(a),s*.082,.0008,.0008],
        [.817-.038*i/10,.634+.029*sin(a),s*.111,.00057,.00057],
        [.783-.036*i/10,.616+.036*sin(a),s*(.143+.009*cos(a)),.0001,.0001]],head,-1,0x948473,0,4,1);
    }
  }
  return {head,neck,jaw,ears,eyes};
}
export function spottedHyena(seed,mat){
  const m=new Form(seed),body=m.bone('spine',null,[0,0,0]);
  const profile=[[-.598,.511,.034,.053],[-.554,.524,.106,.114],[-.471,.524,.152,.164],[-.331,.51,.172,.163],
    [-.174,.514,.166,.131],[-.028,.531,.192,.161],[.127,.558,.242,.186],[.246,.579,.247,.176],
    [.328,.597,.224,.162],[.389,.611,.177,.153],[.442,.62,.089,.1],[.45,.625,.016,.03]];
  m.sweep(profile.map(([x,y,h,r])=>[x,y,0,h,r]),body,0,colour,0,23,4);
  const {head,neck,jaw,ears,eyes}=features(m,body),legs=limbs(m,body);
  const tail=m.bone('tail',body,[-.538,.564,0]);
  m.sweep([[-.51,.582,0,.027,.036],[-.57,.52,0,.034,.04],[-.588,.425,0,.036,.039],
    [-.611,.328,0,.05,.051],[-.619,.261,0,.018,.018]],tail,1,umber,-PI/2,13,3);
  const noise=i=>.5+.5*sin(211.08*i+seed);
  for(let i=0;i<55;i++){
    const z=.067*(noise(i)-.5),d=(noise(i*7.2)-.5)*.069;
    m.sweep([[-.585+d,.449,z,.012,.015],[-.614+d,.319,z*1.57,.019,.013],
      [-.64+d,.217+.056*noise(i*1.71),z*1.42,.001,.001]],tail,-1,i%2?0x2b211d:0x3a2a22,-PI/2,5,1);
  }
  for(let i=0;i<178;i++){
    const x=.028+.49*noise(i*2.983),y=.816-.121*(1-x*3.28)**2+.02*noise(i*3.8);
    const z=(noise(i+203)-.5)*.088;
    const b=x>.317?neck:body;
    m.sweep([[x,y-.068,z,.015,.016],[x-.043,y+.009,z,.011,.009],
       [x-.082,y+.041*noise(2*i),z,.0004,.0003]],b,-1,i%3?0x826349:0x66503e,-PI/2,4,1);
  }
  const mesh=m.finish(mat);mesh.name='Spotted hyena';
  const mark=new T.Object3D();mark.position.set(0,.548,0);body.add(mark);
  return {mesh,head,mark,pose(t,graze,stride,step,look,run,stalk,state={}){
    const a=t+seed,rest=state.rest||0,trot=state.trot??run;
    const call=state.duration?smooth((state.call+.6)/.57)*smooth((state.duration+.52-state.call)/.52):0;
    const throat=call?call*(.25+.75*max(0,sin(PI*state.call/state.duration))):0;
    const low=clamp(lerp(.713*(state.sniff||0),1,call),0,1)*(1-rest);
    body.rotation.z=-.043*rest-.094*low+.012*cos(step*2+.7)*stride;
    body.position.y=.004*sin(a*1.12)+.011*stride*cos(2*step-1.78)-.305*rest-.032*low;
    for(const j of legs)plant(j,body,step,stride,trot,rest);
    tail.rotation.z=-.34-.09*stride*cos(step-.54)-.99*rest+.087*cos(2.81*a);
    tail.rotation.x=.33*sin(2.64*a+stride*step)*stride+.16*cos(1.472*a);
    neck.rotation.z=-.113-.797*low+.047*sin(2.85*a)*stride+.018*sin(1.28*a)+rest*.031;
    head.rotation.z=-.069+.286*low+.127*throat-.043*stride*sin(2*step)-.072*cos(a*2.02)*rest;
    head.rotation.y=look*(1-.68*low)+.051*cos(a*.65);
    jaw.rotation.z=-.019-.24*throat-.042*stride;
    for(let i=0;i<2;i++){
      ears[i].rotation.y=(i?1:-1)*(.06+.472*max(0,cos(a*1.644+2*i))**5);
      ears[i].rotation.x=(i?1:-1)*(.06+.094*stride*cos(2*step+.338));
      eyes[i].scale.y=1-.92*max(0,cos(a*1.236))**488;
    }
  }};
}
