import {shadeAnimal} from './animal-skin.js';
// Local +X runs from tail to muzzle. Like the opening wildlife, these use
// bind-space coat coordinates so wrinkles and hair stay on the moving skin.
import * as T from 'three';
import {spottedHyena,roughCoat} from './hyena.js';
import {familyGesture} from './family-gesture.js';
import {elephantPose,elephantLeg,heavyLeg,trunkRoom} from './heavy.js';
import {throughCrown} from './forest-light.js';
import {washColour,washLight} from './river-hide.js';
import {hippo} from './river-horse.js';
import {elephant,barrel,switchTail,swat,nails} from './elephant-form.js';
import {hideMethods,hideColour,hideLight,hideHalo} from './elephant-hide.js';
import {weather} from './conditions.js';
import {brush,flickTail,catLegs,catBack,catLeg,flexSpine} from './feline.js';
import {felineFace,animateFace,facialPlanes} from './cat-head.js';
import {scans} from './surfaces.js';
import {lionPelage} from './cat-pelage.js';
import {furMarkings,cornea,glint,rosettes} from './cat-coat.js';
import {animalShape} from './animal-shapes.js';
import {muscle} from './mantle.js';
import {furLayer} from './short-fur.js';
import {Form,coatSheen} from './wildlife.js';

const {PI,sin,cos,max}=Math, tau=PI*2;
const {lerp}=T.MathUtils;
const dark=0x231c18;
const hide=0x837c72, seal=0x625852, fur=0xac8056;

