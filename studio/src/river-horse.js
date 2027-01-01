// Head and neck of the common hippo. The paired brow ridges, nasal
// swellings and cheeks join the main envelope. The jaw can still open
// independently. Coordinates are in the same metre frame as the legs.
import {Color,Vector3} from 'three';
import {contour,fitContours} from './skin-detail.js';
import {muscle} from './mantle.js';
const {PI,sin,cos,min,max,abs,sqrt}=Math,tau=PI*2;
const v=(...p)=>new Vector3(...p);

// A rolled edge around a recessed opening, in its own local plane.
// The first row is the interior, the last falls away into the skin.
function folds(m,bone,centre,direction,vertical,bands,detail,count=28){
  const n=v(...direction).normalize(),u=v(...vertical).cross(n).normalize();
  const up=n.clone().cross(u).normalize();
  const start=m.pos.length/3;
  for(let i=0;i<bands.length;i++){
    const [w,h,z,c,part=-2]=bands[i];
    const col=new Color(c);
    for(let j=0;j<count;j++){
      const a=j*tau/count;
      const s=sin(a),t=cos(a);
      const [x,y,d,ao]=detail(i,w,h,z,t,s);
      const p=centre.clone().addScaledVector(u,x).addScaledVector(up,y).addScaledVector(n,d);
      m.skin(p,col,part,bone,1,null,ao??1);
      if(i){
        const l=start+i*count+j,r=start+i*count+(j+1)%count;
        m.indices.push(l-count,l,r,l-count,r,r-count);
      }
    }
  }
  return [u,up,n];
}

function lid(m,head,s){
  const start=m.pos.length/3;
  const centre=v(1.247,1.248,.315*s);
  const normal=[.521,.181,.835*s];
  const blink=m.bone('lid',head,[centre.x,centre.y-.007,centre.z]);
  const [u,up,n]=folds(m,head,centre,normal,[-.119,1,0],[
    [.001,.001,.043,0x130c0a,-5],
    [.018,.012,.041,0x211615,-5],
    [.029,.019,.034,0x271b12,-5],
    [.033,.019,.033,0x301e17,-5],
    [.038,.021,.037,0x231816],
    [.044,.028,.041,0x71443b],
    [.051,.039,.038,0x865343],
    [.057,.046,.031,0x4b322e],
    [.063,.054,.034,0x9b6152],
    [.072,.065,.029,0x895549],
    [.079,.072,.018,0x5d3734],
    [.087,.081,.021,0x945e52],
    [.096,.09,.011,0x805046],
    [.116,.102,-.021,0x73504b],
    [.148,.116,-.066,0x493a37]
  ],(i,w,h,z,x,y)=>{
    const k=min(1,i/5),tip=x*x,top=max(0,y);
    const soft=min(1,max(0,(i-4)/7));
    // The lower lid hangs in two bags. A heavy upper lid overhangs
    // the iris and runs into the brow on its far side.
    const fold=.009*soft*sin(4.*x*s+2.3*y+.58*i);
    const corner=(.005+.005*k)*s*x;
    return [w*x*(1+.11*soft*y)+.013*s*y*soft,
      h*y*(.731+.269*abs(y)-.172*top+.19*soft*top)-.012*tip*k+fold+corner,
      z+(.014*y-.017*tip+.53*fold)*k,1-.157*max(0,-y)];
  });
  // The eyelight and iris disappear with the lid. Outer rows stay
  // on the skull, even at full closure.
  for(let i=start;i<m.pos.length/3;i++){
    const row=Math.floor((i-start)/28),w=Math.max(0,Math.min(1,(10-row)/6));
    m.joints[4*i]=blink.slot;m.joints[4*i+1]=head.slot;
    m.weights[4*i]=w;m.weights[4*i+1]=1-w;
  }
  const p=centre.clone().addScaledVector(u,-.011*s).addScaledVector(up,.009).addScaledVector(n,.021);
  m.oval(blink,0xbed0d4,p.x,p.y,p.z,.0043,.0029,.0043,.2,6,-6);
  const lip=[.016,.015,.011,.009,.013,.022,.02,.012,.013,.015,.009,.008,.005,.001,-.007];
  contour(m,start,centre,n,.202,(i,d)=>{
    const k=Math.floor(i/28);
    const a=i*tau/28;
    if(k>=lip.length)return .017+d-.021;
    const hood=k>3&&k<10?.012*max(0,sin(a)):0;
    const wrinkle=k>5?.0035*sin(a*4+k*.61)*sin(a):0;
    return lip[k]+hood+wrinkle;
  });
  return blink;
}

