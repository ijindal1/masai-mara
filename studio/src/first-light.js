// The first preview is a glimpse ahead. Entering it starts at Sekenani.
// The other three previews hand their current seat and subject to the guest.
import {timeAt,DURATION,START,CAMP,HERD} from './route.js';
import {HERD_APPROACH,nextBend} from './transfer.js';
import {reserveTime} from './ecology.js';
import {flightPath} from './wind.js';
import {pauses} from './pauses.js';
import {waitingGuard} from './walk.js';
import {placeFrames} from './place-frames.js';

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
const ease=k=>k*k*(3-2*k);
const slides=[
  ['Giraffes',0,'Mara at sunset','“If you see something, tell me to stop.”','Start at the gate'],
  ['Zebras',6.2,'On the plains','Follow one zebra through the dust.','Watch the zebras'],
  ['Balloon',9.76,'First light','The herd goes on past the bend.','Ride the balloon'],
  ['Camp',13.78,'By the fire','“I’ll walk you back when you’re ready.”','Sit by the fire']
];
const end=17.42;
const $=id=>document.getElementById(id);
export function firstLight({reduce,enter,returning}){
  const intro=$('intro'), kicker=intro.querySelector('.gateTag'),copy=intro.querySelector('p');
  const photograph=$('riverPhotoStart');
  photograph.querySelector('img').src=placeFrames['visit-river'];
  const elephants=$('elephantStart');
  elephants.querySelector('img').src=placeFrames['replay-family'];
  const hunt=$('huntStart');
  hunt.querySelector('img').src=placeFrames.hunt;
  const row=intro.querySelector('.row'),answer=returning&&copy.textContent;
  row.insertAdjacentHTML('beforeend','<button id="stepIn" type="button"><span></span><svg><use href="#arrow"/></svg></button>');
  const join=$('stepIn'),title=join.querySelector('span');
  const arrival=$('arrival');
  if(!returning){
    arrival.before(join);
    join.classList.add('primary');
  }
  const nav=$('sceneStrip');
  const toggle=$('reelPause');
  const buttons=slides.map(([name,start,where],i)=>{
    const b=document.createElement('button');
    b.type='button';b.textContent=name;
    b.setAttribute('aria-label','Preview '+where);b.dataset.frame=i;
    b.onclick=()=>select(i);
    nav.insertBefore(b,toggle);
    return b;
  });
  // The opening shares its stretch of road with the zebra preview.
  // While it plays, prepare the gate for a visitor who starts a drive.
  const nextView=[START,null,null,34.4];
  let clock=0,paused=!!reduce,at=-1,frame,primary,which,air,guest,held=false;
  const pause=value=>{
    paused=value;
    toggle.setAttribute('aria-label',(paused?'Play':'Pause')+' preview');
    toggle.title=toggle.getAttribute('aria-label');
    toggle.querySelector('use').setAttribute('href',paused?'#play':'#pause');
    nav.classList.toggle('held',paused);
  };
  const select=i=>{
    const n=(i+slides.length)%slides.length;
    // Changing subjects keeps the visitor's Play or Pause choice.
    // On a still preview, pick the frame after the camera has settled.
    clock=slides[n][1]+(paused&&n!==0?1.28:0);
    at=-1;
  };
  function fireside(){
    const [x,z,y,yaw,pitch]=pauses.fireside.seat;
    return {active:true,x,z,y,yaw,pitch,night:true,dusk:true,morning:false,minute:1230,
      moment:'fireside',momentTime:0,justReturned:true,escort:waitingGuard()};
  }
  function change(i){
    at=i;
    const [,,where,invitation,action]=slides[i];
    nav.dataset.place=slides[i][0];
    for(let k=0;k<slides.length;k++){
      buttons[k].setAttribute('aria-pressed',k===i?'true':'false');
      buttons[k].style.setProperty('--at',k<i?1:0);
    }
    if(!returning){
      kicker.innerHTML=where+' <i></i> August 2016';
      copy.textContent=invitation;
      if(!i)copy.insertAdjacentHTML('beforeend','<small>Naserian, your driver and guide</small>');
      if(i===3)copy.insertAdjacentHTML('beforeend','<small>Peter, your night guard</small>');
    }else copy.textContent=answer;
    title.textContent=action;
    join.hidden=!returning&&!i;
    arrival.classList.toggle('alternate',!returning&&i!==0);
    primary=null;which=null;
    if(i===2){
      air=flightPath(null,14);
      air.elapsed=5.32;
      air.distance=11.85;
    }
    if(i===3)guest=fireside();
  }
  const stay=()=>{if(frame)enter(frame)};
  toggle.onclick=()=>pause(!paused);
  join.onclick=stay;
  // Only these two invitations can change under the pointer. The other
  // cards stay in place, including when they regain focus on return.
  const actions=[join,arrival];
  for(const button of actions){
    button.onpointerenter=e=>{if(e.pointerType!=='touch')held=true};
    button.onpointerleave=button.onpointercancel=()=>held=false;
  }
  pause(paused);change(0);
  function key(e){
    if(e.code==='ArrowRight'||e.code==='ArrowLeft'){
      select(slides.findLastIndex(row=>row[1]<=clock)+(e.code==='ArrowRight'?1:-1));return true;
    }
    if(e.target.closest?.('button,input,textarea'))return false;
    if(e.code==='Space'){if(!e.repeat)pause(!paused);return true}
    if(e.code==='Enter'){if(!e.repeat)stay();return true}
    return false;
  }
  function draw(world,t,dt){
    // A pointer or keyboard focus holds the shot at its end so the
    // destination never changes under a finger, mouse or return key.
    if(!paused&&$('load').hidden){
      const stayHere=actions.includes(document.activeElement)||held&&actions.some(b=>b.matches(':hover'));
      const next=slides[at+1]?.[1]??end;
      clock=stayHere?Math.min(clock+dt,next-.0001):(clock+dt)%end;
    }
    const i=slides.findLastIndex(row=>row[1]<=clock);
    const from=slides[i][1],duration=(slides[i+1]?.[1]??end)-from;
    const age=clock-from,k=clamp(age/duration),easeIn=ease(k);
    const aspect=innerWidth/innerHeight,portrait=1-clamp((aspect-.55)/.8);
    const changed=at!==i;
    if(changed)change(i);
    else if(!paused||i===0)world.prepareRoad(nextView[i]);
    buttons[i].style.setProperty('--at',k.toFixed(4));
    if(i===0){
      frame={i,sec:0,yaw:0,pitch:0,zoom:1};
      return world.sunsetDrive(t,age);
    }
    if(i===1){
      const sec=timeAt(34.4);
      if(changed)world.render(t,sec,0,0,1,0,1);
      const subjects=world.sightlines();
      if(!primary){
        const hit=subjects.find(p=>p.species==='Zebra')??subjects[0];
        primary=hit?.object;which=hit;
      }
      which=subjects.find(p=>p.object===primary)??which;
      const p=which??{yaw:-.43,pitch:-.061,range:11};
      const fit=clamp(p.range/(3.53+1.53*portrait-.23*easeIn),1.32,12);
      const yaw=p.yaw-(.298-.283*portrait)/fit;
      const pitch=p.pitch+.052+(.012-.071*portrait)/fit;
      frame={i,sec,yaw,pitch,zoom:fit,object:primary};
      return world.render(t,sec,yaw,pitch,fit,0,1);
    }
    if(i===2){
      const span=age+1.26;
      for(let left=span-air.age;left>.0001;left-=.05)air.update(Math.min(left,.05),31,false);
      const yaw=-.19+(.21-.153*portrait)*easeIn;
      const pitch=-.485+.551*ease(clamp(.13+k*1.03));
      frame={i,air,yaw,pitch,sec:timeAt(HERD),zoom:1};
      return world.render(t,frame.sec,yaw,pitch,1,0,0,air.elapsed,air.level,null,false,air);
    }
    guest.momentTime=age;
    guest.yaw=.397+.101*easeIn+(.369-.064*easeIn)*portrait;
    guest.pitch=-.22+.092*easeIn-.077*portrait;
    frame={i,guest,sec:DURATION};
    return world.render(t,DURATION,0,0,1,0,0,null,24,guest);
  }
  function listen(sound,on){
    if(!on||!frame){sound.update(0,false,false);return}
    sound.update(frame.sec,false,true,undefined,undefined,undefined,true,frame.yaw);
    if(frame.guest)sound.grounds(frame.guest);
    sound.surroundings({speed:0,s:at===1?38:at===2?HERD:33,
      air:frame.air,walk:frame.guest,yaw:frame.yaw});
  }
  async function prepare(world,stage){
    // Warm the two other camera and lighting setups beneath the cover.
    // Never advance visit time, start audio, or move the user's seat.
    // Reduced motion keeps the preview still. These hidden draws also
    // prepare a real drive, including the first view of the lodge.
    if(new URLSearchParams(location.search).has('drive'))return;
    const renderSoon=()=>new Promise(r=>requestAnimationFrame(r));
    stage('Opening camp');
    await renderSoon();
    const seat=fireside();seat.yaw=.47;seat.pitch=-.15;
    world.render(0,DURATION,0,0,1,0,0,null,24,seat);
    nextView[2]=world.camera.getWorldPosition(world.camera.position.clone());
    // The arrival court in daylight also draws the jeep's mirrors
    // and window glass. Compile those views before the first ride.
    await renderSoon();
    world.render(0,timeAt(CAMP-25),0,0,1,0);
    // At road level the large herd also appears in both mirrors. Prepare
    // those draws only if this route could come up in the next minute.
    // Picking the actual bend still happens in the jeep at the checkpoint.
    const now=reserveTime();
    if(nextBend(world.seed,now)===HERD_APPROACH||nextBend(world.seed,now+60)===HERD_APPROACH){
      await renderSoon();
      world.render(0,timeAt(HERD_APPROACH),0,0,1,0);
    }
    stage('Preparing the balloon');
    await renderSoon();
    const balloon=flightPath(null,14);
    world.render(0,timeAt(HERD),-.19,-.364,1,0,0,6.67,14,null,false,balloon);
    nextView[1]=world.station().clone();
    stage('Waiting for the giraffes');
  }
  return {draw,stay,key,listen,prepare};
}
