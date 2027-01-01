import {finishSurface} from './mesh-surface.js';
// Head geometry for the cats. +X is forward. The short hairs, whiskers
// and long locks belong to the same skeleton and use no image planes.
import {Vector3,Color} from 'three';
const {sin,cos,sqrt,exp,atan2,min,max,abs,PI}=Math;
const tau=2*PI;
const V=(...p)=>new Vector3(...p);
const mix=(a,b,x)=>a+(b-a)*x;
const saturate=n=>max(0,min(1,n));
const ease=x=>x*x*(3-2*x);
const belt=(x,a,b)=>ease(saturate((x-a)/(b-a)));
const bell=x=>exp(-x*x);
function rand(n){const f=sin(19.18*n+7.29)*9462.973;return f-Math.floor(f)}
const colors=new Map();
function add(m,p,c,part,bone,ao=1){
  if(!colors.has(c))colors.set(c,new Color(c));
  m.skin(p,colors.get(c),part,bone,1,null,ao);
}
function join(m,offset,span,wrap=true,rev=false){
  for(let k=0;k<span-(wrap?0:1);k++){
    const a=offset+k,b=offset+(k+1)%span;
    if(rev)m.indices.push(a-span,a,b-span,b-span,a,b);
    else m.indices.push(a-span,b-span,a,b-span,b,a);
  }
}
// [y, centreX, width, front, nasal extension, half-width of bridge]
const skull=[
  [1.135,.825,.0001,.8251,0,.055],[1.126,.821,.082,.912,0,.055],
  [1.099,.835,.13,.964,0,.05],[1.064,.837,.154,.992,.002,.057],
  [1.04,.85,.155,1.009,.004,.05],[1.015,.849,.167,1.008,.016,.051],
  [.986,.851,.172,1.003,.046,.057],[.953,.853,.174,1.012,.075,.063],
  [.93,.852,.168,1.025,.086,.069],[.909,.856,.157,1.055,.074,.073],
  [.888,.858,.147,1.082,.053,.084],[.87,.856,.14,1.098,.039,.089],
  [.851,.859,.13,1.092,.036,.089],[.842,.862,.125,1.079,.038,.09],
  [.833,.853,.119,1.027,.03,.076],[.81,.844,.105,.973,.019,.055],
  [.785,.837,.073,.935,.008,.05],[.77,.836,.0001,.8361,0,.039]
];
function sample(y){
  let i=0;
  while(i<skull.length-2&&y<skull[i+1][0])i++;
  const a=skull[max(0,i-1)],b=skull[i],c=skull[i+1],d=skull[min(skull.length-1,i+2)];
  const t=saturate((y-b[0])/(c[0]-b[0]));
  return b.map((v,j)=>v+.5*t*((c[j]-a[j])+t*(2*a[j]-5*v+4*c[j]-d[j]+t*(3*(v-c[j])+d[j]-a[j]))));
}
function surface(y,z,section=sample(y)){
  const [,cx,r,front,bridge,w]=section;
  const face=sqrt(max(0,1-(z/r)**2));
  const d=abs(z),inner=(d-.075)*47;
  const orbit=bell((y-1.012)*57)*bell(inner*.68);
  const ridge=bell((y-1.04-.008*inner)*73)*bell(inner*.66);
  const cheek=bell((y-.969)*31)*bell((d-.109)*29);
  const wing=bell((y-.912)*83)*bell((d-.042)*75);
  const pad=bell((y-.871)*26)*bell((d-.052)*34);
  const groove=bell(d*151)*bell((y-.859)*34);
  const taper=belt(y,.895,.94);
  return cx+(front-cx)*face**(.63+.17*taper)+(bridge*bell(z/w)-.011*orbit+.007*ridge
    +.019*cheek+.014*wing+.027*pad-.008*groove)*belt(face,.02,.36);
}
function rimY(y,z,x){
  const d=abs(z);
  return y+(.008*bell(d*80)-.004*bell((d-.047)*33)-.008*belt(d,.057,.105))
    *belt(.898-y,0,.055)*belt(x,.94,1.084);
}
function cranium(m,bone,fur){
  const n=106;
  for(let i=0;i<=65;i++){
    const y=mix(1.135,.77,i/65);
    const section=sample(y);
    const [,cx,r]=section,first=m.pos.length/3;
    for(let j=0;j<n;j++){
      const a=tau*j/n,z=sin(a)*r;
      const x=cos(a)>0?surface(y,z,section):cx+.98*r*cos(a);
      const ao=.85+.15*belt(y,.866,1.005);
      add(m,V(x,rimY(y,z,x),z),fur,3,bone,ao);
    }
    if(i)join(m,first,n);
  }
}

