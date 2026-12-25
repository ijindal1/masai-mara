// A representative evening in August 2016 and another in April. The
// horizon coordinates are approximate. This is not a navigation aid.
// https://aa.usno.navy.mil/faq/GAST   https://aa.usno.navy.mil/faq/alt_az
import * as T from 'three';
import catalogue from './star-data.json' with {type:'json'};
import ephemeris from './horizons.json' with {type:'json'};
import {latitude} from './skydome.js';
import {weather} from './conditions.js';
const {cos,sin,PI,atan2,asin,floor}=Math;
const rad=PI/180;
const up=new T.Vector3(0,1,0);
const fromRaDec=(ra,dec)=>new T.Vector3(cos(ra*rad)*cos(dec*rad),sin(ra*rad)*cos(dec*rad),sin(dec*rad));
const pole=fromRaDec(192.85948,27.12825);
const galacticCore=fromRaDec(266.4051,-28.9362);
const noon=night=>Date.parse(night.date+'T09:00:00Z')/86400000-10957.5;
const seasons=[ephemeris.migration,ephemeris.green].map(s=>({...s,epoch:noon(s)}));
const planets=['Mars','Saturn','Jupiter','Venus'];
const palette=[0xff9362,0xffdf9d,0xfff7da,0xf4fbff];
const hourAt=h=>(h+36)%24;
const sampleDir=([a,e],v)=>v.set(sin(a*rad)*cos(e*rad),sin(e*rad),-cos(a*rad)*cos(e*rad));
const end=new T.Vector3();
export function apparent(name,hour,green,point=new T.Vector3()){
  const list=seasons[green?1:0][name],h=hourAt(hour),i=floor(h);
  return sampleDir(list[i],point).lerp(sampleDir(list[i+1],end),h-i).normalize();
}
// Equatorial vector -> geographic east, up, south. Rotate the result
// into the garden frame when the visitor gets out of the vehicle.
export function skyMatrix(hour,green,offset=0,m=new T.Matrix3()){
  const base=seasons[green?1:0].epoch;
  const day=base+hourAt(hour)/24;
  const sidereal=(280.46061837+360.98564736629*day+35.25)*rad;
  const x=cos(sidereal),y=sin(sidereal),u=sin(-1.5*rad),v=cos(-1.5*rad);
  const c=cos(offset),s=sin(offset);
  m.set(-c*y+s*u*x,c*x+s*u*y,-s*v,
    v*x,v*y,u,
    s*y+c*u*x,-s*x+c*u*y,-c*v);
  return m;
}
const named=new Map(catalogue.stars.filter(q=>q[4]).map(([ra,d,m,c,n])=>[n,fromRaDec(ra,d)]));
export function star(name,hour,green){
  return named.get(name)?.clone().applyMatrix3(skyMatrix(hour,green));
}
export function skySubject(name,hour,green){
  const p=named.has(name)?star(name,hour,green):apparent(name,hour,green);
  return {name,azimuth:atan2(p.x,-p.z),altitude:asin(p.y),p};
}
export function downloadStars(){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(catalogue)],{type:'application/json'}));
  a.download='Mara-HYG-v41-CC-BY-SA-4.0.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}

