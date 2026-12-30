// Anatomical surface for the herd. Bind space is in metres with the
// head facing +X. Every fan folds over its own second, softer joint.
import {Vector3,Color,CatmullRomCurve3,MathUtils} from 'three';
import {muscle} from './mantle.js';
import {proboscis} from './heavy.js';
const {PI,cos,sin,abs,max,exp}=Math,tau=PI*2;
const {smoothstep}=MathUtils;
const V=(...a)=>new Vector3(...a);
const gauss=x=>exp(-x*x);
const hash=x=>MathUtils.euclideanModulo(3178.529*sin(87.534*x),1);
const skin=new Color(0x867e73),warm=new Color(0x8a7969),scuff=new Color(0x62554a);
const leather=new Color(0x725e50),rim=new Color(0x786656);

function join(m,first,n,reverse=false){
  for(let i=0;i<n;i++){
    const p=first+i,q=first+(i+1)%n;
    if(reverse)m.indices.push(p-n,p,q,q,q-n,p-n);
    else m.indices.push(p-n,q,p,p-n,q-n,q);
  }
}

// Curved keratin plates set into the rounded front of the pad. Their
// bottom edge is above the sole. Each rim fades back into thicker skin.
export function nails(m,foot,x,z,fore){
  const count=fore?4:3,n=13,side=z<0?-1:1;
  const horn=new Color(0x938474),rim=new Color(0x655548);
  for(let i=0;i<count;i++){
    const offset=i-(count-1)*.5;
    const a=side*(offset*(fore?.555:.618)+.06);
    const width=(.295-.027*abs(offset))*(1+.029*sin(7.34*a+m.seed));
    const h=.101-.012*abs(offset)+.004*sin(m.seed+3.27*i+side);
    for(let row=0;row<=7;row++){
      const v=row/7;
      for(let k=0;k<n;k++){
        const u=2*k/(n-1)-1;
        const theta=a+width*u*(.952+.084*sin(PI*v)-.17*v*v);
        const y=.017+.005*u*u+v*h*(1-.29*u*u);
        const border=1-smoothstep(abs(u),.79,1);
        const r=.218+.023*sin(.41+2.35*v)-.009*v+.013*border-.022*(1-border)-.018*v**7;
        const p=V(x+.062+r*cos(theta),y,z+.962*r*sin(theta));
        const colour=horn.clone().lerp(rim,.18+.53*v**3+.46*(1-border));
        const j=m.pos.length/3;
        m.skin(p,colour,-1,foot,1,null,.707+.074*hash(i*54+k)+.169*v);
        if(k&&row)m.indices.push(j-n-1,j-1,j,j-n-1,j,j-n);
      }
    }
  }
}