export function hideMaterial(species,cub=false,male=false){
  if(species==='Spotted hyena')return roughCoat();
  const mat=new T.MeshStandardMaterial({
    roughness:species==='Hippo'?.53:.87,vertexColors:true,side:T.DoubleSide
  });
  const spotted=species==='Leopard',cat=spotted||species==='Lion';
  const wet={value:0},film={value:0},wildTime={value:0};
  if(cat)mat.userData.eyeLine=new T.Vector3();
  mat.onBeforeRender=()=>{wildTime.value=mat.userData.time??0;wet.value=weather.rain?1:0;film.value=mat.userData.soaked||0};
  mat.customProgramCacheKey=()=>species+' skin2';
  mat.onBeforeCompile=s=>{
    s.vertexShader='attribute vec3 zone; varying float juvenile; varying vec3 bindCoord, region;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      bindCoord=position;
      region=zone;
      juvenile=${spotted?'0.':'1.-smoothstep(.703,.852,length(modelMatrix[0].xyz))'};
    `);
    if(species==='Lion'){
      // Time comes from the safari clock so seeking to a frame also
      // restores the wind. The underlying mane and the roots are fixed.
      s.vertexShader='uniform float wildTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        if(zone.x>5.&&zone.x<5.5){
          float curl=sin(wildTime*4.6+position.y*11.+position.x*7.);
          float gust=sin(wildTime*2.49+position.z*5.+position.y*4.);
          transformed+=4.*(zone.x-5.)*vec3(-.004*gust,.0026*curl,.007*gust+.0031*curl);
        }`);
    }
    if(cat)s.vertexShader='attribute vec3 coatPoint;\n'+s.vertexShader.replace('bindCoord=position;', 'bindCoord=coatPoint;');
    s.fragmentShader=`
      varying vec3 bindCoord, region;
      varying float juvenile;
      float speckle(vec2 a){
        vec3 p=fract(a.xyx*vec3(.1031,.11369,.13787));
        p+=dot(p,p.yzx+19.19);
        return fract((p.x+p.y)*p.z);
      }
      float noiseHide(vec2 v){
        vec2 a=floor(v),f=fract(v);
        f=f*f*(3.-2.*f);
        return mix(mix(speckle(a),speckle(a+vec2(1.,0.)),f.x),
                   mix(speckle(a+vec2(0.,1.)),speckle(a+1.),f.x),f.y);
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
       #include <color_fragment>
       vec3 p=bindCoord;
       vec2 uv=p.xy+vec2(.41,.23)*abs(p.z)+region.y;
       float grain=noiseHide(uv*164.)-.5;
       float mottled=noiseHide(uv*3.)-.5;
       float mask=noiseHide(uv*26.);
       float wrinkle=0.;
       if(region.x>-.5){
          diffuseColor.rgb*=1.+${species==='Elephant'?'.083*grain*(1.-smoothstep(.004,.014,length(fwidth(p))))+.156*mottled+.079*(mask-.5)':'.26*grain+.21*mottled+.13*(mask-.5)'};
          ${species==='Elephant'?`
           ${hideColour}
          `:cat?`
           ${furMarkings}
           ${spotted?rosettes:''}
           ${lionPelage}
          `:''}
       }
       ${species==='Elephant'?`
         if(region.x< -4.5){
           // Split grain and irregularly weathered ivory at the root.
           float wear=noiseHide(vec2(hideUv.x*6.7,hideUv.y*48.));
           float stain=(1.-smoothstep(.164,.66,hideUv.x+.148*(wear-.51)));
           diffuseColor.rgb*=1.+.195*grain+.297*(wear-.5)-stain*vec3(.097,.162,.23);
           diffuseColor.rgb*=vec3(1.036,1.064,1.074)-.198*smoothstep(.71,.79,mask);
         }`:''}
       ${species==='Hippo'?washColour:''}
       ${cat?cornea:''}
       diffuseColor.rgb*=abs(region.z);
    `);
    if(species==='Elephant'){
      s.uniforms.shower=wet;
      s.uniforms.leather={value:scans.hide};
      s.uniforms.portraitHide={value:scans.matriarch};
      s.uniforms.bridgeHide={value:scans.bridge};
      s.uniforms.flankHide={value:scans.flank};
      s.uniforms.dustPlate={value:scans.silt};
      s.vertexShader='varying vec2 hideUv;\n'+s.vertexShader.replace('bindCoord=position;', 'bindCoord=position; hideUv=uv;');
      s.fragmentShader=s.fragmentShader.replace('void main() {','uniform float shower;\n'+hideMethods+'\nvoid main() {')
        .replace('#include <normal_fragment_maps>',hideLight)
        .replace('#include <opaque_fragment>',hideHalo)
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=region.x< -4.5?.595:mix(roughnessFactor,.554,shower);');
    }
    if(species==='Hippo'){
      s.uniforms.hippoHide={value:scans.hippo};
      s.uniforms.waterFilm=film;
      s.uniforms.rainFilm=wet;
      s.fragmentShader='uniform sampler2D hippoHide;\nuniform float waterFilm,rainFilm;\n'+s.fragmentShader
       .replace('#include <normal_fragment_maps>',hideLight)
       .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=region.x< -4.5?.235:mix(.79,.302+.119*(patches-.46)+.027*(east-.5),sheen);')
       .replace('#include <opaque_fragment>',washLight);
    }
    if(cat){
      if(spotted){
        s.uniforms.rosetteMap={value:scans.rosettes};
        s.fragmentShader='#define PANTHER\nuniform sampler2D rosetteMap;\n'+s.fragmentShader;
      }
      if(!spotted){
        s.uniforms.pelt={value:cub?scans.spots:scans.pelt};
        s.uniforms.cubCoat={value:cub?1:0};
        s.fragmentShader='uniform sampler2D pelt;\nuniform float cubCoat;\n'+s.fragmentShader;
      }
      s.uniforms.wildTime=wildTime;
      s.uniforms.eyeLine={value:mat.userData.eyeLine};
      s.uniforms.maleLion={value:male?1:0};
      s.uniforms.portrait={value:spotted?scans.panther:cub?scans.cub:male?scans.lion:scans.lioness};
      s.fragmentShader='uniform float wildTime,maleLion;\nuniform vec3 eyeLine;\nuniform sampler2D portrait;\n'+s.fragmentShader;
    }
    if(cat){
      // A whisker or a folded ear can occupy a single multisample.
      // Interpolate at the covered sample, not outside the strand.
      for(const stage of ['vertex','fragment']){
        const key=stage+'Shader';
        for(const field of ['color','normal']){
          const name=field+'_pars_'+stage;
          s[key]=s[key].replace('#include <'+name+'>',T.ShaderChunk[name].replaceAll('varying ','centroid varying '));
        }
        s[key]=s[key].replace('varying vec3 bindCoord, region;', 'centroid varying vec3 bindCoord, region;');
      }
      s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', 'if(region.z>=0.)normal *= faceDirection;'));
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',glint+
        coatSheen.replace('scatter*vec3(.29,.26,.228)','scatter*vec3(.204,.174,.142)*smoothstep(-5.5,-3.,region.x)'));
    }
    shadeAnimal(s);
  };
  return spotted?throughCrown(mat):mat;
}

