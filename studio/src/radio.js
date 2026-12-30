import takes from './radio-takes.json' with {type:'json'};
import {treelineCamera} from './treeline-camera.js';
import {youngCamera} from './young-camera.js';
import {aimAt,guideDrive} from './signals.js';
import {clamp,dist} from './reserve.js';
import {wrap} from './wheel.js';
import {beginMemory,sampleMemory} from './rewind.js';
import {canOrbit,wildlifeView} from './replay-orbit.js';
const {min,max,hypot,abs}=Math;
const stories={
  stripes:['Paradise Plain','Zebra and foal','A distracted foal draws its mother back through the herd.',
    [[.6,'Naserian','Can you see the smaller one? Follow the tips of its ears.']]],
  reeds:['Mara River','Crocodile in the current','Watch the ridges behind the eyes. See how slowly they disappear.',
    [[.45,'Naserian','There. Two eyes just above the water.'],[6.55,'Naserian','Keep watching that patch of water.']]],
  whoop:['Mara North','Spotted hyena','At the edge of the track, a spotted hyena calls before moving on.',
    [[.45,'Daniel','Watch what happens when the head drops.'],[10.08,'Daniel','Look at the slope from the shoulders to the hips.']]],
  stand:['Keekorok plains','A sudden silence','One animal turns back when the herd scatters.',
    [[.34,'Leah','Look for the one that lifts its head.'],[4.47,'Naserian','Wait. Listen.'],[10.36,'Leah','He’s turned. Watch her step aside.']]],
  spotted:['Talek River','A flick of white','Look below the branch. One pale tip gives her away.',
    [[.28,'Naserian','Look under that branch. Just the end of her tail.'],[16.01,'Naserian','Look how low she moves through the grass.']]],
  road:['Sekenani Gate','The last one across','Ride with Naserian. Watch both verges as she slows.',
    [[.65,'Naserian','Look to the right. Their path runs across ours.'],[12.36,'Naserian','I’ll stay back. Let them through.'],[18.53,'Naserian','One last look before we go.']]],
  hunt:['Paradise Plain','Out of the grass','A shape in the shade. Then the whole plain is moving.',
    [[.27,'Leah','Look low. Watch where the stripes break.'],[6.3,'Naserian','There she goes!']]],
  cubs:['Paradise Plain','A small greeting','A restless cub tries to coax its mother into playing.',
    [[.63,'Naserian','Look at the little one.']]],
  spar:['Keekorok plains','The clack of horns','Two bulls test each other as the herd grazes.',
    [[.54,'Leah','They’re lowering their heads. Listen.'],[9.84,'Naserian','Look at the others. They haven’t stopped eating.']]],
  gazelle:['Mara Triangle','Four feet in the air','A flick of the tail. A pause. Watch the legs.',
    [[.42,'Naserian','Watch the gazelle with the long horns.'],[9.19,'Daniel','That leap is called stotting.']]],
  family:['Keekorok plains','Keeping up','A mother turns back for her calf in the late light.',
    [[.65,'Naserian','Look at the little one.']]],
  pod:['Mara North','Across the water','A hippo surfaces in a quiet bend. Listen for the reply.',
    [[.66,'Naserian','Wait. Listen.'],[8.38,'Daniel','That’s the one on the left answering.']]],
  browse:['Sekenani savanna','The last green tip','A giraffe pauses over a thorny branch.',
    [[.48,'Daniel','Keep your eyes on the very end of that branch.'],[7.31,'Daniel','Did you see it spring back?']]],
  giraffe:['Paradise Plain','The long stride','Follow the movement of two giraffes in the evening.',
    [[.55,'Daniel','Watch just one side. Both legs move together.']]]
};
export const reports=Object.entries(stories).map(([id,[land,title,copy,lines]])=>{
  const e=takes[id],h=Math.floor(e.minutes/60),time=(h%12||12)+':'+String(e.minutes%60).padStart(2,'0')+(h>=12?' pm':' am');
  return {...e,id,land,title:({"stand":"Lioness and wildebeest","spotted":"Leopard in the branches","road":"Wildebeest on the road","hunt":"Lioness and zebra","cubs":"Lion and cub","spar":"Wildebeest sparring","gazelle":"A leaping gazelle","family":"Elephants and calf","pod":"Hippos at the bend","browse":"A browsing giraffe","giraffe":"Giraffes at dusk"})[id]||title,copy,lines,time};
});
const order=['cubs','family','hunt','spotted','giraffe','stand','road','pod','browse','gazelle','spar','stripes','reeds','whoop'];
export const reportRows=reports.slice().sort((p,q)=>order.indexOf(p.id)-order.indexOf(q.id))
  .map(e=>['report-'+e.id,e.time,e.title,e.land+'  ·  '+e.copy]);
