// Anatomical surface for the herd. Bind space is in metres with the
// head facing +X. The upper and lower margins flex at separate joints.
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
  const lobe=m.bone('ear lobe',hinge,[1.558,2.445,.592*s]);
  const fringe=m.bone('ear fringe',fold,[1.211,2.475,1.031*s]);
  const outer=m.bone('ear rim',fold,[.961,2.654,1.166*s]);
  const corner=m.bone('ear corner',outer,[.959,2.444,1.168*s]);
  // The high rolled margin runs over the shoulder. The lower margin
  // falls back toward the jaw. Last two columns pin the skin study
  // to the rim so a nick, crease or patch of mud bends with the ear.
  const shape=[
    [1.675,2.954,.285,759,92],[1.545,3.064,.459,619,44],
    [1.291,3.132,.72,459,33],[1.085,3.118,.933,302,83],
    [.792,3.054,1.122,159,183],[.593,2.877,1.229,69,316],
    [.449,2.641,1.247,42,476],[.493,2.426,1.222,66,570],
    [.628,2.242,1.232,130,662],[.887,2.11,1.201,214,739],
    [1.04,2.041,1.113,363,836],[1.232,1.899,1.006,507,912],
    [1.381,1.722,.849,663,969],[1.506,1.745,.72,810,974],
    [1.61,1.832,.609,873,904],[1.632,2.032,.534,854,775],
    [1.67,2.271,.501,796,631],[1.695,2.561,.444,764,439],
    [1.714,2.788,.388,719,276],[1.71,2.908,.321,735,169]
  ];
  const curve=points=>new CatmullRomCurve3(points,true,'catmullrom',.439);
  const border=curve(shape.map(([x,y,z])=>V(x,y,z)));
  const plate=curve(shape.map(([,,,x,y])=>V(x,y,0)));
  const n=128,rings=27,opening=.89+.172*hash(seed*.473);
  const drape=hash(seed*4.55),fanAngle=hash(seed+24.44);
  const notch=.324+.171*hash(seed*.18);
  const fall=.197*(hash(seed*1.107)-.53);
  const slope=.151*(hash(seed+.84)-.5);
  for(let j=0;j<=rings;j++){
    const t=.002+.998*j/rings,edge=smoothstep(t,.841,1);
    const start=m.pos.length/3;
    for(let i=0;i<n;i++){
      const u=i/n;
      const p=V(1.135,2.544,1.049).lerp(border.getPoint(u),t);
      const centre=1-smoothstep(t,.15,.87);
      p.z+=centre*(1.04-.712*(p.x-1.135)-.137*(p.y-2.544)-p.z);
      const tex=V(446,486,0).lerp(plate.getPoint(u),t);
      const lower=1-smoothstep(p.y,1.76,2.74);
      const free=smoothstep(p.z,.433,.912);
      const bite=(gauss(193*(u-notch))+.43*gauss(179*(u-notch-.039))+.46*gauss(220*(u-.542-.038*hash(seed))))*(young?.012:.067);
      const worn=edge*free*(.006*sin(265*u+seed)+.011*cos(108*u+seed)-bite);
      const crest=smoothstep(p.y,2.834,3.12);
      const roll=crest*(gauss((t-.831)*11)-.58*gauss((t-.643)*11));
      // A single heavy fold from the root of the ear, and much
      // slighter fan folds radiating toward the unsupported hem.
      const axis=p.x-1.511-.087*drape+(.162+.224*fanAngle)*(p.y-2.47)+.026*sin(6.*p.y+seed);
      const furrow=gauss(axis*17)*(1-.74*lower);
      const ridge=gauss((axis+.129)*13)*(1-.36*lower);
      const ribs=sin(29*u+1.9*t+seed)+.41*cos(53*u-3.44*t+seed);
      const ripple=free*t*t*(.71*lower+.29)*(.031*ribs+.055*sin(12*u+seed));
      const beat=gauss((p.x-1.283+.223*(p.y-2.01))*17.9)*lower;
      const crease=(.019+.017*drape)*ridge-(.021+.018*drape)*furrow;
      const bulge=.093*roll+crease+.76*ripple-.025*beat;
      p.x+=.71*bulge-.93*worn+slope*lower;
      p.z+=.8*bulge+.62*worn+.052*lower+.093*free;
      p.y+=.029*roll+lower*fall+(.69-1.69*lower)*worn+.011*ribs*edge*free;
      p.x+=.011*crest*edge;
      p.z-=.021*crest*edge;
      // A shallow dish below the rolled rim. Stagger the low point
      // between the ears so the large shadows sweep at different angles.
      const rib=p.x-.798-.27*(fanAngle-.5)-(.176+.318*drape)*(p.y-2.407);
      p.z+=.014*free*gauss(rib*8.6);
      p.y-=.081*free*lower*gauss((p.x-1.136)*3.6);
      p.x+=.050*lower*free*sin(8.31*p.y+seed);
      p.y+=.055*free*gauss((p.x-.944)*6.53)*(1-.71*lower);
      p.z=.376+(p.z-.376)*opening;
      if(young){
        p.x+=.161*(1.67-p.x);
        p.y+=.186*(2.7-p.y)-.071*lower;
        p.z-=.081*free;
      }
      // Measure span along the fan. The end of the longer fold drops
      // behind the shoulder, where depth alone barely changes.
      const span=.78*(1.63-p.x)+.633*(p.z-.376);
      const anchor=smoothstep(p.y,2.246,2.824);
      const root=.122+.189*anchor;
      const fixed=(1-smoothstep(span,-.067,root))*anchor;
      const outerHalf=span>.878;
      const across=outerHalf?smoothstep(span,.878,1.615):smoothstep(span,root,.878);
      const below=1-smoothstep(p.y,1.688,2.912);
      const high=outerHalf?fold:hinge,low=outerHalf?fringe:lobe;
      const top=outerHalf?outer:fold,foot=outerHalf?corner:fringe;
      p.z*=s;
      const color=skin.clone().lerp(warm,.14+.23*lower).lerp(rim,edge*.27).lerp(scuff,5*bite);
      const pigment=.961+.045*free+.052*roll-.086*furrow+.055*ridge;
      m.skin(p,color,4+.5*edge,high,1,low,pigment,tex.x/1536,1-tex.y/1024);
      const k=m.weights.length-4;
      m.weights[k]=(1-below)*(1-across)*(1-fixed);
      m.weights[k+1]=below*(1-across)*(1-fixed);
      m.weights[k+2]=(1-below)*across;
      m.joints[k+2]=top.slot;
      m.weights[k+3]=below*across+fixed;
      m.joints[k+3]=fixed?head.slot:foot.slot;
    }
    if(j)join(m,start,n,s>0);
  }
  // Roll the cut edge away from the viewer. The thin, dark edge
  // should be visible at grazing angles as the fan beats forward.
  const last=m.pos.length/3-n;
  for(const [depth,inset] of [[.009,.001],[.018,.014],[.022,.026]]){
    const start=m.pos.length/3;
    for(let i=0;i<n;i++){
      const v=last+i,k=3*v;
      const p=V(m.pos[k],m.pos[k+1],m.pos[k+2]);
      const lip=.68+.64*smoothstep(p.y,2.726,3.128);
      p.lerp(V(1.135,2.544,s*1.045),inset*lip);
      p.x-=.631*depth*lip;p.z-=s*.784*depth*lip;
      m.skin(p,rim,4.5,hinge,1,null,.73,m.uv[2*v],m.uv[2*v+1]);
      for(let j=0;j<4;j++){
        m.weights[4*(start+i)+j]=m.weights[4*v+j];
        m.joints[4*(start+i)+j]=m.joints[4*v+j];
      }
    }
    join(m,start,n,s>0);
  }
  return {hinge,fold,fringe,lobe,outer,corner};
}

