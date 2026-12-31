import './hunt.css';
import {Vector3,Quaternion} from 'three';
import {weather} from './conditions.js';
import {huntLocation,composeHunt,onFirstZebra} from './hunt-take.js';
import {createHunt} from './hunt-sim.js';
import {huntTrails} from './hunt-trails.js';

const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const markup=`
<div id="huntStage" tabindex="-1" aria-label="Hunt replay. Drag to look around."></div>
<canvas id="huntTracks" aria-hidden="true"></canvas>
<div class="hunt-head">
  <button id="huntExit" aria-label="Back to opening screen">${icon('closer')}</button>
  <div><strong>The lioness hunt</strong><small>West of Sekenani</small></div>
  <button id="huntSound"></button>
  <button id="huntCinema" aria-label="Hide controls. Tap to restore." title="Hide controls (H)">${icon('enter')}</button>
</div>
<div class="hunt-dock">
  <div id="huntNotes" hidden>
    <div id="huntLegend"><span>Lioness</span><span>First zebra</span><span>Target</span></div>
    <div id="huntDetail" aria-label="Hunt observations"></div>
    <div class="hunt-events" role="group" aria-label="Jump to a moment">
      <button>First alarm</button><button>Chase</button><button>New target</button><button>Escape</button>
    </div>
  </div>
  <div id="huntHint"></div>
  <div class="hunt-time">
    <button id="huntPlay"></button>
    <input type="range" min="0" step="1" id="huntSeek" aria-label="Hunt time">
    <span id="huntTime"></span>
    <button id="huntRate" title="Change playback speed"></button>
  </div>
  <div class="hunt-views" role="group" aria-label="Camera">
    <button id="huntFilm" data-mode="film">Film</button>
    <button id="huntLion" data-mode="lion">Lioness</button>
    <button id="huntZebra" data-mode="zebra">Zebra</button>
    <button id="huntAbove" data-mode="above"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 19c8-2 3-12 12-13M8 18c6-1 6-3 10-3"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="19" cy="15" r="2"/></svg>How it happened</button>
  </div>
</div>`;

