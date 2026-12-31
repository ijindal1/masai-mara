import {finishSurface} from './mesh-surface.js';
import {bullAngle,bullSkull,bullProfile,bullEye,bullLips,bullNostril,crescent,forelock,brindling,keratin} from './brindled.js';
import {zebraCheek,zebraMane,zebraSkull,muzzleAngle,grassLip,zebraEye,zebraNose,orbit,zebraEar} from './stripes.js';
import {cheek,giraffeEye,giraffeNose,crown,profile,listening,earFuzz,whiskers} from './giraffe.js';
import {scans} from './surfaces.js';
// Savanna mammals. Body profiles are in metres at rest, with the muzzle facing +X.
// The coat is sampled in bind space, so the markings move with the skeleton.
import {landmarks} from './sightings.js';
import * as T from 'three';
import {animalShape} from './animal-shapes.js';
import {muscle,mantle} from './mantle.js';
import {foothold,contactHeight} from './pasture-loop.js';
import {gateFamily,watching} from './gate-family.js';
import {fromGate} from './entry.js';
import {reachPose,tongueRoot} from './browse.js';
import {reserveTime} from './ecology.js';

const {sin, cos, PI, max, min} = Math;
const tau = PI * 2;
const clamp = x => max(0, min(1, x));
const ease = a => {a=clamp(a);return a*a*(3-2*a)};
const V = (x=0,y=0,z=0)=>new T.Vector3(x,y,z);

const hide = `
varying vec3 vRest;
varying vec3 vZone;
float hash21(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.1079,.0923));
  q += dot(q,q.yzx+29.91);
  return fract((q.x+q.z)*q.y);
}
float fibre(vec2 q){
  vec2 b=floor(q), n=fract(q);
  n=n*n*(3.-2.*n);
  return mix(mix(hash21(b),hash21(b+vec2(1.,0.)),n.x),mix(hash21(b+vec2(0.,1.)),hash21(b+vec2(1.)),n.x),n.y);
}
float bands(float phase,float bias) {
  float aa=min(1.,fwidth(phase)*.52+.073);
  return mix(.47,smoothstep(-aa,aa,sin(phase)+bias),1.-smoothstep(1.,3.7,fwidth(phase)));
}
`;

// A continuous field over the withers, barrel and haunch. Soft maxima
// turn the ribs into diagonal bands, then into narrow bars on each leg.
const zebraHide = hide + `
uniform sampler2D cheekMap,tawny;
float joinFlow(float a,float b,float width){
  float h=max(0.,width-abs(a-b));
  return max(a,b)+.25*h*h/width;
}
vec3 mantle(vec3 p,float part,float seed) {
  float x=p.x,y=p.y,z=abs(p.z);
  vec2 uv=p.xy+vec2(.25,.62)*z;
  float noise=fibre(uv*11.+seed)-.5;
  float lint=fibre((uv+noise*.014)*vec2(98.,265.))-.5;
  float fine=lint*.24*(1.-smoothstep(.003,.023,length(fwidth(uv))));
  float wet=fibre(uv*4.6+seed)-.5;
  float u=y-1.04;
  float side=.31*p.z;
  // Follow arcs over the haunch. The widest bars approach the tail
  // almost horizontally, then sweep forward toward the lower belly.
  float wing=x+.023*sin(6.4*x-2.7*y+.35*seed)+.009*sin(11.*y+7.*x+side+seed*.19)
              -.112*u-.137*u*u-.089*z;
  float rump=.016+.716*(u+.045)+.265*x+.035*sin(3.7*x+1.83*y+seed*.31)-.054*z;
  float rise=smoothstep(-.74,-.19,x-.35*u);
  float crest=joinFlow(wing,rump-.401,.411);
  float hip=crest-.315*max(0.,.958-y)*(1.-rise);
  float leg=(1.-smoothstep(.478,.884,y+.11*(x+.68)))*(1.-smoothstep(-.69,-.233,x));
  // The thigh and the cannon have very different stripe spacing.
  float back=mix(hip,-.74+1.47*(y-.688)+.139*(x+.63)+.022*sin(12.*y+3.*x+seed),leg);
  float fore=.647*x+.816*u+.151-.084*z+.014*sin(8.*x+5.5*y+seed*.61);
  fore-=.031*sin(2.39*y+3.54*x+2.8);
  fore-=1.09*max(0.,.837-y);
  float brisket=smoothstep(.035,.61,x+.263*max(u,-.181)+.086*(1.-smoothstep(.64,.961,y)));
  float lines=mix(back,fore,brisket);
  lines+=.012*sin((1.7*x-y)*7.39+.36*seed)*smoothstep(.51,.82,abs(x));
  float tiltSide=.023*sin(8.4*x+4.8*y+seed)*p.z+.008*sin(10.1*u+9.6*p.z-6.4*x+seed);
  lines+=tiltSide+.011*noise+.0038*sin(46.*y+7.*x+.8*seed);
  // The underbelly lightens gradually and the stripes taper. Small
  // phase slips form forks that are different on the two sides.
  float wiggle=sin(22.*x-13.*y+seed+.42*side)*.29+.23*sin(28.*y+38.*x+seed*.71);
  float stride=61.5+2.1*sin(seed*.91);
  float phase=lines*stride+seed+.492*wiggle+.355*noise+.54*wet+fine*1.316;
  // A few split bars run from the withers down across the flank. The
  // centre of a dark marking opens into a pair of tapering stripes.
  float bend=sin(13.33*lines+seed+2.9*p.z);
  float branch=smoothstep(.59,.98,bend+.164*wet);
  branch*=smoothstep(.5,1.265,y+.197*sin(seed*1.41+p.z*3.6));
  float bias=.051+.223*sin(x*28.+z*16.+seed)+.146*sin(y*33.+7.*x+2.1*seed);
  float fork=sin(phase*.5+2.43+4.*noise+2.*wet);
  bias+=fork*.58*smoothstep(.19,.47,abs(wet));
  bias+=.135*(1.-rise)*(1.-leg);
  bias+=.174*sin(lines*16.6-3.46*p.z+seed*.73);
  float coatMark=bands(phase,bias+branch*.257);
  float split=1.-bands(phase,-1.014+branch*.191+.071*noise);
  coatMark*=mix(1.,split,smoothstep(.07,.63,branch)*(1.-smoothstep(.35,1.5,fwidth(phase))));
  coatMark*=1.-.178*(1.-smoothstep(.655,.855,y+.061*noise))*(1.-smoothstep(.14,.409,abs(x+.048)));
  float face=smoothstep(.06,1.394,part);
  float spine=(1.-smoothstep(.008,.027,z+.009*noise))*smoothstep(1.12,1.3,y)*(1.-smoothstep(.214,.358,x));
  float m=mix(coatMark,1.,spine*float(part>-.5));
  float mud=1.-smoothstep(.089,.92,y+noise*.145+wet*.093);
  float belly=1.-smoothstep(.61,.86,y+.026*noise);
  mud*=.69+.23*smoothstep(.23,.58,abs(x));
  vec3 ivory=mix(vec3(.562,.546,.519),vec3(.255,.218,.178),mud)*(.99+noise*.156);
  vec3 dark=mix(vec3(.026,.024,.024),vec3(.061,.047,.039),mud)*(1.+noise*.35);
  vec3 fur=mix(ivory,dark,m);
  if(face>.002){
    ${zebraCheek}
  }
  // Dry earth lightens the guard hairs and collects below the hock.
  fur=mix(fur,vec3(.226,.172,.139),.033+.162*mud+.094*max(0.,wet));
  // Dust highlights along the horizontal hair grain, over both pigments.
  vec2 nap=vec2(.859*x-.421*y+.336*p.z,.974*y+.48*x+.328*z);
  nap+=.219*seed+.047*noise+.06*wet;
  vec3 coatTex=texture2D(tawny,nap,-.36).rgb;
  float fibreDust=dot(coatTex,vec3(.473,.467,.06));
  float plain=dot(texture2D(tawny,nap,3.9).rgb,vec3(.473,.467,.06));
  float glint=clamp((fibreDust-plain)/(.099+plain),-.724,1.23);
  fur*=.917+.398*glint+.237*plain;
  fur+=vec3(.059,.048,.038)*smoothstep(.63,.984,fibre(uv*9.54+wet*.41+seed))*(.704+.6*plain);
  return fur*(1.+fine+wet*.217-.054*belly+.031*fibre(p.xy*53.+z));
}
`;

