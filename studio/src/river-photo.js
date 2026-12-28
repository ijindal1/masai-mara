import './river-photo.css';
import {newSafari} from './roam.js';
import {weather} from './conditions.js';
import {ford,seed,lightHour,first,start,end,leap,lens,clamp,ease,subjects,compose,serialize,deserialize} from './river-take.js';

const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const template=`
  <div class="rf-stage" tabindex="-1" aria-label="Drag to orbit the wildebeest. Scroll or pinch to zoom."></div>
  <div class="rf-heading">
    <button id="rfExit" aria-label="Back to opening screen">${icon('closer')}</button>
    <div><strong>Mara River</strong><small>The Great Migration</small></div>
    <button id="rfSound"></button>
    <button id="rfCinema" aria-label="Hide controls. Tap the scene to show them again." title="Hide controls (H)">${icon('enter')}</button>
    <button id="rfLight"><svg aria-hidden="true" viewBox="0 0 24 24">
      <g class="rf-day"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></g>
      <path class="rf-sunset" d="M2 16h20M6 20h12M7 16a5 5 0 0 1 10 0m-5-8V3M4 8l2 2m12 0 2-2"/>
    </svg><span></span></button>
  </div>
  <div class="rf-print" hidden>
    <button id="rfRestore" aria-label="Return to the photographed instant"><img alt=""><span>View photo</span></button>
    <a id="rfSave" download="Mara River.jpg" aria-label="Download photo" title="Download photo">${icon('save')}</a>
    <button id="rfCopy">Copy link</button>
  </div>
  <div class="rf-lens">
    <button id="rfIn" aria-label="Zoom in">+</button>
    <button id="rfOut" aria-label="Zoom out">−</button>
  </div>
  <div class="rf-dock">
    <div class="rf-tip" role="status"></div>
    <div class="rf-timeline">
      <button id="rfPlay"></button>
      <input id="rfSeek" type="range" min="-5800" max="25000" step="1" aria-label="Crossing time">
      <span id="rfTime"></span>
    </div>
    <div class="rf-buttons">
      <button id="rfLeap">${icon('replay')}First leap</button>
      <button id="rfWide">${icon('enter')}<span>Pull back</span></button>
      <button id="rfTake">${icon('camera')}Take photo</button>
      <button id="rfNext">${icon('target')}Next animal</button>
    </div>
  </div>
  <div class="rf-manual" hidden>
    <label>Copy this photo link<input readonly type="text"></label>
    <button id="rfDone">Done</button>
  </div>`;