function pinna(m,head,s,young){
  const seed=m.seed+5.29*s;
  const hinge=m.bone('pinna',head,[1.63,2.75,.376*s]);
  const fold=m.bone('ear tip',hinge,[1.33,2.67,.863*s]);
  const fringe=m.bone('ear fringe',fold,[1.211,2.475,1.031*s]);
  const width=(young?.852:1.012)*(.917+.134*hash(seed*.473));
  const depth=(young?.824:1.016)*(.973+.049*hash(seed));
  const fall=young?.035+.076*hash(seed*1.107):.048+.106*hash(seed*1.107);
  // Broad forehead attachment, rolled upper lip, scalloped back edge,
  // and a lower point which hangs loose of the shoulder.
  const shape=[
    [1.68,2.984,.314],[1.507,3.124,.475],[1.282,3.189,.744],[1.054,3.178,.985],
    [.812,3.105,1.246],[.597,2.959,1.305],[.516,2.778,1.286],[.566,2.551,1.27],
    [.683,2.399,1.243],[.884,2.264,1.169],[1.103,2.053,1.039],[1.284,1.875,.918],
    [1.436,1.761,.788],[1.541,1.756,.684],[1.612,1.856,.556],
    [1.678,2.019,.471],[1.771,2.253,.451],[1.789,2.498,.38],[1.775,2.917,.298]
  ];
  const border=new CatmullRomCurve3(shape.map(p=>V(...p)),true);
  const n=128,rings=27;
  const nick=.28+.158*hash(seed*.18);
  for(let j=0;j<=rings;j++){
    const t=j/rings,edge=smoothstep(t,.74,1);
    const start=m.pos.length/3;
    for(let i=0;i<n;i++){
      const u=i/n,q=border.getPoint(u);
      const p=V(1.316,2.584,.744).lerp(q,t);
      const outside=smoothstep(p.z,.69,1.1);
      const ripple=.0076*sin(193*u+seed)+.009*cos(273*u)+.019*cos(63*u+seed);
      const bite=(gauss(129*(u-nick))+.41*gauss(181*(u-nick-.031))+.49*gauss(93*(u-.498-.061*hash(seed))))*(young?.023:.109);
      const lower=1-smoothstep(p.y,1.79,2.93);
      const crest=smoothstep(p.y,2.747,3.03);
      // A heavy sheet hangs from the temple. Long folds converge below
      // the eye, with a softer secondary curl following the rear margin.
      const lobe=smoothstep(p.z,.35,.764);
      const roll=gauss((t-.916)*18)*crest*lobe;
      const vein=p.z-.44+.326*(p.y-2.527)+.073*sin(p.y*5.28+.71*seed);
      const heel=1-smoothstep(p.y,1.744,2.219);
      const drape=(.61*lower+.21+.18*edge)*(1-.72*heel);
      const pleat=sin(15.3*vein+seed)+.44*sin(28.1*vein+seed*.91+2*p.y);
      const cup=gauss((p.y-2.64)*2.41)*gauss((p.z-.948)*3.34);
      const wave=(.55*sin(24*u+seed)+.31*sin(56*u-3*t+seed)+.12*sin(73*u+s))*(1-.68*heel);
      p.x+=.056*edge*wave+.03*edge*lower+.082*crest*edge+.046*sin(6.51*p.y+seed);
      p.x+=.051*roll+.051*pleat*drape*lobe-.055*cup;
      const furrows=.69*sin(28*u+1.57*t+seed)+.31*sin(57*u+t*5.42+seed*.28);
      p.x+=.078*bite*edge+.061*furrows*edge*lower;
      p.x+=(.056*gauss((p.z-.55)*16)-.088*gauss((p.z-.679)*14))*(1-.92*heel);
      p.x+=.033*heel*edge+.024*gauss((t-.952)*31)*lobe;
      p.y-=.045*crest*edge*edge-.047*roll-.152*bite*edge;
      p.y=2.731+(p.y-2.731)*depth+outside*edge*ripple-fall*lower-.051*wave*edge;
      p.z=.376+(p.z-.376)*width+edge*(ripple-bite)*outside-.046*edge*crest;
      const weight=smoothstep(p.z,.612,1.288);
      p.z+=.079*lobe+.066*gauss((p.z-.672)*5.41)*smoothstep(p.z,.394,.62);
      p.z+=.029*pleat*drape+.103*lower;
      const undulation=sin(4.311*p.y+1.289*seed);
      p.z+=.143*gauss((p.x-1.583)*10.67)*lobe+.038*undulation*edge;
      p.x+=.028*gauss((p.z-.71)*6.32)*cos(17.234*p.y+.31*seed);
      p.y+=.042*edge*crest-.023*undulation*lower;
      p.x-=.065*edge*lower*lobe;
      if(young)p.y-=.091*lower;
      p.z+=.099*lower*(1-smoothstep(p.x,1.43,1.78))*(1-smoothstep(p.y,1.77,2.11));
      // Curl over the scapula without letting the shoulder penetrate
      // the thin lower membrane when the outer ear lags a head turn.
      p.z+=.186*(1-smoothstep(p.x,1.033,1.571))*smoothstep(p.z,.39,.743);
      // Gather the sheet into a long fold below the rolled crest.
      // Pin the top to the temporal ridge and leave the lower lobe free.
      const high=gauss((p.y-2.96+.207*(p.z-.61)+.029*wave)*12);
      const line=p.x-1.459+.328*(p.y-2.424)-.041*sin(p.y*7.6+seed);
      const valley=gauss(line*14)*(1-.35*lower);
      const ridge=gauss((line-.119)*12.8);
      const crimp=lobe*(.052*ridge-.066*valley+.039*high-.029*cup+.02*pleat*drape);
      p.x+=crimp-.052*edge*outside;
      p.z+=crimp+.019*wave*edge+.04*roll;
      p.y-=.052*lower*outside+.045*edge*weight+.014*wave*lower;
      p.y+=.111*heel*outside+.154*lower*weight*edge;
      const loose=(1-smoothstep(p.y,1.998,2.73))*smoothstep(t,.25,.95);
      p.z*=s;
      const color=skin.clone().lerp(warm,.14+.23*lower).lerp(rim,edge*.38).lerp(scuff,8*bite);
      const pigment=.754+.27*lobe+.157*crest+.04*pleat+.113*roll-.148*cup
        -.175*gauss((t-.731)*19)*crest+.146*edge*crest-.088*edge*lower
        +lobe*(.119*ridge-.212*valley+.076*high);
      // Store the taper on the existing ear attribute. This follows
      // the moving silhouette even when the outer rim curls inwards.
      m.skin(p,color,4+.5*edge,fold,weight,hinge,pigment);
      const k=m.weights.length-4;
      m.weights[k]=weight*(1-loose);
      m.weights[k+2]=weight*loose;
      m.joints[k+2]=fringe.slot;
    }
    if(j)join(m,start,n,s>0);
  }
  return {hinge,fold,fringe};
}

