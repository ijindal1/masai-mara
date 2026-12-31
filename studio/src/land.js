import {roadTufts} from './stubble.js';
import {incised,surfaceTiles} from './road-surface.js';
import TileWorker from './tile-worker.js?worker&inline';
import {inBackground} from './in-background.js';
import {fineLayer,landLayer} from './view-layers.js';
import {landscapeMap} from './land-texture.js';
import {fieldAir} from './air.js';
import {contactGrass,contactSoil,closePatch} from './underfoot.js';
import {groundFinish} from './soil-sampling.js';
import {veldMap,cover as coverMap} from './veld.js';
import {wheelRelief,roadStone,granules} from './spoor-ground.js';
import {longitude,latitude} from './skydome.js';
import {tussocks,tuftShade} from './tussocks.js';
import {seedHeads} from './stems.js';
import {canopyMap,landSampling} from './woodland.js';
import {scans,portalLight} from './surfaces.js';
import {campPoint,along,nearest,height,CAMP,TURNOFF} from './route.js';
import * as T from 'three';

export const sat=x=>Math.min(1,Math.max(0,x));
export function smooth(a,b,x){const t=sat((x-a)/(b-a));return t*t*(3-2*t)}
export function rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;}

function margin(x,z,q) {
  if(Math.abs(x-apron.x)<140&&Math.abs(z-apron.z)<140){
    const camp=campPoint(x,z);
    if(camp.z<1.6&&camp.z>-106&&camp.x>-56&&camp.x<68)return -5;
  }
  const d=q.dist, s=q.s;
  const width=1.68+.24*Math.sin(s*.32)+.13*Math.sin(s*.55);
  const main=Math.max(d-width-1.9*smooth(42,20,s)*(1-.724*smooth(19,48,-s))-2.4*smooth(CAMP-20,CAMP,s),s-CAMP-9);
  const gate=Math.max(Math.abs(x-3.2)-6.65,Math.abs(z)-11);
  const lane=Math.max(Math.abs(x-6.4+5.5*smooth(9.89,28.4,-z))-2.85,Math.abs(z+2.7)-25.7);
  const hold=Math.max(Math.abs(x-3)-13.5,Math.abs(z)-5.2);
  const fork=Math.max(Math.abs(x+4.1+Math.max(0,17-z)*.64-4.4*smooth(16,45,z))-1.7,3-z,z-47);
  const deck=Math.hypot(x-apron.x,z-apron.z)-10;
  return Math.min(main,gate,lane,hold,fork,deck,q.branch-1.94);
}
const apron=along(CAMP);

function terrain(scene,material,rows){
  const tiles=rows.map(({x,z,position,uv,normal,route,full,far})=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(position,3));
    g.setAttribute('uv',new T.BufferAttribute(uv,2));
    g.setAttribute('normal',new T.BufferAttribute(normal,3));
    g.setAttribute('routeData',new T.BufferAttribute(route,4));
    g.setIndex(new T.BufferAttribute(full,1));
    const mesh=new T.Mesh(g,material);mesh.layers.set(landLayer);mesh.receiveShadow=true;scene.add(mesh);
    return {x,z,mesh,full:g.index,far:far&&new T.BufferAttribute(far,1)};
  });
  return (x,z)=>{
    for(const p of tiles){
      const d2=(x-p.x)**2+(z-p.z)**2;
      p.mesh.visible=d2<900**2;
      if(p.mesh.visible&&p.far)p.mesh.geometry.index=d2<183**2?p.full:p.far;
    }
  };
}

// One small, repeating random field supplies several scales of galactic dust
// and the much broader, slow-moving changes in light across the plains.
function atmosphereNoise() {
  const random=rng(1076);
  const pixels=Uint8Array.from({length:128*128*2},()=>random()*256);
  const t=new T.DataTexture(pixels,128,128,T.RGFormat);
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.magFilter=T.LinearFilter;
  t.minFilter=T.LinearMipmapLinearFilter;
  t.generateMipmaps=true;
  t.needsUpdate=true;
  return t;
}

