// The clearing is a few paces north of OSM Picnic Tree. During a
// visit the driver's position stays on the track, as it does at Talek.
import {picnicTree,dist,clamp} from './reserve.js';
import './figs.css';
import {table} from './picnic-patch.js';
export {table};
export const figsNear=p=>dist(p,picnicTree)<29;
export const lunchHour=ctx=>ctx.hour>=10.75&&ctx.hour<16.25;
export const placesAtTable=[
  ['reader',0xc15d35,-.995,-.85,.39,.97],
  ['naturalist',0x8f935d,0,-.95,.031,1.02],
  ['visitor',0x6ea6b1,.96,-.86,-.34,1],
  ['friend',0xe0b678,1.61,-.06,-1.03,1.04]
];
const smooth=u=>u<=0?0:u>=1?1:u*u*(3-2*u);
const mix=(a,b,t)=>a+(b-a)*t;
export const approach=5.6,away=2.95;
const seat=1.02,stand=4.38;
export function framing(v,aspect){
  const {stage,elapsed}=v,phone=smooth((1.19-aspect)/.72);
  const group=stage==='photo'||stage==='back';
  const moving=stage==='walk'||group;
  const past=stage==='entry'?0:stage==='walk'?clamp(elapsed/approach,0,1):1;
  const walking=smooth(past*1.13);
  const out=stage==='photo'?smooth(elapsed/away):stage==='back'?1-smooth(elapsed/away):0;
  const sit=smooth((past-.78)/.22)*(1-smooth(out*4));
  const height=mix(1.617,1.209,sit);
  const time=group?out:walking;
  const stride=moving?Math.sin(time*Math.PI)*.024:0;
  const x=mix(-1.335,0,walking)+Math.sin(time*27)*stride*.62+.32*out
    -.485*smooth((walking-.665)/.21)*(1-smooth((walking-.875)/.125));
  const z=mix(7.63,seat,walking)+(stand-seat)*out;
  const h=height+Math.sin(time*54)*stride;
  const pitch=mix(-.156,-.206,walking)+.004*Math.cos(time*54)*stride-.082*phone*walking;
  const fov=mix(42,52,walking)+phone*13;
  return {x,z,h,pan:Math.atan2(x-.087-.215*out,z+.85),tilt:mix(pitch,-.124,out),
    fov:mix(fov,Math.max(31,Math.atan(1.862/(Math.max(.333,aspect)*4.28))*360/Math.PI),out),out,sit};
}
export function lunchCamera(ctx,camera,aspect,yaw,pitch){
  const v=ctx.visit,q=framing(v,aspect);
  const p=v.position={x:table.x+q.x,z:table.z+q.z};
  camera.position.set(p.x,ctx.height(p.x,p.z)+q.h,p.z);
  camera.rotation.set(q.tilt+pitch,q.pan-yaw,0,'YXZ');
  camera.fov=q.fov;
}
const $=id=>document.getElementById(id);
export function picnicUI({setUI,sound,reset,close,talk,flash,mark,save,voice,clear}){
  const panel=document.createElement('section');
  panel.id='lunch';panel.hidden=true;
  panel.innerHTML=`<div id="picnicLocation"><div class="kicker">Mara Triangle &nbsp; / &nbsp; Lunch with Daniel</div>
    <h2>Picnic Tree</h2></div>
    <div class="marketActions"><button id="toJeep">Back to jeep</button>
       <button id="groupAgain">Back to lunch</button><button id="sitDown" class="primary"></button></div>`;
  $('game').append(panel);
  let v=null;
  function update(){
    panel.hidden=!v;
    if(!v){delete document.body.dataset.lunch;return}
    const s=document.body.dataset.lunch=v.stage;
    const walking=s==='walk'||s==='back';
    $('sitDown').textContent=s==='entry'?'Join the table':walking?'Take a seat':s==='photo'?'Take group photo':'Talk to Daniel';
    $('groupAgain').hidden=s!=='photo';
    $('sitDown').disabled=s==='photo'&&v.elapsed<away;
    $('picnicLocation').hidden=s==='photo';
  }
  function stage(next){
    if(!v)return;
    v.stage=next;v.elapsed=0;
    reset();clear();update();
    if(next==='walk')voice('Daniel','We kept a chair for you, on this side.',3860);
    if(next==='photo')voice('Daniel','Everyone’s in. Let me put my cup down!',2910);
  }
  function primary(){
    if(!v)return;
    if(v.stage==='entry'){stage('walk');return}
    if(v.stage==='photo'){
      if(v.elapsed<away)return;
      save();mark('groupPhoto');v.pictures++;v.taken=v.age;return;
    }
    if(v.stage!=='seated')stage('seated');
    talk('picnicHost');
  }
  function leave(){if(v&&v.stage==='photo')stage('back');else close()}
  for(const [id,run] of [['toJeep',close],['groupAgain',leave],['sitDown',primary]])
    $(id).onclick=()=>{sound.unlock();run();$(id).blur()};
  return {
    begin(ctx,old){
      if(!figsNear(ctx.driver)||!lunchHour(ctx))return false;
      v=ctx.visit={kind:'figs',age:0,stage:'entry',elapsed:0,pictures:0,position:table,taken:-100};
      if(old){
        if(['entry','walk','seated','photo','back'].includes(old.stage))v.stage=old.stage;
        v.pictures=clamp(+old.pictures||0,0,100);
        v.age=v.elapsed=clamp(+old.elapsed||0,0,100);
      }else reset();
      update();setUI();flash();mark('figs');return true;
    },
    checkpoint(){
      if(!v)return;
      const {stage,elapsed,pictures}=v;
      return {kind:'figs',stage,elapsed,pictures};
    },
    restore(ctx,data){this.begin(ctx,data)},
    end(ctx){if(v){v=null;delete ctx.visit;update()}},
    say(id){
      if(!v||id!=='picnicHost')return;
      return ['Daniel','Maasai naturalist',v.pictures?'That one’s going in the album. Have the last piece of mango before we go.':
        'When I was little we used to race each other to the shade. I still look for these trees as soon as we round the bend.',
        [['May I take a group photo?',()=>stage('photo')],
         ['What did I miss?','We spent ten minutes passing the binoculars around. There was a leopard up a tree. Turned out to be a very fine dead branch.'],
         ['How do you remember the way?','I remember who I was with. There’s a bend past here where my brother and I changed a tyre in the rain. Every time I get there I start laughing.'],
         ['Enjoy lunch',()=>{}],['Back to the jeep',close]]];
    },
    key(code){
      if(!v)return false;
      if(code==='Escape')leave();
      else if(['Space','Enter','KeyQ'].includes(code))primary();
      else if(code==='KeyR')reset();
      else return false;
      return true;
    },
    update(dt){
      if(!v)return;
      v.age+=dt;
      const s=v.stage,before=v.elapsed;
      v.elapsed+=dt;
      if(s==='seated'||s==='entry')return;
      const duration=s==='walk'?approach:away;
      if(v.elapsed<duration-.39&&Math.floor(before*2.16)!==Math.floor(v.elapsed*2.16))sound.step(false);
      if(v.elapsed<duration)return;
      if(s==='photo'){if(before<duration)update();return}
      stage('seated');
      if(s==='walk')talk('picnicHost');
    }
  };
}