const profiles={
  // A fuller forequarter, the soft low line of the belly, a much
  // narrower loin and the round top of the hip below the shoulder.
  Lion:[[-.812,.731,.016,.019],[-.784,.736,.102,.085],[-.727,.744,.171,.141],
    [-.622,.751,.204,.168],[-.506,.756,.204,.173],[-.399,.756,.191,.158],
    [-.324,.749,.19,.151],[-.197,.724,.219,.177],[-.032,.696,.241,.191],
    [.105,.692,.249,.199],[.22,.705,.251,.198],[.344,.714,.255,.181],
    [.438,.724,.239,.167],[.522,.744,.197,.144],[.596,.748,.135,.113],[.644,.775,.013,.016]],
  Leopard:[[-.773,.729,.019,.022],[-.724,.728,.132,.119],[-.637,.731,.187,.173],[-.537,.746,.201,.187],[-.351,.75,.181,.16],[-.169,.723,.19,.17],[.059,.694,.226,.184],[.237,.704,.249,.195],[.417,.743,.254,.183],[.531,.737,.217,.155],[.633,.763,.115,.131],[.692,.814,.008,.016]],
  Hippo:[[-1.514,.917,.01,.011],[-1.474,.911,.233,.244],[-1.394,.907,.387,.363],[-1.166,.908,.521,.49],
    [-.881,.909,.575,.56],[-.483,.913,.616,.651],[-.127,.895,.645,.684],[.292,.924,.614,.652],
    [.578,.933,.578,.568],[.709,.948,.518,.506],[.805,.968,.436,.418],[.923,.948,.193,.24],[.937,.95,.026,.022]]
};

function legs(m,b,E,c){
  const legs=[];
  for(const s of [-1,1])for(const fore of [true,false]){
    const {restX:x,restZ:z}=E?elephantLeg(fore,s):{restX:fore?.662:-.987,restZ:s*.325};
    const knee=E?.846:.323;
    const hip=m.bone(fore?'shoulder':'hip',b.body,[x,E?1.944:.876,z]);
    const shin=m.bone('carpus',hip,[x,knee,z]);
    const rings=E?[[.028,2.68,.048],[0,2.226,.318],[-.035,1.861,.388],[-.036,1.58,.37],
      [fore?-.055:.048,1.231,.302],[fore?-.048:.022,1.004,.266],[.005,.84,.241],
      [.009,.727,.238],[-.003,.557,.216],[.003,.389,.211],[.026,.218,.231],
      [.041,.12,.268],[.063,.058,.276],[.058,.006,.251],[.05,-.002,.01]]
      :[[0,1.216,.036],[.003,.971,.224],[fore?.03:0,.678,.258],[fore?-.001:-.023,.476,.21],
        [0,.391,.183],[.012,.27,.153],[.024,.168,.162],[.043,.101,.171],[.043,.051,.164],[.042,.014,.102],[.034,.007,.011]];
    const layer=m.pos.length/3;
    muscle(m,E?'Elephant':'Hippo',rings.map(([k,y,r])=>[x+k,y,z,r*(E?.862+.138*T.MathUtils.smoothstep(y,1.23,2.21):1),r*(E?.836+.082*T.MathUtils.smoothstep(y,.96,2.03):.88),T.MathUtils.smoothstep(knee+.18-y,0,.36)]),shin,1,c,-PI/2,E?21:13,2,hip);
    m.join(layer,b.body,E?1.26:.51,E?2.19:1.01);
    const ankle=E?.198:.139;
    const foot=m.bone('pad',shin,[x,ankle,z]);
    for(let i=layer;i<m.pos.length/3;i++){
      const w=T.MathUtils.smoothstep(ankle*2.05-m.pos[3*i+1],0,ankle*1.39);
      m.joints[4*i+3]=foot.slot;
      for(let j=0;j<3;j++)m.weights[4*i+j]*=1-w;
      m.weights[4*i+3]=w;
    }
    if(E)nails(m,foot,x,z,fore);
    else for(let j=-1.5;j<=1.5;j++){
        const a=j*.583;
        m.oval(foot,0x544339,x+.03+.133*cos(a),.069,z+.121*sin(a),.087,.066,.051,-.2);
        m.oval(foot,0x735f51,x+.087+.139*cos(a),.045,z+.126*sin(a),.025,.031,.038,-.22);
    }
    legs.push({s,hip,shin,fore,front:fore,side:s,padded:true,thigh:hip,foot,ankle,restX:x,restZ:z,restY:hip.position.y});
  }
  return legs;
}

