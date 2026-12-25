import {Vector3,Color,MathUtils} from 'three';
import {filament,rim,strand,wetEye} from './pelage.js';

const {sin,cos,PI,abs}=Math;
const {smoothstep}=MathUtils;
const base=[1.191,1.631];
export const muzzleAngle=-.714;
const A=cos(muzzleAngle),B=-sin(muzzleAngle);
const point=(a,h,z=0)=>new Vector3(base[0]+A*a+B*h,base[1]-B*a+A*h,z);

// Distances are along and normal to the skull. The zygomatic arch is
// deepest just behind the orbit. The bridge thins before flaring into
// a thick flexible pad, whose lower edge meets the prehensile lip.
const rows=levels=>levels.map(([a,top,low,w,blend])=>[
  ...point(a,(top+low)*.5).toArray(),(top-low)*.5,w,blend
]);
export const zebraSkull=rows([
  [-.231,-.062,-.065,.002],[-.179,.047,-.185,.089],[-.117,.1,-.243,.126],
  [-.061,.104,-.266,.146],[-.011,.089,-.274,.151],[.034,.08,-.271,.144],
  [.091,.073,-.242,.122],[.137,.058,-.203,.101],[.209,.046,-.175,.083],
  [.286,.041,-.148,.074],[.332,.04,-.136,.074],[.376,.037,-.128,.086],
  [.403,.037,-.125,.092],[.444,.034,-.121,.098],[.473,.012,-.117,.093],
  [.494,-.015,-.115,.083],[.51,-.036,-.106,.065],[.52,-.065,-.069,.004]
]);

export function grassLip(m,poll,jaw){
  // Let the mandible meet the jowl under the coat. Its tip describes a
  // side-to-side grinding orbit. A dark fold follows half that excursion.
  m.sweep(rows([
    [-.009,-.142,-.171,.054,0],[.056,-.132,-.262,.104,.021],
    [.139,-.098,-.221,.091,.116],[.208,-.094,-.195,.078,.174],
    [.301,-.105,-.179,.067,.314],[.358,-.102,-.166,.063,.548],
    [.405,-.111,-.175,.074,.808],[.449,-.118,-.18,.081,.968],
    [.474,-.118,-.171,.07,1],[.487,-.118,-.152,.052,1],
    [.491,-.125,-.138,.034,1],[.492,-.129,-.131,.002,1]
  ]),jaw,2,0xfff9f1,muzzleAngle,18,2,poll);
  m.sweep(rows([
    [.331,-.121,-.124,.045,0],[.373,-.115,-.129,.072,.052],
    [.399,-.11,-.129,.079,.174],[.431,-.113,-.132,.082,.286],
    [.463,-.112,-.131,.076,.397],[.482,-.11,-.126,.067,.427],
    [.49,-.109,-.123,.048,.481],[.493,-.112,-.114,.032,.49]
  ]),jaw,-3,0x201917,muzzleAngle,15,2,poll);
  for(const side of [-1,1]){
    for(let j=0;j<36;j++){
      const u=strand(j+side*2.71),v=strand(j*6.94-.56*side),w=strand(j*1.892);
      const a=.427+.075*u,z=side*(.079+.016*u-.036*u*u);
      const h=-.083-.021*v;
      const p=point(a,h,z),end=point(a+.019+.023*w,h-.006-.022*u,z+side*(.017+.016*v));
      filament(m,p,end,.00051,j%3?0x786b58:0x5c4b3c,poll);
      if(j%2===0)filament(m,point(a-.028,h-.065,z*.923),point(a-.005,h-.106,z*1.19),.00048,0x857563,jaw);
    }
  }
}

export function zebraEye(m,poll,lid,side){
  wetEye(m,poll,lid,side,{x:base[0],y:base[1],z:.122,wide:.029,tall:.0148,
    slope:-.086,forward:.476,depth:.289,radius:.0165,mask:0x383331});
}

