// Western white-bearded wildebeest. Bind-space dimensions in metres.
import {CatmullRomCurve3,Color,MathUtils,Vector3} from 'three';
import {wetEye,filament,strand,rim} from './pelage.js';
const {PI,cos,sin,exp}=Math;
const {smoothstep}=MathUtils;
const X=1.152,Y=1.275,theta=-PI/3;
const A=cos(theta),B=-sin(theta);
const p=(a,h,z=0)=>new Vector3(X+A*a+B*h,Y-B*a+A*h,z);
const rows=([a,upper,lower,w,k])=>[...p(a,(upper+lower)*.5).toArray(),(upper-lower)*.5,w,k];
const bell=(u,v)=>exp(-(u*u+v*v));

export const bullAngle=theta;
export const bullSkull=[
  [-.211,-.123,-.13,.008],[-.17,.039,-.249,.114],[-.124,.093,-.271,.139],
  [-.055,.102,-.255,.161],[-.006,.093,-.238,.154],[.058,.071,-.221,.139],
  [.121,.055,-.201,.121],[.16,.052,-.198,.103],[.224,.056,-.166,.099],
  [.256,.053,-.145,.101],[.283,.054,-.125,.107],[.326,.057,-.105,.114],
  [.361,.041,-.094,.109],[.391,.017,-.094,.092],[.4,-.009,-.079,.057],
  [.405,-.047,-.052,.005]
].map(rows);