function nostril(m,head,s){
  const centre=v(1.901,1.104,.157*s);
  const start=m.pos.length/3;
  const [u,up,n]=folds(m,head,centre,[.42,.821,.367*s],[-1,.364,0],[
    [.002,.001,.046,0x150c0c,-4],
    [.019,.033,.049,0x251416,-4],
    [.027,.046,.057,0x5f2f29],
    [.035,.055,.063,0xa45b52],
    [.043,.064,.073,0x9d5b4d],
    [.05,.074,.08,0x63413a],
    [.057,.083,.077,0x503537],
    [.066,.092,.066,0x584140],
    [.083,.109,.036,0x55413e],
    [.1,.126,-.015,0x594744],
    [.106,.142,-.055,0x544240]
  ],(i,w,h,d,x,y)=>[w*x*(1-.255*y)+s*h*y*.167,h*y,
    d+min(1,i/5)*(.017*y+.017*x*s)-.01*(i>6?1:0)*x*x,1-.13*abs(x)]);
  const spread=[.001,.002,.003,.007,.014,.022,.018,.013,.008,.003,-.007];
  contour(m,start,centre,n,.235,(i,d)=>{
    const k=Math.floor(i/28);
    return spread[k]+.009*min(1,k*.24)*sin(i*.2244)+.006*s*cos(i*.2244)*min(1,k*.24);
  });
}

function ear(m,head,s){
  const bone=m.bone('ear',head,[.941,1.283,.274*s]);
  m.sweep([[.976,1.184,.221*s,.097,.082],[.914,1.26,.269*s,.067,.079],[.863,1.305,.29*s,.054,.042],
    [.821,1.362,.327*s,.009,.011]],bone,4,0x674341,1.92,15,3,head);
  const centre=v(.911,1.359,.318*s);
  const [u,up,n]=folds(m,bone,centre,[.885,.166,.462*s],[-.31,1,.52*s],[
    [.002,.002,.004,0x211513],
    [.023,.046,.007,0x331c19],
    [.044,.067,.015,0x573129],
    [.063,.078,.022,0x7d453a],
    [.068,.09,.036,0x744235],
    [.079,.098,.032,0x9f6353],
    [.084,.103,.019,0x583634],
    [.08,.098,-.002,0x4a3531],
    [.075,.089,-.022,0x5a403e],
    [.054,.067,-.042,0x473434],
    [.001,.001,-.046,0x513932]
  ],(i,w,h,d,x,y)=>{
    const ripple=.0053*sin(6*x-5*y+s*3.71)+.002*sin(14*y+i*.12);
    return [w*x*(1+.27*y),h*y*(1+ripple*8),d+ripple-.022*y*y+.018*x*s,.89+.11*y];
  });
  for(let i=0;i<46;i++){
    const a=-.13+3.51*(i+.32*sin(32.4*i+s))/46,x=cos(a),y=sin(a);
    const p=centre.clone().addScaledVector(u,.079*x*(1+.27*y)).addScaledVector(up,.099*y).addScaledVector(n,.015-.02*y*y+.018*x*s);
    const q=p.clone().addScaledVector(up,.018*y+.0031*sin(9*i)).addScaledVector(u,.014*x).addScaledVector(n,.0031*cos(i));
    m.sweep([[p.x,p.y,p.z,.0018,.0014],[q.x,q.y,q.z,.0002,.0002]],bone,-1,i%5?0x593a2b:0x8d715e,PI*.5,3,1);
  }
  return bone;
}