// The rim of the nostril is higher along its outer edge. The aperture and
// inner wall move on a separate bone as the horse draws breath.
export function zebraNose(m,poll,s){
  const a=.425,h=.003,z=.069;
  const nose=m.bone('nostril',poll,point(a,h,s*z).toArray());
  const n=32;
  const bands=[
    [.006,.003,0x0f0d0c],[.531,.005,0x100f0f],[.792,.008,0x221c1a],
    [.934,.013,0x312924],[.987,.018,0x463a34],[1.13,.02,0x62554c],
    [1.28,.016,0x71635a],[1.469,.009,0x584c42],[1.953,-.014,0x493e36]
  ];
  bands.forEach(([r,d,col],i)=>{
    const k=m.pos.length/3;
    for(let j=0;j<n;j++){
      const t=j*2*PI/n,u=cos(t),v=sin(t);
      const x=.038*r*u,y=.0163*r*v*(1-.284*u)-.151*x+.003*sin(3*t)*r;
      const f=d+.0037*v-.005*u*u;
      const p=point(a+x+.251*f,h+y+.741*f,s*(z-.191*x-1.016*y-6.35*x*x-10.74*y*y+f));
      m.skin(p,new Color(col),i<5?-3:-1,nose,1-smoothstep(r,.76,1.359),poll,.831+.127*v);
    }
    if(i)rim(m,k,n,s);
  });
  return nose;
}

// The albedo is fitted to the cheek in the skull's local plane. Carry
// separate narrow bands over the bridge, which is nearly edge-on here.
// Neither cornea, nostril, lip seam nor the background enters the coat.
export const zebraCheek=`
  vec2 e=p.xy-vec2(1.191,1.631);
  float a=dot(e,vec2(.7557,-.6549));
  float h=dot(e,vec2(.6549,.7557));
  float radius=length(vec2(e.x,e.y*1.69+.086*e.x));
  float bridge=1.-smoothstep(.021,.089,z);
  float sideCurl=.115*p.z*sin(13.65*a+seed);
  float muzzle=smoothstep(.301,.408,a-.213*h+.028*noise-.017*wet);
  float along=1.61*a;
  float height=1.61*h+.009*noise;
  height+=.081*smoothstep(.164,.284,-h)+.016*sideCurl+.014*smoothstep(.032,.11,radius)*sin(12.*a+.68*seed);
  height-=.043*bridge*smoothstep(-.041,.033,h);
  vec2 tex=vec2(.394,.759)+vec2(.68*along+.733*height,.68*height-.733*along);
  tex+=vec2(.026*sideCurl+.006*wet,.019*sideCurl+.002*noise);
  vec3 print=texture2D(cheekMap,tex,-.392).rgb;
  // Flat neutral illumination in the colour study. Pull the two
  // pigments apart without losing the warm dust or individual hairs.
  vec3 pelage=print*vec3(.937,1.016,1.094);
  pelage*=.658+.351*smoothstep(.032,.264,print.g);
  float study=smoothstep(.024,.097,tex.x)*smoothstep(.012,.097,tex.y);
  study*=1.-smoothstep(.958,1.,tex.y);
  study*=smoothstep(-.181,-.082,a+.168*h);
  study*=smoothstep(-.31,-.241,h-.509*max(0.,a-.156));
  // Below the orbit the curved cheek meets the jowl. Blend the
  // lowest stripe into the ochre tips of the beard along the edge.
  study*=smoothstep(.032,.059,radius);
  float top=1.-smoothstep(.038,.086,z+.049*abs(a));
  top*=smoothstep(-.067,.021,h);
  float axis=abs(p.z+.0051*sin(16.*a+seed)+.016*sideCurl+.003*noise);
  float loop=1.-smoothstep(-.109,.097,a);
  float t=axis+.116*loop*(a-.03)+.0033*sin(24.*a+seed)+.0021*noise;
  t+=.014*cos(a*8.8+seed*.15)*smoothstep(.016,.105,axis);
  float crossgrain=t*(206.+16.*sin(seed))+.65*noise+1.41+.48*sin(seed);
  float line=bands(crossgrain,.243*sin(18.*a+seed+sideCurl)+.159*noise);
  float brow=bands(109.*(a-.68*axis+.026*noise*.16)+.39*seed,.115);
  line=mix(line,brow,1.-smoothstep(-.139,-.046,a-.42*axis));
  vec3 edge=mix(ivory,dark,line);
  vec3 sideHair=mix(edge,pelage,study*(1.-top));
  sideHair=mix(sideHair,vec3(.025,.019,.016),1.-smoothstep(.029,.06,radius+.009*noise));
  float dustOnNose=fibre(p.xy*118.+p.z+seed);
  vec3 velvet=mix(vec3(.025,.021,.019),vec3(.112,.085,.064),.361+.561*noise+.428*wet+.327*dustOnNose);
  float whisker=fibre(vec2(4.*p.z+h,2.*a-.33*h)*57.);
  float fold=.61+.39*smoothstep(.001,.028,z-.008*noise);
  float cleft=smoothstep(.451,.507,a)*smoothstep(-.158,-.078,h);
  velvet*=mix(1.,fold,cleft)*(.653+.62*whisker)*(1.-.46*smoothstep(.354,.451,a));
  velvet+=vec3(.028,.022,.017)*smoothstep(.71,.94,dustOnNose);
  vec3 cheek=mix(sideHair,velvet,muzzle);
  fur=mix(fur,cheek*(.94+.078*noise+.09*wet),face);
`;