// Curved, tapered ribbons with a slight central ridge. They break up
// smooth silhouettes with considerably fewer vertices than solid tubes.
function wisp(m,bone,part,c,root,knee,tip,w,axis){
  const start=m.pos.length/3;
  const mid=V(...knee),d=V(...axis).normalize().multiplyScalar(w);
  const bend=V(...tip).sub(V(...root)).cross(d).normalize().multiplyScalar(w*.38);
  add(m,V(...root).sub(d),c,part,bone,.69);
  add(m,V(...root).add(d),c,part,bone,.75);
  add(m,mid.clone().sub(d.multiplyScalar(.67)),c,part,bone,.95);
  add(m,mid.clone().add(bend),c,part,bone,1);
  add(m,mid.add(d),c,part,bone,.88);
  add(m,V(...tip),c,part,bone,1);
  const a=start;
  m.indices.push(a,a+1,a+3,a,a+3,a+2,a+3,a+1,a+4,a+2,a+3,a+5,a+3,a+4,a+5);
}
function ear(m,head,side,lion){
  const s=side,ear=m.bone('ear',head,[.797,1.041,s*.126]);
  const point=(a,r,d)=>{
    const u=r*sin(a),v=r*cos(a);
    if(lion){
      const outside=.153+.082*u+.02*v-.008*(v+.19)**2;
      return V(.793+d-.031*u-.012*v,1.078+.065*v+.011*u+.004*u*v,s*outside);
    }
    const outside=.166+.069*u+.024*v-.013*(v+.21)**2;
    const height=1.081+.074*v+.015*u+.006*u*v;
    return V(.799+d-.042*u-.015*v,height,s*outside);
  };
  const rings=[[.01,-.052,0x211a16],[.64,-.047,0x251c16],[.95,-.023,0x392c20],
    [1,-.006,0x7a5435],[.98,.008,0xa27447],[.91,.019,0xac7e51],[.785,.027,0xa77748],
    [.656,.021,0x885938],[.55,.003,0x5d402a],[.47,-.002,0x3b2719],[.014,-.018,0x130f0d]];
  const n=31;
  rings.forEach(([r,d,c],i)=>{
    const off=m.pos.length/3;
    for(let j=0;j<n;j++){
      const a=tau*j/n;
      add(m,point(a,r+.017*sin(a*4),d+.003*cos(a*7)),c,6,ear,i<7?.94:.72);
    }
    if(i)join(m,off,n,true,s<0);
  });
  for(let i=0;i<156;i++){
    const a=tau*i/156,f=rand(i+32);
    const root=point(a,.82,.016),knee=point(a+.041,.8,.029);
    const tip=point(a+.13+.24*rand(i+5),.83-.46*f,.015+rand(i+2)*.019);
    const c=[0x6a452d,0x8b643d,0xcca878,0xb69065,0xdfbe92][i%5];
    wisp(m,ear,6,c,root.toArray(),knee.toArray(),tip.toArray(),.00112+.00038*f,[0,sin(a),s*cos(a)]);
  }
  return ear;
}
function eyes(m,head){
  const mid=1.012;
  const blink=m.bone('blink',head,[1.,mid,0]);
  for(const s of [-1,1]){
    // The curve gathers at the inside corner. The lower lid stays
    // visible under a blink and the pupil remains behind the upper lid.
    const n=27;
    for(let j=0;j<=14;j++){
      const row=m.pos.length/3,v=j/14;
      for(let i=0;i<n;i++){
        const u=2*i/(n-1)-1;
        const z=s*(.074+.0256*u);
        const lid=mid+ .0053*u;
        const y=lid+(.0129*(1-v)-.0134*v)*(1-u*u)**.82;
        const x=max(surface(mid,z),surface(y,z))+.0023+.0071*sqrt(max(0,(1-u*u)*(1-4*(.5-v)**2)));
        add(m,V(x,y,z),0xfffcf4,-2,blink);
      }
      if(j)join(m,row,n,false,s<0);
    }
    // A pair of lids with a fixed outer fold. Scaling the globe on
    // its own leaves two dark empty sockets when the animal dozes.
    // The skin slides under the brow, carrying a narrow lash line.
    const above=new Color(0x8b633f),below=new Color(0xaf8459),line=new Color(0x271b12);
    const tone=new Color(),point=V();
    for(const dir of [-1,1])for(let r=0;r<=9;r++){
      const row=m.pos.length/3;
      const u=r/9,seal=belt(u,.069,.27);
      for(let j=0;j<n;j++){
        const f=j/(n-1)*2-1;
        const rise=(1-f*f)**.8;
        const z=s*(.074+f*(.0259+.0031*u));
        const near=.0053*f+dir*.01315*rise;
        const far=.0053*f+dir*(.006+.017*rise);
        const y=mid+mix(near,far,u);
        const smooth=belt(u,0,1);
        const inner=max(surface(y,z),surface(mid,z))+.0029;
        const rim=surface(y,z)-.00097;
        const x=mix(inner,rim,smooth)+.004*rise*sin(PI*u);
        tone.copy(line).lerp(dir>0?above:below,seal);
        m.skin(point.set(x,y,z),tone,-4,blink,(1-smooth)*(.94+.06*rise),head,
          .78+.22*rise-.19*bell((u-.59)*7));
      }
      if(r)join(m,row,n,false,s*dir>0);
    }
    const innerZ=.074-.025;
    m.sweep([[surface(.969,innerZ)+.001,.969,s*.046,.0005,.0002],
      [surface(.993,innerZ)+.003,.993,s*.048,.0036,.0021],
      [surface(1.008,innerZ)+.004,1.008,s*.052,.005,.004]],head,-1,0x2e1f15,PI/2,7,3);
    for(let l=0;l<2;l++){
      const pts=[];
      for(let k=0;k<=12;k++){
        const u=k/6-1,z=.074+.026*u,h=(1-u*u)**.8;
        const y=mid+.0053*u+(l?.01265:-.0135)*h;
        pts.push([max(surface(y,z),surface(mid,z))+.0022,y,s*z,.0021+.001*h,.0014+.0009*h]);
      }
      // A narrow folded edge, in the same local frame as the globe.
      for(let j=0;j<3;j++){
        const offset=m.pos.length/3;
        for(const [x,y,z,w] of pts)add(m,V(x+(j===1?.002:0),y+w*(j-1),z),l?0x211814:0x493221,-1,blink);
        if(j)join(m,offset,pts.length,false,s>0);
      }
    }
  }
  return blink;
}
function mouth(m,head,lion,male){
  const jaw=m.bone('jaw',head,[.883,.852,0]);
  // The jaw hinge sits in the cheek. The chin only projects under
  // the incisors. Keep a deep rear corner when the mouth opens.
  if(lion)m.sweep([[.777,.888,0,.034,.04],[.836,.865,0,.067,.099],[.903,.846,0,.064,.107],
    [.948,.838,0,.051,.1],[.993,.826,0,.042,.091],[1.042,.817,0,.04,.08],
    [1.074,.818,0,.038,.072],[1.092,.821,0,.029,.053],[1.109,.827,0,.017,.031],
    [1.115,.833,0,.002,.003]],jaw,4,0xc7a67c,-.08,29,4);
  else m.sweep([[.77,.876,0,.031,.046],[.85,.833,0,.075,.109],[.936,.822,0,.069,.107],
    [.982,.817,0,.053,.098],[1.03,.815,0,.044,.091],[1.067,.811,0,.04,.081],
    [1.089,.813,0,.031,.063],[1.108,.819,0,.019,.037],[1.111,.816,0,.001,.011]],jaw,4,0xdec9a9,-.08,29,4);
  m.oval(jaw,0x211716,1.018,.841,0,.092,.009,.081,.044,17);
  m.oval(jaw,0x87514a,1.041,.848,0,.069,.01,.055,-.037,14);
  m.oval(head,0x281a17,1.008,.846,0,.092,.012,.08,.048,14);
  // A dark seam follows the bottom edge of the muzzle. The skin above
  // it runs continuously from the nose bridge to each whisker follicle.
  for(let j=0;j<=6;j++){
    const row=m.pos.length/3,v=j/6;
    for(let i=-29;i<=29;i++){
      const u=i/29,z=.108*u;
      const x=surface(.844,z)+.0012-.031*v*v+.003*sin(PI*v);
      const y=rimY(.844,z,x)-v*(.009+.0047*bell(8*u))+.0018;
      add(m,V(x,y,z),j===0?0x58392a:0x211718,-1,head);
    }
    if(j)join(m,row,59,false);
  }
  for(const s of [-1,1]){
    const tooth=(b,x,z,y,length,dir)=>{
      const tip=dir*length;
      m.sweep([[x,y,s*z,.009,.008],[x+.002,y+.38*tip,s*z,.007,.006],
        [x-.003,y+.84*tip,s*(z-.003),.004,.003],[x-.008,y+tip,s*(z-.004),.0004,.0006]],
        b,-1,0xdcc59c,dir*PI/2,9,2);
    };
    tooth(head,1.058,.054,.856,.04,-1);
    tooth(jaw,1.075,.046,.838,.029,1);
    for(let i=0;i<26;i++){
      const row=Math.floor(i/7),col=i%7;
      const z=.048+.009*col+.0026*row+.001*rand(i+s)+(male?.0031*sin(31*i-9*s):0);
      const h=.856+.0098*row+.0014*col+.0026*rand(2*i+s),x=surface(h,z),y=rimY(h,z,x);
      m.oval(head,male&&rand(i+14*s)>.51?0x926d4d:lion?0x462e20:0x634431,x+(lion?.0007:.00015),y,s*z,
        lion?.00312:.0028,lion?.00201:.00194,lion?.00214:.00186,-.13,6);
      if(i%2===0){
        const bow=(lion?.042:.046+.013*rand(8.1*i-s))+.044*rand(2*i+s)-row*(lion?.023:.019);
        const len=(lion?.071+.033*rand(3.1*i-s):.068+.049*rand(3.7*i+s))+.055*rand(i+s*2);
        const out=(lion?.047+.028*rand(1.7*i+s):.047+.042*rand(5.1*i+s))-.005*col;
        m.sweep([[x,y,s*z,lion?.00081:.00063,lion?.00076:.00066],[x+out*.74,y+.007,s*(z+.033),lion?.00069:.0006,lion?.00061:.00047],
          [x+out,y+.008-.29*bow,s*(z+len*.68),lion?.00052:.00043,lion?.00046:.0004],
          [x+out-.018*rand(i),y-bow,s*(z+len),.00009,.0001]],head,-6,0xd8c5a6,-.21,4,2);
      }
    }
    // A fringe of pale hairs crosses the edge of the lower jaw.
    if(lion)for(let j=0;j<172;j++){
      const f=rand(j+42*s),z=s*.077*f;
      const x=1.048+.037*rand(1.6*j)-.055*f*f;
      const y=.781+.017*rand(4*j+13)+.024*f*f;
      const len=.008+.014*rand(1.08*j+9);
      wisp(m,jaw,4,0xc3a883,[x-.002,y+.023,z],[x+.005,y+.004,z],[x-.005,y-len,z+s*(f-.36)*.013],
        .00096,[.714,.3,s]);
    }
    for(let j=0;j<162;j++){
      const a=rand(j*1.14),x=lion?1.003+.085*a:.967+.138*a,z=s*(.006+.06*rand(j*2));
      const y=(lion?.779+.012*(2*a-1)**2:.77+.008*a)+.016*(z/.061)**2+.015*rand(j+1);
      wisp(m,jaw,4,0xd9c8ac,[x,y+.024,z],[x-.001,y,z],[x-.015*rand(j),y-.018*rand(2*j),z+s*.005],.00175,[1,0,0]);
    }
  }
  // Recessed nostrils turn up around the dark leather. The dorsal edge
  // grows out of the bridge and falls away into the vertical cleft.
  const cuts=41;
  for(let i=0;i<=20;i++){
    const t=i/20,base=m.pos.length/3;
    for(let k=0;k<cuts;k++){
      const q=(k/(cuts-1)-.5)*2,d=abs(q);
      const z=q*(.055*(1-t)**(lion?1.07:.808)+.002+(lion?.015:.008)*bell((t-.31)*5));
      const y=.911-(lion?.046:.041)*t+(lion?.013:.009)*d*d-(lion?.002:.003)*bell(q*3)+(lion?.0032:.0049)*bell((t-.52)*8);
      const wing=bell((d-(lion?.748:.836))*(lion?4.51:5.3))*bell((t-.32)*5.41);
      const seal=lion?belt(t,0,.13)*(1-belt(d,.91,1)):1;
      const x=surface(y,z)-.0006+seal*(.0026+.014*(1-.56*d*d)*sin(.24+2.7*t)-(lion?.009:.007)*wing);
      const shade=wing>(lion?.21:.126)?0x0b0807:t>.6?0x2e201f:lion?0x735950:0x553a32;
      add(m,V(x,y,z),shade,-3,head);
    }
    if(i)join(m,base,cuts,false);
  }
  const seam=[];
  for(let i=0;i<=7;i++){
    const y=(lion?.849:.844)+i*.005;
    seam.push([surface(y,0)+.003,rimY(y,0,1.12),0,.0026,.0025+.0008*i/7]);
  }
  m.sweep(seam,head,-1,0x38231c,PI/2,7,2);
  return jaw;
}
// A lock follows four points on a curved strand. Its ends taper to
// different lengths. Overlapping fans cast narrow shadows on the coat.
function lock(m,bone,c,root,comb,fall,side,width,shade=1){
  const start=m.pos.length/3;
  const axis=side.normalize();
  const p=V(),d=V();
  const wave=rand(start*3.17),bend=.019*(wave-.5);
  const poll=belt(root.y,1.008,1.125);
  const cuts=poll>.24?7:6;
  for(let j=0;j<=cuts;j++){
    const t=j/cuts;
    p.copy(root).addScaledVector(comb,(2.-t)*t).addScaledVector(fall,t*t);
    // Curls run in small groups. The taper and a little independent
    // twist at the tip keep the light from tracing straight comb marks.
    p.x+=t*t*(.014*sin(27*root.y+53*root.z+4*t)+bend);
    p.y+=t*((.012-.007*poll)*cos(28*root.x+35*root.z+7*t)+bend);
    p.z+=t*((.017-.006*poll)*sin(29*root.x+42*root.y+5*t)+bend);
    const rootFade=.57+.43*belt(t,0,.23);
    p.z+=.014*poll*t*sin(27*root.y+34*root.x+11*t);
    p.y+=.008*t*t*cos(58*root.z+7*t+3*wave);
    d.copy(axis).multiplyScalar(width*(.69+.28*wave)*rootFade*(1.-.991*t**1.28)*(1.-.3*poll));
    const ao=shade*(.71+.51*t+.27*poll);
    // The fractional part of the mane label is the flexibility of
    // this point. A root stays put even in a gust.
    const zone=5+.25*t*t;
    add(m,p.clone().sub(d),c,zone,bone,ao);
    add(m,p.clone().add(d),c,zone,bone,ao*.98);
    if(j){
      const k=start+2*j;
      m.indices.push(k-2,k-1,k,k-1,k+1,k);
    }
  }
}
function maleMane(m,b){
  const first=m.pos.length/3;
  const rows=[
    [.228,.754,0,.129,.127,0],[.363,.765,0,.188,.17,.09],[.508,.797,0,.253,.19,.36],
    [.629,.839,0,.298,.211,.75],[.739,.881,0,.304,.224,.92],[.811,.906,0,.27,.204],
    [.865,.936,0,.203,.173],[.905,.951,0,.14,.141],[.929,.957,0,.08,.088]
  ];
  m.sweep(rows,b.head,5,0x786049,.126,36,4,b.body);
  const tones=[0x62432e,0x836348,0x614534,0x907351,0x926743,0x694a31,0x745035,0xb18b61,0x79573c];
  const streak=[0xb98856,0xa87748,0xb8905d,0x8c6541,0x9d754c,0xb48150,0xbd9868,0x9b764d];
  const seed=m.seed*821.16,r=k=>rand(k+seed);
  // Growth changes direction around the ear. The long guard hairs
  // follow the back of the neck, then turn under the jaw at the front.
  for(let i=0;i<1530;i++){
    const u=r(i*31.12)*5.92+1,idx=Math.floor(u),t=u-idx;
    const [x,y,,h,w]=rows[idx].map((n,j)=>mix(n,rows[idx+1][j],t));
    const a=tau*r(i*41.13),s=sin(a),c=cos(a),q=r(i+3.36);
    const crown=belt(c,.42,.989),front=belt(u,4.3,7),rear=1-belt(u,1,3);
    const flow=.011*sin(13*a+u*2.3)+.005*sin(33*a+1.17*u);
    const loft=.014+.022*r(i+.91)+flow,ruff=.089+.083*q+.023*sin(5*a+u);
    const root=V(x-.023*c,y+c*(h-.017),s*(w-.012));
    const comb=V(-.037-.032*crown+.03*front-.028*rear,c*loft-.011+.011*crown,s*(.018+loft*.7));
    const fall=V(-(.043+.91*crown+.37*rear+.18*front)*ruff,
      -(1.-.73*crown)*ruff-.032*crown+.007*cos(i*3.16),s*(.012+.035*front-.028*r(i+17))+.014*sin(a*17+u));
    lock(m,b.head,tones[Math.floor(r(i+16)*tones.length)],root,comb,fall,V(.22,-s,c),.0022+.0025*r(i+43),.94+.12*sin(a*7));
  }
  // Low forelock with an off-centre part. Its roots follow the curved
  // forehead all the way to the ear, so no straight hairline is visible.
  const part=.019*cos(seed);
  for(let i=0;i<592;i++){
    const z=.283*(r(.713*i)-.5),q=r(i+36.6),v=z/.1415;
    const x=.947-.165*q-.057*v*v+.012*sin(58*z+seed);
    const y=1.14-.038*v*v-.014*((x-.825)/.093)**2;
    const curl=sin((z-part)*15.2+.27*q+.13*cos(43*z));
    const tone=i%4?tones[Math.floor(r(i+39)*tones.length)]:streak[i%7];
    const root=V(x,y-.024,z);
    const comb=V(.014-.043*q,.057+.022*r(i+24)+.011*cos(43*z+seed)-.008*q,
      .061*curl+.009*sin(seed)+.008*cos(q*13));
    const fall=V(-.09-.069*r(i+2),-.038-.055*q-.032*abs(v),.033*curl+.004*sin(seed)+.017*sin(i));
    lock(m,b.head,tone,root,comb,fall,V(.17,v*.49,1),.00076+.00187*r(i+31));
  }
  // A broken arc of shorter guard hairs bridges the forehead and
  // the longer locks behind the ears. Follow the curve of the skull.
  for(let i=0;i<510;i++){
    const k=i+731.25,z=.331*(r(k*4.59)-.5),f=abs(z)/.166;
    const q=r(k+2),s=sin((z-part)*13.9+q*.54);
    const y=1.093+.029*q-.085*f*f+.008*sin(62*z+7*q);
    const x=.948-.055*f*f-.044*q+.007*sin(z*57);
    const root=V(x,y,z*.94);
    const comb=V(.011-.032*q,.04+.024*r(k+72)-.033*f*f,.05*s+.009*cos(47*z));
    const fall=V(-.081-.06*r(k+42),.009-.116*f*f-.021*q,.052*s+.009*cos(z*87));
    lock(m,b.head,i%4?tones[i%9]:streak[i%8],root,comb,fall,V(.2,-f*s,1),.001+.00128*r(k-7),1.08);
  }
  // Over the poll the coat grows up, then streams back into the
  // mantle. A staggered crown also covers the part behind each ear.
  for(let i=0;i<846;i++){
    const f=r(33.22*i+.34),a=1.84*(r(3*i-12.45)-.5),c=sqrt(1-a*a);
    const u=1.94+3.93*f,j=Math.floor(u);
    const [x,y,,h,w]=rows[j].map((v,k)=>mix(v,rows[j+1][k],u-j));
    const root=V(x-.021*c,y+(h-.009)*c,a*(w-.006));
    const curl=sin(23*a+7*f+seed);
    const comb=V(-.049-.035*f,.05+.02*r(i+19)+.014*curl-.042*(1-c),a*.078+.017*curl);
    const fall=V(-.072-.078*r(i+.89),-.076-.052*(1-f)-.079*(1-c),a*.034+.021*curl);
    lock(m,b.head,tones[i%9],root,comb,fall,V(.18,-a,c),.00136+.00198*r(11.4*i));
  }
  for(const s of [-1,1])for(let i=0;i<564;i++){
    const q=r(i*14.7+s),f=r(i+38.03),y=.782+.322*q;
    const x=.688+.231*f+.037*sin(q*PI);
    const z=.167-.031*belt(q,.66,1)+.008*sin(29*q)-.016*f;
    const len=(.076+.136*r(i+.761)+.042*sin(38*f+q*3.6))*(1-.31*belt(q,.63,.93));
    const root=V(x,y,z*s),comb=V(.017-.066*q+.024*cos(q*23),-.017-.018*q,s*(.041+.044*r(i+74)));
    const fall=V(.039-.073*f-.039*q+.063*cos(22*f+14*q),-len,s*(.037-.077*r(i+13)));
    const tone=r(i+.4)<f*.83?streak[i%8]:tones[i%9];
    lock(m,b.head,tone,root,comb,fall,V(1,-.15,s*.23),.00108+.00217*r(i+79),.84+.31*f);
  }
  // The short hairs fanning away from the corners of the eyes
  // overlap the coarser, darker locks down the side of the neck.
  for(const s of [-1,1])for(let i=0;i<368;i++){
    const k=i+42.52*s,f=r(12.48*k),u=r(k+.41);
    const y=.841+.248*f,x=.846+.105*u;
    const root=V(x,y,s*(.139+.042*sin(PI*f)-.016*u));
    const q=cos(26*f+seed+3*u);
    const reach=.056+.091*r(k+1.4);
    const comb=V(-.018-.019*u,.027*q+.027*(f-.65),s*(.051+.024*u));
    const fall=V(-reach,-(1.02-.53*f)*reach-.035+.038*q,s*(-.043+.043*r(k+12)));
    lock(m,b.head,streak[i%8],root,comb,fall,V(.18,-.3,s),.0007+.00117*r(k+86),1.06);
  }
  // Long curls break up the underside of the collar, where the
  // mane folds back under the jaw into the sternum.
  for(let i=0;i<470;i++){
    const q=r(17.2*i-.67),side=2*r(43*i+7.76)-1;
    const root=V(.785+.136*q-.051*side*side,.744+.032*q+.095*side*side,.189*side);
    const comb=V(.034+.016*q,-.061+.034*side*side,.049*side+.019*cos(21*side+q));
    const fall=V(-.035-.024*q-.064*r(i+11),-.105-.123*r(i+7)+.069*side*side,
      -.066*side+.066*cos(22*side+q*5));
    lock(m,b.head,tones[i%9],root,comb,fall,V(.26,side,1),.002+.0024*r(i+49),.86);
  }
  // The mantle drapes around the scapula. Overlapping tufts sweep
  // back in a low arc, breaking up the silhouette as the chest rolls.
  for(const s of [-1,1])for(let i=0;i<508;i++){
    const k=i+38.1*s,v=r(57.23*k),t=r(k+1.64),rise=belt(v,.53,.96);
    const x=.559+.143*t+.05*v;
    const y=.62+.467*v-.074*t+.034*sin(36*v+3*t);
    const lift=.9-1.26*(v-.57)**2;
    const z=.178-.087*(v-.5)**2-.093*rise;
    const root=V(x,y,s*z);
    const comb=V(-.026-.121*rise,-.034+.052*rise+.016*sin(k+v*14.8),
      s*(.067+.028*r(k+73)+.029*lift-.029*rise));
    const len=.14+.113*r(k+16.5)+.063*cos(28*v+2*t+seed);
    const fall=V(-len*(.44+.83*v)-.035*t,-.148+.044*rise-.078*r(k-4.83)+.011*sin(39*v+4*t),
      s*(-.03+.043*sin(17*v+3*t)+.024*r(k-.33)-.073*rise));
    const tone=r(k+8.16)>.42+.35*t?streak[i%8]:tones[i%9];
    lock(m,b.head,tone,root,comb,fall,V(.69-.52*v,-.49-.33*v,s*(v-.44)),
      .0016+.0031*r(k+69),.82+.26*v);
  }
  // Under the chin, the chest bears most of the weight of the mane.
  // Blend toward the spine along a curve, not a flat cut across the tips.
  for(let i=first;i<m.pos.length/3;i++){
    const off=i*3,y=m.pos[off+1],x=m.pos[off],z=m.pos[off+2];
    const weight=belt(y+.027*cos(17*z),.51,.857)*belt(x,.31,.661);
    const limit=.504+.81*(x-.51)**2+.77*z*z+.023*sin(37*z+4*x)+.014*cos(168*x+z*33);
    if(y<limit)m.pos[off+1]=Math.max(.493+.019*sin(17*z+23*x),limit+.31*(y-limit));
    // Lift the mantle over the poll and turn the cheek ruff out
    // from the jaw. End the locks at different heights on the bib.
    const crest=belt(y,1.083,1.202)*belt(x,.512,.749);
    const ripple=.6*sin(29*z+42*x)+.18*cos(70*z-17*x);
    m.pos[off+1]-=crest*(.005+.019*ripple);
    m.pos[off+2]+=crest*(.024*sin(15*z+seed*.7)+.011*sin(29*x-31*z));
    const hood=belt(y,1.011,1.169)*belt(x,.186,.616)*(1-belt(x,.77,.951));
    const edge=belt(abs(z),.069,.241)*belt(x,.365,.693)*(1-belt(y,.982,1.167));
    const wave=sin(27*y+12*x)+.43*cos(44*z+23*x);
    m.pos[off+1]+=.03*hood+.009*edge-.01*bell((x-.688)*5)+.018*wave*edge;
    // The long dark chest hair turns inward and shortens over the
    // forelegs. Splay the upper ruff and lift the hair over the ears.
    const bib=1-belt(y,.482,.87),side=belt(abs(z),.072,.24);
    const cheeks=edge*belt(y,.623,.935);
    m.pos[off+1]+=(.012+.04*side+.023*wave)*bib+.018*cheeks;
    // Hair over the temples turns down at the rim of the ear.
    const fringe=belt(abs(z),.175,.273)*belt(y,.913,1.102);
    m.pos[off+1]-=fringe*(.034+.016*wave);
    m.pos[off+2]*=1-.107*fringe+.18*edge+.249*hood+.035*wave*edge-.108*bib+.147*cheeks;
    m.pos[off+2]+=.024*bib*sin(23*y+26*x+21*z)+.0035*sin(x*42+y*64+z*31);
    m.pos[off]+=-.009*hood+.023*edge-.064*(1-weight)*belt(.826-y,0,.31);
    // Gravity pulls the long tips down below the jaw. Wind still
    // moves the free ends without translating the shorter undercoat.
    const tip=4*(m.zone[off]-5);
    const long=tip*bib*(.078+.031*wave+.02*cos(29*z+44*x));
    m.pos[off+1]+=crest*(-.009+.009*wave+.025*side)-long-.024*side*edge;
    const temple=belt(y,1.019,1.131)*belt(abs(z),.036,.165)*(1-belt(abs(z),.222,.311));
    m.pos[off+1]+=.021*temple+.016*tip*crest*sin(x*17+z*33);
    m.pos[off+2]+=.012*tip*sin(44*y+12*x+13*z);
    m.pos[off+2]*=1+.063*edge+.22*crest-.034*side-.065*bib;
    m.pos[off]-=.043*edge*(.65+.4*wave)+.038*bib;
    m.zone[off+2]*=.62+.19*crest+.05*edge+.09*wave;
    m.joints[4*i+1]=b.body.slot;
    m.weights[4*i]=min(weight,m.weights[4*i]);
    m.weights[4*i+1]=1-m.weights[4*i];
  }
}
import {muscle} from './mantle.js';
export function felineFace(m,b,male,coat,spotted){
  const hairs=[0x855d3d,0xc39665,0xa4774f,0xbd905d];
  const neck=spotted?[[.306,.734,0,.147,.132,0],[.465,.792,0,.219,.182,.21],[.643,.837,0,.223,.169,.72],
    [.787,.914,0,.162,.147],[.886,.933,0,.109,.115]]:
    [[.259,.735,0,.131,.12,0],[.39,.768,0,.185,.158,.05],[.517,.815,0,.177,.152,.31],
      [.639,.863,0,.172,.142,.69],[.735,.901,0,.159,.137,.94],[.831,.917,0,.14,.132],[.904,.914,0,.095,.105]];
  muscle(m,'Lion',neck,b.head,2,coat,.348,23,3,b.body);
  cranium(m,b.head,coat);
  // Very short fur follows the arc between the ears. At the temples
  // it parts around the ear cups and joins the coarser hairs below.
  for(let i=0;i<(spotted?428:716);i++){
    const angle=tau*rand(i+.761),f=rand(13.7*i);
    const y=1.097+.037*f,section=sample(y),r=section[2];
    const z=sin(angle)*r;
    const x=cos(angle)>0?surface(y,z,section):section[1]+.98*r*cos(angle);
    const up=.0029+.0038*rand(27*i+31);
    const out=z*.096+.002*sin(27*x+11*y);
    const fall=.013+.016*rand(3.1*i);
    wisp(m,b.head,3,hairs[i%4],[x+.004,y-.007,z],[x-.004,y+up*.64,z+out*.45],
      [x-fall,y+up,z+out],.00094,[.25,.4,sin(angle)+.62]);
  }
  const blink=eyes(m,b.head);
  const ears=[ear(m,b.head,-1,!spotted),ear(m,b.head,1,!spotted)];
  if(male)maleMane(m,b);
  for(const s of [-1,1])for(let i=0;i<247;i++){
    const h=rand(1.861*i),y=.843+.151*h;
    const z=s*sample(y)[2]*(.95+.047*rand(i*.47));
    const x=surface(y,z);
    const edge=Math.sign(z);
    wisp(m,b.head,3,hairs[i%4],[x-.005,y,z-edge*.021],[x,y-.012,z],[x-.014,y-.031*rand(2*i),z+(.005+.009*rand(i*2.37))*edge],.0022,[.3,1,.11]);
  }
  return {blink,ears,mandible:mouth(m,b.head,!spotted,male)};
}
export function animateFace(f,t,state,run,stalk,rest){
  const tensed=state.lock||0;
  const quiet=1-max(state.nuzzle||0,state.alert||0,state.nearMotor||0,abs(state.turnToCub||0),tensed,state.play||0,run,stalk);
  const drowsy=rest*max(0,quiet);
  const n=cos(t*1.41+.69*sin(t*.57))+.058*sin(t*.82);
  // The eyes can close before the weight comes down on the wrist.
  // The head stirs before a full blink reveals the eyes again.
  const cycle=cos(t*.211+.164*sin(.277*t));
  const nap=drowsy*belt(cycle,-.433,.018);
  const asleep=belt(drowsy,.48,.98)*belt(cycle,-.206,.302);
  const blink=1-belt(n,.954,1.021);
  f.blink.scale.y=max(.071,(1-.913*nap)*(1-.929*(1-blink)*(1-.78*run))*(1-.211*stalk));
  f.blink.position.y=.199-.00255*(1-f.blink.scale.y);
  for(let i=0;i<2;i++){
    const side=i?1:-1;
    const swivel=sin(t*1.7+i)*.32+.53*max(0,cos(t*2.7+i))**6*sin(t*15);
    f.ears[i].scale.setScalar(state.young?1.025:1);
    const perk=(state.perch?state.listen||0:0)*(i?.71:.43);
    f.ears[i].rotation.y=-side*(.18-.48*perk+swivel+.91*tensed+.51*run-.19*stalk);
    f.ears[i].rotation.x=side*(.06-.26*perk+.14*swivel+.33*tensed+.13*nap);
  }
  const pant=run*.22+(state.pant||0)*.33+(state.lock||0)*.36;
  const yawn=rest*belt(sin(t*.297),.96,1)*.455*(1-(state.nuzzle||0))*(1-asleep);
  f.mandible.rotation.z=-.004-max(yawn,pant*(.83+.17*sin(t*10)),.029*max(0,sin(t*.71))**4*(1-nap));
  return asleep;
}

