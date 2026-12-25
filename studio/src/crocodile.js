import * as T from 'three';
import {muscle} from './mantle.js';
import {fitContours,contour} from './skin-detail.js';
import {hideLight} from './elephant-hide.js';
import {Form} from './wildlife.js';

// The thin vertical tail propels the body. The skull, exposed eyes and
// nostrils stay level while the back arches and the limbs trail behind.
export function scaleMaterial(){
  const mat=new T.MeshStandardMaterial({roughness:.377,side:T.DoubleSide,vertexColors:true});
  mat.customProgramCacheKey=()=> 'Crocodile skin';
  mat.onBeforeCompile=s=>{
    s.vertexShader='attribute vec3 zone; varying vec3 skinP; varying float faceTag;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nskinP=position; faceTag=zone.x;');
    s.fragmentShader=`
      varying vec3 skinP;
      varying float faceTag;
      vec2 crocRandom(vec2 p){
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1385,.1167));
        q+=dot(q,q.zxy+32.113);
        return fract((q.xx+q.yz)*q.zy);
      }
      float scales(vec2 v,out float ridge){
        vec2 p=floor(v),a=fract(v);
        float first=4.,second=4.,ink=.5;
        for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
          vec2 n=vec2(float(i),float(j));
          vec2 g=crocRandom(n+p);
          vec2 u=n+.185+g*.63-a;
          float d=dot(u,u);
          second=min(second,max(first,d));
          if(d<first){first=d;ink=g.x;}
        }
        ridge=1.-smoothstep(.0,.114,sqrt(second)-sqrt(first));
        return ink;
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float wrinkle=0.;
      float scaleGrain=0.;
      if(faceTag>-.5){
        vec2 p=vec2(skinP.x,skinP.z+(skinP.z<0.?1.:-1.)*(skinP.y-.42)*.544);
        float col=0.,eye=0.;
        float face=smoothstep(.63,1.12,p.x);
        float fine=1.-smoothstep(.009,.036,length(fwidth(skinP)));
        vec2 grid=p*vec2(16.,23.);
        grid+=vec2(.73*cos(27.*p.y),.254*sin(28.*p.x));
        float hue=scales(grid,col);
        float grain=scales(vec2(p.x,(skinP.z-.47*skinP.y))*vec2(58.,68.),eye);
        float mottling=crocRandom(floor(p*vec2(153.,219.))).x;
        vec3 tone=mix(vec3(.038,.034,.022),vec3(.159,.136,.071),.62*hue+.38*grain);
        float band=sin(12.*skinP.x+1.7*sin(46.*p.y)+.49*sin(87.*skinP.x));
        float ring=.48+.16*band+.24*grain+.25*hue;
        float mark=smoothstep(.14,.75,ring+.45*mottling);
        float shell=smoothstep(.25,.467,skinP.y);
        float toothLine=smoothstep(.311,.391,skinP.y+.02*grain);
        vec3 mouth=mix(diffuseColor.rgb,vec3(.187,.142,.07),.61*face);
        tone=mix(mouth,tone,clamp(shell*1.16*toothLine,0.,1.));
        float darkOrb=length((skinP.xy-vec2(.957,.543))*vec2(6.8,13.6));
        tone*=mix(.767,1.,smoothstep(.04,1.39,darkOrb));
        tone*=.47+.17*mark+.326*ring+.119*(grain-.5)+.21*(mottling-.5)*fine;
        float elevation=.63*col+.37*eye;
        diffuseColor.rgb=tone*(1.-fine*.65*elevation);
        wrinkle=fine*(.00132*(grain-.5)-.00192*eye-.0031*col+.00115*hue+.00049*(mottling-.5));
        scaleGrain=hue-.5;
      }
    `).replace('#include <normal_fragment_maps>',hideLight)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=faceTag< -2.5?.243:.356+.137*scaleGrain;')
      .replace('#include <opaque_fragment>',`
        vec3 reflection=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        vec3 ambient=reflectedLight.indirectDiffuse/max(vec3(.02),diffuseColor.rgb);
        float glint=.033+.24*pow(clamp(1.-dot(normalize(vViewPosition),normal),0.,1.),4.);
        if(faceTag>-.5)outgoingLight+=glint*ambient*mix(vec3(.134,.125,.084),vec3(.479,.631,.826),smoothstep(.0,.45,reflection.y));
        #include <opaque_fragment>
      `);
  };
  return mat;
}
function aperture(m,head,eyes,s,iris){
  const centre=iris?new T.Vector3(.979,.542,.151*s):new T.Vector3(1.483,.486,.048*s);
  const n=iris?new T.Vector3(.39,.257,.886*s):new T.Vector3(.432,.832,.276*s);
  n.normalize();
  const u=new T.Vector3(0,1,0).cross(n).normalize(),up=n.clone().cross(u);
  const first=m.pos.length/3,steps=24;
  const bands=iris?[
    [.0002,.0003,.0076,0x161313],[.0036,.0135,.0072,0x120f0e],[.0069,.0146,.0067,0x765027],
    [.0145,.0161,.0038,0xa88a48],[.0191,.0167,.0021,0x846232],[.0221,.0181,.0018,0x221b14],
    [.026,.02,.0046,0x2e2418],[.03,.024,.0058,0x695b3d],[.036,.029,.009,0x574631],
    [.041,.037,.006,0x46402c],[.049,.039,.003,0x504938],[.06,.048,-.002,0x514733]
  ]:[[.0001,.0001,.0012,0x100d0c],[.009,.004,.0012,0x1c1812],[.013,.006,.0027,0x281e15],
      [.017,.008,.0063,0x544735],[.022,.013,.0041,0x68593f],[.032,.021,-.003,0x504933]];
  for(let i=0;i<bands.length;i++){
    const [w,h,d,col]=bands[i];
    const color=new T.Color(col);
    for(let j=0;j<steps;j++){
      const angle=Math.PI*2*j/steps,x=Math.cos(angle),y=Math.sin(angle);
      const pt=centre.clone().addScaledVector(u,w*x).addScaledVector(up,h*y*(1-.274*x*x)-.091*w*x*s).addScaledVector(n,d);
      const socket=iris&&i<=6;
      m.skin(pt,color,socket?-3:iris&&i<9?-2:i<3?-3:0,socket?eyes:head,1,null,.806+.165*y+.084*Math.cos(5*j));
      if(!i)continue;
      const l=first+i*steps+j,r=first+i*steps+(j+1)%steps;
      m.indices.push(l-steps,l,r,l-steps,r,r-steps);
    }
  }
  contour(m,first,centre,n,.122,(i,d)=>d*(1+.22*Math.sin(6.283*i/steps)));
  if(iris){
    const mark=centre.clone().addScaledVector(up,.007).addScaledVector(u,-.006*s).addScaledVector(n,.0081);
    m.oval(eyes,0xbcbda5,mark.x,mark.y,mark.z,.0024,.0017,.0024,.038,5,-3);
  }
}
export function crocodile(seed,mat){
  const m=new Form(seed),dark=0x242416,hide=0x645e42,scute=0x494832,sand=0x93825c;
  const spine=m.bone('Trunk',null,[0,0,0]);
  const head=m.bone('Skull',spine,[.58,.39,0]);
  const jaw=m.bone('Lower jaw',head,[.82,.34,0]);
  const eyes=m.bone('Eye ridges',head,[.973,.542,0]);
  const mark=m.bone('Centre',spine,[0,.437,0]);
  const dorsal=[
    [-.9,.303,.16,.153],[-.57,.31,.196,.226],[-.26,.318,.233,.288],
    [.14,.329,.217,.281],[.49,.34,.162,.215],[.68,.36,.139,.176],[.785,.385,.101,.142]
  ];
  muscle(m,'Crocodile',dorsal.map(([x,y,h,w])=>[x,y,0,h,w]),spine,0,hide,0,18,3);
  muscle(m,'Crocodile',[[.57,.39,0,.083,.152,0],[.689,.391,0,.135,.175,.36],[.817,.426,0,.128,.19,.91],
    [.949,.438,0,.099,.16,1],[1.063,.428,0,.069,.154],[1.187,.409,0,.063,.144],[1.262,.408,0,.056,.115],
    [1.338,.411,0,.054,.115],[1.401,.409,0,.061,.109],[1.474,.421,0,.067,.109],[1.536,.409,0,.048,.08],
    [1.552,.406,0,.032,.057],[1.572,.405,0,.006,.014]],head,0,hide,0,24,3,spine);
  for(const side of [-1,1]){
    muscle(m,'Crocodile',[[.741,.455,.092*side,.037,.052],[.835,.491,.104*side,.074,.081],
       [.925,.516,.101*side,.065,.072],[.974,.526,.103*side,.056,.062],[1.021,.501,.109*side,.049,.052],
       [1.132,.447,.097*side,.029,.032],[1.253,.422,.071*side,.017,.018]],head,2,hide,0,14,3);
    muscle(m,'Crocodile',[[1.411,.442,.043*side,.018,.019],[1.462,.464,.041*side,.034,.031],
      [1.511,.463,.039*side,.027,.033],[1.551,.426,.034*side,.009,.007]],head,2,hide,0,12,3);
  }
  m.sweep([[.74,.316,0,.057,.169],[.98,.313,0,.057,.144],[1.305,.327,0,.038,.108],
    [1.482,.341,0,.039,.1],[1.531,.347,0,.006,.014]],jaw,0,sand,0,14,2);
  const pads=[];
  for(const sign of [-1,1]){
    aperture(m,head,eyes,sign,true);aperture(m,head,eyes,sign,false);
    for(let j=0;j<13;j++){
      const x=.99+j*.041;
      const z=(.157-.055*j/12)*sign;
      const bite=j===2||j===10;
      const length=bite?.024:.011;
      m.oval(j%3?head:jaw,0xcfb78d,x,.368+(j%3?0:-.006),z,.008,length,.008,.03,5);
    }
    for(const front of [false,true]){
      const x=front?.436:-.53;
      const foot=m.bone('Tucked foot',spine,[x,.312,.19*sign]);pads.push(foot);
      const outward=front?.33:.384;
      m.sweep([[x+.075,.325,.175*sign,.066,.061],[x,.26,outward*sign,.076,.079],
        [x-.19,.187,(outward+.036)*sign,.074,.083],[x-.39,.14,.289*sign,.047,.044]],
        foot,0,scute,0,10,2);
      for(let i=-2;i<=2;i++){
        m.oval(foot,hide,x-.417,.117,(.302+.025*i)*sign,.115,.015,.019,.27,6);
      }
    }
  }
  // Skin a continuous taper through five joints to avoid a chain of tubes.
  const tail=[];
  for(let i=0;i<6;i++)tail.push(m.bone('Tail '+i,tail.at(-1)??spine,[-.78-i*.274,.30,0]));
  const start=m.pos.length/3;
  const radius=u=>.165*(1-u**1.64)+.003;
  const tailX=u=>-.765-u*1.75;
  m.sweep(Array.from({length:23},(_,i)=>{
    const u=1-i/22;
    return [tailX(u),.303-.056*u,0,radius(u),(.173-.126*u)*(1-u)+.001];
  }),spine,0,hide,0,14,2);
  for(let j=0;j<19;j++){
    const u=j/19;
    const y=.29-.056*u+radius(u);
    for(const s of u<.53?[-1,1]:[0]){
      m.oval(spine,scute,tailX(u),y,(.063-.081*u)*s,.08,.043*(1-.6*u),.019,-.46,6);
    }
  }
  for(let i=start;i<m.pos.length/3;i++){
    const k=Math.max(0,Math.min(5.99,(-.529-m.pos[i*3])/.274));
    const a=Math.floor(k);
    m.joints[4*i]=a?tail[a-1].slot:spine.slot;m.joints[4*i+1]=tail[a].slot;
    m.weights[4*i]=1-(k-a);m.weights[4*i+1]=k-a;
  }
  m.shapeMantle=(base,faces)=>{
    for(let i=base*3;i<m.pos.length;i+=3){
      const x=m.pos[i],y=m.pos[i+1],z=m.pos[i+2];
      if(y<.331)continue;
      if(x<.825){
        const w=.069+.013*Math.cos(3.7*x),u=z/w;
        const v=(x+.839)*10.56+.106*Math.cos(u*3.01)+.07*Math.sin(53*x+21*z);
        const a=v-Math.floor(v),b=u-Math.floor(u)-.5;
        const high=Math.max(0,1-3.87*b*b);
        const line=Math.max(0,1-Math.abs(1-2*a)**2);
        const strength=Math.min(1,Math.max(0,(y-.345)*9.64))*Math.min(1,Math.max(0,3.39-Math.abs(u)));
        m.pos[i+1]+=.044*strength*high*line*(1.-.61*a);
      }else{
        const r=.002*Math.cos(223*x+79*z)*Math.sin(99*z+71*x);
        m.pos[i+1]+=r*Math.min(1,(y-.33)*10);
      }
    }
    fitContours(m,base,faces);
  };
  const mesh=m.finish(mat);
  return {mesh,head,mark,pose(t,graze,stride,step,look,run,stalk,a){
    const phase=a.phase+2.86*t+.61*Math.sin(.6*t);
    spine.rotation.y=.046*stride*Math.sin(phase);
    head.rotation.y=-spine.rotation.y+.044*Math.sin(.49*t);
    jaw.rotation.z=-.009-.021*graze;
    eyes.scale.y=1-.79*T.MathUtils.smoothstep(Math.sin(.67*t+a.phase),.994,.99999);
    tail.forEach((joint,i)=>joint.rotation.y=(.035+.152*stride)*Math.sin(phase-.64*i));
    for(const foot of pads)foot.rotation.y=-Math.sign(foot.position.z)*.115*Math.sin(phase-.45);
  }};
}
