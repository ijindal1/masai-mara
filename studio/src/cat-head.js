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
function ear(m,head,side){
  const s=side,ear=m.bone('ear',head,[.797,1.041,s*.126]);
  const point=(a,r,d)=>{
    const u=r*sin(a),v=r*cos(a);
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
    const c=[0x6a452d,0x8b643d,0xc69662,0xaf845b,0xdda96b][i%5];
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
function mouth(m,head){
  const jaw=m.bone('jaw',head,[.883,.852,0]);
  m.sweep([[.77,.876,0,.031,.046],[.85,.833,0,.075,.109],[.936,.822,0,.069,.107],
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
      const z=.048+.009*col+.0026*row+.001*rand(i+s);
      const h=.856+.0098*row+.0014*col+.0026*rand(2*i+s),x=surface(h,z),y=rimY(h,z,x);
      m.oval(head,0x634431,x+.00015,y,s*z,.0028,.00194,.00186,-.13,6);
      if(i%2===0){
        const bow=.014+.044*rand(2*i+s)-row*.01,len=.081+.055*rand(i+s*2);
        const out=.046-.005*col;
        m.sweep([[x,y,s*z,.00063,.00066],[x+out*.74,y+.007,s*(z+.033),.0006,.00047],
          [x+out,y+.008-.29*bow,s*(z+len*.68),.00043,.0004],
          [x+out-.018*rand(i),y-bow,s*(z+len),.00009,.0001]],head,-6,0xd8c5a6,-.21,4,2);
      }
    }
    for(let j=0;j<162;j++){
      const a=rand(j*1.14),x=.967+.138*a,z=s*(.006+.06*rand(j*2));
      const y=.77+.016*(z/.061)**2+.015*rand(j+1)+.008*a;
      wisp(m,jaw,4,0xd9c8ac,[x,y+.024,z],[x-.001,y,z],[x-.015*rand(j),y-.018*rand(2*j),z+s*.005],.00175,[1,0,0]);
    }
  }
  // Recessed nostrils turn up around the dark leather. The dorsal edge
  // grows out of the bridge and falls away into the vertical cleft.
  const cuts=41;
  for(let i=0;i<=20;i++){
    const t=i/20,base=m.pos.length/3;
    for(let k=0;k<cuts;k++){
      const q=(k/(cuts-1)-.5)*2,d=abs(q),z=q*(.055*(1-t)**1.07+.002+.008*bell((t-.31)*5));
      const y=.911-.041*t+.009*d*d-.003*bell(q*3)+.0032*bell((t-.52)*8);
      const wing=bell((d-.836)*5.3)*bell((t-.32)*5.41);
      const x=surface(y,z)+.002+.014*(1-.56*d*d)*sin(.24+2.7*t)-.007*wing;
      const shade=wing>.21?0x160f0d:t>.6?0x2e201f:0x553a32;
      add(m,V(x,y,z),shade,-3,head);
    }
    if(i)join(m,base,cuts,false);
  }
  const seam=[];
  for(let i=0;i<=7;i++){
    const y=.844+i*.005;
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
  for(let j=0;j<=4;j++){
    const t=j*.25;
    p.copy(root).addScaledVector(comb,(2.-t)*t).addScaledVector(fall,t*t);
    d.copy(axis).multiplyScalar(width*(1.-.989*t*t));
    const ao=shade*(.66+.38*t);
    add(m,p.clone().sub(d),c,5,bone,ao);
    add(m,p.clone().add(d),c,5,bone,ao*.98);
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
    [.629,.833,0,.285,.21,.75],[.739,.874,0,.292,.224,.92],[.811,.901,0,.269,.204],
    [.865,.936,0,.192,.173],[.905,.951,0,.14,.141],[.929,.957,0,.08,.088]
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
    const z=.246*(r(.713*i)-.5),q=r(i+36.6),v=z/.123;
    const x=.938-.176*q-.051*v*v+.012*sin(58*z+seed);
    const y=1.137-.032*v*v-.014*((x-.825)/.093)**2;
    const curl=sin((z-part)*14.+.11*q);
    const tone=tones[Math.floor(r(i+39)*tones.length)];
    const root=V(x,y-.015,z),comb=V(.002-.039*q,.056+.031*r(i+24)+.015*cos(42*z+seed)-.014*q,.025*curl+.019*sin(seed));
    const fall=V(-.087-.061*r(i+2),-.028-.059*q-.016*abs(v),.029*curl+.029*sin(seed)+.013*sin(i));
    lock(m,b.head,tone,root,comb,fall,V(.17,v*.49,1),.00115+.0029*r(i+31));
  }
  for(const s of [-1,1])for(let i=0;i<564;i++){
    const q=r(i*14.7+s),f=r(i+38.03),y=.782+.322*q;
    const x=.688+.231*f+.037*sin(q*PI);
    const z=.167-.031*belt(q,.66,1)+.008*sin(29*q)-.016*f;
    const len=(.076+.136*r(i+.761)+.042*sin(38*f+q*3.6))*(1-.31*belt(q,.63,.93));
    const root=V(x,y,z*s),comb=V(.017-.066*q+.024*cos(q*23),-.017-.018*q,s*(.041+.044*r(i+74)));
    const fall=V(.039-.073*f-.039*q+.063*cos(22*f+14*q),-len,s*(.037-.077*r(i+13)));
    const tone=r(i+.4)<f*.83?streak[i%8]:tones[i%9];
    lock(m,b.head,tone,root,comb,fall,V(1,-.15,s*.23),.0012+.0024*r(i+79),.84+.31*f);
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
      .0017+.0036*r(k+69),.82+.26*v);
  }
  // Under the chin, the chest bears most of the weight of the mane.
  // Blend toward the spine along a curve, not a flat cut across the tips.
  for(let i=first;i<m.pos.length/3;i++){
    const off=i*3,y=m.pos[off+1],x=m.pos[off],z=m.pos[off+2];
    const weight=belt(y+.027*cos(17*z),.51,.857)*belt(x,.31,.661);
    const limit=.504+.81*(x-.51)**2+.77*z*z+.023*sin(37*z+4*x)+.014*cos(168*x+z*33);
    if(y<limit)m.pos[off+1]=Math.max(.493+.019*sin(17*z+23*x),limit+.31*(y-limit));
    m.pos[off]-=.075*(1-weight)*belt(.826-y,0,.31);
    m.joints[4*i+1]=b.body.slot;
    m.weights[4*i]=min(weight,m.weights[4*i]);
    m.weights[4*i+1]=1-m.weights[4*i];
  }
}
import {muscle} from './mantle.js';
export function felineFace(m,b,male,coat){
  const hairs=[0x855d3d,0xc39665,0xa4774f,0xbd905d];
  muscle(m,'Lion',[[.306,.734,0,.147,.132,0],[.465,.792,0,.219,.182,.21],[.643,.837,0,.223,.169,.72],
    [.787,.914,0,.162,.147],[.886,.933,0,.109,.115]],b.head,2,coat,.348,23,3,b.body);
  cranium(m,b.head,coat);
  const blink=eyes(m,b.head);
  const ears=[ear(m,b.head,-1),ear(m,b.head,1)];
  if(male)maleMane(m,b);
  for(const s of [-1,1])for(let i=0;i<247;i++){
    const h=rand(1.861*i),y=.843+.151*h;
    const z=s*sample(y)[2]*(.95+.047*rand(i*.47));
    const x=surface(y,z);
    const edge=Math.sign(z);
    wisp(m,b.head,3,hairs[i%4],[x-.005,y,z-edge*.021],[x,y-.012,z],[x-.014,y-.031*rand(2*i),z+(.005+.009*rand(i*2.37))*edge],.0022,[.3,1,.11]);
  }
  return {blink,ears,mandible:mouth(m,b.head)};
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
      const gain=.674*belt(abs(z),0,.097)*belt(y,.571,.81)*bell(strip*5.6);
      if(gain>.002){
        const {skinWeight:w,skinIndex:k}=g.attributes;
        const total=1-w.getW(i);
        const f=(1-gain)/max(total,.0001);
        w.setXYZW(i,w.getX(i)*f,w.getY(i)*f,w.getZ(i)*f,gain);
        k.setW(i,spine.blades[z>0?1:0].slot);
      }
      const crease=bell((strip+.164)*24)*belt(y,.566,.797)*(1-belt(y,.835,.97));
      const skin=.011*mound-.006*crease;
      pos.setZ(i,z+skin*Math.sign(z)*belt(abs(z),.024,.124));
      zone.setZ(i,zone.getZ(i)*(1-.085*crease));
    }
    if(male&&label>=0&&label<2.5){
      const fall=belt(y,.36,.64)*(1-belt(y,.966,1.192));
      const edge=.318+.13*(y-.84)+.032*sin(23*y+31*z)+.021*sin(42*y+18*x);
      const shade=belt(x,edge-.097,edge+.231);
      zone.setZ(i,zone.getZ(i)*(1-.47*shade*fall));
    }
    if(cub&&x<.735&&label>=0&&label<2.5){
      // Soft flanks, shorter-looking forearms, large paw pads and a
      // rounded chest. Keep the planted skin of each digit at ground.
      const fore=x>0,px=fore?.517:-.561,pz=Math.sign(z)*(fore?.108:.125);
      const leg=1-belt(y,.22,.68);
      const paw=1-belt(y,.083,.167);
      const soft=bell((x-.08)*2.58)*bell((y-.45)*5.13);
      const bulk=belt(y,.34,.59)*(1-belt(x,.45,.696));
      pos.setXYZ(i,x+(.116*leg+.086*paw)*(x-px)*(1-belt(abs(x-px),.158,.3)),
        y*(1+.114*paw)-.052*soft,z+.176*leg*(z-pz)+.117*bulk*z);
    }
    if(x<.52||y<.46||label===5)continue;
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
    const zz=z*(1+(.028+(male?.07:.014))*taper-.041*pad+.056*high)*(ear?(cub?.947:.929):1);
    if(ear){
      pos.setXYZ(i,xx-.021-.13*(yy-1.052),yy-(cub?.004:.007),zz);continue;
    }
    if(cub){
      const orbit=bell((abs(z)-.074)*27)*bell((y-1.012)*28)*taper;
      const baby=taper*(1-belt(y,.903,1.003));
      const puff=bell((y-.96)*8)*(1-belt(x,.886,1.093));
      pos.setXYZ(i,xx-.031*front-.019*chin+.007*orbit,
        yy+.031*baby+.018*high+.32*(y-1.012)*orbit,
        zz*(1+.047*puff-.042*baby));
    }else pos.setXYZ(i,xx,yy,zz);
  }
  g.computeVertexNormals();
}