export const getReport=id=>reports.find(e=>e.id===id);
export function startReport(ctx,entry,previous){
  const guided=entry.id==='road';
  ctx.traffic.length=0;ctx.passenger=true;ctx.hour=entry.minutes/60;
  ctx.log={entry,previous,guided,sec:0,nextLine:0,paused:false,follow:true};
  if(entry.personal){beginMemory(ctx);return}
  if(guided)ctx.meetJeep?.(234);
  ctx.advance(0,0,0,false,entry.start);
  if(entry.id==='cubs'||entry.id==='stripes'){
    const adult=ctx.creatures.find(a=>a.id===entry.actors[0]);
    if(adult){
      const {x,z}=ctx.log.nursery??={x:adult.x,z:adult.z};
      const cub=entry.id==='cubs';
      ctx.log.grazingLane=(X,Z)=>{
        const dx=X-x+(cub?1.2:0),dz=Z-z+(cub?-1:2.6);
        const u=clamp((1-(dx*dx+dz*dz)/(cub?22:38))/.72,0,1);
        return .98*u*u*(3-2*u);
      };
    }
  }
  if(entry.id==='family'){
    // A worn strip along the herd's route. The grass stays short in
    // world space even as the camera follows the calf or seeks back.
    const calf=ctx.creatures.find(a=>a.id===entry.actors[1]);
    if(calf){
      const {x,z,angle}=calf,c=Math.cos(angle),s=Math.sin(angle);
      ctx.log.grazingLane=(X,Z)=>{
        const dx=X-x,dz=Z-z;
        const along=(dx*c-dz*s-6.8)/13,across=(dx*s+dz*c-1.1)/4.84;
        const u=clamp((1-along*along-across*across)/.75,0,1);
        return .88*u*u*(3-2*u);
      };
    }
  }
}
// The replay contains only a road position, population seed and starting
// time. Wildlife, viewfinder, driver brakes and sound run in the game.
export function advanceReport(ctx,elapsed,say){
  const log=ctx.log,{entry,guided}=log;
  let remaining=log.paused?0:min(elapsed,entry.length-log.sec);
  if(entry.personal){
    log.sec+=Math.max(0,remaining);
    sampleMemory(ctx);
    if(log.sec>=entry.length-.0001){log.paused=true;log.done=true}
    return;
  }
  while(remaining>1e-7){
    const dt=min(1/12,remaining);
    remaining-=dt;log.sec+=dt;
    const gas=guided?guideDrive(ctx,dt):0;
    ctx.advance(dt,gas,0,!guided,entry.start+log.sec);
  }
  const line=entry.lines[log.nextLine];
  if(line&&log.sec>=line[0]){
    log.nextLine++;say(line[1],line[2],entry.id==='reeds'?3470:2980);
  }
  if(log.sec>=entry.length-.0001){log.paused=true;log.done=true}
}
export function reportFrame(ctx,aspect,camera=false){
  const log=ctx.log,{entry,sec}=log;
  if(entry.personal)return log.original;
  if(log.guided)return {yaw:0,pitch:0,zoom:1,lift:0};
  const a=ctx.creatures.find(a=>a.id===entry.actors[0]);
  const b=ctx.creatures.find(a=>a.id===entry.actors[1])||a;
  if(!a)return {yaw:0,pitch:0,zoom:1,lift:1};
  const range=dist(a,ctx.driver),span=dist(a,b);
  const fight=entry.id==='stand',chase=entry.id==='hunt';
  if(entry.id==='stripes'||entry.id==='cubs')return youngCamera(ctx,aspect,a,b,sec);
  if(entry.id==='browse'||entry.id==='spotted'||entry.id==='giraffe')return treelineCamera(ctx,aspect,a,b,sec);
  if(entry.id==='whoop'||entry.id==='reeds'){
    const river=entry.id==='reeds',p=aimAt(ctx,a,river);
    const t=clamp((sec-.52)/4.34,0,1);
    const framing=river?6.41-2.48*t*t*(3-2*t):6.75+(a.stride||0)*1.98;
    const gear=min(1,Math.pow(aspect/1.51,.83));
    return {yaw:p.yaw,pitch:p.pitch+(river?-.07/range:0),zoom:clamp(range*1.25/framing*gear,1,river?15.35:10),lift:1};
  }
  const ramp=(a,b)=>{const k=clamp((sec-a)/(b-a),0,1);return k*k*(3-2*k)};
  if(entry.id==='gazelle'||entry.id==='pod'){
    const river=entry.id==='pod';
    const x=entry.x+(river?5.15:-3.5),z=entry.z-(river?9.2:23.5);
    const water=river?(ctx.water?.(a.x,a.z)?.y??ctx.height(a.x,a.z)):0;
    const eye={x,z,y:river?water+1.02:ctx.height(x,z)+.96};
    let tx,tz,ty,width,height;
    if(river){
      // Hold on the first wake before looking across for the answer.
      const near=ramp(.18,3.19),wide=ramp(9.19,14.7);
      const follow=.21-.189*near+.932*ramp(5.42,7.56)-.47*wide;
      const muzzle=(q,dir)=>q[dir]+1.36*q.size*(dir==='x'?Math.cos(q.angle):-Math.sin(q.angle));
      tx=muzzle(a,'x')*(1-follow)+muzzle(b,'x')*follow;
      tz=muzzle(a,'z')*(1-follow)+muzzle(b,'z')*follow;
      ty=water+.178;
      width=7.75-4.31*near+6.65*wide;
      height=3.71-1.91*near+3.15*wide;
    }else{
      // Allow the leap to clear the horizon. Settle on the buck as
      // its companions finish their shorter bounds.
      const spring=ramp(3.61,5.91),rest=ramp(8.14,11.61);
      const lead=.24+.41*spring-.46*rest;
      tx=a.x+lead*Math.cos(a.angle);tz=a.z-lead*Math.sin(a.angle);
      ty=ctx.height(a.x,a.z)+.59+.28*spring-.223*rest;
      width=2.86+2.34*spring-2.42*rest;
      height=1.62+1.14*spring-1.05*rest;
    }
    const d=hypot(tx-x,tz-z);
    const base=(56+max(0,1.55-aspect)*25)*Math.PI/360;
    const zoom=2*d*Math.tan(base)/max(height,width/aspect);
    return wildlifeView(ctx,eye,tx,tz,ty,clamp(zoom,.57,13));
  }
  if(chase&&!camera){
    const left=aimAt(ctx,a),right=aimAt(ctx,b);
    const spread=wrap(right.yaw-left.yaw);
    const release=ramp(8.44,11.82);
    const wide=ramp(3.35,5.84);
    const distB=dist(ctx.driver,b);
    const centre=(.392+.092*wide)*(1-release);
    // Frame actual angles, not half the distance between the animals.
    // At the end of the burst, let the zebras run out of the shot and
    // come to rest on the lioness as she catches her breath.
    const screen=2*Math.tan((56+max(0,1.55-aspect)*25)*Math.PI/360)*aspect;
    const cover=max(.012,Math.abs(spread))*(1-release)+(
      5.97+1.51*wide-1.31*release)/min(range,distB);
    const power=screen/(2*Math.tan(min(1.19,cover*.607)));
    return {yaw:wrap(left.yaw+spread*centre),pitch:left.pitch+centre*(right.pitch-left.pitch)-.343/range,
      zoom:clamp(power,1,9.45),lift:1};
  }
  if(entry.id==='family'){
    // A stationary wildlife camera. The herd moves past the lens.
    // The visitor can still pan, use binoculars, and return to the jeep.
    const x=entry.x-9.25,z=entry.z-26.6;
    const eye={x,z,y:ctx.height(x,z)+1.09};
    const near=ramp(6.04,10.01)*(1-ramp(10.85,14.88));
    const leave=ramp(10.66,12.94);
    const pass=1-ramp(.8,3.61);
    const spread=ramp(.98,4.3)*(1-ramp(5.9,9.35));
    const adult=.27+.24*spread;
    const tx=b.x+(a.x-b.x)*adult+.51-.08*spread+.773*leave-.144*near;
    const tz=b.z+(a.z-b.z)*adult;
    const d=hypot(tx-x,tz-z);
    const target=ctx.height(tx,tz)+1.563+.135*pass;
    const base=(56+max(0,1.55-aspect)*25)*Math.PI/360;
    // Clearance for both the raised tusks and the last forefoot.
    // In portrait, hold both animals inside the sides of the lens.
    const height=5.62+.39*pass+1.82*spread-1.46*near-.27*leave;
    const width=8.72+5.14*spread-2.41*near-.57*leave;
    const zoom=2*d*Math.tan(base)/max(height,width/aspect);
    return wildlifeView(ctx,eye,tx,tz,target,clamp(zoom,.57,8));
  }
  const weight=fight?.701-.185*ramp(2.23,6.32):.53;
  const target={...a,x:a.x+weight*(b.x-a.x),z:a.z+weight*(b.z-a.z),size:1};
  if(fight)target.kind='Wildebeest';
  if(camera&&span>4.6){
    const who=fight&&sec<4?b:a;
    Object.assign(target,who);
  }
  const p=aimAt(ctx,target);
  // Lead the chase, then leave a little negative space as they separate.
  if(!camera&&fight){
    const clock=ramp(4.6,9.61)*(1-ramp(11.3,17.9));
    const width=span+6.3-3.07*clock;
    const targetDist=dist(ctx.driver,target);
    const portrait=min(1,Math.pow(aspect/1.52,.73));
    const lens=clamp(targetDist*1.658/width*portrait,1,9);
    return {yaw:p.yaw,pitch:p.pitch-.367/max(2,targetDist),zoom:lens,lift:1};
  }
  const room=entry.id==='spar'?9:fight?9.2:11;
  const base=clamp(1.24*range/max(room,span+6.25),1.07,7.1);
  const zoom=chase?clamp(1.38*range/18,1.41,3.61):base;
  const gear=min(1,Math.pow(aspect/1.42,.61));
  return {yaw:wrap(p.yaw),pitch:p.pitch+.007,zoom:max(1,zoom*gear),lift:1};
}
const $=id=>document.getElementById(id);
// On a reverse seek the jeep also needs to return to the same lane.
// The wildlife is evaluated from its original seed and the replay clock.
// Ordinary scenery never consults this clock.
export function moveToFrame(ctx,value){
  const r=ctx.log,entry=r.entry;
  const at=clamp(+value,0,entry.length);
  if(r.guided){
    if(at<r.sec){
      ctx.rejoin(entry,entry.start);
      ctx.traffic.length=0;ctx.odometer=0;
      Object.assign(ctx.driver,{x:entry.x,z:entry.z,angle:entry.angle});
      ctx.meetJeep?.(234);r.sec=0;
      ctx.advance(0,0,0,false,entry.start);
    }
    r.paused=r.done=false;
    advanceReport(ctx,at-r.sec,()=>{});
  }else{
    r.sec=at;
    if(entry.personal){r.paused=true;advanceReport(ctx,0,()=>{})}
    else ctx.advance(0,0,0,true,entry.start+at);
  }
  r.paused=true;r.done=at>=entry.length-.0001;
  r.nextLine=entry.lines?.filter(line=>line[0]<=at).length||0;
}
export function logPanel(log){
  const hidden=!log;
  if($('reportUI').hidden!==hidden)$('reportUI').hidden=hidden;
  if(!log)return;
  const {entry}=log;
  const title=entry.land+'  /  '+entry.time+'  /  '+(entry.green?'Green season':'Dry season')+(entry.rain?'  /  Rain':'');
  if(!log.drawn||$('reportUI').dataset.current!==entry.id||$('reportLabel').textContent!==title||$('reportTitle').textContent!==entry.title){
    log.drawn=true;$('reportUI').dataset.current=entry.id;
    $('reportTag').textContent=entry.personal?'My drive  /  Replay':'Wildlife  /  Replay';
    $('reportUI').setAttribute('aria-label',entry.personal?'My drive':'Wildlife');
    $('reportDrive').textContent=entry.personal&&log.home?'Return to my stay':'Drive here';
    $('returnTrip').hidden=!!entry.personal||!log.home;
    $('returnTrip').title=log.home?'Back to '+log.home.title:'Return to my trip';
    const opening=log.home?.kind==='intro';
    $('returnTrip').querySelector('span').textContent=opening?'Back':'My trip';
    $('returnTrip').setAttribute('aria-label',opening?'Return to the opening screen':'Return to my trip');
    $('replaySeek').max=entry.length;
    $('keepDrive').hidden=!entry.personal||!!log.kept;
    const hasOrbit=!entry.personal&&canOrbit(entry.id);
    $('reportUI').toggleAttribute('data-orbit',hasOrbit);
    $('reportOrbit').hidden=!hasOrbit;
    $('reportLabel').textContent=title;
    $('reportTitle').textContent=entry.title;
  }
  const action=log.done?'Replay':log.paused?(log.sec===0?'Play':'Resume'):'Pause';
  const clear=canOrbit(entry.id)&&(log.sec>3.72||!!log.orbit?.active)&&!log.done;
  if($('reportUI').hasAttribute('data-clear')!==clear)$('reportUI').toggleAttribute('data-clear',clear);
  if($('reportToggle').textContent!==action)$('reportToggle').textContent=action;
  const orbit=!!log.orbit?.active;
  if($('reportOrbit').getAttribute('aria-pressed')!==String(orbit)){
    $('reportOrbit').setAttribute('aria-pressed',orbit);
    $('reportOrbit').title=orbit?'Exit orbit (O)':'Pause and orbit this moment (O)';
    $('reportPhoto').hidden=$('reportCopy').hidden=!orbit;
    $('reportDrive').hidden=orbit;
  }
  if($('moreReports').hidden!==(!!entry.personal||orbit))$('moreReports').hidden=!!entry.personal||orbit;
  $('replaySeek').value=log.sec;
  if(log.whole!==Math.floor(log.sec)){
    log.whole=Math.floor(log.sec);
    $('replaySeek').setAttribute('aria-valuetext',log.whole+' of '+Math.ceil(entry.length)+' seconds');
  }
  $('reportProgress').style.transform='scaleX('+log.sec/entry.length+')';
  if($('followReport').hidden!==log.follow)$('followReport').hidden=log.follow;
}
