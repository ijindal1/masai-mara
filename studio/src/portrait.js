// Local facial lighting. All distances in the bind pose are in metres.
// The baked attribute stores how much of the hemisphere each vertex sees.
// It carries the shadow of the collar, eyelid and hair into indirect light.
import * as T from 'three';
import {pigment} from './complexion.js';
const {clamp,smoothstep}=T.MathUtils;
const {sin,cos,abs}=Math;
const toCamera=new T.Vector3(),worldHead=new T.Vector3(),inverse=new T.Quaternion();
function gaze(actor,mesh){
  const position=mesh.geometry.attributes.position;
  const limits=new T.Box3(),p=new T.Vector3();
  for(let k=0;k<position.count;k++){
    p.fromBufferAttribute(position,k);
    if(p.x>0)limits.expandByPoint(p);
  }
  const centre=limits.getCenter(new T.Vector3());
  // The visible opening sits below the centre of the eyeball. Offsets
  // in mm come from projecting the bind-pose lid margins onto each globe.
  const lid={host:2.4,guide:2.6,visitor:2.5,naturalist:3,server:2.2,ranger:1,maker:1.2};
  centre.y-=(lid[actor.kind]??.7)*.001;
  centre.x+=centre.y-actor.rest.head.y<.042&&actor.kind!=='guest'?.00135:.00027;
  centre.z=limits.max.z-.014;
  const offset=new T.Vector3(0,0,0);
  const head=actor.bones.head,origin=centre.clone().sub(actor.rest.head);
  origin.x=0;
  mesh.onBeforeRender=(_renderer,_scene,camera)=>{
    // Only people in conversation try to follow the listener. The guide
    // keeps her eyes on the track when moving, even as she answers.
    const attention=(actor.contact||0)*(1-(actor.followDown||0)),beat=(actor.clock||0)+actor.seed;
    const shift=Math.tanh(7*sin(2.74*beat+.79*sin(beat*1.62)));
    const flick=.024*shift+.007*cos(beat*2.53)+.029*Math.tanh(4*sin(beat*1.187))*attention;
    const vertical=.014*sin(beat*1.84)+.011*shift;
    let x=actor.gazeX||0,y=actor.gazeY||0,convergence=.007;
    if(attention>.002){
      toCamera.setFromMatrixPosition(camera.matrixWorld);
      worldHead.setFromMatrixPosition(head.matrixWorld);
      head.getWorldQuaternion(inverse).invert();
      toCamera.sub(worldHead).applyQuaternion(inverse).sub(origin);
      const d=toCamera.length();
      toCamera.normalize();
      const w=attention*smoothstep(toCamera.z,.32,.74);
      x+=(clamp(toCamera.x,-.36,.36)-x)*w;
      y+=(clamp(toCamera.y,-.25,.22)-y)*w;
      convergence+=clamp(.029/Math.max(.39,d),0,.048)*w;
    }
    offset.set(x+flick,y+vertical,convergence+.041*(actor.followDown||0));
  };
  return {centre,offset};
}

// Collapse UV seams when finding the separate crowns. Fit the visible
// front teeth to the arch in the closed mouth. Leave a narrow separation
// and preserve the movement of the lower teeth with the jaw.
export function fitTeeth(g){
  const pos=g.attributes.position,motion=g.morphAttributes.position[0];
  const links=new Uint16Array(pos.count),seams=new Map();
  const find=i=>i===links[i]?i:links[i]=find(links[i]);
  for(let i=0;i<pos.count;i++){
    const id=Math.round(pos.getX(i)*1e4)+4096*(Math.round(pos.getZ(i)*1e4)+4096*Math.round(pos.getY(i)*1e4));
    if(!seams.has(id))seams.set(id,i);
    links[i]=seams.get(id);
  }
  const ix=g.index.array;
  for(let i=0;i<ix.length;i+=3)links[find(ix[i+1])]=links[find(ix[i+2])]=find(ix[i]);
  const groups=new Map();
  for(let i=0;i<pos.count;i++){
    const key=find(i);
    if(!groups.has(key))groups.set(key,{min:Infinity,max:-Infinity,count:0});
    const p=groups.get(key);
    p.min=Math.min(p.min,pos.getX(i));p.max=Math.max(p.max,pos.getX(i));p.count++;
  }
  for(let i=0;i<pos.count;i++){
    const p=groups.get(find(i)),bottom=motion.getY(i)<-.003;
    const centre=(p.min+p.max)*.5;
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const delta=p.count<180?(x-centre)*(.129-.069*smoothstep(abs(centre),.011,.019)):0;
    pos.setXYZ(i,x+delta,y-(bottom?.00205:.00247),z+(bottom?-.00174:.001)-delta*x*21);
  }
}