export function riverPhoto({regional,world,restore,reduce,sound,visit,onExit,audible}){
  const originalWeather={...weather};
  // The shot has its own light. Do not call the preference setter,
  // change the visitor’s reserve clock or replace their last road seat.
  Object.assign(weather,{green:false,rain:false,night:false});
  const ctx=newSafari(ford.stop,seed,first+start);
  const state=restore?{...restore}:{time:reduce?leap:start,actor:0,light:'day',...lens()};
  ctx.hour=lightHour(state.light);
  ctx.riverPhoto={frame:(camera,aspect)=>compose(ctx,camera,aspect,state)};
  ctx.traffic.length=0;
  const live=regional.start(ctx,0);
  live.hour=ctx.hour;
  const screen=document.createElement('section');
  screen.id='riverPhoto';screen.hidden=true;
  screen.setAttribute('aria-label','Interactive river photograph');
  screen.innerHTML=template;
  document.body.append(screen);
  document.body.classList.add('river-mode');
  const game=document.getElementById('game');
  game.inert=true;
  const $=sel=>screen.querySelector(sel);
  const seek=$('#rfSeek'),stage=$('.rf-stage'),tip=$('.rf-tip'),print=$('.rf-print');
  const manual=$('.rf-manual'),play=$('#rfPlay'),take=$('#rfTake'),wide=$('#rfWide');
  const light=$('#rfLight');
  const canvas=world.renderer.domElement;
  let playing=!reduce&&!restore,crane=null,photo,readingLink=!!restore,hold=0;
  let dirty=true,settle=0,previousTime,tipTimer,active=true,opening=playing,firstFrame=true;
  const touches=new Map();
  function hint(message,ms=3800){
    clearTimeout(tipTimer);tip.textContent=message;
    tipTimer=setTimeout(()=>{tip.textContent=''},ms);
  }
  function action(el,symbol,title){
    el.innerHTML=icon(symbol);el.setAttribute('aria-label',title);el.title=title;
  }
  function controls(){
    if(light.dataset.light!==state.light){
      const sunset=state.light==='sunset',next=sunset?'Daylight':'Sunset';
      ctx.hour=live.hour=lightHour(state.light);
      ctx.riverPhoto.sunset=sunset;
      light.dataset.light=state.light;
      light.querySelector('span').textContent=next;
      light.title='Switch to '+next.toLowerCase()+' (L)';
      light.setAttribute('aria-label',light.title);
      document.body.classList.toggle('river-sunset',sunset);
    }
    action(play,playing?'pause':state.time>=end?'replay':'play',playing?'Pause crossing':state.time>=end?'Replay crossing':'Play crossing');
    action($('#rfSound'),audible?'sound':'mute',audible?'Mute river':'Listen to the river');
    const high=(crane?.to??state.wide)>.5;
    wide.querySelector('span').textContent=high?'Move closer':'Pull back';
    wide.querySelector('use').setAttribute('href',high?'#exit':'#enter');
  }
  function move(to,delay=0){
    if(reduce){state.wide=to;crane=null}
    else crane={from:state.wide,to,elapsed:-delay,duration:1.96};
    dirty=true;controls();
  }
  function stop(){
    crane=null;opening=false;hold=0;playing=false;dirty=true;
    controls();
  }
  function jump(frame){
    stop();Object.assign(state,frame);controls();
  }
  function makePrint(shared){
    const image=document.createElement('canvas');
    image.width=canvas.width;image.height=canvas.height;
    const brush=image.getContext('2d');
    brush.filter=getComputedStyle(canvas).filter;
    brush.drawImage(canvas,0,0);
    const url=image.toDataURL('image/jpeg',.94);
    const hash=serialize(state);
    photo={frame:deserialize(hash),url:'https://ishita.space/masai-mara/'+hash};
    $('#rfSave').href=url;
    print.querySelector('img').src=url;
    print.hidden=false;
    if(shared){
      hint('Drag to look around, or pull back to see the herd.',6500);
      return;
    }
    sound.shutter();visit?.photo();
    if(!reduce)screen.animate([{backgroundColor:'#fff8de99'},{backgroundColor:'transparent'}],{duration:240});
    if(state.wide<.25&&!reduce){
      hint(ctx.passage.count+' wildebeest, one frozen instant. Drag to orbit.',4800);
      move(1,.62);
    }else hint('Photo ready. Copy the link to share this moment.');
  }
  function photograph(){
    stop();
    screen.classList.remove('rf-clean');
    // Use the same millisecond and lens precision for the JPEG and link.
    Object.assign(state,deserialize(serialize(state)));
    draw();
    makePrint(false);
  }
  $('#rfCopy').onclick=async()=>{
    const url=photo.url;
    try{await navigator.clipboard.writeText(url);hint('Photo link copied')}
    catch{
      if(!active)return;
      manual.hidden=false;
      const field=manual.querySelector('input');
      field.value=url;field.focus();field.select();field.setSelectionRange(0,url.length);
    }
  };
  $('#rfDone').onclick=()=>{manual.hidden=true;$('#rfCopy').focus()};
  $('#rfRestore').onclick=()=>{jump(photo.frame);hint('Photographed instant · Drag to look around')};
  $('#rfSound').onclick=()=>{audible=!audible;if(audible)sound.unlock();controls()};
  light.onclick=()=>{
    state.light=state.light==='day'?'sunset':'day';
    dirty=true;controls();
  };
  function cinema(){
    screen.classList.toggle('rf-clean');
    stage.focus({preventScroll:true});
  }
  $('#rfCinema').onclick=cinema;
  play.onclick=()=>{
    if(playing)stop();
    else{
      if(state.time===end)jump({time:start,actor:0,...lens()});
      playing=true;opening=false;controls();
    }
  };
  wide.onclick=()=>move((crane?.to??state.wide)>.5?0:1);
  take.onclick=photograph;
  $('#rfLeap').onclick=()=>{jump({time:leap,actor:0,...lens()});hint('The first leap')};
  $('#rfNext').onclick=()=>{
    const actor=(state.actor+1)%subjects.length;
    jump({actor,...lens()});
    hint(actor?'Following wildebeest '+(actor+1):'Following the leader',2200);
  };
  seek.oninput=()=>{stop();state.time=Number(seek.value)/1000;controls();tip.textContent=''};
  function zoom(f){
    state.zoom=clamp(state.zoom*f,.55,1.8);dirty=true;
  }
  $('#rfIn').onclick=()=>zoom(1.15);
  $('#rfOut').onclick=()=>zoom(1/1.15);
  function orbit(x,y){
    crane=null;
    const angle=state.spin+x;
    state.spin=Math.atan2(Math.sin(angle),Math.cos(angle));
    state.tilt=clamp(state.tilt+y,-.85,1.3);
    dirty=true;tip.textContent='';
  }
  stage.onwheel=e=>{e.preventDefault();zoom(Math.exp(-.0016*e.deltaY))};
  let tap;
  stage.onpointerdown=e=>{
    if(e.button!==0)return;
    stage.setPointerCapture(e.pointerId);
    touches.set(e.pointerId,e);
    tap=touches.size===1?e:null;
    stage.focus({preventScroll:true});
  };
  stage.onpointermove=e=>{
    const before=touches.get(e.pointerId);if(!before)return;
    if(tap&&Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)>4)tap=null;
    touches.set(e.pointerId,e);
    if(touches.size===2){
      const other=[...touches.values()].find(p=>p!==e);
      const d=p=>Math.max(8,Math.hypot(other.clientX-p.clientX,other.clientY-p.clientY));
      zoom(d(e)/d(before));
    }else if(touches.size===1){
      orbit((before.clientX-e.clientX)*4/innerWidth,(before.clientY-e.clientY)*2/innerHeight);
    }
  };
  stage.onpointerup=()=>{
    if(tap&&screen.classList.contains('rf-clean'))cinema();
    tap=null;controls();
  };
  stage.onlostpointercapture=e=>touches.delete(e.pointerId);
  $('#rfExit').onclick=()=>{
    active=false;clearTimeout(tipTimer);sound.update(0,false,false);
    screen.remove();game.inert=false;document.body.classList.remove('river-mode','river-sunset');
    Object.assign(weather,originalWeather);
    regional.dispose();
    onExit();
  };
  function key(e){
    if(e.altKey||e.metaKey||e.ctrlKey)return;
    if(e.code==='Escape'){
      if(screen.classList.contains('rf-clean'))cinema();
      else if(!manual.hidden)$('#rfDone').click();
      else $('#rfExit').click();
      return;
    }
    if(!manual.hidden||e.target===seek)return;
    if((e.code==='Enter'||e.code==='Space')&&e.target.closest?.('button,a'))return;
    const commands={Space:()=>play.click(),KeyH:cinema,KeyP:photograph,KeyM:()=>$('#rfSound').click(),KeyR:()=>$('#rfLeap').click(),
      KeyL:()=>light.click(),ArrowRight:()=>orbit(.11,0),ArrowLeft:()=>orbit(-.11,0),ArrowUp:()=>orbit(0,.07),ArrowDown:()=>orbit(0,-.07),
      Equal:()=>zoom(1.1),Minus:()=>zoom(1/1.1)};
    if(commands[e.code]){e.preventDefault();if(!e.repeat||/Arrow|Equal|Minus/.test(e.code)){commands[e.code]();controls()}}
  }

  function draw(){
    const {time,actor}=state;
    if(previousTime!==time){
      ctx.animalTime=live.clock=first+time;
      ctx.creatures=ctx.population(ctx.driver.x,ctx.driver.z,ctx.animalTime);
      previousTime=time;
    }
    const subject=ctx.creatures.find(a=>a.id===subjects[actor]);
    Object.assign(ctx.riverPhoto,{subject,wide:state.wide});
    const visible=regional.render(live.clock,0,0,1,false,1,subject.id);
    const wet=visible.some(p=>p.animal?.inRiver&&!p.obscured&&Math.abs(p.x)<1&&Math.abs(p.y)<1);
    visit?.frame(false,false,false,false,true,wet);
    seek.value=String(Math.round(time*1000));
    seek.style.setProperty('--progress',100*(time-start)/(end-start)+'%');
    const label=(time<0?'−':'+')+Math.abs(time).toFixed(2)+' s';
    $('#rfTime').textContent=label;
    seek.setAttribute('aria-valuetext',Math.abs(time).toFixed(2)+' seconds '+(time<0?'before':'after')+' the first entry');
    dirty=false;
  }
  function tick(dt,adaptDisplay){
    if(firstFrame){dt=0;firstFrame=false}
    if(playing){
      if(hold>0)hold-=dt;
      else{
        const rate=state.time>=-1.22&&state.time<.67?.34:1;
        state.time=Math.min(end,state.time+dt*rate);
        if(opening&&state.time>=leap){
          opening=false;state.time=leap;hold=1.4;
        }
        if(state.time>=end){playing=false;controls()}
        dirty=true;
      }
    }
    if(crane){
      crane.elapsed+=dt;
      const k=ease(crane.elapsed/crane.duration);
      state.wide=crane.from+(crane.to-crane.from)*k;
      if(k>=1)crane=null;
      dirty=true;
    }
    settle+=dt;
    if(dirty||settle<2){
      if(settle>1)adaptDisplay(dt);
      draw();
      if(screen.hidden){screen.hidden=false;stage.focus({preventScroll:true})}
      if(readingLink){readingLink=false;makePrint(true)}
    }
    sound.update(live.clock,false,audible,80,0,0);
    if(audible){
      sound.surroundings({field:ctx,speed:0,yaw:0});
      sound.herd(ctx,live.hour,0);
    }
  }
  controls();
  if(!restore)hint(reduce?'Drag to look around the first leap.':'Watch the leader. Take a photo to freeze time.',8400);
  visit?.riverPhoto?.(!!restore);
  return {tick,key,resize(){dirty=true},restore(frame){jump(frame);readingLink=true}};
}
