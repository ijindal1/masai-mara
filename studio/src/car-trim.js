import * as T from 'three';
import {doorSkin} from './door-mirror.js';
import {scans} from './surfaces.js';
import {coatLight} from './bonnet.js';
import {longitude,mapPhase,latitude} from './skydome.js';
import {rng} from './land.js';

// Shared by the transfer and self-drive vehicles. Three scales of abrasion
// in one map. The fine grain gives the dash its textured vinyl finish.
let wear,smudges;
function surfaceMap(){
  if(wear)return wear;
  const n=512,r=rng(26418);
  const tile=document.createElement('canvas');tile.width=tile.height=n;
  const ctx=tile.getContext('2d'),data=ctx.createImageData(n,n);
  const layer=size=>{
    const dots=Float32Array.from({length:size*size},()=>r()-.5);
    const at=(x,y)=>dots[(y%size)*size+x%size];
    return (x,y)=>{
      const u=x*size/n,v=y*size/n,i=u|0,j=v|0;
      const a=u-i,b=v-j,s=a*a*(3-2*a),t=b*b*(3-2*b);
      return ((1-s)*at(i,j)+s*at(i+1,j))*(1-t)+((1-s)*at(i,j+1)+s*at(i+1,j+1))*t;
    };
  };
  const [a,b,c,d,e]=[5,12,31,68,160].map(layer);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=4*(y*n+x);
    data.data[k]=129+91*a(x,y)+83*b(x,y)+47*c(x,y);
    data.data[k+1]=130+103*d(x,y)+92*e(x,y)+81*(r()-.5);
    data.data[k+2]=255*r();data.data[k+3]=255;
  }
  ctx.putImageData(data,0,0);
  // Traces of polishing and individual chips interrupt the mineral bloom.
  for(let i=0;i<670;i++){
    const x=r()*n,y=r()*n;
    ctx.beginPath();
    ctx.strokeStyle=i%4?'#ccab8c52':'#2d2721a8';
    ctx.lineWidth=.34+.73*r();
    ctx.moveTo(x,y);ctx.lineTo(x+1+r()**6*31,y+1.35*r()-.78);
    ctx.stroke();
  }
  for(let i=0;i<77;i++){
    ctx.beginPath();ctx.strokeStyle='#ffc38128';ctx.lineWidth=2*r();
    ctx.arc(139,468,202+r()*203,4.81+r()*.3,5.32+r()*.43);
    ctx.stroke();
  }
  wear=new T.CanvasTexture(tile);wear.anisotropy=8;
  wear.wrapS=wear.wrapT=T.RepeatWrapping;
  return wear;
}