// Shape in bind space. Keep the original paint coordinates for the tear
// ducts, eyelids and whisker follicles, independent of skull proportions.
export function facialPlanes(mesh,spotted,male,cub,spine){
  const g=mesh.geometry,pos=g.attributes.position,zone=g.attributes.zone;
  g.setAttribute('coatPoint',pos.clone());
  for(let i=0;i<pos.count;i++){
    const label=zone.getX(i);
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    if(!spotted&&label>=0&&label<=2&&x<.64&&x>-.137&&y>.57){
      // The scapula slides on the rib cage. Offset the skin on that
      // side of the body only. Ease out at the dorsal midline.
      const strip=x-.385+.52*(y-.816);
      const mound=bell(strip*7.26)*bell((y-.838)*5.11);
      const gain=.634*belt(abs(z),0,.097)*belt(y,.617,.839)*bell(strip*5.6);
      if(gain>.002){
        const {skinWeight:w,skinIndex:k}=g.attributes;
        const total=1-w.getW(i);
        const f=(1-gain)/max(total,.0001);
        w.setXYZW(i,w.getX(i)*f,w.getY(i)*f,w.getZ(i)*f,gain);
        k.setW(i,spine.blades[z>0?1:0].slot);
      }
      const crease=bell((strip+.164)*24)*belt(y,.566,.797)*(1-belt(y,.835,.97));
      const skin=.008*mound-.005*crease;
      pos.setZ(i,z+skin*Math.sign(z)*belt(abs(z),.024,.124));
      zone.setZ(i,zone.getZ(i)*(1-.041*crease));
    }
    if(male&&label>=2.5&&label<3.5){
      // Soft boundary between the forehead and the mane.
      const edge=belt(y+.043*abs(z)+.01*sin(63*z+51*y),1.066,1.155);
      const cheek=belt(abs(z),.118,.175)*(1-belt(x,.82,.945));
      const brow=bell((y-1.025)*37)*bell((abs(z)-.072)*22)*belt(x,.81,.944);
      zone.setZ(i,zone.getZ(i)*(1-.38*edge-.38*cheek-.33*brow));
    }
    if(male&&label>=0&&label<2.5){
      const fall=belt(y,.36,.64)*(1-belt(y,.966,1.192));
      const edge=.318+.13*(y-.84)+.032*sin(23*y+31*z)+.021*sin(42*y+18*x);
      const shade=belt(x,edge-.097,edge+.231);
      zone.setZ(i,zone.getZ(i)*(1-.48*shade*fall));
      // Give the weight-bearing forequarters a fuller silhouette,
      // tapering the flank ahead of the haunch without moving the feet.
      const ribs=bell((x-.134)*3.6)*belt(y,.28,.506);
      const hip=bell((x+.562)*5.4)*belt(y,.32,.704);
      const waist=bell((x+.317)*9)*bell((y-.495)*8);
      const fore=belt(x,.18,.425)*belt(y,.126,.311)*(1-belt(y,.58,.78));
      pos.setY(i,y+.047*ribs*(y-.648)-.11*hip*(y-.65)+.018*waist);
      pos.setZ(i,pos.getZ(i)*(1+.067*ribs-.075*hip-.081*waist)+.122*fore*(z-.108*Math.sign(z)));
    }
    if(cub&&x<.735&&label>=0&&label<2.5){
      // Soft flanks, shorter-looking forearms, large paw pads and a
      // rounded chest. Keep the planted skin of each digit at ground.
      const fore=x>0,px=fore?.517:-.561,pz=Math.sign(z)*(fore?.108:.125);
      const leg=1-belt(y,.22,.68);
      const paw=1-belt(y,.083,.167);
      const soft=bell((x+.034)*3.39)*bell((y-.45)*5.13);
      const bulk=belt(y,.34,.59)*(1-belt(x,.45,.696));
      pos.setXYZ(i,x+(.116*leg+.086*paw)*(x-px)*(1-belt(abs(x-px),.158,.3)),
        y*(1+.13*paw)-.022*soft,pos.getZ(i)+.227*leg*(z-pz)+.104*bulk*z);
    }
    if(x<.52||y<.46||label>=5&&label<5.5)continue;
    const skull=belt(x,.61,.849)*belt(y,.631,.87);
    const chin=belt(x,.856,1.066)*(1-belt(y,.78,.96));
    const jaw=label===4?1:0;
    const front=belt(x,.982,1.153);
    const pad=(1-belt(y,.92,.995))*skull;
    const high=belt(y,1.017,1.138);
    const taper=belt(x,.696,.963);
    const crown=bell((x-.867)*11);
    const xx=x-(spotted?.032:.007)*front-(spotted?.011:.006)*pad-(spotted?.024:.019)*chin-.007*jaw*front;
    const yy=y+(spotted?.011:-.004)*pad+(spotted?.006:-.01)*chin+.009*jaw*front+.017*high*skull+.005*crown*taper;
    const ear=label===6&&!spotted;
    const zz=z*(1+(.028+(male?.07:(spotted||cub)?.014:.032))*taper-.041*pad+.056*high)*(ear?(cub?.947:.929):1);
    if(ear){
      // Seat the base in the temporal muscle. Keep the rounded cup
      // above the head even when the ear turns to listen.
      const crown=belt(y,1.025,1.16);
      pos.setXYZ(i,xx-.006+.094*(yy-1.052)+(male?.016*crown:0),yy+.002+(male?.023:cub?.013:.008)*crown,
        zz*(cub?1.05:1.03)+Math.sign(z)*(male?.009:.004)*crown);
      continue;
    }
    if(cub){
      const orbit=bell((abs(z)-.074)*27)*bell((y-1.012)*28)*taper;
      const baby=taper*(1-belt(y,.903,1.003));
      const puff=bell((y-.96)*8)*(1-belt(x,.886,1.093));
      pos.setXYZ(i,xx-.031*front-.019*chin+.007*orbit,
        yy+.031*baby+.018*high+.32*(y-1.012)*orbit,
        zz*(1+.047*puff-.042*baby));
    }else pos.setXYZ(i,xx,yy,zz);
    if(spotted){
      // A high bridge above paired whisker pads. Lower the muzzle and
      // tuck the dark lip under the outer corners. The lashes and eyes
      // move with the orbit, independently of the forehead and nose.
      const side=abs(z);
      const nose=belt(x,.909,1.087)*(1-belt(y,.916,1.012));
      const corner=belt(side,.025,.097)*nose;
      const lobe=bell((side-.046)*27)*bell((y-.875)*44)*nose;
      const arc=bell((y-.973)*20)*(1-belt(side,.017,.084))*taper;
      const brow=bell((y-1.044-.056*side)*58)*bell((side-.075)*23)*taper;
      const eye=bell((y-1.012)*51)*bell((side-.074)*28)*taper;
      const dome=high*skull;
      const lower=(1-belt(y,.844,.881))*taper;
      const cut=belt(side,.04,.108)*lower;
      const cheek=bell((y-.941)*12)*belt(side,.067,.141)*taper;
      const px=xx+.013*arc+.011*lobe+.024*front-.007*eye+.008*brow-.018*cut-.01*dome;
      const py=yy-.023*nose-.016*corner-.012*cut+.007*brow+.009*dome-.099*(side-.073)*eye
        +.118*(y-1.012)*eye-.007*arc-.006*cheek;
      const pz=zz*(1-.098*taper-.062*pad-.044*lower+.067*cheek-.014*dome+.042*eye+.045*lobe);
      pos.setXYZ(i,px,py,pz);
      if(jaw)zone.setZ(i,zone.getZ(i)*(.92-.26*cut));
      continue;
    }
    // A broad cheekbone below the socket, a shallow stop at the
    // brow and a sloping bridge. Move the lids and lashes with the
    // skin, preserving the separate blink and jaw pivots.
    const side=abs(z),away=belt(side,.064,.143);
    const bone=bell((y-.956)*19)*belt(x,.708,.92)*away;
    const cheek=bell((y-.892)*19)*belt(x,.739,.876)*(1-belt(x,.94,1.04));
    const brow=bell((y-1.045-.09*(side-.07))*57)*bell((side-.071)*26)*taper;
    const socket=bell((y-1.011)*47)*bell((side-.074)*25)*taper;
    const dome=belt(y,1.038,1.14)*skull;
    const arch=bell((y-.963)*26)*(1-belt(side,.038,.086))*taper;
    // The nose leather slopes forward above a pair of deep, convex
    // whisker pads. Recess the lips behind the pads at either side.
    const muzzle=belt(x,.955,1.095);
    const bridge=bell((y-.909)*46)*(1-belt(side,.007,.07))*muzzle;
    const lip=(1-belt(y,.848,.877))*muzzle;
    const lobe=bell((y-.872)*43)*bell((side-.044)*32)*muzzle;
    const corner=bell((side-.065)*39)*lip;
    const px=pos.getX(i)+.006*bone+.009*brow-.002*socket+.014*arch+.01*bridge+.013*jaw*front
      +.009*lobe-.014*lip-.004*corner-.006*dome;
    const py=pos.getY(i)+.005*brow-.004*arch-.008*dome-.016*cheek*away
      +(male?-.107:cub?.186:.048)*(y-1.012)*socket-.006*lobe+.006*corner+.007*jaw;
    const pz=pos.getZ(i)*(1+.029*bone+.079*cheek+.059*arch-.057*dome
      +.029*socket+.02*lobe-.075*jaw*belt(x,.916,1.089)
      +(male?.081*pad+.044*bone+.052*bridge:0));
    if(male){
      const jowl=(1-belt(y,.881,.997))*belt(x,.83,1.069);
      const angle=(side-.071)*socket;
      // The dark lips turn down outside the pads. Deepen the chin
      // below that seam and keep the top of the jaw tucked under it.
      const lower=(1-belt(y,.783,.84))*belt(x,.821,1.067);
      const end=belt(side,.028,.091)*belt(x,.893,1.042)*(1-belt(y,.843,.901));
      const chinLine=bell((y-.836)*82)*belt(x,.93,1.057);
      const ridge=bell((y-1.036)*47)*belt(x,.809,.934);
      const tip=belt(x,1.009,1.149);
      pos.setXYZ(i,px+.007*brow+.004*pad+.023*lower-.023*tip+.004*ridge,
        py-.006*brow-.005*pad-.005*lobe-.003*jowl-.013*lower-.015*end
          -.103*angle-.007*corner-.004*ridge-.006*(y-1.012)*socket,
        pz*(1+.035*jowl+.051*bridge-.049*socket-.031*bone+.045*lower));
      if(label===4)zone.setZ(i,zone.getZ(i)*(.695-.4*chinLine-.246*belt(side,.044,.089)));
      if(label===-6)zone.setZ(i,zone.getZ(i)*.61);
    }else if(!cub){
      const breadth=belt(x,.875,1.072);
      // Keep the nuzzle at the bridge while softening the outer lips.
      const line=belt(side,.046,.093)*lip;
      pos.setXYZ(i,px+.002*brow+.007*arch,py-.004*pad-.004*line-.106*(side-.071)*socket,
        pz*(1+.054*pad*breadth+.021*bridge-.028*socket));
    }else pos.setXYZ(i,px,py,pz);
  }
  finishSurface(g);
  if(spotted||male)return;
  // The jaw can turn independently. Blend the normals along the fur
  // below the ears so light crosses from the cheek into the nape.
  const normals=g.attributes.normal,coat=V(),n=V();
  for(let i=0;i<pos.count;i++){
    const label=zone.getX(i);
    if(label<1.5||label>3)continue;
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const around=belt(x,.518,.696)*(1-belt(x,.782,.933));
    const below=belt(y,.671,.856)*(1-belt(y,1.018,1.093));
    const weight=around*below*belt(abs(z),.07,.127);
    if(!weight)continue;
    const rise=y-(.914+.306*(x-.821));
    coat.set(-.31*rise,rise,z*1.095).normalize();
    n.fromBufferAttribute(normals,i);
    if(n.z*z<0)coat.negate();
    n.lerp(coat,weight*.93).normalize();
    normals.setXYZ(i,n.x,n.y,n.z);
  }
}
