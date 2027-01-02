import {lionCamera,malePortrait} from './lion-camera.js';
import takes from './radio-takes.json' with {type:'json'};
import {treelineCamera} from './treeline-camera.js';
import {youngCamera} from './young-camera.js';
import vehicles from './road-vehicles.json' with {type:'json'};
import {aimAt} from './signals.js';
import {clamp,dist} from './reserve.js';
import {wrap} from './wheel.js';
import {beginMemory,sampleMemory} from './rewind.js';
import {canOrbit,wildlifeView} from './replay-orbit.js';
const {min,max,hypot}=Math;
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
  lion:['Paradise Plain','Male lion','One ear turns. A male lion rises from the grass.',[]],
  cubs:['Paradise Plain','A small greeting','A restless cub tries to coax its mother into playing.',
    [[.63,'Naserian','Look at the little one.']]],
  spar:['Keekorok plains','The clack of horns','Two bulls test each other as the herd grazes.',
    [[.54,'Leah','They’re lowering their heads. Listen.'],[9.84,'Naserian','Look at the others. They haven’t stopped eating.']]],
  gazelle:['Mara Triangle','Four feet in the air','A flick of the tail. A pause. Watch the legs.',
    [[.42,'Naserian','Watch the gazelle with the long horns.'],[9.19,'Daniel','That leap is called stotting.']]],
  family:['Keekorok plains','Keeping up','A mother turns back for her calf in the morning light.',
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
  if(id==='road')return {...e,id,land,title:'Wildebeest on the road',copy,lines,time,frames:vehicles};
  return {...e,id,land,title:({"stand":"Lioness and wildebeest","spotted":"Leopard in the branches","hunt":"Lioness and zebra","cubs":"Lioness and cub","spar":"Wildebeest sparring","gazelle":"A leaping gazelle","family":"Elephants and calf","pod":"Hippos at the bend","browse":"A browsing giraffe","giraffe":"Giraffes at dusk"})[id]||title,copy,lines,time};
});
const order=['cubs','family','lion','hunt','spotted','giraffe','stand','road','pod','browse','gazelle','spar','stripes','reeds','whoop'];
export const reportRows=reports.slice().sort((p,q)=>order.indexOf(p.id)-order.indexOf(q.id))
  .map(e=>['report-'+e.id,e.time,e.title,e.land+'  ·  '+e.copy]);
