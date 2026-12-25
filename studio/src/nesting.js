// A vitelline masked weaver near the lodge. Woven grass, two hanging
// nests, a single displaying male and his trips to the water's edge.
import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {layer,plumage} from './roller.js';
import {weaver} from './weavers.js';
import {noiseSource} from './flora.js';
import {nestPosition} from './garden-walk.js';
import {weather} from './conditions.js';
const {sin,cos,max,min,PI,sqrt,atan2,hypot}=Math,tau=PI*2;
const {lerp,smoothstep,clamp}=T.MathUtils;
const V=(...a)=>new T.Vector3(...a);

function woven(mount,fresh){
  const r=noiseSource(fresh?41421:3711);
  const p=[],index=[],tint=[],shade=new T.Color();
  const palette=fresh?[0x876134,0xd1ae61,0x9b982b,0xa1b136,0xb5c04d,0x879125,0x5a7913]:
    [0x70381a,0x927336,0xae904c,0xcdaf77,0xcbbb8f,0xb19054];
  function ribbon(points,halfWidth,level){
    const k=p.length/3;
    shade.setHex(palette[Math.floor(r()*palette.length)]);
    const cross=V(),tangent=V();
    const phase=r(0,tau),frequency=r(.5,1.85);
    for(let i=0;i<points.length;i++){
      const pos=points[i];
      tangent.subVectors(points[min(i+1,points.length-1)],points[max(0,i-1)]).normalize();
      cross.crossVectors(tangent,pos).normalize();
      const f=i/(points.length-1),a=phase+i*frequency;
      cross.applyAxisAngle(tangent,.791*sin(a));
      const width=halfWidth*(.81+.23*sin(a*.59))*(.19+.81*sin(PI*f)**.28);
      const gain=level*(.81+.21*sin(.12+a*.83))*clamp(1+pos.y*3,.36,1.16);
      for(let s=-1;s<=1;s+=2){
        p.push(pos.x+cross.x*s*width,pos.y+cross.y*s*width,pos.z+cross.z*s*width);
        tint.push(shade.r*gain,shade.g*gain,shade.b*gain);
      }
      if(i>0){
        const j=k+i*2;
        index.push(j-2,j-1,j,j,j-1,j+1);
      }
    }
  }
  // Lay curved strips over one another. A round entrance on the low
  // side stays clear, including the darker inner layer.
  const lipAxis=V(-.638,-.74,.164).normalize();
  for(let i=0;i<423;i++){
    const alpha=r(0,tau),beta=r(-.56,.56)+PI*(i%3)/3,len=r(1.21,3.41);
    const shift=r(-.93,.93),curve=r(0,tau);
    const h=V(cos(alpha),0,-sin(alpha)),v=V(sin(alpha),0,cos(alpha));
    const elev=V(0,1,0).applyAxisAngle(h,beta);
    v.applyAxisAngle(h,beta);
    let pieces=[];
    const deep=i<171,gain=deep?r(.18,.48):r(.82,1.24);
    const width=deep?.009:r(.00142,.00378);
    const flush=()=>{if(pieces.length>2)ribbon(pieces,width,gain);pieces=[]};
    const radius=deep?.077:.082+r(-.0018,.0018);
    for(let q=0;q<=23;q++){
      const angle=curve+len*q/23;
      const point=h.clone().multiplyScalar(cos(angle)).addScaledVector(elev,sin(angle));
      point.multiplyScalar(sqrt(1-shift*shift)).addScaledVector(v,shift);
      if(point.dot(lipAxis)>(deep?.90:.924)){flush();continue}
      const scale=radius+.00215*sin(2.31*q+alpha)+.00258*sin(angle*5+alpha);
      point.multiplyScalar(scale);
      point.y*=1.08;point.z*=1.079;point.x+=.012*sin(17*point.y);
      pieces.push(point);
    }
    flush();
  }
  for(let i=0;i<53;i++){
    const a=r(0,tau),points=[];
    for(let j=0;j<=18;j++){
      const u=j/18,wrap=a+2.43*u;
      const f=.003+.069*(1-u)**3+.003*sin(18*u);
      points.push(V(f*sin(wrap)+.012*(1-u)**3,.049+.145*u,f*cos(wrap)));
    }
    ribbon(points,r(.0016,.0033),r(.65,1.03));
  }
  if(fresh)for(let j=0;j<17;j++){
    const points=[];
    for(let k=0;k<=16;k++){
      const u=k/16,twist=1.45*j+u*5;
      points.push(V(-.043-.043*u+.005*cos(twist),-.036-.062*u*u+.022*sin(PI*u)+.006*sin(twist),.054+.11*u));
    }
    ribbon(points,r(.0009,.0031),r(.81,1.24));
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3));g.setIndex(index);g.computeVertexNormals();
  g.translate(0,-.185,0);
  const mesh=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  mount.add(mesh);mesh.castShadow=mesh.receiveShadow=true;
  const inner=new T.Mesh(new T.SphereGeometry(.067,16,10),new T.MeshLambertMaterial({color:0x211609}));
  inner.position.y=-.185;mount.add(inner);
  return mesh;
}
function pond(parent,r){
  const base=V(.33,-nestPosition[1],-.04);
  const shade=new T.MeshStandardMaterial({roughness:.91,vertexColors:true,side:T.DoubleSide});
  const b=layer(parent,shade);
  const shape=new T.CircleGeometry(1,72).scale(1.45,1.95,1);
  const water=new Reflector(shape,{
    textureWidth:352,textureHeight:222,multisample:0,clipBias:.0002,
    shader:{
      name:'Under the weaver tree',
      uniforms:{...Reflector.ReflectorShader.uniforms,drift:{value:0},weight:{value:0},dark:{value:0},rain:{value:0}},
      vertexShader:`
        uniform mat4 textureMatrix;
        varying vec4 projection;
        varying vec3 sight;
        varying vec2 p;
        void main(){
          p=position.xy;
          sight=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
          projection=textureMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform float drift,weight,dark,rain;
        uniform sampler2D tDiffuse;
        varying vec4 projection;
        varying vec3 sight;
        varying vec2 p;
        void main(){
          vec2 q=p*vec2(31.,43.);
          vec2 wave=sin(q+drift*vec2(-1.77,1.31))*.48+
            sin(q.yx*1.346+.66*cos(q*.38)+drift*vec2(.73,-1.36))*.32;
          vec2 cells=p*4.6;
          vec2 id=floor(cells);
          float d=length(fract(cells)-.5);
          float phase=fract(drift*1.67+sin(dot(id,vec2(55.,31.)))*.46);
          vec2 taps=sin((d-phase*.47)*58.)*exp(-120.*pow(abs(d-phase*.41),2.))*(1.-phase)*(fract(cells)-.5);
          wave+=taps*rain*3.4;
          vec2 coord=projection.xy/projection.w+.0076*wave;
          vec3 trees=texture2D(tDiffuse,clamp(coord,.001,.999)).rgb;
          float rim=smoothstep(.48,1.05,length(p/vec2(1.45,1.95)));
          float day=mix(1.,.08,dark);
          vec3 still=mix(vec3(.027,.075,.039),vec3(.096,.106,.029),rim)*day;
          still*=.93+.16*wave.x;
          float sky=.17+.71*pow(1.-clamp(normalize(sight).y+.032*wave.y,0.,1.),3.);
          gl_FragColor=vec4(mix(still,trees,sky*weight),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }
  });
  water.rotation.x=-PI/2;water.position.copy(base);water.position.y+=.084;
  parent.add(water);
  const reflect=water.onBeforeRender.bind(water),centre=V(),observer=V();
  water.onBeforeRender=(renderer,scene,camera)=>{
    centre.setFromMatrixPosition(water.matrixWorld);
    observer.setFromMatrixPosition(camera.matrixWorld);
    const weight=1-smoothstep(centre.distanceTo(observer),6,10);
    water.material.uniforms.weight.value=weight;
    if(weight>.01&&observer.y>centre.y)reflect(renderer,scene,camera);
  };
  const at=(a,s,y)=>V(1.36*s*cos(a),y,1.84*s*sin(a)).add(base);
  for(let i=0;i<63;i++){
    const p=at(i*tau/63,1.01+r(-.035,.041),.026);
    b.oval(i%4===1?0x776446:i%3===2?0x8e7b6b:0x73604c,p.x,p.y,p.z,r(.16,.292),r(.081,.228),r(.18,.3),r(-.46,.46),i*.5,.036,6);
  }
  for(let i=0;i<51;i++){
    const a=r(.04,6),p=at(a,.964,0);
    for(let j=0;j<5;j++){
      const end=V(r(-.18,.19),r(.159,.68)*(p.x<0?.53:1),r(-.18,.19)).add(p);
      const m=p.clone().lerp(end,.54);m.y+=r(.023,.135);
      const color=j%2?0x668143:0x8b9938;
      b.taper(color,p,m,.007,.011,4);b.taper(color,m,end,.012,.0004,4);
    }
  }
  for(let i=0;i<21;i++){
    const a=r(-1.5,2.1),p=at(a,r(.52,.82),.087+r(0,.007));
    b.oval(i%2?0x596f26:0x7d8a36,p.x,p.y,p.z,.10,.0025,r(.053,.104),-.025,a,.031,8);
    if(i%7===2)for(let k=0;k<11;k++){
      const m=V(.039*cos(k*2.4),.033+r(0,.034),.039*sin(k*2.4));
      b.taper(k%2?0xf4dbe1:0xdfb2ce,p,p.clone().add(m),.018,.002,6);
    }
  }
  b.finish();
  return water.material.uniforms;
}

// Grip a protruding end of the weave. The head just reaches the rim.
const rest=V(-.069,-.045,.133);
const path=new T.CatmullRomCurve3([rest,V(-.21,.12,.36),V(-.48,.41,1.52),
  V(.16,-.28,2.49),V(.58,-1.35,2.16),V(.39,-2.17,1.74),V(.31,-2.41,1.64)]);
const returnPath=new T.CatmullRomCurve3([path.points.at(-1),V(.27,-1.77,1.5),V(.39,-.83,1.18),V(.27,-.12,.91),V(-.08,.13,.52),rest]);
function reeds(bird,mat){
  const tuft=new T.Group();bird.head.add(tuft);tuft.position.set(0,-.002,.035);
  const b=layer(tuft,mat);
  b.taper(0xafc439,V(0,0,0),V(-.054,-.024,-.037),.0011,.00136,4);
  b.taper(0x9da52b,V(-.054,-.024,-.037),V(-.146,-.098,-.049),.0014,.00023,4);
  b.taper(0xb1b24a,V(0,0,0),V(.009,.019,.021),.0011,.0004,4);
  b.finish();return tuft;
}
export function nesting(camp){
  const local=new T.Group();local.position.set(...nestPosition);
  local.name='Garden · The weaver tree';local.visible=false;camp.add(local);
  const newNest=new T.Group(),oldNest=new T.Group();local.add(newNest,oldNest);
  newNest.position.y=.185;oldNest.position.set(.238,.064,-.504);
  oldNest.scale.setScalar(.89);
  let bird,tuft,ripples;
  function build(){
    woven(newNest,true);woven(oldNest,false);
    const mat=plumage(0xffffff);
    bird=weaver(local,mat,true,5.13);tuft=reeds(bird,mat);
    ripples=pond(local,noiseSource(413401));
  }
  let last;
  return (w,t,night)=>{
    if(!w||hypot(w.x-nestPosition[0],w.z-nestPosition[2])>23){
      local.visible=false;if(w)w.nest=null;last=undefined;return;
    }
    if(!bird)build();
    local.visible=true;ripples.drift.value=t;ripples.dark.value=night;ripples.rain.value=weather.rain?1:0;
    const active=night<.2&&!w.night&&w.minute<1100;
    newNest.rotation.z=.044*sin(1.73*t)+.023*cos(2.41*t);
    newNest.rotation.x=.035*sin(2.13*t);
    oldNest.rotation.x=.074*sin(1.47*t+.4);
    bird.root.visible=active;
    if(!active){w.nest=null;return}
    const period=26.2;
    const phase=(t+3.42+period)%period;
    const drop=phase>=15.9&&phase<17.6,pick=phase>=17.6&&phase<19.65,rise=phase>=19.65&&phase<20.64;
    const flying=drop||rise,age=drop?phase-15.9:rise?phase-19.65:-1;
    const at=drop?path:rise?returnPath:null;
    const progress=drop?age/1.7:rise?age/.99:0;
    const pos=at?at.getPointAt(progress):pick?path.points.at(-1):rest;
    const tug=max(0,cos(phase*6.47))**3;
    const feeding=pick?max(0,cos(t*8.1))**3:0;
    const weave=phase>20.6||phase<4.1||phase>9.1&&phase<11.94;
    const tilt=weave?.37+.59*tug:0;
    const approach=rise?smoothstep(progress,.8,1):drop?1-smoothstep(progress,0,.22):0;
    const holdAngle=PI+.26-.598*tilt+.41*sin(2.75*t)*(1-.81*tilt);
    const feedAngle=PI+.27;
    bird.pose(t,flying?age:-1,at?0:.47*sin(2*t)*(.99-tilt),.51*tilt+.92*feeding);
    bird.root.position.copy(pos);
    bird.root.rotation.order='YXZ';
    if(at){
      const vec=at.getTangentAt(progress);
      const lower=drop?smoothstep(progress,.76,1):1-smoothstep(progress,0,.25);
      const yaw=atan2(vec.x,vec.z);
      const wrap=a=>atan2(sin(a),cos(a));
      bird.root.rotation.set(lerp(-.4*vec.y*(1-lower),-.06,approach),
        yaw+wrap(holdAngle-yaw)*approach+wrap(feedAngle-yaw)*lower,.31*sin(PI*progress),'YXZ');
    }else if(pick)bird.root.rotation.set(.017,feedAngle,.04,'YXZ');
    else{
      bird.root.position.x+=.225*newNest.rotation.z;
      bird.root.position.z-=.225*newNest.rotation.x;
      bird.root.position.y+=.005*tug;
      bird.root.rotation.set(-.027+.366*tilt,holdAngle,-.094,'YXZ');
    }
    tuft.visible=phase>=19.3||phase<2.1;
    tuft.scale.setScalar(phase<2.1?1-smoothstep(phase,.79,2.1):smoothstep(phase,19.3,19.45));
    tuft.rotation.z=.34*sin(4.55*t);tuft.rotation.x=.16*cos(2.36*t);
    const n=w.nest??={targets:[{species:'Weaver',object:bird.head}],flutter:0};
    n.away=!!at||pick;n.carrying=tuft.visible;n.weaving=weave;
    if(last!=null&&phase>last&&phase-last<.54&&(last<15.9&&phase>=15.9||last<19.65&&phase>=19.65))n.flutter++;
    last=phase;
    n.volume=weather.rain?.27:.65;
  };
}