function eye(m,head,s,young){
  // Closely spaced wrinkles are part of the face. The visible opening
  // is almond-shaped, with a fine upper lid folded over the globe.
  const x=2.03,y=2.505,z=.411;
  const lid=m.bone('lid',head,[x,y,s*z]);
  const size=young?.969:.852;
  const point=(u,h,d)=>V(x+.72*u+.64*d,y+h+.205*u,s*(z-.64*u+.72*d));
  const n=38;
  const levels=[
    [.005,-.010,0x120e0c],[.188,.001,0x181515],[.275,.002,0x554131],
    [.342,-.004,0x422e25],[.388,.004,0x493b32],[.53,.007,0x716153],
    [.649,-.002,0x5b4c41],[.856,-.001,0x796d60],[1.097,-.038,0x7e746b]
  ];
  levels.forEach(([r,d,c],k)=>{
    const off=m.pos.length/3;
    for(let i=0;i<n;i++){
      const a=tau*i/n,h=sin(a),u=cos(a);
      const pinch=1-.24*abs(u)*(1-smoothstep(r,.21,.94));
      const f=.018*h*gauss((r-.57)*5);
      const p=point(.132*u*r*size,.066*h*r*pinch*size,d+f+.003*sin(3*a));
      const w=1-smoothstep(r,.31,.81);
      m.skin(p,new Color(c),k<4?-2:2,lid,w,head,.907+.11*h);
    }
    if(k)join(m,off,n,s<0);
  });
  const spec=point(.004,.0065,.012);
  m.oval(lid,0xcbd2d2,...spec.toArray(),.0058,.0042,.0042,0,7,-3);
  // Fine, sparse lashes, lit at the tip. Close the upper lid with them.
  for(let i=-11;i<=11;i++){
    const r=i/11,v=hash(i+2.723*s),u=r*.034*size;
    const h=.009+.014*(1-r*r),reach=.014+v*.021;
    const p=point(u,h,.011),tip=point(u-.004+.008*r,h+.014*v,reach+.009);
    const tint=new Color(i%3?0x372a22:0x251e18);
    const k=m.pos.length/3;
    for(const q of [p,point(u+.0029,h,.013),tip])m.skin(q,tint,-1,lid,.94,head,.96);
    m.indices.push(k,k+1,k+2);
  }
  // A ridge integrated into the orbital fold, well above the opening.
  m.sweep([[1.845,2.61,s*.389,.007,.014],[1.946,2.623,s*.426,.046,.039],
    [2.033,2.619,s*.379,.049,.038],[2.109,2.597,s*.311,.048,.028],
    [2.159,2.555,s*.241,.009,.01]],head,2,0x817468,-.173,14,3);
  return lid;
}