const giraffeHide = hide + `
uniform sampler2D cheekMap,tawny;
vec3 mantle(vec3 p, float part, float seed) {
  // Keep the pattern continuous over the upper limbs and shoulders. Change
  // the scale only over the face, where the pale cheek meets the mane.
  float face=smoothstep(.15,1.69,part);
  vec2 q=p.xy+vec2(.32,-.26)*abs(p.z);
  float tone=fibre(q*6.94+seed);
  float fine=fibre(q*vec2(112.,217.)+.21*p.z);
  vec2 grain=vec2(fibre(9.1*q+seed),fibre(8.7*q+seed+31.))-.5;
  // Warp a three-dimensional cellular pattern in bind space. On a moving
  // neck the patch edges wrap around the throat instead of forming bands.
  float fleck=fibre(q*29.+grain*2.1+seed);
  vec3 disp=vec3(grain,fibre(vec2(p.y+.2*p.x,p.z)*10.+seed)-.5);
  vec3 root=p;
  // The face and lower limbs have tight flecking. A continuous change
  // of scale keeps the edge of a patch attached as the poll turns.
  vec2 cheekAxis=p.xy-vec2(1.77,4.367);
  root.xy+=cheekAxis*1.86*smoothstep(-.03,.285,cheekAxis.x);
  root.y-=.72*max(0.,1.254-p.y);
  // Use the warm and cool bands in real short hair to modulate a
  // three-dimensional coat. A separate cellular field keeps the
  // identity of each animal when it turns or lowers its head.
  float tall=smoothstep(2.23,3.47,p.y);
  root.y+=.156*max(0.,p.y-2.47);
  root.x+=.048*max(0.,p.y-2.47);
  vec2 pile=vec2(.87*p.x+.331*p.z+.184*p.y,.925*p.y-.374*p.z-.229*p.x);
  pile+=.142*grain+.18*sin(2.13*pile.yx+seed)+.128*seed;
  vec3 shortFur=texture2D(tawny,pile,-.487).rgb;
  vec3 plain=texture2D(tawny,pile,4.2).rgb;
  float coatMean=dot(plain,vec3(.37,.47,.16));
  float stain=dot(shortFur,vec3(.37,.47,.16));
  float hair=clamp((stain-coatMean)/(.113+coatMean),-.776,1.46);
  float shift=.032*(coatMean-.247);
  vec3 uv=root+disp*.082+(fleck-.5)*.046+(fine-.5)*.0067+shift;
  uv.xy=mat2(.912,.410,-.410,.912)*uv.xy;
  uv.xz=mat2(.804,-.594,.594,.804)*uv.xz;
  uv=uv*vec3(4.61,4.472,4.66)+vec3(seed,seed*.7,seed*1.15);
  vec3 b=floor(uv),r=fract(uv);
  float near1=5.,near2=5.,cell=0.;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)for(int k=-1;k<=1;k++){
    vec3 ij=vec3(float(i),float(j),float(k));
    vec3 h=fract((ij+b)*vec3(.1391,.1627,.1823));
    h+=dot(h,h.yzx+23.63);
    vec3 l=fract((h.xxy+h.yzz)*h.zyx);
    vec3 delta=ij+.103+.794*l-r;
    float d=dot(delta,delta);
    near2=min(near2,max(near1,d));
    if(d<near1){cell=l.x;near1=d;}
  }
  float line=sqrt(near2)-sqrt(near1);
  float aa=.021+fwidth(line)*.47;
  float spotDust=fibre(q*54.+vec2(seed)+.24*grain);
  float edge=.122+(tone-.5)*.081+(fleck-.5)*.088+.015*cos(seed*.88)+.189*shift+.034*hair
       +.058*(spotDust-.5)+.031*sin(108.*p.y+67.*p.x+seed);
  edge+=face*.077;
  float patchMask=smoothstep(edge-aa,edge+aa,line);
  patchMask+=.535*(1.-patchMask)*smoothstep(.746,.979,fleck+.11*(spotDust-.5));
  float belly=1.-smoothstep(1.63,1.944,p.y-.079*p.x+.052*(tone-.5));
  patchMask*=1.-.24*belly;
  patchMask*=smoothstep(.423,1.299,p.y+.27*grain.y);
  patchMask*=mix(1.,.74*(1.-smoothstep(1.97,2.31,p.x)),face);
  float sun=.63+.29*tone+.209*cell+.288*coatMean;
  vec3 cream=vec3(.521,.342,.189)*(.73+.381*tone+.259*coatMean);
  vec3 chestnut=vec3(.166,.061,.029)*(.263+.673*cell+.476*tone+.184*sin(seed));
  vec3 fur=mix(cream,chestnut,patchMask);
  fur*=sun*(1.+.362*hair);
  fur*=mix(vec3(.927,.997,1.096),vec3(1.032,.996,.933),.356*tall+.59*tone);
  float crestEdge=smoothstep(.024,.276,(p.y-1.197)*.52-p.x);
  float throat=smoothstep(2.297,2.82,p.y)*(1.-crestEdge);
  fur*=1.-.135*throat;
  fur*=1.-.157*belly;
  if(face>.002){
    ${cheek}
  }
  float dust=1.-smoothstep(.06,.67,p.y+.17*grain.y);
  return mix(fur,vec3(.396,.233,.132),.65*dust)*(.81+fine*.19+tone*.14+fleck*.10);
}
`;

