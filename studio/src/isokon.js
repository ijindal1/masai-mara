import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';

const v=(x,y,z)=>new T.Vector3(x,y,z);
const {sin,cos,PI}=Math;

// Render the actual trees, parasols and roofline in the pool. Reflections
// stay in the pool's coordinate system as the visitor circles the terrace.
function pool(parent) {
  const shape=new T.CircleGeometry(1,112).scale(9.68,5.68,1);
  const surface=new Reflector(shape,{
    textureWidth:640,textureHeight:384,multisample:0,clipBias:.0001,
    shader:{
      name:'Rippling pool',
      uniforms:{...Reflector.ReflectorShader.uniforms,clock:{value:0},strength:{value:0},night:{value:0}},
      vertexShader:`
        uniform mat4 textureMatrix;
        varying vec4 reflected;
        varying vec3 eye;
        varying vec2 p;
        void main() {
          p=position.xy;
          vec3 aim=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
          eye=vec3(dot(aim,modelMatrix[0].xyz),dot(aim,modelMatrix[1].xyz),dot(aim,modelMatrix[2].xyz));
          reflected=textureMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform sampler2D tDiffuse;
        uniform float clock,strength,night;
        varying vec4 reflected;
        varying vec3 eye;
        varying vec2 p;
        void main(){
          float a=clock*.77;
          vec2 w=p*5.8;
          vec2 q=w+vec2(sin(.52*w.y+a)+sin(.34*w.x+a*.7),sin(.36*w.x-a)+sin(.72*w.y+.64*a));
          vec2 curls=vec2(sin(q.x-a)+sin(q.y+a),cos(q.y-a)+cos(.47*q.x+q.y+a));
          vec2 micro=sin(q.yx*4.1+curls*2.-a*3.)+.55*cos(q*7.3-a*2.);
          vec2 ripples=curls+.37*micro;
          vec2 uv=reflected.xy/reflected.w+vec2(.0034,.0065)*ripples;
          vec3 ref=texture2D(tDiffuse,clamp(uv,.001,.999)).rgb;
          // Refract the sight line into the tiled bowl. The distorted
          // nosings and blue mosaic band hug the submerged steps and wall.
          vec3 viewDir=normalize(eye);
          vec3 under=refract(-viewDir,normalize(vec3(.017*ripples,1.)),.751);
          vec2 bend=under.xy/max(.33,-under.z);
          float depth=.54+1.06*(1.-smoothstep(.3,1.,length(p/vec2(9.63,5.63))));
          vec2 floorP=p+bend*depth+.037*ripples;
          float edge=length((p+.016*ripples)/vec2(9.63,5.63));
          float reach=distance(p+.022*ripples+.29*bend,vec2(0.,-6.32));
          vec3 delta=vec3(reach)-vec3(2.68,2.13,1.58);
          float steps=dot(vec3(1.)-smoothstep(vec3(-.03),vec3(.03),delta),vec3(1.));
          float riser=1.-smoothstep(.012,.06,min(abs(delta.x),min(abs(delta.y),abs(delta.z))));
          floorP-=bend*steps*.13;
          vec2 tile=abs(fract(floorP*4.)-.5);
          float joint=smoothstep(.455,.5,max(tile.x,tile.y));
          float light=pow(max(0.,1.-abs(sin(q.x+sin(q.y))+.66*sin(q.y+a))),6.);
          float shallow=smoothstep(.47,1.,length(floorP/vec2(9.65,5.65)));
          vec3 teal=mix(vec3(.008,.159,.19),vec3(.066,.49,.48),shallow);
          teal=mix(teal,vec3(.38,.77,.68),.23*steps);
          teal*=.90+.26*light-.095*joint+.029*micro.y;
          teal*=1.-.38*riser;
          float lip=length((p+.013*ripples+.15*bend)/vec2(9.63,5.63));
          float band=smoothstep(.952,.972,lip);
          vec2 mosaic=abs(fract((p+.016*ripples)*10.)-.5);
          vec3 rim=mix(vec3(.017,.116,.152),vec3(.04,.23,.26),smoothstep(.42,.5,max(mosaic.x,mosaic.y)));
          teal=mix(teal,rim,band);
          teal*=1.-.47*smoothstep(.972,1.,edge);
          vec2 folded=abs(p+.041*ripples);
          vec2 spot=folded-vec2(4.8,4.71);
          vec2 endLight=folded-vec2(9.19,0.);
          float wallLamp=min(dot(spot,spot),dot(endLight,endLight));
          vec3 afterDark=teal*.11+vec3(.015,.36,.41)*(.18+light*.31+.16*micro.x)/(1.+wallLamp*.72)
                              +vec3(.22,.85,.88)*exp(-wallLamp*17.);
          teal=mix(teal,afterDark,night);
          float f=.04+.84*pow(1.-clamp(viewDir.z+.018*ripples.x,.0,1.),4.2);
          vec3 c=mix(teal,ref,f*strength);
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }
  });
  surface.position.set(0,.081,0);surface.rotation.x=-PI/2;
  const render=surface.onBeforeRender.bind(surface),center=v(0,0,0),viewer=v(0,0,0);
  surface.onBeforeRender=(renderer,scene,camera)=>{
    const distance=center.setFromMatrixPosition(surface.matrixWorld)
      .distanceTo(viewer.setFromMatrixPosition(camera.matrixWorld));
    const weight=1-T.MathUtils.smoothstep(distance,20,27);
    surface.material.uniforms.strength.value=weight;
    if(weight>0)render(renderer,scene,camera);
  };
  parent.add(surface);
  return (t,night)=>{
    surface.material.uniforms.clock.value=t;
    surface.material.uniforms.night.value=night;
  };
}

function lettering(parent) {
  const canvas=document.createElement('canvas');
  canvas.width=1536;canvas.height=256;
  const c=canvas.getContext('2d');
  c.fillStyle='#352014';c.fillRect(0,0,1536,256);
  c.strokeStyle='#966637';c.lineWidth=4;c.strokeRect(16,16,1504,224);
  c.textAlign='center';c.fillStyle='#ffe5aa';
  c.font='bold 152px Georgia, serif';c.fillText('I S O K O N',768,154);
  c.font='bold 43px Georgia, serif';c.fillText('R E S T A U R A N T',768,212);
  for(const x of [135,1401]){
    c.beginPath();c.moveTo(x,62);c.lineTo(x+37,128);c.lineTo(x,194);c.lineTo(x-37,128);
    c.closePath();c.stroke();
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const sign=new T.Mesh(new T.PlaneGeometry(3.86,.644),new T.MeshStandardMaterial({map}));
  sign.position.set(0,3.12,-10.37);sign.receiveShadow=true;parent.add(sign);
}

export function buildIsokon(parent,materials,workshop){
  const terrace=new T.Group();
  terrace.name='Isokon · pool terrace';
  terrace.position.set(-26,0,-47);
  parent.add(terrace);
  // Warm pools under hanging lamps and reflected cyan light on the coping.
  // Their footprints are static, so a single uniform can scale them at dusk.
  const dusk={value:0};
  const finishes={...materials};
  for(const key of ['wood','stone','cloth','reeds','plain']){
    const material=finishes[key]=materials[key].clone();
    material.onBeforeCompile=shader=>{
      shader.uniforms.dusk=dusk;
      shader.vertexShader='varying vec3 localPoint;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nlocalPoint=position;');
      shader.fragmentShader='uniform float dusk; varying vec3 localPoint;\n'+shader.fragmentShader.replace(
        '#include <opaque_fragment>',`
        vec3 room=localPoint;
        if(room.z<-10.35){
          vec2 nearestLight=vec2(abs(abs(room.x)-4.46)-2.12,mod(room.z+18.02,2.94)-1.47);
          float dist2=dot(nearestLight,nearestLight)+.38*(room.y-2.52)*(room.y-2.52);
          float lightPool=1./(1.+dist2);
          float amber=(.09+1.19*dusk)*lightPool;
          float backBar=(1.-smoothstep(3.8,4.4,abs(room.x)))*smoothstep(18.95,21.5,-room.z);
          amber+=backBar*(.07+.22*dusk);
          outgoingLight+=diffuseColor.rgb*vec3(1.,.505,.19)*amber;
        }else{
          float wet=length(room.xz/vec2(9.63,5.63));
          vec2 spot=abs(room.xz)-vec2(4.8,4.71);
          outgoingLight+=dusk*vec3(.028,.29,.38)*diffuseColor.rgb/(.65+dot(spot,spot));
          outgoingLight*=.76+.24*smoothstep(1.015,1.13,wet+.022*sin(room.x*7.+room.z*5.));
        }
        #include <opaque_fragment>
      `);
    };
  }
  finishes.glass=new T.MeshStandardMaterial({
    transparent:true,opacity:.48,depthWrite:false,side:T.FrontSide,
    roughness:.14,metalness:.24,vertexColors:true
  });
  const {box,beam,log,contact,tri,quad,range,rand,tone,finish}=workshop(terrace,finishes,31633);
  const dark=0x4f3020,oak=0x905738,cream=0xfceeca,red=0xa53c22,gold=0xd99944;
  const round=(material,color,x,y,z,r,h,t=r,n=14)=>beam(material,color,v(x,y,z),v(x,y+h,z),r,t,n);
  // Continuous joints in the stone terrace and individually cut coping.
  box('stone',0x705b41,-.6,.012,.75,32.8,.08,24.7);
  for(let i=0;i<38;i++) {
    let x=-17;
    const z=-11.6+i*.65;
    while(x<15.79){
      const width=Math.min(15.8-x,range(.76,1.41));
      const tint=tone([0xcab491,0xc8ad8b,0xceba9b,0xbca782][i%4],range(.84,1.09));
      box('stone',tint,x+width/2,.057,z+.325,width-.009,.022,.641);
      x+=width;
    }
  }
  const edge=(i,f,y)=>v((9.63+f)*cos(i*PI/56),y,(5.63+f)*sin(i*PI/56));
  for(let i=0;i<112;i++){
    const a=i+.008,b=i+.992;
    const white=tone(0xf5e1b4,range(.86,1.07));
    quad('stone',white,edge(a,.014,.145),edge(b,.014,.145),edge(b,.446,.145),edge(a,.446,.145),.49,.46);
    for(const r of [0,.46]){
      const bevel=r===0?.014:.446;
      quad('stone',tone(white,1.07),edge(a,r,.13),edge(b,r,.13),edge(b,bevel,.145),edge(a,bevel,.145),.49,.023);
      quad('stone',tone(white,.7),edge(a,r,.06),edge(b,r,.06),edge(b,r,.13),edge(a,r,.13),.49,.07);
    }
    // Narrow slot drain between the coping and the deck.
    quad('stone',0x795c40,edge(a,.462,.070),edge(b,.462,.070),edge(b,.52,.070),edge(a,.52,.070),.41,.062);
  }
  const animate=pool(terrace);
  for(const x of [-.68,.68]){
    const rail=[v(x,.07,6.36),v(x,.56,6.36)];
    for(let i=0;i<=12;i++)rail.push(v(x,.57+.4*sin(i*PI/12),5.71+.65*cos(i*PI/12)));
    rail.push(v(x,.075,5.06));
    for(let j=1;j<rail.length;j++)beam('iron',0xc7d4d1,rail[j-1],rail[j],.032,.032,10);
    round('iron',0xb2bab4,x,.07,6.36,.085,.04);
    round('iron',0x646f72,x,.112,6.36,.05,.036,.034);
    for(const dx of [-.063,.063])round('iron',0x797569,x+dx,.111,6.36,.009,.008,.009,6);
    contact(x,6.36,.187,.17,.72,.071);
  }
  // Short, irregular pebble band and subtly darker stone at the pool edge.
  const stain=(x,z,s)=>contact(x,z,s*.58,s*.4,.14,.071);
  for(let i=0;i<84;i++){
    const r=.54+.27*cos(3.13*i)*sin(i);
    const p=edge(i*1.33,r,0);
    stain(p.x,p.z,.44+.26*sin(i*.69));
  }
  // Cushioned teak chaise longues. Rotated in plan to meet
  // the curved terrace, with the heads facing away from the water.
  function chaise(x,z,a){
    const p=(s,h,d)=>v(x+s*cos(a)+d*sin(a),h,z-s*sin(a)+d*cos(a));
    const plank=(s,h,d,t,k,f,r)=>beam('wood',oak,p(s,h,d),p(t,k,f),r,r,6);
    for(const side of [-1,1]){
      plank(.36*side,.32,-1,.36*side,.32,1,.052);
      plank(.36*side,.32,.3,.36*side,.79,.92,.038);
      for(const b of [-.8,.8])plank(.36*side,.055,b,.36*side,.32,b,.043);
      plank(.36*side,.32,.79,.36*side,.66,.755,.037);
    }
    for(let i=0;i<17;i++){
      const d=-.95+i*.114;
      plank(-.364,.35,d,.364,.35,d,.038);
    }
    for(const [d1,d2,h1,h2] of [[-1,.26,.385,.385],[.27,.9,.40,.86]]){
      const at=(u,b,h)=>p(u,(b?h2:h1)+h,b?d2:d1);
      quad('cloth',cream,at(-.39,0,.11),at(-.39,1,.11),at(.39,1,.11),at(.39,0,.11));
      for(const s of [-.39,.39])quad('cloth',0xdccaa2,at(s,0,0),at(s,1,0),at(s,1,.11),at(s,0,.11));
      for(const e of [0,1])quad('cloth',0xdfcda6,at(-.39,e,0),at(.39,e,0),at(.39,e,.11),at(-.39,e,.11));
    }
    contact(x,z,1.07,1.5,.68,.072);
  }
  function parasol(x,z,a){
    round('iron',dark,x,.067,z,.34,.095,.27);
    log(v(x,.1,z),v(x,3.21,z),.055,oak);
    round('wood',dark,x,.55,z,.35,.064,.35,24);
    round('iron',gold,x,3.17,z,.06,.155,.01);
    const shade=(i,r)=>{
      const t=i*PI/30,k=r*2.11*(1-.043*Math.abs(sin(i*PI/6)));
      return v(x+k*cos(t),3.20-.85*r-.1*sin(r*PI)-r*.067*Math.abs(sin(i*PI/6)),z+k*sin(t));
    };
    for(let i=0;i<60;i++){
      for(let j=0;j<4;j++){
        quad('cloth',i%6<3?0xe9d2a6:0xf1dfbb,shade(i,j/4),shade(i+1,j/4),shade(i+1,(j+1)/4),shade(i,(j+1)/4));
      }
      const p=shade(i,1),q=shade(i+1,1);
      quad('cloth',0xc8ab79,p,q,q.clone().add(v(0,-.118,0)),p.clone().add(v(0,-.118,0)));
      if(i%6===0)log(v(x,2.98,z),p,.022,dark);
    }
    // Tall coolers on coasters on the teak side table.
    for(const k of [-1,1]){
      const u=x+k*.198*cos(a),w=z-k*.198*sin(a);
      round('cloth',cream,u,.616,w,.077,.009);
      round('glass',0xfff5e9,u,.626,w,.041,.159,.049,12);
      round('plain',k<0?0xc97022:0xe5a92a,u,.629,w,.037,.118,.041,10);
      beam('cloth',cream,v(u,.65,w),v(u+.045,.871,w),.004,.004,5);
      chaise(x+k*.95*cos(a),z-k*.95*sin(a),a);
    }
    contact(x,z,1.64,1.91,.43,.071);
  }
  parasol(-6.45,6.47,-.41);parasol(6.86,7.16,.43);parasol(-11.45,.35,-PI/2);

  // An open dining room under a deep, swooping makuti roof. The plaster
  // back wall catches the warm bounce from the plank floor.
  box('wood',dark,0,.013,-16.63,22,.13,10.92);
  for(let i=0;i<58;i++)box('wood',tone(0x996947,range(.79,1.10)),0,.083,-11.23-i*.19,22,.024,.185);
  box('stone',0xb67b55,0,1.94,-21.74,21.48,3.8,.32);
  // Flat-weave runner with a dark braided selvedge, ochre diamonds and fringe.
  box('cloth',0x422c23,0,.099,-14.51,1.82,.008,5.82);
  box('cloth',0x923b28,0,.105,-14.51,1.72,.006,5.72);
  for(const sign of [-1,1]){
    for(const x of [.56,.66,.74,.812])box('cloth',x===.66?0x342b28:0xc9955c,sign*x,.109,-14.51,x===.66?.089:.021,.002,5.67);
    for(let i=-41;i<=41;i++)box('cloth',0xb9946c,.021*i,.099,-14.51+sign*2.955,.008,.004,.10+.02*cos(i*11));
  }
  for(let i=-2;i<=2;i++)for(let k=0;k<4;k++){
    const p=(dx,dz)=>v(dx,.111+.0007*k,-14.51+i*1.075+dz);
    const a=[.498,.462,.411,.132][k];
    quad('cloth',[0xe6b580,0x4a3326,0xb34d2d,0xd5a365][k],p(a,0),p(0,-a),p(-a,0),p(0,a),.53,.53);
  }
  for(const s of [-1,1]){
    box('stone',0xaf8763,s*10.7,.47,-16.72,.3,.78,9.68);
    log(v(s*10.7,.91,-21.7),v(s*10.7,.91,-11.82),.114,dark);
  }
  const columns=[-10.68,-6.58,-2.34,2.34,6.58,10.68];
  for(const x of columns){
    for(const z of [-11.87,-21.32]){
      box('stone',0x6c543e,x,.547,z,.532,.923,.532);
      for(let i=0;i<7;i++){
        const shade=tone(0xac8c6c,range(.72,1.21)),split=i%2?.28:.18;
        box('stone',shade,x-.272+split*.5,.15+i*.13,z,split-.006,.121,.554);
        box('stone',tone(shade,.84),x+split*.5,.15+i*.13,z,.541-split,.121,.546);
      }
      box('stone',0xdbc4a0,x,1.01,z,.61,.115,.61);
      log(v(x,.99,z),v(x,4.0,z),.18,dark);
      for(const s of [-1,1]){
        log(v(x,2.26,z),v(x+s*.94,3.51,z),.075,oak);
        for(let j=0;j<5;j++)round('cloth',j===2?red:gold,x,1.18+j*.043,z,.196,.04);
      }
      contact(x,z,1.3,1.3,.8,.098);
      contact(x,z,.58,.58,.81,.099);
    }
    log(v(x,3.55,-11.66),v(x,3.55,-21.68),.138,dark);
    const high=6.79-3.45*Math.max(0,Math.abs(x)-5)/5.8;
    for(const z of [-11.78,-21.39])log(v(x,3.49,z),v(x,high,-16.56),.14,oak);
    log(v(x,3.55,-16.56),v(x,high,-16.56),.082,dark);
  }
  for(const z of [-11.86,-21.35])log(v(-11.56,3.56,z),v(11.56,3.56,z),.19,dark);
  log(v(-5.51,7.32,-16.55),v(5.51,7.32,-16.55),.23,0x7b532f);
  for(const s of [-1,1]){
    for(const hip of [false,true]){
      const steps=hip?53:102;
      const roof=(i,f)=>{
        const u=i/steps,t=u*2-1;
        const a=5+7*f;
        const h=7.36-3.81*f-.53*sin(PI*f)+.107*cos(PI*2*u)*f+.08*t*t;
        return hip?v(s*a,h,-16.6+6.1*t*f):v(t*a,h,-16.6+s*f*6.1);
      };
      for(let i=0;i<steps;i++){
        const tint=tone(0xb58a50,range(.82,1.07));
        for(let j=0;j<8;j++)quad('reeds',tint,
          roof(i,j/8),roof(i+1,j/8),roof(i+1,(j+1)/8),roof(i,(j+1)/8),.23,1.05,i*.23,j*1.05);
        const a=roof(i,1),b=roof(i+1,1);
        quad('reeds',tone(tint,.69),a,b,b.clone().add(v(0,-.26,0)),a.clone().add(v(0,-.26,0)),.21,.38);
        for(let j=0;j<6;j++){
          const p=a.clone().lerp(b,j/6),q=p.clone().add(v(range(-.035,.035),range(-.4,-.2),range(-.04,.04)));
          tri('reeds',tone(tint,range(.52,.92)),p,a.clone().lerp(b,(j+1.3)/6),q);
        }
        if(i%4===0){
          const r=f=>roof(i,f).add(v(0,-.118,0));
          for(let j=0;j<4;j++)log(r(j/4),r((j+1)/4),.05,dark);
        }
      }
    }
  }
  box('wood',dark,0,3.12,-10.47,4,.73,.17);
  lettering(terrace);
  // Back bar with bottles, inlaid panels, a sunburst mirror and pendants.
  box('wood',dark,0,2.08,-21.49,8.7,3.7,.23);
  for(let j=0;j<3;j++){
    const y=1.32+j*.61;
    box('wood',oak,0,y,-21.16,8.7,.09,.45);
    for(let i=0;i<35;i++){
      const x=range(-4.15,4.15);
      if(Math.abs(x)<1.34||rand()<.27)continue;
      const col=[0x792f18,0x215041,0x656d34,0xb36c23][i%4];
      round('iron',col,x,y+.045,-21.07,.055,.224,.053,7);
      round('iron',col,x,y+.265,-21.07,.053,.065,.022,7);
      round('iron',col,x,y+.33,-21.07,.022,.115,.022,7);
      round('cloth',cream,x,y+.111,-21.07,.056,.104,.056,7);
    }
  }
  for(let i=0;i<52;i++){
    const a=i*PI/26;
    beam('wood',i%2?oak:gold,v(.5*cos(a),2.29+.5*sin(a),-20.83),
      v(1.19*cos(a),2.29+1.19*sin(a),-20.83),.033,.043,5);
  }
  beam('iron',0xc59d60,v(0,2.29,-20.9),v(0,2.29,-20.72),.57,.57,36);
  box('wood',dark,0,.64,-19.58,8.32,1.11,.7);
  for(let j=0;j<76;j++)box('wood',tone(oak,range(.74,1.33)),j*.108-4.05,.64,-19.21,.085,.98,.04);
  box('wood',0xbb8650,0,1.24,-19.58,8.67,.11,1.05);
  contact(0,-19.46,6.46,1.47,.89,.097);
  for(let i=-3;i<=3;i++){
    const x=i*1.12;
    round('iron',dark,x,.09,-18.54,.21,.074);
    round('iron',0x574332,x,.164,-18.54,.062,.59);
    round('cloth',red,x,.754,-18.54,.255,.126,.24,18);
    contact(x,-18.54,.58,.52,.65,.098);
  }
  function pendant(x,z,drop){
    round('iron',dark,x,drop,z,.014,3.52-drop);
    round('flame',0xffc27e,x,drop-.23,z,.078,.21,.116);
    round('flame',0xe49139,x,drop-.164,z,.311,.002,.311,20);
    round('reeds',0xd2934a,x,drop-.16,z,.36,.37,.096,20);
    for(const j of [0,1,2])round('wood',dark,x,drop-.16+.051*j,z,.368-.036*j,.024,.36-.036*j,20);
    for(let i=0;i<16;i++){
      const a=i*PI/8;
      beam('wood',dark,v(x+cos(a)*.363,drop-.155,z+sin(a)*.363),v(x+cos(a)*.099,drop+.214,z+sin(a)*.099),.008,.006,4);
    }
  }
  for(const x of [-6.58,-2.34,2.34,6.58])for(const z of [-13.63,-16.55,-19.51])pendant(x,z,range(2.51,3.02));
  function table(x,z,i){
    contact(x,z,2.08,1.94,.9,.098);
    contact(x,z,.73,.69,.79,.099);
    round('wood',dark,x,.09,z,.31,.66,.107);
    round('wood',oak,x,.749,z,.81,.081,.81,24);
    round('cloth',0xefe1c3,x,.829,z,.776,.014,.776,24);
    const runner=i%2?red:0x426856;
    box('cloth',runner,x,.847,z,.243,.009,1.545);
    for(const sign of [-1,1]){
      box('cloth',gold,x+sign*.093,.852,z,.009,.002,1.531);
      const fold=(a,b)=>v(x+a,.85-b,z+sign*(.77+.048*Math.min(1,b/.015)+b*.043+.009*sin(59*a)*b));
      for(let k=0;k<8;k++){
        const a=k*.03-.12,b=a+.03;
        for(const [m,n] of [[0,.015],[.015,.223]])quad('cloth',tone(runner,1+.092*sin(k*2.8)),fold(a,m),fold(a,n),fold(b,n),fold(b,m),.03,n-m);
      }
    }
    round('stone',0x63503a,x,.852,z,.061,.033,.081);
    round('stone',red,x,.884,z,.081,.096,.073);
    round('stone',red,x,.979,z,.073,.04,.032);
    round('stone',gold,x,1.018,z,.032,.036,.031);
    contact(x,z,.217,.157,.68,.853);
    round('stone',cream,x+.21,.845,z,.048,.076,.047);
    round('flame',0xffcd77,x+.21,.92,z,.014,.041,.002,6);
    for(let j=-2;j<=2;j++){
      const u=x+.074*j,h=range(1.2,1.3);
      beam('plain',0x3e602a,v(x,1,z),v(u,h,z),.006);
      for(let k=0;k<6;k++){
        const a=k*PI/3,c=j%2?gold:0xe5562a;
        tri('cloth',c,v(u,h,z),v(u+.052*cos(a-.53),h+.028,z+.052*sin(a-.53)),v(u+.052*cos(a+.53),h+.036,z+.052*sin(a+.53)));
      }
      round('plain',gold,u,h+.01,z,.014,.019,.019,6);
    }
    for(let k=0;k<4;k++){
      const a=k*PI/2+.48;
      const p=(r,h,s=0)=>v(x+r*cos(a)-s*sin(a),h,z+r*sin(a)+s*cos(a));
      const stick=(a,b,r=.024)=>beam('wood',dark,a,b,r,r,5);
      const plate=p(.564,.841);
      contact(plate.x,plate.z,.211,.185,.52,.845);
      round('cloth',0x967047,plate.x,.845,plate.z,.157,.006,.158,16);
      round('plain',0xf6eeda,plate.x,.85,plate.z,.105,.023,.141,16);
      round('plain',0xc39752,plate.x,.873,plate.z,.136,.004,.139,16);
      round('plain',0xfffcf2,plate.x,.877,plate.z,.132,.004,.131,16);
      if(i!==0||k!==3){
      quad('cloth',cream,p(.448,.882,-.053),p(.672,.882,-.053),p(.672,.882,.053),p(.448,.882,.053));
      tri('cloth',0xd4c096,p(.446,.883,.053),p(.672,.883,.053),p(.51,.922,-.05));
      tri('cloth',0xfffaf0,p(.446,.884,-.053),p(.672,.884,-.053),p(.51,.922,-.05));
      }
      const glass=p(.397,.861,.171);
      contact(glass.x,glass.z,.066,.065,.62,.845);
      round('glass',0xe8f6fd,glass.x,.846,glass.z,.04,.008,.04,8);
      round('glass',0xccdfde,glass.x,.854,glass.z,.006,.069,.005,8);
      round('glass',0xced7cb,glass.x,.922,glass.z,.015,.041,.044,8);
      round('glass',0xedf3f1,glass.x,.963,glass.z,.044,.054,.038,8);
      round('plain',0xc4c4b5,glass.x,1.016,glass.z,.038,.002,.038,8);
      const seat=p(1,.095);
      contact(seat.x,seat.z,.57,.52,.77,.098);
      for(const s of [-1,1]){
        beam('iron',0xb7bdba,p(.46,.861,s*.175),p(.671,.861,s*.175),.007,.011,5);
        stick(p(.8,.09,s*.19),p(.805,.526,s*.19));
        stick(p(1.21,.09,s*.19),p(1.26,1.029,s*.19));
        stick(p(.8,.27,s*.19),p(1.22,.27,s*.19),.012);
        for(const r of [.8,1.21]){
          const toe=p(r,.095,s*.19);
          contact(toe.x,toe.z,.092,.097,.74,.1);
        }
      }
      for(const h of [.714,.908,1.01])stick(p(1.253,h,-.21),p(1.253,h,.21),.034);
      for(const s of [-.11,0,.11])stick(p(1.22,.535,s),p(1.25,.921,s),.013);
      beam('wood',dark,p(1,.399),p(1,.434),.288,.29,10);
      beam('cloth',i%2?0xd4ac77:0xc06133,p(1,.43),p(1,.535),.292,.267,12);
    }
  }
  let n=0;
  for(const side of [-1,1]){
    for(const x of [4.45,8.64])for(const z of [-13.63,-16.95])table(side*x,z,n++);
    table(side*7.27,-20.08,n++);
  }

  // Fan-shaped leaves with a ribbed midline in the planters and borders.
  function fans(x,z,h,potted=false) {
    const root=potted?.63:0;
    if(potted){
      round('stone',0xad613e,x,.06,z,.234,.555,.392,18);
      round('stone',0xcf8458,x,.58,z,.419,.071,.408,18);
      round('stone',0x412612,x,.65,z,.391,.016,.39,16);
      contact(x,z,.84,.83,.65,.069);
    }else contact(x,z,h*.81,h*.77,.78,.013);
    for(let j=0;j<(potted?21:13);j++){
      const a=j*2.399, length=h*range(.28,.82),height=h*range(.33,1.16);
      const wide=h*range(.045,.099),col=tone([0x506f30,0x456424,0x6b8a39,0x31552c][j%4],range(.78,1.2));
      const leaf=(u,b)=>{
        const s=b*wide*sin(PI*u),d=length*(.05+u*u);
        return v(x+d*cos(a)-s*sin(a),root+height*sin(1.94*u)-.47*Math.abs(s),z+d*sin(a)+s*cos(a));
      };
      for(let k=0;k<5;k++)for(const b of [-1,1])
        quad('plain',tone(col,(b===1?.78:1)*(.52+.124*k)),leaf(k/5,0),leaf((k+1)/5,0),leaf((k+1)/5,b),leaf(k/5,b));
    }
    for(let j=0;j<4;j++){
      const u=x+range(-.32,.32)*h,w=z+range(-.32,.32)*h,y=root+range(.7,1.17)*h;
      beam('plain',0x61833d,v(x,root,z),v(u,y,w),.011,.009,4);
      beam('cloth',j%2?0xe88120:0xc3481e,v(u,y,w),v(u+.069,y+.16,w),.054,.009,6);
    }
  }
  for(const s of [-1,1]){
    for(const x of [2.34,6.58,10.4])fans(s*x,-11.08,range(.82,1.18),true);
    for(let i=0;i<18;i++)fans(s*range(12.4,16),range(-22,-12),range(.98,3.2));
    for(let i=0;i<16;i++)fans(s*range(.3,16),range(14.1,18.1),range(.69,2.36));
    for(let i=0;i<4;i++)fans(s*(7.77+i*1.015),range(-6.45,-5.8),range(.77,1.13),true);
  }
  for(let i=0;i<24;i++)fans(range(-17.8,-16.43),range(-11.3,11),range(.89,2.6));
  finish();
  return (t,night=0)=>{
    dusk.value=night;
    animate(t,night);
  };
}
