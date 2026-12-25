import {offerKey,receiveKey} from './room-key.js';
import {companion,viewNest,stroll,routeGlance,joinNaturalist} from './garden-walk.js';
import {pauses,campBreaks} from './pauses.js';
import {links,stops,paths,tents,foot} from './camp-layout.js';

const WAYPOINTS={
  desk:['Reception',1.393,-.107],
  pool:['Pool terrace',-.38,-.117],
  isokon:['Isokon Restaurant',2.13,-.105],
  fire:['Fire circle',0,-.235],
  door:['Tent 17',0,-.09],
  jeep:['Jeep',1.08,-.19],
  welcome:['Welcome drink',1.27,-.08],
};
const $=id=>document.getElementById(id);
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const between=(x,z,p)=>Math.hypot(x-p[0],z-p[1]);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

// Start at the nearest point on a path, even if a guest left a guided
// walk halfway along an edge. Shortest paths never cut across the pool.
function project(x,z,open){
  let p;
  for(const edge of links){
    if(!open&&edge.b==='room')continue;
    const hit=foot(edge,x,z);
    if(!p||hit.d<p.d)p={...hit,edge};
  }
  return p;
}
export function itinerary(x,z,destination,open){
  const p=project(x,z,open);
  const dist={[destination]:0},via={};
  let changed=true;
  while(changed){
    changed=false;
    for(const e of links){
      for(const [a,b] of [[e.a,e.b],[e.b,e.a]]){
        if((dist[a]??Infinity)>dist[b]+e.len+.00001){
          dist[a]=dist[b]+e.len;via[a]=b;changed=true;
        }
      }
    }
  }
  const {a,b,len}=p.edge;
  let id=dist[a]+p.t*len<dist[b]+(1-p.t)*len?a:b;
  const points=[];
  if(p.d>.2)points.push([p.x,p.z]);
  while(id){points.push(stops[id]);id=via[id]}
  let total=0;
  for(const point of points){total+=between(x,z,point);[x,z]=point}
  return {points,total};
}
// The guard uses the same path graph as the guest, ending on the lawn
// beside the stairs. Longitudinal distance, not a line of sight across the
// grounds, controls the lead when a visitor pauses or takes a side path.
function escortTrail(from,dest){
  const {points,total}=itinerary(...stops[from],dest,false);
  const edges=[];
  let [x,z]=stops[from],start=0;
  for(const [u,v] of points){
    const dx=u-x,dz=v-z,len=Math.hypot(dx,dz);
    if(len>.001)edges.push({x,z,u,v,dx,dz,len,start});
    start+=len;x=u;z=v;
  }
  function centre(s){
    const e=edges.find(p=>p.start+p.len>=s)??edges.at(-1);
    const t=clamp((s-e.start)/e.len,0,1);
    return [e.x+t*e.dx,e.z+t*e.dz];
  }
  function sample(s){
    const [x,z]=centre(s),a=centre(s-.85),b=centre(s+.85);
    const angle=Math.atan2(b[0]-a[0],b[1]-a[1]);
    const offset=.46+.68*clamp((s-total+3)/3,0,1);
    return {x:x-offset*Math.cos(angle),z:z+offset*Math.sin(angle),angle};
  }
  function progress(x,z){
    let d=Infinity,s=0;
    for(const e of edges){
      const p=foot(e,x,z);
      if(p.d<d){s=e.start+e.len*p.t;d=p.d}
    }
    return {s,d};
  }
  return {total,sample,progress};
}
// A guest can also enter the reserve at the fire before collecting a
// key. Peter walks them to Grace, waits, then takes the path from the desk.
const routes={
  tent:escortTrail('fire','steps'),
  desk:escortTrail('fire','desk'),
  lodge:escortTrail('desk','steps')
};
const guardTrail=g=>routes[g?.route]??routes.tent;
const lead=3.25;
export function waitingGuard(){
  // Stand on the path beside the fire, then walk around the visitor
  // to reach the first garden lantern before they follow.
  return {x:.04,z:-49.98,angle:-.6,s:lead,distance:0,walking:false,approach:true,phase:'ready'};
}
function guide(w,dt,pace,paused){
  const g=w.escort;
  if(!g||!w.night)return;
  const trail=guardTrail(g);
  if(g.approach){
    const p=trail.sample(lead),dx=p.x-g.x,dz=p.z-g.z,d=Math.hypot(dx,dz);
    const desired=paused?Math.atan2(w.x-g.x,w.z-g.z):Math.atan2(dx,dz);
    g.angle+=clamp(wrap(desired-g.angle),-dt*3.25,dt*3.25);
    const step=paused?0:Math.min(d,dt*pace);
    if(d>.001){g.x+=step*dx/d;g.z+=step*dz/d}
    g.distance+=step;g.walking=step>0;g.phase=paused?'waiting':'leading';
    if(d-step<.01)g.approach=false;
    return;
  }
  const before=g.s,guest=trail.progress(w.x,w.z);
  const forward=trail.sample(g.s).angle;
  const gap=guest.s+lead-g.s;
  const waiting=paused||guest.d>1.8||gap<=.00001;
  // Let the visitor catch up. Turn toward them while waiting, then set
  // off only after facing down the path again.
  const facing=Math.atan2(w.x-g.x,w.z-g.z);
  const heading=waiting||g.phase==='arrived'?facing:forward;
  g.angle+=clamp(wrap(heading-g.angle),-dt*3.25,dt*3.25);
  if(!waiting&&Math.cos(wrap(forward-g.angle))>.22){
    g.s=Math.min(trail.total,g.s+Math.min(gap,dt*(pace+.68)));
  }
  const p=trail.sample(g.s);
  g.distance+=Math.hypot(p.x-g.x,p.z-g.z);
  g.x=p.x;g.z=p.z;g.walking=g.s-before>.00001;
  g.phase=g.s>=trail.total?'arrived':waiting?'waiting':'leading';
}
function ground(x,z){
  if(x>36&&x<40&&z<-82.1)return .635*clamp((-z-82.1)/1.5,0,1);
  if(Math.abs(x)<3&&z<-6&&z>-21)return .08;
  if(x<-12)return .08;
  return .045;
}
function drawPlan(w){
  const svg=$('gardenMap');
  const pt=([x,z])=>[x*3.2+160,311+z*3.12];
  let ink='';
  for(let i=1;i<260;i++){
    const x=Math.sin(i*49.3)*52,z=-48+Math.cos(i*6.05)*45;
    const [u,v]=pt([x,z]);
    if(project(x,z,true).d<3.5||x<-11&&z<-30&&z>-70)continue;
    ink+='<circle cx="'+u+'" cy="'+v+'" r="'+(4+i%10)+'" fill="#637348" fill-opacity=".17"/>';
  }
  for(const path of paths)ink+='<polyline stroke="#978568" stroke-width="2.5" points="'+path.map(k=>pt(stops[k]).join(',')).join(' ')+'"/>';
  for(const [,x,z,angle] of tents){
    const [u,v]=pt([x,z]);
    ink+='<path transform="translate('+u+' '+v+') rotate('+(-angle*180/Math.PI)+')" d="M-12,-10 H12 V9 H-12Z M-12,9 0,0 12,9" stroke="#875433" fill="#d2af77"/>';
  }
  ink+='<ellipse cx="77" cy="164" rx="31" ry="17" fill="#92c2b5" stroke="#388d85"/><path d="M130,249 h60 v38 h-60Z M45,105h65v24H45Z" fill="#d1ab72" stroke="#976a3b"/>';
  const here=pt([w.x,w.z]);
  ink+='<polyline id="gardenTrail" fill="none" stroke="#9c3025" stroke-width="4" stroke-linejoin="round" stroke-dasharray="7 4"/>';
  if(w.escort){
    const [u,v]=pt([w.escort.x,w.escort.z]);
    ink+='<circle cx="'+u+'" cy="'+v+'" r="4" fill="#ca8c26" stroke="#fff" stroke-width="1.5"><title>Peter</title></circle>';
  }
  for(const [i,[k,[name]]] of Object.entries(WAYPOINTS).entries()){
    const [u,v]=pt(stops[k]);
    // The driveway, drinks and front desk are close together. Separate
    // their touch areas, keeping a leader to the physical destination.
    const [a,b]=({desk:[161,249],welcome:[215,283],jeep:[127,307]})[k]??[u,v];
    const label=k==='door'?'Tent 17':k==='fire'?'Fire circle':k==='pool'?'Pool':k==='isokon'?'Isokon':k==='desk'?'Reception':'';
    const anchor=k==='pool'||k==='isokon'?'end':'start';
    const tx=a+(anchor==='end'?-19:19);
    ink+=`<g class="gardenPin" role="button" tabindex="0" aria-label="Walk to ${name}" data-pin="${k}">
      <title>${name}</title><path d="M${u} ${v} L${a} ${b}" fill="none" stroke="#28473c" stroke-width="2"/>
      <circle cx="${a}" cy="${b}" r="26" fill="transparent"/>
      <circle class="dot" cx="${a}" cy="${b}" r="14" stroke="#f7efd9" stroke-width="1.5"/>
      <text x="${a}" y="${b+5}" text-anchor="middle" font-size="14" fill="white">${i+1}</text>
      <text class="pinName" x="${tx}" y="${b+4}" text-anchor="${anchor}">${label}</text></g>`;
  }
  svg.innerHTML=ink+`<circle pointer-events="none" cx="${here[0]}" cy="${here[1]}" r="6" stroke-width="2" stroke="#fff" fill="#b84622"/>`;
  function trace(k){
    const points=k?[here,...itinerary(w.x,w.z,k,w.unlocked).points.map(pt)]:[];
    $('gardenTrail').setAttribute('points',points.map(q=>q.join(',')).join(' '));
    for(const pin of svg.querySelectorAll('[data-pin]'))pin.classList.toggle('hover',pin.dataset.pin===k);
    for(const row of $('toward').children)row.classList.toggle('hover',row.dataset.walk===k);
  }
  return (id,row)=>{
    const pin=svg.querySelector('[data-pin="'+id+'"]');
    pin.onclick=()=>row.click();
    pin.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();row.click()}};
    for(const cell of [row,pin]){
      cell.onpointerenter=cell.onfocus=()=>trace(id);
      cell.onpointerleave=cell.onblur=()=>trace(null);
    }
    if(between(w.x,w.z,stops[id])<1.2){
      row.setAttribute('aria-current','location');pin.setAttribute('aria-current','location');
    }
  };
}
export function makeWalk({leave,notify,sound,reduce,fade,checkIn,plans,sunrise,fieldGlass,say,moment,closeLight}){
  const w={active:false,x:0,z:0,yaw:0,pitch:0,y:1.68,hasKey:false,unlocked:false,dusk:false,night:false,escort:null};
  const watch=document.createElement('button');
  watch.id='verandaWatch';watch.className='glass';watch.hidden=true;
  watch.setAttribute('aria-label','Watch the veranda with binoculars');
  watch.title='Watch the veranda (V)';
  watch.innerHTML=$('airWatch').innerHTML;
  $('walkAction').before(watch);
  const daylight=document.createElement('button');
  daylight.id='daylight';daylight.className='glass';daylight.textContent='Daylight';
  daylight.hidden=true;daylight.onclick=()=>{if(w.morning&&w.z<-81)sunrise();else light()};
  $('walkAction').before(daylight);
  let goal='',paused=false,points=[],look=0,tilt=0,hold=false,travel=0,autoLook=true,remaining=0;
  let current='',action=()=>{},text='',entering=false;
  let swam=false,ate=false,veranda=false;
  const near=(id,r)=>between(w.x,w.z,stops[id])<r;
  const face=(angle,p)=>{look=w.yaw+wrap(angle-w.yaw);tilt=p};
  const interlude=campBreaks(w,face,sound);
  function pauseHere(id){
    if(!pauses[id])return;
    stop();hold=false;autoLook=true;
    interlude.begin(id);refresh();
  }
  function stop(){w.handover=null;interlude.leave(true);goal='';paused=false;points=[];entering=false}
  function go(dest){
    if(w.night&&w.escort&&(dest==='door'||dest==='desk')){
      if(!w.hasKey)dest='desk';
      const route=dest==='desk'?'desk':w.z>-31||w.escort.route==='lodge'?'lodge':'tent';
      if((w.escort.route??'tent')!==route){
        Object.assign(w.escort,{route,phase:'ready',approach:true,s:lead,walking:false});
      }
    }
    closeLight();w.handover=null;
    interlude.leave(true);
    if(w.nature&&dest!=='garden')w.nature.phase='leaving';
    if(dest==='fire'&&w.night&&w.escort?.phase==='arrived'){
      w.night=false;w.minute=1080;w.escort=waitingGuard();
    }
    const r=itinerary(w.x,w.z,dest,w.unlocked);
    points=r.points;goal=dest;remaining=r.total;paused=false;autoLook=true;
    entering=dest==='room';
    $('walkMap').close();
    $('toast').hidden=true;
    refresh();
  }
  function skipPath(){
    if(!goal||remaining<=1.8||!points.length)return;
    // Advance along the same path. Leave the last few steps to walk
    // together, with the guard placed on his own matching path.
    fade(410);
    let steps=remaining-.46;
    while(points.length&&steps>0){
      const [u,v]=points[0],d=between(w.x,w.z,points[0]);
      const length=Math.min(d,steps),k=d>0?length/d:1;
      w.x+=(u-w.x)*k;w.z+=(v-w.z)*k;
      remaining-=length;steps-=length;
      if(length===d)points.shift();
    }
    w.y=ground(w.x,w.z)+1.635;
    if(points.length)look=w.yaw=Math.atan2(points[0][0]-w.x,w.z-points[0][1]);
    tilt=w.pitch=-.106;
    if(w.night&&(goal==='door'||goal==='desk')&&w.escort){
      const trail=guardTrail(w.escort);
      const s=Math.min(trail.total,trail.progress(w.x,w.z).s+lead);
      Object.assign(w.escort,trail.sample(s),{s,phase:s===trail.total?'arrived':'leading',approach:false});
    }
    if(goal==='garden')joinNaturalist(w);
    autoLook=true;hold=paused=false;
    refresh();
  }
  function map(){
    hold=false;
    // Viewing the map leaves the guest at the table or in the chair.
    const bind=drawPlan(w);
    $('toward').replaceChildren();
    for(const [i,[id,[name]]] of Object.entries(WAYPOINTS).entries()){
      const m=itinerary(w.x,w.z,id,w.unlocked).total;
      const btn=document.createElement('button');
      btn.dataset.walk=id;
      btn.innerHTML='<span>'+(i+1)+'</span>'+name+'<small>'+(m<1?'Here':Math.round(m)+' m')+'</small>';
      btn.onclick=()=>{
        $('walkMap').close();
        if(id==='door'&&w.night&&w.escort?.phase!=='arrived'&&w.hasKey)follow();
        else go(id);
      };
      $('toward').append(btn);bind(id,btn);
    }
    $('walkMap').showModal();
  }
  function useKey(){
    if(!w.hasKey){go('desk');return}
    w.unlocked=true;
    sound.chime();
    go('room');
  }
  function register(){
    if(w.hasKey)return;
    stop();hold=false;autoLook=true;
    w.hasKey=true;checkIn();
    if(!reduce&&near('desk',3.3)){
      w.handover=offerKey(w);
      say('Grace',w.night?'Here you are. Peter will show you the way to Tent 17.':'Seventeen. Past the pond, take the path on your right.',4800);
    }else{
      sound.keys('take');
      notify('Key 17 collected. Take the path to the right of the pond.',4200);
    }
    refresh();
  }
  function restHere(){
    stop();setSun(1080);
    face(-.617,-.135);
    if(!reduce)$('view').animate([{opacity:0},{opacity:0,offset:.26},{opacity:1}],{duration:1450});
    say('A note from Grace','We’re by the fire. Peter will walk you back to your tent after dark.',5800);
  }
  function sleep(){
    wake();sound.wake();
    if(!reduce)$('view').animate([{opacity:0},{opacity:0,offset:.28},{opacity:1}],{duration:1900,easing:'ease-out'});
  }
  function wake(){
    stop();
    w.night=w.dusk=false;w.minute=360;w.morning=w.justWoke=true;w.escort=null;w.flock=null;
    w.wake={};autoLook=false;
    w.x=38.04;w.z=-89.08;w.y=2.27;
    look=w.yaw=Math.PI-.12;tilt=w.pitch=-.238;
    refresh();
  }
  function natureWalk(){
    if(w.night||w.dusk)setSun(478);
    stop();w.nature=companion();
    [w.x,w.z]=stops.porch;
    w.y=1.637;look=w.yaw=-.96;tilt=w.pitch=-.106;
    go('garden');
  }
  function findWeaver(){
    if(w.night)return;
    autoLook=false;
    const [a,p]=viewNest(w);face(a,p);fieldGlass();
  }
  function watchDeck(){
    const dx=38.55-w.x,dz=-84.79-w.z;
    if(!w.morning||w.z>-86.7||Math.abs(dx)>2)return;
    autoLook=false;
    look=w.yaw=Math.atan2(dx,-dz);
    tilt=w.pitch=Math.atan2(1.212-w.y,Math.hypot(dx,dz));
  }
  function light(){setSun(w.morning||w.dusk?720:1080)}
  function setSun(minute){
    w.minute=clamp(Math.round(minute),360,1110);
    w.dusk=w.minute>=1032;w.morning=w.minute<=444;w.night=false;
    if(w.dusk&&w.nature?.phase==='out'){
      w.nature.phase='leaving';w.nature.ready=false;
      if(goal==='garden')stop();
    }
    w.escort=w.dusk?(w.escort??waitingGuard()):null;
    if(near('fire',5.5)){
      const yaw=Math.atan2(-2-w.x,51+w.z);
      const both=innerWidth<innerHeight?.302:.154;
      face(yaw+(w.dusk?both:0),-.14);
    }
    refresh();
  }
  function follow(){
    if(!w.hasKey){go('desk');return}
    w.minute=1230;w.night=w.dusk=true;w.morning=false;
    w.escort??=waitingGuard();go('door');
  }
  function refresh(){
    const {x,z}=w;
    const byJeep=near('jeep',2.7);
    const atDesk=near('desk',2.45);
    if(!near('welcome',1.24))veranda=false;
    const atTent=near('door',1.55);
    const atFire=Math.hypot(x+2,z+51)<5.45;
    const rest=pauses[w.moment];
    const where=rest?.name??(z>-5?'Drop-off':veranda?'Veranda':z>-21.5?'Reception':x<-13?(z<-56?'Isokon Restaurant':'Pool terrace'):
      atFire?'Fire circle':z<-81.5&&Math.abs(x-38)<3?'Tent 17':x>13?'Tent walk':'Camp gardens');
    if(where!==current){current=where;$('where').textContent=current}
    if($('walkUI').hasAttribute('data-desk')!==atDesk)$('walkUI').toggleAttribute('data-desk',atDesk);
    let btn;
    if(rest){
      const toLunch=w.moment==='pool'&&swam&&!ate&&!w.dusk&&!w.morning;
      btn=w.returning?'Returning':w.approach?'On the way':w.moment==='fireside'&&!w.hasKey?(w.night?'Walk to reception':'Go to reception'):toLunch?'Walk to lunch':rest.action;
      action=()=>{
        if(w.approach)return;
        if(toLunch){go('isokon');return}
        if(w.moment==='fireside'){fade(440);follow();return}
        if(w.moment==='swim')swam=true;
        if(w.moment==='fruit')ate=true;
        if(rest.next){autoLook=true;interlude.begin(rest.next,true)}
        else if(w.moment==='welcome'){interlude.leave(true);go('desk')}
        else if(w.moment==='quiet'){interlude.leave(true);if(w.escort?.phase!=='arrived')follow()}
        else interlude.leave();
        refresh();
      };
    }else if(goal){
      btn=paused?'Resume walk':'Pause walk';
      action=()=>{paused=!paused;autoLook=true;refresh()};
    }else if(w.nature?.ready&&w.nature.phase==='out'&&near('garden',2.6)){
      btn='Watch the nest';action=findWeaver;
    }else if(w.nature?.phase==='out'&&!w.nature.ready){
      btn='Follow Daniel';action=()=>go('garden');
    }else if(veranda&&!w.night){btn='Have a cold drink';action=()=>moment('welcome')}
    else if(atDesk&&!w.hasKey){btn='Take key 17';action=register}
    else if(atDesk&&w.hasKey){btn=w.night?'Walk with Peter':'Walk to Tent 17';action=()=>go('door')}
    else if(w.night&&w.escort.phase!=='arrived'&&!atTent){btn=w.hasKey?'Follow guard':'Walk to reception';action=follow}
    else if(atTent&&!w.unlocked){btn=w.hasKey?'Unlock Tent 17':'Go to reception';action=useKey}
    else if(atFire&&w.dusk){btn='Sit by the fire';action=()=>moment('fireside')}
    else if(atFire){btn='Stay for sunset';action=()=>setSun(1080)}
    else if(byJeep&&(w.hasKey||Math.abs(wrap(w.yaw))>.95)){btn='Get in jeep';action=leave}
    else if(!w.hasKey&&z>-22){btn='Walk to reception';action=()=>go('desk')}
    else if(w.hasKey&&z>-32){btn='Walk to Tent 17';action=()=>go('door')}
    else if(atTent&&w.unlocked&&z>-85.5){btn='Enter Tent 17';action=()=>go('room')}
    else if(near('room',3.5)&&w.night){btn='Sleep until sunrise';action=sleep}
    else if(near('room',3.5)&&w.morning){btn='See the birds';action=()=>go('deck')}
    else if(near('room',3.5)){btn=w.dusk?'Join the fire circle':'Rest until sunset';action=w.dusk?()=>go('fire'):restHere}
    else if(near('pool',3.5)){btn='Sit by the pool';action=()=>moment('pool')}
    else if(near('isokon',3)&&ate){
      if(!w.hasKey){btn='Walk to reception';action=()=>go('desk')}
      else if(!w.unlocked&&!w.dusk){btn='Walk to Tent 17';action=()=>go('door')}
      else{btn='Walk to the fire';action=()=>go('fire')}
    }
    else if(near('isokon',3)){btn=w.dusk?'Join Joseph':w.morning?'Sit at the table':'Sit for lunch';action=()=>moment('lunch')}
    else if(w.hasKey&&!w.unlocked){btn='Walk to Tent 17';action=()=>go('door')}
    else {btn='Walk to the fire';action=()=>go('fire')}
    const phase=w.escort?.phase??'';
    if($('walkUI').dataset.escort!==phase)$('walkUI').dataset.escort=phase;
    daylight.hidden=!!(goal||rest||!w.morning||w.z>=-81);
    const choice='Balloon flight';
    if(daylight.textContent!==choice)daylight.textContent=choice;
    watch.hidden=!w.morning||w.z> -86.7||!w.unlocked;
    const towards=goal==='deck'?'To the veranda':goal==='garden'?'Walk with Daniel':w.night&&goal==='door'?'With Peter to Tent 17':w.night&&goal==='desk'?'With Peter to reception':WAYPOINTS[goal]?.[0]??(entering?'Tent 17':'Veranda');
    const state=rest?(w.night&&w.moment==='fireside'?'After dark  /  With Peter':rest.note):goal?(towards+'  ·  '+Math.ceil(remaining)+' m'):
      w.nature?.ready&&w.nature.phase==='out'?'Garden walk  /  The weaver tree':
      w.morning&&w.z<-81?'First light  /  Tent 17':
      w.night&&phase==='waiting'?'Your guard is waiting':
      atFire&&w.dusk&&!w.hasKey?'Check in for a guided night walk':
      atDesk&&!w.hasKey?'Karibu  /  Welcome to Sarova':
      w.hasKey?'Sarova Mara  /  Key 17':'Sarova Mara  /  On foot';
    if(text!==state){$('walkNote').textContent=state;text=state}
    if($('walkAction').textContent!==btn)$('walkAction').textContent=btn;
    const exit=w.moment==='swim'?'Leave pool':'Stand up';
    if($('standUp').textContent!==exit)$('standUp').textContent=exit;
    $('standUp').hidden=!rest||!rest.seat||w.returning;
    $('walkAction').disabled=$('walkAction').hidden=!!w.approach;
    $('skipPath').hidden=!goal||remaining<=1.8||!!rest;
    if(goal){
      const label='Skip to '+(goal==='door'?'tent':goal==='garden'?'the tree':goal==='room'?'inside':goal==='deck'?'veranda':(WAYPOINTS[goal]?.[0]||'arrival').toLowerCase());
      if($('skipPath').textContent!==label)$('skipPath').textContent=label;
    }
    $('footstep').hidden=!!rest||!!goal;
    $('board').hidden=!byJeep||btn==='Get in jeep'||!!goal;
    if($('walkUI').dataset.destination!==goal)$('walkUI').dataset.destination=goal;
    if($('walkUI').dataset.key!==(w.hasKey?'17':''))$('walkUI').dataset.key=w.hasKey?'17':'';
  }
  function start(){
    swam=ate=false;
    stop();w.nature=w.nest=null;w.minute=840;w.morning=w.dusk=w.night=w.justWoke=w.justReturned=false;w.flock=w.wake=null;w.car=null;w.escort=null;w.active=true;[w.x,w.z]=stops.jeep;look=w.yaw=.197;tilt=w.pitch=.075;w.y=1.67;hold=false;
    refresh();
  }
  function arriving(hour){
    w.minute=clamp(Math.round(hour*60),360,1110);w.dusk=hour>=17.2;w.morning=hour<=7.4;
    if(w.dusk)w.escort=waitingGuard();
    refresh();
  }
  function afterDrive(){
    [w.x,w.z]=stops.fire;
    w.minute=1230;w.dusk=w.night=true;w.morning=false;
    w.escort=waitingGuard();
    w.justReturned=true;
    look=w.yaw=.35;tilt=w.pitch=-.14;
    refresh();
  }
  function checkpoint(){
    const [x,z]=interlude.origin??[w.x,w.z];
    const {yaw,pitch,dusk,night,momentTime,escort}=w;
    return {x,z,yaw,pitch,dusk,night,minute:w.minute,morning:w.morning,escort,goal,paused,momentTime,swam,ate,
      nature:w.nature&&{s:w.nature.s,phase:w.nature.phase,addressed:w.nature.addressed},
      moment:w.returning?'':w.moment};
  }
  function restore(saved){
    start();
    swam=saved.swam===true;ate=saved.ate===true;
    const q=project(saved.x,saved.z,w.unlocked);
    w.x=q.d>1.4?q.x:saved.x;
    w.z=q.d>1.4?q.z:saved.z;
    w.y=ground(w.x,w.z)+1.635;
    w.night=saved.night===true&&(w.hasKey||saved.moment==='fireside'||!!saved.escort);
    w.dusk=saved.dusk===true||w.night;w.morning=saved.morning===true&&!w.dusk;
    w.minute=w.night?1230:Number.isFinite(saved.minute)?clamp(saved.minute,360,1110):w.dusk?1080:w.morning?360:840;
    w.justReturned=w.night;w.justWoke=w.morning;w.wake={};w.escort=w.dusk?waitingGuard():null;
    const g=saved.escort;
    const route=['desk','lodge'].includes(g?.route)?g.route:'tent',trail=routes[route];
    if(w.night&&g&&[g.s,g.angle,g.x,g.z,g.distance].every(Number.isFinite)&&g.s>=0&&g.s<=trail.total){
      // A reload past the steps must keep the guard outside the tent.
      const s=g.phase==='arrived'?trail.total:g.s;
      const p=g.approach?g:trail.sample(s);
      Object.assign(w.escort,{s,route,angle:wrap(g.angle),x:p.x,z:p.z,distance:g.distance,approach:!!g.approach,
        phase:g.phase==='arrived'?'arrived':'waiting'});
    }
    if(saved.nature&&!w.night)w.nature=companion(saved.nature);
    if(saved.moment)interlude.restore(saved.moment,saved.momentTime);
    else if(Object.hasOwn(stops,saved.goal)&&(saved.goal!=='room'||w.unlocked)&&(saved.goal!=='garden'||w.nature)){
      go(saved.goal);paused=!!saved.paused;
    }
    look=w.yaw=wrap(saved.yaw);
    tilt=w.pitch=clamp(saved.pitch,-1.12,1.495);
    refresh();
  }
  function pan(dx,dy){
    if(!dx&&!dy)return;
    autoLook=false;
    look+=dx;tilt=clamp(tilt+dy,-1.12,1.495);
  }
  // On a selected walk, travel along its actual connected segments.
  // On open paths follow the direction the guest is looking instead.
  function roll(extra,keys){
    if(!extra||w.moment||w.speaker||w.handover||hold)return;
    const hadGoal=goal;
    if(goal&&extra<0){paused=true;refresh();return}
    if(!goal&&extra>0&&!w.hasKey&&near('jeep',2.7)&&Math.abs(wrap(w.yaw))<.96){
      go('desk');paused=true;
    }
    const route=goal;
    const wasPaused=paused;
    const manual=route?noKeys:extra>0?forwardKeys:backKeys;
    let amount=Math.abs(extra);
    paused=false;
    while(amount>.00001&&(!route||goal===route)){
      const slice=Math.min(.052,amount);
      step(slice,manual);
      amount-=slice;
    }
    if(route&&goal===route){
      paused=wasPaused;
      if(paused)refresh();
    }
    return !!(route&&!goal||!hadGoal&&route);
  }
  const noKeys=new Set(),forwardKeys=new Set(['KeyW']),backKeys=new Set(['KeyS']);
  function step(dt,keys,observing=false){
    // Keep foot speed, torch and host in time across a dropped frame.
    if(dt>.1){const count=Math.ceil(dt/.083);for(let n=0;n<count;n++)step(dt/count,keys,observing);return}
    const k=(...names)=>names.some(n=>keys.has(n))?1:0;
    if(w.handover){
      if(observing||hold||w.speaker||k('KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown'))w.handover=null;
      else{
        if(k('ArrowRight','ArrowLeft'))pan((k('ArrowRight')-k('ArrowLeft'))*dt*1.8,0);
        const done=receiveKey(w,dt,face,autoLook,sound);
        const speed=1-Math.exp(-dt*11);
        w.yaw+=wrap(look-w.yaw)*speed;w.pitch+=(tilt-w.pitch)*speed;
        if(done)refresh();
        return;
      }
    }
    if(observing){
      if(w.nature)w.nature.step=false;
      const damping=1-Math.exp(-dt*14);
      w.yaw+=wrap(look-w.yaw)*damping;w.pitch+=(tilt-w.pitch)*damping;
      return;
    }
    const turn=k('ArrowRight')-k('ArrowLeft');
    if(turn)pan(turn*dt*1.8,0);
    if(hold||goal&&!paused||k('KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown')){
      if(!$('lightPanel').hidden)closeLight();
    }
    const forward=(hold?1:k('KeyW','ArrowUp'))-k('KeyS','ArrowDown'),right=k('KeyD')-k('KeyA');
    const pace=k('ShiftLeft','ShiftRight')?3.1:1.9;
    let stride=Math.min(dt,.1)*pace,dx=0,dz=0;
    if(w.nature){
      if(w.night||w.dusk||w.moment||w.nature.ready&&Math.hypot(w.x-.1,w.z+24.4)>3.72&&w.z<-20)w.nature.phase='leaving';
      stroll(w,Math.min(dt,.1),paused||!!w.speaker||goal!=='garden'&&!w.nature.ready&&!forward&&!right&&w.z>-24.11,say);
    }
    if(w.moment){
      if(forward||right){interlude.leave(true);refresh();return}
      const age=w.momentTime;
      interlude.update(dt,autoLook);
      if(w.moment==='welcome'&&age<4.29&&w.momentTime>=4.29){
        say('Faith',w.hasKey?'We squeeze fresh passion fruit every morning.':'Grace has your key, just over there.',3400);
      }
      if(w.moment){
        if(w.listening&&w.escort){
          const g=w.escort;
          const desired=Math.atan2(w.listening.x-g.x,w.listening.z-g.z);
          g.angle+=clamp(wrap(desired-g.angle),-dt*1.9,dt*1.9);
          g.walking=false;
        }
        if(!w.approach||!autoLook){
          const damping=reduce?1:1-Math.exp(-dt*10);
          w.yaw+=wrap(look-w.yaw)*damping;w.pitch+=(tilt-w.pitch)*damping;
        }
        refresh();return;
      }
    }
    if(forward||right){
      stop();
      const f=stride/Math.hypot(forward,right);
      let x=w.x+f*(forward*Math.sin(w.yaw)+right*Math.cos(w.yaw));
      let z=w.z+f*(-forward*Math.cos(w.yaw)+right*Math.sin(w.yaw));
      const p=project(x,z,w.unlocked);
      const width=z>-3.25?.54:z<-81.5?.72:x<-12?.9:z>-21?1.24:1.02;
      if(p.d>width){
        x=p.x+(x-p.x)*width/p.d;z=p.z+(z-p.z)*width/p.d;
      }
      // Stay in front of the desk and clear of both hosts.
      if(z<-9.83&&z>-16.2)x=Math.min(1.48,x);
      if(z<-6.78&&z>-8.12)x=Math.max(-.99,x);
      if(z<-8.68&&z>-9.83)x=Math.min(1.19,x);
      dx=x-w.x;dz=z-w.z;
    }else if(goal&&!paused){
      while(points.length&&between(w.x,w.z,points[0])<.044)points.shift();
      if(points.length){
        const [x,z]=points[0],d=between(w.x,w.z,points[0]);
        const a=Math.atan2(x-w.x,w.z-z);
        if(autoLook){
          const blend=points.length>1?clamp(1-d/2,0,1)*.45:0;
          const next=points[1]??points[0];
          let heading=a+blend*wrap(Math.atan2(next[0]-x,z-next[1])-a);
          let gaze=-.044;
          if(goal==='deck'&&w.morning&&!reduce){
            // Look down from the threshold to see the first birds lift.
            const turn=clamp((w.z+89.05)/1.34,0,1);
            gaze=-.24-.23*turn;
            heading+=.135*turn;
            stride*=.64;
          }
          if(goal==='desk'&&!reduce){
            // A brief look at the host as we cross the veranda. Dragging
            // takes the camera back from the guided walk immediately.
            const hello=Math.exp(-((w.z+5.61)**2)/2.3);
            const reception=clamp(1-Math.hypot(w.x-stops.desk[0],w.z-stops.desk[1])/4.6,0,1);
            const headTo=(x,z,gain)=>heading+=gain*wrap(Math.atan2(x-w.x,w.z-z)-heading);
            headTo(-1.47,-7.43,.83*hello*clamp((w.z+7.1)*1.4,0,1));
            headTo(3,-13,.92*reception);
            gaze-=hello*.125+reception*.044;
            stride*=1-.19*hello;
          }
          if(goal==='garden'&&w.nature?.phase==='out'){
            const g=routeGlance(w,heading);
            heading=g.heading;gaze=g.pitch;stride*=g.rate;
          }
          if(w.night&&(goal==='door'||goal==='desk')&&w.escort.phase!=='arrived'){
            const g=w.escort;
            const bearing=Math.atan2(g.x-w.x,w.z-g.z);
            if(g.approach||Math.hypot(g.x-w.x,g.z-w.z)<.92){heading=bearing;stride=0}
            else heading+=.72*clamp(wrap(bearing-heading),-.52,.52);
          }
          face(heading,w.night&&goal==='door'?-.14:gaze);
          stride*=Math.max(goal==='desk'?.53:.12,Math.cos(wrap(w.yaw-a)));
        }
        if(w.night&&w.escort?.approach&&(goal==='door'||goal==='desk'))stride=0;
        stride=Math.min(stride,d);
        dx=stride*(x-w.x)/d;dz=stride*(z-w.z)/d;
        remaining=Math.max(0,remaining-stride);
      }else{
        if(autoLook){
          const [,a,p]=WAYPOINTS[goal]??['',goal==='room'?-.765:Math.PI,-.11];
          if(goal==='garden'&&w.nature?.phase==='out')face(...viewNest(w));
          else if(goal==='deck'&&w.morning)face(Math.PI+.13,-.79);
          else face(a,p);
        }
        const arrived=goal;
        stop();
        veranda=arrived==='welcome';
        if(arrived==='desk'&&!w.hasKey)say('Grace','Karibu. I’ve got Tent 17 ready for you.',3600);
        if(arrived==='room'&&!w.night&&!w.morning&&!w.dusk)say('A note from Grace','Settle in. We’ll light the fire at sunset.',3900);
      }
    }
    w.x+=dx;w.z+=dz;
    const delta=Math.hypot(dx,dz),phase=travel;
    guide(w,dt,pace,paused||(goal!=='door'&&goal!=='desk'&&!delta));
    travel+=delta;
    if(Math.floor(travel/.82)!==Math.floor(phase/.82))sound.step(w.z<-82||w.z>-20&&w.z<-6);
    const damping=reduce?1:1-Math.exp(-dt*(goal&&autoLook?5:10));
    w.yaw+=wrap(look-w.yaw)*damping;w.pitch+=(tilt-w.pitch)*damping;
    const y=ground(w.x,w.z)+1.635+(reduce||delta<.001?0:Math.sin(travel*7.66)*.031);
    w.y+=(y-w.y)*(reduce?1:1-Math.exp(-dt*15));
    refresh();
  }
  $('mapOpen').onclick=map;
  $('skipPath').onclick=skipPath;
  $('standUp').onclick=()=>{autoLook=true;interlude.leave(w.approach);refresh()};
  $('walkAction').onclick=()=>action();
  $('board').onclick=leave;
  const move=$('footstep');
  move.onpointerdown=e=>{e.preventDefault();move.setPointerCapture(e.pointerId);hold=true};
  move.onlostpointercapture=move.onpointercancel=move.onpointerup=()=>{hold=false};
  window.addEventListener('blur',()=>{hold=false});
  function faceGuide(id){
    stop();autoLook=false;
    const driver=id==='driver';
    w.speaker=id;
    [w.x,w.z]=stops.porch;
    const [u,v]=driver?[3.92,-3.61]:[-4.21,-4.18];
    face(Math.atan2(u-w.x,w.z-v)-(innerWidth>innerHeight?.12:0),driver?-.083:-.135);
  }
  function faceGuest(id,person){
    if(!(id==='escort'&&w.moment==='fireside'))stop();
    autoLook=false;hold=false;
    if(!person)return;
    w.speaker=id;
    const {x,z,height}=person,d=Math.hypot(w.x-x,w.z-z);
    face(Math.atan2(x-w.x,w.z-z)-(innerWidth>innerHeight?.094:0),Math.atan2(height-w.y,d)-(id==='drinks'?.16:innerWidth>innerHeight?.055:.154));
  }
  return Object.assign(w,{roll,skipPath,route:()=>goal,walking:()=>!!goal&&!paused,watchSky:face,restHere,aim(dx,dy){autoLook=false;look=w.yaw+dx;tilt=clamp(w.pitch+dy,-1.12,1.495)},start,stop,useKey,sleep,natureWalk,findWeaver,arriving,setSun,watchDeck,checkpoint,restore,pauseHere,pan,step,map,go,afterDrive,faceGuide,faceGuest,register,follow,action:()=>action(),recenter(){
    autoLook=true;
    if(w.nature?.ready&&w.nature.phase==='out'){face(...viewNest(w));return}
    const seat=pauses[w.moment]?.seat;face(seat?.[3]??0,seat?.[4]??0);
  }});
}