// A rounded bony ridge separates the skin around the eye from the horn
// base. Broaden the cartilage just above the mouth and square off the nose.
export function bullProfile(m){
  m.shapeMantle=start=>{
    for(let j=3*start;j<m.pos.length;j+=3){
      const x=m.pos[j],y=m.pos[j+1],z=m.pos[j+2];
      if(x<.84||y<.782)continue;
      const u=x-X,v=y-Y,a=u*A-v*B,h=u*B+v*A;
      const cheek=bell((a-.096)*13,(h+.143)*12);
      const ridge=bell((a-.056)*9.8,(h+.04)*25);
      const brow=bell((a+.052)*16,(h-.014)*13);
      const socket=bell(u*28,v*48);
      const boss=bell((a+.125)*19,(h-.045)*24);
      const pad=bell((a-.345)*24,(h+.014)*17);
      const channel=bell(z*41,(a-.192)*13.8)*smoothstep(h,-.002,.061);
      const end=bell((a-.368)*28,(h+.05)*13)*smoothstep(Math.abs(z),.011,.065);
      const relief=.019*boss-.007*channel+.006*end+.008*brow;
      m.pos[j]+=relief*B+.007*end;
      m.pos[j+1]+=relief*A-.009*end;
      m.pos[j+2]*=1+.093*cheek+.058*ridge+.066*brow-.117*socket+.039*pad+.127*boss;
    }
  };
}
export function bullLips(m,head,jaw){
  m.sweep([
    [.116,-.061,-.153,.058,0],[.181,-.107,-.182,.076,.04],
    [.226,-.102,-.164,.074,.124],[.266,-.099,-.156,.078,.393],
    [.298,-.092,-.145,.08,.643],[.346,-.092,-.147,.088,.947],
    [.365,-.093,-.138,.083,1],[.38,-.089,-.124,.057,1],[.383,-.093,-.098,.009,1]
  ].map(rows),jaw,2,0xfef4e6,theta,15,3,head);
  m.sweep([
    [.252,-.115,-.126,.068,.13],[.282,-.109,-.124,.089,.22],
    [.346,-.089,-.111,.099,.346],[.372,-.085,-.11,.082,.482],
    [.386,-.082,-.086,.021,.59]
  ].map(rows),jaw,-3,0x191413,theta,11,3,head);
  for(const side of [-1,1]){
    for(let j=0;j<32;j++){
      const u=strand(j+.16*side),v=strand(2.76*j),w=strand(j*3.51-5.41*side);
      const z=side*(.086-.036*u*u);
      const f=p(.327+.067*u,-.046-.038*v,z);
      const g=p(.36+.051*u+.022*w,-.051-.052*v,z+side*(.025+.023*w));
      filament(m,f,g,.00049,j%3?0x746252:0x8f816e,head);
    }
  }
}
export function bullEye(m,head,eyes,side){
  wetEye(m,head,eyes,side,{x:X,y:Y,z:.132,wide:.0305,tall:.0156,radius:.0146,
    forward:.589,depth:.021,slope:-.193,mask:0x382e27});
}
// Lay the nostril along the rounded nose instead of pushing a planar
// opening through the cartilage. The outer two rings fold back into it.
// The angle around the nose is measured from the cheek toward the bridge.
function muzzle(a){
  const tip=Math.max(0,a-.337);
  const top=.055-6.21*tip*tip-2.71*Math.max(0,a-.362)**2;
  const low=-.102-.736*Math.max(0,.319-a)+.039*(a-.322);
  return [(top+low)*.5,(top-low)*.5,.117-.409*Math.max(0,.306-a)-7.62*tip*tip];
}
export function bullNostril(m,head,side){
  const a=.325,n=32;
  const nostril=m.bone('nostril',head,p(a,.032,.081*side).toArray());
  const bands=[
    [.001,.01,0x120e0c],[.42,.009,0x110e0c],[.666,.0095,0x191513],
    [.824,.0125,0x271e1a],[.917,.0164,0x3b342e],[1.108,.0167,0x493e37],
    [1.243,.012,0x453937],[1.464,.006,0x41352f],[1.72,-.012,0x392f2a]
  ];
  bands.forEach(([r,d,col],i)=>{
    const start=m.pos.length/3;
    for(let j=0;j<n;j++){
      const t=j*2*PI/n,u=cos(t)*r,v=sin(t)*r;
      const x=a+.0415*u;
      const phi=.819+.304*v+.181*u*u/(1+.354*u*u)-.068*u+.013*cos(3*t)*r;
      const [c,ry,rz]=muzzle(x);
      const valve=bell(u*.939,(v-.397)*3.24);
      const f=d+.012*valve+.0027*v;
      const pt=p(x,c+(ry+f)*sin(phi),side*(rz+f*.912)*cos(phi));
      const color=new Color(col).lerp(new Color(0x725e4e),.673*valve);
      m.skin(pt,color,i<4?-3:-1,nostril,1-smoothstep(r,.769,1.53),head,.757+.093*v);
    }
    if(i)rim(m,start,n,side);
  });
  return nostril;
}

// Keratin is broad and ridged at the boss and polished to a dark point.
// Normal and binormal follow the actual bend, so the highlight travels
// around the horn as the bull shakes his head.
export function crescent(m,head,side){
  const curve=new CatmullRomCurve3([
    [1.103,1.42,.046],[1.124,1.418,.123],[1.132,1.361,.204],
    [1.093,1.309,.307],[1.026,1.305,.399],[.976,1.363,.446],
    [.981,1.462,.446],[1.038,1.566,.403],[1.131,1.65,.318]
  ].map(([x,y,z])=>new Vector3(x,y,z*side)));
  const N=58,M=14;
  const {normals,binormals}=curve.computeFrenetFrames(N,false);
  for(let i=0;i<=N;i++){
    const start=m.pos.length/3,t=i/N,centre=curve.getPointAt(t);
    const growth=.015*bell((t-.08)*11.28,0);
    const base=.00051+(.073+.0074*cos(t*5.39)-.004*t+growth)*(1-t)**.836;
    for(let j=0;j<M;j++){
      const a=j*2*PI/M;
      const wave=sin(2.341*i+.656*sin(2*a))+.32*sin(3.56*i+.752*cos(a));
      const r=base*(1+.034*wave*(1-smoothstep(t,.44,.91))+.029*cos(3*a+2.11*t)+.013*sin(7*a+1.513));
      const v=centre.clone().addScaledVector(normals[i],r*cos(a))
        .addScaledVector(binormals[i],r*sin(a)*(.848+.15*t));
      const c=new Color(0x403932).lerp(new Color(0x1c1817),smoothstep(t,.53,1));
      c.multiplyScalar((1+.144*wave*(1-t)+.139*strand(2.21*i+j*4.132+side))*(.828+.326*sin(PI*t)));
      m.skin(v,c,-6-t,head,1,null,.898+.193*t);
    }
    if(i)rim(m,start,M,-1);
  }
}

