import {bytes} from './inline-bytes.js';
// Close portrait hair is fitted to each scalp in its own head frame.
// The silhouette comes from small sweeps and wisps. Integrated noise
// fills the spaces between them and fades as the face gets smaller.
import * as T from 'three';
import atlas from './scalp.json' with {type:'json'};
import {sections,rings,dir,scalpCentre} from './hairline.js';
const {sin,cos,PI,sqrt,floor,max,min,abs}=Math,turn=2*PI;
const {lerp,smoothstep}=T.MathUtils;
const V=(...a)=>new T.Vector3(...a);
const cache=new Map();
export const styled=id=>['desk','maker','host','naturalist','server','driver'].includes(id);
function make(id,gathered=false){
  let seed=atlas[id].length*id.charCodeAt(0);
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const data=new Uint16Array(bytes(atlas[id]).buffer);
  const bun=id==='desk'||gathered,driver=id==='driver'&&!bun,full=id==='maker',short=id==='naturalist';
  const coord=(i,j)=>.0001*data[Math.max(0,Math.min(rings,j))*sections+(i+3*sections)%sections];
  const radius=(a,t)=>{
    const u=a*sections/turn,v=t*rings,i=floor(u),j=floor(v);
    const balance=k=>lerp(coord(i,k),coord(i+1,k),u-i);
    return lerp(balance(j),balance(j+1),v-j);
  };
  function length(a,t){
    if(driver)return .0017+.0108*(1-smoothstep(t,.65,1.035))*(1+.21*cos(a*7.-t*5.1));
    if(bun)return .0038*(1-smoothstep(t,.81,1.023))+.00094;
    const taper=1-smoothstep(t,.57-.12*cos(a),1.058);
    return .0009+taper*(full?.017:short?.007:id==='server'?.0047:.011);
  }
  function head(a,t,add=0){
    const p=dir(a,t,id).multiplyScalar(radius(a,t)+length(a,t)+add);
    p.y+=scalpCentre;return p;
  }
  const positions=[],triangles=[],colours=[],normals=[];
  const push=(point,n,level)=>{
    const index=positions.length/3;
    positions.push(...point.toArray());normals.push(...n.toArray());
    colours.push(level*.022,level*.014,level*.012);return index;
  };
  const quad=(a,b,c,d)=>triangles.push(a,b,c,c,d,a);
  function strand(path,radii,shade,segments=5){
    const prep=V(1,0,0),u=V(),v=V(),normal=V();
    let previous=0;
    for(let i=0;i<path.length;i++){
      const p=path[i],axis=path[min(i+1,path.length-1)].clone().sub(path[max(0,i-1)]).normalize();
      if(!i&&abs(axis.x)>.88)prep.set(0,0,1);
      u.copy(prep).addScaledVector(axis,-axis.dot(prep)).normalize();
      v.crossVectors(axis,u);prep.copy(u);
      const at=positions.length/3;
      for(let k=0;k<segments;k++){
        const a=turn*k/segments;
        normal.copy(u).multiplyScalar(cos(a)).addScaledVector(v,sin(a));
        push(p.clone().addScaledVector(normal,radii[i]),normal,shade*(.77+.34*rand()));
        if(i){
          const next=(k+1)%segments;
          quad(previous+k,previous+next,at+next,at+k);
        }
      }
      previous=at;
    }
  }
  // Thin the silhouette towards the temple. Small groups of short
  // hairs continue a few millimetres outside the opaque root.
  const count=sections*2;
  for(let j=0;j<=rings;j++)for(let i=0;i<count;i++){
    const a=i*turn/count,t=j/rings;
    const ruffle=.009*sin(a*8)+.005*sin(a*17.8)+.0045*sin(a*23);
    const root=head(a,t+ruffle*smoothstep(t,.9,1),(rand()-.5)*(bun?.00106:.0025));
    if(j===rings){
      root.y-=(.0005+.0016*rand())*max(0,cos(a));
      root.z+=(rand()-.5)*.00126;
    }
    const k=push(root,dir(a,t,id),(.43+.36*rand())*(1-.35*t));
    if(j){
      const adjacent=i===count-1?k-count+1:k+1;
      quad(k-count,k,adjacent,adjacent-count);
    }
  }
  const capEnd=triangles.length;
  // Soft short coils are actual geometry, including the fine uneven edge.
  for(let i=0;i<(bun?415:721);i++){
    const a=turn*rand(),t=i<261?.965+.035*rand():sqrt(rand())*.988;
    const p=head(a,t,-.00073),n=dir(a,t,id);
    const u=n.clone().cross(V(.21,.85,.16)).normalize(),v=n.clone().cross(u);
    const radius=(.0017+.0024*rand())*(full?1.04:1)*(i<261?.39:.84);
    const path=[],sizes=[],phase=turn*rand();
    for(let j=0;j<5;j++){
      const s=j/4,spin=phase+s*3.81;
      const pt=p.clone().addScaledVector(u,cos(spin)*radius).addScaledVector(v,sin(spin)*radius);
      pt.addScaledVector(n,radius*(1.43*sin(PI*s)-.26));path.push(pt);
      sizes.push(radius*(.26+.14*rand())*(bun?.38:1));
    }
    strand(path,sizes,.43+.42*rand(),3);
  }
  if(driver){
    // Brushed-back twists, one left part and a short, loosely gathered
    // puff. The ends sit above the headrest when Naserian looks round.
    const pitch=turn/31;
    for(let i=0;i<31;i++){
      const shade=.54+.5*rand();
      for(const sign of [-1,1]){
        const path=[],sizes=[],root=(i+.37)*pitch;
        for(let j=0;j<43;j++){
          const t=j/42,v=t*t*(3-2*t);
          const a=root+.43*(1-v)+sin(root+1.4)*.57*(1-t)+.025*sign*cos(72*t);
          const k=smoothstep(t,.04,.48)*(1-smoothstep(t,.786,.997));
          const w=.00044+.00466*k;
          path.push(head(a,t,w*(.47+.54*sign*sin(t*72))));
          sizes.push(w);
        }
        strand(path,sizes,shade,5);
      }
    }
    const centre=V(-.016,.137,-.091);
    for(let i=0;i<90;i++){
      const path=[],sizes=[],turning=turn*rand(),a=i*2.399963;
      const high=(i+.5)/45-1,r=sqrt(1-high**2);
      const n=V(r*cos(a),high,r*sin(a));
      const u=n.clone().cross(V(.91,.05,.38)).normalize(),v=u.clone().cross(n);
      for(let j=0;j<13;j++){
        const q=j/12,spin=turning+q*7;
        const sweep=centre.clone().addScaledVector(n,.019+.049*sin(q*PI));
        sweep.addScaledVector(u,.015*cos(spin)).addScaledVector(v,.016*sin(spin));
        sweep.z=.88*sweep.z;
        path.push(sweep);sizes.push(.010+.0027*cos(3*spin));
      }
      strand(path,sizes,.38+.67*rand(),6);
    }
    for(let i=0;i<343;i++){
      const a=i*2.4,y=rand()*2-1,h=sqrt(1-y*y);
      const n=V(h*cos(a),y,h*sin(a));
      const u=V(.79,.63,.06).cross(n).normalize(),v=n.clone().cross(u);
      const path=[],sizes=[],phase=rand()*turn,len=.018*rand();
      for(let j=0;j<=7;j++){
        const q=j/7,spin=q*9.2+phase;
        const p=centre.clone().addScaledVector(n,.05+(.02+len)*sin(PI*q));
        p.addScaledVector(u,.0063*sin(spin)).addScaledVector(v,.0063*cos(spin));p.z*=.88;
        path.push(p);sizes.push(.0018+.0015*rand());
      }
      strand(path,sizes,.37+.45*rand(),3);
    }
  }
  if(bun){
    // Gather paired plaits towards the rear of the crown.
    const rows=28,steps=43;
    for(let i=0;i<rows;i++){
      const shade=.38+.62*rand();
      for(const sign of [-1,1]){
        const path=[],sizes=[];
        for(let j=0;j<=steps;j++){
          const t=j/steps;
          const a=(i+.09*sign*cos(t*62.7))*turn/rows+.213*sin((1-t)*2.37);
          const k=smoothstep(t,.03,.42)*(1-smoothstep(t,.798,.989));
          const w=.00047+.00371*k;
          path.push(head(a,t,w*(.29+.59*sign*sin(t*62.7))));
          sizes.push(w);
        }
        strand(path,sizes,shade,5);
      }
    }
    const centre=gathered?V(0,.098,-.088):V(.004,.155,-.064);
    for(let j=0;j<32;j++){
      const path=[],sizes=[];
      for(let i=0;i<=25;i++){
        const a=turn*i/25,spin=j*turn/32+.5*sin(a);
        const r=.032+.018*cos(a)+.004*rand();
        path.push(centre.clone().add(V(r*sin(spin),.026*sin(a),r*cos(spin))).applyAxisAngle(V(1,0,0),-.041));
        sizes.push(.0056+.0018*rand());
      }
      strand(path,sizes,.38+.65*rand(),5);
    }
  }
  // Short tapered wisps lie across the line between the hair and skin.
  // Wind them around the scalp so a turn through profile keeps the edge.
  for(let i=0;i<674;i++){
    const a=(2*rand()-1)*1.625;
    const temple=smoothstep(abs(a),.66,1.15);
    const arc=(a<0?-1:1)*(.012+.118*rand());
    const t=.969+.028*rand()+.009*sin(8*a)+.005*sin(17.8*a)+.0045*sin(a*23);
    const path=[],widths=[],phase=turn*rand();
    const rise=.009+.047*rand(),sweep=.004*rand();
    for(let j=0;j<6;j++){
      const w=j*.2,tip=sin(w*2.72),curl=.0062*cos(w*8.9+phase);
      const s=t+rise*tip+sweep*sin(w*5.3+phase);
      const x=a+arc*w+.006*cos(phase+4*w)+curl;
      const p=head(x,s,(.00026+.0012*tip)*(.67+.31*sin(w*7.8+phase)));
      path.push(p);widths.push(.00031*(1.16-.993*w));
    }
    const grey=(short||full)&&rand()<.014+temple*.042;
    strand(path,widths,grey?4.25+1.73*rand():.44+.48*rand(),3);
  }
  // A small number of lighter coiled tips catch the sun over the crown.
  if(short||full)for(let i=0;i<183;i++){
    const a=turn*rand(),t=.48+.477*rand(),w=.013+.037*rand();
    const path=[],widths=[],phase=turn*rand();
    for(let j=0;j<7;j++){
      const f=j/6;
      const point=head(a+.034*cos(f*4.67+phase),t+w*f,.00021+.0035*sin(PI*f));
      path.push(point);widths.push(.00022*(1-.73*f));
    }
    strand(path,widths,(short?7.9:5.1)+rand()*3,3);
  }
  const g=new T.BufferGeometry();
  for(const [name,array] of [['position',positions],['normal',normals],['color',colours]])
    g.setAttribute(name,new T.Float32BufferAttribute(array,3));
  g.setIndex(triangles);
  // Preserve the tied silhouette on a wider view.
  g.userData.distanceCount=bun||driver?triangles.length:capEnd;
  return g;
}
const hair=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.87,vertexColors:true});
hair.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 fibre;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfibre=position;');
  shader.fragmentShader=`varying vec3 fibre;
  float curlAt(vec3 p){
    vec3 f=fract(p*.107);
    f+=dot(f,f.yzx+21.76);return fract((f.x+f.y)*f.z);
  }
  float fibreNoise(vec3 u){
    vec3 a=floor(u),f=fract(u);f=f*f*(3.-2.*f);
    vec3 x=vec3(1.,0.,0.);
    return mix(mix(mix(curlAt(a),curlAt(a+x),f.x),mix(curlAt(a+x.yxz),curlAt(a+x.xxy),f.x),f.y),
      mix(mix(curlAt(a+x.yzx),curlAt(a+x.xyx),f.x),mix(curlAt(a+x.yxx),curlAt(a+1.),f.x),f.y),f.z);
  }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float coverage=length(fwidth(fibre));
    vec3 p=fibre*1937.;
    float fine=sin(p.y+1.5*sin(p.z))*cos(p.x-.91*sin(p.y));
    float rim=1.-smoothstep(.0004,.0027,coverage);
    float frizz=(fibreNoise(fibre*454.)-.5)*(1.-smoothstep(.0015,.005,coverage));
    frizz+=(fibreNoise(fibre*1022.)-.5)*rim;
    diffuseColor.rgb*=.94+.52*fine*rim+frizz;
  `).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec2 curl=vec2(dFdx(frizz),dFdy(frizz));
    normal=normalize(normal+vec3(.63*curl,0.));
  `).replace('#include <opaque_fragment>',`
    vec3 eye=normalize(vViewPosition);
    float edge=pow(1.-abs(dot(eye,normal)),2.);
    float light=smoothstep(.0,.055,dot(outgoingLight,vec3(.54,1.,.23)));
    outgoingLight*=.78+.64*frizz;
    outgoingLight+=vec3(.035,.028,.021)*edge*light*(1.+.61*fine*rim+.61*frizz);
    #include <opaque_fragment>
  `);
};
export function styleHair(actor){
  if(!styled(actor.kind)||actor.extra&&actor.kind==='maker')return;
  const gathered=actor.extra&&actor.kind==='driver',key=gathered?'low bun':actor.kind;
  if(!cache.has(key))cache.set(key,make(actor.kind,gathered));
  const g=cache.get(key);
  const m=new T.Mesh(g,hair);m.name=actor.kind+' · curls';
  const here=V(),eye=V();
  const cull=cam=>{
    const distance=here.setFromMatrixPosition(m.matrixWorld).distanceToSquared(eye.setFromMatrixPosition(cam.matrixWorld));
    g.setDrawRange(0,distance>58?g.userData.distanceCount:g.index.count);
  };
  m.onBeforeRender=(_renderer,_scene,camera)=>cull(camera);
  m.onBeforeShadow=(_renderer,_scene,camera)=>cull(camera);
  m.receiveShadow=m.castShadow=true;actor.bones.head.add(m);
}