function familyShape(species,seed,mat,variant,cub){
  const E=species==='Elephant',spotted=species==='Leopard',L=spotted||species==='Lion',m=new Form(seed);
  const c=E?hide:spotted?0xc08b4c:L?fur:seal;
  const body=m.bone('spine',null,[0,0,0]);
  const spine=L?catBack(m,body,profiles[species],c,spotted):null;
  const head=m.bone('head',spine?.chest??body,E?[1.314,2.382,0]:L?[.532,.813,0]:[.86,.94,0]);
  const headRest=head.position.x;
  const p=profiles[species];
  if(E){m.uv=[];barrel(m,body,c,variant)}
  else if(!L)muscle(m,'Hippo',p.map(([x,y,h,w])=>[x,y,0,h,w]),body,0,c,0,20,3);
  const f=E?elephant(m,{body,head},variant,c):L?felineFace(m,{body:spine.chest,head},variant&&!spotted,c,spotted):hippo(m,{body,head},c);
  const joints=L?catLegs(m,body,spine,c):legs(m,{body},E,c);
  const [x,y]=E?[-1.763+(variant?.047:0),2.285]:L?[-.697,.776]:[-1.394,1.14];
  const chain=L?brush(m,spine.hips,c,dark,spotted):E?switchTail(m,body,variant):null;
  const tail=chain?chain[0]:m.bone('tail',body,[x,y,0]);
  const d=E?1.811:L?.752:.405;
  const path=[[x,y,0,.04,.035],[x-.064,y-.119,0,.028,.026],[x-.106,y-.38*d,0,.023,.022],[x-.139,y-.65*d,0,.021,.018],[x-.178,y-.83*d,0,.017,.017],[x-.169,y-d,0,.011,.009]];
  if(!chain)m.sweep(path,tail,1,c,-PI/2,8,3);
  const mesh=m.finish(mat);
  if(L)facialPlanes(mesh,spotted,variant&&!spotted,cub,spine);
  mesh.name=species;
  const mark=new T.Object3D();mark.position.set(0,E?2:L?.736:1.09,0);body.add(mark);
  return {mesh,mark,links:{body,head,headRest,f,spine,joints,chain,tail}};
}