const afterglow=`
  uniform float night;
  uniform vec3 moonDir,sunOccult,galacticPole,galacticCore;
  uniform sampler2D airNoise;

  // A faint unresolved background beneath the brighter catalogued stars.
  vec3 stars(vec2 point,mat2 toPixels,float scale) {
    vec3 seed=fract(floor(point).xyx*vec3(.1031,.1030,.0973));
    seed+=dot(seed,seed.yzx+33.33);
    vec3 h=fract((seed.xxy+seed.yzz)*seed.zyx);
    vec2 delta=toPixels*(fract(point)-(.17+.66*h.xy));
    float mag=smoothstep(.65,1.,h.z);
    float width=scale*(.43+.33*mag);
    float r2=dot(delta,delta)/(width*width);
    float spot=exp2(-r2)+.043*exp2(-r2*.13);
    vec3 colour=mix(vec3(.63,.81,1.),vec3(1.,.88,.67),h.x*h.x);
    return colour*spot*(mag*mag*mag)*(.93+.07*sin(1.59*time+h.y*71.));
  }

  vec3 nightSky(vec3 d,vec3 sunset,float cloud) {
    float alt=max(d.y,0.);
    float west=max(0.,dot(d.xz,sunDir.xz));
    float rim=exp(-alt*7.);
    float horizon=smoothstep(.026,.23,alt);
    float dark=smoothstep(.482,.955,night);
    vec3 dusk=mix(vec3(.014,.038,.112),vec3(.094,.119,.204),rim);
    dusk+=vec3(.435,.134,.044)*west*west*rim;
    dusk+=vec3(.16,.047,.018)*cloud*west*rim;
    dusk+=vec3(.117,.021,.009)*exp(-13.*alt)*(.405+.595*west);
    dusk*=1.-.208*cloud;
    vec3 deep=mix(vec3(.0013,.003,.011),vec3(.018,.039,.089),rim);
    deep+=vec3(.006,.001,.0003)*rim*west;
    vec3 sky=mix(dusk,deep,1.-(1.-dark)*(1.-dark));
    sky*=1.-.22*cloud;
    float fade=smoothstep(.0,.46,night);
    vec3 earthshine=max(vec3(.018,.029,.054),mix(sunset,sky,fade));
    if(night>.24) {
      vec2 uv=d.xz*inversesqrt(max(.75,1.+d.y));
      // Keep star profiles round even close to the horizon.
      mat2 toPixels=inverse(mat2(dFdx(uv),dFdy(uv)));
      // Two pale arms and a ragged dust lane along a tilted great circle.
      vec2 broad=texture2D(airNoise,uv*.072).rg-.5;
      vec2 fine=texture2D(airNoise,uv*.37+broad*.021).rg-.5;
      vec2 grain=texture2D(airNoise,uv*2.14+fine*.12).rg-.5;
      vec2 dust=broad+.55*fine+.31*grain;
      float latitude=dot(d,galacticPole)+.062*dust.r;
      float lane=latitude+.051*dust.g;
      float veil=exp2(-48.*latitude*latitude)*(1.-.77*exp2(-495.*lane*lane));
      float reveal=smoothstep(.24,.84,night)*horizon*(1.-.83*cloud);
      float core=pow(max(0.,dot(d,galacticCore)),5.);
      vec3 band=(vec3(.009,.012,.018)+vec3(.02,.015,.009)*core)*veil*(1.+1.21*dust.g);
      vec3 field=(.019+.15*veil)*stars(uv*108.8-12.7,toPixels,108.8);
      sky+=reveal*(field+band);
    }
    sky=mix(sunset,sky,fade);

    // The terminator faces the Sun even after dark. The Moon sets
    // below the horizon during the night.
    vec3 offset=d-moonDir;
    float r2=dot(offset,offset);
    float moonlight=smoothstep(.18,.67,night)*(1.-.48*cloud);
    float radius=.0054;
    float edge=max(.0003,length(dFdy(d))*.58)/radius;
    sky+=moonlight*vec3(.82,.887,1.)*(.028*exp(-r2*780.)+.006*exp(-r2*51.));
    if(r2<.0008) {
      vec3 radial=offset/radius;
      float radial2=dot(radial,radial);
      float cover=1.-smoothstep(1.-edge,1.+edge,sqrt(radial2));
      vec3 fromCentre=radial-moonDir*sqrt(max(0.,1.-radial2));
      float light=dot(fromCentre,sunOccult);
      float face=smoothstep(-edge,edge,light);
      float craters=texture2D(airNoise,vec2(radial.y,radial.x+.28*radial.z)*.009).x;
      vec3 disc=mix(earthshine,vec3(1.45,1.34,1.23)*(.735+.38*craters),face);
      sky=mix(sky,disc,cover*moonlight);
    }
    return sky;
  }
`;

