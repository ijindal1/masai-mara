import {types,dist,tracks,rivers,gate,sarova,km} from './reserve.js';
import {routeAdvice} from './camp-route.js';
import './camp-route.css';
const $=id=>document.getElementById(id);
const compass=$('roadSketch').getContext('2d');
function text(id,str){if($(id).textContent!==str)$(id).textContent=str}
const lines=[...tracks,...rivers.map(r=>r.points)];
let focus,paths,previous,ref,destination=null;
const toggle=document.createElement('button'),choice=document.createElement('button');
toggle.id='routeCamp';
toggle.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 8 19-8-5-8 5z"/></svg><span></span><b></b><svg aria-hidden="true"><use href="#closer"/></svg>';
choice.id='turnChoice';choice.hidden=true;
$('fork').after(choice);
$('driveTip').after(toggle);
const name=toggle.querySelector('span'),distance=toggle.querySelector('b');
export function campDirections(on,place=sarova){
  destination=on?place:null;
  previous=null;
  const label=destination?'Stop directions to '+destination.name:'Directions to Sarova Mara Camp';
  toggle.title=label;toggle.setAttribute('aria-label',label);
  toggle.setAttribute('aria-pressed',String(!!destination));
  toggle.firstElementChild.toggleAttribute('hidden',!!destination);
  toggle.lastElementChild.toggleAttribute('hidden',!destination);
  name.textContent=destination?(destination.id===sarova.id?'Sarova':destination.name):'To camp';
  distance.textContent='';
  choice.hidden=true;
}
toggle.onclick=()=>campDirections(!destination);
export function destinationAdvice(ctx){return destination?routeAdvice(ctx,destination):null}
campDirections(false);
function draw(ctx,guide){
  const p=ctx.driver;
  if(ref===ctx&&previous&&dist(previous,p)<.12&&previous.angle===p.angle&&previous.selected===ctx.fork?.selected&&previous.path===guide?.path)return;
  ref=ctx;previous={...p,selected:ctx.fork?.selected,path:guide?.path};
  if(!focus||dist(focus,p)>125){
    focus={...p};paths=[new Path2D(),new Path2D()];
    for(const [index,line] of lines.entries()){
      const path=paths[+(index>=tracks.length)];
      for(let i=1;i<line.length;i++){
        const [x,z]=line[i-1],[a,b]=line[i];
        if(Math.min(x,a)>p.x+285||Math.max(x,a)<p.x-285||Math.min(z,b)>p.z+285||Math.max(z,b)<p.z-285)continue;
        path.moveTo(x,z);path.lineTo(a,b);
      }
    }
  }
  const c=compass;
  c.clearRect(0,0,280,280);c.save();
  c.translate(140,140);c.rotate(p.angle);
  c.save();c.translate(-p.x,-p.z);
  c.lineJoin=c.lineCap='round';c.lineWidth=13;c.strokeStyle='#65acc9';c.stroke(paths[1]);
  c.lineWidth=6;c.strokeStyle='#f9efce';c.stroke(paths[0]);
  if(guide){
    const {path}=guide;
    c.beginPath();c.moveTo(p.x,p.z);
    for(let i=path.length-1;i>=0;i--){
      c.lineTo(path[i].x,path[i].z);
      if(dist(path[i],p)>155)break;
    }
    c.lineWidth=16;c.strokeStyle='#12392f';c.stroke();
    c.lineWidth=10;c.strokeStyle='#9bf8cb';c.stroke();
    if(dist(p,path[0])<145){
      c.beginPath();c.arc(path[0].x,path[0].z,11,0,Math.PI*2);
      c.fillStyle='#9bf8cb';c.fill();c.lineWidth=4;c.strokeStyle='#12392f';c.stroke();
    }
  }
  if(ctx.fork?.selected>=0){
    c.beginPath();
    for(let i=0;i<117;i+=3){const a=ctx.ahead(i);c.lineTo(a.x,a.z)}
    c.lineWidth=7;c.strokeStyle='#ffac54';c.stroke();
  }
  c.restore();c.font='bold 22px sans-serif';c.fillStyle='#ffdfa1';c.textAlign='center';
  c.strokeStyle='#1d2a1f';c.lineWidth=7;c.strokeText('N',0,-105);c.fillText('N',0,-105);
  c.restore();
  c.beginPath();c.moveTo(140,113);c.lineTo(159,160);c.lineTo(140,153);c.lineTo(121,160);c.closePath();
  c.lineWidth=5;c.strokeStyle='#fff9ec';c.fillStyle='#bd5824';c.stroke();c.fill();
}
export function dashboard(ctx){
  const {driver:p,fork,nearStay}=ctx;
  const zone=dist(p,gate)<290?'Sekenani':types[ctx.zoneAt(p.x,p.z)];
  const speed=Math.round(p.speed*3.6);
  text('kmh',speed<0?'R '+(-speed):String(speed));
  text('areaName',nearStay?.name??zone);
  const arrival=nearStay?.id==='sarova'&&dist(nearStay,p)<8.5;
  const enter=arrival&&Math.abs(p.speed)<.6;
  $('parkCamp').hidden=!enter;
  $('driveTip').hidden=enter;
  if(enter&&destination?.id===sarova.id)campDirections(false);
  toggle.hidden=enter&&!destination;
  const guide=destination&&routeAdvice(ctx,destination);
  const detail=fork?.choices.length===0?'Track ends':fork?.selected>=0?
    (fork.selected===0?'Left':fork.selected===fork.choices.length-1?'Right':'Middle'):'Fork';
  let label=fork?detail+' · '+Math.round(fork.distance)+' m':'';
  let tip=arrival?'Stop to visit reception':
    fork&&fork.choices.length===0?'U to turn around':fork&&ctx.odometer>4?'Steer left or right to choose a track':
    ctx.odometer<7?'W to drive · A / D to steer · S to reverse':'Space to brake · Drag to look · V to watch';
  choice.hidden=!guide||guide.index<0;
  if(guide){
    const left=guide.arrived?'Here':km(guide.remaining);
    if(distance.textContent!==left)distance.textContent=left;
    if(guide.arrived){
      label=arrival?'Brake here':'Arrived';
      if(!arrival)tip=destination.name+' · Stop and look around';
    }else if(guide.reverse){
      label='Turn around';
      tip='Use U or the turn button to head back';
    }else if(guide.index>=0){
      text('turnChoice',guide.turn+' · '+Math.ceil(fork.distance)+' m');
      const action='Choose the '+guide.turn.toLowerCase()+' branch towards '+destination.name;
      if(choice.title!==action)choice.title=action;
      if(choice.getAttribute('aria-pressed')!==String(guide.selected))
        choice.setAttribute('aria-pressed',String(guide.selected));
      choice.onclick=()=>{if(ctx.fork?.point===fork.point)ctx.selectExit(guide.index)};
      const wrong=!guide.selected&&fork.selected>=0;
      tip=guide.selected?'Turn selected · Keep driving':wrong?'Tap to correct the turn':
        (ctx.odometer<7?'W to drive · ':'')+'Tap the turn or steer at the fork';
    }else{
      tip=guide.remaining<65?'Slow down for '+name.textContent:'Follow the green track';
    }
  }
  if(ctx.yielding&&!arrival&&p.speed>=0)tip=ctx.field?.across?'Herd crossing · Wait for the last one':'Waiting for a clear track';
  $('fork').hidden=!choice.hidden;
  if(ctx.passenger)tip=ctx.pilotStop?'Naserian is waiting · Space to continue':
    ctx.driver.speed<.16&&ctx.guideHold>0?'Naserian has stopped to watch':
    'Riding with Naserian · Space to stop';
  if(enter)label='Reception';
  text('fork',label);
  text('driveTip',tip);
  draw(ctx,guide);
}
export function pedals(keys,unlock){
  for(const button of document.querySelectorAll('[data-key]')){
    const code=button.dataset.key;
    button.onpointerdown=e=>{
      if(e.button!==0)return;
      unlock();button.setPointerCapture(e.pointerId);keys.add(code);button.classList.add('held');
    };
    button.onlostpointercapture=button.onpointercancel=button.onpointerup=()=>{
      keys.delete(code);button.classList.remove('held');
    };
  }
}