function eye(m,head,s,young){
  // A dark globe behind two heavy lids. Feather their outer rings
  // back into the hollow below the brow, then hang the lashes from
  // the lid so that all three move together when the elephant blinks.
  const x=2.03,y=2.438,z=.408;
  const lid=m.bone('lid',head,[x,y,s*z]);
  const size=young?1.021:.924;
  const point=(u,h,d)=>V(x+.921*u+.39*d,y+h-.077*u,s*(z-.39*u+.921*d));
  const n=36;
  const levels=[
    [.003,.008,0x170f0d],[.173,.008,0x1a120e],[.271,.004,0x593921],
    [.351,.001,0x2e1f18],[.384,.008,0x372b25],[.476,.013,0x66564a],
    [.564,.005,0x4e4138],[.812,.013,0x806f60],[1.051,-.025,0x776a5e]
  ];
  levels.forEach(([r,d,c],k)=>{
    const off=m.pos.length/3;
    for(let i=0;i<n;i++){
      const a=tau*i/n,h=sin(a),u=cos(a);
      const pinch=1-.314*abs(u)*(1-smoothstep(r,.31,.93));
      const fold=.014*h*gauss((r-.678)*6);
      const p=point(.123*u*r*size,.062*h*r*pinch*size,d+fold+.002*sin(3*a));
      m.skin(p,new Color(c),k<4?-2:2,lid,1-smoothstep(r,.34,.81),head,.885+.11*h);
    }
    if(k)join(m,off,n,s<0);
  });
  const spec=point(.004,.0057,.0107);
  m.oval(lid,0xafa99f,...spec.toArray(),.0043,.0024,.0028,0,7,-3);
  for(let i=-12;i<=12;i++){
    const r=i/12,v=hash(i+2.723*s),u=r*.043*size;
    const h=.008+.012*(1-r*r),reach=.017+v*.019;
    const p=point(u,h,.009),tip=point(u-.005+.011*r,h-.01*v,reach+.007);
    const tint=new Color(i%3?0x382a21:0x281d16);
    const k=m.pos.length/3;
    for(const q of [p,point(u+.0026,h,.011),tip])m.skin(q,tint,-1,lid,.94,head,.96);
    m.indices.push(k,k+1,k+2);
  }
  return lid;
}