export function cabinTrim(sky,local,reflections){
  const grain=surfaceMap();
  const mat=(color,metalness=.04,roughness=.76,opts={})=>new T.MeshStandardMaterial({color,metalness,roughness,...opts});
  const trim=mat(0x1b1a19,.03,.55),black=mat(0x14130f,.01,.8),steel=mat(0x333534,.529,.243),hardware=mat(0x928679,.56,.38);
  const dash=mat(0x494741,.024,.582,{bumpMap:scans.graphite,bumpScale:.00059});
  const paint=mat(0xdfd0b6,.067,.294,{bumpMap:grain,bumpScale:.0016});
  const faded=mat(0x876d4b,.164,.47,{bumpMap:grain,bumpScale:.00051});
  faded.onBeforeCompile=s=>{
    s.uniforms.grit={value:grain};
    s.fragmentShader='uniform sampler2D grit;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float bend=sin(3.14159*vBumpMapUv.x);
      vec3 abrasion=texture2D(grit,vBumpMapUv*vec2(.32,2.7)).rgb;
      diffuseColor.rgb*=(.484+.77*bend)*(.55+.72*abrasion.r+.25*abrasion.g);
      diffuseColor.rgb*=.86+.33*texture2D(grit,vBumpMapUv*vec2(.427,4.84)).b;
    `);
  };
  // Sun-worn black vinyl with dust settled in the seams. The colour
  // varies in vehicle metres. Skylight rolls across the rounded leading
  // edge as the eye or the car turns and dims inside the portal.
  dash.onBeforeCompile=s=>{
    s.uniforms.grit={value:grain};Object.assign(s.uniforms,reflections);
    s.vertexShader='varying vec3 padPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npadPoint=position;');
    s.fragmentShader='varying vec3 padPoint;uniform sampler2D grit,polishedView;uniform vec3 paintWeather;uniform mat4 toPaint;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 uvPad=vec2(padPoint.x,padPoint.z-.67*padPoint.y);
      vec3 emboss=texture2D(bumpMap,uvPad*vec2(1.816,2.336)+vec2(.27,.067)).rgb;
      float bead=clamp(emboss.g-.303,-.174,.38);
      float pollen=smoothstep(.387,.61,emboss.r+.624*(emboss.r-emboss.g));
      float fleck=smoothstep(.391,.571,emboss.b);
      vec3 dimples=texture2D(grit,uvPad*vec2(4.8,5.4)).rgb;
      vec3 grit2=texture2D(grit,uvPad*vec2(1.91,2.83)).rgb;
      vec3 fall=texture2D(grit,uvPad*vec2(1.21,1.58)).rgb;
      float edge=smoothstep(.694,.978,-padPoint.z);
      float coat=smoothstep(.39,.84,grit2.r+.35*(dimples.g-.51)+.23*edge+.3*(fall.r-.53));
      float pad=smoothstep(1.337,1.453,padPoint.y)*(1.-smoothstep(1.504,1.57,padPoint.y))*(1.-smoothstep(-.655,-.44,padPoint.z));
      float grain=(dimples.g-.5)+.76*(grit2.b-.5);
      float polish=smoothstep(.31,.71,fall.g+.25*(dimples.r-.5)-.35*(coat-.5));
      float seam=min(min(abs(padPoint.x+.585),abs(padPoint.x+.189)),abs(padPoint.x-.103));
      float grime=1.-smoothstep(0.,.032,max(.0,seam-.012*grit2.b));
      float chip=smoothstep(.877,.976,grit2.b)*smoothstep(.28,.63,dimples.r);
      float exposed=smoothstep(1.087,1.427,padPoint.y)*(1.-smoothstep(-.73,-.436,padPoint.z));
      diffuseColor.rgb*=(.74+.38*dimples.g+.11*dimples.b)*(.73+.38*grit2.g+.15*fall.r);
      diffuseColor.rgb+=vec3(.071,.047,.023)*exposed*(.44*coat+.203+2.11*chip+.412*grime*grit2.g);
      diffuseColor.rgb*=1.+pad*(grain*.081-.226*grime+1.73*bead);
      diffuseColor.rgb+=pad*vec3(.129,.073,.032)*pollen*(.31+.52*grit2.r);
      diffuseColor.rgb+=pad*vec3(.056,.051,.041)*fleck;
      // The defroster tray and side duct shelter a narrow band of dust.
      vec2 outer=abs(vec2(padPoint.x-(padPoint.x<0.?-.707:.796),padPoint.z+.731))-vec2(.0562,.065);
      vec2 inner=abs(vec2(abs(padPoint.x)-.389,padPoint.z+.873))-vec2(.24,.017);
      float inset=min(max(outer.x,outer.y),max(inner.x,inner.y));
      float dirtLine=1.-smoothstep(.003,.043,inset+.019*(grit2.r-.5));
      float sheltered=1.-smoothstep(0.,.021,inset);
      float dune=pad*smoothstep(.675,.874,-padPoint.z)*(.16+.72*coat+.23*grit2.g+.41*dirtLine);
      // Worn graphite on the hand side of the crash pad. Fine grit
      // persists in sheltered grooves and the dust thins on the roll.
      float panel=smoothstep(-.594,-.58,padPoint.x)*(1.-smoothstep(-.205,-.182,padPoint.x));
      float leftPad=1.-smoothstep(-.723,-.434,padPoint.x);
      float gritMask=smoothstep(.452,.579,fall.r*.49+dimples.r*.44+emboss.g*.31);
      float spill=pad*gritMask*leftPad;
      diffuseColor.rgb+=spill*vec3(.083,.04,.015)*(.756+1.54*pollen);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.78,.952,.826),.571*panel*pad);
      diffuseColor.rgb+=dune*vec3(.111,.071,.03);
      diffuseColor.rgb*=1.-.52*pad*sheltered;
      diffuseColor.rgb*=1.-.43*smoothstep(.89,.953,-padPoint.z);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor-=pad*(.013+.086*polish-.052*grain-.071*grime+.299*bead);
    `).replace('#include <opaque_fragment>',`
      vec3 vf=normalize(vViewPosition);
      vec3 dir=inverseTransformDirection(reflect(-vf,normal),viewMatrix);
      float fresnel=pow(1.-clamp(dot(normal,vf),.0,1.),3.1);
      vec4 ray=toPaint*vec4(dir,0.);
      vec2 at=.5+.5*ray.xy/max(.001,ray.w);
      vec3 sky=textureLod(polishedView,clamp(at,.03,.97),4.24).rgb;
      float aspect=smoothstep(.078,.38,dir.y)*(1.-smoothstep(.77,1.,dir.y));
      float shine=(.061+.173*fresnel)*(.87-.255*coat)*exposed*aspect*(.727+dimples.g*.42+.26*grain);
      shine*=1.+pad*(.421*polish-.323*grime-.712*sheltered);
      // Cloudy reflections are strongest on high points where the
      // moulded grain is worn down. Keep pits visible in the highlight.
      outgoingLight*=1.+pad*(grain*.109+1.78*bead-.31*sheltered);
      outgoingLight/=1.+.628*outgoingLight*pad;
      outgoingLight+=mix(sky,vec3(dot(sky,vec3(.33,.46,.21))),.63)*shine*paintWeather.z*(1.-paintWeather.x*.89)*step(.03,ray.w);
      #include <opaque_fragment>
    `);
  };
  // The smooth return on a spring arm glints against the dead black
  // rubber blade, with the ground side reflecting much less sky.
  steel.onBeforeCompile=s=>{
    s.uniforms.paintWeather=reflections.paintWeather;
    s.fragmentShader='uniform vec3 paintWeather;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 v=normalize(vViewPosition);
      vec3 reflected=inverseTransformDirection(reflect(-v,normal),viewMatrix);
      float fresnel=pow(1.-abs(dot(v,normal)),3.);
      float gloss=smoothstep(.068,.23,reflected.y)*(1.-smoothstep(.44,.99,reflected.y));
      float polished=.072+.203*fresnel;
      outgoingLight+=vec3(.69,.806,1.)*gloss*polished*(1.-.96*paintWeather.x);
      #include <opaque_fragment>
    `);
  };
  paint.onBeforeCompile=s=>{
    Object.assign(s.uniforms,reflections);
    s.uniforms.cloudPhase={value:local?longitude:mapPhase};s.uniforms.clouds={value:sky};s.uniforms.patina={value:grain};
    s.fragmentShader=latitude+'\nuniform float cloudPhase; uniform sampler2D polishedView; uniform mat4 toPaint; uniform vec3 paintWeather; uniform sampler2D clouds; uniform sampler2D patina;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 finish=texture2D(patina,vBumpMapUv).rgb;
      vec3 specks=texture2D(patina,vBumpMapUv*vec2(2.5,4.9)).rgb;
      float edge=1.-smoothstep(.004,.15,min(vBumpMapUv.x,1.-vBumpMapUv.x));
      float soil=smoothstep(.38,.92,finish.r+.3*(specks.g-.5)+.21*edge);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.83,.726,.603),soil)*(.928+.135*finish.g);
    `).replace('#include <opaque_fragment>',`
      vec3 vf=normalize(vViewPosition);
      vec3 dir=inverseTransformDirection(reflect(-vf,normal),viewMatrix);
      vec2 q=vec2(atan(dir.x,-dir.z)/6.2831853+cloudPhase,cloudLatitude(asin(clamp(dir.y,-1.,1.))));
      float grazing=pow(1.-clamp(dot(normal,vf),.0,1.),3.);
      vec3 cloudsReflected=textureLod(clouds,q,2.82+soil).rgb;
      #if NUM_DIR_LIGHTS > 0
        // Blue scattering falls away and the low horizon warms at dusk.
        vec3 key=directionalLights[0].color;
        float gold=1.-smoothstep(.14,.62,key.b/max(.1,key.r));
        vec3 afterglow=mix(vec3(1.,.58,.28),vec3(.26,.26,.38),smoothstep(.025,.48,dir.y));
        cloudsReflected=mix(cloudsReflected,afterglow*(.42+.36*cloudsReflected.r),gold);
      #endif
      ${coatLight}
      #include <opaque_fragment>
    `);
  };
  return {mat,trim,black,steel,hardware,dash,paint,faded,casework:doorSkin(grain,reflections)};
}