export async function makeLand(scene, renderer) {
  const terrainReady=inBackground(TileWorker,surfaceTiles);
  const limit=renderer.capabilities.maxTextureSize;
  const width=limit<8192||Math.min(innerWidth,innerHeight)<660?Math.min(4096,limit):0;
  const [sky,soil,norm]=await Promise.all(['sky','soil','normal'].map(f=>landscapeMap(f+'.jpg',false,f==='sky'?width:0)));
  for(const t of [soil,norm,sky]){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;}
  sky.colorSpace=T.SRGBColorSpace;sky.wrapT=T.ClampToEdgeWrapping;
  const time={value:0},dawn={value:0};
  const sunDir={value:new T.Vector3(.203,.142,-1)};
  const greenAmount={value:0},night={value:0},rainAmount={value:0},inFlight={value:0},airNoise={value:atmosphereNoise()};
  const moonDir={value:new T.Vector3(0,1,0)},sunOccult={value:new T.Vector3(0,-1,0)};
  const galacticPole={value:new T.Vector3()},galacticCore={value:new T.Vector3()};
  const sphere=new T.Mesh(new T.SphereGeometry(1320,64,32), new T.ShaderMaterial({
    uniforms:{pano:{value:sky},cloudPhase:{value:longitude},time,dawn,sunDir,moonDir,sunOccult,galacticPole,galacticCore,night,airNoise,inFlight,rainAmount},side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}`,
    fragmentShader:`varying vec3 ray; uniform sampler2D pano; uniform float time,dawn,inFlight,rainAmount; uniform vec3 sunDir;
    uniform float cloudPhase;
    ${latitude}
    ${afterglow}
    void main(){
      vec3 d=normalize(ray);
      float u=atan(d.x,-d.z)/6.2831853+cloudPhase+time*.000091;
      float v=panoLatitude(asin(clamp(d.y,-1.,1.)));
      // Wrap the longitude gradients too, so the seam never selects the
      // blurriest mip of the panorama as the camera crosses the date line.
      vec2 sampleAt=vec2(u,v);
      vec2 dx=dFdx(sampleAt),dy=dFdy(sampleAt);
      dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
      vec3 original=textureGrad(pano,sampleAt,dx,dy).rgb;
      vec3 col=original*vec3(.96,1.18,1.20)+vec3(.044,.076,.087);
      float cloud=smoothstep(.24,.82,col.r)*smoothstep(.025,.2,d.y);
      col=mix(vec3(.78,.84,.86),col,smoothstep(-.04,.29,d.y));
      if(inFlight<.5) {
        float forward=max(0.,dot(d,vec3(-.458,.830,.315)));
        col+=vec3(.115,.092,.052)*pow(forward,13.);
        col=mix(vec3(.647,.715,.754),col,smoothstep(-.025,.145,d.y));
      }
      vec3 vapour=original;
      if(inFlight>1.5){
        // The dry-season sky retains detail right down to the horizon.
        // Compress the cloud bank towards the horizon without moving the sun.
        float y=asin(clamp(d.y,-1.,1.));
        float upper=cloudLatitude(y);
        vec3 air=textureGrad(pano,vec2(u,upper),vec2(dx.x,dFdx(upper)),vec2(dy.x,dFdy(upper))).rgb;
        // The second, distant bank is low and hangs behind the
        // nearer cloud tops. Use the sky's high-frequency silver edges
        // to distinguish illuminated vapour from the blue gaps.
        float silver=smoothstep(.195,.738,air.r);
        if(y<.314){
          float band=cloudLatitude(-.037+1.91*y);
          vec2 uv2=vec2(u*2.-.488-time*.000099,band);
          vec3 bank=textureGrad(pano,uv2,vec2(dx.x*2.,dx.y*2.),vec2(dy.x*2.,dy.y*2.)).rgb;
          float shines=smoothstep(.245,.613,bank.r-.16*(bank.b-bank.r));
          float cut=smoothstep(.072,.235,y);
          float haze=(1.-smoothstep(.146,.298,y))*smoothstep(.005,.097,y);
          float volume=shines*haze*(1.-smoothstep(.162,.492,air.r))*(.91-.25*cut);
          air=mix(air,bank*vec3(.979,1.018,1.046),volume);
          silver=smoothstep(.195,.738,air.r);
        }
        vapour=air;
        vec3 blue=air*vec3(.678,1.017,1.308)+vec3(.034,.057,.076);
        col=mix(blue,air*1.462+vec3(.034,.044,.065),silver);
        col=mix(vec3(.534,.672,.822),col,smoothstep(-.036,.156,d.y));
        col+=vec3(.21,.15,.07)*pow(max(0.,dot(normalize(sunDir),d)),17.);
      }
      if(dawn>.001){
        vec3 dayColour=col;
        vec3 sun=normalize(sunDir);
        float r=distance(sun,d);
        // Keep the water content of each cloud from the midday hemisphere.
        // The underside receives skylight and a thin, warmer rim from the
        // east or west. Keep the far bank cool away from the actual sun.
        float nearSun=exp(-1.34*r*r);
        float elevation=smoothstep(-.06,.335,d.y);
        float ceiling=smoothstep(.08,.791,d.y);
        float daylight=smoothstep(-.11,.058,sun.y);
        vec3 east=mix(vec3(.63,.306,.214),vec3(1.19,.542,.185),nearSun);
        vec3 west=mix(vec3(.469,.389,.437),vec3(.835,.485,.358),nearSun);
        vec3 pale=mix(west,east,.146+.827*nearSun);
        vec3 upper=mix(vec3(.294,.339,.478),vec3(.061,.16,.327),ceiling);
        vec3 air=mix(pale,upper,elevation);
        // Keep high-frequency silver linings and the shadow below them.
        float mass=smoothstep(.154,.604,vapour.r-.345*(vapour.b-vapour.r));
        float rim=smoothstep(.312,.917,vapour.r);
        vec3 overcast=mix(vec3(.178,.176,.244),vec3(.785,.573,.435),rim);
        overcast+=vec3(.556,.242,.076)*(.29+.71*rim)*nearSun;
        float billow=mass*smoothstep(-.018,.153,d.y);
        col=mix(air,overcast,billow*.847);
        col*=mix(vec3(.728,.579,.586),vec3(1.),daylight);
        // Apparent solar radius plus veiling glare from airborne dust.
        col+=vec3(.808,.37,.121)*exp(-4.68*r)+vec3(.929,.498,.167)*exp(-25.*r);
        float radius=.0061;
        float edge=max(.00047,.63*fwidth(r));
        float disk=1.-smoothstep(radius-edge,radius+edge,r);
        col=mix(col,vec3(1.34,1.25,1.07),disk);
        col=mix(dayColour,col,dawn);
      }
      if(night>.0001)col=nightSky(d,col,smoothstep(.148,.684,vapour.r-.31*(vapour.b-vapour.r)));
        if(rainAmount>.001){
          vec2 strata=d.xz/(.31+max(0.,d.y))*.013+time*vec2(.00022,.000074);
          vec2 broad=texture2D(airNoise,strata).rg-.5;
          vec2 haze=texture2D(airNoise,strata*2.7+broad*.008).rg-.5;
          float detail=texture2D(airNoise,strata*7.+haze*.004).r-.5;
          float high=smoothstep(.01,.58,d.y);
          vec3 grey=mix(vec3(.43,.48,.51),vec3(.096,.135,.18),high);
          float cloudLight=dot(col,vec3(.23,.68,.09));
          grey*=max(.43,1.+broad.x*.69+haze.y*.31+detail*.09);
          grey+=vec3(.125,.109,.095)*cloudLight;
          grey*=1.-.37*dawn;
          col=mix(col,grey*mix(1.,.046,night),rainAmount);
        }
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
      // Break up visible bands in dark gradients on an eight-bit display.
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      gl_FragColor.rgb+=(grain-.5)*night/255.;
    }`
  }));
  // Let opaque geometry reject hidden sky pixels before shading the stars.
  sphere.renderOrder=10;sphere.frustumCulled=false;scene.add(sphere);
  const surface=new T.MeshStandardMaterial({roughness:.93,normalMap:norm,normalScale:new T.Vector2(.79,.79)});
  surface.onBeforeCompile=s=>{
    s.uniforms.tarmac={value:scans.road};
    s.uniforms.laterite={value:scans.laterite};
    s.uniforms.ragged={value:scans.rut};
    s.uniforms.habitatMap={value:canopyMap()};
    Object.assign(s.uniforms,{night,inFlight,airTime:time,rainAmount,greenAmount});
    s.uniforms.apron={value:new T.Vector2(apron.x,apron.z)};
    s.uniforms.campAxis={value:new T.Vector2(Math.cos(apron.angle),Math.sin(apron.angle))};
    s.uniforms.endM={value:CAMP};
    s.uniforms.turnM={value:TURNOFF};
    s.vertexShader='attribute vec4 routeData; varying vec4 trackInfo; varying vec3 ground;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n ground = position; trackInfo = routeData;');
    s.fragmentShader=landSampling+granules+'uniform sampler2D tarmac; uniform vec2 apron,campAxis; uniform float endM,turnM,airTime,night,inFlight,rainAmount,greenAmount; varying vec4 trackInfo; varying vec3 ground;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      vec2 p=ground.xz;
      float z=p.y;
      float m=trackInfo.x;
      float side=trackInfo.z;
      float d=max(abs(side),trackInfo.y-1.35);
      vec3 gravel=fieldTexture(soilGrain,p*.25);
      float fleck=fieldTexture(soilGrain,p*.075+0.451).r-.48;
      float variation=fieldTexture(soilGrain,p*.0131).r-.48;
      float grain=gravel.r-.48;
      float noise=variation+.52*fleck+.28*grain;
      float sd=d+.605*noise+.094*sin(m*.711+.58*side)+.084*sin(m*.341-1.28*side);
      float fork=max(abs(p.x+4.1+max(0.,17.-z)*.64-4.4*smoothstep(16.,45.,z))-1.68,max(3.-z,z-47.));
      float deck=distance(p,apron)-9.75;
      float track=max(sd-1.941-.24*sin(m*.32)-.13*sin(m*.55)-1.9*(1.-smoothstep(20.,42.,m))*(1.-.724*smoothstep(19.,48.,-m))-2.4*smoothstep(endM-20.,endM,m),m-endM-9.);
      float verge=min(min(deck,fork),min(track,trackInfo.w-2.0))+noise*.87;
      float sgrass=smoothstep(-.481,.446,verge+.296*grain+.19*fleck);
      float ruts=abs(abs(side+.072*sin(m*.61)+.056*sin(m*.223))-.852);
      float fading=smoothstep(21.,45.,abs(m))*(1.-smoothstep(endM-18.,endM,m))*(1.-smoothstep(3.,5.,d));
      float tyre=(1.-smoothstep(.078,.395,ruts+.33*noise+.27*grain))*fading;
      float branchWear=abs(trackInfo.w-.9+.12*sin(p.x*1.14));
      tyre=max(tyre,(1.-smoothstep(.04,.51,branchWear+.3*noise))*smoothstep(1.5,3.1,d));
      float streak=(1.-smoothstep(.109,.507,d-.39*noise+.078*sin(m*1.736)))*fading;
      vec2 hills=texture2D(lowEddies,p*.00025).rg-.5;
      vec2 drift=texture2D(lowEddies,p*.00129+hills*.024).rg-.5;
      float blades=fieldTexture(soilGrain,p*.217+drift*.16).g-.68;
      float blades2=fieldTexture(soilGrain,mat2(.954,.29,-.29,.954)*p*.034+hills*.41).g-.68;
      vec2 clumps=texture2D(lowEddies,p*.00467+drift*.032).rg-.5;
      float meadowPatch=drift.x*1.2+.71*hills.g+.49*clumps.x+noise*1.78;
      float cloud=.96+.23*hills.x+.16*drift.g+.19*clumps.g;
      vec3 plain=mix(vec3(.235,.186,.061),vec3(.60,.38,.126),smoothstep(-.9,.61,meadowPatch));
      plain=mix(plain,vec3(.20,.156,.065),smoothstep(80.,370.,distance(p,cameraPosition.xz))*.47);
      plain=mix(plain,vec3(.16,.174,.055),.45*smoothstep(turnM,turnM+490.,m)*(1.-smoothstep(8.,22.,d)));
      plain*=cloud*max(.26,.76+grain*.49+variation*.35+blades*.96+blades2*.83+drift.g*.18);
      plain=mix(plain,vec3(.241,.224,.069),.48*smoothstep(.07,.49,hills.g+.48*drift.r+.61*variation));
      float woodland=gateHabitat(p+12.8*drift+hills*17.3)*smoothstep(6.,53.,d+trackInfo.w);
      plain=mix(plain,plain*mix(vec3(.31,1.01,.64),vec3(.52,1.11,.95),smoothstep(-.56,.54,drift.x+.45*hills.g)),greenAmount);
      plain=mix(plain,vec3(.087,.092,.029)*(.98+grain+.63*drift.g),woodland*.85);
      plain=fromAbove(plain,p,drift,clumps,woodland,greenAmount);
      vec3 dirt=mix(vec3(.372,.18,.087),vec3(.601,.338,.191),tyre);
      float gully=max(0.,1.-smoothstep(.015,.087,abs(ruts-.33)+grain*.083));
      float weedy=smoothstep(-.245,.127,.021+.64*drift.r+variation+.74*grain+.145*sin(m*.649))*streak;
      dirt=mix(dirt,vec3(.369,.286,.133)*(.998+blades*1.87+1.34*fleck),weedy*.884);
      float scuff=texture2D(soilGrain,p*.78+vec2(.28,.46)).r-.48;
      dirt*=max(.25,1.12+scuff*.86+grain*1.94+fleck*.62+variation*.44-.154*gully*fading);
      float depthRoad=distance(p,cameraPosition.xz);
      float axle=side+.072*sin(m*.61)+.056*sin(m*.223);
      vec3 bed=trackColour(p,m,axle,noise,drift.g,depthRoad);
      float onLane=(1.-smoothstep(1.599,2.328,d+.484*noise))*fading*(1.-.516*weedy);
      dirt=mix(dirt,bed,onLane*.919)*(.979+.042*tyre+.247*grain+.014*weedy);
      dirt=hardpack(dirt,p,tyre,variation,depthRoad);
      vec3 col=mix(dirt,plain,sgrass);
      if(max(abs(p.x),abs(p.y))<33.){
        vec4 paving=gateDrive(tarmac,soilGrain,p,dirt,hills,drift,clumps,variation,grain,fleck,noise,depthRoad);
        col=mix(col,paving.rgb,paving.a);
      }
      col*=1.-.041*exp(-12.*ruts*ruts)*fading;
      vec2 local=mat2(campAxis.x,campAxis.y,-campAxis.y,campAxis.x)*(p-apron);
      vec2 edge=abs(local-vec2(5.,-55.))-vec2(53.,49.);
      float garden=1.-smoothstep(0.,6.,max(edge.x,edge.y)+.55*noise);
      vec3 turf=mix(vec3(.051,.074,.014),vec3(.173,.209,.056),smoothstep(-.6,.5,meadowPatch));
      col=mix(col,turf*(.82+.61*grain+.44*scuff+variation*.5)*cloud,garden);
      if(inFlight<.5){
        vec2 light=texture2D(lowEddies,p*.000175+airTime*vec2(.00016,-.00009)).rg;
        float penumbra=smoothstep(.28,.77,.73*light.r+.27*light.g);
        col*=mix(vec3(.828,.875,.935),vec3(1.044,1.022,.991),penumbra);
        col=mix(col,col*vec3(.83,.89,.96),night);
      }
      if(rainAmount>.001){
        // Reflected sky in the shallow depressions at the drop-off.
        float openness=smoothstep(-7.,-4.8,local.y);
        float thinFilm=rainAmount*smoothstep(.22,.44,.39-variation*.65-fleck*.41);
        float sheen=pow(1.-clamp(normalize(cameraPosition-ground).y,0.,1.),2.);
        float exposed=mix(.3,1.,max(openness,step(10.,abs(local.x))));
        col*=1.-exposed*rainAmount*(.19+.27*thinFilm);
        col=mix(col,vec3(.29,.31,.34),exposed*thinFilm*sheen*.31*(1.-.93*night)*(1.-.84*garden));
      }
      diffuseColor.rgb*=col;
    `);
    tuftShade(s,greenAmount,'ground.xz');
    contactSoil(s,'ground.xz');
    groundFinish(s,soil,scans);
    fieldAir(s,sphere.material.uniforms);
    portalLight(s,true);
  };
  let updateTiles;
  const ready=terrainReady.then(rows=>{updateTiles=terrain(scene,surface,rows)});
  const tuftAt=(x,z)=>{
    const q=nearest(x,z);
    if(q.dist>2.21||q.s<31||q.s>CAMP-25||q.branch<2.48)return;
    const m=q.s;
    const offset=q.side+.072*Math.sin(m*.61)+.056*Math.sin(m*.223);
    return {height:()=>incised(x,z,q),offset,along:m,extent:smooth(31,44,m)};
  };
  tuftAt.crosses=(x,z)=>nearest(x,z).dist<15;
  const stubble=roadTufts(scene,tuftAt,{greenAmount});
  const rand=rng(855),dummy=new T.Object3D(),pebbles=[];
  const [pebble,stoneMat]=roadStone();
  for(let start=-32;start<CAMP;start+=64){
    const stones=new T.InstancedMesh(pebble,stoneMat,1930);
    stones.name='Roadside gravel';
    for(let j=0;j<stones.count;j++){
      const m=start+rand()*64;
      let off=(rand()-.5)*6.1;
      if(j%3===0)off=Math.sign(off)*(.962+.623*rand()**2)-.072*Math.sin(m*.61)-.056*Math.sin(m*.223);
      const {x,y,z}=along(m,off);
      const rib=Math.abs(Math.abs(off+.072*Math.sin(m*.61)+.056*Math.sin(m*.223))-.852);
      const sz=(.016+Math.pow(rand(),2.37)*.076)*(Math.abs(m)<19?.29:.37+.764*smooth(.027,.276,rib));
      dummy.position.set(x,y+wheelRelief(m,off)+sz*.052,z);dummy.scale.set(sz,sz*.395,sz*.74);
      dummy.rotation.set(rand()*.3,rand()*7,rand()*.43);dummy.updateMatrix();stones.setMatrixAt(j,dummy.matrix);
      stones.setColorAt(j,new T.Color([0xb69074,0x967562,0xdfbe94,0x664c3b,0x926955,0x644d3d,0xc0a782][j%7]));
    }
    stones.layers.set(fineLayer);stones.receiveShadow=true;scene.add(stones);
    pebbles.push({stones,...along(start+32)});
  }
  return Object.assign((t,airborne,x,y,z,evening=0,nightfall=0)=>{
    time.value=t;dawn.value=airborne?1:evening;sphere.position.set(x,y,z);
    night.value=airborne?0:sat(nightfall);inFlight.value=2;
    updateTiles(x,z);stubble(x,z,airborne);
    for(const b of pebbles)b.stones.visible=!airborne&&Math.hypot(x-b.x,z-b.z)<97;
  },{sky,soil,norm,sphere,greenAmount,rainAmount,ready});
}