// The brow surface is separate from the eyelid. Relax its inner root,
// taking care to follow the curve of the forehead as we move it.
export function settleBrow(g,kind){
  const p=g.attributes.position;
  const dx={driver:5.1,steward:5.45,naturalist:3.75,desk:3.2,host:3.1,guide:3.8,maker:4.8,ranger:4.1}[kind]||3;
  for(let i=0;i<p.count;i++){
    const x=abs(p.getX(i));
    const lift=(1-smoothstep(x,.012,.041))*dx*.001;
    p.setY(i,p.getY(i)+lift);
    p.setZ(i,p.getZ(i)+.12*lift);
  }
}

export function portrait(actor,mesh,type){
  const mat=mesh.material,key=mat.customProgramCacheKey();
  const occluded=!!mesh.geometry.attributes.sunAccess;
  const skin=type==='skin',eyes=type==='eyes',brow=type==='brow';
  const hair=type==='hair',clothing=type==='outfit'||type==='jersey',lash=type==='lash';
  if(brow||lash){
    mat.transparent=true;mat.depthWrite=false;mat.forceSinglePass=true;
    mat.alphaTest=.041;mat.opacity=lash?.63:.85;
  }
  if(brow&&['driver','ranger','maker','desk','host','guide','naturalist','server'].includes(actor.kind))mat.opacity=.368;
  if(brow&&['naturalist','maker','driver'].includes(actor.kind))mat.opacity=.595;
  const line=eyes&&gaze(actor,mesh);
  const portraitMap=skin&&!!mesh.geometry.attributes.pigmentUV;
  const service=clothing&&['desk','steward'].includes(actor.kind);
  if(!(occluded||brow||eyes||lash||type==='jersey'))return;
  const prev=mat.onBeforeCompile;
  mat.customProgramCacheKey=()=>key+'-portrait-'+type+(service?'-service':'')+(portraitMap?'-pigment':'');
  mat.onBeforeCompile=sh=>{
    prev(sh);
    if(portraitMap)pigment(sh,actor.kind);
    let vf='',ff='',set='',color='',finish='';
    if(occluded){
      vf+='attribute float sunAccess; varying float sunView;\n';
      set+='sunView=sunAccess;\n';
      ff+='varying float sunView;\n';
      if(!eyes)finish+=`
        float shelter=clamp(sunView,0.,1.);
        outgoingLight*=mix(vec3(.37,.29,.26),vec3(1.06,1.065,1.07),shelter);
      `;
    }
    if(type==='teeth'||type==='tongue'){
      vf+='varying float fromCentre;\n';ff+='varying float fromCentre;\n';
      set+='fromCentre=position.x;\n';
      finish+=`
        float centre=1.-smoothstep(.004,.025,abs(fromCentre));
        float lit=clamp(emissive.r*12.,.0,1.);
        outgoingLight=(outgoingLight+diffuseColor.rgb*lit*${type==='teeth'?'.255':'.009'})*
                      (.14+.83*centre)*${type==='teeth'?'.958':'.46'};
      `;
    }else if(eyes){
      sh.uniforms.irisOrigin={value:line.centre};
      sh.uniforms.fixation={value:line.offset};
      vf+='uniform vec3 irisOrigin; varying vec3 eyePt;\n';
      set+='eyePt=vec3(position.x-sign(position.x)*irisOrigin.x,position.yz-irisOrigin.yz); eyePt.z=sign(position.x);\n';
      ff+='uniform vec3 fixation; varying vec3 eyePt;\n';
      // Derivative-aware iris, limbal ring, pupil and reflected sky. The
      // eyelids occlude the moving iris using the existing skinned mesh.
      color+=`
        vec2 shiftEye=fixation.xy-vec2(eyePt.z*fixation.z,.0);
        vec2 iris=(eyePt.xy-vec2(.0,-.0001)-.0108*shiftEye)*1000.;
        float irisR=length(iris);
        float pix=clamp(fwidth(irisR)*.62,.11,3.);
        float aperture=1.-smoothstep(6.28-pix,6.28+pix,irisR);
        float pupil=1.-smoothstep(2.933-pix,2.933+pix,irisR);
        float angle=atan(iris.y,iris.x);
        float thread=.52+.19*cos(angle*23.+.63*irisR)+.22*sin(angle*37.-.82*irisR);
        float pigment=(.13+.87*smoothstep(-4.,2.,-iris.y))*(1.-smoothstep(4.85,5.7,irisR));
        float edge=smoothstep(1.35,5.2,abs(eyePt.y*1000.+.37));
        vec3 white=mix(vec3(.288,.263,.225),vec3(.139,.096,.074),edge);
        vec3 brown=vec3(.01,.005,.003)+vec3(.147,.055,.017)*pigment*thread;
        vec3 irisColor=mix(brown,vec3(.0045,.0029,.0022),pupil);
        diffuseColor.rgb=mix(white,irisColor,aperture);
        float softEdge=smoothstep(7.1,12.1,abs(eyePt.x*1000.));
        diffuseColor.rgb*=mix(.736,.963,sunView)*(1.-.724*smoothstep(-.94,4.36,eyePt.y*1000.))*(1.-.33*softEdge);
      `;
      finish+=`
        // The highlight rolls less than the pupil because the cornea
        // is curved. Use pixel footprint to prevent subpixel glitter.
        vec2 gleam=iris+4.5*shiftEye-vec2(-1.943,1.416);
        float spread=.686+pix*pix;
        float sky=exp(-dot(gleam,gleam)/spread)*.84/spread;
        float pin=exp(-dot(gleam-vec2(1.72,.26),gleam-vec2(1.72,.26))/(.12+pix*pix))*.12/(.12+pix*pix);
        float windowLight=.014*aperture*smoothstep(-.2,2.2,iris.y);
        float skyline=(iris.y-1.42+.038*iris.x*iris.x)*.933;
        float reflection=exp(-skyline*skyline)*
           (1.-smoothstep(2.6,6.66,abs(iris.x)))*(.23+.77*aperture);
        windowLight+=.086*reflection;
        outgoingLight*=1.-.174*aperture;
        outgoingLight+=vec3(.78,.89,1.)*(.811*sky+.39*pin+windowLight)*min(1.32,.079+9.14*emissive.g);
      `;
      sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance*=diffuseColor.rgb;');
    }else if(skin||hair){
      // Bind-space grain between 1 and 3 mm. Integrate it away outside
      // portrait distance so the moving face never fizzes in wide views.
      vf+='varying vec3 naturalPos;\n';
      ff+='varying vec3 naturalPos;\n'+`
      float surfaceHash(vec3 point){
        vec3 f=fract(point*.1031);
        f+=dot(f,f.yzx+19.19);
        return fract((f.x+f.y)*f.z);
      }
      float pigmentGrain(vec3 point){
        vec3 b=floor(point);
        vec3 f=fract(point);
        f=f*f*(3.-2.*f);
        vec3 v=vec3(1.,0.,0.);
        return mix(
          mix(mix(surfaceHash(b),surfaceHash(b+v),f.x),
              mix(surfaceHash(b+v.yxz),surfaceHash(b+v.xxy),f.x),f.y),
          mix(mix(surfaceHash(b+v.yzx),surfaceHash(b+v.xyx),f.x),
              mix(surfaceHash(b+v.yxx),surfaceHash(b+1.),f.x),f.y),f.z);
      }
      `;
      set+='naturalPos=position;\n';
      color+=`
        float coverage=length(fwidth(naturalPos));
        float grain=0.;
        if(coverage<.006){
          grain=(pigmentGrain(naturalPos*360.)-.5)*(1.-smoothstep(.0013,.006,coverage));
          grain+=(pigmentGrain(naturalPos*917.)-.5)*(1.-smoothstep(.0003,.0025,coverage));
        }
      `;
      if(skin){
        sh.uniforms.faceRest={value:actor.rest.head};
        // Eye height and mouth height vary enough between heads for a
        // fixed highlight to miss the lip or light the inside of the nose.
        sh.uniforms.jawOffset={value:({host:1,naturalist:1,guide:1,server:1})[actor.kind]||0};
        ff+='uniform float jawOffset;\n';
        ff+='uniform vec3 faceRest;\n';
        color+=`
          // Coarser mottling remains visible at talking distance. Warm
          // small blood-rich areas near the mouth and ears, darken the lid
          // folds and add a few individual freckles in each bind pose.
          vec3 facePt=naturalPos-faceRest;
          vec3 left=vec3(abs(facePt.x),facePt.yz);
          float faceMask=smoothstep(.01,.06,left.z)*(1.-smoothstep(.114,.16,left.y));
          float salt=0.;
          if(coverage<.019){
            salt=(pigmentGrain(naturalPos*124.)-.5)*(1.-smoothstep(.003,.019,coverage));
          }
          float freckles=smoothstep(.52,.82,grain+salt*.43);
          float warmCheek=exp(-pow(length((left-vec3(.045,.015,.068))*vec3(50.,65.,32.)),2.));
          vec3 lipPos=left-vec3(.004,-.018-.019*jawOffset,.111+.014*jawOffset);
          float lip=exp(-pow(length(lipPos*vec3(49.,85.,53.)),2.));
          vec3 orbit=left-vec3(.031,.048-.009*jawOffset,.085+.014*jawOffset);
          float plane=exp(-pow(length(orbit*vec3(34.,46.,26.)),2.));
          float hollowEye=plane*smoothstep(.005,.029,left.y)*(1.-smoothstep(.035,.062,left.y));
          float smileLine=left.x-.016+.492*min(.0,lipPos.y-.023);
          float smileShade=exp(-203000.*smileLine*smileLine)*exp(-2700.*(lipPos.y-.009)*(lipPos.y-.009))*smoothstep(.066,.09,left.z);
          float fold=orbit.y+.009-15.*orbit.x*orbit.x+.00086*salt;
          float lid=exp(-146000.*fold*fold)*plane*smoothstep(.066,.081,left.z);
          float crease=smoothstep(.012,.024,orbit.x)*plane*exp(-290000.*fold*fold);
          diffuseColor.rgb*=vec3(1.,.979,.973)*(1.-.121*hollowEye-.115*smileShade-.152*lid-.185*crease);
          diffuseColor.rgb*=(1.+grain*.193+.143*salt-.28*freckles)*
            (1.+vec3(.103,-.019,-.055)*warmCheek+vec3(.103,-.072,.009)*lip);
        `;
        sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          vec2 pore=vec2(dFdx(grain),dFdy(grain));
          normal=normalize(normal+vec3(pore*(.036+.039*faceMask),0.));
        `);
        sh.fragmentShader=sh.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor+=.109*grain-.036*faceMask-.076*lip;');
        finish+=`
        // Softer skylight over convex cheeks and the backs of hands.
        vec3 viewH=normalize(vViewPosition);
        float facingH=clamp(dot(normal,viewH),.0,1.);
        float edgeH=(1.-facingH)*(1.-facingH);
        float specH=max(.0,dot(normal,normalize(vec3(-.25,.43,1.))));
        float satinH=pow(specH,17.)*.035+pow(specH,69.)*.025;
        float bounceH=(1.13+dot(normal,normalize(vec3(-.33,.65,.47))))*.49;
        float dayH=clamp(emissive.g*10.4,.017,1.);
        float fillH=.28+.72*max(.0,dot(normal,normalize(vec3(-.52,.78,.84))));
        float reliefH=dot(normal,normalize(vec3(-.88,.56,.25)));
        float contour=1.-smoothstep(.073,.095,left.z);
        float nape=(1.-faceMask)*smoothstep(-.28,-.07,left.y);
        outgoingLight*=mix(1.,.96+.209*reliefH-.089*contour,faceMask);
        outgoingLight+=diffuseColor.rgb*vec3(.47,.571,.79)*dayH*pow(max(0.,dot(normal,normalize(vec3(.97,.45,-.92)))),2.)*(.65*faceMask+.36*nape)*shelter;
        outgoingLight+=vec3(.044,.046,.054)*dayH*pow(max(0.,dot(normal,normalize(vec3(.85,.33,-.12)))),6.)*shelter*faceMask;
        outgoingLight+=vec3(.97,.9,.76)*dayH*fillH*diffuseColor.rgb*(.14+.47*faceMask)*(.15+.85*shelter);
        outgoingLight+=vec3(.052,.019,.015)*dayH*pow(1.-facingH,4.)*warmCheek;
        outgoingLight+=diffuseColor.rgb*vec3(.076,.098,.144)*shelter*dayH*bounceH;
        outgoingLight+=vec3(.89,.84,.77)*(edgeH*.037+satinH*(1.+.49*faceMask+1.38*lip))*dayH*(.12+.82*shelter);
        outgoingLight+=diffuseColor.rgb*vec3(.98,.39,.21)*.15*edgeH*dayH*(1.-shelter);
      `;
      }else{
        color+='diffuseColor.rgb*=1.+.39*grain;\n';
        finish+=`
        float curve=1.-abs(dot(normal,normalize(vViewPosition)));
        float stripe=max(.0,dot(normal,normalize(vec3(-.4,.86,.2))));
        float energy=clamp(dot(outgoingLight,vec3(5.,7.,4.)),.006,1.);
        outgoingLight+=vec3(.132,.107,.098)*energy*(curve*curve+pow(stripe,6.))*(.2+.8*shelter)*(1.+.52*grain);
        `;
      }
    }else if(brow){
      color+='diffuseColor.rgb=diffuseColor.rgb*.81+vec3(.016,.010,.006);\n';
    }else if(lash){
      color+='diffuseColor.rgb=vec3(.025,.014,.011);\n';
    }else if(service){
      // Warm linen with dark piping. Original seams supply the folds.
      color+=`
        float bands=dot(diffuseColor.rgb,vec3(.29,.56,.15));
        float edge=1.-smoothstep(.002,.012,abs(weaveAt.x));
        float lining=smoothstep(.97,1.05,weaveAt.y);
        float wrinkle=.017*sin(274.*weaveAt.y+83.*weaveAt.x)+.095*sin(62.5*weaveAt.y+14.*weaveAt.x+3.61*sin(20.*weaveAt.x));
        float flax=.86+wrinkle+.112*smoothstep(.009,.17,bands)+.044*bands;
        vec3 weave=dye*flax*(1.-.24*edge);
        diffuseColor.rgb=mix(dye*.28,weave,lining);
      `;
    }
    if(clothing){
      // A coarse cotton texture follows the mesh while arms and torsos
      // move. Average the threads away as they approach a pixel in width.
      vf+='varying vec3 weaveAt;\n';ff+='varying vec3 weaveAt;\n';
      set+='weaveAt=position;\n';
      color+=`
        vec2 cloth=vec2(weaveAt.x+.35*weaveAt.z,weaveAt.y);
        vec2 waves=cloth*2992.+.55*sin(110.*cloth.yx);
        vec2 strand=sin(waves)*(1.-smoothstep(vec2(1.6),vec2(4.8),fwidth(waves)));
        float fibreP=sin(327.*cloth.x+2.1*sin(164.*cloth.y))*sin(442.*cloth.y);
        diffuseColor.rgb*=1.+.054*(strand.x+strand.y)+fibreP*.047*(1.-smoothstep(.003,.012,length(fwidth(cloth))));
      `;
      finish+=`
        float gloss=1.-abs(dot(normal,normalize(vViewPosition)));
        outgoingLight+=.21*diffuseColor.rgb*gloss*gloss*clamp(2.91*length(outgoingLight),.0,1.);
      `;
    }
    sh.vertexShader=vf+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+set);
    sh.fragmentShader=ff+sh.fragmentShader
      .replace('#include <color_fragment>',color+'\n#include <color_fragment>')
      .replace('#include <opaque_fragment>',finish+'\n#include <opaque_fragment>');
  };
}