// The grit is on the plane of the glass. Looking out the open side or
// bringing the camera forward past the glass leaves no overlay on the lens.
function windscreenMap(){
  if(smudges)return smudges;
  const r=rng(47356),pane=document.createElement('canvas');
  const w=pane.width=1536,h=pane.height=768;
  const c=pane.getContext('2d');
  const band=c.createLinearGradient(0,0,0,h);
  band.addColorStop(0,'#102f31a3');band.addColorStop(.19,'#37545a0a');
  band.addColorStop(.28,'#73869000');band.addColorStop(.85,'#fbf4cd00');
  band.addColorStop(1,'#c9995e35');
  c.fillStyle=band;c.fillRect(0,0,w,h);
  for(let i=0;i<3100;i++){
    const x=r()*w,y=r()*h;
    const edge=Math.min(x,w-x,y,h-y);
    const radius=(.43+2.3*r()**6)*(edge<84?1.31:.74);
    const spot=c.createRadialGradient(x,y,.01,x,y,radius);
    spot.addColorStop(0,i%3?'#ffedc85a':'#71381743');
    spot.addColorStop(1,'#ccc09f00');
    c.fillStyle=spot;c.fillRect(x-radius,y-radius,2*radius,2*radius);
  }
  // A little pollen remains outside the two wiped arcs.
  for(const x of [570,1310])for(let i=0;i<39;i++){
    c.beginPath();c.strokeStyle=i%3?'#f1d8a305':'#4d391006';
    c.lineWidth=.21+r()*1.4;c.arc(x,793,478+25*r(),3.19,4.9-r()*.36);c.stroke();
  }
  // Rain from the last shower has dried in small partial circles.
  // Most remain along the edges, out of the travel of the blades.
  for(let i=0;i<310;i++){
    const x=r()*w,y=r()*h,edge=Math.min(x,w-x,y,h-y);
    if(edge>131&&r()<.835)continue;
    const radius=.97+8.46*r()**2,angle=r()*6.28;
    c.beginPath();c.lineWidth=.36+.55*r();
    c.ellipse(x,y,radius,radius*(1.16+.76*r()),.21,angle,angle+.94+3.62*r());
    c.strokeStyle=i%2?'#e3c69221':'#b4a38720';c.stroke();
  }
  c.fillStyle='#181616cc';
  for(let j=0;j<3;j++)for(let i=2;i<w;i+=4){
    c.beginPath();c.arc(i,11+4*j,1.65-.47*j,0,Math.PI*2);c.fill();
  }
  smudges=new T.CanvasTexture(pane);smudges.anisotropy=4;
  smudges.colorSpace=T.SRGBColorSpace;
  return smudges;
}
export function windscreen(){
  const pane=new T.Mesh(new T.PlaneGeometry(1.77,.829),
    new T.MeshBasicMaterial({map:windscreenMap(),transparent:true,opacity:.76,depthWrite:false}));
  pane.position.set(0,1.821,-.824);pane.rotation.x=.29;
  pane.renderOrder=14;
  // A close focus on the dirt is unwelcome while transitioning to binoculars.
  pane.onBeforeRender=(r,s,c)=>{
    pane.material.opacity=.544*(1-.81*(pane.userData.night||0))*T.MathUtils.smoothstep(c.position.z,-.44,-.05);
  };
  return pane;
}
