import takes from './radio-takes.json' with {type:'json'};
import {aimAt,guideDrive} from './signals.js';
import {clamp,dist} from './reserve.js';
import {wrap} from './wheel.js';
import {beginMemory,sampleMemory} from './rewind.js';
const {min,max,hypot,abs}=Math;
const stories={
  stripes:['Paradise Plain','Zebra and foal','Look between the adults for the small set of ears.',
    [[.6,'Naserian','Can you see the smaller one? Follow the tips of its ears.']]],
  reeds:['Mara River','Crocodile in the current','Watch the ridges behind the eyes. See how slowly they disappear.',
    [[.45,'Naserian','There. Two eyes just above the water.'],[6.55,'Naserian','Keep watching that patch of water.']]],
  whoop:['Mara North','Spotted hyena','At the edge of the track, a spotted hyena calls before moving on.',
    [[.45,'Daniel','Watch what happens when the head drops.'],[10.08,'Daniel','Look at the slope from the shoulders to the hips.']]],
  stand:['Keekorok plains','A sudden silence','One animal turns back when the herd scatters.',
    [[.34,'Leah','Look for the one that lifts its head.'],[4.47,'Naserian','Wait. Listen.'],[10.36,'Leah','He’s turned. Watch her step aside.']]],
  spotted:['Talek River','A flick of white','Look below the branch. One pale tip gives her away.',
    [[.28,'Naserian','Look under that branch. Just the end of her tail.'],[7.26,'Daniel','Watch how she shifts her weight forwards.'],[16.01,'Naserian','Look how low she moves through the grass.']]],
  road:['Sekenani Gate','The last one across','Ride with Naserian. Watch both verges as she slows.',
    [[.65,'Naserian','Look to the right. Their path runs across ours.'],[12.36,'Naserian','I’ll stay back. Let them through.'],[18.53,'Naserian','One last look before we go.']]],
  hunt:['Paradise Plain','Out of the grass','A shape in the shade. Then the whole plain is moving.',
    [[.27,'Leah','Look low. Watch where the stripes break.'],[6.3,'Naserian','There she goes!']]],
  cubs:['Paradise Plain','A small greeting','A cub pads through the grass towards a resting male.',
    [[.46,'Naserian','Watch the little one on the left.'],[9.71,'Daniel','See him turn back as the cub moves away?']]],
  spar:['Keekorok plains','The clack of horns','Two bulls test each other as the herd grazes.',
    [[.54,'Leah','They’re lowering their heads. Listen.'],[9.84,'Naserian','Look at the others. They haven’t stopped eating.']]],
  gazelle:['Mara Triangle','Four feet in the air','A flick of the tail. A pause. Watch the legs.',
    [[.42,'Naserian','Watch the gazelle with the long horns.'],[5.98,'Naserian','There! All four feet off the ground.'],[9.19,'Daniel','That leap is called stotting.']]],
  family:['Keekorok plains','Keeping up','A mother turns back for her calf in the late light.',
    [[.65,'Naserian','Look at the little one.']]],
  pod:['Mara North','Across the water','A hippo surfaces in a quiet bend. Listen for the reply.',
    [[.35,'Daniel','There, on the right. Just the tips of the ears.'],[7.81,'Daniel','That’s the one on the left answering.']]],
  browse:['Sekenani savanna','The last green tip','Watch a giraffe draw a thorny shoot towards its mouth.',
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
  if(entry.id==='stripes'){
    const p=aimAt(ctx,{...b,x:b.x*.63+a.x*.37,z:b.z*.63+a.z*.37,size:.85});
    const frame=4.35+span*.76;
    return {yaw:p.yaw,pitch:p.pitch-.085,zoom:clamp(range*1.3/frame*min(1,Math.pow(aspect/1.44,.67)),1,10),lift:1};
  }
  if(entry.id==='whoop'||entry.id==='reeds'){
    const river=entry.id==='reeds',p=aimAt(ctx,a,river);
    const t=clamp((sec-.52)/4.34,0,1);
    const framing=river?6.41-2.48*t*t*(3-2*t):6.75+(a.stride||0)*1.98;
    const gear=min(1,Math.pow(aspect/1.51,.83));
    return {yaw:p.yaw,pitch:p.pitch+(river?-.07/range:0),zoom:clamp(range*1.25/framing*gear,1,river?15.35:10),lift:1};
  }
  if(entry.id==='gazelle'){
    // Ease out from a close profile before the leap. Hold a steady horizon
    // as the gazelle jumps and leave room for its companions and landing.
    const t=clamp((sec-3.34)/2.5,0,1),w=t*t*(3-2*t);
    const lead=.132+.265*w;
    const p=aimAt(ctx,{...a,x:a.x+lead*Math.cos(a.angle),z:a.z-lead*Math.sin(a.angle),lift:0});
    const width=2.84+2.48*w;
    return {yaw:p.yaw,pitch:p.pitch+(.019+.193*w)/range,zoom:clamp(1.23*range/width*min(1,Math.pow(aspect/1.46,.74)),1,10),lift:1};
  }
  if(entry.id==='browse'){
    const tree=a.browse?.tree;
    const t=clamp((sec-1.09)/2.78,0,1),u=clamp((sec-8.65)/3.55,0,1);
    const tight=t*t*(3-2*t)*(1-u*u*(3-2*u));
    const reach=tree?.rest.x??3.14;
    const width=(1.21+(reach-1.77)*tight)*a.size;
    const point={x:a.x+width*Math.cos(a.angle),z:a.z-width*Math.sin(a.angle),kind:a.kind,size:1};
    const aim=aimAt(ctx,point);
    const height=a.size*(2.58+(.922+(tree?.rest.y??3.66)-3.66-.23*(a.browse?.pull||0))*tight);
    const lens=Math.min(9,range*(.157+.286*tight));
    return {yaw:aim.yaw,pitch:aim.pitch+(height-2.82)/range,zoom:Math.max(1,lens*min(1,Math.pow(aspect/1.42,.69))),lift:1};
  }
  if(entry.id==='spotted'){
    const p=aimAt(ctx,a);
    const reach=Math.max(0,Math.min(1,(sec-7.95)/4.73));
    const z=7.66-4.11*reach*reach*(3-2*reach);
    const leap=Math.max(0,Math.min(1,(sec-11.58)/1.79))*(1-Math.max(0,Math.min(1,(sec-13.82)/.88)));
    return {yaw:wrap(p.yaw)+.014+.025*leap,pitch:p.pitch-.044*leap+.008,
       zoom:Math.max(1,z*min(1,Math.pow(aspect/1.3,.75))),lift:1};
  }
  // Let the first raised heads lead into the run. Ease the framing
  // between them, without jumping from one subject to the other.
  const ramp=(a,b)=>{const k=clamp((sec-a)/(b-a),0,1);return k*k*(3-2*k)};
  if(entry.id==='pod'&&!camera){
    // Hold on the patch where the first head comes up, then ease across
    // to the hippo answering it. Each bearing follows the actual muzzle.
    const face=m=>aimAt(ctx,{...m,x:m.x+1.17*Math.cos(m.angle)*m.size,
      z:m.z-1.17*Math.sin(m.angle)*m.size},true);
    const left=face(a),right=face(b);
    const crossing=wrap(right.yaw-left.yaw);
    const near=ramp(.29,3.73),wide=ramp(9.37,14.85);
    const follow=.32-.203*near+.732*ramp(4.97,7.7)-.373*wide;
    const width=9.81-4.94*near+5.64*wide;
    const distance=range+follow*(dist(ctx.driver,b)-range);
    const power=1.68*(distance-.88)/width*min(1,Math.pow(aspect/1.53,.69));
    return {yaw:wrap(left.yaw+crossing*follow),pitch:left.pitch+(right.pitch-left.pitch)*follow-.228/distance,
      zoom:clamp(power,1,14.8),lift:1};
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
    const x=entry.x-12.4,z=entry.z-29.3;
    const eye={x,z,y:ctx.height(x,z)+1.28};
    const near=ramp(6.55,10.34)*(1-ramp(11.97,15.98));
    const spread=ramp(.98,4.3)*(1-ramp(5.9,9.35));
    const adult=.27+.24*spread;
    const tx=b.x+(a.x-b.x)*adult+.52-.08*spread;
    const tz=b.z+(a.z-b.z)*adult;
    const d=hypot(tx-x,tz-z);
    const target=ctx.height(tx,tz)+1.56-.09*near;
    const base=(56+max(0,1.55-aspect)*25)*Math.PI/360;
    const height=4.85+2.88*spread-1.12*near;
    const width=7.05+7.04*spread-1.88*near;
    const zoom=2*d*Math.tan(base)/max(height,width/aspect);
    return {eye,yaw:wrap(ctx.driver.angle+Math.atan2(tx-x,z-tz)),pitch:Math.atan2(target-eye.y,d),
      zoom:clamp(zoom,.57,8),lift:1};
  }
  const weight=fight?.701-.185*ramp(2.23,6.32):.53;
  const target={...a,x:a.x+weight*(b.x-a.x),z:a.z+weight*(b.z-a.z),size:1};
  if(fight)target.kind='Wildebeest';
  if(camera&&span>4.6){
    const who=entry.id==='family'||fight&&sec<4?b:a;
    Object.assign(target,who);
  }
  const p=aimAt(ctx,target);
  // Lead the chase, then leave a little negative space as they separate.
  if(!camera&&(fight||entry.id==='cubs')){
    const cubs=entry.id==='cubs';
    const clock=cubs?ramp(.61,4.82)*(1-ramp(10.87,16.97)):
      ramp(4.6,9.61)*(1-ramp(11.3,17.9));
    const width=cubs?7.4-3.14*clock:span+6.3-3.07*clock;
    const framing=cubs?max(width,span+2.57):width;
    const targetDist=dist(ctx.driver,target);
    const portrait=min(1,Math.pow(aspect/1.52,.73));
    const lens=clamp(targetDist*1.658/framing*portrait,1,cubs?10.7:9);
    return {yaw:p.yaw,pitch:p.pitch+(cubs?-.976:-.367)/max(2,targetDist),zoom:lens,lift:1};
  }
  const group=entry.id==='family'||entry.id==='giraffe';
  const room=group?19:entry.id==='cubs'?10:entry.id==='spar'?9:fight?9.2:11;
  const base=entry.id==='pod'?3.65:clamp(1.24*range/max(room,span+6.25),1.07,7.1);
  const zoom=chase?clamp(1.38*range/18,1.41,3.61):base;
  const gear=min(1,Math.pow(aspect/1.42,.61));
  const focal=group?.024:entry.id==='cubs'?-.009:.007;
  return {yaw:wrap(p.yaw),pitch:p.pitch+focal,zoom:max(1,zoom*gear),lift:1};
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
    $('returnTrip').setAttribute('aria-label','Return to my trip');
    $('replaySeek').max=entry.length;
    $('moreReports').hidden=!!entry.personal;
    $('keepDrive').hidden=!entry.personal||!!log.kept;
    $('reportLabel').textContent=title;
    $('reportTitle').textContent=entry.title;
  }
  const action=log.done?'Replay':log.paused?'Resume':'Pause';
  if($('reportToggle').textContent!==action)$('reportToggle').textContent=action;
  $('replaySeek').value=log.sec;
  if(log.whole!==Math.floor(log.sec)){
    log.whole=Math.floor(log.sec);
    $('replaySeek').setAttribute('aria-valuetext',log.whole+' of '+Math.ceil(entry.length)+' seconds');
  }
  $('reportProgress').style.transform='scaleX('+log.sec/entry.length+')';
  if($('followReport').hidden!==log.follow)$('followReport').hidden=log.follow;
}