function tusk(m,head,s){
  const main=hash(3.54*m.seed+1),side=hash(m.seed+4.03*s);
  const worn=hash(8.446*m.seed+4*s);
  const length=(.728+.621*main+.128*side)*(worn>.91?.862:1);
  const curve=-.053+.166*hash(m.seed+.563)+.083*side;
  const offset=.154+.133*hash(m.seed+7.368)+.085*(side-.5);
  const radius=.069+.029*main+.007*side;
  const tip=.008+.014*hash(m.seed+1.633*s)+(worn>.91?.016:0);
  const n=22,base=new Color(0x7d6952),end=new Color(0xeadcc5);
  // Tangents follow the falling then rising ivory to keep a circular
  // cross section. Two tusks never have exactly the same length.
  for(let i=0;i<=33;i++){
    const t=i/33,first=m.pos.length/3;
    const x=1.945+t*length;
    const y=2.18-.966*t+.512*t*t+curve*t**3;
    const z=s*(.251+offset*t-(.102+.073*side)*t**4);
    const dy=-.966+1.024*t+3*curve*t*t;
    const sideAxis=V(-dy,length,0).normalize();
    const mid=V(x,y,z);
    const r=(radius*(1-t)**.79+tip*t)*(1-.958*smoothstep(t,.958,1));
    for(let j=0;j<n;j++){
      const a=tau*j/n;
      const q=mid.clone().addScaledVector(sideAxis,r*cos(a));
      q.z+=r*sin(a);
      const c=base.clone().lerp(end,smoothstep(t+.033*sin(3*a+s),.178,.471));
      m.skin(q,c,-1,head,1,null,.868+.145*cos(a)+.047*sin(a*8+2*t)+.028*sin(91*t)+.04*cos(57*t+a*2));
    }
    if(i)join(m,first,n);
  }
}


function skull(m,b,young){
  const start=m.pos.length/3;
  m.sweep([
    [.58,2.295,0,.328,.39,0],[1.012,2.384,0,.612,.652,.08],
    [1.284,2.46,0,.681,.573,.36],[1.542,2.495,0,.698,.561,.79],
    [1.773,2.545,0,.695,.581,.991],[1.929,2.513,0,.653,.501],
    [2.031,2.485,0,.595,.453],[2.124,2.46,0,.517,.373],
    [2.21,2.465,0,.358,.27],[2.287,2.448,0,.274,.18],[2.317,2.434,0,.097,.072],
    [2.335,2.433,0,.004,.006]
  ],b.head,2,0x877e72,0,48,5,b.body);
  for(let j=start;j<m.pos.length/3;j++){
    const k=j*3,x=m.pos[k],y=m.pos[k+1],z=m.pos[k+2],d=abs(z);
    const orbit=gauss((x-2.036)*9.38)*gauss((y-2.502)*13.31);
    const temple=gauss((x-1.886)*8.63)*gauss((y-2.778)*5.13);
    const cheek=gauss((x-1.954)*8)*gauss((y-2.26)*6);
    const ridge=gauss((x-2.02)*9)*gauss((y-2.659)*11);
    const dome=smoothstep(y,2.75,3.18);
    const root=smoothstep(x,1.26,1.81);
    const brow=gauss((y-2.684+.14*(x-2))*8.57)*gauss((x-2.067)*6.18);
    const bridge=gauss(d*5.43)*gauss((x-2.17)*4.16);
    const occ=1-.223*orbit-.17*temple-.112*brow;
    const lift=young?-.042:-.062;
    const cap=gauss((x-1.715)*5.32)*gauss(d*3.35);
    const notch=gauss((x-1.47)*6.94)*gauss((y-2.609)*3.57);
    const slope=gauss((x-2.086)*7.44)*gauss((y-2.841)*6.26);
    m.pos[k]+=.038*gauss((y-2.83)*8)*gauss(d*6)*root-.067*brow+.071*bridge-.017*slope;
    m.pos[k+1]+=root*dome*(lift+.046*cap+.036*sin(d*7.92)-.042*slope+.018*sin(17*x+m.seed));
    m.pos[k+2]*=1-.164*orbit-.183*temple+.197*cheek+.146*ridge+.164*dome*root+.053*brow-.063*notch;
    m.zone[k+2]*=occ;
    // A hard crown flanked by temple hollows, and a less hollowed
    // profile on a calf. Carry the bulge of the jowl back to the fan.
    m.pos[k+2]*=1+(young?.074:.047)*root*gauss((y-2.247)*5.36)*gauss((x-1.782)*6.84);
    m.pos[k+1]+=.054*dome*gauss((x-1.933)*9.7)*root;
    if(young)m.pos[k+2]*=1+.085*dome*root;
    m.pos[k+1]-=.033*gauss((x-1.867)*4.4)*gauss((y-1.907)*6.9);
    m.pos[k]+=(.031+.01*sin(16.8*y))*gauss((x-2.142)*7.13)*dome;
  }
  for(const s of [-1,1]){
    // The bulge above the ivory belongs to the skull, and narrows
    // into the base of the tusk. Calves have no exposed ivory.
    if(young)continue;
    const r=1.071;
    m.sweep([[1.774,2.307,s*.238,.137,.146],[1.926,2.231,s*.259,.169*r,.139*r],
      [2.034,2.142,s*.267,.143*r,.113*r],[2.123,2.034,s*.275,.104*r,.091*r],
      [2.15,2.034,s*.288,.061*r,.062*r],[2.151,2.028,s*.29,.012,.019]],
    b.head,2,0x817365,-.746,18,3);
  }
}

