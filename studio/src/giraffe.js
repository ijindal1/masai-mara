// The cheek colour is sampled between the eye and muzzle of a side study.
// The cornea, lid, nostril opening and moving mouth live on their own skin.
import {Vector3,Color,MathUtils} from 'three';
const {PI,sin,cos,exp,abs}=Math, tau=PI*2;
const {smoothstep}=MathUtils;
const bell=x=>exp(-x*x);
export const cheek=`
  float side=abs(p.z),x=p.x,y=p.y;
  vec2 eyeOrigin=vec2(1.898,4.403);
  vec2 toEye=p.xy-eyeOrigin;
  float r=length(toEye*vec2(1.,1.74));
  // Allow the spots on either cheek to run into the more finely
  // speckled bridge. Bias at the crest prevents an obvious mirror axis.
  float span=smoothstep(1.942,2.314,x);
  float browBand=smoothstep(4.352,4.475,y);
  float channel=1.-smoothstep(.013,.089,side);
  vec2 uv=vec2(.469,.578)+toEye*vec2(mix(1.087,.936,span),mix(1.61,1.281,span));
  uv.x+=.084*channel*browBand+.0084*(fleck-.5);
  uv.y-=.026*span*smoothstep(4.229,4.27,y);
  uv.y+=.029*smoothstep(.147,.243,abs(toEye.y))*(1.-span);
  uv.y+=.019*channel;
  vec3 photograph=texture2D(cheekMap,uv).rgb;
  // The curved bridge turns nearly edge-on to a side camera. Carry
  // the forehead down that surface using an independent projection.
  float axis=clamp((x-1.755)*1.672,0.,1.);
  float roof=4.523-.32*(x-1.9)-.72*pow(max(0.,x-1.94),2.);
  float ridge=smoothstep(roof-.073,roof+.004,y);
  ridge=max(ridge,channel*smoothstep(4.32-.33*(x-1.9),4.365-.33*(x-1.9),y));
  vec2 bridge=vec2(.362+.411*axis+.283*p.z,.393-.042*axis+1.18*p.z);
  bridge.y+=.041*sin(axis*6.3)+.024*grain.x;
  bridge.x+=.019*grain.y;
  vec3 crest=texture2D(cheekMap,bridge).rgb;
  crest=mix(crest,vec3(.234,.115,.047)*(.673+.55*tone+.13*fleck),.197);
  photograph=mix(photograph,crest,ridge);
  float useStudy=smoothstep(1.699,1.784,x)*(1.-smoothstep(2.298,2.365,x));
  useStudy*=smoothstep(4.135,4.207,y)*(1.-smoothstep(4.532,4.576,y));
  useStudy*=smoothstep(.036,.075,r);
  vec2 n=p.xy-vec2(2.307,4.208);
  float aperture=length(vec2(n.x-.46*n.y,1.71*(n.y+.429*n.x)));
  useStudy*=smoothstep(.038,.077,aperture);
  float pierce=1.-smoothstep(.016,.127,r);
  float lightness=dot(photograph,vec3(.296,.591,.113));
  vec3 chalk=mix(photograph,vec3(.534,.343,.176),.17);
  chalk*=.764+.167*tone+.118*fleck;
  chalk=mix(chalk,vec3(.19,.087,.028),.289*(1.-smoothstep(.07,.33,lightness)));
  float speckle=mix(.146,.07,pierce);
  vec3 nose=mix(vec3(.088,.046,.029),vec3(.324,.198,.091),.246+.43*tone+.28*spotDust);
  vec3 head=mix(fur,vec3(.406,.261,.123)*(.652+.56*tone),.26);
  head=mix(head,nose,smoothstep(2.126,2.327,x-.144*(y-4.26)));
  head=mix(head,chalk,.944*useStudy);
  head*=1.-.051*ridge;
  head*=1.-.28*smoothstep(2.178,2.361,x);
  // The dark upper eyelid is slightly wider than the globe.
  head=mix(head,vec3(.033,.018,.012),1.-smoothstep(.032,.077,r+.008*grain.y));
  head*=1.+speckle*(fleck-.51)+.163*(fine-.51);
  fur=mix(fur,head,face);
`;