const gnuHide = hide + `
uniform sampler2D brindle;
vec3 mantle(vec3 p,float part,float seed){
  float x=p.x, y=p.y, z=abs(p.z);
  vec2 uv=p.xy+vec2(.42,.24)*z;
  float dust=fibre(uv*5.5+seed);
  float tone=fibre(uv*18.+seed+1.);
  vec2 comb=vec2(x+.36*y,.7*y-.15*x+.11*sin(x*4.+y));
  float fuzz=fibre((comb+.017*tone)*vec2(36.,211.)+seed);
  float hair=mix(tone,fuzz,1.-smoothstep(.003,.018,length(fwidth(uv))));
  // Indigo slate over the shoulders, smoky umber flanks. Irregular narrow
  // brindling on the ribs fades into the rump and the ridge of the back.
  float phase=(x-.23*y+.021*sin(x*6.2+y*1.9+seed*.17))*41.+seed;
  float flank=smoothstep(-.39,.19,x)*(1.-smoothstep(.58,.91,x))
              *smoothstep(.70,1.,y)*(1.-smoothstep(1.34,1.51,y));
  float bands=pow(max(0.,sin(phase+1.33*tone+.21*hair)),1.8);
  float fold=sin(phase*2.+.71*dust+2.4*tone);
  float mantle=smoothstep(.56,1.55,y+.13*(dust-.5));
  vec3 fur=mix(vec3(.099,.069,.048),vec3(.198,.165,.136),.42+.34*sin(seed));
  fur=mix(fur,vec3(.231,.198,.176)*(.87+.18*sin(seed*1.71)),mantle*.83);
  fur*=.55+mantle*.51-.44*flank*bands+.085*flank*fold;
  float saddle=smoothstep(1.13,1.38,y+.087*(tone-.5));
  fur*=1.+saddle*.23;
  fur*=1.-.58*smoothstep(.595,1.01,x);
  ${brindling}
  fur*=.53+.48*smoothstep(.34,.75,y);
  return fur*(1.+.36*(dust-.5)+.22*(tone-.5)+.35*(hair-.5));
}
`;
// Grazing incidence catches short guard hairs. Tint the sheen with
// the illuminated coat so it follows the sun and fades in shadow.
export const coatSheen=`
  float fringe=1.-abs(dot(normal,normalize(vViewPosition)));
  vec3 scatter=sqrt(max(outgoingLight,vec3(0.)));
  outgoingLight+=scatter*vec3(.29,.26,.228)*pow(max(0.,fringe),3.04);
  #include <opaque_fragment>
`;
export function coat(species,pattern=null,ford=null) {
  const mat = new T.MeshStandardMaterial({roughness:.89,vertexColors:true});
  mat.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute vec3 zone; varying vec3 vRest; varying vec3 vZone;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vRest=position;
        vZone=zone;
      `);
    if(species==='Giraffe'||species==='Zebra'){
      shader.uniforms.cheekMap={value:species==='Giraffe'?scans.giraffe:scans.quagga};
      shader.uniforms.tawny={value:scans.tawny};
    }
    if(species==='Wildebeest')shader.uniforms.brindle={value:scans.brindled};
    // The close rigs share one material. Measure each animal against
    // the waterline from its own root, even after a seek or camera cut.
    if(ford){
      const {r,level}=ford;
      shader.uniforms.bankOrigin={value:new T.Vector3(r.x,level+.02,r.z)};
      shader.uniforms.bankNormal={value:new T.Vector3(r.nx,r.width,r.nz)};
      shader.vertexShader='uniform vec3 bankOrigin,bankNormal;varying float damp;\n'+
        shader.vertexShader.replace('vRest=position;',`
          vRest=position;
          vec3 delta=modelMatrix[3].xyz-bankOrigin;
          float across=dot(delta.xz,bankNormal.xz);
          float depth=-delta.y/max(.1,length(modelMatrix[0].xyz));
          float washed=smoothstep(.0,.64,depth);
          float leaving=smoothstep(.0,bankNormal.y,across);
          damp=max(washed,leaving*(1.-smoothstep(.0,34.,across-bankNormal.y)));
        `);
      shader.fragmentShader='varying float damp;\n'+shader.fragmentShader;
    }
    shader.fragmentShader = (pattern?hide+pattern+'\n':species==='Zebra'?zebraHide:species==='Giraffe'?giraffeHide:gnuHide)+
       shader.fragmentShader.replace('#include <color_fragment>',`
       #include <color_fragment>
       if (vZone.x>-.5) diffuseColor.rgb*=mantle(vRest,vZone.x,vZone.y);
       ${species==='Giraffe'?listening:species==='Zebra'?zebraMane:species==='Wildebeest'?keratin:''}
       diffuseColor.rgb*=vZone.z;
       ${ford?`
         // The top of the back dries first. Wet clumps on the flanks
         // absorb more light but catch narrower streaks of the sky.
         float wetFur=0.;
         if(damp>.001&&vZone.x>-.5){
           vec2 p=vRest.xy+vec2(.14,.29)*abs(vRest.z);
           float tuft=fibre(p*vec2(54.,12.)+vZone.y);
           float dry=smoothstep(.65,1.56,vRest.y+.24*(tuft-.5));
           wetFur=damp*(1.-.56*dry)*(.76+.24*tuft);
           diffuseColor.rgb*=1.-.46*wetFur;
         }
       `:''}
       // Hair follows the bind-pose flow. Fade subpixel fibres before they
       // shimmer. The glossy eye and the damp nose have different responses.
       float fineHair=0.;
       float footprint=length(fwidth(vRest));
       float nearCoat=1.-smoothstep(.0012,.012,footprint);
       if (nearCoat>.002 && vZone.x>-.5) {
         vec2 comb=vRest.xy+vec2(.31,.44)*abs(vRest.z);
         if(vZone.x>.5)comb=vec2(comb.y+.28*comb.x,comb.x-.17*comb.y);
         comb.y+=.034*sin(5.*vRest.x+2.4*vRest.y+vZone.y);
         fineHair=(fibre(comb*vec2(82.,377.)+vZone.y)-.5)*nearCoat;
         diffuseColor.rgb*=1.+.43*fineHair;
       }else if(vZone.x< -3.5 && footprint<.014){
         float shaft=vRest.x-.35*vRest.y+abs(vRest.z)*.31;
         float bristle=fibre(vec2(shaft*467.,vRest.y*29.)+vZone.y);
         diffuseColor.rgb*=.67+.66*bristle;
       }
       `).replace('#include <roughnessmap_fragment>',`
         #include <roughnessmap_fragment>
         if (vZone.x< -1.5 && vZone.x> -3.5)roughnessFactor=vZone.x< -2.5?.51:.23;
         ${species==='Wildebeest'?'else if(vZone.x< -5.5&&vZone.x> -7.7)roughnessFactor=.72+.23*(vZone.x+6.);':''}
         else roughnessFactor=clamp(roughnessFactor+.22*fineHair,.65,1.);
         ${ford?'roughnessFactor=mix(roughnessFactor,.24,wetFur);':''}
       `).replace('#include <opaque_fragment>',(ford?`
         if(wetFur>.001){
           vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
           float sky=smoothstep(-.14,.51,ray.y);
           float glancing=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
           outgoingLight+=wetFur*sky*vec3(.054,.057,.059)*(.41+2.1*glancing*glancing);
         }
       `:'')+coatSheen);
  };
  mat.customProgramCacheKey=()=>species+(ford?'/river':'/pelage5');
  return mat;
}

// Shape each section with a swept elliptical profile. Endpoints and shoulder
// rings can carry two bone influences to soften the transition at a joint.
export class Form {
  constructor(seed) {
    this.seed=seed; this.pos=[]; this.cols=[]; this.zone=[]; this.indices=[];
    this.joints=[];this.weights=[];this.bones=[];this.origins=[];
  }
  bone(name,parent,xyz) {
    const origin=V(...xyz);
    const b=new T.Bone();
    b.name=name;
    b.position.copy(origin);
    b.slot=this.bones.length;
    if (parent) {
      parent.add(b);
      b.position.sub(this.origins[parent.slot]);
    }
    this.bones.push(b);this.origins.push(origin);
    return b;
  }
  skin(v,colour,part,bone,a,base,ao) {
    this.pos.push(v.x,v.y,v.z);
    this.cols.push(colour.r,colour.g,colour.b);
    this.zone.push(part,this.seed,ao);
    this.joints.push(bone.slot,base?.slot??0,0,0);
    this.weights.push(a,1-a,0,0);
  }
  // Each row is [x,y,z, side-profile radius, half-width, joint weight].
  sweep(rows,bone,part,colour,angle=0,n=14,sub=2,base=null) {
    const rgb=new T.Color(colour);
    const radial=V(-sin(angle),cos(angle),0);
    const pts=rows.map(r=>V(r[0],r[1],r[2]));
    const path = new T.CatmullRomCurve3(pts,false,'catmullrom',.43);
    const rings = new T.CatmullRomCurve3(rows.map(r=>V(r[3],r[4],r[5]??1)),false,'catmullrom',.42);
    const count=(rows.length-1)*sub;
    for(let i=0;i<=count;i++){
      const t=i/count, c=path.getPoint(t), d=rings.getPoint(t);
      const first=this.pos.length/3;
      for(let k=0;k<n;k++){
        const a=tau*k/n;
        const p=c.clone().addScaledVector(radial,max(.0001,d.x)*cos(a));
        p.z+=max(.0001,d.y)*sin(a);
        const ao=(.88+.12*cos(angle)*cos(a))*(.79+.21*ease(p.y/.46));
        this.skin(p,rgb,part,bone,clamp(d.z),base,ao);
        if(i>0){
          const l=first+k, r=first+(k+1)%n;
          this.indices.push(l-n,r-n,l,r-n,r,l);
        }
      }
    }
  }
  // Oriented ellipsoid. A taper at either end is useful for ears and nostrils.
  oval(bone,colour,x,y,z,rx,ry,rz,angle=0,n=10,part=-1) {
    const rows=[],steps=n<=6?4:n<=8?5:7;
    for(let i=0;i<=steps;i++){
      const t=PI*i/steps, k=-cos(t)*rx;
      rows.push([x+cos(angle)*k,y+sin(angle)*k,z,sin(t)*ry,sin(t)*rz]);
    }
    this.sweep(rows,bone,part,colour,angle,n,1);
  }
  // Anchor the top of each leg underneath the coat. A loose shoulder
  // should slide around the rib cage without breaking the silhouette.
  join(start,spine,low,high){
    for(let v=start;v<this.pos.length/3;v++){
      const q=ease((this.pos[3*v+1]-low)/(high-low));
      this.joints[4*v+2]=spine.slot;
      this.weights[4*v]*=1-q;this.weights[4*v+1]*=1-q;
      this.weights[4*v+2]=q;
    }
  }
  finish(mat) {
    mantle(this);
    const g=new T.BufferGeometry();
    const add=(key,arr,n=3)=>g.setAttribute(key,new T.Float32BufferAttribute(arr,n));
    add('position',this.pos);add('zone',this.zone);add('color',this.cols);
    g.setIndex(this.indices);finishSurface(g);
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.joints,4));
    add('skinWeight',this.weights,4);
    const mesh=new T.SkinnedMesh(g,mat);
    mesh.add(this.bones[0]);
    mesh.bind(new T.Skeleton(this.bones));
    mesh.castShadow=true;mesh.receiveShadow=true;
    // Conservative rest envelope, including lowered neck and tail swish.
    mesh.boundingSphere=g.boundingSphere.clone();
    mesh.boundingSphere.radius+=.82;
    return mesh;
  }
}

const ivory=0xfff8ec, black=0x27201c;
const profiles={
  Zebra:[
    [-.92,1.1,.01,.01],[-.876,1.046,.214,.146],[-.75,1.055,.322,.249],
    [-.54,1.06,.377,.315],[-.35,1.035,.34,.326],[-.18,1.007,.353,.344],
    [.05,1.009,.377,.348],[.28,1.039,.386,.326],[.468,1.066,.362,.30],
    [.597,1.081,.29,.247],[.682,1.082,.197,.174],[.72,1.112,.043,.042],[.727,1.13,.001,.001]],
  Giraffe:[
    [-1.22,2.06,.01,.01],[-1.16,2.04,.216,.162],[-.98,2.057,.415,.315],
    [-.71,2.085,.461,.399],[-.365,2.112,.448,.45],[-.09,2.112,.502,.479],
    [.283,2.17,.556,.462],[.602,2.262,.575,.428],[.836,2.283,.56,.382],
    [1.013,2.313,.434,.305],[1.116,2.312,.22,.184],[1.15,2.36,.01,.01]],
  Wildebeest:[
    [-.893,.971,.01,.01],[-.821,.945,.209,.164],[-.594,.973,.307,.266],
    [-.29,1.002,.253,.280],[.045,1.036,.329,.326],[.324,1.066,.414,.337],
    [.521,1.106,.436,.335],[.7,1.074,.391,.282],[.795,1.028,.237,.174],[.84,1.038,.01,.01]]
};
const necks={
  Zebra:[[.31,1.08,.211,.177,0],[.448,1.16,.304,.214,.16],[.565,1.26,.275,.206,.51],[.721,1.388,.226,.187,.96],[.864,1.515,.173,.148,1],[1.021,1.638,.141,.111,1],[1.112,1.661,.081,.064,1],[1.14,1.675,.01,.01,1]],
  Giraffe:[[.46,2.12,.23,.22,0],[.655,2.395,.428,.333,.1],[.859,2.674,.357,.26,.36],[1.02,2.925,.297,.232,.72],[1.213,3.334,.232,.197,1],[1.463,3.83,.189,.164,1],[1.657,4.185,.161,.134,1],[1.716,4.384,.144,.109,1],[1.758,4.437,.076,.067,1],[1.79,4.48,.008,.008,1]],
  Wildebeest:[[.31,1.117,.246,.215,0],[.454,1.18,.358,.288,0],[.591,1.223,.327,.271,.26],[.73,1.246,.278,.239,.54],[.891,1.268,.227,.197,.95],[1.045,1.296,.139,.124,1],[1.116,1.283,.01,.01,1]]
};
function leg(model,species,root,front,side) {
  const g=species==='Giraffe', w=species==='Wildebeest';
  const x=g?(front ? .735:-.839):w?(front ? .52:-.62):(front ? .465:-.643);
  const y=g?(front?2.346:2.193):1.09;
  const z=side*(g ? .257:w ? .174:.178);
  const thigh=model.bone(front?'shoulder':'hip',root,[x,y,z]);
  const kneeY=g ? .976:.432, kneeX=front?x+.027:x-(g ? .202:.147);
  const shin=model.bone(front?'carpus':'hock',thigh,[kneeX,kneeY,z]);
  // Separate rear stifle, hock and fetlock bends. The toe points forward.
  const rows=g?(front?
    [[-.01,2.685,.012],[0,2.44,.216],[.01,2.15,.239],[-.008,1.876,.183],[-.05,1.61,.133],[-.008,1.31,.077],[.023,1.064,.072],[.025,.98,.081],[.026,.888,.066],[.025,.809,.047],[.016,.432,.039],[-.008,.265,.045],[.001,.201,.067],[.034,.145,.06],[.069,.099,.057]]:
    [[-.048,2.397,.01],[.038,2.17,.242],[.075,1.956,.268],[.122,1.77,.182],[.138,1.643,.145],[-.041,1.301,.11],[-.193,1.036,.089],[-.207,.959,.088],[-.178,.851,.068],[-.145,.721,.05],[-.096,.379,.045],[-.086,.233,.068],[-.051,.156,.063],[-.027,.095,.054]]):
    (front?
    [[-.03,1.316,.01],[.014,1.169,.124],[.01,.989,.155],[.001,.792,.118],[-.049,.682,.091],[-.001,.542,.069],[.026,.438,.058],[.021,.39,.051],[.02,.32,.038],[.013,.175,.034],[.01,.138,.049],[.045,.073,.04]]:
    [[-.042,1.324,.007],[-.008,1.159,.161],[.026,1.022,.185],[.043,.887,.157],[.079,.794,.103],[.025,.688,.093],[-.076,.56,.082],[-.14,.459,.071],[-.141,.407,.058],[-.124,.34,.039],[-.105,.187,.03],[-.103,.146,.05],[-.07,.078,.039]]);
  // The pelvis of a wildebeest sits visibly lower than its high withers.
  if(w && !front)for(const row of rows)row[1]-=.104*ease((row[1]-.89)/.39);
  const layer=model.pos.length/3;
  muscle(model,species,rows.map(([dx,b,r])=>[x+dx,b,z,r,r*(r>.1 ? .72:.88),ease((kneeY+.08-b)/.15)]),shin,3,ivory,-PI/2,10,2,thigh);
  model.join(layer,root,y*(g?.76:.73),y*1.09);
  const xe=x+rows.at(-1)[0], f=g?1.28:1;
  const ankle=.077*f,foot=model.bone('pastern',shin,[xe,ankle,z]);
  // Taper the heel into the pastern. Two toes for bovids and giraffes,
  // a single broad hoof on the zebra. The dry track powders the horn.
  const first=model.pos.length/3;
  for(const toe of g||w?[-1,1]:[0]){
    const rows=[[.001,.103,.035],[.006,.079,.051],[.019,.04,.068],[.03,.005,.076],[.026,-.003,.068],[.02,-.005,.001]];
    model.sweep(rows.map(([dx,h,r])=>[xe+dx*f,h*f,z+toe*f*(.019+.01*ease(1-h/.1)),
      r*f,r*f*(toe?.42:.78)]),foot,-1,g?0x907458:w?0x806149:0x514239,-PI/2,9,1);
  }
  for(let i=first;i<model.pos.length/3;i++){
    const h=model.pos[i*3+1]/f;
    const tone=.63+.62*ease(1-h/.077)+.085*sin(model.pos[i*3]*176+side);
    model.zone[i*3+2]*=tone;
  }
  return {thigh,shin,front,side,foot,ankle,restX:x,restY:y,restZ:z};
}

// Place a hoof in a fixed patch of ground throughout its support phase.
// The curve starts and ends with the same rearward speed as the ground.
// Fold the knee during recovery and solve the shoulder from the two links.
function hoofCycle(leg,body,phase,stride,run,metres,giraffe,seed,track,lead,ground){
  const {thigh,shin,foot,front,side,restX,restZ,ankle}=leg;
  const cycle=phase/tau-Math.floor(phase/tau);
  // Walking giraffes plant the forefoot a little longer than the hindfoot.
  // Basu et al., J Exp Biol (2019), doi 10.1242/jeb.159277, figures 3–4.
  const contact=giraffe?(front?.707:.658):.57-.315*run;
  const pin=track?foothold(track,leg,contact,lead):null;
  // Let a running stride take over the turning foothold during push-off.
  const plant=pin?(track.plant??1):0;
  const swing=plant<1?clamp((cycle-contact)/(1-contact)):0;
  const fold=5*run*(.5-swing)*(swing*(1-swing))**2;
  const reach=(pin?.reach??0)*plant+(1-plant)*(contact*.5-cycle+ease(swing)+fold)*metres*stride;
  const rest=(side*(front?.116:-.148)*(giraffe?1.48:1)+.041*sin(seed*3.1))*(1-plant)*(1-stride);
  const arc=sin(PI*swing),lift=plant?sin(PI*pin.u):0;
  const planted=plant?lift*(track.turn?.6*track.weight:1)*plant:0;
  const free=(1-plant)*arc*stride;
  const clearance=lift*planted+arc*free;
  const recovery=plant?pin.u*plant+swing*(1-plant):swing;
  let toeY=ankle+clearance*((giraffe?.155:.101)+run*.13);
  // The shoulder slides under the coat, carrying the chest past the foot.
  const shoulderX=restX+reach*(front?.156:.123);
  let toeX=restX+shin.position.x+foot.position.x+reach+rest;
  if(ground&&pin){
    const contact=contactHeight(leg,ground,pin,toeX,toeY);
    toeX+=(contact.x-toeX)*plant;toeY+=(contact.y-toeY)*plant;
  }else if(ground&&!front){
    // The chest is lifting away from the bank. Keep each hind foot
    // above its own patch of earth until the last hoof leaves it.
    toeY=max(toeY,contactHeight(leg,ground,{lateral:0},toeX,ankle).y);
  }
  const bend=(front?(giraffe?-.781:-.99)-.43*run:(giraffe?.485:.625)+.42*run)
    *(planted+free)*(1+.14*cos(PI*recovery));
  const x=shin.position.x+cos(bend)*foot.position.x-sin(bend)*foot.position.y;
  const y=shin.position.y+sin(bend)*foot.position.x+cos(bend)*foot.position.y;
  const dx=toeX-shoulderX;
  // Keep the shoulder on the side of the torso. The limb swings across
  // the body in three dimensions, following the shorter inside track.
  const dz=(pin?.lateral??0)*plant/body.scale.z;
  const dy=Math.sqrt(max(.01,x*x+y*y-dx*dx-dz*dz));
  const roll=pin?-Math.atan2(dz,dy):0;
  const upper=Math.atan2(dx,pin?Math.hypot(dy,dz):dy)-Math.atan2(x,-y);
  const tilt=body.rotation.z,c=cos(tilt),s=sin(tilt);
  const a=shoulderX-body.position.x,b=toeY+dy-body.position.y;
  thigh.position.set(c*a+s*b,c*b-s*a,(restZ-body.position.z)/body.scale.z);
  if(pin){
    thigh.rotation.set(0,0,-tilt);
    thigh.rotateX(roll).rotateZ(upper);
  }else thigh.rotation.set(0,0,upper-tilt);
  shin.rotation.z=bend;
  foot.rotation.set(-roll,(pin?.yaw??0)*plant,-(upper+bend)-clearance*(.29+.22*cos(PI*recovery)),'ZXY');
}

// A push off the bank breaks the ordinary gallop. The foreknees fold,
// the hocks extend, then the forefeet reach down before the hind pair.
// These are rotations about the live leg bones, in the tilted trunk frame.
function gather(leg,launch){
  const {front,side,thigh,shin,foot}=leg;
  const u=1+launch.age/launch.duration;
  // Front knees fold as the rear pair still pushes. Extend the front
  // feet into the water before blending back to the paddling cycle.
  const weight=(front?ease((u+.14)/.34):ease(u/.32))*(1-ease(launch.age/.23));
  const fall=ease((u-.56+.067*side)/.37);
  const stretch=front?fall:ease((u-.14-.05*side)/.4);
  const pitch=front?.719-.436*stretch+.12*side:-.59-.449*stretch+.079*side+.661*fall;
  const joint=front?-1.74+1.421*fall-.082*side:1.082-.8*stretch+.133*side+.69*fall;
  const toe=front?-.51+.48*fall:-.55-.07*side+.12*fall;
  thigh.position.x+=weight*(leg.restX+.032*side-thigh.position.x);
  thigh.position.y+=weight*(leg.restY-thigh.position.y);
  thigh.position.z+=weight*(leg.restZ-thigh.position.z);
  thigh.rotation.z+=weight*(pitch-thigh.rotation.z);
  shin.rotation.z+=weight*(joint-shin.rotation.z);
  foot.rotation.z+=weight*(toe-foot.rotation.z);
}

// Both the leg solver and spatial audio use the instant the foot plants.
export const hoofLead=kind=>kind==='Giraffe'?.14*tau:kind==='Elephant'?.178*tau:kind==='Hippo'?.226*tau:kind==='Wildebeest'?1.76:1.57;
export function hoofPhase(step,lead,run,front,side){
  return step+(front?0:lead+(2.92-lead)*run)+(side===1?0:PI-2.34*run);
}

// Tapered locks are part of the skinned mesh. Half face each side, bending
// from root to tip. Five triangles apiece keep the silhouette fine without
// another material or draw call. The dark core remains solid from end-on.
function lock(model,bone,base,weight,colour,index,section,dx,dy,bristled=false){
  const first=model.pos.length/3,c=new T.Color(colour);
  const spin=index*2.39996;
  const across=V(dx*cos(spin),dy*cos(spin),sin(spin));
  for(let j=0;j<4;j++){
    const [x,y,z,r]=section[j],centre=V(x,y,z);
    for(const sign of j===3?[0]:[-1,1]){
      model.skin(centre.clone().addScaledVector(across,r*sign),c,bristled?-6-j/3:-4,bone,Array.isArray(weight)?weight[j]:weight,base,.61+.21*j);
    }
  }
  for(let j=0;j<5;j++){
    const i=first+j;
    model.indices.push(i,i+1+j%2,i+2-j%2);
  }
}

// Sweep a folded shell outwards from the ear base. The same surface makes
// the dark inner bowl, rolled rim and the pale guard hair around the edges.
function pinna(model,bone,origin,side,g,w){
  const end=g?V(-.169,.117,.247*side):w?V(-.124,.035,.219*side):V(-.071,.201,.063*side);
  const axis=end.clone().normalize();
  const wide=V(0,Math.abs(axis.z),-side*axis.y).normalize();
  const along=axis.clone().cross(wide);
  const outside=new T.Color(g?0xcd9d66:w?0x43352a:0x2f2623);
  const inside=new T.Color(g?0x694439:w?0x423027:0x4e3629);
  const rim=new T.Color(g?0xe8d3af:w?0xb1997b:0xe1c8a8);
  const rings=!g&&!w?[.36,.431,.534,.612,.714,.816,.943,1,.989,.965,.944,.898,.808,.682,.411,.062]:g?[.24,.365,.512,.704,.863,.954,1,.991,.948,.866,.756,.642,.51,.385,.196,.038]:[.22,.49,.83,.99,1,.94,.72,.43,.07];
  const n=g?24:w?16:18,fringe=[];
  for(let i=0;i<rings.length;i++){
    const u=i/(rings.length-1),size=rings[i];
    const first=model.pos.length/3;
    for(let k=0;k<n;k++){
      const a=tau*k/n,r=cos(a),depth=sin(a);
      const bend=size*(r*r*(g||w?.039:.033)*along.x+depth*.008)+.024*sin(u*PI)*along.x;
      const p=origin.clone().addScaledVector(end,u)
        .addScaledVector(wide,r*size*(g?.081:w?.052:.049))
        .addScaledVector(along,bend);
      const c=(depth*along.x>0?inside:outside).clone()
        .lerp(rim,ease((Math.abs(r)-.45)*1.8)*.86+.12*sin(i*11.6+k)**2);
      if(g){
        const rim=Math.abs(r);
        const heel=.012*sin(3.28*u);
        p.x-=.012*u+.005*cos(u*12)*r;
        p.y+=.015*sin(4.733*u)+.011*sin(a+5*u)*size;
        p.z-=side*(.009*sin(u*14.4)+heel);
        if(rim>.907&&u>.077){
          fringe.push([p,r,u,k*52+i]);
        }
      }
      if(w){
        p.x+=.014*sin(8.41*u)+.009*depth;
        p.y+=.014*r*sin(3.21*u);
        c.lerp(outside,.631*ease((u-.72)*3.6));
        c.multiplyScalar(.751+.22*sin(6.213*k+9.171*u));
        if(Math.abs(r)>.82&&u>.4)fringe.push([p,r,u,k*41+i]);
      }
      if(!g&&!w){
        zebraEar(p,c,r,u,k,a,side,depth,depth*along.x<0);
        if(Math.abs(r)>.895&&u>.124)fringe.push([p,r,u,k*41+i]);
      }
      model.skin(p,c,g?-5.011-.73*max(0,depth*along.x):-1,bone,1,null,.48+.58*ease(u*1.7));
      if(i){
        const j=first+k,l=first+(k+1)%n;
        model.indices.push(j-n,l-n,j,l-n,l,j);
      }
    }
  }
  for(const [p,r,u,j]of fringe)earFuzz(model,bone,p,wide,along,r,side,u,j,!g);
}

function face(model,species,b) {
  const g=species==='Giraffe',w=species==='Wildebeest';
  const rows=g?
    [[1.594,4.36,.01,.01],[1.667,4.37,.127,.097],[1.773,4.369,.176,.148],[1.907,4.36,.176,.135],[1.972,4.342,.147,.124],[2.004,4.346,.133,.106],[2.063,4.328,.122,.098],[2.113,4.301,.112,.09],[2.215,4.246,.101,.091],[2.27,4.211,.082,.096],[2.332,4.191,.064,.084],[2.369,4.184,.043,.051],[2.379,4.178,.003,.003]]:
    null;
  muscle(model,species,rows?rows.map(([x,y,h,d])=>[x,y,0,h,d]):w?bullSkull:zebraSkull,b,2,ivory,g?-.25:w?bullAngle:muzzleAngle,16,3);
  const [mx,my]=g?[2.28,4.193]:w?[1.279,.985]:[1.493,1.329];
  const jaw=model.bone('jaw',b,[mx-.245,my+.061,0]);
  if(g){
    // The near edge of the cheek stays attached while the chin rotates
    // down and slides sideways. The lip overlaps the back of the tongue.
    model.sweep([
      [1.773,4.291,0,.015,.049,0],[1.855,4.285,0,.103,.115,.028],
      [1.952,4.26,0,.078,.098,.14],[2.057,4.232,0,.053,.072,.39],
      [2.116,4.195,0,.046,.069,.57],[2.176,4.161,0,.034,.071,.84],
      [2.239,4.135,0,.034,.082,.975],[2.283,4.126,0,.031,.083,1],
      [2.326,4.127,0,.023,.066,1],[2.347,4.134,0,.011,.036,1],[2.351,4.137,0,.002,.005,1]
    ],jaw,2,ivory,-.33,14,3,b);
    // A small line of wet pigment, tucked into the hinge of the lip.
    model.sweep([
      [2.103,4.221,0,.003,.058,0],[2.165,4.181,0,.013,.074,.14],
      [2.21,4.159,0,.015,.082,.27],[2.267,4.14,0,.009,.083,.45],
      [2.324,4.136,0,.004,.071,.49],[2.349,4.136,0,.001,.022,.51]
    ],jaw,-3,0x36221e,-.26,10,3,b);
  }else if(!w)grassLip(model,b,jaw);
  else bullLips(model,b,jaw);
  const [ex,ey]=g?[1.896,4.402]:w?[1.152,1.275]:[1.191,1.631];
  const eyes=model.bone('blink',b,[ex,ey,0]),nostrils=[];
  for(const s of [-1,1]){
    if(g){
      giraffeEye(model,b,eyes,s);
      nostrils.push(giraffeNose(model,b,s));
      crown(model,b,s);
      whiskers(model,b,jaw,s);
    }else if(!w){
      zebraEye(model,b,eyes,s);
      nostrils.push(zebraNose(model,b,s));
    }else{
      bullEye(model,b,eyes,s);
      nostrils.push(bullNostril(model,b,s));
      crescent(model,b,s);
    }
  }
  const ears=[];
  for(const s of [-1,1]){
    const [x,y]=g?[1.708,4.423]:w?[.981,1.368]:[1.046,1.746];
    const z=s*.081;
    const bone=model.bone('ear',b,[x,y,z]);
    ears.push(bone);
    pinna(model,bone,V(x,y,z),s,g,w);
  }
  return {ears,eyes,jaw,nostrils};
}

function bodyShape(species,seed,mat) {
  const m=new Form(seed);
  const g=species==='Giraffe', w=species==='Wildebeest';
  const trunk=m.bone('spine',null,[0,0,0]);
  const neck=m.bone('neck',trunk,g?[.775,2.48,0]:w?[.59,1.193,0]:[.506,1.166,0]);
  const poll=g?[1.749,4.357,0]:w?[1.04,1.324,0]:[1.04,1.625,0];
  const throat=g?m.bone('upper neck',neck,[1.213,3.334,0]):w?m.bone('throat',neck,poll):neck;
  const head=m.bone('poll',throat,poll);
  const tail=m.bone('tail',trunk,g?[-1.122,2.251,0]:w?[-.814,1.107,0]:[-.862,1.169,0]);
  muscle(m,species,profiles[species].map(([x,y,h,d])=>[x,y,0,h,d]),trunk,0,ivory,0,18,3);
  const angle=g?1.079:w ? .27:.699;
  const rows=necks[species].map(([x,y,h,d,a])=>[x,y,0,h,d,a]);
  const neckStart=m.pos.length/3;
  muscle(m,species,rows,neck,1,ivory,angle,15,3,trunk);
  const extend=(start)=>{
    if(!w&&!g)return;
    for(let i=start;i<m.pos.length/3;i++){
      const weight=g?ease((m.pos[3*i+1]-3.01)/.74):ease((m.pos[3*i]-.67)/.35);
      m.joints[4*i+2]=throat.slot;
      m.weights[4*i+2]=m.weights[4*i]*weight;
      m.weights[4*i]*=1-weight;
    }
  };
  extend(neckStart);
  const {ears,eyes,jaw,nostrils}=face(m,species,head);
  if(g)profile(m);
  if(w)bullProfile(m);
  if(!g&&!w)orbit(m);
  let tongue;
  if(g){
    tongue=m.bone('tongue',head,tongueRoot);
    // A dark tongue extends under the lip and curves around a side shoot.
    // Its bind-space bend follows the same contact point as the leaf tip.
    m.sweep([[2.326,4.139,0,.015,.026],[2.393,4.133,.004,.018,.023],
      [2.476,4.138,.011,.016,.019],[2.544,4.148,.017,.012,.017],
      [2.568,4.17,.007,.011,.015],[2.548,4.184,-.002,.009,.012],
      [2.528,4.175,-.006,.005,.007],[2.525,4.168,-.006,.001,.002]],
      tongue,-3,0x574053,-.37,10,4);
  }
  const legs=[];
  for(const f of [false,true])for(const s of [-1,1])legs.push(leg(m,species,trunk,f,s));
  const t=g?[-1.112,2.277,1.432]:w?[-.798,1.121,.916]:[-.864,1.186,.838];
  const tailRows=[[0,0,.04],[.065,.128,.033],[.103,.282,.022],[.122,.43,.019],[.137,.623,.014],[.153,.73,.01]];
  const tuft=w?[[.086,.32,.019],[.12,.481,.029],[.131,.682,.054],[.16,.857,.048],[.177,.987,.027],[.176,1.087,.001]]:
    [[.134,.557,.022],[.139,.633,.039],[.144,.78,.045],[.173,.904,.044],[.214,.997,.015],[.249,1.024,.001]];
  function tailPath(rows){
    return rows.map(([dx,dy,r])=>[t[0]-dx,t[1]-t[2]*dy,0,r,r*.83]);
  }
  const tailStart=m.pos.length/3;
  const brush=m.bone('tail tuft',tail,[t[0]-.129,t[1]-.51*t[2],0]);
  m.sweep(tailPath(tailRows),tail,-1,g?0x96603c:w?0x372c28:0xc1b09a,-PI/2,8,2);
  if(!g&&!w)for(let i=tailStart;i<m.pos.length/3;i++){
    const z=Math.abs(m.pos[i*3+2]),h=m.pos[i*3+1],x=m.pos[i*3];
    const f=ease((.016-.019*(1.11-h)-z)*243)*ease((-.847-x)*32);
    for(let k=0;k<3;k++)m.cols[3*i+k]*=1-.978*f;
  }
  m.sweep(tailPath(tuft),tail,-1,black,-PI/2,8,2);
  for(let j=0;j<(w?8:4);j++){
    const i=w?(j-3.5)*.57:j-1.5;
    m.sweep(tailPath(tuft.slice(1)).map(([x,y,z,r],k)=>[x+i*(.01+.005*k),y+sin(i*1.8)*k*.014,i*.017,r*.43,r*.48]),tail,-1,0x322720,-PI/2,5,1);
  }
  if(g){
    // Break up the brush with tapering strands, all sharing the two
    // weight fields below. A few ends carry a warm, sun-bleached tip.
    for(let j=0;j<34;j++){
      const phi=j*2.4,k=.61+.36*sin(j*19.76),end=.981+.085*cos(j*2.3);
      const rows=[];
      for(let a=0;a<5;a++){
        const f=a/4,spread=k*(.066+.044*f)*Math.sin(.42+2.17*f);
        const x=t[0]-.135-.076*f*f+spread*sin(phi+.62*f)-.049*f**3;
        const y=t[1]-t[2]*(.588+f*(end-.588));
        const z=spread*cos(phi+f*.817)+.039*f*f;
        const r=.0064*(1.01-f**3);
        rows.push([x,y,z,r,r*.81]);
      }
      m.sweep(rows,tail,-1,j%7===0?0x573a24:j%3===0?0x221912:0x34241d,-PI/2,4,1);
    }
  }
  for(let i=tailStart;i<m.pos.length/3;i++){
    const f=ease(((t[1]-m.pos[i*3+1])/t[2]-.32)/.38);
    m.joints[4*i+1]=brush.slot;
    m.weights[4*i]=1-f;
    m.weights[4*i+1]=f;
  }
  // A cropped mane with a serrated silhouette and tapered bristles.
  const maneStart=m.pos.length/3;
  const ridge=rows.slice(1,-1).map(([x,y,z,h,,a])=>V(x-sin(angle)*h,y+cos(angle)*h,a));
  const spine=new T.CatmullRomCurve3(ridge);
  const size=g?506:w?453:547;
  const crest=g ? .035:w ? .068:.063;
  const back=ridge.map(({x,y,z},i)=>{
    const r=crest*(i===0 || i===ridge.length-1 ? w?.45:.18:.85);
    const thick=w?.028:g?.017:.025;
    return [x-sin(angle)*thick,y+cos(angle)*thick,0,r,r*(w?.72:g?.731:.592),clamp(z)];
  });
  m.sweep(back,neck,g||w?-1:-6,g?0x58331e:w?black:0xf7f3ed,angle,12,4,trunk);
  // A short cropped core fills the space under the bristles. Colour the
  // short mane from the same individual coat as the neck underneath.
  if(!w)for(let i=maneStart;i<m.pos.length/3;i++){
    const peak=Math.cos((i-maneStart)%12*PI/6);
    if(!g)m.zone[3*i]=-6-.776*clamp((peak+.469)*.685);
    m.zone[3*i+2]*=(g?.626:.814)+.218*clamp((peak+.523)*.819);
  }
  for(let i=0;i<size;i++){
    const pt=spine.getPoint(i/size);
    const r=(g?.0067:w?.009:.0058)+(w?.003:.00202)*sin(i*12.42+seed);
    const h=(g?.064:w?.139:.091)*(.89+(w?.166:g?.058:.094)*sin(i*21.37+seed)+.056*cos(i*7.28)+(!w&&!g?.043*sin(i*.693):0))*
      (.49+.51*ease(min(i,size-i)/(size*.109)));
    const c=w?(i%3?0x26201d:0x423432):g?i%3?0x472a1b:0x684731:i%5?0xf2eee9:0xc9baac;
    const tilt=angle+(w?.354+.188*sin(i*5.61)+.08*cos(.171*i):.069+.116*cos(i*8.15));
    const z=sin(i*2.63)*crest*(w||g?.56:.769);
    const section=[[g?-.012:-.031,r],[h*.41,r*.77],[h*.8,r*.32],[h,0]].map(([dy,rad])=>
      [pt.x-sin(tilt)*dy-(w?.174:.064)*dy*(dy/h),pt.y+cos(tilt)*dy,z+(w?.213:g?.084:.124)*dy*sin(i*17.43),rad]);
    lock(m,neck,trunk,clamp(pt.z),c,i,section,cos(tilt),sin(tilt),!g&&!w);
  }
  extend(maneStart);
  const beard=w?m.bone('beard',head,[1.027,1.175,0]):null;
  if(w) {
    m.sweep([[1.025,1.221,0,.117,.063,0],[1.046,1.133,0,.143,.093,.18],
      [1.026,1.029,0,.117,.08,.592],[.992,.931,0,.084,.062,.862],
      [.965,.878,0,.043,.039,1],[.942,.818,0,.007,.012,1]],beard,-8,0xd5c8b5,-1.74,14,3,head);
    // A mat of down, then rougher two-tone guard hairs. Their roots
    // turn with the jaw and their tips follow the suspended beard.
    const weights=[.074,.473,.885,1];
    for(let i=0;i<524;i++){
      const f=i/524,x=.918+f*.243,z=.093*sin(i*3.63);
      const dy=.037*cos(i*11.91)+.025*cos(f*6.31),dx=.032*sin(i*14.9)+.019*cos(i*.137);
      const light=f>.57+.113*sin(i*1.177)||i%9===0;
      const c=light?(i%5===0?0x796550:i%2?0xbba489:0x928573):i%5?0x493b32:0x766855;
      const width=.0034+.0014*cos(i*3.37);
      const len=.362-dy-.098*f;
      const section=[0,.348,.696,1].map((u,k)=>[
        x+u*(dx-.052)-.046*u*u+.011*sin(i+u*4.41),
        1.193-u*len,z*(1+.172*sin(5.77*u))+.018*u*cos(i*4.221+.261*u),
        width*(k===3?0:1-.773*u)]);
      lock(m,beard,head,weights,c,i,section,1,0);
    }
    forelock(m,head);
  }
  const mesh=m.finish(mat);
  const mark=new T.Object3D();mark.position.set(g ? .46:.17,g?2.23:1.07,0);trunk.add(mark);
  mesh.name=species;
  return {mesh,mark,links:{trunk,neck,throat,head,tail,ears,eyes,jaw,nostrils,tongue,legs,brush,beard}};
}

export function mammal(species,seed,mat){
  const g=species==='Giraffe',w=species==='Wildebeest';
  const {mesh,mark,trunk,neck,throat,head,tail,ears,eyes,jaw,nostrils,tongue,legs,brush,beard}=
    animalShape(species,()=>bodyShape(species,g?4.05:w?2.36:1.04,mat),mat,seed);
  return {mesh,mark,head,individual(value){seed=value},pose(t,graze,stride,step,look,run=0,stalk=0,state={},height=null){
    const u=t*.933+seed;
    if(!w&&!g)graze=min(.905,graze);
    const attention=state.listen||0,brace=state.brace||0;
    const pause=ease((sin(u*.867)-.36)/.43)*(1-attention);
    trunk.scale.z=1+.012*sin(u*1.61+.17*sin(u*.71));
    const snip=.017*(.5+.5*sin(u*3.69))*sin(5.7*u);
    neck.rotation.z = (w?-1.29:g?-.124:-1.58)*graze + .036*sin(u*1.65)+.013*cos(u*2.51)+graze*snip;
    neck.rotation.y = (g ? .062:.13)*sin(.83*u)+look*.33;
    // Extend the flexible poll a little as the heavy head hangs low.
    if(w)throat.position.set(.45+.122*ease(graze),.131,0);
    head.rotation.y = look*.65+.125*sin(.919*u+1.)+.144*pause;
    head.rotation.z = (g?-.092:w ? .68:.716)*graze+.026*sin(u*2.56)+.014*sin(u*5.11);
    head.rotation.x = .061*cos(u*2.);
    tail.rotation.x=.16*cos(1.2*u)+.64*sin(u*9.33)*Math.pow(max(0,sin(u*.99)),9);
    tail.rotation.z=(w?-.36:-.19)+.092*sin(u*1.57);
    // Giraffes walk in lateral sequence. The hind foot on each side
    // leads the forefoot by about 14 percent of a full stride.
    const walk=stride*(1-run);
    const lead=hoofLead(species);
    const support=step+lead*.5-(g?.69:.57)*PI;
    const pressure=cos(2*support);
    const pivot=state.track?.turn?state.track.weight:0;
    const pitch=walk*(g?.013:.019)*sin(2*step-.65)+.045*run*cos(step);
    trunk.rotation.z=pitch;
    trunk.position.set(
      sin(pitch)*(g?2.18:1.02)+.009*sin(.69*u)*(1-stride),
      walk*(g?.032:.018)*(pressure-1.13)+run*(.033*cos(2*step)-.024),
      (walk+.63*pivot)*(g?.061:.024)*cos(support)+.009*sin(.84*u));
    trunk.position.y-=pivot*(g?.017:.012)*(1-pressure);
    // Take weight onto the hind legs, then let the chest drive forward.
    trunk.position.y-=.066*brace;
    trunk.rotation.z+=.048*brace;
    tail.rotation.z-=.21*brace;
    neck.rotation.z+=.11*attention-.14*brace;
    // The neck extends early in each forelimb stance, then dips at mid-stance.
    neck.rotation.x=walk*(g?.021:.014)*cos(support-.68);
    if(g){
      // Basu, Wilson & Hutchinson (2019), Fig. 2. Two cycles per
      // stride. Peak-to-peak neck excursion rises with walking speed.
      // Split the arc along the neck, with the poll following behind.
      const speed=min(1.3,max(.74,state.speed??1.015));
      const arc=(3.1+6.4*speed)*PI/360;
      const rhythm=2*step-1.041,hold=1-.887*walk;
      const dip=.089+.041*(speed-.91)+.026*sin(seed*3.4);
      neck.rotation.z=neck.rotation.z*hold+walk*(.844*arc*cos(rhythm)-dip)-pitch*.44;
      throat.rotation.z=.025*cos(u*1.31)*hold+walk*(.357*arc*cos(rhythm-.416)-.041);
      throat.rotation.y=.025*sin(.79*u)+look*.135;
      head.rotation.z+=-.68*throat.rotation.z+.31*dip*walk-.047-.033*graze;
    }else neck.rotation.z+=walk*.032*sin(2*step-1.29)-pitch*.65;
    head.rotation.z-=walk*(g?.031:.017)*sin(2*step-1.72)+pitch*.26;
    head.rotation.x-=neck.rotation.x*.82;
    neck.rotation.z-=run*((w?.18:.36)+.058*cos(step));
    if(w&&state.passage){
      const wet=state.foot?.soak??state.swim;
      neck.rotation.z+=.29*wet+.063*state.head;
      head.rotation.z+=.21*wet-.135*state.lift;
      trunk.position.y-=.095*state.impact;
      trunk.rotation.z+=.03*wet*sin(step)+.08*state.lift*cos(state.leap*PI);
      tail.rotation.z-=.27*state.lift;
    }
    if(w&&state.lock){
      head.rotation.z-=.73*state.lock;
      head.rotation.y*=1-.88*state.lock;
      neck.rotation.z+=.09*state.lock+.19*state.lunge;
      trunk.position.y-=.12*state.lock;
      trunk.rotation.z-=.08*state.lock;
    }
    if(w&&state.spar){
      const press=state.press,force=state.strain||0;
      // The bulls turn the crowns out of one another's way and lean
      // onto the curved bases. Dampen the forage bob under pressure.
      head.rotation.z+=press*(-.158+.021*force-.025*cos(t*3.384)-head.rotation.z);
      neck.rotation.z+=press*(-.842+.016*sin(3.27*t)+.028*force-neck.rotation.z);
      head.rotation.y*=1-.966*press;
      neck.rotation.y*=1-.962*press;
      head.rotation.x+=press*(.303+.067*sin(4.1*t)-head.rotation.x);
      neck.rotation.x*=1-.91*press;
      trunk.position.y-=.085*press;
      trunk.rotation.z-=.067*press;
    }
    tail.rotation.x+=walk*.14*cos(support-1.02);
    brush.rotation.x=.20*sin(u*1.69)+.19*walk*cos(support-1.83)
      +.39*sin(u*9.33-1.38)*max(0,sin(u*.99-.15))**8;
    brush.rotation.z=.11*sin(1.57*u-1.42)+.09*walk*sin(2*step);
    tail.rotation.z-=run*.68;
    if(g){
      // The long brush follows a beat after the shorter dock. It streams
      // out behind a walking animal and hangs freely as it slows down.
      const swat=max(0,sin(u*1.187+.33))**10;
      tail.rotation.z-=.047+.169*walk+.041*walk*sin(2*step-.31)+.17*swat;
      tail.rotation.x+=.226*walk*cos(support-.671);
      brush.rotation.x+=.163*walk*cos(support-1.84);
      brush.rotation.z+=.17-.088*walk+.062*cos(2*step-2.8)*walk-.106*swat;
    }
    // The blink rate drifts independently of the step phase. Chewing
    // slows while watching and pauses when the herd is in flight.
    const blink=sin(.92*u+.25*sin(.61*u)+seed*2.38);
    eyes.scale.y=1-.98*ease((blink-.993)*145)*(1-attention);
    const chewing=(1-run)*(1-.82*stride)*(.47+.53*graze)*(1-pause)*(1-attention);
    const chew=u*5.13+.48*sin(u*.81);
    jaw.rotation.z=-.031*chewing*(1+cos(chew));
    jaw.rotation.y=.029*chewing*sin(chew);
    for(const nose of nostrils)nose.scale.y=.963+.092*sin(2.12*u)+.046*stride;
    if(g){
      const b=state.browse;
      const contact=b?state.branchContact??b.settled:0;
      const bite=contact*(b?.pick||0);
      tongue.scale.set(max(.018,bite),max(.046,bite),max(.044,bite));
      if(b&&contact>0){
        const reach=b.reach*contact;
        const pose=reachPose(b.tree,b.pull);
        const track=(angle,aim)=>angle+(aim-angle)*reach;
        trunk.position.multiplyScalar(1-reach);
        trunk.rotation.z*=1-reach;
        neck.rotation.set(neck.rotation.x*(1-reach),neck.rotation.y*(1-reach),track(neck.rotation.z,pose.neck));
        throat.rotation.set(0,throat.rotation.y*(1-reach),track(throat.rotation.z,pose.upper));
        head.rotation.set(head.rotation.x*(1-reach),head.rotation.y*(1-reach),track(head.rotation.z,pose.poll));
        const molars=b.chew*contact;
        jaw.rotation.z=track(jaw.rotation.z,-.075*bite)-.032*molars*(1+sin(b.t*6.36));
        jaw.rotation.y=track(jaw.rotation.y,0)+.037*molars*cos(b.t*6.36);
      }
    }
    if(beard){
      // Weight hangs below the lower jaw, responding a beat behind the poll.
      const pitch=trunk.rotation.z+head.rotation.z+neck.rotation.z+throat.rotation.z;
      beard.rotation.z=-.821*pitch+.024*sin(2.5*u)+.068*walk*cos(support-1.3)-.268*run;
      beard.scale.y=1-.128*graze-.133*(state.press||0);
      beard.rotation.x=-.045*cos(u*2.-.47)+.039*walk*cos(support-1.28)-.436*head.rotation.x;
    }
    for(let i=0;i<2;i++){
      const flick=max(0,sin(1.68*u+1.71*i+.42*sin(.97*u)))**18;
      ears[i].rotation.y=(i?1:-1)*(.12*sin(1.13*u+i)+.57*flick*cos(21*u))+.19*look;
      ears[i].rotation.z=.11*sin(1.27*u+2.8*i)+.23*flick+attention*(i?-.15:.15);
      ears[i].rotation.y+=attention*look*.52;
      if(state.earTurn&&i===1){
        ears[i].rotation.y+=1.26*state.earTurn;
        ears[i].rotation.z-=.52*state.earTurn;
      }
      if(!g&&!w)ears[i].rotation.y-=(i?1:-1)*(.448+.277*sin(1.15*u+i*5.29))*(1-attention);
    }
    if(state.shelter){
      const {hear,check,touch,answer,load,brake}=state.shelter;
      // Rock onto the grounded hind leg, then let the shoulders take
      // the last short stride. The hoof solver keeps the plants fixed.
      const shift=.033*load-.03*brake;
      trunk.rotation.z+=shift;
      trunk.position.x+=1.02*shift-.052*load+.064*brake;
      trunk.position.y-=.036*load+.041*brake;
      trunk.position.z-=.033*load-.024*brake;
      neck.rotation.z+=.045*load-.028*brake;
      // Break off chewing on alert and keep the lips together for the
      // brush. The foal tilts its cheek up before the eyelid closes.
      const still=max(check,touch,hear);
      jaw.rotation.y*=1-still;
      jaw.rotation.z=jaw.rotation.z*(1-still)+(state.young ? .088 : .013)*still;
      if(touch){
        const small=state.young;
        neck.rotation.y+=touch*((small?-.04+.032*answer:-.38)-neck.rotation.y);
        head.rotation.y+=touch*((small?-.09+.083*answer:-.54)-head.rotation.y);
        neck.rotation.z+=touch*((small?.05+.042*answer:-.23+.024*answer)-neck.rotation.z);
        head.rotation.z+=touch*((small?-.015+.062*answer:.15)-head.rotation.z);
        if(small){
          head.rotation.x+=.161*answer;
          eyes.scale.y*=1-.951*ease((answer-.21)/.79);
        }
      }
      ears[0].rotation.y+=.83*hear-.45*check;
      ears[1].rotation.y+=.17*hear+.64*check;
      ears[0].rotation.z+=.24*hear;
      head.rotation.x+=.084*check;
      tail.rotation.x+=.39*hear*sin(7*u);
    }
    // Keep these radians per metre in step with the population clock.
    const metres=tau/((g?2.72:w?4.5:4.63)*(1-run)+1.84*run);
    const push=state.launch&&state.launch.age+state.launch.duration<.06;
    const ground=height&&(state.track||push)?{c:cos(mesh.rotation.y),s:sin(mesh.rotation.y),
      cp:cos(mesh.rotation.z),sp:sin(mesh.rotation.z),size:mesh.scale.x,at:mesh.position,height}:null;
    for(const leg of legs) {
      const phase=hoofPhase(step,lead,run,leg.front,leg.side);
      hoofCycle(leg,trunk,phase,stride,run,metres,g,seed,state.track,lead,ground);
      if(w&&state.passage&&state.launch)gather(leg,state.launch);
    }
  }};
}

export function addWildlife(scene,{height,along,nearest,length},population) {
  let seed=89065;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const group=new T.Group();group.name='Mara wildlife';scene.add(group);
  const targets=[], updates=[], mats={};
  function add(species,station,lateral,heading,size,grazes,looks=0,walk=0) {
    // Heading is local to the road. Zero faces the right verge.
    if(station>=length)return;
    const {x,z,angle:roadAngle}=along(station,lateral);
    const angle=roadAngle+heading;
    const dirX=cos(angle),dirZ=-sin(angle);
    const g=species==='Giraffe',reach=(g?2.5:1.65)*size;
    // Keep the nose and the hindquarters clear of the road even at full stride.
    const road=nearest(x,z);
    if(min(road.dist,road.branch??Infinity)<3.15+reach+walk*2.91)return;
    const phi=rand()*tau;
    const {mesh,mark,head,pose}=mammal(species,rand()*12,mats[species]??=coat(species));
    const [bodyTarget,headTarget]=landmarks(species,mark,head);
    group.add(mesh);
    mesh.scale.setScalar(size);
    mesh.rotation.y=angle;
    const cue=station-38-phi*1.4;
    let start=null,last=-1;
    updates.push((t,metres,cx,cz)=>{
      const distance2=(x-cx)**2+(z-cz)**2;
      if(distance2>295**2){
        mesh.visible=false;
        start=null;
        return;
      }
      if(distance2<125**2)targets.push(bodyTarget,headTarget);
      if(mesh.visible&&t>=last&&t-last<(distance2>145**2 ? .15 : distance2>70**2 ? .052 : 0))return;
      last=t;
      mesh.visible=true;
      mesh.castShadow=distance2<100**2;
      const a=phi+t*.57;
      // Trigger by distance along the road. Movement finishes in real time
      // even when the visitor pulls up or opens the field camera.
      if(metres<cue)start=null;
      else if(start===null||t<start)start=t-(metres-cue)/7;
      const k=start===null?0:clamp((t-start)/5.71);
      const stride=ease(k*7)*ease((1-k)*7)*walk;
      const forward=(ease(k)-.5)*walk*5.82;
      const px=x+dirX*forward,pz=z+dirZ*forward;
      const span=(g ? .81 : .56)*size;
      const fwd=height(px+span*dirX,pz+span*dirZ);
      const back=height(px-span*dirX,pz-span*dirZ);
      const ground=(fwd+back)*.5;
      const step=forward*(g?2.72:species==='Wildebeest'?4.5:4.63)/size+phi;
      mesh.position.set(px,ground-.009,pz);
      mesh.rotation.z=Math.atan2(fwd-back,2*span);
      let graze=grazes ? .94-.89*ease((sin(a*.7)-.58)*3):.042*(1.+sin(a));
      let gaze=looks*(.89+.13*sin(a*.74));
      pose(t,graze*(1.-.82*stride),stride,step,gaze);
    });
  }

  // These individuals are shared with self-drive. The same clock
  // advances when the jeep has left or the guest changes seats.
  let preparedShadow=false;
  for(const a of gateFamily(population)){
    const species=a.kind;
    const {mesh,mark,head,pose}=mammal(species,a.phase,mats[species]??=coat(species));
    const points=landmarks(species,mark,head);
    mesh.scale.setScalar(a.size);group.add(mesh);
    if(!preparedShadow&&species==='Zebra'){
      // Prepare a skinned shadow in the first pass. The projection still
      // clips outside its bounds. Restore ordinary culling straight away.
      preparedShadow=true;
      mesh.frustumCulled=false;
      const done=mesh.onAfterShadow;
      mesh.onAfterShadow=function(...args){
        this.frustumCulled=true;this.onAfterShadow=done;
        done.apply(this,args);
      };
    }
    updates.push((t,metres,cx,cz)=>{
      if(metres>430){mesh.visible=false;return}
      const now=reserveTime();
      const q=a.pose(now);
      const range=Math.hypot(cx-q.lx,cz-q.lz);
      mesh.visible=range<261;
      if(!mesh.visible)return;
      mesh.castShadow=range<90;
      if(range<122)targets.push(...points);
      const camera=fromGate(cx,cz);
      const {graze,look}=watching(q,camera.x,camera.z,range);
      const r=(species==='Giraffe'?.82:.57)*a.size;
      const dx=r*cos(q.localAngle),dz=-r*sin(q.localAngle);
      const f=height(q.lx+dx,q.lz+dz),b=height(q.lx-dx,q.lz-dz);
      mesh.position.set(q.lx,(f+b)*.5-.009,q.lz);
      mesh.rotation.set(0,q.localAngle,Math.atan2(f-b,2*r),'YXZ');
      pose(now,graze,q.stride,q.step,look,0,0,q,height);
    });
  }
  // Preserve variation of the older, separately composed encounters.
  for(let i=0;i<6;i++)rand();

  // A quiet family at the westward bend.
  add('Giraffe',329,-23,.64,.98,false,-.19,.46);
  add('Giraffe',340,-18,-.31,.64,false,-.38);

  // The migration. The lead zebra and giraffe hold their ground while their
  // companions walk, leaving a stable composition for the field camera.
  add('Zebra',688.5,-7.3,.86,.97,true,.04,.23);
  add('Zebra',697,-7.5,-.34,1,false,-.71);
  add('Zebra',706,-13.5,.32,.87,true,.04);
  add('Giraffe',701,11.3,3.46,1,false,.16);
  add('Giraffe',717,24.3,2.76,.79,false,.29,.72);
  for(const [s,l,dir,look] of [[714,-16,.69,-.68],[721,-15,.56,-.51],[727,-18,.87,.1],[732,-13,1.11,-.41],[744,-17,.729,-.65],[752,-19,1.04,.14]]) {
    add('Wildebeest',s,l,dir,.92+.17*rand(),rand()>.6,look,.34+rand()*.53);
  }
  add('Wildebeest',690.3,-16.8,.57,1.04,false,-.46);
  add('Wildebeest',1042,13,2.12,.9,true);
  add('Wildebeest',1054,17,1.77,1.02,false,.55,.79);

  // A second grouping reverses the sightlines to reward looking both ways.
  add('Giraffe',1348,-9.7,-.25,1.01,false,-.44,.54);
  add('Giraffe',1361,-15,.45,.78,false,-.33,.32);
  add('Zebra',1345,9.3,2.84,.97,true,.12);
  add('Zebra',1352,12.4,3.62,.93,false,.68,.58);
  add('Zebra',1368,23,3.91,1.05,true);
  add('Zebra',1610,-16.7,.88,.95,true,.22,.28);
  add('Zebra',1621,-21.5,1.89,.91,false,-.61);
  add('Wildebeest',1967,9.3,3.08,1.09,false,.72,.39);
  add('Wildebeest',1972,16.6,2.75,1.03,true,.05,.28);
  add('Wildebeest',1981,12.8,2.33,.78,false,.56,.73);
  add('Zebra',1976,-10.7,.78,1.07,true,.14,.19);
  add('Giraffe',2237,22,3.19,.94,false,.18,.68);

  const update=(t,metres,cx,cz)=>{
    if(cx===undefined||cz===undefined)({x:cx,z:cz}=along(metres));
    targets.length=0;
    updates.forEach(move=>move(t,metres,cx,cz));
  };
  update(0,0);
  return {update,targets};
}