export function elephant(m,b,young,hide){
  const ears=[],folds=[],fringes=[],eyes=[];
  skull(m,b,young);
  for(const s of [-1,1]){
    const {hinge,fold,fringe}=pinna(m,b.head,s,young);
    ears.push(hinge);folds.push(fold);fringes.push(fringe);
    eyes.push(eye(m,b.head,s,young));
    if(!young)tusk(m,b.head,s);
  }
  const trunk=proboscis(m,b.head,hide);
  return {ears,folds,fringes,eyes,...trunk};
}

// A shallow saddle between the shoulder blade and rump, with the
// sloping barrel carried low between the legs. Age changes the outline.
export function barrel(m,body,hide,calf){
  const sway=hash(m.seed+37);
  const profile=[
    [-1.966,1.905,.021,.034],[-1.867,1.914,.491,.344],[-1.638,1.94,.815,.578],
    [-1.344,2.027,.969,.715],[-1.107,2.036,1.024,.788],[-.793,2.021,.948,.838],
    [-.494,1.965,.908,.861],[-.17,1.946,.936,.874],[.162,1.969,.978,.861],
    [.496,2.019,1.051,.827],[.792,2.077,1.091,.787],[1.086,2.112,.987,.696],
    [1.344,2.183,.83,.575],[1.555,2.229,.332,.366],[1.614,2.237,.047,.062]
  ];
  muscle(m,'Elephant',profile.map(([x,y,h,w])=>[x,y,0,h,w]),body,0,hide,0,39,4);
  // Vary the shoulder blade and barrel after joining the skin. This
  // preserves one topology while allowing narrower, rounder calves.
  m.shapeMantle=start=>{for(let j=start*3;j<m.pos.length;j+=3){
    const x=m.pos[j],y=m.pos[j+1],z=m.pos[j+2];
    const rr=gauss((x+1.027)*2.6),flank=gauss((x+.302)*2.01);
    const scapula=gauss((x-.653-.099*(y-2))*4.7)*gauss((y-2.14)*1.34);
    const top=smoothstep(y,2.42,3.019);
    const shoulder=gauss((x-.691)*2.18)*gauss(z*1.83);
    const spine=gauss(z*7.3)*gauss((x+.11)*.72);
    m.pos[j+1]+=top*(.024*shoulder+.038*spine-.013*rr+.084*flank);
    const ahead=smoothstep(x,.33,.92),bottom=(1-smoothstep(y,1.01,2.12))*smoothstep(y,.71,1.01);
    const arm=gauss((x-.587-.158*(y-1.4))*8.6)*gauss((y-1.644)*1.67);
    const crease=gauss((x+1.066+.133*(y-1.82))*10)*gauss((y-1.58)*1.66);
    m.pos[j+1]+=bottom*(.139*ahead+.054*rr-.063*flank);
    const young=calf?1:0;
    m.pos[j+1]+=top*(.018*rr+.046*(sway-.29)*flank+.049*young*flank);
    m.pos[j+1]+=young*bottom*(.015*rr-.082*flank)+.046*top*young;
    const mid=smoothstep(y,.97,1.945);
    const fold=(x-.557-.172*(y-1.56)+.11*(y-1.701)**2);
    const socket=gauss(fold*18)*gauss((y-1.59)*1.77);
    const muscle=gauss((fold-.23)*6.7)*gauss((y-1.79)*1.49);
    const flankSkin=gauss((x+.868+.407*(y-1.46))*15)*gauss((y-1.651)*2.03);
    m.pos[j+2]=z*(1+mid*(.029*rr+.041*scapula+.042*flank*young)-.048*arm-.044*crease
      -.048*socket+.069*muscle-.029*flankSkin);
    // Compress the soft underside into a flat contact patch. Resolution
    // of the body volume alone would otherwise leave the pad domed.
    if(y<.17)m.pos[j+1]=Math.max(.003,y-.041*(1-smoothstep(y,.039,.17)));
    const low=(1-smoothstep(y,.947,1.218))*smoothstep(y,.14,.426);
    if(low>0){
      // Thick accordion folds around the wrist, thinning toward the ankle.
      const wrist=gauss((y-.84)*9.31)-.49*gauss((y-.729)*39);
      const cuff=gauss((y-.395)*21)-.73*gauss((y-.322)*28);
      const centre=x>0?.954:-1.279;
      const delta=(.042*wrist+.043*cuff)*low;
      m.pos[j]+=delta*(x-centre);
      m.pos[j+2]+=delta*(z-(z>0?.405:-.405));
    }
    m.pos[j]+=young*.109*(1-smoothstep(x,-1.919,-1.291))*mid;
  }};
}