export function addGrass(scene,clearance,climate){
  const time={value:0},map=veldMap(rng);
  const drift=tussocks(scene,time,climate,(x,z)=>{
    const q=nearest(x,z);
    const d=margin(x,z,q);
    if(d<.616||clearance?.(x,z)<.72)return;
    return {y:height(x,z,q),h:smooth(.27,1.37,d)*1.183,green:+(q.s<16||q.s>TURNOFF)};
  });
  const tips=seedHeads(scene,time,(x,z)=>{
    const q=nearest(x,z),d=margin(x,z,q);
    if(d<.158||q.dist>37)return;
    const lean=.92+.17*Math.sin(x*.713+z*.23)+.112*Math.cos(x*.334-z*.147);
    const h=smooth(.075,.953,d)*(clearance?.(x,z)??1)*lean*(q.s>TURNOFF?1.28:1.224+.216*(1-smooth(2.4,9,d)));
    return {h,y:height(x,z,q),green:q.s<16||q.s>TURNOFF};
  },climate);
  const mat=new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.09,alphaToCoverage:true,vertexColors:true});
  mat.onBeforeCompile=s=>{
    s.uniforms.windTime=time;
    s.uniforms.greenTips=climate.greenAmount;
    s.fragmentShader='uniform float greenTips;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      diffuseColor.rgb*=mix(vec3(1.),vec3(.408,1.028,.633),greenTips);
    `);
    s.vertexShader='attribute float bladeHeight,stem; uniform float windTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec2 root=position.xz;
    float distanceFade=smoothstep(30.,62.,distance(cameraPosition,position))*(1.-studyArea);
    transformed.y-=stem*distanceFade*bladeHeight;
    float wind=windLean(windPhase(root,windTime));
    float shake=sin(root.x*3.8+windTime*3.+root.y*1.87);
    transformed.xz+=stem*(1.-distanceFade)*(1.-.8*crush.g)*bladeHeight*(downwind*wind+vec2(.021,.038)*shake);
    `);
    coverMap(s);
    contactGrass(s,time);
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal *= faceDirection;');
  };
  // Four vertices per card, at most two cards per root. Reuse one
  // scratch tile and upload a single tightly packed vertex buffer.
  const roots=1030,stride=13;
  const data=new Float32Array(roots*8*stride);
  const elements=new Uint16Array(roots*12);
  for(let k=0;k<roots*2;k++){
    const v=k*4;
    elements.set([v,v+1,v+2,v+2,v+3,v],6*k);
  }
  const colour=new T.Color();
  function plant(xi,zi){
    const rand=rng(2739+xi*7639+zi*432167);
    let offset=0;
    const emit=(x,y,z,w,h,a,ti,f)=>{
      const c=Math.cos(a),s=Math.sin(a),dx=w*c*.5,dz=w*s*.5;
      const bend=.068+h*.48*(rand()-.5);
      const u=(ti%4)*.25+.0007,v=.5*Math.floor(ti*.25)+.002;
      for(let k=0;k<4;k++){
        const right=k===1||k===2,tip=k>=2,light=tip?1.08:.761;
        data[offset++]=(right?x+dx:x-dx)+(tip?bend:0);
        data[offset++]=tip?y+h:y;
        data[offset++]=right?z+dz:z-dz;
        data[offset++]=.10*c;
        data[offset++]=1;
        data[offset++]=.14*s;
        data[offset++]=f.r*light;
        data[offset++]=f.g*light;
        data[offset++]=f.b*light;
        data[offset++]=right?u+.248:u;
        data[offset++]=tip?v+.496:v;
        data[offset++]=h;
        data[offset++]=+tip;
      }
    };
    for(let i=0;i<roots;i++){
      const x=xi+rand()*16,z=zi+rand()*16,q=nearest(x,z),d=margin(x,z,q);
      if(d<-.4)continue;
      const dist=q.dist;
      const patch=Math.sin(x*.32+z*.2)+.5*Math.sin(z*1.5-x*.75)+.45*Math.sin(.65*x-z*.67);
      const seed=rand();
      if((dist>22&&seed<.52)||(patch<-.91&&seed<.36))continue;
      // Leave the blanket and footpath free of blades without disturbing
      // the seed sequence or regenerating tiles when a visitor sits down.
      const tuft=(.15+.85*smooth(-.41,.74,d))*(clearance?.(x,z)??1);
      // Taper the far edges of the near grass field from above.
      const edge=92-Math.min(dist,q.branch);
      const fading=.75+.17*Math.sin(x*.22+z*.27+patch)+.13*Math.sin(.85*x-z*.36);
      const h=(.571+rand()*.584+patch*.112)*tuft*smooth(-2,13,edge)*fading;
      const w=(.692+rand()*.676)*(dist>19?1.32:1)*(.43+.57*Math.min(1,tuft*1.41));
      const a=rand()*3.14, type=Math.floor(rand()*8);
      const f=colour.setRGB(1.029,.917,.871).multiplyScalar(.643+rand()*.344+patch*.086);
      if(patch<-.34){f.r*=.781;f.g*=.937;f.b*=.651}
      if(q.s<15 || q.s>TURNOFF){f.r*=.685;f.g*=.876;f.b*=.712}
      let y=height(x,z,q)-.039;
      emit(x,y,z,w,h,a,type,f);
      if(dist<18)emit(x,y,z,w*.89,h*.89,a+1.57,(type+5)%8,f);
    }
    if(!offset)return null;
    const geom=new T.BufferGeometry();
    const vertices=new T.InterleavedBuffer(data.slice(0,offset),stride);
    for(const [name,width,start] of [['position',3,0],['normal',3,3],['color',3,6],['uv',2,9],['bladeHeight',1,11],['stem',1,12]]){
      geom.setAttribute(name,new T.InterleavedBufferAttribute(vertices,width,start));
    }
    geom.setIndex(new T.BufferAttribute(elements.slice(0,vertices.count*1.5),1));
    geom.computeBoundingSphere();
    const mesh=new T.Mesh(geom,mat);mesh.layers.set(landLayer);mesh.receiveShadow=true;return mesh;
  }
  let fromX,fromZ,extraX,extraZ;
  const tiles=new Map(),prepared=new Map();
  function update(t,x,z){
    time.value=t;
    drift(x,z);tips(x,z);
    const cx=Math.floor(x/16),cz=Math.floor(z/16);
    const watching=closePatch.strength>.012;
    const u=watching?Math.floor(closePatch.x/16):null,v=watching?Math.floor(closePatch.z/16):null;
    if(cx===fromX&&cz===fromZ&&u===extraX&&v===extraZ)return;
    fromX=cx;fromZ=cz;extraX=u;extraZ=v;
    const used=new Set();
    const request=(a,b,n)=>{
      for(let i=a-n;i<=a+n;i++)for(let j=b-n;j<=b+n;j++){
        const k=i*10000+j;
        used.add(k);
        if(tiles.has(k))continue;
        const mesh=prepared.has(k)?prepared.get(k):plant(i*16,j*16);
        prepared.delete(k);
        if(mesh)scene.add(mesh);
        tiles.set(k,mesh);
      }
    };
    request(cx,cz,4);
    if(watching)request(u,v,2);
    for(const [k,m] of tiles)if(!used.has(k)){
      if(m){scene.remove(m);m.geometry.dispose()}
      tiles.delete(k);
    }
  }
  // Only one landing is pending. Keep one extra ring for nearby turns
  // but never let a long drive retain every patch it has passed.
  function* ahead(x,z){
    const a=Math.floor(x/16),b=Math.floor(z/16);
    for(let r=0;r<=4;r++)for(let i=a-r;i<=a+r;i++)for(let j=b-r;j<=b+r;j++){
      if(Math.max(Math.abs(i-a),Math.abs(j-b))!==r)continue;
      const k=i*10000+j;
      if(tiles.has(k)||prepared.has(k))continue;
      prepared.set(k,plant(16*i,16*j));
      if(prepared.size>100)prepared.delete(prepared.keys().next().value);
      yield;
    }
    yield* drift.ahead(x,z);
    yield* tips.ahead(x,z);
  }
  let upcoming,targetX,targetZ;
  update.ahead=destination=>{
    if(destination==null)return;
    const {x,z}=typeof destination==='number'?along(destination):destination;
    const a=Math.floor(x/16),b=Math.floor(z/16);
    if(a!==targetX||b!==targetZ){
      targetX=a;targetZ=b;upcoming=ahead(x,z);
    }
    if(!upcoming)return;
    const until=performance.now()+2;
    do{
      if(upcoming.next().done){upcoming=null;break}
    }while(performance.now()<until);
  };
  return update;
}