const vector=(...a)=>new Vector3(...a);
const hash=t=>MathUtils.euclideanModulo(sin(63.7*t)*313.271,1);

function band(m,base,n,reverse){
  for(let j=0;j<n;j++){
    const a=base+j,b=base+(j+1)%n;
    if(reverse)m.indices.push(a-n,b-n,a,b-n,b,a);
    else m.indices.push(a-n,a,b-n,b-n,a,b);
  }
}

// A lid follows the edge of an almond-shaped cornea. Work in the plane
// of the eye, whose outward normal also has a small forward component.
export function giraffeEye(m,skull,lid,side){
  const make=(u,v,d)=>vector(1.897+.962*u+.263*d,4.402+v+.027*u,side*(.128+.962*d-.263*u));
  const rings=[
    [.001,.022,0x100d0b],[.383,.021,0x1a1210],[.618,.0188,0x332019],[.809,.0176,0x21130e],
    [.934,.014,0x0d0d0b],[.978,.011,0x160f0d],[1.038,.017,0x1e1613],
    [1.157,.018,0x3e2d21],[1.217,.011,0x3d2717],[1.424,.01,0x775039],
    [1.729,.008,0x926440],[2.051,-.019,0xb79764]
  ];
  const n=34;
  for(let i=0;i<rings.length;i++){
    const first=m.pos.length/3,[r,d,colour]=rings[i];
    for(let k=0;k<n;k++){
      const a=tau*k/n,q=cos(a),v=sin(a);
      const tall=.0213*(1-.254*abs(q)*(1-smoothstep(r,.943,1.82)));
      const lift=.0041*v*bell((r-1.315)*4.62);
      const p=make(.0391*q*r,v*r*tall-.0025*q*q,d+lift);
      const c=i>=9?new Color(0xfff7ee):new Color(colour);
      const blink=1-smoothstep(r,.979,1.62);
      m.skin(p,c,i<5?-2:i>=9?2:-1,lid,blink,skull,.806+.117*v+.045*q);
    }
    if(i)band(m,first,n,side<0);
  }
  const flash=make(.0078,.0059,.0227);
  m.oval(lid,0xb2ccda,...flash.toArray(),.0042,.0022,.0025,.15,8,-2);
  // The hairs angle forwards over the upper margin and close with it.
  for(let k=0;k<32;k++){
    const t=(k+.14*hash(k))*.061-.95,j=hash(k*4.491+side),d=hash(k*6.98);
    const x=t*.038,y=.0186*sqrtSafe(1.-t*t)*(1-.254*abs(t));
    const u=make(x,y-.002,.015),v=make(x+.004*t,y+.0014+j*.003,.026);
    const tip=make(x+.012*t+.008*(j-.5),y-.005+.011*d,.034+.021*j);
    m.sweep([[...u.toArray(),.00162,.00111],[...v.toArray(),.0012,.00114],
      [...tip.toArray(),.00018,.00019]],lid,-1,k%4?0x352516:0x614736,.84,3,1);
  }
}

const sqrtSafe=n=>Math.sqrt(Math.max(0,n));