export function hippo(m,{head,body},seal){
  // Barrel, nape and broad skull share one deforming surface. Keep the
  // bridge low enough that the brow and nostrils clear the water first.
  const upper=[
    [.44,.952,0,.313,.318,0],[.667,.944,0,.474,.485,.08],[.801,.961,0,.441,.468,.34],
    [.925,.955,0,.424,.442,.713],[1.018,.942,0,.405,.445,.93],[1.141,.911,0,.405,.428,1],
    [1.274,.895,0,.368,.391],[1.41,.887,0,.298,.367],[1.537,.841,0,.271,.356],
    [1.655,.812,0,.296,.389],[1.768,.805,0,.31,.404],[1.867,.804,0,.318,.389],
    [1.968,.793,0,.268,.341],[2.049,.788,0,.182,.245],[2.094,.778,0,.091,.147],[2.114,.768,0,.008,.02]];
  muscle(m,'Hippo',upper,head,2,seal,0,26,3,body);
  const jaw=m.bone('jaw',head,[1.076,.725,0]);
  m.sweep([[.86,.713,0,.094,.151],[1.062,.714,0,.207,.35],[1.233,.704,0,.224,.394],[1.441,.659,0,.198,.367],
      [1.642,.584,0,.167,.37],[1.814,.531,0,.165,.353],[1.924,.512,0,.141,.31],[1.993,.506,0,.072,.231],[2.021,.524,0,.005,.009]],
      jaw,2,seal,0,29,3);
  m.sweep([[1.059,.738,0,.035,.22],[1.277,.692,0,.082,.324],[1.518,.626,0,.094,.314],[1.773,.549,0,.078,.328],
      [1.899,.536,0,.051,.305],[1.976,.546,0,.005,.026]],jaw,-1,0x633732,-.117,26,3);
  m.oval(jaw,0x9a5552,1.597,.631,0,.359,.071,.235,-.15,16);
  m.oval(head,0x52302e,1.61,.642,0,.39,.094,.24,-.205,18);
  const ears=[],eyes=[];
  for(const s of [-1,1]){
    muscle(m,'Hippo',[[.963,1.171,.187*s,.068,.048,.838],[1.038,1.201,.211*s,.127,.134,.946],
        [1.149,1.246,.217*s,.167,.15],[1.227,1.246,.211*s,.146,.132],[1.315,1.196,.185*s,.121,.112],
        [1.46,1.08,.158*s,.027,.029]],head,2,seal,0,16,3,body);
    muscle(m,'Hippo',[[1.652,1.016,.143*s,.039,.052],[1.797,1.06,.151*s,.092,.094],
      [1.893,1.049,.145*s,.103,.092],[1.974,.984,.132*s,.084,.046],[2.04,.917,.12*s,.01,.011]],head,2,seal,0,14,3);
    // The corner of the upper lip overhangs the line of the lower jaw.
    m.sweep([[1.265,.785,.348*s,.005,.009],[1.368,.748,.371*s,.01,.011],
        [1.502,.719,.351*s,.012,.013],[1.669,.652,.354*s,.012,.017],[1.8,.622,.318*s,.011,.014],
        [1.943,.572,.258*s,.007,.009]],jaw,-1,0x382523,-.19,8,3);
    m.sweep([[1.725,.527,.231*s,.061,.046],[1.83,.622,.251*s,.046,.037],[1.86,.725,.274*s,.033,.026],
      [1.85,.809,.278*s,.014,.011],[1.83,.837,.27*s,.003,.003]],jaw,-1,0xd9bf92,1.19,12,2);
    m.sweep([[1.709,.719,.221*s,.036,.041],[1.67,.628,.233*s,.031,.027],[1.652,.539,.257*s,.006,.006]],head,-1,0xe1c597,-2,10,2);
    eyes.push(lid(m,head,s));nostril(m,head,s);
    ears.push(ear(m,head,s));
  }
  m.shapeMantle=(base,faces)=>fitContours(m,base,faces);
  return {ears,eyes,jaw};
}