export function lionessHunt({regional,reduce,sound,visit,onExit,audible,restore}){
  const saved={...weather};
  Object.assign(weather,{green:false,rain:false,night:false});
  const ctx=huntLocation();
  ctx.traffic.length=0;ctx.hunt=true;ctx.passage=null;
  const state={time:0,mode:'film',spin:0,tilt:0,zoom:1};
  let frame,blend,playing=!reduce,rate=1,dirty=true,warm=0,first=true;
  // Cross the distance between cameras without freezing the wildlife clock.
  const start=new Vector3(),turn=new Quaternion();
  ctx.riverPhoto={frame(camera,aspect){
    composeHunt(ctx,camera,aspect,state,hunt,frame);
    if(!blend)return;
    const f=blend.u*blend.u*(3-2*blend.u);
    camera.position.lerp(start,1-f);
    camera.position.y=Math.max(ctx.height(camera.position.x,camera.position.z)+.45,camera.position.y);
    camera.quaternion.slerp(turn,1-f);
    camera.fov+=(blend.fov-camera.fov)*(1-f);
  }};
  const live=regional.start(ctx,0);
  live.hour=ctx.hour;
  const hunt=ctx.hunt=createHunt(ctx);
  ctx.creatures=hunt.sample(0).animals;
  ctx.riverPhoto.subject=ctx.creatures.find(a=>a.id===hunt.lionId);
  const screen=document.createElement('section');
  screen.id='hunt';screen.hidden=true;screen.innerHTML=markup;
  screen.setAttribute('aria-label','Interactive lioness hunt');
  const game=document.getElementById('game');
  document.body.append(screen);document.body.classList.add('hunt-open');game.inert=true;
  const $=id=>screen.querySelector('#hunt'+id);
  const stage=$('Stage'),seek=$('Seek'),play=$('Play'),speed=$('Rate'),hint=$('Hint');
  const views=screen.querySelectorAll('[data-mode]'),events=screen.querySelectorAll('.hunt-events button');
  const times=[hunt.alarm,hunt.launch,hunt.switchTime,hunt.finish];
  const trails=huntTrails(ctx,hunt,$('Tracks'),$('Detail'));
  seek.max=Math.round(hunt.duration*1000);
  function controls(){
    const end=state.time>=hunt.duration;
    const label=playing?'Pause':end?'Replay':'Resume';
    play.innerHTML=icon(playing?'pause':end?'replay':'play')+label;
    play.setAttribute('aria-label',label+' hunt');
    screen.classList.toggle('paused',!playing);
    for(const b of views)b.setAttribute('aria-pressed',b.dataset.mode===state.mode);
    speed.textContent=rate+'×';
    speed.setAttribute('aria-label','Playback speed '+rate+' times. Change speed');
    $('Sound').innerHTML=icon(audible?'sound':'mute');
    $('Sound').setAttribute('aria-label',audible?'Mute the hunt':'Listen to the hunt');
    $('Notes').hidden=state.mode!=='above';
    $('Tracks').hidden=state.mode!=='above';
  }
  function jump(time){
    state.time=clamp(time,0,hunt.duration);
    playing=false;blend=null;dirty=true;controls();
  }
  seek.oninput=()=>jump(+seek.value/1000);
  events.forEach((button,i)=>button.onclick=()=>{trails.clear();jump(times[i])});
  play.onclick=()=>{
    if(!playing&&state.time>=hunt.duration)state.time=0;
    playing=!playing;dirty=true;controls();
  };
  speed.onclick=()=>{rate=rate===1?.5:rate===.5?.25:1;controls()};
  $('Sound').onclick=()=>{audible=!audible;if(audible)sound.unlock();controls()};
  function cinema(){
    screen.classList.toggle('clean');
    dirty=true;stage.focus({preventScroll:true});
  }
  $('Cinema').onclick=cinema;
  function view(mode){
    const wasAbove=state.mode==='above',review=mode==='above';
    const replay=state.time===hunt.duration;
    if(!reduce&&!replay){
      const {camera}=regional;
      start.copy(camera.position);turn.copy(camera.quaternion);
      blend={u:0,fov:camera.fov,from:state.mode};
    }else blend=null;
    trails.clear();
    Object.assign(state,{mode,spin:0,tilt:0,zoom:1});
    if(wasAbove!==review)rate=review?.5:1;
    if(replay){
      state.time=review?Math.max(0,hunt.alarm-1.8):0;
      playing=!reduce;
    }
    dirty=true;controls();
  }
  for(const b of views)b.onclick=()=>view(b.dataset.mode);
  const orbit=(x,y)=>{
    if(state.mode==='above')return;
    state.spin+=x;state.tilt=clamp(state.tilt+y,-.55,.9);
    dirty=true;
  };
  function zoom(f){
    if(state.mode!=='above'){state.zoom=clamp(state.zoom*f,.75,1.8);dirty=true}
  }
  const points=new Map();
  let tap;
  stage.onpointerdown=e=>{
    if(e.button!==0)return;
    stage.setPointerCapture(e.pointerId);points.set(e.pointerId,e);
    tap=points.size===1?e:null;stage.focus({preventScroll:true});
  };
  const distance=([a,b])=>Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY));
  stage.onpointermove=e=>{
    const p=points.get(e.pointerId);
    if(!p)return;
    if(tap&&Math.hypot(tap.clientX-e.clientX,tap.clientY-e.clientY)>4)tap=null;
    const before=points.size===2&&distance([...points.values()]);
    points.set(e.pointerId,e);
    if(before)zoom(distance([...points.values()])/before);
    else if(points.size===1)orbit((p.clientX-e.clientX)*4/innerWidth,(e.clientY-p.clientY)*2/innerHeight);
  };
  stage.onpointercancel=stage.onlostpointercapture=e=>{
    points.delete(e.pointerId);tap=null;
  };
  stage.onpointerup=e=>{
    points.delete(e.pointerId);
    if(tap&&screen.classList.contains('clean'))cinema();
    else if(tap&&state.mode==='above'){trails.pick(e.clientX,e.clientY);dirty=true}
    tap=null;
  };
  stage.onwheel=e=>{e.preventDefault();zoom(Math.exp(-.0016*e.deltaY))};
  $('Exit').onclick=()=>{
    screen.remove();document.body.classList.remove('hunt-open');game.inert=false;
    Object.assign(weather,saved);sound.update(0,false,false);regional.dispose();onExit();
  };
  function key(e){
    if(e.altKey||e.metaKey||e.ctrlKey)return;
    if(e.code==='Escape'){if(screen.classList.contains('clean'))cinema();else $('Exit').click();return}
    if(e.target===seek&&e.code.startsWith('Arrow'))return;
    if(e.code==='Space'&&e.target.closest?.('button'))return;
    const shortcuts={Space:()=>play.click(),KeyH:cinema,KeyM:()=>$('Sound').click(),
      KeyR:()=>{jump(0);play.click()},ArrowLeft:()=>jump(state.time-.25),ArrowRight:()=>jump(state.time+.25),
      Equal:()=>zoom(1.1),Minus:()=>zoom(1/1.1)};
    if(shortcuts[e.code]){e.preventDefault();if(!e.repeat||e.code.startsWith('Arrow'))shortcuts[e.code]()}
  }
  function draw(){
    const {time,mode}=state;
    if(mode==='above'){
      const clean=screen.classList.contains('clean');
      state.top=clean?.05:(screen.querySelector('.hunt-head').getBoundingClientRect().bottom+8)/innerHeight;
      const notes=$('Notes').getBoundingClientRect();
      const aside=!clean&&notes.right>innerWidth*.95&&notes.left>innerWidth*.49;
      const dock=aside?screen.querySelector('.hunt-time').getBoundingClientRect():notes;
      state.bottom=clean?.95:(dock.top-14)/innerHeight;
      state.room=aside?(notes.left-6)/innerWidth:1;
    }
    frame=hunt.sample(time);
    ctx.huntTime=ctx.animalTime=live.clock=time;
    // Keep the first zebra visible until the eye reaches its head and
    // let it reappear only once we have moved away.
    const inside=blend&&(blend.from==='zebra'?blend.u<.22:mode==='zebra'&&blend.u<.74);
    ctx.huntMode=inside?blend.from:mode;
    ctx.creatures=frame.animals;ctx.warnings=frame.warnings??[];
    const zebra=mode==='zebra'||(mode==='film'&&onFirstZebra(hunt,time));
    const subject=ctx.creatures.find(a=>a.id===(zebra?hunt.firstId:hunt.lionId));
    Object.assign(ctx.riverPhoto,{subject,wide:mode==='above'?1:.25});
    regional.render(time,0,0,1,false,1,subject.id);
    seek.value=Math.round(time*1000);
    seek.style.setProperty('--progress',100*time/hunt.duration+'%');
    seek.setAttribute('aria-valuetext',time.toFixed(1)+' seconds');
    $('Time').textContent=time.toFixed(1)+' s';
    if(mode==='above'&&!screen.classList.contains('clean')){
      trails.draw(regional.camera,frame,time,blend?.u??1,state);
      const target='Target '+frame.targetId.split('/').at(-1);
      const key=$('Legend').lastElementChild;
      if(key.textContent!==target)key.textContent=target;
      events.forEach((b,i)=>b.setAttribute('aria-pressed',time>=times[i]&&time<(times[i+1]??Infinity)));
    }
    hint.textContent=mode==='above'?'':time>=hunt.duration?'Replay through the zebra’s eyes or see how it happened.':
      time<3.2?(mode==='zebra'?'Through the first zebra’s eyes':mode==='film'?'Watch for the first head to turn.':''):'';
    dirty=false;
  }
  function tick(dt,adaptDisplay){
    if(first)dt=0;
    if(playing){
      state.time=Math.min(hunt.duration,state.time+dt*rate);
      if(state.time===hunt.duration){playing=false;screen.classList.remove('clean');controls()}
      dirty=true;
    }
    if(blend){
      blend.u=Math.min(1,blend.u+dt/.85);
      if(blend.u>=1)blend=null;
      dirty=true;
    }
    warm+=dt;
    if(dirty||warm<2){
      if(warm>1)adaptDisplay(dt);
      draw();
      if(first){screen.hidden=false;stage.focus({preventScroll:true});first=false}
    }
    visit?.frame(false,false,false,false,false,false);
    sound.update(live.clock,false,audible&&playing,80,0,0);
    if(audible&&playing){
      sound.surroundings({field:ctx,speed:0,yaw:0,camera:regional.camera,playing});
      sound.herd(ctx,live.hour,0,regional.camera,playing);
    }
  }
  if(restore&&Number.isFinite(restore.time)){
    if(['film','lion','zebra','above'].includes(restore.mode))state.mode=restore.mode;
    if([.25,.5,1].includes(restore.rate))rate=restore.rate;
    if(Number.isFinite(restore.spin))state.spin=restore.spin;
    if(Number.isFinite(restore.tilt))state.tilt=clamp(restore.tilt,-.55,.9);
    if(Number.isFinite(restore.zoom))state.zoom=clamp(restore.zoom,.75,1.8);
    jump(restore.time);
  }
  const checkpoint=()=>{
    const {time,mode,spin,tilt,zoom}=state;
    return {hunt:{time,mode,spin,tilt,zoom,rate}};
  };
  controls();visit?.hunt?.();
  return {tick,key,checkpoint,release(){points.clear();tap=null},resize(){dirty=true}};
}