export function giraffeNose(m,head,s){
  // Sculpt a shallow oblique hollow inside a fleshy folded rim. It
  // dilates a little during an intake of breath and darkens inside.
  const x=2.308,y=4.214,z=.091;
  const nose=m.bone('nostril',head,[x,y,s*z]);
  const rings=[
    [.02,.006,0x0d0d0b],[.54,.0075,0x191512],[.76,.008,0x2a1a12],[.91,.012,0x372013],
    [.976,.016,0x58402e],[1.129,.015,0x6d4c33],[1.243,.011,0x936c49],[1.512,.005,0x704727],
    [1.84,-.018,0x704e29]
  ];
  const n=28;
  rings.forEach(([r,d,c],k)=>{
    const b=m.pos.length/3;
    for(let i=0;i<n;i++){
      const a=i*tau/n,q=cos(a),h=sin(a);
      const u=.033*q*r,v=.011*h*r*(1-.47*abs(q));
      const x1=.875*u+.478*v,y1=.875*v-.478*u+.0027*(1-q*q);
      const dist=d+.004*h*bell((r-.984)*4.5);
      const depth=z-.246*x1-.176*y1-6.51*x1*x1-12.7*y1*y1;
      const p=vector(x+x1+.254*dist,y+y1+.303*dist,s*(depth+dist));
      m.skin(p,new Color(c),k<4?-3:-1,nose,1-smoothstep(r,.71,1.49),head,.786+.13*h);
    }
    if(k)band(m,b,n,s<0);
  });
  return nose;
}

export function crown(m,head,side){
  const z=side*.086;
  // The skin-covered horn widens at its base. The dark end is a dense
  // brush with individual longer hairs left around the edge.
  const row=[
    [1.803,4.459,.071,.056],[1.797,4.519,.056,.044],[1.778,4.564,.036,.032],
    [1.764,4.614,.031,.03],[1.746,4.646,.041,.039],[1.737,4.668,.037,.031],
    [1.732,4.683,.014,.012],[1.73,4.687,.002,.002]
  ];
  const start=m.pos.length/3;
  m.sweep(row.map(([x,y,h,w],j)=>[x,y,z+side*.003*j,h,w]),head,2,0xfff6ea,1.891,17,3);
  const tint=new Color();
  for(let j=start*3;j<m.pos.length;j+=3){
    const q=m.pos[j+1];
    if(q<4.531)continue;
    const t=smoothstep(q+.003*cos(m.pos[j]*171),4.588,4.675);
    tint.setRGB(.86-.699*t,.794-.67*t,.669-.568*t);
    m.cols[j]=tint.r;m.cols[j+1]=tint.g;m.cols[j+2]=tint.b;
  }
  for(let j=0;j<67;j++){
    const a=j*2.39996,dist=.036*Math.sqrt(j/67);
    const e=hash(j+side*.29);
    const x=1.74+dist*cos(a),u=z+side*.017+dist*sin(a);
    const tip=4.685+.027*e-.011*dist/.036;
    m.sweep([[x+.009,4.631,u,.0062,.0057],[x,4.667,u,.0043,.0037],
      [x-.017-.013*e+.011*cos(a),tip,u+.008*sin(a),.00032,.00032]],
      head,-1,[0x30241b,0x593e29,0x3a2719,0x493222][j%4],1.891,3,1);
  }
}


// The body surface is continuous from the shoulder to the upper lip.
// Give the poll a bony ridge and the muzzle a full, rounded upper lip.
export function profile(m){
  m.shapeMantle=start=>{
    for(let i=start*3;i<m.pos.length;i+=3){
      const x=m.pos[i],y=m.pos[i+1],z=m.pos[i+2];
      if(x<1.627||y<4.013)continue;
      const brow=bell((x-1.919)*14)*bell((y-4.467)*25);
      const bridge=bell((x-2.035)*14)*bell(z*15)*smoothstep(y,4.32,4.471);
      const cheek=bell((x-1.886)*10)*bell((y-4.282)*15);
      const eye=bell((x-1.897)*26)*bell((y-4.401)*41);
      const nose=smoothstep(x,2.161,2.287);
      const lip=smoothstep(x,2.273,2.37);
      m.pos[i]+=.037*lip+.006*brow;
      m.pos[i+1]+=.018*brow+.019*bridge-.012*cheek-.012*lip;
      m.pos[i+2]*=1+.107*brow+.078*cheek-.064*eye+.101*nose;
    }
  };
}