export const earProfile=seed=>Math.abs(Math.floor(seed*2.57))%4;
export function newMammal(species,seed,mat,variant,cub=false){
  if(species==='Spotted hyena')return spottedHyena(seed,mat);
  const E=species==='Elephant',spotted=species==='Leopard',L=spotted||species==='Lion';
  // Several ear profiles per age class give individuals different nicks,
  // folds and proportions, even within a single tightly grouped family.
  const profile=E?earProfile(seed):0;
  const {mesh,mark,body,head,headRest,f,spine,joints,chain,tail}=
    animalShape(species+(cub?'-cub':variant?'-youngOrMale':'')+profile,
      ()=>familyShape(species,1.1+profile*3.22,mat,variant,cub),mat,seed);
  return {mesh,head,mark,trunk:E?f.joints:null,fur:L?furLayer(mesh,spotted,variant,cub):null,individual(value){seed=value},pose(t,graze,stride,step,look,run=0,stalk=0,state={},height){
    const a=t*.93+seed;
    const rest=L?(state.rest||0):0;
    const yawn=f.jaw&&!L&&!E?Math.pow(max(0,cos(.174*a+.61*sin(.14*a))),44)*(1-stride)*(1-max(0,state.inWater||0)):0;
    body.scale.z=1+.011*sin(2.07*a);
    head.rotation.y=.074*sin(.77*a)+look*(L?.89:.36);
    head.rotation.z=(L?-.45:E?-.06:-.178)*graze+.021*sin(a*2.19)+.213*yawn;
    head.rotation.x=.036*cos(a*1.49);
    if(f.jaw)f.jaw.rotation.z=-.668*yawn;
    for(let i=0;i<f.ears.length;i++)f.ears[i].rotation.y=(i===0?-1:1)*(
      E?-.19-.22*cos(a*2.46):.28*sin(a*1.78+i)*cos(16.*a)*max(0,sin(a*.86))**5);
    tail.rotation.x=.21*sin(2.1*a);
    tail.rotation.z=-.096+.07*cos(a*1.46);
    let settling=0;
    if(L){
      // A stalking cat sinks at the elbows and hocks. In pursuit the
      // long back gathers the hind feet underneath, then extends again.
      mat.userData.time=t;
      let asleep=animateFace(f,a,state,run,stalk,rest);
      if(state.invitation){
        const {pair:{tap,ask,listen,mew,greet,nudge,watch,bow},sleep,wake}=state.invitation;
        // The cub looks down at the resting mother. Her eyes find
        // the cub just ahead of her chin lifting from her forepaws.
        const elevation=cub?-.82-2.93*watch+1.96*greet:4.42-2.58*wake-2.43*bow;
        mat.userData.eyeLine?.set(1.52+2.12*greet+.69*watch,elevation,.96);
        asleep=1-wake;
        f.blink.scale.y=Math.max(.071,(1-.93*sleep)*(1-.21*greet));
        f.blink.position.y=.199-.00255*(1-f.blink.scale.y);
        f.ears[0].rotation.y+=cub?.39*ask+.17*mew:.82*listen;
        f.ears[1].rotation.y-=cub?.32*tap+.37*nudge:.35*listen+.18*nudge;
        f.mandible.rotation.z=cub?-.009-.231*mew:-.009-.056*listen;
      }
      if(state.rising){
        const {lift,listen,wake,blink,attention,first}=state.rising;
        // The eyes pick up the sound first, then settle on the track.
        mat.userData.eyeLine?.set(1.2*attention+.84*listen,1.42*attention-1.96*first,.91);
        asleep=1-lift;
        f.blink.scale.y=.074+.926*wake*(1-blink);
        f.blink.position.y=.199-.00255*(1-f.blink.scale.y);
        f.ears[0].rotation.y+=.723*listen;
        f.ears[1].rotation.y-=.27*listen;
      }
      settling=asleep;
      flexSpine(spine,step,stride,run,rest,stalk,cub);
      if(!spotted){
        // Slightly longer release of the rib cage than the intake.
        const breath=sin(1.43*a+.19*sin(.66*a));
        spine.chest.scale.z=1+rest*.022*(breath+.19*breath**2);
      }
      body.position.y=-.121*stalk+run*(.044*cos(2*step+1.55)-.041)+stride*(.014*cos(2*step)-.023);
      body.position.z=.013*stride*sin(step)*(1-run);
      body.rotation.z=-.049*stalk-.127*run*cos(step-.78);
      head.rotation.z-=.81*spine.chest.rotation.z;
      head.rotation.z-=.103+.125*run+.196*stalk+stride*.024*cos(step);
      if(!spotted){
        // Hold a nearly level gaze while the shoulder blades rise
        // and fall, then sink down behind them to stalk.
        const stretch=(.062*stride+.033*run+.039*stalk)*(1-rest);
        head.position.y=.101-stretch-.012*stride*sin(2*step);
        head.rotation.z+=.313*stretch-.027*stride;
      }
      if(state.crouch){
        // Let the chest settle between the forelegs. Keep the eyes
        // on the herd. The paw solver below compensates at the elbow.
        body.position.y-=.092*state.crouch;
        body.rotation.z-=.059*state.crouch;
        head.rotation.z+=.083*state.crouch;
      }
      head.rotation.z-=.65*body.rotation.z;
      // A cat beds down with its paws extended and the hocks underneath.
      body.position.y-=rest*((spotted?.445:cub?.371:.422)+(spotted?.005:.0027)*cos(a*1.64));
      body.rotation.z-=rest*.032;
      head.rotation.z+=rest*(.16-.32*max(0,sin(a*.235))**3);
      if(!spotted){
        // A short ear-led glance interrupts longer periods of stillness.
        const listen=Math.max(0,cos(.758*a+.4*sin(.369*a)))**5;
        const idle=(1-run)*(1-stalk)*(1-(state.lock||0))*(1-(state.nuzzle||0))*(1-.62*stride);
        head.rotation.y+=idle*listen*(.248*sin(.94*a+seed)+.073*cos(2.64*a));
        head.rotation.z+=idle*(.047*listen-.021*cos(.65*a));
        head.rotation.x+=idle*(.053*listen*sin(1.36*a));
      }
      if(state.lock){
        body.position.y+=.19*state.recoil-.12*state.lock;
        body.rotation.z+=.29*state.recoil-.064*state.lock;
        head.rotation.z+=.067*state.lock;
      }
      if(state.turnToCub)head.rotation.y+=state.turnToCub;
      if(state.nuzzle){
        // Bring the smaller muzzle level with the reclining adult.
        head.rotation.z+=state.nuzzle*((state.young?-.23+.103*rest:.041)+.062*sin(3.5*a));
        head.rotation.y+=.103*state.nuzzle*cos(3.9*a);
        head.rotation.x+=.126*state.nuzzle*sin(3.2*a);
      }
      head.position.x=headRest+(state.young?(cub?-.046:.046):0);
      if(state.young){
        head.scale.set(cub?1.106:.962,cub?1.216:1.17,cub?1.248:1.168);
        // Preserve nose clearance when a resting cub rolls its head.
        head.rotation.z=max(head.rotation.z,-.349+.036*rest);
      }else if(spotted){
        head.scale.set(.93,.932,.973);
        head.rotation.y-=.89*look*2;
        const notice=state.nearMotor||0;
        const ease=rest*(1-(state.alert||0))*(1-.96*notice);
        const nod=.5+.5*cos(.337*a);
        head.rotation.z+=.116*notice+.15*(state.alert||0)-.38*(state.tilt||0)-ease*(.294+.191*nod);
        head.rotation.x+=ease*(.044+.112*nod)*sin(.507*a);
        // The hindquarters drape over the fork. Rest the pelvis
        // on the bark before relaxing the shoulder between the arms.
        const supported=state.perch?rest**1.67:0;
        spine.hips.position.y-=.129*supported;
        // Sink into the bough while the wrist hangs below it.
        // As the forelegs take weight the chin lifts first.
        spine.chest.position.y-=.022*supported;
        head.position.y=.101-.056*supported*(1-.44*(state.listen||0));
        spine.hips.rotation.z-=.015*supported;
        body.position.y+=.024*supported-.028*rest;
        body.position.y-=.081*(state.land||0)+.065*(state.tension||0);
        body.rotation.z-=.075*(state.land||0);
        if(state.landing){
          // Pivot on the planted forepaws as the hocks settle behind.
          const h=state.landing.lift;
          body.rotation.z-=.228*h;
          body.position.y+=.102*h;
          head.rotation.z+=.084*h;
        }
      }else head.scale.setScalar(variant?.948:1);
      if(!spotted){
        const high=rest*(1-asleep)*(1-(state.nuzzle||0))*(1-(state.young?.67:0));
        head.position.x-=.046*high;
        head.position.y+=.031*high;
        head.rotation.z-=.04*high;
      }
      if(state.invitation){
        const {pair:{tap,ask,arc,greet,mew,bow,handover,nudge,watch},fold}=state.invitation;
        if(cub){
          // Rock back over the haunches before bending the elbows.
          body.rotation.z+=.017*ask-.065*tap+.23*fold;
          body.position.y-=.104*fold;
          body.position.z-=.049*(ask+tap);
          // Brace on the planted paw and lift the near shoulder first.
          // Let the elbow clear the ribs on the way back down.
          const brace=.038*tap+.031*ask+.023*arc;
          spine.chest.position.y+=brace;
          spine.blades[1].position.y+=.042*(tap+ask);
          spine.blades[1].position.x+=.044*(tap+ask)-.062*arc;
          head.position.y-=.83*brace;
          const bowing=bow*(1-handover);
          head.rotation.y=.106*ask-.086*greet-.174*watch+.039*sin(1.8*a)-.092*(1-greet);
          head.rotation.z=-.165-.195*watch-.083*tap-.046*ask+.18*mew-.36*bowing-.23*fold+.028*sin(2.21*a)+.077*nudge+.037*arc;
          head.rotation.x=.126*tap-.14*greet-.077*nudge;
          head.position.x+=.036*tap+.061*ask-.014*greet+.044*nudge;
        }else{
          const {wake}=state.invitation;
          head.rotation.y=.241-.198*greet+.015*sin(1.5*a);
          head.rotation.z=.023+.126*wake+.095*bow+.012*sin(2.8*a)+.029*nudge;
          head.rotation.x=.137*greet+.065*nudge;
          head.position.x+=.034*greet;
          head.position.y-=.023*wake;
        }
      }
      if(state.rising){
        const {attention,first}=state.rising;
        const tuck=rest*(1-rest);
        body.rotation.z+=.32*tuck;
        head.rotation.y=lerp(.36+.178*attention+.107*state.rising.lift*attention*rest,head.rotation.y*.48,first*(1-attention));
        head.rotation.z=lerp(.049-.56*tuck,head.rotation.z,first);
        head.rotation.x+=.032*attention;
        head.rotation.z-=.042*attention+.024*first;
      }
      if(!spotted&&asleep>0){
        // The chin settles over one foreleg. An alert, a nudge from a
        // cub, or starting to stand releases the whole pose together.
        const side=sin(seed*16.377)<0?-1:1;
        // The forepaws are staggered. The nearer wrist sits a little
        // higher. A cub's more rounded jaw needs its own reach.
        const shift=(cub?.159-.016*side:.106-.013*side)*asleep;
        head.position.x+=.053*asleep;
        head.position.y-=shift;
        head.position.z=side*.071*asleep;
        head.rotation.x=lerp(head.rotation.x,.262*side,asleep);
        head.rotation.y=lerp(head.rotation.y,-.162*side,asleep);
        head.rotation.z=lerp(head.rotation.z,-.298+.006*sin(1.73*a),asleep);
      }else head.position.z=0;
      flickTail(chain,body,spine.hips,a,step,stride,run,stalk,state);
    }
    const track=E?state.track:null;
    const effort=track?.turn?max(.71*track.weight,stride):stride;
    const ground=height&&track?{c:cos(mesh.rotation.y),s:sin(mesh.rotation.y),cp:cos(mesh.rotation.z),
      sp:sin(mesh.rotation.z),at:mesh.position,size:mesh.scale.x,height}:null;
    if(E){
      const rush=state.rush||0;
      elephantPose({body,head},f,step,effort,graze,t,seed,variant,rush,track?.gait,state.reunion,track);
      if(state.reunion)familyGesture(state.reunion,head,f);
      swat(chain,t,seed,step,effort,variant,rush);
    }
    if(!E&&!L){
      mat.userData.soaked=state.inWater||0;
      // Time comes from the encounter clock. The second eye follows
      // a fraction later, also when seeking back through a surfacing.
      for(let i=0;i<2;i++){
        const blink=cos(1.169*a+.337*sin(1.96*a)-.032*i);
        const wet=state.surfacing?.reach??0;
        f.eyes[i].scale.y=1-.89*max(wet,T.MathUtils.smoothstep(blink,.987,.9997));
      }
      body.position.z=.048*sin(step-.11)*stride;
      body.position.y=.013*(cos(step*2)-1)*stride;
      body.rotation.z=.018*sin(step*2)*stride;
      head.rotation.z+=.02*stride*sin(step*2+.7)-.077*(1-(state.inWater||0));
      if(state.inWater){
        const {gesture=0,tilt=0,ear=0,reach=0}=state.surfacing||{};
        body.rotation.z+=state.inWater*tilt;
        head.rotation.z+=state.inWater*(.143-.17*tilt+.031*sin(.71*a)+.137*gesture+.113*reach);
        head.rotation.y+=state.inWater*.067*sin(a*.513);
        f.jaw.rotation.z-=.202*gesture;
        f.ears[0].rotation.x=.54*sin(24.8*t)*ear;
        f.ears[1].rotation.x=-.47*sin(23.4*t+.28)*ear;
        f.ears[0].rotation.z=.26*sin(24.8*t-1.33)*ear;
        f.ears[1].rotation.z=.28*sin(23.4*t-1.21)*ear;
      }else for(const ear of f.ears)ear.rotation.x=ear.rotation.z=0;
    }
    for(const leg of joints){
      if(!L){
        heavyLeg(leg,body,step,effort,E,seed,track,ground);
        continue;
      }
      catLeg(leg,body,spine,step,stride,run,stalk,state,seed);
    }
    if(E)trunkRoom(body,head,f.joints,joints,track?1:stride);
    if(L)return settling;
  }};
}
