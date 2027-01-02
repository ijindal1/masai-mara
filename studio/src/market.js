import {local,table} from './workbench.js';
import {count,palette,loop,keepLoop} from './beads.js';
import {clamp} from './reserve.js';
import './market.css';
import {hostPath,walkEnd} from './market-path.js';
const $=id=>document.getElementById(id);
const tau=Math.PI*2;
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const mix=(a,b,t)=>a+(b-a)*t;
const entry=[9.23,-5.2,1.568,.072,-.145];
const visitor=[table.u-.89,table.v,1.292,-Math.PI/2,-.194];
const close=[table.u-.335,table.v,1.297,-Math.PI/2,-1.241];

// Angles are measured in the local frame of the road at Talek, not the car.
// Both walkers move within the aisle, leaving the through road clear.
export function marketCues(v,aspect=1.65){
  const elapsed=v?.elapsed??0;
  const walking=v?.stage==='walk',atTable=v&&!walking&&v.stage!=='hello';
  // Lean in when the visitor chooses to stay and watch. Ease from that
  // same pose into their own work, without jumping back to the wide seat.
  const observe=v?.watchAt==null?0:smooth((v.age-v.watchAt)/.92);
  const zoom=v?.stage==='make'||v?.stage==='finish'?smooth(v.elapsed/.92):0;
  const portrait=smooth((1.32-aspect)/.56);
  const arrival=[...entry];arrival[3]-=.163*portrait;arrival[4]+=.061*portrait;
  const stride=clamp((elapsed-.83)*1.746,0,visitor[1]-entry[1]);
  const lead=smooth(elapsed/.84),turn=smooth((elapsed-9.93)/1.79),sit=smooth((elapsed-11.61)/.77);
  const watch=[table.u-.593,table.v+.044,1.258,-Math.PI/2+.034,-.209];
  const [u,f,y,pan,down]=walking?[
    mix(entry[0]+.45*smooth(stride/6),visitor[0],turn),
    entry[1]+stride,
    mix(mix(entry[2],1.63,lead)+.018*Math.sin(stride*tau/1.49),visitor[2],sit),
    mix(mix(arrival[3],.084,lead),visitor[3],turn),
    mix(mix(arrival[4],-.119,lead),visitor[4],turn)
  ]:atTable?visitor.map((a,i)=>mix(mix(a,watch[i],observe),close[i],zoom)):arrival;
  const host=hostPath(v);
  let height=y,bearing=pan,tilt=down;
  if(walking){
    // Lead the turn into the stall just a little. User look offsets are
    // applied independently in marketCamera and never reset mid-walk.
    const ahead=hostPath({...v,elapsed:elapsed+.09});
    const track=smooth((elapsed-6.77)/1.18)*(1-smooth((elapsed-10.9)/.85));
    const turnTo=Math.atan2(u-ahead.u,ahead.f-f);
    bearing=mix(bearing,clamp(turnTo,-1.72,.16),track);
    tilt-=.065*track;
  }
  const range=walking?mix(mix(41,54,lead),42,turn):atTable?42:41;
  if(zoom>0&&aspect<.85){height+=.392*zoom*(1-aspect);tilt-=.123*zoom*(1-aspect)}
  const angle=mix(range+Math.max(0,1.34-aspect)*21,35.4+portrait*23.2,observe);
  return {u,f,height,bearing,tilt,zoom,
    fov:mix(angle,2*Math.atan(.532/Math.min(1.32,Math.max(.64,aspect)))*180/Math.PI,zoom),
    host};
}
export function marketCamera(ctx,camera,aspect,yaw,pitch){
  const v=ctx.visit,site=v.site;
  const q=marketCues(v,aspect),p=local(site,q.u,q.f);
  v.position=p;
  camera.position.set(p.x,ctx.height(p.x,p.z)+q.height,p.z);
  camera.rotation.set(q.tilt+pitch*(1-q.zoom),site.angle+q.bearing-yaw*(1-q.zoom),0,'YXZ');
  camera.fov=q.fov;
}
export function marketUI({setUI,voice,sound,reset,close,talk,flash,mark}){
  const panel=document.createElement('section');panel.id='market';panel.hidden=true;
  panel.innerHTML=`<div id="talekName"><div class="kicker">Talek &nbsp; / &nbsp; A visit with Sian</div><h2></h2></div>
    <div id="beadColours"><span id="beadCaption">Choose a colour</span><div id="beadPalette"></div>
      <span id="beadProgress" aria-live="polite"></span></div>
    <div class="marketActions"><button id="carAgain">Back to jeep</button>
      <button id="takeOff">Undo</button><button id="repeatBeads">Repeat pattern</button>
      <button id="chooseBeads" class="primary"></button></div>`;
  document.getElementById('game').append(panel);
  let v=null;
  const $button=(id,fn)=>$(id).onclick=()=>{sound.unlock();fn();$(id).blur()};
  function update(){
    panel.hidden=!v;
    if(!v){delete document.body.dataset.market;return}
    const {stage,beads}=v;
    const making=stage==='make',n=beads.length;
    document.body.dataset.market=stage;
    panel.querySelector('h2').textContent={
      hello:'At the market',walk:'Follow Sian',seated:'In the shade',make:'',finish:'From Talek'
    }[stage];
    $('talekName').hidden=making;
    $('beadColours').hidden=!making;
    $('beadProgress').textContent=n+' / '+count;
    $('beadCaption').textContent=n===count?'Your loop is ready':n===0?'Pick a first colour':n===1?'One more colour':'Add beads or repeat';
    for(const b of $('beadPalette').children)b.disabled=n>=count;
    $('takeOff').hidden=!making;$('takeOff').disabled=!n;
    $('repeatBeads').hidden=!making||n>=count;$('repeatBeads').disabled=n<2;
    $('chooseBeads').textContent={
      hello:'Talk to Sian',walk:v.paused?'Keep walking':'Pause walk',seated:'Sit down to bead',
      make:'Keep my loop',finish:'Thank Sian'
    }[stage];
    $('chooseBeads').hidden=making&&n<count;
    $('carAgain').textContent=making?'Leave table':'Back to jeep';
  }
  function stage(key){
    const old=v.stage;
    if(old==='walk'&&key==='seated')v.satAt=v.age;
    if(key!=='make')delete v.watchAt;
    v.stage=key;v.elapsed=0;v.paused=false;reset();
    if(key==='finish'){
      v.elapsed=2;keepLoop(v.beads);sound.chime();mark('talek');
      voice('Sian','It’s yours. When you see it in the jeep, think of this afternoon.',4700);
    }
    if(key==='walk')voice('Sian','It’s just along here. Follow me past the stalls.',3700);
    if(key==='make'){
      v.beads=[];v.from=-1;
      if(old!=='seated')flash();
    }
    update();
  }
  function pick(i,repeat=false){
    if(!v||v.stage!=='make'||v.beads.length>=count)return;
    const n=v.beads.length;
    if(repeat&&n<2)return;
    v.threadAt=v.age;v.from=n;
    v.beads=repeat?Array.from({length:count},(_,j)=>v.beads[j%n]):[...v.beads,i];
    sound.bead(repeat?count-n:1);
    update();
  }
  for(const [i,[name,color]] of palette.entries()){
    const b=document.createElement('button');b.title=name+' ('+(i+1)+')';
    b.setAttribute('aria-label',name+' bead');b.style.setProperty('--bead','#'+color.toString(16).padStart(6,'0'));
    b.onclick=()=>{sound.unlock();pick(i);b.blur()};
    $('beadPalette').append(b);
  }
  function undo(){
    if(!v||v.stage!=='make'||!v.beads.length)return;
    v.beads=v.beads.slice(0,-1);v.from=-1;sound.bead(1);update();
  }
  function primary(){
    if(!v)return;
    if(v.stage==='hello')talk('maker');
    else if(v.stage==='walk'){v.paused=!v.paused;update()}
    else if(v.stage==='seated')stage('make');
    else if(v.stage==='make'&&v.beads.length===count)stage('finish');
    else if(v.stage==='finish')talk('goodbye');
  }
  function leave(){
    if(!v)return;
    if(v.stage==='make'){stage('seated');return}
    close();
  }
  $button('takeOff',undo);$button('repeatBeads',()=>pick(null,true));$button('chooseBeads',primary);
  $button('carAgain',leave);
  return {
    begin(ctx){
      const site=ctx.stops.find(q=>q.id==='town1');
      if(!site||Math.hypot(site.x-ctx.driver.x,site.z-ctx.driver.z)>64)return false;
      v=ctx.visit={site,age:0,beads:loop(),from:-1};
      stage('hello');setUI();flash();mark('talek');
      return true;
    },
    checkpoint(){
      if(!v)return;
      const {stage,beads,elapsed,paused}=v;
      return {stage,beads,elapsed,paused};
    },
    restore(ctx,data){
      if(!['hello','walk','seated','make','finish'].includes(data.stage)||!this.begin(ctx))return;
      if(Array.isArray(data.beads)&&data.beads.length<=count&&data.beads.every(i=>Number.isInteger(i)&&palette[i])){
        v.beads=data.beads.slice();
      }
      v.elapsed=Number.isFinite(data.elapsed)?Math.max(0,data.elapsed):0;
      v.paused=!!data.paused;
      v.stage=data.stage;
      update();
    },
    end(ctx){if(v){v=null;delete ctx.visit;update()}},
    say(id){
      if(id==='maker')return ['Sian','Maasai beadworker','Karibu. I’m Sian. I’m finishing a strap for a friend. Come and sit with me while I work.',
        [['Walk with Sian',()=>stage('walk')],['How did you learn?','I used to sit next to my aunt and sort her beads. She’d undo a whole row if there was a gap. I do exactly the same thing now.'],
         ['Who do you work with?','A few women I’ve known since school. We share orders. I’m good at the leatherwork, so my friends bring me their bag straps.'],
         ['What changes when the herds come?','I hear more engines on this road. It gets busy at the market, too. Some of our neighbours work with the camps, and the drivers stop here on their way home.'],
         ['Back to the jeep',close]]];
      if(id==='table')return ['Sian','At the workshop','Take a piece of cord. Start with two or three colours you remember from your drive. Then you can repeat them all the way round.',
        [['Choose my colours',()=>stage('make')],['Do I need to follow a pattern?','For this little loop, make your own. I like to put a pale bead between two darker ones. See how it catches the light?'],['Watch for a while',()=>{v.watchAt=v.age}]]];
      if(id==='goodbye')return ['Sian','Talek','I’ll finish my strap before the light goes. Have a good drive.',
        [['Back to the jeep',close],['Make another loop',()=>stage('make')]]];
    },
    tap(x,y){
      if(!v||v.stage!=='make'||!v.targets)return;
      const list=v.targets.map(([u,f])=>Math.hypot(x-u*innerWidth,y-f*innerHeight));
      const d=Math.min(...list);
      if(d<Math.max(19,Math.min(innerWidth,innerHeight)*.071))pick(list.indexOf(d));
    },
    key(code){
      if(!v)return false;
      if(code==='Escape'){leave();return true}
      if(code==='KeyQ'){if(v.stage==='seated')talk('table');else if(v.stage==='hello'||v.stage==='finish')primary();return true}
      if(code==='Space'||code==='Enter'){primary();return true}
      if(code==='KeyR'){if(v.stage==='make')pick(null,true);else reset();return true}
      if(code==='Backspace'){undo();return true}
      if(/^Digit[1-6]$/.test(code)){pick(Number(code.slice(-1))-1);return true}
      return false;
    },
    update(dt){
      if(!v||v.paused)return;
      v.age+=dt;
      const before=v.elapsed;v.elapsed+=dt;
      if(v.stage==='walk'){
        if(v.elapsed>.82&&v.elapsed<11.24&&Math.floor((before-.82)*2.34)!==Math.floor((v.elapsed-.82)*2.34))sound.step(false);
        if(v.elapsed>=walkEnd){stage('seated');talk('table')}
      }
    }
  };
}