export const listening=`
  // The fine inner hairs run from the ear base toward its tip.
  if(vZone.x< -4.82){
    vec3 d=vec3(vRest.xy-vec2(1.708,4.423),abs(vRest.z)-.081);
    vec3 n=normalize(vec3(-.169,.117,.247));
    vec3 vert=normalize(vec3(0.,n.z,-n.y));
    float u=clamp(dot(d,n)/.322,0.,1.);
    float across=dot(d,vert);
    vec2 a=vec2(.253-.208*u-.167*across,.582+.096*u*u+.027*u+1.11*across);
    vec3 wisps=texture2D(cheekMap,a).rgb;
    float inner=smoothstep(.112,.306,u)*(1.-smoothstep(.792,.976,u));
    inner*=1.-smoothstep(.04,.066,abs(across)+.029*abs(u-.52));
    float fuzz=fibre(vec2(u*52.,across*291.)+vZone.y);
    float patchTone=fibre(vec2(u*13.,across*71.)+.76*fuzz+vZone.y);
    vec3 innerDye=wisps*vec3(.813,.774,.762);
    float cavity=smoothstep(.01,.36,-vZone.x-5.);
    diffuseColor.rgb=mix(diffuseColor.rgb,innerDye,cavity*inner*.86);
    diffuseColor.rgb*=.68+.273*fuzz+.301*patchTone;
    diffuseColor.rgb*=1.-.486*(1.-smoothstep(.116,.21,u));
  }
`;
function bristle(m,p,q,rad,tint,bone){
  const offset=q.clone().sub(p),along=vector(-offset.y,offset.x,0).normalize().multiplyScalar(rad);
  const centre=p.clone().lerp(q,.53);
  centre.y+=.05*offset.length();
  const c=new Color(tint),k=m.pos.length/3;
  m.skin(p.clone().add(along),c,-4,bone,1,null,.668);
  m.skin(p.clone().sub(along),c,-4,bone,1,null,.739);
  m.skin(centre.clone().addScaledVector(along,.61),c,-4,bone,1,null,.874);
  m.skin(centre.clone().addScaledVector(along,-.61),c,-4,bone,1,null,.93);
  m.skin(q,c,-4,bone,1,null,1.26);
  m.indices.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4);
}

export function earFuzz(m,bone,p,wide,along,upper,side,t,idx,short=false){
  const radius=hash(idx+side*.33),reach=(short?.677:1)*(.007+.014*radius);
  const end=p.clone().addScaledVector(wide,reach*upper).addScaledVector(along,-side*.01);
  end.z+=reach*(.29+hash(idx+7.418))*side;
  end.x-=.011;
  const tint=short?(t>.75||idx%7===0?0x4a382c:0xf3e3c9):t>.63?0xf7e5cc:t>.23?idx%3===0?0x926e53:0xe4bc89:0xb29276;
  bristle(m,p,end,.0014,tint,bone);
}

export function whiskers(m,head,jaw,side){
  for(let i=0;i<44;i++){
    const u=hash(3*i+1),v=hash(3*i+1.29+side),w=hash(i+side*.4463);
    const t=.094+.815*u;
    const x=2.27+.107*t,y=4.173+.015*t+.031*(v-.5);
    const z=side*(.082-.033*t*t+.007*t);
    const a=vector(x,y,z),b=vector(x+.014+.024*u,y+.046*(v-.46),z+side*(.011+.009*w));
    const tint=i%3?0x715843:0xb19975;
    bristle(m,a,b,.00059+.00062*v,tint,head);
    if(i%2)continue;
    const root=vector(2.213+u*.096,4.115+.004*v,side*(.045+.016*v));
    const tip=root.clone().add(vector(w*.016,-.013-.018*u,.012*side));
    bristle(m,root,tip,.00087,tint,jaw);
  }
}