function tusk(m,head,s){
  const main=hash(3.54*m.seed+1),side=hash(m.seed+4.03*s);
  const worn=hash(8.446*m.seed+4*s);
  const length=(.827+.413*main+.132*side)*(worn>.91?.87:1);
  const curve=.046+.118*hash(m.seed+.563)+.039*side;
  const offset=.251+.104*hash(m.seed+7.368)+.048*(side-.5);
  const radius=.063+.026*main+.004*side;
  const tip=.007+.007*hash(m.seed+1.633*s)+(worn>.91?.014:0);
  const n=24,base=new Color(0x795733),end=new Color(0xdbccab);
  // The upper lip and the stained root of the ivory follow the
  // same falling arc. Taper the exposed end into a polished cap.
  for(const lip of [true,false]){
    const count=lip?12:35;
    for(let i=0;i<=count;i++){
      const u=i/count,t=lip?.232*u:u;
      const x=1.928+length*t*(.735+.265*t);
      const y=2.19-1.35*t+.673*t*t+curve*t**3;
      const z=s*(.292+offset*t-(.116+.062*side)*t**4);
      const axis=V(1.35-1.346*t-3*curve*t*t,length*(.735+.53*t),0).normalize();
      const first=m.pos.length/3;
      const r=lip?.136-.059*u-.025*u**7:(radius*(1-t)**.835+tip*t)*(1-.98*u**84);
      for(let j=0;j<n;j++){
        const a=tau*j/n;
        const size=r*(1+.022*cos(3*a+side)+.009*sin(6*a+s*t));
        const q=V(x,y,z).addScaledVector(axis,size*cos(a));
        q.z+=size*sin(a);
        if(lip){
          q.z-=s*(.058*(1-u)**2+.015*(1-u));
          q.y+=.012*sin(a*2+s)*u**3;
          q.x+=.01*cos(a*2-s)*u**4;
          m.skin(q,warm,1.35,head,1,null,.921-.24*u**4+.073*cos(a),u,sin(a));
        }else{
          const c=base.clone().lerp(end,smoothstep(t+.039*sin(3*a+s),.205,.502));
          m.skin(q,c,-5,head,1,null,.918+.08*cos(a)+.035*sin(a*8+2*t),u,sin(a));
        }
      }
      if(i)join(m,first,n);
    }
  }
}