export const getReport=id=>reports.find(e=>e.id===id);
export function startReport(ctx,entry,previous){
  const guided=entry.id==='road';
  ctx.traffic.length=0;ctx.passenger=true;ctx.hour=entry.minutes/60;
  ctx.log={entry,previous,guided,sec:0,nextLine:0,paused:false,follow:true};
  if(entry.frames){beginMemory(ctx);return}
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
  if(entry.id==='lion'){
    const male=ctx.creatures.find(a=>a.id===entry.actors[0]);
    if(male){
      const {x,z}=male;
      // Short stems in the hollow where he was sleeping.
      ctx.log.grazingLane=(X,Z)=>{
        const bed=1-((X-x)/2.78)**2-((Z-z+.45)/3.16)**2;
        const track=.77*(1-((X-x+.91)/2.41)**2-((Z-z+4.7)/6.39)**2);
        const u=clamp(max(bed,track),0,1);
        return .95*u*u*(3-2*u);
      };
    }
  }
  if(entry.id==='hunt'){
    // Two cropped patches at the edges of the tall cover. The long
    // grass between them still hides her until she breaks into a run.
    ctx.log.grazingLane=(X,Z)=>{
      const x=X-entry.x,z=Z-entry.z+30;
      const u=clamp(1-Math.min(((x+28)/5)**2+((z+3)/3.7)**2,((x-3)/5)**2+(z/3.6)**2),0,1);
      return .77*u*u*(3-2*u);
    };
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
// The parked replays use a seed and an absolute reserve clock. In
// the two kinds of moving replay, sample the vehicles on that same
// clock. A long scrub costs one population update in either direction.
function sampleReport(ctx){
  const {entry,sec}=ctx.log;
  if(entry.frames)sampleMemory(ctx);
  else ctx.advance(0,0,0,true,entry.start+sec);
}
export function advanceReport(ctx,elapsed,say){
  const log=ctx.log,{entry}=log;
  if(log.paused)return;
  const sec=min(entry.length,log.sec+max(0,elapsed));
  if(sec!==log.sec){
    log.sec=sec;
    sampleReport(ctx);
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
  if(entry.id==='lion')return malePortrait(ctx,aspect,a,sec);
  if(entry.id==='stand'||entry.id==='hunt')return lionCamera(ctx,aspect,a,b,sec);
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
    const x=entry.x+(river?3.95:-3.5),z=entry.z-(river?10.8:23.5);
    const water=river?(ctx.water?.(a.x,a.z)?.y??ctx.height(a.x,a.z)):0;
    const eye={x,z,y:river?water+.61:ctx.height(x,z)+.96};
    let tx,tz,ty,width,height;
    if(river){
      // Hold on the first wake before looking across for the answer.
      const near=ramp(.18,3.19),wide=ramp(9.19,14.7);
      const follow=.21-.189*near+.932*ramp(6.18,8.12)-.47*wide;
      const muzzle=(q,dir)=>q[dir]+1.36*q.size*(dir==='x'?Math.cos(q.angle):-Math.sin(q.angle));
      tx=muzzle(a,'x')*(1-follow)+muzzle(b,'x')*follow;
      tz=muzzle(a,'z')*(1-follow)+muzzle(b,'z')*follow;
      ty=water+.094+.107*near-.118*wide;
      width=5.64-3.03*near+4.68*wide;
      height=2.84-1.39*near+2.23*wide;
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
  if(entry.id==='family'){
    // Start clear of the passing adult, then track alongside the running calf.
    // The visitor can still pan, use binoculars, and return to the jeep.
    const x=entry.x-9.25-9.16*(1-ramp(4.65,9.72)),z=entry.z-26.6;
    const eye={x,z,y:ctx.height(x,z)+1.17};
    const near=ramp(6.04,9.93)*(1-ramp(12.59,16.35));
    const leave=ramp(12.48,14.93);
    const pass=1-ramp(1.94,4.15);
    const spread=ramp(1.94,4.15)*(1-ramp(5.9,9.35));
    const adult=.27+.24*spread-.23*pass;
    const tx=b.x+(a.x-b.x)*adult+.51-.08*spread+.773*leave-.144*near;
    const tz=b.z+(a.z-b.z)*adult;
    const d=hypot(tx-x,tz-z);
    const target=ctx.height(tx,tz)+1.563-.47*pass+.046*near;
    const base=(56+max(0,1.55-aspect)*25)*Math.PI/360;
    // Clearance for both the raised tusks and the last forefoot.
    // In portrait, hold both animals inside the sides of the lens.
    const height=5.62-2.29*pass+2.26*spread-1.67*near-.27*leave;
    const width=8.72-3.99*pass+6.17*spread+1.8*spread*pass-2.64*near-.57*leave;
    const zoom=2*d*Math.tan(base)/max(height,width/aspect);
    return wildlifeView(ctx,eye,tx,tz,target,clamp(zoom,.57,11));
  }
  const weight=.53;
  const target={...a,x:a.x+weight*(b.x-a.x),z:a.z+weight*(b.z-a.z),size:1};
  if(camera&&span>4.6)Object.assign(target,a);
  const p=aimAt(ctx,target);
  const room=entry.id==='spar'?9:11;
  const zoom=clamp(1.24*range/max(room,span+6.25),1.07,7.1);
  const gear=min(1,Math.pow(aspect/1.42,.61));
  return {yaw:wrap(p.yaw),pitch:p.pitch+.007,zoom:max(1,zoom*gear),lift:1};
}
const $=id=>document.getElementById(id);
export function moveToFrame(ctx,value){
  const r=ctx.log,entry=r.entry;
  const at=clamp(+value,0,entry.length);
  r.sec=at;
  sampleReport(ctx);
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
