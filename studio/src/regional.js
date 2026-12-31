import {passengerView} from './view-layers.js';
import {yieldToBrowser} from './scene-loading.js';
import {groundContact,closePatch} from './underfoot.js';
import {projectWildlife} from './sightings.js';
import * as T from 'three';
import {apparent} from './night-sky.js';
import {weather} from './conditions.js';
import {sekenani} from './checkpoint-scene.js';
import {buildParked} from './parked.js';
import {workshop,kit} from './places.js';
import {makeFlight} from './flight.js';
import {lunchCamera} from './figs.js';
import {marketCamera} from './market.js';
import {makeJeep} from './vehicle.js';
import {buildGround} from './regional-ground.js';
import {buildBush} from './bush.js';
import {grasslandMigration} from './migration-ground.js';
import {buildHerds,trafficPosition} from './herds.js';
import {planDrive} from './trail.js';
import {rideMotion,frameRoad,lookBack,frameRanger,levelEyes,seatOffset,eyeForward,eyeHeight,standUp} from './ride.js';
import {regionalWeather} from './regional-weather.js';
import {distanceLayer} from './horizon.js';
import {settled,isStay,clamp,exposure} from './reserve.js';

// Reuse the same WebGL context, sky, textures and casts as the original
// drive. The large reserve streams one chosen itinerary into its own scene.
export function region({renderer,seed,sky,small,cast,optics,scene:opening,flora,places}){
  const scene=new T.Scene();
  scene.background=new T.Color(0xdce1e3);scene.fog=new T.FogExp2(0xd4d6cf,.00154);
  const checkpoint=sekenani(scene,opening,cast,flora);
  const {jeep,reflection,wipe}=makeJeep(scene,renderer,small,sky.sky,checkpoint.inverse);
  const company=cast.vehicle(jeep);
  const weatherLayer=regionalWeather(scene,jeep,sky,small,wipe,checkpoint.inverse);
  const {dome,climate}=weatherLayer;
  const hoofprints=grasslandMigration(scene,seed,sky.sphere.material.uniforms,true);
  const uniforms=dome.material.uniforms;
  const sun=new T.DirectionalLight(0xffefda,3.18);
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(small?1024:2048);
  Object.assign(sun.shadow.camera,{left:-43,right:43,bottom:-42,top:42,near:2,far:201});
  sun.shadow.normalBias=.042;sun.shadow.bias=-.00016;
  const fill=new T.HemisphereLight(0xd7ebff,0xf2c191,1.79);
  scene.add(sun,sun.target,fill);
  const glow=new T.Color(0xffa15c),morning=new T.Color(0xffc38a),haze=new T.Color(0xffd1ad);
  const cold=new T.Color(0xabc8ed),warm=new T.Color(0xe2d8d3),earth=new T.Color(0xbb8767);
  let hour=14,previousTime,lean=0;
  function daylight(t,p,lens){
    // Interpolate the same EAT ephemeris used by the star map. The
    // seasonal solar direction drives both visible light and shadows.
    const dt=clamp(t-(previousTime??t),0,.25);previousTime=t;
    if(ctx.free){
      hour=first||ctx.riverPhoto||Math.abs(hour-live.hour)>3.5?live.hour:hour+(live.hour-hour)*(1-Math.exp(-9*dt));
    }else hour=14;
    const dir=apparent('Sun',hour,ctx.free&&weather.green,uniforms.sunDir.value);
    const warmth=ctx.free?1-T.MathUtils.smoothstep(dir.y,.099,.703):0;
    uniforms.dawn.value=warmth;uniforms.night.value=0;uniforms.inFlight.value=2;
    sun.position.copy(dir).multiplyScalar(110).add(sun.target.position);
    sun.color.setHex(0xfff1de).lerp(hour<12?morning:glow,warmth);
    const ridge=ctx.free?exposure(p.x,p.z,hour<12?1:2):0;
    sun.intensity=(3.57+.33*warmth)*T.MathUtils.smoothstep(dir.y-ridge,-.032,.035);
    fill.intensity=(1.665-.7*warmth)*(ctx.free?1-1.79*exposure(p.x,p.z):1);
    fill.color.setHex(0xd5e6ff).lerp(hour<12?cold:warm,warmth);
    fill.groundColor.setHex(0xe8c7a1).lerp(earth,warmth);
    scene.fog.color.setHex(0x8ca9d3).lerp(haze,warmth*.89);
    scene.fog.density=.000787+warmth*(hour<12?.0016:.00081);
    const hunting=ctx.guidedNight&&ctx.field?.lightsOut;
    const darkness=1-T.MathUtils.smoothstep(dir.y,-.356,.006);
    return weatherLayer.update(t,dt,ctx.free,first,lens,sun,fill,hunting,darkness,hour);
  }
  const camera=passengerView(new T.PerspectiveCamera(56,1,.06,1760));
  jeep.add(camera);
  let exterior;
  const artisan=cast.market(scene),lunch=cast.lunch(scene),crews=cast.convoy(scene);
  const people=cast.roadside(scene),worldPoint=new T.Vector3(),eye=new T.Vector3();
  const suspension=rideMotion();
  const live={s:0,clock:0,speed:1,lookout:false,aim:null};
  let ground,bush,animals,horizon,root,ctx,balloon,hideGround,above=false,first=true,studying=0;
  // Run for the water, bonnet and wing mirrors as well as the passenger.
  // Each has a different lens and may face away from the main camera.
  scene.onBeforeRender=(renderer,world,view)=>horizon?.frame(view);
  const dispose=()=>{
    if(!root)return;
    crews.reset();ground.dispose();bush.dispose();delete ctx.frameColumn;
    const mats=new Set(),textures=new Set();
    root.traverse(o=>{
      o.geometry?.dispose();o.skeleton?.dispose();if(o.isInstancedMesh)o.dispose();
      for(const m of [].concat(o.material||[]))mats.add(m);
    });
    for(const m of mats){for(const v of Object.values(m))if(v?.isTexture&&v!==sky.soil&&v!==sky.norm)textures.add(v);m.dispose()}
    for(const map of textures)map.dispose();
    root.removeFromParent();root=null;
  };
  function start(trip,s){
    dispose();
    // A close-up from the previous drive may be kilometres away.
    closePatch.strength=0;
    ctx=trip.free?trip:planDrive(trip);ctx.texture=sky.norm;ctx.flow=sky.sphere.material.uniforms.airNoise;root=new T.Group();scene.add(root);
    ctx.climate=climate;
    camera.far=15500;
    horizon=distanceLayer(root,small,scene,dome);
    checkpoint.sync(ctx);weatherLayer.sync(ctx);
    // The local sky shares the panorama, but owns rain and night levels.
    // Read land, far trees and far terrain from that same set of uniforms.
    ground=buildGround(root,ctx,{...sky,sphere:dome},checkpoint.inverse,horizon.uniforms);
    bush=buildBush(root,ctx,sun,uniforms);
    animals=buildHerds(root,ctx,crews);
    // These hides are far from the parked vehicle. Fix the map around
    // the opening pair, allowing room for the full path of each animal.
    hideGround=null;
    const radius={family:18,cubs:9,lion:19,stripes:12,gazelle:16,hunt:37,stand:34}[ctx.log?.entry.id];
    if(radius){
      const [a,b=a]=ctx.log.entry.actors.map(id=>ctx.creatures.find(q=>q.id===id));
      if(a&&b){
        const x=(a.x+b.x)*.5,z=(a.z+b.z)*.5;
        hideGround={centre:new T.Vector3(x,ctx.height(x,z),z),radius};
      }
    }
    Object.assign(live,{ctx,s,clock:0,speed:1,lookout:false,aim:null,focus:null,hour:14,atReception:false});
    first=true;lean=0;return live;
  }
  function skyline(view){
    // Distant ridges are fixed for short recorded drives. Rewinding
    // should not resurvey the horizon every 60 metres.
    const frames=ctx.log?.entry.frames;
    if(frames){
      const [,x,z]=frames[frames.length>>1];
      horizon(x,z);
    }else horizon(view.x,view.z);
  }
  // Keep the trip clock still while the first view is built. Yield at
  // real work boundaries so input and the loading indicator still paint.
  async function prepare(progress){
    const trip=ctx,view=trip.free?(trip.flight?.ground??trip.driver):trip.along(live.s);
    function* layers(){
      progress(.11);
      yield* animals.prepare();
      progress(.29);
      // Start linking the new animal shaders while building the ground.
      optics?.prepare(root,camera,scene);
      yield;
      // A recorded drive can jump the length of the track in a
      // single pointer event. Stock the far end and two intermediate
      // bends first, leaving the actual frame active for the first draw.
      const frames=trip.log?.entry.frames;
      if(frames){
        for(const fraction of [1,2/3,1/3]){
          const [,x,z]=frames[Math.round((frames.length-1)*fraction)];
          if((view.x-x)**2+(view.z-z)**2<12**2)continue;
          yield* ground.prepare(live.clock,live.s,{x,z});
          yield* bush.roadside({x,z});
          progress(.33+(1-fraction)*.31);
        }
      }
      yield* ground.prepare(live.clock,live.s);
      progress(frames?.66:.54);
      yield;
      yield* bush.prepare(view,live.clock);
      progress(.86);
      yield;
      skyline(view);
      progress(.96);
    }
    await yieldToBrowser();
    let until=performance.now()+9;
    for(const _ of layers()){
      if(performance.now()<until)continue;
      await yieldToBrowser();
      if(trip!==ctx||!root)return;
      until=performance.now()+9;
    }
    await yieldToBrowser();
  }
  function render(t,yaw,pitch,zoom,moving,lens,glassTarget){
    ctx.glassTarget=glassTarget;
    const {s,lookout}=live;
    const p=ctx.free?ctx.driver:ctx.along(s,-1.18);
    const visual=ctx.flight?.ground??p;
    if(!!ctx.flight!==above){
      above=!!ctx.flight;
      if(above&&!balloon)balloon=makeFlight(scene,(x,z)=>ctx.height(x,z),uniforms,cast);
      balloon?.setVisible(above);
      const span=above?116:43;
      Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,far:above?340:201});
      sun.shadow.camera.updateProjectionMatrix();
    }
    const d=ctx.free?Infinity:ctx.length-s;
    const ease=T.MathUtils.smoothstep(1-d/45,0,1);
    const stop=ctx.trip?.place;
    const aim=live.aim;
    const aspect=renderer.domElement.clientWidth/renderer.domElement.clientHeight;
    checkpoint.update(t,ctx,visual);
    ground(t,s);bush(t,s);animals(live.clock,s);people(ctx,t,s);artisan(ctx,t,aspect);lunch(ctx,t,aspect);
    // Anticipate the curve slightly to avoid abrupt steering on short ways.
    const next=ctx.free?p:ctx.along(Math.min(s+7,ctx.length),-1.18);
    const curve=Math.atan2(Math.sin(next.angle-p.angle),Math.cos(next.angle-p.angle));
    const angle=p.angle+.28*curve;
    const speed=ctx.free?p.speed:moving?9.7:0;
    const motion=suspension(t,ctx.odometer??s,speed,angle,lookout||first||ctx.log?.paused?0:1-lens,ctx.impacts);
    jeep.position.set(p.x,p.y+motion.lift,p.z);
    jeep.rotation.set(p.grade+motion.nod,angle,motion.roll,'YXZ');
    const photo=ctx.riverPhoto;
    const hide=ctx.log?.eye;
    const outside=lookout||!!ctx.visit||above||!!photo||!!hide;
    jeep.visible=!outside;
    if(outside&&!photo&&!exterior)exterior=buildParked(scene,kit(),workshop,{wheels:[],paint:0xf3e0c0});
    if(exterior)exterior.visible=outside&&!photo;
    if(outside&&!photo){exterior.position.copy(jeep.position);exterior.quaternion.copy(jeep.quaternion)}
    if(aim){
      const object=animals.targets.filter(g=>g.species===aim.species)
        .map(({object})=>object.getWorldPosition(new T.Vector3()))
        .sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
      if(object){
        // Work in the rotated passenger frame. The pitch contribution
        // from the road grade vanishes when looking out the side.
        const v=jeep.worldToLocal(object.clone()).sub(new T.Vector3(-.32,1.986,-.04));
        live.focus={yaw:Math.atan2(v.x,-v.z),pitch:clamp(Math.atan2(v.y,Math.hypot(v.x,v.z))-.033,-.39,.35)};
      }
      live.aim=null;
    }
    const target=live.focus;
    const turn=ctx.free?0:target?.yaw??(settled(stop)?.965*ease:0);
    const tilt=ctx.free?-.106:target?.pitch??((isStay(stop)||stop.type==='village')?.025*ease:0);
    live.bearing=turn;
    // Lean into the open side as a destination comes into view, keeping
    // landmarks clear of the windscreen pillar. The viewfinder peers out.
    const windowTurn=Math.sin(yaw+turn);
    const self=ctx.free&&!ctx.guidedNight&&!ctx.passenger;
    const talking=document.body.hasAttribute('data-talking');
    // Leave sight of the guide while seated. An observer wearing optics
    // leans out, well past the person in the adjacent front seat.
    const greet=ctx.free&&document.body.dataset.talking==='ranger';
    const reachTime=Math.max(0,Math.min(.2,t-(previousTime??t)));
    lean+=((greet?1:0)-lean)*(1-Math.exp(-6.6*reachTime));
    const lateral=seatOffset(windowTurn,lens,self,talking);
    const seated=(1-T.MathUtils.smoothstep(lens,0,.85))*T.MathUtils.smoothstep(aspect,.79,1.65);
    const approach=ctx.free?1-T.MathUtils.smoothstep(Math.hypot(p.x,p.z),20,55):0;
    camera.position.set(lateral+windowTurn*lens*.77+motion.sway,eyeHeight(lens)+motion.seat-.073*approach*seated,
      -eyeForward(yaw+turn,lens)-motion.lean);
    if(!outside){
      if(!talking)frameRoad(camera.position,aspect,yaw+turn,pitch,lens);
      // Base this on the actual view, even during the glance at the
      // guide and the trip back. Opening a caption must not move the eye.
      lookBack(camera.position,yaw+turn,lens,self);
    }
    if(ctx.free&&lens>.01&&pitch>.29){
      // Rise through the pop-top for an unobstructed look above the track.
      camera.position.y+=standUp(pitch,lens);
    }
    camera.position.x+=(self?.781-lateral:-.32-lateral)*lean;
    camera.position.z+=(.14-camera.position.z)*lean;
    camera.rotation.set(pitch+tilt+.028-.39*motion.nod,-yaw-turn,-.43*motion.roll,'YXZ');
    // A phone needs the extra sky when navigating. From the passenger
    // seat on a wildlife stop, bring the field of view back to eye level.
    const pulledOver=ctx.passenger?ctx.pilotStop:ctx.guideRequest?.atWheel&&Math.abs(p.speed)<.05;
    const settledView=ctx.free&&pulledOver&&ctx.studyArrival&&ctx.guideRequest&&!ctx.log&&!talking?1:0;
    studying+=(settledView-studying)*(first?1:1-Math.exp(-5.2*reachTime));
    const narrow=1-T.MathUtils.smoothstep(aspect,.65,1.32);
    camera.fov=56-3.825*seated+Math.max(0,1.55-aspect)*25-26*lean-20*narrow*studying*(1-lens);
    frameRanger(camera,aspect,lean);
    if(!outside)levelEyes(camera,p.grade,lens,self);
    if(lookout){
      camera.position.set(0,52,50);
      camera.rotation.set(-.58+pitch,-yaw,0,'YXZ');camera.fov=65;
    }
    if(photo){
      if(camera.parent!==scene)scene.add(camera);
      photo.frame(camera,aspect);
    }else if(hide){
      if(camera.parent!==scene)scene.add(camera);
      camera.position.copy(hide);
      camera.rotation.set(pitch,p.angle-yaw,0,'YXZ');
    }else if(above){
      if(camera.parent!==balloon.basket)balloon.basket.add(camera);
      const state=ctx.flight;
      balloon.update(state.elapsed,state.level,yaw,pitch,camera,state,lens);
    }else if(ctx.visit){
      if(camera.parent!==scene)scene.add(camera);
      if(ctx.visit.kind==='figs')lunchCamera(ctx,camera,aspect,yaw,pitch);
      else marketCamera(ctx,camera,aspect,yaw,pitch);
    }else if(camera.parent!==jeep)jeep.add(camera);
    camera.aspect=aspect;camera.zoom=zoom;camera.updateProjectionMatrix();jeep.updateMatrixWorld();
    camera.updateMatrixWorld(true);
    if(ctx.visit?.kind!=='figs')ctx.table?.(ctx.visit,camera);
    camera.getWorldPosition(eye);dome.position.copy(eye);
    uniforms.time.value=t;
    const reach=above?32:9;
    const patch=hide&&hideGround;
    if(photo)sun.target.position.set(photo.subject.x,photo.subject.foot?.feet??ctx.height(photo.subject.x,photo.subject.z),photo.subject.z);
    else if(patch)sun.target.position.copy(patch.centre);
    else sun.target.position.set(visual.x-reach*Math.sin(visual.angle),visual.y,visual.z-reach*Math.cos(visual.angle));
    const night=daylight(t,visual,lens);
    hoofprints(camera,animals.targets,ctx.height,ctx.conditions,ctx.animalTime);
    const focus=groundContact(camera,animals.targets,!above&&!ctx.visit&&night<.3?sun:null,zoom,lens,ctx.passage?ctx.creatures:null,ctx.log?.entry.id);
    if(!above){
      // Re-use the same texels at a finer pitch through binoculars.
      // Follow the animal with enough room for its companions and tree.
      const span=photo?18+46*photo.wide:T.MathUtils.lerp(patch?.radius??43,25-16*T.MathUtils.smoothstep(zoom,2.3,9.6),focus);
      const projection=sun.shadow.camera;
      if(projection.right!==span){
        Object.assign(projection,{left:-span,right:span,top:span,bottom:-span});
        projection.updateProjectionMatrix();
      }
      sun.shadow.normalBias=.042*(span/43);
      sun.shadow.bias=-.000031-.000129*(span/43);
    }else{
      sun.shadow.normalBias=.042;sun.shadow.bias=-.00016;
    }
    places.onMap(scene,ctx,t,visual,night);
    skyline(visual);
    ctx.drawRiver?.(renderer,scene,camera,jeep,small,t,uniforms.sunDir.value);
    if(!outside){
      const steer=ctx.free?p.steer:curve*.384;
      const direction=ctx.field?.interest?.bearing??0;
      const turn=company(t,motion,lens,self,steer,speed,night,-Math.sin(direction)*.67*(1-Math.min(1,Math.abs(speed)*.12)),-camera.rotation.y,camera.rotation.x);
      if(lens<.84)reflection(camera,t,steer,turn,night,climate.rainAmount.value,uniforms.dawn.value,speed);
    }
    let stats;
    if(optics)stats=optics(scene,camera,night,1-night,t,motion.shutter,animals.targets,null,
      photo?[photo.subject.id]:ctx.log?.follow?ctx.log.entry.actors:null,!!photo||first||!!ctx.log?.paused,photo?.sunset?uniforms.sunDir.value:null);
    else {renderer.render(scene,camera);stats=renderer.info.render}
    const canvas=renderer.domElement;
    canvas.dataset.triangles=stats.triangles;
    canvas.dataset.draws=stats.calls;canvas.dataset.metre=(ctx.odometer??s).toFixed(2);
    if(first){canvas.dataset.road=ctx.free?'self':stop.id;first=false}
    return projectWildlife(animals.targets,camera,t,optics,above);
  }
  function traffic(){
    if(ctx.free)return ctx.traffic;
    return ctx.traffic.filter(v=>v.velocity!==0).map(v=>ctx.at(trafficPosition(v,live.clock,ctx.length)));
  }
  return {start,prepare,camera,render,dispose,traffic,scene};
}