// One surface from the crown down to the tip. Each horizontal section
// gives the height, back and front of the skull and its half-width.
// Under the chin the sections contract onto the fifth trunk joint.
function skull(m,b,young,joints,n){
  const profile=[
    [3.094,1.534,1.542,.003],[3.087,1.443,1.692,.171],
    [3.053,1.244,1.969,.344],[2.967,1.03,2.087,.463],
    [2.821,.906,2.191,.541],[2.652,.865,2.287,.56],
    [2.521,.898,2.34,.531],[2.438,.942,2.377,.518],
    [2.359,.987,2.41,.51],[2.219,1.068,2.46,.473],
    [2.081,1.203,2.471,.399],[1.972,1.344,2.455,.339],
    [1.907,1.584,2.442,.275],[1.881,1.901,2.435,.202],
    [1.841,2.018,2.427,.183],[1.777,2.052,2.418,.171]
  ];
  const loft=pts=>new CatmullRomCurve3(pts,false,'catmullrom',.42);
  const contour=loft(profile.map(([y,x,front])=>V(x,y,front)));
  const width=loft(profile.map(([,,,r])=>V(r,0,0)));
  const rows=(profile.length-1)*4;
  for(let j=0;j<rows;j++){
    const t=j/rows,{x:back,y,z:front}=contour.getPoint(t);
    const r=width.getPoint(t).x,start=m.pos.length/3;
    for(let i=0;i<n;i++){
      const a=tau*i/n,dx=cos(a),dz=sin(a);
      const x=back+.5*(1+dx)*(front-back),z=abs(r*dz);
      const eye=gauss((x-2.03)*12.95)*gauss((y-2.438)*19.47);
      const temple=gauss((x-1.878)*7.64)*gauss((y-2.692)*6.37);
      const cheek=gauss((x-1.88)*5.73)*gauss((y-2.191)*7.14);
      const brow=gauss((x-2.037)*7.6)*gauss((y-2.537-.104*(x-2.01))*18);
      const channel=gauss((x-1.751+.205*(y-2.61))*28)*gauss((y-2.567)*3.217);
      const dome=smoothstep(y,2.763,3.074),bridge=gauss((x-2.268)*5.644)*gauss(z*5.26);
      const bone=gauss((x-2.151-.29*(2.504-y))*14.47)*gauss((y-2.39)*5.37);
      const flank=smoothstep(z,.128,.369);
      const groove=gauss((x-2.139+.354*(y-2.354))*23.21)*gauss((y-2.266)*6.13);
      const cheekbone=.156*cheek+.103*brow-.129*eye-.159*temple-.075*channel-.138*bone-.087*groove;
      const q=V(x+.016*bridge-.028*temple,y,r*dz*(1+cheekbone));
      // A flatter bony forehead gives way to the ribbed muscular bridge.
      const base=smoothstep(x,2.193,2.401)*(1-smoothstep(y,2.4,2.611));
      const fold=y-.22*z+.012*sin(14.3*z+3.856*y);
      q.x+=base*(.032*gauss((z-.11)*16)-.019*flank+.008*sin(77.*fold)+.003*sin(97.*fold+.109));
      q.z*=1-.104*base*flank;
      q.z*=1+.049*gauss((x-1.63+.247*(y-2.33))*14);
      q.z*=1+dome*(young?.126:.041);
      q.y+=dome*(.014*sin(9.6*z)-.043*gauss((x-1.387)*6)-.042*smoothstep(x,1.76,2.104)+(young?.111:0));
      q.x+=dome*(.027*gauss((x-1.995)*9)+.018*gauss(z*4.3));
      q.z*=1-.036*gauss((x-1.784+.149*(y-2.64))*29)*smoothstep(y,2.21,2.88);
      q.y-=.119*gauss((x-1.664)*5.314)*gauss((y-1.912)*9.7);
      // Near the neck the skin stays with the shoulder. The moving
      // bridge follows two trunk links, eased back onto the head at
      // the cheeks. The first free trunk ring is fully articulated.
      const neck=1-smoothstep(x,.948,1.608);
      const trunk=(1-smoothstep(y,1.776,2.574))*smoothstep(x,1.608,2.039);
      const root=1-smoothstep(x,1.815,2.17);
      const link=MathUtils.clamp(5-(y-1.777)/.213-1.36*root*smoothstep(y,1.775,1.942),1,5);
      const joint=Math.min(4,Math.floor(link)),f=link-joint;
      const part=2+smoothstep(trunk,.33,.972)*smoothstep(x,1.95,2.09);
      m.skin(q,skin,part,b.head,1-neck-trunk,b.body,.98-.19*eye-.083*channel-.074*temple,link/16,dx);
      const k=m.weights.length-4;
      m.weights[k+1]=neck;
      m.joints[k+2]=joints[joint].slot;m.weights[k+2]=trunk*(1-f);
      m.joints[k+3]=joints[joint+1].slot;m.weights[k+3]=trunk*f;
    }
    if(j)join(m,start,n);
  }
}

