import GroomWorker from './groom-worker.js?worker&inline';
import {groomInBackground} from './short-fur.js';
import BrushWorker from './brush-worker.js?worker&inline';
import {coverSnapshot} from './worldcover.js';
import {inBackground} from './in-background.js';
import {routePlants} from './flora.js';
import {passengerView} from './view-layers.js';
import {groundContact} from './underfoot.js';
import {projectWildlife} from './sightings.js';
import * as T from 'three';
import {entryAngle,gateMinute} from './entry.js';
import {nightMap,apparent} from './night-sky.js';
import {weather} from './conditions.js';
import {drop} from './forecourt.js';
import {campWeather} from './regional-weather.js';
import {rideMotion,frameRoad,lookBack,frameRanger,levelEyes} from './ride.js';
import {makeFlight} from './flight.js';
import {valleyMinute} from './wind.js';
import {makeJeep} from './vehicle.js';
import {makeLand,addGrass,smooth} from './land.js';
import {yieldToBrowser} from './scene-loading.js';
import {addPlaces} from './places.js';
import {campCamera} from './optics.js';
import {setupDisplay} from './display.js';
import {woodline} from './woodland.js';
import {arrivalSkyline} from './skyline.js';
import {loadRelief} from './reserve.js';
import {loadSurfaces} from './surfaces.js';
import {createCast} from './cast.js';
import {createPicnic} from './picnic.js';
import {addFlora} from './flora.js';
import {trafficLayer} from './herds.js';
import {grasslandMigration} from './migration-ground.js';
import {titleCrossing,crossingTime} from './title-crossing.js';
import {addWildlife} from './wildlife.js';

import {along,nearest,height,journey,CAMP,HERD} from './route.js';

groomInBackground(GroomWorker);