// The dark tassel on the forehead hangs forwards over the muzzle. The
// far-side locks break up the silhouette when turning either way.
export function forelock(m,head){
  m.sweep([[1.028,1.448,0,.034,.035],[1.111,1.465,0,.046,.072],
    [1.178,1.434,0,.049,.084],[1.222,1.394,0,.032,.081],
    [1.246,1.341,0,.018,.044],[1.248,1.326,0,.006,.017]],head,-4,0x221c19,-.47,11,3);
  for(let i=0;i<183;i++){
    const r=strand(i),w=strand(3.296*i),t=strand(7.348*i);
    const start=1.044+.124*w,z=.143*(r-.5);
    const end=1.242+.019*sin(4.34*i)+.034*w;
    const y=1.31-.081*t+.049*r;
    const c=i%7===0?0x5b4a3c:i%3?0x241c18:0x39302c;
    const k=m.pos.length/3;
    const points=[
      [start,1.427+.046*t,z,.006],
      [1.179+.038*w,1.464-.041*w+.023*t,z+.015*sin(i),.006],
      [end-.019,1.381+.055*t,z*1.305+.014*sin(i),.004],
      [end-.006,1.319+.049*t,z*1.087+.016*sin(i*4.41),.0022],
      [end-.011+.021*strand(i+.041),y,z*1.02+.017*cos(i),0]
    ];
    const rgb=new Color(c),tilt=i*1.872;
    for(const [u,v,b,h] of points){
      for(const sign of h?[-1,1]:[0]){
        const d=h*sign;
        const pt=new Vector3(u+d*cos(tilt),v+d*.564,b+d*sin(tilt));
        m.skin(pt,rgb,-4,head,1,null,.72+.529*t);
      }
    }
    for(let j=0;j<7;j++)m.indices.push(k+j,k+j+1+j%2,k+j+2-j%2);
  }
}