export function elephant(m,b,young,hide){
  const ears=[],fans=[],eyes=[];
  for(const s of [-1,1]){
    const fan=pinna(m,b.head,s,young);
    ears.push(fan.hinge);fans.push(fan);
    eyes.push(eye(m,b.head,s,young));
    if(!young)tusk(m,b.head,s);
  }
  const trunk=proboscis(m,b.head,hide,(joints,n)=>skull(m,b,young,joints,n));
  return {ears,fans,eyes,...trunk};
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
    m.pos[j+1]+=top*(.024*shoulder+.038*spine-.016*rr+.067*flank);
    const ahead=smoothstep(x,.33,.92),bottom=(1-smoothstep(y,1.01,2.12))*smoothstep(y,.71,1.01);
    const arm=gauss((x-.587-.158*(y-1.4))*8.6)*gauss((y-1.644)*1.67);
    const crease=gauss((x+1.066+.133*(y-1.82))*10)*gauss((y-1.58)*1.66);
    m.pos[j+1]+=bottom*(.101*ahead+.048*rr-.031*flank);
    // The last rib and the elbow form shallow ridges on either
    // side of a narrow seam. Let the upper arm read separately
    // from the barrel even at full extension.
    const axilla=gauss((x-.637+.18*(1.51-y))*10.1)*gauss((y-1.413)*3.37);
    const groin=gauss((x+.938+.161*(1.64-y))*11.38)*gauss((y-1.354)*3.03);
    const inner=1-smoothstep(abs(z),.127,.509);
    m.pos[j+1]+=.072*axilla+.055*groin+.036*inner*ahead*bottom;
    const young=calf?1:0;
    m.pos[j+1]+=top*(.027*rr+.141*(sway-.46)*flank+.073*young*flank);
    m.pos[j+1]+=young*bottom*(.015*rr-.082*flank)+.046*top*young;
    const mid=smoothstep(y,.97,1.945);
    const fold=(x-.557-.172*(y-1.56)+.11*(y-1.701)**2);
    const socket=gauss(fold*18)*gauss((y-1.59)*1.77);
    const muscle=gauss((fold-.23)*6.7)*gauss((y-1.79)*1.49);
    const flankSkin=gauss((x+.868+.407*(y-1.46))*15)*gauss((y-1.651)*2.03);
    m.pos[j+2]=z*(1+mid*(.029*rr+.041*scapula+.042*flank*young)-.048*arm-.044*crease
      -.054*socket+.078*muscle-.039*flankSkin-.057*axilla-.035*groin);
    // Compress the soft underside into a flat contact patch. Resolution
    // of the body volume alone would otherwise leave the pad domed.
    if(y<.17)m.pos[j+1]=Math.max(.003,y-.041*(1-smoothstep(y,.039,.17)));
    const low=(1-smoothstep(y,.947,1.218))*smoothstep(y,.14,.426);
    if(low>0){
      // Thick accordion folds around the wrist, thinning toward the ankle.
      const wrist=gauss((y-.84)*9.31)-.49*gauss((y-.729)*39);
      const cuff=gauss((y-.395)*21)-.73*gauss((y-.322)*28);
      const centre=x>0?.954:-1.279;
      const band=.022*gauss((y-.64-.03*x)*36)-.016*gauss((y-.611-.03*x)*34);
      const delta=(.063*wrist+.073*cuff+band)*low;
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
      const q=V(p.x+.096*t*(v-.59)-.021*t*t,p.y-(.113+.143*v)*t,p.z+side*(.014+.044*u)*t*(1.67-t));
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
    const sway=.022*stride*sin(step-.282*i)+.035*sin(2.7*time+phase*.23);
    const direction=sin(.592*time-.14*i);
    chain[i].rotation.x=(sway+.158*throwOut*direction)*ease;
    chain[i].rotation.z=ease*(-.024-.064*throwOut-.021*sin(time*1.57)+.049*u
      -rush*(.039+.017*sin(2*step-.38*i)));
    chain[i].rotation.y=.045*sin(time*1.83);
  }
}
