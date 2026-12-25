import * as T from 'three';
import {pitMaterials} from './wood-fire.js';
import {scans} from './surfaces.js';

const V=(x,y,z)=>new T.Vector3(x,y,z);
const {cos,sin,PI}=Math,tau=PI*2;
const polar=(a,r,y)=>V(r*cos(a),y,r*sin(a));

// Everything is built about the stone circle. Four pairs of canvas chairs
// sit beyond the diagonal walking paths, leaving both axes open to the garden.
export function buildHearth(parent,materials,workshop){
  const circle=new T.Group();circle.name='Sundowner · fire circle';
  circle.position.set(-2,0,-51);parent.add(circle);
  const coals={value:0};
  const {range:r,tone,tri,quad,beam,log,contact,finish}=workshop(circle,pitMaterials(materials,scans,coals),49047);
  const ember=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const glow=workshop(circle,{ember},7194);
  const skyward=V(0,1,0);
  contact(0,0,1.98,1.98,.82,.027);
  beam('stone',0x49332a,V(0,-.02,0),V(0,.089,0),1.148,1.137,31,.035);
  beam('stone',0x726860,V(0,.089,0),V(0,.142,0),1.091,1.038,31);
  // Two staggered courses of individually chipped, smoke-darkened fieldstone.
  for(let j=0;j<2;j++){
    const n=j===0?17:22,offset=j===0?0:.18;
    const edge=i=>offset+tau*i/n+.045*sin(tau*5*i/n)+.022*sin(tau*7*i/n);
    for(let i=0;i<n;i++){
    const a=edge(i)-.011,b=edge(i+1)+.006;
    const inner=r(.896,.97),outer=r(1.218,1.382)-.057*j,top=.217+.161*j+r(-.043,.046);
    const color=tone([0xb39070,0x82705e,0x9d7052,0x886a4d,0xa68266][i%5],r(.72,1.28));
    const corners=[[a,inner],[a,outer],[b,outer],[b,inner]];
    const base=corners.map(([angle,d])=>polar(angle,d+r(-.042,.071),j===0?-.046:.142));
    const rim=corners.map(([angle,d])=>polar(angle,d+r(-.023,.024),top-r(.041,.103)));
    const cap=corners.map(([angle,d],k)=>polar(angle+(k<2?1:-1)*r(.013,.047),d+(k===0||k===3?1:-1)*r(.033,.086),top+r(-.021,.02)));
    for(let k=0;k<4;k++){
      const u=(k+1)%4;
      quad('stone',tone(color,k===3?.36:.75),base[k],base[u],rim[u],rim[k],.31,.19,r(0,1));
      quad('stone',tone(color,r(.82,1.17)),rim[k],rim[u],cap[u],cap[k],.31,.08,r(0,1));
    }
    tri('stone',color,cap[0],cap[1],cap[2],.37,.32);
    tri('stone',tone(color,1.028),cap[0],cap[2],cap[3],.34,.33);
    }
  }
  // Ash, chips and spent twigs carried just past the lowest course.
  // Sink the last stones into the ground rather than ending at a hard seam.
  for(let i=0;i<152;i++){
    const a=tau*r(0,1),d=1.19+r(.01,1)**2*.677;
    const p=polar(a,d,-.027),w=r(.013,.106)*(1.925-d)*1.69;
    const top=polar(a+r(-.014,.014),d+r(-.021,.021),w*r(.282,.87)+.012);
    beam('stone',tone(i%5?0x988074:0x413224,r(.51,1.23)),p,top,w*1.3,w*.6,5,.27);
    if(w>.038)contact(p.x,p.z,.17,.14,.55,.022);
    if(i%9===0)beam('wood',0x392719,p.clone().setY(.031),polar(a+r(-.19,.23),d+r(-.26,.36),.023),.016,.011,5,.2);
  }
  for(let i=0;i<85;i++){
    const p=polar(i*2.4,r(.1,.89),.128),rad=r(.023,.089);
    const q=p.clone().addScaledVector(skyward,rad*r(.4,1.5));
    beam('stone',tone(i%3?0x31231e:0x938679,r(.48,1.38)),p,q,rad,rad*.65,5,.31);
    if(i%3)glow.beam('ember',i%2?0xfb6430:0xffac34,q,q.clone().addScaledVector(skyward,.008),rad*.43,rad*.36,5);
  }
  for(let i=0;i<11;i++){
    const a=i*2.4,lo=polar(a,r(.64,.836),r(.184,.289));
    const hi=polar(a+2.55,r(.19,.51),r(.368,.62));
    const dir=hi.clone().sub(lo).normalize(),right=dir.clone().cross(skyward).normalize();
    const up=right.clone().cross(dir);
    log(lo,hi,.107,i%2?0x482615:0x281a15,.79);
    beam('wood',0x9a6741,lo,lo.clone().addScaledVector(dir,-.008),.089,.082,10);
    for(let k=0;k<4;k++){
      const p=lo.clone().lerp(hi,r(.27,.81)).addScaledVector(up,.089).addScaledVector(right,r(-.044,.044));
      const q=p.clone().addScaledVector(dir,r(.026,.167));
      glow.tri('ember',k%2?0xff8e28:0xe5330b,p,q,p.clone().addScaledVector(right,.026));
    }
  }
  function chair(angle,hue,throwOver){
    const foot=polar(angle,5.18,0),right=polar(angle+PI/2,1,0),back=polar(angle,1,0);
    const at=(x,y,z)=>foot.clone().addScaledVector(right,x).addScaledVector(back,z).addScaledVector(skyward,y);
    const rod=(a,b,w,c=0x875532)=>beam('wood',c,at(...a),at(...b),w,w*.94,7,.036);
    contact(foot.x,foot.z,.84,.84,.57,.022);
    for(const s of [-1,1]){
      const x=s*.362;
      rod([x,0,-.382],[x,.678,.307],.034);rod([x,.005,.345],[x,.704,-.296],.034);
      rod([x,.17,.138],[x,1.06,.519],.031);
      rod([x,.714,-.38],[x,.722,.414],.049,0xa76b40);
      rod([-.381,.071,s*.299],[.381,.071,s*.299],.027);
      beam('iron',0xb6915d,at(x,.345,-.009),at(x+s*.056,.345,-.009),.034,.025,8);
      rod([-.38,.448,s*.315],[.38,.448,s*.315],.025);
    }
    rod([-.38,1.02,.5],[.38,1.02,.5],.034);
    function cloth(nx,ny,point,colors) {
      for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
        const p=(u,v)=>point((i+u)/nx,(j+v)/ny);
        quad('cloth',tone(colors[i%colors.length],j%13===1?.72:1),p(0,0),p(1,0),p(1,1),p(0,1),.54/nx,.85/ny,i*.071,j*.054);
      }
    }
    cloth(12,4,(u,v)=>at(.70*u-.35,.453-.093*sin(u*PI)*sin(v*PI),.67*v-.332),[hue]);
    cloth(12,4,(u,v)=>at(.69*u-.345,.476+v*.561,.246+.216*v+.045*sin(PI*u)),[hue]);
    if(!throwOver)return;
    const wrap=(u,v)=>{
      const y=Math.max(0,v-.41);
      return at(.08+u*.322,1.077-y*1.07-.222*Math.max(0,1-v/.41)**2+.023*sin(23*u),.656-.23*Math.min(1,v/.41)-.52*y+.019*cos(u*23));
    };
    cloth(24,17,wrap,[0x8c1e15,0xb72f24,0x52221c,0xe09642,0x892116,0xb4231d,0x1c3333,0x1c3333]);
    for(let i=0;i<16;i++){
      const p=wrap(i/16,1);
      beam('cloth',0xc65430,p,p.clone().add(V(0,-r(.066,.132),0)),.006,.003,4);
    }
  }
  for(let i=0;i<4;i++){
    const a=PI*(i*.5+.25);
    chair(a-.149,i%2?0xe5c392:0xcdaa77,true);
    chair(a+.149,i%2?0xbba26d:0xf0d2a3,false);
    const p=polar(a,4.97,0);
    const upright=(h,d,c,w,u=w,m='wood')=>beam(m,c,p.clone().addScaledVector(skyward,h),p.clone().addScaledVector(skyward,h+d),w,u,13);
    upright(.01,.41,0x713c22,.227,.204);upright(.418,.049,0x9b6035,.312);
    upright(.465,.033,0x2b2119,.119,.127,'iron');
    glow.beam('ember',0xffb554,p.clone().setY(.5),p.clone().setY(.724),.079,.094,13);
    // Enamel tin cups and the dark surface of the coffee.
    for(const k of (i===2?[-1,1]:[1])){
      const q=p.clone().add(polar(a+k*1.96,.211,.47)),lip=q.clone().setY(.568);
      beam('iron',i%2?0xb9c1b4:0x1b4d51,q,lip,.045,.054,15);
      beam('iron',0xebe1cb,lip,lip.clone().setY(.574),.057,.057,15);
      beam('iron',0x2a120a,lip.clone().setY(.574),lip.clone().setY(.576),.049,.049,15);
      for(let s=0;s<7;s++){
        const handle=k=>q.clone().add(polar(a, .05+.031*sin(k*PI/7),.05+.027*cos(k*PI/7)));
        beam('iron',0xf1eedb,handle(s),handle(s+1),.005,.005,4);
      }
    }
    upright(.727,.083,0x3e2b20,.132,.042,'iron');
    for(let j=0;j<4;j++){
      const b=p.clone().add(polar(j*PI/2,.096,.49));
      beam('iron',0x2e2118,b,b.clone().addScaledVector(skyward,.248),.009,.009,5);
    }
  }
  finish();glow.finish();

  // Irregular closed flame volumes, with turbulent updraft increasing from
  // the base to the tips. Each rises from a different point in the log pile.
  const time={value:0},heat={value:0},pos=[],attr=[],idx=[];
  for(let k=0;k<27;k++){
    const a=k*2.4,d=r(.03,.59),h=r(.7,1.41)*(1.18-d),phase=r(0,tau);
    const start=pos.length/3;
    for(let j=0;j<=10;j++)for(let i=0;i<8;i++){
      const u=j/10,theta=i*PI*.25;
      const rad=.194*(1-u)**.83*(.81+.29*sin(u*7))*h;
      pos.push(d*cos(a)+cos(theta)*rad,.19,d*sin(a)+sin(theta)*rad);
      attr.push(phase,u,h);
      if(j){
        const n=start+j*8+i,m=start+j*8+(i+1)%8;
        idx.push(n-8,n,m,m,m-8,n-8);
      }
    }
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geom.setAttribute('fire',new T.Float32BufferAttribute(attr,3));
  geom.setIndex(idx);
  const blaze=new T.Mesh(geom,new T.ShaderMaterial({
    uniforms:{time,heat},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float time,heat; attribute vec3 fire; varying float height,fade;
      void main(){
        float t=time*5.+fire.x,u=fire.y;
        vec3 p=position;
        float sway=sin(9.*u-t)+.5*sin(16.*u+t*1.5);
        p.x+=u*(.08*sway+.09*u);
        p.z+=u*.071*cos(11.*u-t*.72);
        p.y+=u*fire.z*(.26+.74*heat)*(.87+.20*sin(t)+.12*sin(t*1.58));
        height=u;
        fade=(.47+.067*sway)*heat;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying float height,fade;
      void main(){
        vec3 c=mix(vec3(1.,.84,.31),vec3(1.,.19,.012),smoothstep(.22,.8,height));
        // A high radiance core survives the filmic highlight roll-off.
        c*=mix(3.85,1.06,smoothstep(.09,.77,height));
        gl_FragColor=vec4(c,fade*(1.-smoothstep(.26,1.,height)));
        #include <colorspace_fragment>
      }`
  }));
  const dust=new T.BufferGeometry();
  dust.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:114},()=>r(0,1)),3));
  const sparks=new T.Points(dust,new T.ShaderMaterial({
    uniforms:{time,heat},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float time,heat; varying float fade;
      void main(){
        float t=fract(position.y+time*(.31+.44*position.x));
        vec3 p=vec3(position.x-.5,.33+(1.6+position.z)*t,position.z-.5);
        p.x+=.36*t*t+.14*sin(t*11.+position.z*22.);
        vec4 e=modelViewMatrix*vec4(p,1.);
        fade=sin(3.14159*t)*heat;gl_Position=projectionMatrix*e;
        gl_PointSize=clamp(12./-e.z,1.3,5.);
      }`,
    fragmentShader:`
      varying float fade;
      void main(){gl_FragColor=vec4(2.2,.69,.17,fade*(1.-smoothstep(.05,.5,length(gl_PointCoord-.5))));}`
  }));
  const light=new T.PointLight(0xff8a36,0,10,1.73);
  light.position.y=1.02;
  circle.add(blaze,sparks,light);
  function update(t,evening=0){
    time.value=t;heat.value=evening;
    update.heat=evening;
    blaze.visible=!update.volume&&evening>.012;
    sparks.visible=evening>.012;
    const flicker=1+.096*sin(12.8*t)+.059*sin(23.7*t)+.037*sin(8.1*t);
    coals.value=evening*flicker;
    light.intensity=evening*16.7*flicker;
    light.position.x=-2+.14*sin(3.64*t)+.086*sin(8.2*t);
    light.position.z=-51+.16*cos(5.32*t);light.position.y=.89+.12*flicker;
    ember.color.setScalar((.12+evening*1.76)*flicker);
  }
  update.circle=circle;
  return update;
}