const spot=(x,y)=>Math.exp(-(x*x+y*y));
export function orbit(m) {
  m.shapeMantle=start=>{
    for(let i=3*start;i<m.pos.length;i+=3){
      const x=m.pos[i]-base[0],y=m.pos[i+1]-base[1],z=m.pos[i+2];
      if(x<-.194||y<-.428)continue;
      const a=x*A-y*B,h=x*B+y*A;
      const rim=spot((x-.009)*15.32,(y-.018)*19.91);
      const eye=spot(x*41,y*53);
      const cheek=spot((x+.012)*14,(y+.099-.211*x)*20);
      const hollow=spot((a-.156)*21,(h+.036)*33);
      const bridge=spot((a-.241)*8.72,z*31)*smoothstep(h,-.014,.046);
      const brow=spot((x-.041)*12,(y-.054+.541*x)*29);
      m.pos[i+2]*=1+.085*rim-.149*eye+.084*brow+.053*cheek-.048*hollow;
      m.pos[i]+=B*(.006*brow-.002*bridge);
      m.pos[i+1]+=A*(.008*brow-.002*bridge)-.006*cheek;
    }
  };
}

export function zebraEar(p,c,r,u,k,a,side,depth,outer){
  // The lower third is streaked, the bowl a smoky cream, the rolled
  // upper edge charcoal. A tuft of pale hair spills over its dark rim.
  p.x+=.005*sin(u*PI)+.006*r*u+.018*u*u;
  p.y+=.003*sin(a)*u;
  p.z+=.004*side*sin(8.9*u+.87*r);
  const edge=abs(r),tip=smoothstep(u,.66,.861);
  const pale=new Color(0xe8d7bd),ink=new Color(0x201b19),base=new Color(0x88725d);
  if(outer)c.copy(pale).lerp(ink,.58+.33*tip+.083*smoothstep(edge,.43,.892));
  else{
    c.copy(base).multiplyScalar(.423).lerp(pale,smoothstep(edge,.633,.897)*.814);
    c.lerp(ink,smoothstep(u,.69,.92)*.874);
    c.multiplyScalar(.52+.76*smoothstep(u,.125,.712));
  }
  if(u<.38)c.lerp(ink,.713*smoothstep(Math.sin(25.87*u+2.66*r-.076*depth),-.513,.644));
  c.multiplyScalar(.88+.19*strand(k+u*13.94));
}

export const zebraMane=`
  if(vZone.x< -5.5){
    float tip=clamp(-vZone.x-6.,0.,1.);
    // Follow the direction the hair grows. Evaluate the stripe on
    // the crest where the hair is rooted, well before the dark tips.
    float height=(vRest.y-1.396-.501*(vRest.x-.251))*.925;
    vec3 root=vRest+vec3(.647,-.762,0.)*clamp(height,-.016,.104);
    root.z=sign(vRest.z)*(.017+abs(vRest.z)*.64);
    vec3 line=mantle(root,-1.,vZone.y);
    line=mix(line,vec3(.026,.023,.021),.049+.412*smoothstep(.763,.992,tip));
    diffuseColor.rgb*=line;
  }
`;