export function nightMap(scene,sphere){
  const n=catalogue.stars.length;
  const points=new Float32Array((n+planets.length)*3),tints=new Float32Array(points.length);
  const mag=new Float32Array(n+planets.length);
  const colour=new T.Color(),blue=new T.Color(0xb7d7ff),gold=new T.Color(0xffbd88);
  for(let i=0;i<n;i++){
    const [ra,d,m,c]=catalogue.stars[i];
    fromRaDec(ra,d).toArray(points,i*3);
    colour.setHex(0xfffcf4).lerp(c<.41?blue:gold,Math.min(1,Math.abs(c-.41)*.94));
    colour.toArray(tints,i*3);mag[i]=m;
  }
  for(let i=0;i<planets.length;i++)colour.setHex(palette[i]).toArray(tints,(n+i)*3);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(points,3));
  g.setAttribute('tint',new T.BufferAttribute(tints,3));
  g.setAttribute('magnitude',new T.BufferAttribute(mag,1));
  const u=sphere.material.uniforms;
  const axes={value:new T.Matrix3()};
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{skyAxes:axes,starCount:{value:n},night:u.night,pano:u.pano,rainAmount:u.rainAmount,
       moonDir:u.moonDir,time:u.time,cloudPhase:u.cloudPhase},
    vertexShader:`
      ${latitude}
      uniform int starCount;
      uniform float night,time,rainAmount,cloudPhase;
      uniform sampler2D pano;
      uniform mat3 skyAxes;
      uniform vec3 moonDir;
      attribute vec3 tint;
      attribute float magnitude;
      varying vec3 radiance;
      void main(){
        bool planet=gl_VertexID>=starCount;
        vec3 d=planet?position:skyAxes*position;
        vec3 eye=mat3(viewMatrix)*d;
        gl_Position=projectionMatrix*vec4(eye,0.);
        gl_Position.z=gl_Position.w;
        float b=1.-smoothstep(-1.1,5.94,magnitude);
        float optics=smoothstep(2.,7.,projectionMatrix[1][1]);
        float twinkle=planet?1.:.918+.082*cos(4.72*time+position.x*14367.);
        float weight=smoothstep(.21,.86,night)*smoothstep(.028,.195,d.y)*(1.-rainAmount);
        float ux=atan(d.x,-d.z)/6.2831853+cloudPhase+.000091*time;
        float uy=cloudLatitude(asin(clamp(d.y,-1.,1.)));
        float clouds=smoothstep(.24,.71,textureLod(pano,vec2(ux,uy),1.).r);
        float moon=distance(d,moonDir);
        weight*=smoothstep(.0051,.008,moon)*(1.-.61*exp(-moon*10.));
        gl_PointSize=clamp(3.45+4.74*b+optics*2.3,3.,11.);
        float power=(.043+.949*pow(b,1.57)+.32*optics*(1.-b))*(1.-.89*clouds);
        radiance=tint*twinkle*weight*power;
        if(eye.z>-.01||weight<.001)gl_Position=vec4(4.,4.,4.,1.);
      }`,
    fragmentShader:`
      varying vec3 radiance;
      void main(){
        vec2 v=gl_PointCoord-.5;
        float r2=dot(v,v);
        gl_FragColor=vec4(radiance*(exp2(-49.*r2)+.086*exp2(-16.*r2)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const stars=new T.Points(g,mat);
  stars.name='Stars over the Mara';stars.renderOrder=-5;stars.frustumCulled=false;
  scene.add(stars);stars.visible=false;
  const point=new T.Vector3();
  let last='',visible;
  function update(hour,offset=0,green=weather.green){
    visible=u.night.value>.16&&u.rainAmount.value<.99;
    stars.visible=visible;
    if(!visible&&u.night.value<.004&&hour>=6.75&&hour<=17.9)return;
    const key=hour+' '+offset+' '+green;
    if(last===key)return;
    last=key;
    const sky=skyMatrix(hour,green,offset,axes.value);
    u.galacticPole.value.copy(pole).applyMatrix3(sky);
    u.galacticCore.value.copy(galacticCore).applyMatrix3(sky);
    apparent('Moon',hour,green,u.moonDir.value).applyAxisAngle(up,offset);
    apparent('Sun',hour,green,u.sunOccult.value).applyAxisAngle(up,offset);
    for(let i=0;i<planets.length;i++){
      const record=seasons[+green][planets[i]];
      apparent(planets[i],hour,green,point).applyAxisAngle(up,offset).toArray(points,(n+i)*3);
      mag[n+i]=record[floor(hourAt(hour))][2];
    }
    g.attributes.position.clearUpdateRanges();g.attributes.position.addUpdateRange(n*3,12);
    g.attributes.position.needsUpdate=true;
    g.attributes.magnitude.clearUpdateRanges();g.attributes.magnitude.addUpdateRange(n,4);
    g.attributes.magnitude.needsUpdate=true;
  }
  return update;
}

// A guide can point out what is actually above the horizon this evening.
// The bearings are real. No stars are added when the guest asks.
export function nightSubject(hour,green){
  const at=name=>skySubject(name,hour,green);
  const trio=['Antares','Saturn','Mars'].map(at);
  if(trio.every(p=>p.altitude>.27)){
    const centre=new T.Vector3();
    for(const q of trio)centre.add(q.p);
    centre.normalize();
    return {title:'Mars, Saturn and Antares',items:trio,p:centre,power:4.4,
      hint:'Two planets and a star. Antares is the red heart of Scorpius. Compare its colour with Mars.'};
  }
  const choices=['Jupiter','Moon','Sirius','Vega','Canopus','Altair','Fomalhaut','Deneb'].map(at);
  const q=choices.find(q=>q.altitude>.55&&q.altitude<1.33)??choices.sort((a,b)=>b.altitude-a.altitude)[0];
  const hints={Jupiter:'Jupiter, that bright point. Keep your eyes on it for a moment, then look for the fainter stars around it.',
    Moon:'Look along the line between light and dark. I like watching the Moon set over the plain.',
    Sirius:'Sirius. Look how sharply it twinkles. It’s the brightest star in our night sky.',
    Vega:'Vega. Look up towards the north for that blue-white point of light.',
    Canopus:'Canopus, low over the southern sky. Give your eyes a moment in the dark.'};
  return {title:q.name,items:[q],p:q.p,power:q.name==='Moon'?6.7:2.94,
    hint:hints[q.name]??q.name+'. See how much more you can pick out once your eyes have settled?'};
}

const projected=new T.Vector3();
export function skyLesson(){
  const box=document.getElementById('starsHere');
  let target,began;
  function end(){target=null;box.hidden=true;box.replaceChildren()}
  function begin(lesson,t){
    end();target=lesson;began=t;
    for(const q of target.items){
      const pin=document.createElement('span');pin.textContent=q.name;
      box.append(pin);
    }
  }
  function frame(camera,t,offset,hour,green){
    if(!target)return;
    const age=t-began;
    if(age>10.4){box.hidden=true;return}
    box.hidden=age<.77;
    if(box.hidden)return;
    box.style.opacity=String(Math.max(0,Math.min(1,(age-.77)*3,(10.4-age)*.87)));
    target.items.forEach((item,i)=>{
      // With time lapse running, the subject moves several degrees while
      // the guide speaks. Register each name on the current sky, leaving
      // the guest free to keep looking elsewhere.
      const current=named.has(item.name)?star(item.name,hour,green):apparent(item.name,hour,green,projected);
      projected.copy(current).applyAxisAngle(up,offset).transformDirection(camera.matrixWorldInverse);
      const pin=box.children[i];
      if(projected.z>=0){pin.hidden=true;return}
      projected.applyMatrix4(camera.projectionMatrix);
      const x=projected.x*innerWidth*.5,y=-projected.y*innerHeight*.5;
      const off=Math.min(.14*innerWidth,.18*innerHeight),radius=Math.min(innerWidth*.315,innerHeight*.365);
      if(Math.hypot(Math.abs(x)-off,y)>radius){pin.hidden=true;return}
      pin.hidden=false;pin.style.left=(innerWidth*.5+x)+'px';pin.style.top=(innerHeight*.5+y)+'px';
      pin.classList.toggle('east',x<0);
    });
  }
  return {frame,begin,end,get current(){return target}};
}