export async function build(canvas,progress=()=>{},seed=0,prepareOpening=true) {
  const small=matchMedia('(pointer:coarse)').matches&&innerWidth<1100;
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
  renderer.toneMapping=T.NeutralToneMapping;
  renderer.toneMappingExposure=1.13;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const optics=campCamera(renderer,small);
  const scene=new T.Scene();
  scene.background=new T.Color(0xc6d9e9);
  scene.fog=new T.FogExp2(0x8ca9d3,.000787);
  const camera=passengerView(new T.PerspectiveCamera(56,2,.056,15400));
  const hemi=new T.HemisphereLight(0xd5e6ff,0xe8c7a1,1.65);
  const key=new T.DirectionalLight(0xfff1de,2.88);
  scene.add(hemi,key,key.target);
  key.castShadow=true;
  key.shadow.mapSize.setScalar(small?1024:2048);
  Object.assign(key.shadow.camera,{left:-26,right:26,top:24,bottom:-24,near:2,far:119});
  key.shadow.normalBias=.021;
  key.shadow.bias=-.00013;
  key.shadow.radius=1.25;
  // Start the panorama and ground textures in parallel with cast and land
  // data. Update the opening only as each layer has actually loaded.
  const route={height,along,nearest,length:CAMP};
  let plants;
  const [sky,cast]=await Promise.all([makeLand(scene,renderer),createCast(),
    loadRelief().then(()=>{
      progress('Following the roads to camp');
      plants=inBackground(BrushWorker,()=>routePlants(route),coverSnapshot());
    }),loadSurfaces()]);
  progress('Preparing the jeep and camp');
  await new Promise(resolve=>requestAnimationFrame(resolve));
  const farLight=arrivalSkyline(scene,sky,small);
  const ridgeTrees=woodline(scene,sky,small);
  const {jeep,reflection}=makeJeep(scene,renderer,small,sky.sky,true);
  jeep.add(camera);
  const company=cast.vehicle(jeep);
  const gateKeeper=cast.gate(scene);
  // Launch eastbound across the bend towards the rising sun. The
  // envelope, basket and camera share this frame above the surveyed land.
  const meadow=along(780,18),air=new T.Group();
  air.rotation.y=1.704;
  air.position.set(meadow.x,meadow.y,meadow.z);
  air.updateMatrixWorld();
  scene.add(air);
  let flight,above=false;
  function setDaylight(airborne){
    above=airborne;
    if(!flight)flight=makeFlight(air,height,sky.sphere.material.uniforms,cast);
    flight.setVisible(above);
    jeep.visible=!above;
    (above?flight.basket:jeep).add(camera);
    key.color.setHex(above?0xffb364:0xfff1de);
    key.intensity=above?5.98:2.88;
    hemi.color.setHex(above?0xb0c3e0:0xd5e6ff);
    hemi.intensity=above?1.17:1.65;
    scene.fog.color.setHex(above?0xe6b78a:0x8ca9d3);
    scene.fog.density=above?.00139:.000787;
    const size=above?134:26,h=above?49:24;
    Object.assign(key.shadow.camera,{left:-size,right:size,top:h,bottom:-h,far:above?476:119});
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.normalBias=above?.042:.021;
  }
  await yieldToBrowser();
  const end=along(CAMP),places=await addPlaces(scene,end,cast);
  places.hearth.volume=!!optics;
  const shower=campWeather(scene,sky,small,end);
  const visitor=new T.Group();
  visitor.position.set(end.x,end.y,end.z);
  visitor.rotation.y=end.angle;
  scene.add(visitor);
  const gold=new T.Color(0xffad68),sunlight=key.color.clone(),blueSky=hemi.color.clone(),twilight=new T.Color(0xffccb0);
  const earth=hemi.groundColor.clone(),duskEarth=new T.Color(0xcb9475),darkEarth=new T.Color(0x82728b);
  const moon=new T.Color(0xa9caff),midnight=new T.Color(0x8faaf2);
  const apricot=new T.Color(0xffc17c),pale=new T.Color(0xbbd3ef),dawnHaze=new T.Color(0xf6d8ba);
  const up=new T.Vector3(0,1,0),arc=new T.Vector3(),campNorth=end.angle-drop.angle;
  let campHour=14;
  const haze=scene.fog.color.clone(),afterglow=new T.Color(0xf2c49b),darkHorizon=new T.Color(0x243854);
  const nightMapAt=nightMap(scene,sky.sphere);
  const moonlight=new T.Vector3();
  let evening=0,night=0,morning=0,lastTime=0,atWindow=0;
  await sky.ready;
  // Precompile both lighting setups only when the arrival sequence
  // will need them. A direct link prepares its own regional materials.
  const ahead=prepareOpening&&optics&&renderer.extensions.has('KHR_parallel_shader_compile');
  if(ahead)optics.prepare(scene,camera);
  progress('Finding the animals');
  await yieldToBrowser();
  const stop=createPicnic(scene,cast);
  const grass=addGrass(scene,stop.clearance,sky);
  await yieldToBrowser();
  const wildlife=addWildlife(scene,route,seed);
  const crossing=titleCrossing(scene);
  const hoofprints=grasslandMigration(scene,seed,sky.sphere.material.uniforms);
  // The original road is a single track. Other parties stop off the verge
  // near sightings, leaving the centre clear for the transfer.
  const parties=new T.Group();scene.add(parties);
  const updateParties=trafficLayer(parties,{...route,traffic:[319,754,1294,1838].map(s=>({s,velocity:0}))},cast.convoy(parties));
  progress('Looking out through the gate');
  const display=setupDisplay(renderer,small,optics);
  let aspect;
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    aspect=w/h;
    camera.aspect=aspect;
    display.resize(w,h);
  }
  resize();
  window.addEventListener('resize',resize);
  const flora=addFlora(scene,route,sky.sphere.material.uniforms,await plants);
  plants=null;
  if(ahead){
    // On a drive the lamps in camp are outside the camera's scene.
    // Start linking the daylight materials before the night view draws.
    scene.remove(places.grounds);
    optics.prepare(scene,camera);
    scene.add(places.grounds);
  }
  const suspension=rideMotion();
  const point=new T.Vector3();
  const receptionFocus={local:new T.Vector3(),weight:0,lean:0};
  function render(t,sec,yaw,pitch,zoom,drive,lens=0,flightTime=null,level=24,walk=null,picnic=false,wind=null,crossingAge=null) {
    const sunset=crossingAge!==null;
    if((flightTime!==null)!==above){
      setDaylight(flightTime!==null);
      hemi.groundColor.copy(earth);
      evening=night=morning=0;
    }
    const dt=Math.max(0,Math.min(.25,t-lastTime));lastTime=t;
    if(!above){
      const seat=walk?visitor:picnic?stop.root:jeep;
      if(camera.parent!==seat)seat.add(camera);
      jeep.visible=!walk&&!picnic;
      // Sunset remains active while the stars come out. Ease both channels
      // independently, then settle exactly to stop small shadow-map shifts.
      const fade=(value,on,rate)=>{
        const target=Number(on)||0;
        const next=target+(value-target)*Math.exp(-rate*dt);
        return !walk?0:Math.abs(next-target)<.001?target:next;
      };
      if(walk?.justReturned){night=evening=1;walk.justReturned=false}
      // Use the same solar arc as the jeep, rotated from the mapped
      // drive into the local garden. Control lamps with the fading light.
      const hour=walk?(walk.minute??840)/60:14;
      campHour=!walk||Math.abs(campHour-hour)>3.5?hour:campHour+(hour-campHour)*(1-Math.exp(-8*dt));
      evening=fade(evening,walk?smooth(14.36,17.99,campHour):0,2.7);
      night=fade(night,walk?.night,walk?.night?1.02:2.7);
      if(walk?.justWoke){night=evening=0;morning=1;walk.justWoke=false}
      morning=fade(morning,walk?1-smooth(6.23,9.81,campHour):0,2.7);
      const cool=smooth(.03,.75,night);
      key.color.copy(sunlight).lerp(gold,evening).lerp(moon,cool);
      hemi.color.copy(blueSky).lerp(twilight,evening).lerp(midnight,cool);
      hemi.groundColor.copy(earth).lerp(duskEarth,evening).lerp(darkEarth,cool);
      hemi.intensity=T.MathUtils.lerp(1.65-1.03*evening,.36,cool);
      key.intensity=(3.57-.19*evening)*(1-smooth(0,.46,night))+.69*smooth(.25,.9,night);
      scene.fog.color.copy(haze).lerp(afterglow,evening).lerp(darkHorizon,cool);
      scene.fog.density=.000787+.00157*evening+.0039*cool;
      if(morning>.001){
        key.color.lerp(apricot,morning);
        key.intensity+=.63*morning;
        hemi.intensity-=.62*morning;
        hemi.color.lerp(pale,morning);
        scene.fog.color.lerp(dawnHaze,morning);
        scene.fog.density+=.0024*morning;
      }
      if(sunset){
        key.color.setHex(0xffbd75);
        key.intensity=4.85;
        hemi.color.setHex(0xd6daed);
        hemi.groundColor.setHex(0xf2bf94);
        hemi.intensity=1.26;
        scene.fog.color.setHex(0xf4c18d);
        scene.fog.density=.00265;
      }
      if(picnic){
        scene.fog.color.setHex(0xa5b8d3);
        scene.fog.density=.00196;
      }
    }
    const {metres:s,speed}=journey(sec),remaining=CAMP-s;
    const {x,y,z,angle,grade}=along(s);
    const motion=suspension(t,s,drive?speed:0,angle,above||walk||picnic?0:1-lens);
    gateKeeper(t,s,dt,x,z);
    jeep.position.set(x,y+motion.lift,z);
    jeep.rotation.set(grade+motion.nod,angle,motion.roll,'YXZ');
    const seated=(1-smooth(0,.85,lens))*smooth(.79,1.65,aspect);
    const approach=1-smooth(-17,3,s);
    const side=Math.atan2(Math.sin(yaw),Math.cos(yaw));
    const forward=Math.cos(yaw),rear=1-smooth(-.823,.163,forward);
    camera.position.set(-.367+.036*seated+side*.043*(1-rear)+motion.sway,1.792+motion.seat+lens*.308-.082*approach*seated,-.107-lens*1.113-motion.lean+.023*seated);
    if(!walk&&!above&&!picnic){
      camera.position.z+=rear*lens*1.113*(1-forward);
      camera.position.x+=rear*lens*.97*Math.sin(yaw);
      lookBack(camera.position,yaw,lens);
    }
    if(!walk&&!above&&!picnic&&!document.body.hasAttribute('data-talking'))frameRoad(camera.position,aspect,yaw,pitch,lens);
    // Rest the forward gaze a few degrees left of the centre line as
    // the road bends. A deliberate pan or the field glasses take over.
    const view=(1-smooth(.06,.69,lens))*smooth(6,34,s)*(1-smooth(42,78,s))*(1-smooth(.12,.86,Math.abs(yaw)));
    // In portrait the two outer animals cease to fit at the same time.
    // Look just past the verge toward the taller animal as we draw level.
    // A manual look, the glasses and non-arrival scenes remain independent.
    const glance=(1-smooth(.49,1.043,aspect))*smooth(31.9,42.1,s)*(1-smooth(56,73,s))
      *(.262+.258*smooth(37,53,s))*(1-smooth(.038,.853,lens))*(1-smooth(.13,1.31,Math.abs(yaw)));
    const bias=glance+(-.091+.23*smooth(1.67,.8,aspect))*(1-smooth(-23,-2,s))+.039*smooth(22,0,remaining)+(.083-.168*smooth(.57,1.48,aspect))*view;
    const elev=(.035-.008*seated)*(1-smooth(-23,0,s))+.126*smooth(18,0,remaining)-.062*smooth(-8,15,s)*(1-smooth(22,0,remaining));
    camera.rotation.set(pitch+elev-.39*motion.nod,-yaw-bias,-.43*motion.roll,'YXZ');
    const lean= !walk&&!above&&document.body.dataset.talking==='ranger'?1:0;
    atWindow+=(lean-atWindow)*(1-Math.exp(-6.28*dt));
    camera.fov=T.MathUtils.clamp(56-(3.825+.906*approach)*seated+Math.max(0,1.55-aspect)*26,48,82+view*4.6)-23*atWindow;
    frameRanger(camera,aspect,atWindow,bias);
    if(!walk&&!above&&!picnic)levelEyes(camera,grade,lens);
    stop.update(t,s,picnic,above,lens,yaw);
    if(picnic&&!walk&&!above)stop.view(camera,yaw,pitch,aspect,lens);
    camera.userData.reception=null;
    if(walk){
      camera.position.set(walk.x,walk.y,walk.z);
      camera.rotation.set(walk.pitch,-walk.yaw,0,'YXZ');
      const reception=(1-smooth(.29,2.73,Math.hypot(walk.x-1.16,walk.z+12.78)))*
        smooth(.51,.97,Math.sin(walk.yaw));
      if(reception>.001&&!walk.speaker&&lens<.03){
        const lean=walk.handover?.lean??0;
        const mark=receptionFocus.local.set(2.822,1.674,-13.04);
        if(lean)mark.lerp(walk.handover.pos,lean);
        receptionFocus.weight=reception;
        receptionFocus.lean=lean;
        camera.userData.reception=receptionFocus;
      }
      camera.fov=walk.speaker?(walk.speaker==='driver'?19:38)+Math.max(0,1.25-aspect)*13:64+Math.max(0,1.45-aspect)*17-(14.1-4.6*(walk.handover?.lean??0))*reception;
      if(walk.handover?.lean){
        camera.position.x+=.14*walk.handover.lean;
        camera.fov-=11.5*walk.handover.lean;
      }
      visitor.updateMatrixWorld();
    }
    camera.zoom=zoom;
    camera.updateProjectionMatrix();
    jeep.updateMatrixWorld();
    const eye=above?flight.basket:walk||picnic?camera:jeep;
    if(above){
      flight.update(flightTime,level,yaw,pitch,camera,wind,lens);
      key.target.position.copy(flight.basket.position);
      key.target.position.y-=level;
      key.target.position.z-=54;
      key.target.position.applyMatrix4(air.matrixWorld);
      apparent('Sun',valleyMinute(flightTime)/60,weather.green,arc).applyAxisAngle(up,-entryAngle);
      key.position.copy(arc).setLength(234).add(key.target.position);
    }else if(walk||picnic){
      camera.getWorldDirection(temp);
      key.target.position.copy(camera.getWorldPosition(point)).addScaledVector(temp,5);
      if(walk){
        apparent('Sun',campHour,weather.green,arc).applyAxisAngle(up,campNorth);
        apparent('Moon',campHour,weather.green,moonlight).applyAxisAngle(up,campNorth);
        moonlight.y=Math.max(.31,moonlight.y);moonlight.normalize();
        key.position.copy(arc).lerp(moonlight,smooth(.19,.64,night));
        key.intensity*=(1-night)*smooth(-.055,.059,arc.y)+night;
      }else apparent('Sun',12.25,weather.green,key.position).applyAxisAngle(up,-entryAngle);
      key.position.setLength(69).add(key.target.position);
    }else{
      const f=along(s+8);
      key.target.position.set(f.x,f.y,f.z);
      if(sunset)key.position.set(-.58,.154,-1).applyAxisAngle(up,angle);
      else apparent('Sun',gateMinute/60,weather.green,key.position).applyAxisAngle(up,-entryAngle);
      key.position.setLength(72).add(key.target.position);
    }
    eye.getWorldPosition(temp);
    sky.greenAmount.value=+weather.green;
    shower(walk,t,dt,key,hemi,night);
    sky(t,above,temp.x,temp.y,temp.z,sunset?.94:Math.max(evening,.84*morning),night);
    nightMapAt(campHour,campNorth);
    if(walk||above)sky.sphere.material.uniforms.sunDir.value.copy(arc);
    else sky.sphere.material.uniforms.sunDir.value.subVectors(key.position,key.target.position).normalize();
    farLight();ridgeTrees(temp.x,temp.z,camera);flora.update(t,temp.x,temp.z);grass(t,temp.x,temp.z);
    places(t,s,remaining,above,walk,evening,night);
    parties.visible=!above&&!walk;
    if(parties.visible)updateParties(t,s,!picnic&&drive?speed:0);
    wildlife.update(t,above?HERD:s,temp.x,temp.z);
    crossing(crossingAge,wildlife.targets);
    hoofprints(camera,wildlife.targets,height);
    groundContact(camera,wildlife.targets,!above&&!walk&&!picnic?key:null,zoom,lens);
    if(!above&&!walk&&!picnic&&lens<.85){
      const curve=along(Math.min(CAMP,s+2.75)).angle-angle;
      const steer=Math.atan2(Math.sin(curve),Math.cos(curve));
      const turn=company(t,motion,lens,false,steer,drive?speed:0,night,0,-camera.rotation.y,camera.rotation.x);
      reflection(camera,t,steer,turn,night,0,0,drive?speed:0);
    }
    const subjects=walk?walk.nest?.targets??walk.flock?.targets??[]:picnic?[...wildlife.targets,stop.bird.target]:wildlife.targets;
    let stats;
    if(optics)stats=optics(scene,camera,night,walk?0:1,t,motion.shutter,subjects,walk&&places.hearth);
    else {renderer.render(scene,camera);stats=renderer.info.render}
    canvas.dataset.triangles=stats.triangles;
    canvas.dataset.draws=stats.calls;
    canvas.dataset.metre=s.toFixed(2);
    if(!walk&&!above&&!picnic&&s<5)return [];
    return projectWildlife(subjects,camera,t,optics,above);
  }
  const temp=new T.Vector3();
  function sightlines(){
    // Read the current animated bodies in the jeep's own coordinates.
    // Looking through the binoculars moves the eye forward of the glass.
    const stops=[],known=new Set();
    for(const {species,object} of wildlife.targets){
      // Heads are useful for spotting a close-up photo, but following one
      // with the field glasses would lose the rest of a moving animal.
      if(object.isBone||object.userData.focusPoint||known.has(object))continue;
      known.add(object);
      jeep.worldToLocal(object.getWorldPosition(temp));
      const x=temp.x+.367,y=temp.y-2.10+(species==='Giraffe'?.22:0),z=-1.22-temp.z;
      const range=Math.hypot(x,z),yaw=Math.atan2(x,z);
      if(range<3||range>81||Math.abs(yaw)>1.43)continue;
      const pitch=Math.atan2(y,range);
      if(Math.abs(pitch)>.56)continue;
      stops.push({species,object,range,yaw,pitch});
    }
    return stops.sort((a,b)=>a.range-b.range);
  }
  // Use the rendered seats for the journal so lift, zoom and head sway
  // cannot add phantom kilometres to a route.
  function station(){
    if(above){flight.basket.getWorldPosition(temp);return temp}
    return jeep.position;
  }
  function sunsetDrive(t,age){
    // Turn gently with the leading animal. Leave the left third free for
    // the title on wide screens, and lift the subject above it on phones.
    const phone=1-smooth(.55,1.32,aspect);
    // Open mid-stride on desktop so the full adult fits a 16:10 card.
    // Keep the original mark on a phone, where the calf is already in shot.
    age+=1.94*(1-phone);
    const yaw=T.MathUtils.lerp(-.205-.026*age,.12-.076*age,phone);
    // A detour from camp must not reset the dusk or night adaptation.
    const saved={campHour,evening,night,morning,lastTime,atWindow};
    const view=render(t,crossingTime,yaw,.044-.22*phone,1,0,0,null,24,null,false,null,age);
    ({campHour,evening,night,morning,lastTime,atWindow}=saved);
    return view;
  }
  return {render,sunsetDrive,prepareRoad:grass.ahead,camera,seed,campNorth,station,sightlines,renderer,sky,cast,small,stop,optics,lower:display.lower,adapt:display.adapt,scene,flora,places};
}