// The base rests in the hollow of the rump. The thicker knob at the end
// carries two frayed brushes whose tips keep travelling after the root.
export function switchTail(m,body,young) {
  const at=young?.066:0,seed=m.seed;
  const path=[[-1.675,2.442,.076],[-1.823,2.278,.061],[-1.936,2.086,.049],[-1.996,1.873,.042],
    [-2.017,1.563,.031],[-2.018,1.231,.027],[-2.014,.902,.023],[-2.021,.656,.024],[-2.032,.47,.012]];
  const chain=[];
  for(const [x,y] of path)chain.push(m.bone(chain.length?'switch':'tail',chain.at(-1)??body,[x+at,y,0]));
  const line=new CatmullRomCurve3(path.map(([x,y])=>V(x+at,y,0)),false,'catmullrom',.51);
  for(let j=0;j<=48;j++){
    const f=j/48,i=Math.min(7,Math.floor(8*f)),u=f*8-i,start=m.pos.length/3;
    const p=line.getPoint(f),d=line.getTangent(f);
    const r=(1-u)*path[i][2]+u*path[i+1][2];
    for(let k=0;k<10;k++){
      const v=k*PI/5,w=r*(1+.033*sin(38*f+v));
      const q=V(p.x-d.y*w*cos(v),p.y+d.x*w*cos(v),w*sin(v));
      m.skin(q,skin,1,chain[i+1],u,chain[i],.89-.28*f);
    }
    if(j)join(m,start,10);
  }
  for(let k=0;k<162;k++){
    const u=hash(k*3.61+seed),v=hash(k*1.73+974),side=k%2===0?1:-1;
    const colour=new Color(k%4?0x261f1b:0x44382d);
    const p=V(at-2.022+.022*(v-.5),.671-.203*u,.019*side);
    const off=m.pos.length/3;
    for(let j=0;j<4;j++){
      const t=j/3,w=.0055*(1-.92*t);
      const q=V(p.x+.096*t*(v-.59)-.021*t*t,p.y-(.113+.143*v)*t,p.z+side*(.014+.058*u)*t*(1.67-t));
      for(let k=0;k<2;k++)m.skin(V(q.x+(k?1:-1)*w,q.y,q.z+(k?1:-1)*w*side),colour,-1,chain[8],u+(1-u)*t,chain[7],.63+.31*t);
      if(j){
        const n=off+j*2;m.indices.push(n-2,n-1,n,n,n-1,n+1);
      }
    }
  }
  return chain;
}
export function swat(chain,t,phase,step,stride,young,rush=0){
  const period=t*(young?.949:.813)+phase;
  for(let i=0;i<chain.length;i++){
    const u=i/8;
    const time=period-.147*i;
    const throwOut=max(0,cos(time+.44*cos(.382*time)))**5;
    const ease=sin(.42+u*PI*.73);
    const sway=.027*stride*sin(step-.282*i)+.051*sin(2.7*time+phase*.23);
    const direction=sin(.592*time-.14*i);
    chain[i].rotation.x=(sway+.307*throwOut*direction)*ease;
    chain[i].rotation.z=ease*(-.027-.116*throwOut-.028*sin(time*1.57)+.063*u
      -rush*(.065+.021*sin(2*step-.38*i)));
    chain[i].rotation.y=.045*sin(time*1.83);
  }
}