// Two small areas of a diffuse hair study supply the directional grain on
// the shoulder and cheek. Bind-space masks avoid the eye and the ear. At
// long range the mip levels and broader procedural colours do most of it.
export const brindling=`
  float facing=clamp(part*.52,0.,1.);
  vec2 axis=vec2(.5,-.8660254);
  vec2 offset=p.xy-vec2(1.152,1.275);
  float along=dot(axis,offset), high=dot(vec2(-axis.y,axis.x),offset);
  float flankBand=smoothstep(-.165,.13,x)*(1.-smoothstep(.61,.946,x));
  flankBand*=smoothstep(.672,.984,y)*(1.-smoothstep(1.414,1.593,y));
  float depth=smoothstep(.056,.298,z);
  float coarse=sin(3.93*seed+.169*p.z+6.36*x);
  vec2 body=vec2(.068+.384*x+.058*coarse,.194+.914*(y-.833));
  body+=vec2(.052*(dust-.5)-.083*p.z+.044*(tone-.5),.042*(tone-.5)-.056*coarse);
  body=clamp(body,vec2(.018,.129),vec2(.348,.832));
  vec2 cheek=vec2(.757+1.495*high,.661-1.469*along);
  cheek+=vec2(.026*p.z+.014*(dust-.5)+.01*(tone-.5),-.117*high+.012*(tone-.5));
  vec2 pick=mix(body,cheek,step(.5,facing));
  vec3 study=texture2D(brindle,pick,-.442).rgb;
  float lift=dot(study,vec3(.366,.547,.087));
  float band=smoothstep(.034,.103,body.x)*(1.-smoothstep(.303,.352,body.x));
  float shoulder=flankBand*depth*(.764+.236*band);
  fur*=vec3(.811,.871,.948)*(.887+.12*coarse+.124*dust);
  fur=mix(fur,fur*(.67+1.937*lift)+study*.191,shoulder*(1.-step(.5,facing)));
  if(facing>.004){
    float socket=length(offset*vec2(.943,1.492));
    float bridge=smoothstep(-.092,.039,high+.046*(tone-.5)+.024*(dust-.5));
    float snout=smoothstep(.207,.321,along+.116*high+.019*(tone-.5));
    float channel=1.-smoothstep(.005,.066,z);
    float eye=1.-smoothstep(.026,.052,socket);
    vec3 charcoal=vec3(.018,.016,.015)*(.68+.431*hair+.456*tone);
    vec3 stone=vec3(.107,.079,.062)*(.275+.629*tone+.61*dust);
    vec3 crest=mix(stone,charcoal,bridge);
    // The thin ochre eyebrow falls away into charcoal at the nasal ridge.
    crest+=vec3(.144,.106,.061)*exp(-1151.*pow(abs(along+.054),2.)-98.*high*high);
    float sampleArea=smoothstep(.305,.43,cheek.x)*(1.-smoothstep(.797,.833,cheek.x));
    sampleArea*=smoothstep(.189,.284,cheek.y)*(1.-smoothstep(.708,.787,cheek.y));
    sampleArea*=smoothstep(.027,.065,socket);
    sampleArea*=smoothstep(.498,.585,facing)*(1.-channel);
    crest=mix(crest,study*vec3(.891,.932,.978),.817*sampleArea);
    crest=mix(crest,charcoal,.77*eye);
    vec3 pad=vec3(.041,.032,.03)*(.581+.58*hair+.245*tone);
    float pebbles=fibre(uv*187.+seed);
    pad*=.821+.571*pebbles+.213*dust;
    pad*=1.-.31*smoothstep(.346,.427,along);
    crest=mix(crest,pad,snout);
    float ridge=.71+.29*smoothstep(.006,.025,z+.01*(hair-.5));
    crest*=mix(1.,ridge,smoothstep(.198,.314,along));
    fur=mix(fur,crest,smoothstep(.037,.864,facing));
  }
`;

export const keratin=`
  if(vZone.x< -7.7){
    vec2 c=vec2(.376+.81*(vRest.x-.885)+.46*vRest.z,.154+.559*(vRest.y-.839));
    vec3 hair=texture2D(brindle,c,-.27).rgb;
    diffuseColor.rgb*=mix(hair,vec3(.144,.116,.081),.409);
  }else if(vZone.x< -5.5){
    float t=-vZone.x-6.;
    vec3 v=vRest-vec3(1.,1.42,0.);
    float chip=fibre(vec2(v.x+v.y,v.z)*228.+vZone.y);
    float angle=sin(v.z*31.36+v.y*18.847)+.2*cos(v.x*41.);
    float phase=(91.+7.1*sin(vZone.y))*t+angle+.343*chip;
    float relief=bands(phase,-.367);
    vec2 s=vec2(.656+.034*angle+.018*sin(14.27*t),.914+.048*sin(4.52*t)+.014*angle);
    vec3 dust=texture2D(brindle,s).rgb;
    float chalk=dot(dust,vec3(.46,.401,.139));
    float ridge=1.-smoothstep(.457,.919,t);
    diffuseColor.rgb*=.683+.19*chip+ridge*(.431*relief+.989*chalk);
    diffuseColor.rgb+=ridge*dust*.059*(.53+.72*chip);
  }
`;
