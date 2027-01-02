import {firstLight} from './first-light.js';
import {lionessHunt} from './hunt.js';
import {riverPhoto} from './river-photo.js';
import {deserialize,riverMinute} from './river-take.js';
import {reachGuest,reachPicnic} from './reach.js';
import {survey,bestStop} from './scout.js';
import {stopForView,atLookout,firstInView} from './lookout.js';
import {fieldRequest,guideSearch,localClue,fieldStops,lookup} from './guide-search.js';
import {setupMenu} from './menu.js';
import {tripStorage} from './storage.js';
import {memoriesOfRoad} from './rewind.js';
import {showDrives} from './motion-book.js';
import {farewell} from './goodbye.js';
import {HERD_APPROACH,nextBend,partway,endOfBend,ridingWith} from './transfer.js';
import {printMaker} from './field-print.js';
import {traceBook} from './trackbook.js';
import {nightSubject,skyLesson,downloadStars} from './night-sky.js';
import {drop as court,globalCamp} from './forecourt.js';
import {gateMinute,approachAt,atRanger,rangerAt,rangerPost,fromGate} from './entry.js';
import {downloadMap} from './map-export.js';
import {bookmark,lastStay,locate,roadSeat,validPoint} from './checkpoint.js';
import {preserveLight} from './almanac.js';
import {stageDistance,clearMarker,roadMarker} from './camp-route.js';
import {roadNotice} from './dispatch.js';
import {fieldGlasses,noticeThroughGlass} from './field-glasses.js';
import {bestInView,underPointer,framingPower,aimFor,same} from './sightings.js';
import {annotation,sourceLabel} from './field-notes.js';
import {cueLine,finishLine} from './expression.js';
import {flightPath,downwardTilt,valleyMinute} from './wind.js';
import {picnicUI,figsNear,lunchHour} from './figs.js';
import {picnicTree} from './reserve.js';
import {marketUI} from './market.js';
import {region} from './regional.js';
import {prepareWoodland} from './bush.js';
import {yieldToBrowser} from './scene-loading.js';
import {buildAtlas} from './atlas.js';
import {getReport,startReport,advanceReport,reportFrame,logPanel,moveToFrame} from './radio.js';
import {toggleOrbit,steerOrbit,advanceOrbit,canOrbit,wildlifeHash,wildlifeFrame} from './replay-orbit.js';
import {newSafari,road} from './roam.js';
import {reserveSeed,reserveTime,waitInField} from './ecology.js';
import {eveningSounds} from './clans.js';
const watch=skyLesson();
const wildlifeSeed=reserveSeed(),gardenVoice=eveningSounds(wildlifeSeed);
import {makeStay,conversation} from './stay.js';
import {postcard} from './keepsake.js';
import {views as memories,photos,roll,loadAlbum,fillAlbum,saveShot,star,limited,keepReply} from './album.js';
import {installWeather,setWeather,weather,updateHours} from './weather.js';
import {dashboard,pedals,campDirections,destinationAdvice} from './dashboard.js';
import {riverPoint,timeToSurface} from './passage.js';
import {trackAim} from './prints.js';
import {guideDrive,atTheWindow,describe,noteDirection,aimAt,callBearing,lineOfSight} from './signals.js';
import {atCamp,person,say,cabTopic} from './company.js';
import {crossingView,crossingAction,riverLinesFor,riverArrival} from './crossing-view.js';
import {gate,sarova,directions,openingPoint,km,types,loadRelief,places,dist} from './reserve.js';
import {makeWalk,waitingGuard} from './walk.js';
import {travelInput,wheelPixels,travelPace} from './travel-input.js';
import {START,CAMP,HERD,TURNOFF,DURATION,journey,timeAt} from './route.js';
import { build } from './scene.js';
import {guideRecording} from './guide-recording.js';
import { makeSound } from './audio.js';

const el = id => document.getElementById(id);
const canvas=el('view'), travel=el('travel'), sound=makeSound();
const clamp=(n,a,b)=>Math.min(Math.max(a,n),b);

let world, ready=false, started=false, moving=false, camera=false, muted=false, previewSound=false;
let sec=0, t=0, desiredYaw=0, yaw=0, desiredPitch=0, pitch=0, zoom=1, power=1.8, lift=0;
let pending=false, pointed, visible=[], last=0, notification;
let flightTime=null,level=24,wind;
const keys=new Set(), pointers=new Map();
let pinch=0;
// The optional counter is installed only in the website build.
const visit=window.maraVisit;
const modal=()=>document.querySelector('dialog[open]');
const motionPreference=matchMedia('(prefers-reduced-motion:reduce)');
const reduce=motionPreference.matches;
const icon=(id,name)=>el(id).querySelector('use').setAttribute('href','#'+name);
const label=(id,name)=>el(id).setAttribute('aria-label',name);
function notify(text,ms=2450) {
  clearTimeout(notification);
  el('toast').textContent=text;
  el('toast').hidden=false;
  notification=setTimeout(()=>el('toast').hidden=true,ms);
}
installWeather(sound,beforeSkyChange);
for(const button of document.querySelectorAll('[data-season]'))button.addEventListener('click',outingUI);
const walk=makeWalk({fade,closeLight:()=>lightPanel(false),moment:campMoment,leave:boardJeep,notify,sound,reduce,checkIn,plans:()=>plan(),sunrise:()=>outing('air'),
  say:(...args)=>setVoice(...args),fieldGlass:()=>{showCamera(true,true);zoomTo(6.5)}});
let regional,drive,glassing=false,boarding=false,parkedSafari=null;
const free=()=>!!drive?.ctx.free;
const log=()=>drive?.ctx.log;
pedals(keys,sound.unlock);
// A visit can start at the checkpoint, or at any outing. The camp key
// follows the guest across all of them. Wildlife continues on its own clock.
let shortRide=false,cut=0,bend=HERD_APPROACH,picnic=false,nightPaused=false,flightCamp=false,hover=false,viewPending=false;
const nightLength=640;
const replayBook=memoriesOfRoad(wildlifeSeed);
const findScene=id=>getReport(id)??replayBook.find(id)??(log()?.entry.id===id?log().entry:null);
const recordable=()=>free()&&!log()&&!visiting()&&!drive.ctx.skyWatch&&!weather.night&&!drive.lookout&&!wind;
const routeDiary=traceBook({
  getItem:key=>tripStorage.getItem(key),setItem:(key,value)=>tripStorage.setItem(key,value)
});
const drawJournal=printMaker(routeDiary.book);
const saveTrip=()=>routeDiary.flush();
window.addEventListener('pagehide',saveTrip);
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveTrip()});
function recordJourney(dt){
  if(!started||boarding||recovering||log()||drive&&!free()||wind?.overlook){routeDiary.cut();return}
  if(walk.active)routeDiary.step('foot',globalCamp(walk.x,walk.z),dt);
  else if(visiting())routeDiary.step('foot',drive.ctx.visit.position,dt);
  else if(wind?.site)routeDiary.step('flight',wind.ground,dt);
  else if(free())routeDiary.step('jeep',drive.ctx.driver,dt);
  else{
    const {x,z}=picnic?world.stop.root.position:world.station();
    routeDiary.step(picnic?'foot':wind?'flight':'jeep',fromGate(x,z),dt);
  }
  routeDiary.flush(t);
}
const stay=makeStay({select:outing,dialog:showDialog,context:stayContext,accept:takeInvitation});
let speaker='',lastLine='',voiceUntil=0,gateChat=false,cabLook=null,footLook=null;
let recording;
const setVoice=(who,text,ms=4700,sighting,place)=>{
  // A new caption replaces the previous speaker even during decoding.
  if(recording)sound.guide(null);
  recording=who==='Naserian'&&free()&&!talk.active?guideRecording(text):null;
  const line=el('fieldVoice'),name=document.createElement('strong');
  name.textContent=place?who+'  ·  '+place:who;
  line.replaceChildren(name,document.createTextNode(text));
  line.hidden=false;voiceUntil=t+ms*.001;
  if(who==='Grace'&&walk.active&&!talk.active)cueLine('desk',text);
  if(who==='Daniel'&&walk.active&&walk.nature&&!talk.active)cueLine('birdwalk',text);
  if(who==='Naserian'&&!talk.active&&free())cueLine('remark',text,sighting,recording);
};
const observation=fieldGlasses({tell:line=>setVoice('Naserian',line,5740),notify});
function clearVoice(){
  if(recording){sound.guide(null);recording=null}
  if(el('fieldVoice').querySelector('.firstStop,.quietOption'))el('fieldVoice').replaceChildren();
  finishLine('remark');finishLine('desk');voiceUntil=0;el('fieldVoice').hidden=true;
}
const visiting=()=>!!drive?.ctx.visit;
const hostHere=()=>drive?.ctx.visit?.kind==='figs'?lunch:market;
const visitActions={
  setUI,voice:setVoice,sound,reset(){yaw=pitch=0;resetAim();keys.clear()},
  close(){if(!visiting())return;hostHere().end(drive.ctx);clearVoice();yaw=pitch=0;resetAim();setUI();fade()},
  talk:id=>talk.meet(id),flash:fade,mark:stay.mark,save:keepView,clear:clearVoice
};
const market=marketUI(visitActions),lunch=picnicUI(visitActions);
function joinTable(){
  if(!free()||visiting()||!figsNear(drive.ctx.driver)||weather.night)return;
  const ctx=drive.ctx;
  clearVoice();sound.unlock();brake();lightPanel(false);drive.lookout=false;
  if(!lunchHour(ctx))el('sunHour').value=769;
  if(weather.rain)setWeather({rain:false});
  daylight();
  el('toast').hidden=true;
  lunch.begin(ctx);
}
function visitTalek(){
  if(!free()||visiting())return;
  const ctx=drive.ctx;
  clearVoice();sound.unlock();brake();lightPanel(false);drive.lookout=false;
  if(!market.begin(ctx))return;
  el('toast').hidden=true;
  talk.meet('maker');
}
const talk=conversation({photos,
  face(id){
    if(visiting()){resetAim();return}
    if((!drive||free())&&(id==='cab'||id==='radio')){
      // Keep the river in view while the driver is talking about it.
      if(id==='cab'&&(atTheFord()||free()&&lastInView()))return;
      cabLook??={yaw:desiredYaw,pitch:desiredPitch};
      const left=drive&&!drive.ctx.guidedNight&&!drive.ctx.passenger;
      const portrait=innerHeight>=innerWidth;
      const d=left?-1:1;
      const aim=d*(left?1.83:drive?1.78:1.89)-(portrait?0:left?.104:.365);
      desiredYaw=yaw+Math.atan2(Math.sin(aim-yaw),Math.cos(aim-yaw));
      desiredPitch=portrait?-.43:left?-.372:-.255;
      return;
    }
    if(picnic){
      const ratio=innerWidth/innerHeight;
      desiredYaw=ratio<=1?.704:.724-Math.atan(.139*Math.min(ratio,2.48));
      desiredPitch=ratio<=1?.01:.214;
    }
    else if(walk.active){
      footLook??={yaw:walk.yaw,pitch:walk.pitch,x:walk.x,z:walk.z};
      const who=id==='land'?'naturalist':id;
      if(who==='naturalist'||who==='driver')walk.faceGuide(who);
      else walk.faceGuest(who,person(who,walk));
    }
  },
  close(){
    walk.speaker=null;
    if(footLook){
      if(walk.active&&Math.hypot(walk.x-footLook.x,walk.z-footLook.z)<.8)walk.watchSky(footLook.yaw,footLook.pitch);
      footLook=null;
    }
    if(cabLook){
      desiredYaw=cabLook.yaw;desiredPitch=cabLook.pitch;cabLook=null;
    }
    if(picnic||gateChat){gateChat=false;resetAim()}
  },
  extra:id=>id==='gateCall'?['Ranger Leah','Field radio','Leah here. Keep an eye on both verges. One animal can be the start of a whole herd.',[
    ['What if they cross the road?','Watch the last animal. Leave both sides clear. There’s often one more behind it.'],
    ['Where do the herds come from?','During the migration, many come north from the Serengeti. At the river, the herd may wait hours before the first one goes in.'],
    ['Back to the drive',()=>{}]
  ]]:!drive&&id==='cab'?transferTalk():id==='cab'&&drive?.ctx.farewell?.arrived?
    farewell(drive.ctx.farewell,stay,photos,{
      note:el('inscription').value,
      again(choice,page=0){
        Object.assign(drive.ctx.farewell,{choice,page,read:false});
        talk.meet('cab');checkPoint();
      },
      write:openLastPage,listen:finishStay
    }):hostHere().say(id)??say(id,{
    ctx:drive?.ctx,w:walk,key:walk.hasKey,outing,stay:()=>plan(),
    observed:lastInView(),river:atTheFord(),watchRiver,
    revisit:p=>{studyAnimal(p);observation.explain()},
    meet:name=>talk.meet(name),passenger:togglePassenger,record:campMoment,
    report:()=>plan('reports'),resume:()=>{
      if(!free()){play();return}
      const ctx=drive.ctx;
      if(ctx.passenger)ctx.pilotStop=false;
      if(!destinationAdvice(ctx))campDirections(true,sarova);
      setUI();
    },
    stars:()=>{
      const foot=walk.active;
      const hour=foot?walk.minute/60:drive.ctx.hour;
      const lesson=nightSubject(hour,weather.green),point=lesson.p;
      const heading=Math.atan2(point.x,-point.z);
      const angle=Math.asin(point.y);
      if(foot)walk.watchSky(heading+court.angle,angle);
      else{
        const car=drive.ctx.driver;
        const move=heading+car.angle-yaw;
        desiredYaw=yaw+Math.atan2(Math.sin(move),Math.cos(move));
        desiredPitch=clamp(angle+.078-Math.cos(desiredYaw)*car.grade,0,1.546);
      }
      showCamera(true,true);
      zoomTo(lesson.power*clamp(innerWidth/innerHeight,.63,1));
      watch.begin(lesson,t);
      setVoice(foot?'Peter':'Naserian',lesson.hint,7600);
    },
    radio:()=>{
      if(!free())return;
      const reply=roadNotice(drive.ctx);
      if(reply){sound.radio();setVoice('Ranger Leah',reply,5520)}
    },
    look:info=>{
      if(info.print){
        const ctx=drive.ctx,p=info.print;
        const aim=trackAim(ctx,p);
        if(aim.range<4||aim.range>31){notify('The tracks are behind us now.');return}
        desiredYaw=yaw+Math.atan2(Math.sin(aim.yaw-yaw),Math.cos(aim.yaw-yaw));desiredPitch=aim.pitch;
        showCamera(true,true);zoomTo(6.3);
        const line={Lion:'Lion. Four toes and a wide pad. See the lobes on the back edge?',
          'Spotted hyena':'A spotted hyena. See those little claw marks just ahead of the toes?',
          Leopard:'A leopard. Four round toes. Look how neatly one paw has followed the other.',
          Wildebeest:'Wildebeest. See how each hoof leaves two narrow halves?',
          'Thomson’s gazelle':'Tiny split hooves, like the point of an arrow. A Thomson’s gazelle.',
          Zebra:'Zebra. One curved hoof, almost like a horseshoe.',
          Hippo:'Hippo. Four broad toes fanning out in front.',
          Elephant:'Elephant. Look for those shallow round hollows and the ridges inside.',
          Giraffe:'Giraffe. Look how long the two halves of each print are.'};
        setVoice('Naserian',line[p.kind],5600);return;
      }
      const aim=noteDirection(info,drive.ctx);
      if(!aim){notify('We’ve lost sight of it. Keep listening.');return}
      const seen=visible.find(p=>p.animal&&p.animal.id===info.a?.id&&!p.obscured);
      // An animal can be far off axis while we're facing Naserian.
      // Fit the view once we've turned back to the sighting.
      if(seen&&seen.score<.8){studyAnimal(seen);return}
      desiredYaw=yaw+Math.atan2(Math.sin(aim.yaw-yaw),Math.cos(aim.yaw-yaw));desiredPitch=aim.pitch;
      showCamera(true,true);
      guidedSubject={id:info.a.id,until:t+2.7};
      zoomTo(info.a?.kind==='Thomson’s gazelle'?7.5:info.a?.kind==='Crocodile'?6.35:info.a?.kind==='Leopard'||info.a?.kind==='Spotted hyena'?5.45:info.range<17?1.8:info.range>65?5.4:3.15);
    }
  }),
  select:id=>{
    if(picnic&&id==='tea'){
      shareTea();return;
    }
    if(picnic&&id==='Identify bird'){
      const aim=world.stop.bird.aim();
      desiredYaw=yaw+Math.atan2(Math.sin(aim.yaw-yaw),Math.cos(aim.yaw-yaw));desiredPitch=aim.pitch;
      showCamera(true,true);
      observation.track(world.stop.bird.target,t);
      zoomTo(aim.range<4?4.3:5.5);
      setVoice('Naserian','A lilac-breasted roller. Watch for that flash of blue when it takes off.');return;
    }
    outing(id);
  }
});
function campMoment(id){
  if(!walk.active)return;
  if(id==='quiet'){
    const q=walk.whoop?.age<.25?walk.whoop:gardenVoice(walk,reserveTime(),weather,true);
    walk.watchCall=q;
    if(q?.age< -4){
      waitInField(-q.age-2.14);
      fade(670);
    }
  }
  walk.pauseHere(id);
  if(id==='lunch')stay.mark('isokon');
  if(id==='welcome')clearVoice();
  if(id==='lunch')setVoice('Joseph','One table looking out at the garden. I’ll bring the tea.');
  if(id==='pool')setVoice('Zawadi','You can see the whole garden from here.');
  if(id==='fireside'){stay.mark('fire');setVoice('Peter','Pull up a chair. What did you see today?',4300)}
  if(id==='quiet')setVoice('Peter','Let’s wait here together. Listen past the crickets.',2430);
}
function lastInView(){
  const subject=observation.last(t);
  return subject&&visible.find(p=>same(subject,p)&&!p.obscured&&Math.abs(p.x)<1&&Math.abs(p.y)<1);
}
function riverOffer(ctx){
  const view=!weather.green&&crossingView(ctx);
  if(!view)return;
  const moving=Math.abs(ctx.driver.speed)>=.8||ctx.passenger&&!ctx.pilotStop;
  const action=crossingAction(view,yaw,pitch,moving,innerWidth/innerHeight);
  return action&&{...action,view};
}
function atTheFord(){
  const ctx=drive?.ctx;
  if(!ctx||ctx.farewell?.arrived||!free())return;
  const offer=riverOffer(ctx);
  if(!offer)return;
  // An explicit, recent selection through the glasses takes precedence
  // over the ford. A general visit to the river is about the herd.
  const last=lastInView();
  if(last&&!last.animal?.passage)return;
  if(!last&&ctx.studyArrival&&ctx.guideRequest&&ctx.guideRequest.kind!=='Wildebeest'){
    const search=guideSearch(ctx);
    if(search?.match||search?.request.requested)return;
  }
  const nearby=ctx.field?.interest;
  if(offer.kind==='turn'&&nearby?.urgent&&!nearby.a.passage&&
      nearby.range<58&&Math.cos(nearby.bearing-yaw)>.8)return;
  return offer;
}
function updateCompany(){
  const manual=free(),ctx=drive?.ctx;
  const m=journey(sec).metres;
  let id='',label='';
  if(started&&!camera&&flightTime===null&&!visiting()){ 
    if(walk.active){
      const nearby=atCamp(walk);
      if(nearby&&(!walk.moment||walk.moment==='quiet'||walk.moment==='fireside'&&!walk.approach)&&!el('walkUI').dataset.destination){
        id=nearby.id;label=walk.moment==='quiet'&&walk.whoop?'Ask Peter about the call':'Talk to '+nearby.name;
      }
    }else if(manual&&!ctx.log&&!ctx.guidedNight&&!ctx.skyWatch&&atRanger(ctx.driver)){
      id='ranger';label='Ask Ranger Leah';
    }else if(manual&&!ctx.log){
      id='cab';
      const river=atTheFord();
      label=river?riverLinesFor(river)[0]:cabTopic(ctx,lastInView(),walk.hasKey).label;
    }
    else if(!drive&&!picnic&&m<1){id='ranger';label='Ask Ranger Leah'}
    else if(!drive&&!picnic&&m>6.7&&m<CAMP-.25){
      id='cab';
      const animal=lastInView()?.species?.toLowerCase();
      label=CAMP-m<54?'Where do we check in?':animal?'About this '+animal:'What should I look for?';
    }
  }
  if(ctx?.farewell?.arrived&&id==='cab')label='Say goodbye';
  if(speaker!==id||lastLine!==label){
    speaker=id;lastLine=label;
    el('speak').querySelector('span').textContent=label;
  }
  const ride=manual&&!ctx.guidedNight&&!ctx.skyWatch&&!ctx.log&&!ctx.visit&&!ctx.farewell?.arrived;
  const route=ride&&destinationAdvice(ctx);
  const leg=route&&(ctx.farewell?stageDistance(route):!route.arrived&&route.remaining>45);
  const shorten=el('shorten');
  shorten.hidden=!leg;
  if(leg){
    const name=ctx.farewell?'Last stretch':'Arrive now';
    if(shorten.textContent!==name)shorten.textContent=name;
    const title=(ctx.farewell?'Join the last bend':'Go straight to '+route.place.name)+' (N)';
    if(shorten.title!==title)shorten.title=title;
  }
  const talek=ride&&ctx.nearStay?.id==='town1'&&ctx.hour>=7&&ctx.hour<18&&Math.abs(ctx.driver.speed)<1;
  el('visitTalek').hidden=!talek;
  const picnicStop=ride&&Math.abs(ctx.driver.speed)<.8&&figsNear(ctx.driver);
  el('joinTable').hidden=!picnicStop;
  if(picnicStop){
    const label=lunchHour(ctx)&&!weather.rain?'Join the picnic':'Meet here at lunch';
    if(el('joinTable').textContent!==label)el('joinTable').textContent=label;
  }
  const atRiver=ride&&ctx.passage?.view&&Math.abs(ctx.driver.speed)<.8;
  const aerial=airRiver();
  const offer=ride&&!camera&&riverOffer(ctx);
  const passage=!!offer||!!(aerial&&!parkedSafari.ctx.conditions?.afterDark&&!weather.green);
  const callGate=!!(id==='cab'&&!drive&&m<20&&!stay.has('gate')&&!observation.last(t));
  const rolling=!walk.active&&(!drive?moving:manual&&(!ctx.pilotStop&&ctx.passenger||Math.abs(ctx.driver.speed)>1.2));
  el('leah').hidden=!callGate||rolling;
  if(el('studyLens')){
    const active=ride&&ctx.studyArrival&&!rolling&&ctx.guideRequest&&!ctx.guideRequest.panorama;
    const name=active&&ctx.guideRequest.kind;
    const show=active&&guideSearch(ctx)?.match?.a?.kind;
    const subject=show&&name===show?ctx.guideRequest.key:'';
    const lens=subject?'See '+subject:'Binoculars';
    if(el('studyLens').querySelector('span').textContent!==lens){
      el('studyLens').querySelector('span').textContent=lens;
      el('studyLens').title=subject?'Find the '+subject+' through binoculars':'Binoculars';
      el('studyLens').setAttribute('aria-label',subject?lens+' with binoculars':'Binoculars');
    }
  }
  el('speak').hidden=!id||rolling;
  el('company').hidden=!id&&!passage;
  el('fordAbove').hidden=!atRiver;
  const w=aerial||ctx?.passage;
  const watch=el('riverWatch');
  if(watch.hidden===!!passage)watch.hidden=!passage;
  if(passage){
    const label=offer?offer.label:w.passing||w.next<8?'Watch the crossing':'Wait for the herd';
    if(watch.textContent!==label)watch.textContent=label;
  }
  const offerWheel=!!(ride&&ctx.passenger&&ctx.pilotStop&&ctx.studyArrival&&!ctx.farewell&&!leg&&!atRiver&&!picnicStop&&!talek&&el('parkCamp').hidden);
  el('tryDrive').hidden=!offerWheel;
  el('driverActions').hidden=!ride;
  if(el('passenger').hidden===ride)el('passenger').hidden=!ride;
  const button=ride&&ctx.passenger?ctx.pilotStop?(ctx.studyArrival?'Ride with guide':'Continue'):'Stop here':'Ride with guide';
  const attention=!!(ride&&ctx.passenger);
  if(document.body.hasAttribute('data-observing')!==attention)document.body.toggleAttribute('data-observing',attention);
  if(el('passenger').textContent!==button)el('passenger').textContent=button;
  if(!el('fieldVoice').hidden){
    const quiet=el('fieldVoice').querySelector('.quietOption');
    if(voiceUntil<t||quiet&&(camera||!ride||rolling||!ctx.studyArrival))clearVoice();
    else if(quiet){
      const match=guideSearch(ctx)?.match;
      if(match)setVoice('Naserian',atTheWindow(ctx,match),4500,()=>drive?.ctx===ctx?noteDirection(match,ctx):null);
    }
  }
}
function faceBank(ctx,spot,near=false){
  const point=riverPoint(spot,near?-.62*spot.width:0,near?-.24:1.72);
  const aim=aimAt(ctx,{...point,size:1,kind:'Wildebeest'});
  desiredYaw=yaw=aim.yaw;
  desiredPitch=pitch=aim.pitch+.013;
}
function airRiver(){
  if(!wind?.site||wind.landed||wind.distance>186)return null;
  const w=parkedSafari?.ctx.passage;
  return w?.r.id===wind.site.id?w:null;
}
function aimRiverFlight(r,entry=false){
  const focus=riverPoint(r,entry?-.81*r.width:0,entry?-.71:1.9);
  const {ground,level}=wind,dx=focus.x-ground.x,dz=focus.z-ground.z;
  const heading=ground.angle+Math.atan2(dx,-dz);
  const surface=parkedSafari.ctx.bank(r.x,r.z).level;
  desiredYaw=yaw=Math.atan2(Math.sin(heading),Math.cos(heading));
  desiredPitch=pitch=downwardTilt(wind)-Math.atan2(ground.y+level+1.78-surface,Math.hypot(dx,dz));
}
function aboveBank(){
  if(!free()||!drive.ctx.passage?.view||drive.ctx.skyWatch||drive.ctx.log)return;
  const spot=drive.ctx.passage.r;
  const restore={yaw,pitch};
  sound.unlock();clearVoice();lightPanel(false);
  switchRide(true,false,spot.id);
  // A high camera at the current time of day preserves the same herd
  // and weather. The basket flights in My stay depart separately at dawn.
  wind.overlook=restore;
  wind.distance=24;wind.level=35;el('level').value=35;
  hover=true;
  wind.update(0,35,true,null,parkedSafari.ctx);
  aimRiverFlight(spot);setUI();
}
function watchRiver(){
  const a=airRiver();
  if(a&&!weather.green){
    sound.unlock();clearVoice();
    const delay=a.passing?0:Math.max(0,a.next-5.8);
    if(delay>0&&Number.isFinite(delay)){
      waitInField(delay);parkedSafari.ctx.fly(0,reserveTime());fade(690);
    }
    hover=true;
    aimRiverFlight(a.r,!a.passing||a.age<5);
    showCamera(true,true);
    const p=wind.ground,r=a.r,d=Math.hypot(p.x-r.x,p.z-r.z,wind.level);
    zoomTo(Math.min(3.8,Math.max(1.5,d/(r.width*(a.passing?1.78:1.91)))));
    return;
  }
  const ctx=drive?.ctx,w=ctx?.passage;
  const offer=free()&&riverOffer(ctx);
  if(!offer)return;
  sound.unlock();scrollTravel.stop(t);brake();clearVoice();lightPanel(false);
  // A visitor who has chosen the river has moved on from any previous
  // map suggestion. In particular, don't offer an elephant at Sand River
  // while already following a wildebeest through the glasses.
  ctx.studyArrival=false;
  observation.forget();
  if(offer.kind!=='wait'){
    const {aim,animal,position}=offer.view;
    drive.atReception=false;
    desiredYaw=aim.yaw;desiredPitch=aim.pitch;
    // One tap to look behind without reversing, travelling or skipping
    // time. A second tap brings up the binoculars on the same live herd.
    if(offer.kind==='turn'){
      setUI();
      return;
    }
    const raised=aimAt(ctx,animal,true);
    desiredYaw=raised.yaw;desiredPitch=raised.pitch;
    showCamera(true,true);
    zoomTo(clamp(position.range/17,2.15,6.6));
    guidedSubject={id:animal.id,until:t+2.7,herd:true};
    return;
  }
  const delay=w.passing?0:Math.max(0,w.next-5.8);
  if(delay>0&&Number.isFinite(delay)){
    waitInField(delay);
    ctx.advance(0,0,0,true,reserveTime());fade(715);
    setVoice('Naserian','A little later. Look across the water, just above the bank.',3380);
  }
  faceBank(ctx,w.r,!w.passing);
  showCamera(true,true);zoomTo(w.r.id==='wild0'?2.45:2.05);
  // Wait for the herd is the opt-in moment to follow the first approach.
  // Track the actual animal at this ford. Panning or changing power gives
  // the framing back to the visitor, just as in the other binocular views.
  const id=ctx.passage?.leader;
  const first=delay>0&&id&&ctx.creatures.find(a=>a.id===id&&a.range<128);
  if(first){
    const aim=aimAt(ctx,first);
    desiredYaw=yaw=aim.yaw;desiredPitch=pitch=aim.pitch;
    guidedSubject={id,until:t+2.7,ford:true};
  }
}
let passengerSight=null,guidedSubject=null;
function holdSight(p,m){
  const f=clamp((m-2)/16,0,1);
  desiredYaw=p.yaw;desiredPitch=p.pitch+.042*f*f*(3-2*f);
}
// A question that only exists while the jeep is in sight of its subjects.
// A visitor can answer it, tap the actual animal, stop, or simply drive on.
function lookFromSeat(from,explain=false){
  const candidate=visible.find(q=>q.object===from.object);
  if(candidate&&Math.abs(candidate.x)<1.2&&!candidate.obscured){
    studyAnimal(candidate);
    if(explain)setVoice('Naserian',noticeThroughGlass(candidate),5400);
    return;
  }
  const p=world.sightlines().find(q=>q.object===from.object);
  if(!p){notify('It’s slipped out of view. Let’s listen.');return}
  showCamera(true,true);
  passengerSight={object:p.object,until:t+2.2,explain};
  holdSight(p,journey(sec).metres);
  const width=Math.min(1,innerWidth/innerHeight*1.65);
  zoomTo(clamp(width*p.range/(p.species==='Giraffe'?8.45:5.06),1.5,6.4));
}
function firstStop(m){
  const line=el('fieldVoice');
  const offering=!!line.querySelector('.firstStop')&&!line.hidden;
  if(!firstTip&&!offering)return;
  if(!started||camera||drive||walk.active||flightTime!==null||picnic||boarding||talk.active||
    !moving||m<13.8||m>42.4||Math.abs(yaw)>.48||document.body.classList.contains('clean')){
    if(offering)clearVoice();
    return;
  }
  if(!offering&&(!line.hidden||observation.last(t)||!el('toast').hidden||m>30))return;
  const views=world.sightlines();
  const options=['Zebra','Giraffe'].map(name=>views.find(q=>q.species===name&&q.range<61))
     .filter(Boolean).sort((a,b)=>a.yaw-b.yaw);
  if(offering){
    if([...line.querySelectorAll('button')].some(b=>!options.some(q=>q.species===b.dataset.stop)))clearVoice();
    return;
  }
  if(options.length<2&&m<21||!options.length)return;
  firstTip=false;
  const ask=options.length===1?'Shall we stop for a look?':'Who do you want to see first?';
  setVoice('Naserian',ask,5300);
  const actions=document.createElement('span');actions.className='firstStop';
  for(const p of options){
    const b=document.createElement('button');
    b.type='button';b.dataset.stop=p.species;
    b.className='glass';b.textContent=p.species==='Zebra'?'Zebras':'Giraffes';
    b.title='Stop and watch the '+b.textContent.toLowerCase();
    b.onclick=()=>{
      if(!moving||drive||camera||walk.active||!started)return;
      const current=world.sightlines(),who=current.find(q=>q.object===p.object)??current.find(q=>q.species===p.species);
      clearVoice();scrollTravel.stop(t);
      if(who){lookFromSeat(who);canvas.focus({preventScroll:true})}
    };
    actions.append(b);
  }
  line.append(actions);
}
function transferTalk(){
  const m=journey(sec).metres;
  return ridingWith({
    m,views:()=>m<8?[]:world.sightlines(),preferred:lastInView()?.body,short:shortRide,stay:()=>plan(),
    watch:lookFromSeat,
    wheel:()=>takeWheel(true),
    drive:()=>{shortRide=false;resetAim();play();notify('On the full road  ·  '+km(CAMP-m)+' to camp',2940)},
    collect:()=>{resetAim();play()}
  });
}
function meetHere(){
  if(picnic&&!camera&&!talk.active){sound.unlock();clearVoice();el('toast').hidden=true;talk.meet('picnic');return}
  if(!speaker||talk.active||inSilence())return;
  if(speaker==='escort'&&walk.moment==='quiet'&&walk.whoop){
    setVoice('Peter','That rising whoop is a spotted hyena. Listen for the break before it calls again.',5800);
    return;
  }
  sound.unlock();lightPanel(false);clearVoice();el('toast').hidden=true;
  document.body.classList.remove('clean');keys.clear();
  if(speaker==='ranger'&&free()){
    gateChat=true;stay.mark('gate');brake();
    const p=drive.ctx.driver;
    const shift=drive.ctx.passenger?-.32:.781;
    const x=p.x+shift*Math.cos(p.angle)+.14*Math.sin(p.angle);
    const z=p.z-shift*Math.sin(p.angle)+.14*Math.cos(p.angle);
    const angle=p.angle+Math.atan2(rangerAt.x-x,z-rangerAt.z);
    desiredYaw=yaw+Math.atan2(Math.sin(angle-yaw),Math.cos(angle-yaw));
    desiredPitch=-.031-Math.atan2(.48,Math.hypot(rangerAt.x-x,rangerAt.z-z));
    setUI();
  }else if(speaker==='ranger'){
    gateChat=true;stay.mark('gate');
    // Meet the ranger beside the open lane, short of the roof. Leave the
    // original 15 seconds intact unless the visitor chooses this stop.
    const m=Math.max(-8.4,journey(sec).metres);
    seek(m);desiredYaw=Math.atan2(rangerPost.x+.35,-m-rangerPost.z);desiredPitch=-.076;
  }else if(free()){
    brake();
    if(weather.night)nightPaused=true;
    if(drive.ctx.passenger)drive.ctx.pilotStop=true;
    const route=destinationAdvice(drive.ctx);
    if(route?.arrived&&route.place.id===drive.ctx.guideRequest?.placeId)drive.ctx.studyArrival=true;
    setUI();
  }else if(!drive&&speaker==='cab')pause();
  talk.meet(speaker);
}
function togglePassenger(transfer=false){
  if(!free()||drive.ctx.skyWatch||weather.night||camera)return;
  const ctx=drive.ctx;
  sound.unlock();
  if(transfer!==true)brake();
  ctx.passenger=!ctx.passenger;ctx.pilotStop=false;ctx.studyArrival=false;
  ctx.guideHold=0;ctx.driver.passing?.clear();
  if(ctx.passenger){
    const advice=destinationAdvice(ctx);
    if(advice?.reverse&&!advice.arrived)ctx.uturn();
    resetAim();
    setVoice('Naserian',advice?'I’ll follow the route. Tell me if you’d like to stop.':'I’ve got the wheel. Tell me if you’d like to stop or take a turn.');
  }else{clearVoice();notify(matchMedia('(pointer:coarse)').matches?'Hold ↑ on the right. Steer on the left.':'Hold W or ↑ to drive. A and D steer at a fork.')}
  setUI();fade(290);
}
function passengerPause(){
  if(!free())return;
  if(!drive.ctx.passenger){togglePassenger();return}
  const ctx=drive.ctx;
  ctx.studyArrival=false;ctx.pilotStop=!ctx.pilotStop;
  if(ctx.pilotStop)brake();
  else {
    if(Math.cos(yaw)<0)resetAim();
    const plan=destinationAdvice(ctx);
    if(plan?.arrived)campDirections(false);
    else if(plan?.reverse)ctx.uturn();
    ctx.guideHold=0;
  }
  updateCompany();
}
function onWatch(ctx){
  // Leave the first splash clear. A glance towards the leading animal
  // can prompt a single remark just as the herd starts down the bank.
  const wave=ctx.passage;
  if(wave?.view&&wave.age>=-3.65&&wave.age< -3.1&&ctx.seenWave!==wave.group&&
     t>=voiceUntil&&!talk.active&&!ctx.skyWatch&&Math.abs(ctx.driver.speed)<.8&&
     crossingView(ctx)?.animal){
    ctx.seenWave=wave.group;
    setVoice('Naserian','Here they come.',2320);return;
  }
  if(ctx.notice?.through&&!camera&&!talk.active&&t>=voiceUntil){
    const n=ctx.notice;n.through=false;
    if(ctx.animalTime-n.seen<15&&Math.hypot(ctx.driver.x-n.x,ctx.driver.z-n.z)<112){
      sound.radio();
      setVoice('Ranger Leah','The hold is lifted. Check both sides before you move.',4700);return;
    }
  }
  const info=ctx.field?.interest;
  if(!info||talk.active||camera||ctx.skyWatch||t<voiceUntil||ctx.pilotStop||nightPaused)return;
  const {key,a}=info;
  if(!info.urgent&&!ctx.passenger)return;
  if(!info.urgent&&(info.range>46||ctx.odometer<20))return;
  const at=ctx.lastComment;
  if(at&&(t-at.time<(info.urgent?10:46)||at.group===a.group&&t-at.time<63))return;
  ctx.lastComment={group:a.group,time:t};
  setVoice('Naserian',describe(info),4650,()=>drive?.ctx===ctx?noteDirection(info,ctx):null);
}
walk.hasKey=stay.has('camp');
if(walk.hasKey)el('arrival').firstChild.textContent='Return to your camp';
function fade(ms=490){
  if(!reduce)canvas.animate([{opacity:.06},{opacity:1}],{duration:ms,easing:'ease-out'});
}
function plan(page='menu'){
  if(boarding)return;
  document.body.classList.remove('clean');talk.end();lightPanel(false);stay.open(page);
  // Prepare the reusable jeep, sky and lights while the visitor browses.
  // Never build a route or advance the simulation on a speculative click.
  if(world&&window.requestIdleCallback&&!warming)warming=window.requestIdleCallback(warmExplore);
}
let warming;
function warmExplore(){
  warming=null;
  if(boarding||document.hidden||!el('outings').open)return;
  if(!regional)regional=region(world);
  else if(!prepareWoodland())return;
  warming=window.requestIdleCallback(warmExplore);
}
const travelStatus=el('travelStatus');
let photograph;
const sharedRiver=deserialize(location.hash);
const sharedHunt=location.hash==='#hunt';
const sharedWildlife=()=>wildlifeFrame(location.hash,getReport);
async function openEncounter(restore=null,hunt=false,fromLink=false){
  if(boarding||started||photograph)return;
  boarding=true;
  if(!restore&&!fromLink)sound.unlock();
  clearHint();keys.clear();pointers.clear();
  try{
    await prepareDrive(hunt?'Finding the lioness':'Opening the Mara River');
    regional??=region(world);
    const open=hunt?lionessHunt:riverPhoto;
    photograph=open({regional,world,restore,reduce:motionPreference.matches,sound,visit,audible:!restore&&!fromLink&&!muted,onExit(){
      photograph=null;last=0;
      if(hunt?location.hash==='#hunt':location.hash.startsWith('#river='))history.replaceState(history.state,'',location.pathname+location.search);
      el(hunt?'huntStart':'riverPhotoStart').focus({preventScroll:true});
    }});
    await regional.prepare(travelProgress);
    last=0;
  }catch(error){failure(error)}finally{boarding=false}
}
window.addEventListener('resize',()=>photograph?.resize());
window.addEventListener('hashchange',()=>{
  const frame=deserialize(location.hash);
  const hunt=location.hash==='#hunt';
  const sighting=sharedWildlife();
  if(!ready||(!frame&&!hunt&&!sighting)||modal()||boarding)return;
  if(sighting){
    if(photograph)el(photograph.restore?'rfExit':'huntExit').click();
    if(!started||log()&&!log().entry.personal)openReport(sighting.id,sighting,true);
    return;
  }
  if(photograph){
    if(frame&&photograph.restore)return photograph.restore(frame);
    if(hunt&&!photograph.restore)return;
    el(hunt?'rfExit':'huntExit').click();
  }
  openEncounter(frame,hunt,true);
});
function travelProgress(value){
  travelStatus.style.setProperty('--travel',String(value));
}
async function presentDrive(){
  // Upload the new view before showing a running clock or accepting
  // input. A first WebGL draw can include texture uploads and linking.
  await regional.prepare(travelProgress);
  visible=regional.render(t,yaw,pitch,zoom,0,lift,guidedSubject?.id);
  last=0;
}
async function prepareDrive(message){
  travelProgress(.04);
  travelStatus.firstElementChild.textContent=message;
  travelStatus.hidden=false;
  // Give the browser a paint before the synchronous terrain and herd work.
  await Promise.all([loadRelief(),new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)))]);
  while(!failed&&prepareWoodland())await yieldToBrowser();
  travelProgress(.09);
  await yieldToBrowser();
  if(failed)throw new Error('Loading interrupted');
}
// Keep the current seat, replay and camp clock paused behind the preview.
const sunsetView=el('sunsetView'),sunsetPlay=el('playSunset');
let sunsetAge=0,sunsetPaused=false;
function pauseSunset(value){
  sunsetPaused=value;
  sunsetPlay.textContent=sunsetAge>=6.2?'Replay':value?'Play':'Pause';
}
function previewSunset(){
  sunsetAge=0;pauseSunset(reduce);
  el('leaveSunset').textContent=started?'Back to my trip':'Back to title';
  el('sunsetGate').hidden=started;
  showDialog(sunsetView);
}
sunsetPlay.onclick=()=>{
  if(sunsetAge>=6.2)sunsetAge=0;
  pauseSunset(!sunsetPaused);
};
el('sunsetGate').onclick=()=>{sunsetView.close();startStay()};
function stayContext(){
  const onRoad=!drive&&!walk.active&&!picnic&&flightTime===null;
  const seat=free()&&!log()&&!visiting()&&!drive.ctx.skyWatch&&!weather.night;
  const atCampGate=seat&&drive.ctx.nearStay?.id==='sarova'&&dist(drive.ctx.driver,drive.ctx.nearStay)<8.5;
  return {w:walk,started,previous:previousStay,report:log()?.entry,reportHome:log()?.home,free:free(),seat,near:walk.active&&atCamp(walk)?.id,
    arrival:onRoad&&sec<DURATION,reception:onRoad&&sec>=DURATION||atCampGate,
    night:weather.night&&!log(),atGate:journey(sec).metres<1,air:flightTime!==null,
    green:weather.green,hasPhotos:!!(photos.size||memories.length)};
}
function takeInvitation(id){
  sound.unlock();
  if(camera)showCamera(false);
  if(id==='resume'){resumeStay();return}
  if(id==='back-to-road'){reportDrive();return}
  if(id==='back-to-trip'){returnTrip();return}
  if(id==='start'){startStay();return}
  if(id==='leah'){updateCompany();meetHere();return}
  if(id==='onward'){resetAim();play();return}
  if(id==='arrive'){if(free())visitCamp();else stepOut();return}
  if(id==='ride'){
    drive.lookout=drive.atReception=false;
    campDirections(true,sarova);resetAim();
    if(drive.ctx.passenger)drive.ctx.pilotStop=true;
    passengerPause();return;
  }
  if(id==='desk'){
    if(!walk.active)home();
    walk.go('desk');return;
  }
  if(id==='register'){walk.register();return}
  if(id==='sit'||id==='table'){campMoment(id==='sit'?'pool':'lunch');return}
  if(id==='door'){walk.go('door');return}
  if(id==='sunset'){
    if(!walk.active)home();
    walk.setSun(1066);walk.go('fire');fade();return;
  }
  if(id==='return'){
    home();
    if(!walk.night)walk.afterDrive();
    fade();return;
  }
  if(id==='peter'){walk.follow();return}
  if(id==='inside'){if(walk.unlocked)walk.go('room');else walk.useKey();return}
  if(id==='sleep'){walk.sleep();return}
  if(id==='marsh'){stay.mark('morningDrive');outing('wild2');return}
  outing(id);
}
function checkIn(){
  stay.mark('camp');
  if(shortRide)shortRide=false;
}
function home(path){
  const afterDark=weather.night&&walk.hasKey&&!path;
  leaveRegion();started=true;campStart();stepOut();
  if(afterDark)walk.afterDrive();
  if(path)walk.go(path);
}
function enterPreview(frame){
  if(!ready||started||modal())return;
  if(frame.i===0){startStay();return}
  const seen=frame.object&&visible.find(a=>a.object===frame.object);
  sound.unlock();leaveRegion();started=true;shortRide=false;cut=0;
  sec=frame.sec;camera=moving=glassing=false;lift=0;zoom=1;
  if(frame.i===3){
    // A seat by the fire does not sign anybody in or issue a room key.
    walk.restore({...frame.guest,x:-2,z:-47});
    setUI();
    setVoice('Peter',walk.hasKey?'I’ll walk you back whenever you’re ready.':'You’re just in time for the fire. We can slip back to reception when you’re ready.',4830);
  }else{
    if(frame.air){
      el('level').value=31;switchRide(true,false,null,frame.air);
      notify('Drag to look around   ·   Scroll to change height',3600);
    }else if(frame.object){
      shortRide=true;showCamera(true,true);
      zoom=frame.zoom;lift=1;zoomTo(zoom);
      if(seen)observation.track(seen,t);
      else passengerSight={object:frame.object,until:t+2};
    }else{
      moving=shortRide=true;setUI();paceHint('ride');
    }
    yaw=desiredYaw=frame.yaw;pitch=desiredPitch=frame.pitch;
  }
  canvas.focus({preventScroll:true});
}
function startStay(){
  if(walk.hasKey&&!previousStay){home();return}
  const fromTitle=!started;
  leaveRegion();shortRide=true;cut=0;sec=0;
  // The sunset preview has its own clock. Every new ride starts with
  // the full approach to the gate, however long the preview has played.
  play();fade();
  if(fromTitle)paceHint('ride');
}
function finishTransfer(){
  shortRide=false;campStart();fade();
}
function transferUpdate(){
  const distance=journey(sec).metres;
  // Keep the car at ordinary speed. Cut out two stretches of travel
  // while the arrival and the full road remain playable independently.
  if(!cut&&distance>=52){
    // Ease back to the road before the time cut. Give a lingering glance
    // a few more metres so the first family never vanishes mid-observation.
    if(distance<103&&(Math.abs(yaw)>.125||Math.abs(pitch)>.13)){
      if(distance>71)resetAim();
      return;
    }
    bend=nextBend(wildlifeSeed,reserveTime());
    resetAim();yaw=pitch=0;sec=timeAt(bend);cut=1;outingUI();fade(770);notify('Later on the drive  ·  '+km(CAMP-bend)+' to camp',2900);
  }else if(cut===1&&distance>=endOfBend(bend)){
    resetAim();yaw=pitch=0;sec=timeAt(CAMP-25);cut=2;outingUI();fade(770);notify('Sarova  ·  Reception ahead',2400);
  }
}
function outing(id,byRoad=false){
  if(boarding)return;
  if(id==='sunset-view'){previewSunset();return}
  sound.unlock();talk.end();lightPanel(false);
  if(id==='menu'||id==='day'||id==='reports'||id==='leaving'){plan(id);return}
  if(id==='lastMiles'||id==='fullRoad'){leaveForGate(id==='fullRoad');return}
  if(id.startsWith('find-')){
    const subject=lookup(id.slice(5));
    const stop=subject&&fieldStops(places,subject)[0];
    if(stop)visitNow(stop,subject.key,true);
    return;
  }
  if(id.startsWith('report-')){openReport(id.slice(7));return}
  if(log()&&(id==='river'||id==='night'))leaveRegion();
  if(id==='map'){atlas();return}
  if(id==='journal'){openBook();return}
  if(id==='figs'){
    el('sunHour').value=769;
    setWeather({rain:false});
    selfDrive(picnicTree).then(joinTable);return;
  }
  if(id==='fig-road'){id='figs';byRoad=true}
  if(id==='talek'){
    el('sunHour').value=914;
    selfDrive(places.find(p=>p.id==='town1')).then(visitTalek);return;
  }
  if(id==='gate'){
    leaveRegion();started=true;cut=0;shortRide=true;sec=0;setUI();updateCompany();meetHere();fade();return;
  }
  if(['isokon','pool','welcome'].includes(id)){
    if(!walk.active)home();
    if(walk.night||walk.dusk||walk.morning)walk.setSun(id==='isokon'?766:885);
    walk.go(id);return;
  }
  if(id==='camp'){
    if(walk.active){
      if(walk.hasKey)walk.map();
      else if(atCamp(walk)?.id==='desk')talk.meet('desk');
      else walk.go('desk');
    }else home(walk.hasKey?null:'desk');
    return;
  }
  if(id==='nature'){
    if(!walk.active)home();
    walk.natureWalk();stay.mark('guide');stay.mark('nature');fade(450);setUI();
    setVoice('Daniel','Come with me. I want to show you a builder in the garden.',4900);
    return;
  }
  if(id==='guide'){
    home('jeep');talk.meet('naturalist');stay.mark('guide');return;
  }
  if(id==='fire'){
    if(!walk.active)home();
    walk.restore({x:-2,z:-47,yaw:.67,pitch:-.12,night:true,dusk:true,moment:'fireside',escort:waitingGuard()});
    stay.mark('fire');fade(500);setUI();
    setVoice('Peter',walk.hasKey?'I’ll walk you to your tent after the fire.':'Come and sit. We’ll walk to reception together.',4100);
    return;
  }
  if(id==='room'){
    if(!walk.hasKey){home('desk');notify('Grace has your key at reception.');return}
    if(!walk.active)home();
    walk.go('door');return;
  }
  if(id.startsWith('air-')){
    const site=places.find(p=>p.id===id.slice(4));
    if(!site)return;
    setWeather({rain:false});
    el('sunHour').value=426;
    selfDrive(site).then(()=>{
      if(!free())return;
      stay.mark(id);sec=timeAt(HERD);
      switchRide(true,false,site.id);
    });
    return;
  }
  if(id==='air'){
    leaveRegion();started=true;sec=timeAt(HERD);switchRide(true,true);return;
  }
  if(id==='picnic'){
    leaveRegion();started=true;sec=timeAt(HERD);picnic=true;stay.mark('picnic');
    setUI();fade();notify('Drag to look around. Tap Binoculars to look closer.',3600);return;
  }
  const night=id==='night',river=id==='river';
  if(river)setWeather({green:false});
  const place=id==='base'?sarova:places.find(p=>p.id===(night?'wild11':river?'wild0':id));
  if(!place)return;
  el('sunHour').value=night?1080:river?riverMinute:id==='figs'?747:480;
  if(!byRoad&&!night&&!river&&place.species){
    // Start nearby keeps the wheel and keyboard in the visitor’s hands.
    // Park at a real sightline on that road, just as a map visit would.
    if(stay.has('slept'))stay.mark('morningDrive');
    visitNow(place,'',false,true);
    return;
  }
  const origin=byRoad?(free()&&!weather.night?here():sarova):place;
  selfDrive(origin,night).then(()=>{
    if(!free())return;
    if(byRoad)campDirections(true,place);
    if(byRoad||id==='base'){drive.atReception=false;desiredYaw=yaw=0}
    stay.mark(night?'night':'day');
    if(!night&&stay.has('slept'))stay.mark('morningDrive');
    fade(730);
    if(!byRoad&&drive.ctx.passage?.view){
      faceBank(drive.ctx,drive.ctx.passage.r);
      drive.atReception=true;stay.mark('river');
      const line=riverArrival(drive.ctx);
      if(line)setVoice('Naserian',line,4800);
      return;
    }
    notify(night?'Mara North  ·  Let your eyes adjust to the red light.':byRoad?'Follow the green route to '+place.name+'.':place.name+'  ·  Drive with the arrows. Stop to watch.',4000);
  });
}
function logAim(snap=false){
  const record=log();
  if(!record)return;
  const frame=reportFrame(drive.ctx,innerWidth/innerHeight,camera);
  record.lens=frame.zoom;record.lift=frame.lift;record.eye=frame.eye;
  // Rotate the lens by exactly as much as the eye moved this frame.
  // The normal pan damper still follows the moving subject on resume.
  if(frame.offset||record.offset){
    const {turn=0,tilt=0}=frame.offset??{};
    yaw+=turn-(record.offset?.turn??0);
    pitch+=tilt-(record.offset?.tilt??0);
    frame.yaw+=turn;frame.pitch+=tilt;
    record.offset=frame.offset;
  }
  if(!record.follow||camera&&observation.active())return;
  desiredYaw=yaw+Math.atan2(Math.sin(frame.yaw-yaw),Math.cos(frame.yaw-yaw));
  desiredPitch=frame.pitch;
  if(snap){yaw=desiredYaw;pitch=desiredPitch;zoom=record.lens;lift=record.lift}
}
async function openReport(id,frame,fromLink=false){
  const entry=findScene(id);
  if(!entry||boarding)return;
  if(!frame&&!fromLink&&!camera&&!entry.personal&&log()?.entry.id===id){
    stay.mark('reports');stay.mark('report-'+id);
    document.body.classList.remove('clean');
    restartReport(log());
    return;
  }
  // Changing replays should keep the single bookmark that brought you here.
  const openingCard=!started&&!fromLink&&id==='family';
  const home=openingCard?{kind:'intro',title:'the opening screen'}:
    log()?.home??(entry.personal&&log()?{kind:'report',id:log().entry.id}:snapshotTrip())??(fromLink?previousStay:null);
  if(!log())checkPoint();
  if(!fromLink)sound.unlock();
  boarding=true;
  try{
    await prepareDrive('Opening replay · '+entry.title);
    leaveRegion();started=true;
    const previous={...weather};
    Object.assign(weather,{green:entry.green,rain:!!entry.rain,night:false});
    const ctx=newSafari({...entry,id:'view'},entry.seed,entry.start);
    startReport(ctx,entry,previous);
    ctx.log.home=home;ctx.log.kept=replayBook.has(id);
    regional??=region(world);
    drive=regional.start(ctx,0);drive.hour=ctx.hour;
    if(frame){
      moveToFrame(ctx,frame.sec);
      ctx.log.orbit=frame.orbit;
    }
    if(openingCard&&motionPreference.matches)moveToFrame(ctx,0);
    if(fromLink||openingCard){
      if(id==='family')visit?.elephants?.();
      else visit?.wildlife?.();
    }
    if(!entry.personal&&!fromLink){stay.mark('reports');stay.mark('report-'+id)}
    el('toast').hidden=true;logAim(true);
    await presentDrive();
    if(failed)return;
    // A retry during loading must reopen the requested sighting.
    if(fromLink)history.replaceState(history.state,'',location.pathname+location.search);
    setUI();canvas.focus({preventScroll:true});fade(320);
    if(frame?.orbit)notify('Drag to move around this moment',3400);
  }catch(error){failure(error)}finally{boarding=false}
}
function restartReport(r){
  // Replay and selecting the same card again share the camera, terrain,
  // actors and trip bookmark. Neither action needs a new reserve.
  sound.unlock();scrollTravel.stop(t);pace.stop();clearVoice();
  observation.forget();el('proof').hidden=el('toast').hidden=true;
  delete r.orbit;delete r.offset;r.follow=true;
  moveToFrame(drive.ctx,0);
  r.paused=false;drive.clock=0;last=0;
  logAim(true);logPanel(r);canvas.focus({preventScroll:true});
}
function reportToggle(){
  const r=log();if(!r)return;
  if(r.done)return restartReport(r);
  if(r.paused)sound.unlock();
  if(r.orbit?.active)toggleOrbit(r);
  r.paused=!r.paused;logPanel(r);
}
function reportOrbit(){
  const r=log();
  if(!r||!canOrbit(r.entry.id)||r.entry.personal||camera)return;
  scrollTravel.stop(t);
  toggleOrbit(r,reduce);
  if(r.orbit.active){
    clearVoice();
    notify('Drag to move around this moment',2400);
  }else el('toast').hidden=true;
  logPanel(r);
}
async function reportCopy(){
  const r=log();
  if(!r?.orbit?.active)return;
  const url='https://ishita.space/masai-mara/'+wildlifeHash(r);
  try{
    await navigator.clipboard.writeText(url);
    if(r===log())notify('Link to this moment copied',2200);
  }catch{
    if(r===log())window.prompt('Copy a link to this moment',url);
  }
}
function followReport(){
  if(!log())return;
  if(log().orbit?.active)reportOrbit();
  log().follow=true;logAim();logPanel(log());
}
function keepDrive(){
  const record=log();
  if(!record?.entry.personal||record.kept)return;
  if(replayBook.stored.length>=3){notify('Three moments kept. Remove one from the journal to make room.',3800);return}
  if(!replayBook.save(record.entry)){notify('Couldn’t save this moment. Check browser storage.',3600);return}
  record.kept=true;el('keepDrive').hidden=true;
  notify('Kept in your field journal  ·  J',2900);
}
function watchAgain(){
  const entry=replayBook.view(drive.ctx,el('areaName').textContent);
  if(!entry){notify('Stay on this stretch for a few seconds first.');return}
  openReport(entry.id);
}
function returnTrip(){
  const point=log()?.home;
  if(!point)return;
  leaveRegion();
  return point.kind==='report'?openReport(point.id):restoreTrip(point);
}
async function reportDrive(){
  const entry=log()?.entry;if(!entry)return;
  const home=log().home;
  if(entry.personal&&home){
    leaveRegion();
    if(home.kind==='report')await openReport(home.id);
    else await restoreTrip(home);
    return;
  }
  const {x,z,angle}=drive.ctx.driver;
  await selfDrive({x,z,angle,id:'view',type:'track'});
  if(!free()||log())return;
  if(!drive.ctx.skyWatch){
    drive.ctx.passenger=true;drive.ctx.pilotStop=drive.ctx.studyArrival=true;
    setUI();
  }
  notify(entry.land+'  ·  Live drive  ·  '+el('showHour').textContent,3400);fade();
}
function nightToggle(){
  if(drive.ctx.odometer>=nightLength){outing('night');return}
  nightPaused=!nightPaused;
  if(nightPaused)brake();
  setUI();
}
function nightSightings(ctx){
  if(camera||ctx.odometer>=nightLength-15||t<voiceUntil||talk.active)return;
  const q=ctx.whoop;
  if(q&&q.age<1.26&&ctx.lastBout!==q.bout&&ctx.animalTime-(ctx.lastVoice??-Infinity)>62){
    ctx.lastVoice=ctx.animalTime;ctx.lastBout=q.bout;ctx.clockHint=ctx.animalTime-23;
    setVoice('Naserian','That long whoop, '+callBearing(ctx)+'. A spotted hyena. There may be an answer.',4940);
    return;
  }
  if(nightPaused||ctx.odometer<35||ctx.clockHint!=null&&ctx.animalTime-ctx.clockHint<32)return;
  const {x,z,angle}=ctx.driver;
  for(const a of ctx.creatures){
    const dx=a.x-x,dz=a.z-z;
    if(dx*dx+dz*dz>68*68)continue;
    const front=-dx*Math.sin(angle)-dz*Math.cos(angle);
    if(front<2||ctx.lastSubject===a.id||!lineOfSight(ctx,ctx.driver,a))continue;
    const side=dx*Math.cos(angle)-dz*Math.sin(angle);
    const where=Math.abs(side)<.32*front?'ahead':side>0?'to the right':'to the left';
    const hunt=a.activity==='stalk'||a.activity==='pursuit';
    setVoice('Naserian',hunt?'I’m lowering the lights. Watch quietly.':a.kind==='Spotted hyena'?'Those shoulders '+where+'. A spotted hyena. Shall we stop?':
      (a.speed>.25?'Movement ':'A shape ')+where+'. Shall we stop?',5200);
    ctx.lastSubject=a.id;ctx.clockHint=ctx.animalTime;
    break;
  }
}
function outingUI(){
  const night=weather.night;
  const parked=free()&&drive.ctx.skyWatch;
  el('watchNight').hidden=!parked;
  if(parked)el('dashboard').hidden=el('pedals').hidden=el('uturn').hidden=true;
  const show=picnic||night||shortRide;
  el('excursion').hidden=!show;
  el('souvenir').hidden=camera||!walk.active&&flightTime===null&&!visiting();
  el('flight').querySelector('#land span').textContent=wind?.overlook?'See from the bank':flightCamp?'Back to camp':'Return to jeep';
  el('lookDown').hidden=!!wind?.overlook;
  el('flightList').hidden=!!wind?.overlook;
  if(el('studyLens'))el('studyLens').hidden=visiting();
  el('atlasOpen').querySelector('span').textContent=walk.active?'Mara map':'Map';
  el('atlasOpen').setAttribute('aria-label',walk.active?'Mara map':'Map');
  el('atlasOpen').title=walk.active?'Mara map':'Map';
  el('drift').textContent=wind?.landed?'Fly again':hover?'Resume drift':'Pause drift';
  el('flightName').textContent=wind?.site?wind.site.name:'Above the Mara';
  el('airTime').textContent=wind?.overlook?'Aerial view  /  River watch':'Balloon flight  /  Sunrise';
  el('plans').hidden=camera;
  document.body.dataset.outing=night?'night':picnic?'picnic':shortRide?'transfer':flightTime!==null?'flight':walk.active?'camp':'';
  el('place').querySelector('small').textContent=night?'Mara North   /   After dark':weather.green?'Kenya   /   Green season':'Kenya   /   August 2016';
  if(!show)return;
  const finished=night&&drive.ctx.odometer>=nightLength;
  el('driveRow').hidden=true;
  el('outNote').textContent=night?'Mara North  /  With Naserian':picnic?'The picnic tree  /  Midday':cut===2?'Sarova  /  Reception ahead':cut===1?'Sarova  /  Camp road':'Sekenani  /  To camp';
  el('outTitle').hidden=shortRide&&moving;
  el('outTitle').textContent=night?finished?'End of the drive':'Night safari':picnic?'Under the acacia':'On the way to camp';
  el('outAction').textContent=night?finished?'Ride again':nightPaused?'Continue':'Stop and listen':picnic?'Talk to Naserian':moving?'Stop here':'Continue';
  el('outLeave').textContent=shortRide?'Skip to camp':'Back to camp';
  el('driveFromSeat').hidden=!shortRide;
  el('takeWheel').hidden=!shortRide||innerWidth<740;
  el('uturn').hidden=el('aerial').hidden=true;
  el('glasses').hidden=false;
  if(picnic||night)el('resume').hidden=true;
  if(night){
    el('dashboard').hidden=el('pedals').hidden=el('lightButton').hidden=true;
  }
  if(shortRide)el('tools').hidden=false;
}
function keepView(){
  if(viewPending||!started||modal())return;
  viewPending=true;
}
function caption(){
  if(watch.current)return watch.current.title+' over '+(walk.active?'Sarova':weather.night?'Mara North':el('areaName').textContent);
  if(drive?.ctx.visit?.kind==='figs')return drive.ctx.visit.stage==='photo'?'The group at Picnic Tree':'Lunch under the figs';
  if(visiting())return 'Talek  ·  An afternoon with Sian';
  if(log())return log().entry.land+'  ·  '+log().entry.title;
  if(walk.active)return el('where').textContent+(walk.night?' at night':walk.dusk?' at dusk':'');
  if(flightTime!==null)return (wind?.overlook?'Above ':'Sunrise above ')+(wind?.site?.name||'the Mara');
  if(picnic)return 'Under the acacia';
  if(weather.night)return 'Mara North at night';
  if(free())return el('areaName').textContent+(drive.ctx.skyWatch?' by moonlight':weather.rain?' in the rain':weather.green?' in the green season':'');
  return el('location').textContent||'The drive to camp';
}
function saveView(){
  viewPending=false;
  const where=caption();
  const still=capture();
  confirmShot(saveShot({name:where,place:viewpoint(),url:still.toDataURL('image/jpeg',.88),wildlife:false}));
}
let recentShot,proofTimer,proofInCamera=false;
function confirmShot(shot){
  visit?.photo();
  sound.shutter();flash();updateJournalCount();
  el('toast').hidden=true;
  const button=el('proof');
  recentShot=shot;
  button.querySelector('img').src=shot.url;
  button.querySelector('span').textContent=(shot.wildlife?shot.name:'View')+' saved';
  button.querySelector('i').textContent='☆';
  button.setAttribute('aria-pressed','false');
  button.hidden=false;
  clearTimeout(proofTimer);
  proofInCamera=camera;
  if(!camera)proofTimer=setTimeout(()=>button.hidden=true,5500);
}
el('proof').onclick=e=>{
  if(!recentShot)return;
  if(e.detail)el('proof').blur();
  star(recentShot);
  el('proof').setAttribute('aria-pressed',String(recentShot.starred));
  el('proof').querySelector('span').textContent=recentShot.starred?'Favourite':'Saved';
  el('proof').querySelector('i').textContent=recentShot.starred?'★':'☆';
};
document.addEventListener('journalstoragefailed',()=>{
  el('proof').hidden=true;
  el('storageWarning').hidden=false;
  el('printLimit').textContent='Storage unavailable. Save your page before leaving.';
  if(!modal())notify('Photo kept for this visit. Download it in your journal.',4700);
});
function flash(){
  el('flash').hidden=false;
  setTimeout(()=>el('flash').hidden=true,300);
}

function brake(){
  if(!free())return;
  if(log()){keys.clear();return}
  keys.clear();drive.ctx.driver.speed=0;moving=false;
  if(drive.ctx.passenger)drive.ctx.pilotStop=true;
}
async function selfDrive(start,night=false,request=null,subject=null){
  if(boarding)return;
  sound.unlock();
  boarding=true;
  try{
    await prepareDrive(subject?'Looking for '+subject.plural:night?'Setting out for Mara North':
      start?.name?'Heading to '+start.name:'Preparing your jeep');
    leaveRegion();
    setWeather({night});nightPaused=false;
    if(subject){
      const choice=bestStop(subject,wildlifeSeed,reserveTime(),Number(el('sunHour').value)/60);
      start=choice.place;request=fieldRequest(start,subject.key);
    }
    const ctx=newSafari(start?.id===gate.id?approachAt(-23):start,wildlifeSeed);
    ctx.guidedNight=night;
    if(request&&!night){
      ctx.hour=Number(el('sunHour').value)/60;
      ctx.advance(0,0,0,true,ctx.animalTime);
    }
    if(night)ctx.traffic.length=0;
    started=true;regional??=region(world);
    drive=regional.start(ctx,0);
    if(request&&!night)stopForView(ctx,request);
    daylight();
    if(ctx.nearStay&&start?.id===ctx.nearStay.id&&start.type!=='gate'){
      const a=ctx.nearStay.angle-ctx.driver.angle;
      desiredYaw=yaw=Math.atan2(Math.sin(1.03-a),Math.cos(1.03-a));
      drive.atReception=true;
    }
    await presentDrive();
    el('toast').hidden=true;setUI();
    return start;
  }catch(error){failure(error)}finally{boarding=false}
}
async function takeWheel(routeToCamp=false){
  if(free())return;
  const goingToCamp=shortRide||routeToCamp===true;
  const p={...here()};
  if(!drive&&!walk.active&&(p.id===gate.id||p.id==='current')){
    Object.assign(p,approachAt(journey(sec).metres));
    el('sunHour').value=gateMinute;
  }
  if(drive)p.angle=drive.ctx.along(drive.s).angle;
  await selfDrive({...p});
  if(goingToCamp&&free()){
    campDirections(true,sarova);setUI();updateCompany();
    setVoice('Naserian','I’ve marked the road to camp. You can turn off whenever you like.',3700);
  }
}
const timeLabel=minutes=>(Math.floor(minutes/60)%12||12)+':'+String(minutes%60).padStart(2,'0')+(minutes<720?' am':' pm');
function daylight(continuous=false){
  if(!walk.active)delete el('lightPanel').dataset.campHour;
  const slider=el('sunHour'),minutes=Number(slider.value);
  if(free()&&!continuous)delete drive.ctx.sunClock;
  const running=Boolean(free()&&drive.ctx.sunClock?.running);
  el('passTime').setAttribute('aria-pressed',String(running));
  el('passTime').querySelector('span').textContent=running?'Hold this light':'Let time pass';
  el('lightButton').toggleAttribute('data-running',running);
  const hour=timeLabel(minutes);
  el('lightTime').textContent=el('showHour').textContent=hour;
  slider.style.setProperty('--progress',100*minutes/Number(slider.max)+'%');
  slider.setAttribute('aria-valuetext',hour);
  if(free()){
    const ctx=drive.ctx,wasParked=ctx.skyWatch;
    ctx.hour=drive.hour=weather.night?20:minutes/60;
    ctx.skyWatch=!weather.night&&(minutes<360||minutes>1110);
    if(wasParked!==ctx.skyWatch){
      if(ctx.skyWatch){
        brake();if(ctx.passenger)ctx.pilotStop=true;
        if(running)notify('Dusk. We’ll stay parked here, or join the guide in Mara North.',5600);
      }else if(wasParked){
        if(!camera&&desiredPitch>.265)desiredPitch=0;
        if(running)notify('First light. You can set off again.',3800);
      }
      if(wasParked!==undefined)setUI();
    }
  }
  updateHours();
}
function lightPanel(show){
  el('lightPanel').hidden=!show;
  el('lightButton').setAttribute('aria-expanded',String(show));
}
function beforeSkyChange(change){
  if(log()||weather.night)return;
  const ctx=walk.active?parkedSafari?.ctx:free()?drive.ctx:null;
  if(!ctx)return;
  const now=reserveTime(),minutes=+el('sunHour').value;
  if(change.green!==undefined&&change.green!==weather.green){
    // A deliberate jump between seasons starts a new calendar.
    const moving=ctx.sunClock?.running;delete ctx.sunClock;
    if(moving)preserveLight(ctx,now,minutes,{...weather,...change}).change(now,true,{...weather,...change});
  }else if(change.rain!==undefined){
    const sky=preserveLight(ctx,now,minutes,weather);
    sky.change(now,sky.running,{...weather,...change});
  }
}
el('passTime').onclick=()=>{
  if(!free()||log()||weather.night)return;
  const now=reserveTime(),sky=preserveLight(drive.ctx,now,+el('sunHour').value,weather);
  sky.change(now,!sky.running,weather);
  daylight(true);
  if(sky.running){lightPanel(false);notify('An hour of light passes each minute. Wildlife moves at its usual pace.',4200)}
};
function advanceLight(ctx,ride=drive){
  const sky=ctx.sunClock;
  if(!sky?.running||ctx.visit)return;
  const minute=sky.minute(reserveTime());
  const whole=Math.floor(minute);
  if(+el('sunHour').value!==whole){
    el('sunHour').value=whole;
    if(ride===drive)daylight(true);
  }
  ctx.hour=ride.hour=minute/60;
}
el('sunHour').oninput=()=>daylight();
el('campMinute').oninput=()=>{
  if(!walk.active||walk.night)return;
  walk.setSun(+el('campMinute').value);reflectCampLight();
};
for(const b of document.querySelectorAll('[data-minute]'))b.onclick=()=>{
  if(walk.active){
    if(walk.night||+b.dataset.minute>1080)return;
    walk.setSun(+b.dataset.minute);
    reflectCampLight();
  }else {el('sunHour').value=b.dataset.minute;daylight()}
  fade(380);
};
function reflectCampLight(){
  const minutes=walk.night?1230:walk.minute;
  const panel=el('lightPanel');
  if(panel.dataset.campHour!==String(minutes)){
    panel.dataset.campHour=minutes;
    const label=walk.night?'Night':minutes===1080?'Sunset':minutes===360?'Dawn':minutes===720?'Noon':timeLabel(minutes);
    el('lightTime').textContent=el('showHour').textContent=label;
    const slider=el('campMinute');
    slider.value=el('sunHour').value=minutes;
    slider.style.setProperty('--progress',100*(minutes-360)/750+'%');
    slider.setAttribute('aria-valuetext',label);
    el('lightButton').removeAttribute('data-running');
    updateHours();
  }
}
function toggleLight(){
  if((!free()&&!walk.active)||camera||weather.night)return;
  if(el('lightPanel').hidden)brake();
  lightPanel(el('lightPanel').hidden);
}
function turnAround(){
  if(!free()||camera||weather.night||drive.ctx.skyWatch)return;
  brake();drive.ctx.uturn();resetAim();yaw=pitch=0;
  if(!reduce)canvas.animate([{opacity:.18},{opacity:1}],{duration:330});
}
function visitCamp(){
  if(free()){
    brake();parkedSafari=drive;drive=null;
    const sky=parkedSafari.ctx.sunClock;
    parkedSafari.fastClock=sky?.running;
    if(parkedSafari.fastClock)sky.change(reserveTime(),false,weather);
    resetAim();sec=DURATION;stepOut();
    walk.arriving(parkedSafari.hour);reflectCampLight();
    return;
  }
  leaveRegion();campStart();stepOut();
}
function here(){
  if(wind?.site)return {...wind.site,flight:true};
  if(wind||picnic){
    const {x,z}=picnic?world.stop.root.position:world.station();
    return {...fromGate(x,z),id:wind?'flight':'tea',name:wind?'Above Sekenani':'Picnic tree',type:'track',flight:!!wind};
  }
  if(drive){
    const {s,ctx}=drive;
    if(ctx.free)return {...ctx.driver,name:'Your jeep',id:'current',type:'track',nearPlace:atLookout(ctx)};
    if(s<1)return {...ctx.trip.origin};
    if(s>=ctx.length-1)return {...ctx.trip.place};
    return {...ctx.at(s),name:'Your jeep',id:'current',type:'track'};
  }
  if(walk.active||sec>=DURATION)return sarova;
  const m=journey(sec).metres;
  return !started||m<18?gate:{...openingPoint(m),name:'Your jeep',id:'current',type:'track'};
}
function leaveRegion(){
  scrollTravel.stop(t);pace.stop();
  clearFarewell();
  replayBook.flush();routeDiary.cut();passengerSight=null;observation.forget();visible=[];
  el('proof').hidden=true;
  if(visiting())hostHere().end(drive.ctx);
  if(log())Object.assign(weather,log().previous);
  clearVoice();
  document.body.classList.remove('clean');talk.end();
  campDirections(false);
  if(weather.night)setWeather({night:false});
  nightPaused=shortRide=picnic=hover=flightCamp=viewPending=false;
  if(drive||parkedSafari)regional.dispose();
  parkedSafari=null;
  drive=null;walk.stop();walk.active=false;walk.dusk=walk.night=false;walk.escort=null;
  glassing=camera=moving=pending=false;flightTime=null;wind=null;
  travel.min=START;travel.max=CAMP;
  power=1.8;zoom=1;lift=yaw=pitch=0;resetAim();
  keys.clear();pointers.clear();delete canvas.dataset.road;
}
async function startRegion(trip,m){
  if(boarding)return;
  boarding=true;
  try{
    sound.unlock();
    await prepareDrive('Opening the route');
    leaveRegion();
    started=true;regional??=region(world);
    drive=regional.start(trip,m);travel.min=0;travel.max=trip.length;
    await presentDrive();
    el('toast').hidden=true;moving=true;setUI();
  }catch(error){failure(error)}finally{boarding=false}
}
// The live route, the self-drive compass and a ride from camp share the
// same road controller. Only an explicit preview runs the scenic tour.
async function mappedRide(trip,metres,passenger,query=''){
  if(boarding)return;
  sound.unlock();talk.end();lightPanel(false);
  const point=metres>0?roadMarker(trip.route.slice().reverse(),trip.length-metres):undefined;
  if(!free()||log()||weather.night||visiting()){
    const p=trip.origin;
    if(weather.night||log())el('sunHour').value=480;
    await selfDrive(point||p);
  }else{
    brake();
    if(camera)showCamera(false);
    if(point)drive.ctx.rejoin(point);
  }
  if(!free()||log())return;
  const ctx=drive.ctx;
  drive.lookout=drive.atReception=false;
  ctx.passenger=passenger;ctx.pilotStop=!!ctx.skyWatch;
  ctx.guideHold=0;
  // The same plain can be chosen for several species. Remember the query,
  // but wait until arrival to use it for the guide's answer.
  ctx.studyArrival=false;
  ctx.guideRequest=fieldRequest(trip.place,query);
  observation.forget();
  campDirections(true,trip.place);
  const advice=destinationAdvice(ctx);
  if(passenger&&advice.reverse&&!advice.arrived)ctx.uturn();
  resetAim();yaw=pitch=0;
  el('toast').hidden=true;clearVoice();stay.mark('day');setUI();fade(400);
  canvas.focus({preventScroll:true});
  if(ctx.skyWatch)notify('Route ready. Wait for first light to set off.',3100);
  else if(passenger)setVoice('Naserian','We’re heading for '+trip.place.name+'. Tell me if you’d like me to stop.',4350);
  else notify('Follow the green track to '+trip.place.name+'.',3400);
}
// The last stretch runs on the same tracks and wall clock as any other
// drive. Changing route or driving away cancels the farewell.
async function leaveForGate(whole){
  if(boarding)return;
  if(log())leaveRegion();
  const outward=directions(gate,sarova);
  const start=whole?sarova:roadMarker(outward.route,143);
  el('sunHour').value=1028;
  await selfDrive(start);
  if(!free())return;
  const ctx=drive.ctx;
  ctx.farewell={arrived:false,choice:null};
  campDirections(true,gate);ctx.passenger=true;ctx.pilotStop=false;
  if(destinationAdvice(ctx).reverse)ctx.uturn();
  drive.atReception=false;resetAim();yaw=pitch=0;
  setUI();fade();canvas.focus({preventScroll:true});
  setVoice('Naserian',whole?'One more drive together. We can take our time on the road to Sekenani.':'Just around this bend. Look out for the trees by the gate.',4200);
}
let lastNote='',pageTrip=null,hideTimer=0,openTimer=0;
function inSilence(){return !!drive?.ctx.farewell?.finished}
function clearFarewell(){
  clearTimeout(hideTimer);clearTimeout(openTimer);
  el('lastLight').hidden=true;pageTrip=null;
  document.body.removeAttribute('data-quiet');document.body.removeAttribute('data-farewell');
}
function carryMemory(note,comment){
  const field=el('inscription');
  // Suggested lines can change with the conversation, but handwriting
  // from earlier in the journey belongs to the visitor.
  if(note&&(!field.value.trim()||field.value===lastNote)){
    field.value=lastNote=note;
    field.dispatchEvent(new Event('input'));
  }
  keepReply(comment);
}
function openLastPage(note='',own=false,comment=''){
  const trip=drive?.ctx.farewell;
  if(!trip||!trip.arrived)return;
  if(own){
    trip.choice='own';
    const field=el('inscription');
    if(field.value===lastNote){field.value='';field.dispatchEvent(new Event('input'))}
    lastNote='';
  }
  if(!trip.finished)carryMemory(note,comment);
  pageTrip=trip;trip.read=true;talk.end();
  clearTimeout(hideTimer);clearTimeout(openTimer);
  drawJournal();
  const label=trip.finished?'Back to the view':'Back to Naserian';
  el('closePage').hidden=false;
  el('closePage').firstChild.textContent=label+' ';
  el('letter').querySelector('.close').setAttribute('aria-label','Close journal page');
  el('makePrint').click();
  if(own)el('inscription').focus();
  checkPoint();
}
function revealCoda(){
  if(!inSilence()||modal()||el('lastLight').hidden||openTimer)return;
  const coda=el('coda');
  coda.classList.add('visible');
  clearTimeout(hideTimer);
  if(!reduce)hideTimer=setTimeout(()=>coda.classList.remove('visible'),7200);
}
function finishStay(note='',comment='',resume=false){
  const trip=drive?.ctx.farewell;
  if(!trip?.arrived)return;
  if(!resume)carryMemory(note,comment);
  trip.finished=true;delete trip.until;
  drive.ctx.passenger=true;drive.ctx.pilotStop=true;
  brake();keys.clear();clearVoice();lightPanel(false);talk.end();resetAim();
  el('proof').hidden=el('toast').hidden=true;
  el('lastingLine').textContent=el('fieldNote').value.trim()||'We have time. Just listen.';
  document.body.setAttribute('data-quiet','');
  el('lastLight').hidden=false;
  el('coda').classList.remove('visible');
  if(!resume)setVoice('Naserian','We have time. Just listen.',3100);
  canvas.focus({preventScroll:true});
  openTimer=setTimeout(()=>{openTimer=0;revealCoda()},resume||reduce?100:3800);
  saveTrip();checkPoint();
}
el('letter').addEventListener('close',()=>{
  const trip=pageTrip;
  if(!trip)return;
  pageTrip=null;
  el('closePage').hidden=true;
  el('letter').querySelector('.close').setAttribute('aria-label','Back to the journal');
  if(drive?.ctx.farewell!==trip)return;
  if(trip.finished){
    el('lastingLine').textContent=el('fieldNote').value.trim()||'We have time. Just listen.';
    revealCoda();
  }else if(!modal())talk.meet('cab');
});
el('readPage').onclick=()=>openLastPage();
el('exploreAgain').onclick=()=>{
  if(!inSilence())return;
  clearFarewell();clearVoice();delete drive.ctx.farewell;
  drive.ctx.studyArrival=true;
  campDirections(false);setUI();fade(420);checkPoint();
  canvas.focus({preventScroll:true});
};
window.addEventListener('pointermove',()=>{if(inSilence())revealCoda()},{passive:true});
el('coda').addEventListener('focusin',revealCoda);
function lastStop(ctx){
  const trip=ctx.farewell,guide=destinationAdvice(ctx);
  if(!trip)return;
  if(guide?.place!==gate||ctx.skyWatch){
    delete ctx.farewell;clearFarewell();return;
  }
  if(trip.arrived&&!guide.arrived&&dist(ctx.driver,gate)>15){
    // The driver has taken the wheel again and left the gate.
    delete ctx.farewell;clearFarewell();campDirections(false);updateCompany();return;
  }
  if(!guide.arrived||camera||talk.active||trip.finished)return;
  if(!trip.arrived){
    ctx.pilotStop=true;trip.arrived=true;trip.until=t+1.85;
    document.body.toggleAttribute('data-farewell',true);
    brake();stay.mark('leaving');clearVoice();setUI();
    setVoice('Naserian','Sekenani. I’ll switch off here.',3100);
  }else if(t>=trip.until){
    delete trip.until;
    if(!document.body.classList.contains('clean')){clearVoice();talk.meet('cab')}
  }
}
function shorten(){
  if(!free()||log()||camera||talk.active||weather.night||visiting()||drive.ctx.skyWatch)return;
  const ctx=drive.ctx,advice=destinationAdvice(ctx);
  if(!advice||advice.arrived)return;
  if(!ctx.farewell){
    const wanted=ctx.guideRequest;
    visitNow(advice.place,wanted?.placeId===advice.place.id?wanted.plural:'');
    return;
  }
  if(!stageDistance(advice))return;
  sound.unlock();clearVoice();lightPanel(false);
  const auto=ctx.passenger&&!ctx.pilotStop;
  brake();
  const now=reserveTime(),point=clearMarker(ctx,advice,now);
  if(!point){
    ctx.advance(0,0,0,true,now);
    notify('Animals on the track ahead. Let’s wait for an opening.');return;
  }
  routeDiary.cut();ctx.rejoin(point,now);
  const plan=destinationAdvice(ctx);
  if(plan.reverse&&!plan.arrived)ctx.uturn();
  ctx.pilotStop=ctx.passenger&&!auto;
  drive.atReception=false;resetAim();yaw=pitch=0;
  fade(650);setUI();
  notify('Later on  ·  '+km(plan.remaining)+' to '+plan.place.name,3100);
}
// A recent sighting is a snapshot of this stay's own simulation at the
// road stop. Leave its animals and the player's current vehicle untouched.
function recentSighting(place,subject){
  const minutes=Number(el('sunHour').value);
  if(!subject||weather.night||log()||minutes<360||minutes>1110)return false;
  return !!survey(place,subject,wildlifeSeed,reserveTime(),minutes/60);
}
function lookHere(p,query){
  if(!p?.species||!free()||log()||visiting()||weather.night||drive.ctx.farewell||drive.ctx.skyWatch)return;
  const request=fieldRequest(p,query);
  if(!request)return;
  const ctx=drive.ctx;
  if(ctx.guideRequest?.kind!==request.kind)observation.forget();
  ctx.guideRequest=atLookout(ctx)===p.id?{...request,x:ctx.driver.x,z:ctx.driver.z}:request;
  ctx.studyArrival=true;
  const match=guideSearch(ctx)?.match;
  if(match&&!camera&&ctx.pilotStop){
    const aim=aimAt(ctx,match.a);
    desiredYaw=yaw+Math.atan2(Math.sin(aim.yaw-yaw),Math.cos(aim.yaw-yaw));desiredPitch=aim.pitch;
  }
  setUI();
  notify(match?'Open binoculars for a closer look.':'Look for '+request.plural+' along the track.',3200);
}
function quietBank(ctx,p){
  const request=ctx.guideRequest;
  const river=ctx.passage?.r;
  const submerged=request.kind==='Crocodile'&&river&&ctx.creatures.some(a=>a.kind==='Crocodile'&&a.dive>.06);
  const [label,id]=request.replay;
  const line=submerged?'The surface is still. Let’s give it a minute.':
    'No sign of '+request.plural+' yet. '+localClue(request);
  setVoice('Naserian',line,10700,null,p.name);
  const button=document.createElement('button');
  button.className='quietOption';button.type='button';
  button.textContent=submerged?'Wait at the bank':'Replay · '+label;
  button.onclick=()=>{
    if(drive?.ctx!==ctx||boarding||camera)return;
    if(!submerged){openReport(id);return}
    const seconds=timeToSurface(river,wildlifeSeed,reserveTime());
    if(seconds>0)waitInField(seconds);
    clearVoice();fade(510);ctx.advance(0,0,0,true,reserveTime());
    const sight=guideSearch(ctx)?.match;
    if(!sight){quietBank(ctx,p);return}
    const aim=aimAt(ctx,sight.a);
    desiredYaw=yaw=aim.yaw;desiredPitch=pitch=aim.pitch;
    showCamera(true,true);guidedSubject={id:sight.a.id,until:t+2.7};
    zoomTo(clamp(sight.range/9,2.5,5.5));
    setVoice('Naserian','There. Two eyes just above the water.',3270);
  };
  el('fieldVoice').append(button);
}
async function visitNow(p,query='',closer=false,atWheel=false){
  const request=p.species?fieldRequest(p,query):null;
  if(atWheel&&request)request.atWheel=true;
  const visited=await selfDrive(p,false,request,closer?lookup(query):null);
  if(!visited)return;
  p=visited;
  if(!free()||log()||drive.ctx.skyWatch||weather.night)return;
  if(p.species){
    drive.ctx.passenger=!atWheel;drive.ctx.pilotStop=!atWheel;drive.ctx.studyArrival=true;
    if(atWheel)drive.atReception=true;
    drive.ctx.guideRequest??=fieldRequest(p,query);
    // Re-check in the current light. Animals may have moved since the map opened.
    const ctx=drive.ctx;
    // Animals and Places are two ways to the same roadside lookout.
    // Even without a search, face a visible animal from the place card.
    // The jeep is parked. Subsequent updates move the animals freely.
    if(ctx.guideRequest)ctx.advance(0,0,0,true,reserveTime());
    const guide=guideSearch(ctx)?.match??firstInView(ctx,ctx.guideRequest);
    if(guide){
      const aim=aimAt(drive.ctx,guide.a);
      desiredYaw=yaw=aim.yaw;desiredPitch=pitch=aim.pitch;
    }else if(p.panorama){
      desiredYaw=yaw=-1.37;
      desiredPitch=pitch=-.115;
    }else if(p.id==='wild2'){
      desiredYaw=yaw=atWheel?1.275:-1.275;
      desiredPitch=pitch=-.113;
    }else if(ctx.passage?.view&&ctx.passage.r.id===p.id){
      faceBank(ctx,ctx.passage.r);
    }else if(p.id==='wild5'){
      const water=ctx.lookoutStop?.bank??ctx.water?.(ctx.driver.x,ctx.driver.z);
      if(water){
        const aim=aimAt(ctx,{...water,kind:'Hippo',waterborne:true,size:1});
        desiredYaw=yaw=aim.yaw;desiredPitch=pitch=aim.pitch-.055;
      }
    }
    stay.mark('day');
    fade(440);setUI();
    if(guide&&closer&&ctx.guideRequest?.kind===guide.a.kind){
      // An explicit choice in Explore asks for a sighting. Use the guide's
      // current line of sight. Keep the map's general Visit now in the jeep.
      showCamera(true,true);
      guidedSubject={id:guide.a.id,until:t+2.7};
      zoomTo(clamp(guide.range/11,1.8,4.1));
      return;
    }
    if(guide){
      setVoice('Naserian',atTheWindow(ctx,guide),4610,()=>drive?.ctx===ctx?noteDirection(guide,ctx):null,p.name);
    }else if(ctx.guideRequest?.requested&&ctx.guideRequest.replay){
      quietBank(ctx,p);
    }else{
      const w=ctx.passage,request=ctx.guideRequest;
      const clue=w?.view&&!weather.green&&!request?.requested?
        riverArrival(ctx)||'Let’s look along the bank.':
        request?localClue(request):'Take a moment. Look for movement along the edge of the grass.';
      setVoice('Naserian',clue,4370,null,p.name);
    }
    return;
  }
  fade(440);setUI();
  notify(p.name+(p===sarova?'  ·  Step out at reception':'  ·  Drag to look around'),3100);
}
const atlas=buildAtlas({
  book:routeDiary.book,getHere:here,showDialog,onTrip:outing,selfDrive:visitNow,lookHere,recentSighting,takeWheel,free,isGuided:()=>!!drive&&!free(),
  getTraffic:()=>drive?regional.traffic():[],
  onDrive:startRegion,onRoute:mappedRide,
  onOpening(){leaveRegion();sec=0;play()},
  onReturn(){leaveRegion();campStart()}
});
function regionalMeter(){
  const {s,ctx}=drive,p=ctx.trip.place,remain=ctx.length-s;
  const next=ctx.events.find(e=>e.s>s+.1);
  const zone=ctx.stops.find(q=>Math.abs(q.s-s)<76&&q.type==='gate')?.name||types[ctx.zone(s)];
  el('location').textContent=zone;
  el('remaining').textContent=km(remain)+' left';
  el('legName').textContent=p.name;
  el('skipAhead').title='Skip to '+(next?.name||p.name)+' (N)';
  travel.value=s;
  travel.style.setProperty('--progress',(100*s/ctx.length)+'%');
  travel.setAttribute('aria-valuetext',zone+', '+km(remain)+' to '+p.name);
}
function moveRegional(s,stop){
  drive.s=clamp(s,0,drive.ctx.length);
  drive.focus=null;drive.aim=stop?.animal??null;
  camera=pending=moving=false;zoom=1;lift=pitch=yaw=0;resetAim();
  el('toast').hidden=true;setUI();
  if(stop&&s<drive.ctx.length-.01)notify(stop.name+'  ·  '+km(drive.ctx.length-s)+' to '+drive.ctx.trip.place.name);
}
function campStart(){
  sound.unlock();started=true;jumpTo(CAMP);
}
function stepOut(){
  if(!started||sec<DURATION||camera||flightTime!==null)return;
  sound.unlock();keys.clear();pointers.clear();walk.start();
  el('toast').hidden=true;
  setUI();paceHint('walk');
  if(!reduce)canvas.animate([{opacity:.12},{opacity:1}],{duration:470});
}
// At a terminus the driver has pulled round in the court by the
// time we return. Preserve the lane and any onward itinerary elsewhere.
function departCamp(){
  const ctx=drive.ctx;
  if(ctx.edge?.b.edges.length===1&&ctx.edge.len-ctx.edge.d<25){
    if(destinationAdvice(ctx)?.arrived)campDirections(false);
    ctx.uturn();
  }
  drive.atReception=false;
  resetAim();yaw=pitch=0;setUI();fade();
  canvas.focus({preventScroll:true});
}
function boardJeep(){
  if(!walk.active||boarding)return;
  const car=walk.car,minute=walk.minute;
  el('sunHour').value=minute;
  walk.stop();walk.active=false;walk.dusk=walk.night=walk.morning=false;
  keys.clear();pointers.clear();
  if(parkedSafari){
    drive=parkedSafari;parkedSafari=null;drive.lookout=false;
    const changed=Math.round(drive.hour*60)!==minute;
    if(changed)delete drive.ctx.sunClock;
    if(drive.fastClock&&!changed){
      const now=reserveTime();
      preserveLight(drive.ctx,now,minute,weather).change(now,true,weather);
    }
    drive.fastClock=false;daylight(true);departCamp();return;
  }
  selfDrive(car?{...car,id:'view'}:sarova).then(()=>{
    if(!free())return;
    if(car){
      drive.ctx.passenger=car.passenger===true;drive.ctx.pilotStop=drive.ctx.passenger;
      if(Number.isFinite(car.odometer))drive.ctx.odometer=car.odometer;
      if(car.running&&minute===car.minutes){
        const now=reserveTime();
        preserveLight(drive.ctx,now,minute,weather).change(now,true,weather);
        daylight(true);
      }
    }
    departCamp();
  });
}
travel.min=START;travel.max=CAMP;
const stops=[
  [41,'the first zebras'], [HERD,'the herd'], [1330,'the giraffes'],
  [1950,'the woodland'], [2460,'the final approach'], [CAMP,'camp']
];
const nextStop=s=>stops.find(([m])=>m>s+.01)??stops.at(-1);
function meter(){
  if(log())return;
  if(free())return dashboard(drive.ctx);
  if(drive)return regionalMeter();
  const {metres:s}=journey(sec),d=CAMP-s;
  const zone=s<20?'Sekenani Gate':s<158?'Sekenani':s<560?'Open plains':s<925?'The herd':
    s<TURNOFF-35?'Open plains':s<TURNOFF+65?'Camp turnoff':d>108?'Woodland':'Sarova';
  const left=d>1000?(d/1000).toFixed(1)+' km':Math.ceil(d)+' m';
  el('location').textContent=zone;
  el('remaining').textContent=left+' to camp';
  el('skipAhead').title='Skip to '+nextStop(s)[1]+' (N)';
  travel.value=s;
  travel.style.setProperty('--progress',(s-START)*100/(CAMP-START)+'%');
  travel.setAttribute('aria-valuetext',zone+', '+left+' to camp');
}
function updateJournalCount(){
  el('journal').querySelector('b').textContent=roll.length || '';
}
function setUI(){
  scrollTravel.stop();
  const end=!drive&&sec>=DURATION&&!walk.active;
  const manual=free();
  const reached=!!drive&&!manual&&drive.s>=drive.ctx.length-.01;
  document.body.dataset.self=String(manual);
  document.body.dataset.optics=String(glassing);
  el('binocularMask').hidden=!glassing;
  if(!camera&&proofInCamera){el('proof').hidden=true;proofInCamera=false}
  el('lightButton').hidden=(!manual&&!walk.active)||camera;
  if(!manual||camera)lightPanel(false);
  if(walk.active)reflectCampLight();
  else delete el('lightPanel').dataset.campHour;
  el('lowerLabel').textContent=glassing?'Lower binoculars':'Lower camera';
  el('dashboard').hidden=el('pedals').hidden=el('uturn').hidden=el('glasses').hidden=!manual;
  if(!drive&&started&&!end)el('glasses').hidden=false;
  el('takeWheel').hidden=manual||(!drive&&end)||(!drive&&innerWidth<1160);
  el('trip').hidden=manual;
  document.body.dataset.regional=String(!!drive);
  el('reach').hidden=!reached;
  el('legName').hidden=el('pace').hidden=!drive||reached||manual;
  el('aerial').hidden=!drive;
  el('atlasOpen').hidden=camera;
  if(drive){
    el('pace').textContent=drive.speed+'×';
    el('aerial').querySelector('span').textContent=drive.lookout?'Jeep':'Above';
    el('aerial').setAttribute('aria-label',drive.lookout?'Return to jeep':'View from above');
  }
  if(reached){
    const p=drive.ctx.trip.place;
    el('reachName').textContent=p.name;
    el('reachKind').textContent=(p.species||types[p.type])+'  /  '+km(drive.ctx.length)+' from '+drive.ctx.trip.origin.name;
    el('enterStay').hidden=p!==sarova;
  }
  const airborne=flightTime!==null;
  el('walkUI').hidden=!walk.active||camera;
  el('tools').hidden=end;
  canvas.setAttribute('aria-label',!started?'Masai Mara. Select a preview with the arrow keys. Press Enter to step into the scene.':airborne?'Above the Mara. Drag to look around. Adjust the height or pause the drift.':manual?(drive.ctx.passenger||drive.ctx.guidedNight?'Passenger seat. Drag or use the arrow keys to look all around. R faces forward.':'Safari jeep. Drive with WASD or arrows. Drag to look all around. R faces forward.'):walk.active?'On foot at Sarova Mara Camp. Drag to look around and use WASD to walk.':'Passenger seat. Drag or use the arrow keys to look all around. R faces forward.');
  el('flight').hidden=!airborne||camera;
  el('guide').hidden=airborne;
  el('clear').hidden=!started||camera;
  if(camera||!started||end&&!airborne)document.body.classList.remove('clean');
  document.body.dataset.mode=camera?'camera':walk.active?'walk':airborne?'air':!started?'title':end?'end':'ride';
  el('intro').hidden=el('lookHint').hidden=started;
  el('journal').hidden=!started;
  updateJournalCount();
  el('ride').hidden=!started||camera||airborne||walk.active;
  el('driveRow').hidden=end||reached||manual;
  el('finder').hidden=!camera;
  if(!camera)observation.drop();
  el('finale').hidden=!end;
  el('resume').hidden=end||reached;
  el('lower').style.marginRight=end?'auto':'';
  icon('drive',moving?'pause':'play');
  label('drive',moving?'Pause drive':'Resume drive');
  icon('audio',muted?'mute':'sound');
  label('audio',muted?'Enable sound':'Mute sound');
  meter();outingUI();updateCompany();
  document.body.toggleAttribute('data-report',!!log());
  logPanel(log());
  el('center').title=log()?'Follow the action (R)':'Look ahead (R)';
  el('center').setAttribute('aria-label',log()?'Follow the action':'Look ahead');
  el('resume').hidden=true;
  el('lower').setAttribute('aria-label',el('lowerLabel').textContent);
  el('lower').title=el('lowerLabel').textContent+' (Esc)';
}
function resetAim(){
  observation.drop();passengerSight=null;
  if(log()){followReport();return}
  desiredYaw=desiredPitch=0;
}
function displayHeight(){
  el('metres').textContent=el('level').value+' m';
  el('level').style.setProperty('--progress',(el('level').value-14)*2+'%');
}
el('level').oninput=displayHeight;
function switchRide(above,fromCamp=false,site=null,inFlight=null){
  // The Sekenani balloon departs from the local picnic meadow.
  // Carry the morning with us if we change to a drive on the map.
  // A river overlook instead keeps the driver's own time and weather.
  if(above&&!site){
    el('sunHour').value=Math.round(valleyMinute(inFlight?.elapsed??0));
    setWeather({rain:false});
  }
  if(!above&&flightCamp){home();return}
  const restore=!above&&wind?.overlook;
  if(above&&drive){brake();parkedSafari=drive;drive=null}
  else if(!above&&parkedSafari){
    drive=parkedSafari;parkedSafari=null;
    if(drive.ctx.flight){
      delete drive.ctx.flight;
      daylight(true);
      drive.ctx.advance(0,0,0,true,reserveTime());
      drive.atReception=false;
    }
  }
  if(above&&!wind?.overlook)stay.mark('air');
  hover=false;flightCamp=fromCamp;
  glassing=false;el('book').close();
  camera=moving=pending=false;
  flightTime=above?0:null;
  level=Number(el('level').value);
  wind=above?inFlight??flightPath(site,level,fromCamp&&!reduce):null;
  if(inFlight){flightTime=wind.elapsed;level=wind.level}
  if(wind?.site)parkedSafari.ctx.flight=wind;
  lift=yaw=pitch=0;zoom=1;resetAim();
  if(restore){yaw=desiredYaw=restore.yaw;pitch=desiredPitch=restore.pitch}
  setUI();displayHeight();
  if(!reduce&&!inFlight)canvas.animate([{opacity:.14},{opacity:1}],{duration:770});
}
function play(){
  sound.unlock();
  if(free()||picnic){showCamera(false);return}
  glassing=false;
  if(drive){
    if(drive.s>=drive.ctx.length-.01)moveRegional(0);
    drive.focus=drive.aim=null;camera=pending=false;moving=true;setUI();return;
  }
  el('toast').hidden=true;
  if(sec>=DURATION||!started){sec=0;yaw=pitch=0;resetAim()}
  started=moving=true;camera=pending=false;
  setUI();
}
function pause(){
  moving=false;setUI();
}
function toggleDrive(){
  if(camera){take();return}
  if(!camera&&weather.night){nightToggle();return}
  if(!camera&&picnic){showCamera(true,true);return}
  if(free()&&!camera){brake();return}
  if(!drive&&sec>=DURATION&&!camera){stepOut();return}
  if(moving)pause();else play();
}
const currentEye=()=>drive||wind?.site?regional.camera:world.camera;
let firstLens=true,firstTip=true,autoWidth=false,fordFocus=null;
function hitAnimal(x,y,touch=false){
  if(!started||boarding||inSilence()||visiting()||talk.active||watch.current||!visible.length||drive?.lookout)return;
  if(!drive&&!wind&&!walk.active&&!picnic&&sec>=DURATION)return;
  const box=canvas.getBoundingClientRect();
  return underPointer(visible,x-box.left,y-box.top,box.width,box.height,touch);
}
function centreOn(correction){
  if(walk.active){walk.aim(correction.dx,correction.dy);return}
  desiredYaw=yaw+correction.dx;
  desiredPitch=clamp(pitch+correction.dy,wind?-1.26:-1.15,wind?1.89:drive?1.55:picnic?.92:.45);
}
function studyAnimal(p){
  const eye=currentEye(),newLens=!camera;
  const targetZoom=framingPower(p,eye,zoom);
  const correction=aimFor(p,eye);
  if(!camera)showCamera(true,true);
  if(!camera)return;
  if(newLens){
    zoomTo(log()&&p.species!=='Elephant'?Math.max(zoom,targetZoom):targetZoom);
    autoWidth=!!wind||p.species==='Elephant'||p.species==='Giraffe';
  }
  // Looking through the glasses is a different conversation. Let the
  // visitor interrupt a tip, including one from a ranger’s replay.
  if(observation.answered()||log()||drive?.ctx.studyArrival)clearVoice();
  observation.track(p,t);
  if(wind)hover=true;
  if(weather.night)nightPaused=true;
  el('toast').hidden=true;
  passengerSight=null;
  centreOn(correction);
}
function raiseGlasses(){
  if(glassing){showCamera(false);return}
  if(camera){showCamera(true,true);return}
  // Keep the guide’s calf in view where it is visible. A deliberate
  // tap or recent individual still outranks the guide’s suggestion.
  const subjects=log()?.entry.id==='family'?visible.filter(p=>p.species==='Elephant'):
    log()&&!log().entry.personal?visible.filter(p=>log().entry.actors.includes(p.animal?.id)):visible;
  if(!camera&&free()&&atTheFord()?.kind==='watch'){
    watchRiver();
    return;
  }
  const calf=log()?.entry.id==='family'?log().entry.actors[1]:null;
  const wanted=free()&&!log()&&drive.ctx.studyArrival?guideSearch(drive.ctx)?.match?.a.id:null;
  const p=!drive?.lookout&&bestInView(subjects,observation.last(t),calf??wanted);
  if(p)studyAnimal(p);
  else{
    showCamera(true,true);
    if(!log())zoomTo(2);
    if(firstLens&&glassing){firstLens=false;notify('Drag to look around. Tap an animal to follow it.',3200)}
  }
}
function showCamera(on,binoculars=false) {
  if(!started||!ready||visiting())return;
  passengerSight=null;
  const framing=camera&&on;
  if(!framing){observation.drop();if(observation.answered())clearVoice()}
  if(watch.current&&on&&!binoculars)clearVoice();
  if(watch.current&&!on){
    clearVoice();
    if(walk.active)walk.recenter();else resetAim();
  }
  if(!on)watch.end();
  if(!on&&log()?.orbit?.active)log().follow=true;
  if(on&&walk.active&&!camera)walk.watchDeck();
  if(on&&!camera&&weather.night)nightPaused=true;
  el('toast').hidden=true;
  brake();
  guidedSubject=null;
  camera=on;glassing=on&&binoculars;moving=false;pending=false;
  if(on){zoomTo(framing?power:log()?Math.max(zoom,glassing?3.5:1.8):glassing?3.5:1.8);if(drive)drive.lookout=false}
  setUI();
}
function seek(s) {
  routeDiary.cut();
  if(drive)return moveRegional(s,s>=drive.ctx.length-.01?drive.ctx.events.at(-1):null);
  camera=pending=moving=false;
  el('toast').hidden=true;
  sec=timeAt(clamp(s,START,CAMP));
  setUI();
}
function jumpTo(s){
  resetAim();yaw=pitch=0;
  seek(s);
  if(!reduce)canvas.animate([{opacity:.06},{opacity:1}],{duration:520});
}
function skipAhead(){
  if(walk.active){walk.skipPath();return}
  if(free()){shorten();return}
  if(picnic)return;
  if(shortRide){finishTransfer();return}
  if(drive){
    const next=drive.ctx.events.find(e=>e.s>drive.s+.1)??drive.ctx.events.at(-1);
    moveRegional(next.s,next);return;
  }
  if(!started||camera||flightTime!==null||sec>=DURATION)return;
  const [s]=nextStop(journey(sec).metres);
  jumpTo(s);
  if(s===2460)play();
}
function returnToPlains(){
  if(drive)leaveRegion();
  el('book').close();
  jumpTo(HERD);showCamera(true);
  notify('Zebras to the left  ·  Giraffes to the right');
}
function zoomTo(n,automatic=false){
  if(!camera)return;
  if(!automatic){
    autoWidth=false;fordFocus=null;
    if(guidedSubject?.ford)guidedSubject=null;
  }
  power=clamp(n,glassing?1.25:1,glassing?14:12);
  el('power').textContent=power.toFixed(1)+'×';
}
function pan(dx,dy){
  if(!camera&&log()?.orbit?.active){
    if(dx||dy)steerOrbit(log(),dx,dy);
    return;
  }
  if(dx||dy){
    observation.drop();passengerSight=guidedSubject=fordFocus=null;
    if(watch.current){watch.end();clearVoice()}
  }
  if(log()&&(dx||dy))log().follow=false;
  if(free()&&(dx||dy))drive.atReception=false;
  if(walk.active){walk.pan(dx,dy);return}
  desiredYaw+=dx;
  const ceiling=flightTime!==null?1.89:picnic?.92:camera&&free()?1.55:!camera&&(free()||!drive)?.815:.45;
  desiredPitch=clamp(desiredPitch+dy,flightTime!==null?-1.26:picnic?-.96:-1.15,ceiling);
}
function presentView(){
  if(!world||!ready||world.renderer.getContext().isContextLost())return false;
  if(world.optics)return world.optics.present();
  // On a device without floating-point targets, draw the unchanged poses
  // and camera again. Do not advance the clock to take a photograph.
  const view=(drive||wind?.site)?regional:world;
  if(!view?.scene||!view.camera)return false;
  world.renderer.setRenderTarget(null);
  world.renderer.render(view.scene,view.camera);
  return true;
}
function take(){
  if(!camera||pending)return;
  if(lift>.94&&presentView())expose();
  else pending=true;
}
function capture(){
  const shot = document.createElement('canvas');
  // Save the rectangle spanning the two eyepieces, not the unseen
  // surroundings. Especially important when using a phone in portrait.
  let x=0,y=0,w=canvas.width,h=canvas.height;
  if(glassing){
    const r=el('lensBounds').getBoundingClientRect(),view=canvas.getBoundingClientRect();
    if(r.width&&r.height&&view.width&&view.height){
      w=Math.min(w,Math.round(w*r.width/view.width));
      h=Math.min(h,Math.round(h*r.height/view.height));
      x=Math.round((canvas.width-w)/2);y=Math.round((canvas.height-h)/2);
    }
  }
  const scale=Math.min(1,1280/Math.max(w,h));
  shot.width=Math.round(w*scale);shot.height=Math.round(h*scale);
  const ctx=shot.getContext('2d');
  ctx.filter='saturate(.85) contrast(1.035)';
  ctx.drawImage(canvas,x,y,w,h,0,0,shot.width,shot.height);
  return shot;
}
function expose(){
  pending=false;
  if(!pointed){saveView();return}
  const shot=capture();
  const place=viewpoint();
  confirmShot(saveShot({name:pointed.species,url:shot.toDataURL('image/jpeg',.9),
    metres:Math.round(pointed.distance),place,wildlife:true,note:annotation(pointed,caption(),place)}));
}
// A photo stores the observer's position, never the animals. The guided
// arrival can replay a distance. Self-drive always uses the current clock.
function viewpoint(){
  if(picnic)return {kind:'picnic',yaw,pitch,lens:camera?zoom:0,glassing};
  if(walk.active||flightTime!==null||weather.night||visiting())return;
  if(log()){
    const record=log();
    const place={kind:'report',id:record.entry.id};
    if(record.orbit?.active)place.moment=wildlifeHash(record);
    return place;
  }
  const aim={yaw,pitch,lens:camera?zoom:0,glassing};
  if(free()){
    const {x,z,angle}=drive.ctx.driver;
    return {...aim,kind:'road',x,z,angle,above:drive.lookout,passenger:!!drive.ctx.passenger,
      minutes:Number(el('sunHour').value),rain:weather.rain,green:weather.green};
  }
  if(!drive&&sec<DURATION)return {...aim,kind:'arrival',metres:journey(sec).metres,shortRide};
}
function addReturn(card,p){
  if(p?.kind==='report'&&typeof p.id==='string'&&findScene(p.id)){
    const saved=typeof p.moment==='string'&&wildlifeFrame(p.moment,getReport);
    const frame=saved?.id===p.id?saved:null;
    const b=document.createElement('button');b.className='revisit';b.textContent=frame?'Return to this moment':'Replay sighting';
    b.onclick=()=>{el('book').close();openReport(p.id,frame)};card.append(b);return;
  }
  if(!p||![p.yaw,p.pitch,p.lens].every(Number.isFinite)||Math.abs(p.pitch)>1.57||p.lens<0||p.lens>14)return;
  if(p.kind==='road'){
    if(![p.x,p.z,p.angle,p.minutes].every(Number.isFinite)||Math.abs(p.x)>1e5||Math.abs(p.z)>1e5
      ||p.minutes<0||p.minutes>1439||!(road(p.x,p.z,35).d<30))return;
  }else if(p.kind!=='picnic'&&(p.kind!=='arrival'||!Number.isFinite(p.metres)||p.metres<START||p.metres>=CAMP))return;
  const btn=document.createElement('button');
  btn.className='revisit';btn.textContent=p.kind==='arrival'?'Replay from here':'Revisit';
  btn.onclick=()=>revisit(p);card.append(btn);
}
async function revisit(p){
  if(boarding)return;
  sound.unlock();el('book').close();lightPanel(false);
  if(p.kind==='picnic')outing('picnic');
  else if(p.kind==='road'){
    if(log())leaveRegion();
    el('sunHour').value=p.minutes;
    setWeather({green:p.green,rain:p.rain});
    await selfDrive({x:p.x,z:p.z,angle:p.angle,id:'view',type:'track'});
    if(!free())return;
    drive.ctx.passenger=p.passenger===true;drive.ctx.pilotStop=drive.ctx.passenger;
    drive.lookout=p.above===true;drive.atReception=false;
  }else{
    leaveRegion();started=true;shortRide=p.shortRide===true;
    ({cut,bend}=partway(p.metres));
    seek(p.metres);
  }
  desiredYaw=yaw=p.yaw;desiredPitch=pitch=p.pitch;
  if(p.lens){
    showCamera(true,p.glassing===true);zoomTo(p.lens);zoom=power;lift=1;
  }
  setUI();fade();
  if(p.kind==='road'&&!camera)notify('Same place, later on. Change the season in Menu.',3400);
}
// Resume only on request. Replays and previews stay separate from the
// visitor's own trip. Reading the journal never replaces this bookmark.
let recovering=false;
const previousStay=lastStay();
if(previousStay){
  el('intro').classList.add('returning');
  el('intro').querySelector('p').textContent=previousStay.title+(previousStay.key?'  ·  Key 17':'');
  el('continueStay').hidden=false;
  el('arrival').className='glass';
  el('arrival').firstChild.textContent='From the gate';
}
const checkPoint=bookmark(snapshotTrip);
function snapshotTrip(){
  if(!ready||!started||recovering||boarding||log()||drive&&!free())return;
  const minutes=+el('sunHour').value;
  const common={key:walk.hasKey,room:walk.unlocked,rain:weather.rain,green:weather.green,yaw,pitch};
  if(walk.active)return {...common,kind:'camp',title:'Sarova  ·  '+caption(),walk:walk.checkpoint(),
    car:parkedSafari?.ctx.free?{...roadSeat(parkedSafari.ctx,minutes),running:!!parkedSafari.fastClock,
      minutes:Math.round(parkedSafari.hour*60)}:walk.car};
  if(wind){
    const seat=parkedSafari?.ctx.free?roadSeat(parkedSafari.ctx,minutes):null;
    return {...common,kind:'air',title:caption(),site:wind.site?.id,seat,hover,flightCamp,ascent:wind.vs,
      height:wind.level,target:+el('level').value,trim:wind.trim,distance:wind.distance,elapsed:wind.elapsed,overlook:wind.overlook};
  }
  if(picnic)return {...common,kind:'picnic',title:'Picnic under the acacia'};
  if(free()){
    const ctx=drive.ctx,place=destinationAdvice(ctx)?.place;
    const visit=hostHere().checkpoint();
    const title=visit?.kind==='figs'?'Mara Triangle  ·  Picnic Tree':visit?'Talek  ·  With Sian':weather.night?'Mara North  ·  Night safari':
      place?'On the way to '+place.name:ctx.passage?.view?ctx.passage.r.name:caption();
    const route=place?{id:place.id,x:place.x,z:place.z}:null;
    return {...common,kind:'jeep',title:ctx.farewell?.arrived?'Sekenani  ·  One last look':title,leaving:!!ctx.farewell,choice:ctx.farewell?.choice,finished:!!ctx.farewell?.finished,read:!!ctx.farewell?.read,seat:roadSeat(ctx,minutes),route,visit,above:drive.lookout,night:weather.night};
  }
  return {...common,kind:'arrival',title:sec===DURATION?'Sarova  ·  Drop-off':'On the road to camp',
    metres:journey(sec).metres,shortRide};
}
function resumeStay(){return restoreTrip(previousStay)}
async function restoreTrip(p){
  if(boarding||!p||recovering)return;
  if(p.kind==='intro'){
    // An opening-screen visit has no route of its own. Leave the
    // traveller’s Continue stay bookmark and preview selection intact.
    started=false;sec=0;last=0;
    keys.clear();pointers.clear();el('toast').hidden=true;
    setUI();fade(360);el('elephantStart').focus({preventScroll:true});
    return;
  }
  recovering=true;if(ready)sound.unlock();
  try{
    walk.hasKey=p.key===true;walk.unlocked=walk.hasKey&&p.room===true;
    setWeather({green:p.green,rain:p.rain});
    const seat=p.seat;
    if(p.kind==='jeep'||p.kind==='air'&&seat){
      el('sunHour').value=seat.minutes;
      await selfDrive({id:'view',x:seat.x,z:seat.z,angle:seat.angle},p.night===true);
      if(!free())return;
      const ctx=drive.ctx;
      ctx.passenger=seat.passenger===true;ctx.pilotStop=ctx.passenger;
      if(weather.night)nightPaused=true;
      if(Number.isFinite(seat.odometer))ctx.odometer=clamp(seat.odometer,0,1e8);
      if(seat.running&&!weather.night){
        const now=reserveTime();
        preserveLight(ctx,now,seat.minutes,weather).change(now,true,weather);
        daylight(true);
      }
      const route=locate(p.route);
      if(route)campDirections(true,route);
      if(p.leaving&&route===gate){
        const arrived=dist(ctx.driver,gate)<12;
        ctx.farewell={arrived,choice:typeof p.choice==='string'?p.choice:null,read:!!p.read};
        if(arrived)document.body.toggleAttribute('data-farewell',true);
      }
      if(p.visit)(p.visit.kind==='figs'?lunch:market).restore(ctx,p.visit);
      drive.lookout=p.above===true;
    }else if(p.kind==='camp'){
      home();walk.restore(p.walk);walk.car=p.car;
      reflectCampLight();
    }else if(p.kind==='picnic')outing('picnic');
    else if(p.kind==='arrival'){
      leaveRegion();started=true;shortRide=p.shortRide===true;
      ({cut,bend}=partway(p.metres));
      seek(p.metres);
    }
    if(p.kind==='air'){
      if(!free()){leaveRegion();started=true;sec=timeAt(HERD)}
      el('level').value=Math.round(p.target??p.height);
      switchRide(true,!!p.flightCamp,p.site);
      Object.assign(wind,{distance:p.distance,level:p.height,trim:p.trim,elapsed:p.elapsed});
      if(Number.isFinite(p.ascent)&&Math.abs(p.ascent)<=3.56)wind.vs=p.ascent;
      if(p.overlook&&[p.overlook.yaw,p.overlook.pitch].every(Number.isFinite))wind.overlook=p.overlook;
      hover=!!p.hover;
    }
    yaw=desiredYaw=p.yaw;pitch=desiredPitch=p.pitch;
    setUI();fade(455);canvas.focus({preventScroll:true});
    if(drive?.ctx.farewell?.arrived){
      if(p.finished)finishStay('','',true);
      else talk.meet('cab');
    }else if(!walk.active&&!visiting()&&!wind)notify(p.kind==='jeep'?'Welcome back. The wildlife has kept moving.':p.title,3450);
  }finally{recovering=false}
}
function openBook(){
  talk.end();
  el('fly').hidden=stay.has('air')||!!log()||visiting()||!started||flightTime!==null||walk.active||picnic||weather.night||shortRide;
  el('backToJeep').hidden=!el('fly').hidden;
  el('backToJeep').firstChild.textContent='Continue ';
  el('trip').hidden=!!drive||walk.active||picnic||flightTime!==null||!started||shortRide;
  el('saveAlbum').hidden=!memories.length&&!photos.size;
  el('lastDrive').hidden=!started||!!drive?.ctx.farewell;
  const recent=recordable()?replayBook.view(drive.ctx,el('areaName').textContent):null;
  showDrives(replayBook,recent,id=>{el('book').close();openReport(id)},id=>{
    if(log()?.entry.id===id){log().kept=false;el('keepDrive').hidden=false}
  });
  fillAlbum(addReturn);
  drawJournal();
  el('openTrail').onclick=()=>{el('book').close();atlas(routeDiary.book.legs.length?'trail':undefined)};
  el('count').textContent=roll.length
    ?'Your last eight photos stay here, plus the latest of each species. Star a favourite to keep it.'
    :'Tap an animal, then press the shutter to keep a photograph.';
  el('storageWarning').hidden=!limited();
  el('wildlifeAlbum').hidden=!roll.length;
  el('book').scrollTop=0;
  showDialog(el('book'));
}
function showDialog(dialog){
  saveTrip();brake();keys.clear();pointers.clear();el('proof').hidden=true;dialog.showModal();
  el('toast').hidden=true;
}
function switchAudio(){
  muted=!muted;if(!muted)sound.unlock();setUI();
}
function fullscreen(){
  if(document.fullscreenElement)document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(()=>notify('Fullscreen is unavailable in this window.'));
}
if(!document.fullscreenEnabled)el('fullscreen').hidden=true;
document.addEventListener('fullscreenchange',()=>{
  icon('fullscreen',document.fullscreenElement?'exit':'enter');
  label('fullscreen',document.fullscreenElement?'Leave fullscreen':'Enter fullscreen');
});
function cleanView(){
  if(!started||camera)return;
  if(document.body.classList.toggle('clean'))notify('Tap the view or press H to restore controls',1550);
}
const buttons={
  keepSubject:()=>observation.keep(),askAbout:observation.explain,
  leah:()=>{pause();stay.mark('gate');clearVoice();talk.meet('gateCall')},
  downloadMap,downloadStars,reportToggle,reportOrbit,reportCopy,reportPhoto:keepView,
  followReport,keepDrive,moreReports:()=>plan('reports'),reportDrive,returnTrip,
  verandaWatch:raiseGlasses,visitTalek,joinTable,shorten,speak:meetHere,passenger:passengerPause,tryDrive:()=>{if(drive?.ctx.passenger)togglePassenger()},riverWatch:watchRiver,fordAbove:aboveBank,
  joinNight:()=>outing('night'),goNight:()=>outing('night'),
  goDawn:()=>{el('sunHour').value=360;daylight();lightPanel(false);fade()},
  plans:()=>plan(),continueStay:resumeStay,arrival:startStay,souvenir:keepView,riverPhotoStart:openEncounter,huntStart:()=>openEncounter(null,true),
  elephantStart:()=>openReport('family'),
  outAction:()=>shortRide?toggleDrive():picnic?talk.meet('picnic'):nightToggle(),
  outLeave:()=>shortRide?finishTransfer():home(),driveFromSeat:()=>takeWheel(true),
  flightList:()=>plan('flights'),airWatch:raiseGlasses,airCamera:()=>showCamera(true),
  lookDown:()=>{
    if(!wind)return;
    const looking=pitch<-.44;
    desiredPitch=looking?0:downwardTilt(wind)-1.075;
    if(looking)desiredYaw=0;
  },
  drift:()=>{
    if(wind?.landed){
      if(wind.overlook){switchRide(false);return}
      switchRide(true,flightCamp,wind.site?.id);
    }else{hover=!hover;setUI()}
  },
  lastDrive:()=>{el('book').close();plan('leaving')},
  saveAlbum:()=>postcard().catch(()=>notify('Could not export the postcard.')),
  clear:cleanView,skipAhead,campStart,stepOut,selfStart:()=>selfDrive(gate),uturn:turnAround,
  closeLight:()=>lightPanel(false),lightButton:toggleLight,savePlace:()=>{lightPanel(false);keepView()},takeWheel,depart:takeWheel,compass:atlas,glasses:raiseGlasses,parkCamp:visitCamp,
  atlasOpen:atlas,nextLeg:atlas,
  enterStay:visitCamp,
  pace:()=>{drive.speed=drive.speed===1?4:drive.speed===4?12:1;setUI()},
  retrace:()=>{moveRegional(0);play()},
  aerial:()=>{drive.lookout=!drive.lookout;resetAim();yaw=pitch=0;setUI()},
  fly:()=>switchRide(true),land:()=>switchRide(false),horizon:resetAim,begin:play,drive:toggleDrive,center:resetAim,raise:()=>showCamera(true),lower:()=>showCamera(false),
  resume:play,again:play,return:returnToPlains,trip:returnToPlains,
  minus:()=>zoomTo(power-.4),plus:()=>zoomTo(power+.4),shutter:take,
  guide:()=>showDialog(el('instructions')),journal:openBook,audio:switchAudio,fullscreen
};
for(const [id,fn] of Object.entries(buttons))el(id).onclick=e=>{if(ready)fn();if(e.detail)el(id).blur()};
for(const dialog of document.querySelectorAll('dialog')){
  dialog.addEventListener('close',()=>{
    // Return keyboard control to the playing surface. Otherwise Space
    // activates the menu button that originally opened this dialog.
    if(started&&!modal()&&!talk.active)canvas.focus({preventScroll:true});
  });
  dialog.querySelectorAll('button.close,button.dismiss').forEach(b=>b.onclick=()=>dialog.close());
  dialog.onclick=e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}};
}
const reelTime=el('replaySeek');
reelTime.oninput=()=>{
  if(!log())return;
  scrollTravel.stop(t);clearVoice();
  moveToFrame(drive.ctx,reelTime.value);logAim(true);logPanel(log());
};
reelTime.onpointerdown=()=>{if(log()){log().paused=true;logPanel(log())}};
reelTime.onpointerup=()=>reelTime.blur();
travel.oninput=()=>seek(Number(travel.value));
travel.onpointerdown=pause;
travel.onpointerup=()=>travel.blur();
// Pointing can explain an action, but never leaves a label behind on
// an animal or takes over a drag. Touch and keyboard actions stay visible.
const pointerHint=document.createElement('span');
pointerHint.id='reachHint';pointerHint.hidden=true;pointerHint.setAttribute('aria-hidden','true');
el('game').append(pointerHint);
let pointerTime=0,lastHit;
function clearHint(){
  if(!pointerHint.hidden)pointerHint.hidden=true;
  lastHit=null;
  if(canvas.style.cursor)canvas.style.cursor='';
}
function offerPoint(x,y){
  if(!started||document.body.classList.contains('clean')||talk.active||modal()){clearHint();return}
  const animal=hitAnimal(x,y);
  let label=animal&&!camera?'Watch '+animal.species.toLowerCase():'';
  const hit=animal||canTouchPlace(x,y,text=>{label=text});
  if(!hit){clearHint();return}
  canvas.style.cursor='pointer';
  if(!label){pointerHint.hidden=true;return}
  if(lastHit!==label||Math.hypot(x-lastHitX,y-lastHitY)>12)pointerTime=t+.14;
  lastHit=label;lastHitX=x;lastHitY=y;
  if(pointerHint.textContent!==label)pointerHint.textContent=label;
  pointerHint.style.left=clamp(x+(x>innerWidth-222?-196:17),8,innerWidth-203)+'px';
  pointerHint.style.top=clamp(y+(y>innerHeight-70?-44:18),4,innerHeight-48)+'px';
}
let lastHitX,lastHitY;
function hintTick(){
  if(!lastHit)return;
  if(t>pointerTime+1.57||modal()||camera||talk.active||document.body.classList.contains('clean')){clearHint();return}
  if(t<pointerTime)return;
  const name=lastHit;
  offerPoint(lastHitX,lastHitY);
  if(name===lastHit)pointerHint.hidden=false;
  else clearHint();
}
canvas.addEventListener('pointerleave',clearHint);
canvas.addEventListener('pointerdown',e=>{
  clearHint();
  if(!ready||e.button!==0)return;
  lightPanel(false);
  if(document.body.classList.contains('clean')&&e.detail>1){cleanView();return}
  const entered=!started;
  if(entered)opening.stay();
  canvas.setPointerCapture(e.pointerId);
  const touch=e.pointerType!=='mouse';
  pointers.set(e.pointerId,{entered,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,touch,
    subject:hitAnimal(e.clientX,e.clientY,touch)});
  if(pointers.size>1)for(const p of pointers.values())p.dragged=true;
  pinch=0;
});
canvas.addEventListener('pointermove',e=>{
  const p=pointers.get(e.pointerId);
  if(!p){
    if(e.pointerType==='mouse'&&!e.buttons)offerPoint(e.clientX,e.clientY);
    return;
  }
  if(!p.dragged&&Math.hypot(e.clientX-p.startX,e.clientY-p.startY)<(p.touch?9:4))return;
  p.dragged=true;
  const sensitivity=!camera&&log()?.orbit?.active?1.17/Math.max(340,Math.min(innerWidth,innerHeight)):
    1.7/(Math.max(400,Math.min(innerWidth,innerHeight))*zoom);
  if(pointers.size===1)pan((p.x-e.clientX)*sensitivity,(e.clientY-p.y)*sensitivity);
  p.x=e.clientX;p.y=e.clientY;
  if(pointers.size===2&&camera){
    const [a,b]=pointers.values(),gap=Math.hypot(a.x-b.x,a.y-b.y);
    if(pinch)zoomTo(power*gap/pinch);
    pinch=gap;
  }
});
function shareTea(){
  world.stop.tea(t);sound.tea();
  desiredYaw=innerWidth<innerHeight?.612:.315;desiredPitch=.074;
  setVoice('Naserian','Here’s to a quiet minute under my favourite tree.',3600);
}
function canTouchPlace(x,y,hint){
  if(!started||!world||boarding||camera||wind)return;
  if(talk.active){
    if(walk.active&&walk.speaker==='desk'&&!walk.hasKey){
      const hit=reachGuest(walk,world.camera,x,y,canvas.getBoundingClientRect(),{});
      if(hit===walk.register)return ()=>{talk.end();walk.register()};
    }
    return;
  }
  if(walk.active)return reachGuest(walk,world.camera,x,y,canvas.getBoundingClientRect(),{
    hint,atlas:()=>{clearVoice();atlas()},book:openBook,moment:campMoment,meet:id=>{
      sound.unlock();clearVoice();lightPanel(false);keys.clear();
      talk.meet(id);
    }
  });
  if(picnic)return reachPicnic(world.stop,world.camera,x,y,canvas.getBoundingClientRect(),{
    hint,tea:shareTea,glasses:raiseGlasses,meet:()=>talk.meet('picnic')
  });
}
function drop(e){
  const p=pointers.get(e.pointerId);
  pointers.delete(e.pointerId);
  if(e.type!=='pointerup'||!p||p.entered||p.dragged||Math.hypot(e.clientX-p.startX,e.clientY-p.startY)>(p.touch?9:5))return;
  if(document.body.classList.contains('clean')){cleanView();return}
  if(!started||boarding)return;
  if(inSilence()){revealCoda();return}
  if(talk.active){canTouchPlace(e.clientX,e.clientY)?.();return}
  if(visiting()){hostHere().tap?.(e.clientX,e.clientY);return}
  const animal=p.subject??hitAnimal(e.clientX,e.clientY,p.touch);
  if(animal){studyAnimal(animal);return}
  const action=canTouchPlace(e.clientX,e.clientY);
  if(action){action();return}
  if(camera){
    const m=currentEye().projectionMatrix.elements;
    pan(Math.atan((e.clientX/innerWidth*2-1)/m[0]),Math.atan((1-e.clientY/innerHeight*2)/m[5]));
  }
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=drop;
el('replaySeek').title='Drag or scroll to move through the replay';
const scrollTravel=travelInput(reduce);
const pace=travelPace(()=>{hintEnd=0;canvas.focus({preventScroll:true})});
function fastForward(mode,dt){
  if(mode==='path'&&walk.walking())return pace.boost('path-'+walk.route(),el('skipPath'),dt);
  if(mode==='night'&&!nightPaused)return pace.boost('night',el('outAction'),dt);
  if((mode==='ride'||mode==='trail')&&moving)return pace.boost(shortRide?'transfer'+cut:mode,el(shortRide?'outAction':'drive'),dt);
  if(mode==='jeep'&&drive.ctx.passenger&&!drive.ctx.pilotStop)return pace.boost('guided',el('passenger'),dt);
  return pace.boost('');
}
let hintEnd=0,hintKind='',usedScroll=false;
function paceHint(kind){
  if(usedScroll||matchMedia('(pointer:coarse)').matches)return;
  hintKind=kind;hintEnd=t+(kind==='ride'?5.8:4.2);
  el('paceHint').textContent=kind==='ride'?'Drag to look around   ·   Scroll to drive ahead':'Scroll to walk   ·   Drag to look around';
}
function travelHint(kind){
  const available=kind===hintKind||hintKind==='walk'&&kind==='path';
  if(!available)hintEnd=0;
  const hide=usedScroll||t>=hintEnd||!available||!el('toast').hidden||!el('fieldVoice').hidden;
  if(el('paceHint').hidden!==hide)el('paceHint').hidden=hide;
}
function roadMode(){
  if(!started||camera||modal()||talk.active||flightTime!==null||visiting()||boarding||picnic||inSilence())return '';
  if(walk.active)return walk.moment||walk.handover?'':walk.route()?'path':'walk';
  if(log())return 'replay';
  if(free())return drive.ctx.skyWatch||drive.ctx.farewell?.arrived?'':weather.night?'night':'jeep';
  if(drive)return 'trail';
  return sec<DURATION?'ride':'';
}
function rollTravel(px){
  const mode=roadMode();
  if(!mode)return;
  if(px>0&&mode==='jeep'&&drive.ctx.passenger&&destinationAdvice(drive.ctx)?.arrived&&!drive.ctx.farewell){
    // Scrolling forward after inspecting a destination continues along
    // the road. The marker we have reached must not hold the brake forever.
    campDirections(false);drive.ctx.studyArrival=false;
  }
  lightPanel(false);
  if(px<0){
    if((mode==='ride'||mode==='trail')&&moving)pause();
    if(mode==='night'||mode==='jeep'&&drive.ctx.passenger){
      if(mode==='night')nightPaused=true;
      brake();setUI();scrollTravel.stop(t);return;
    }
    if(mode==='replay'){
      if(!log().paused)reportToggle();
      if(log().done)log().done=false;
    }
  }
  if(mode==='night'&&drive.ctx.odometer>=nightLength)return;
  pace.stop();usedScroll=true;scrollTravel.push(mode,px,t);
}
function advanceTape(ctx,dt,jog){
  const r=ctx.log;
  const narrate=camera||jog?()=>{}:setVoice;
  if(jog<0){
    clearVoice();moveToFrame(ctx,r.sec+jog);return;
  }
  if(jog>0&&r.paused&&!r.done){
    r.paused=false;advanceReport(ctx,jog,narrate);r.paused=true;
  }else advanceReport(ctx,dt+Math.max(0,jog),narrate);
}
function acceleratedDrive(ctx,dt,jog,steer,stop,limit=1,auto=true){
  // Retain hazard checks, braking distance and the selected fork even on
  // the fastest swipe. Do not advance the time of all wildlife to do it.
  const amount=dt+Math.abs(jog);
  const slices=jog?Math.max(1,Math.ceil(amount/.092)):1,step=amount/slices;
  const now=reserveTime();
  for(let i=0;i<slices;i++){
    const gas=auto?Math.min(guideDrive(ctx,step,stop),limit):Math.sign(jog);
    ctx.advance(step,gas,steer,stop,now);
    if(!stop&&(ctx.yielding||auto&&ctx.guideHold>0)){
      pace.stop();scrollTravel.stop(t);break;
    }
  }
}
canvas.onwheel=e=>{
  const px=wheelPixels(e,innerHeight);
  if(!px||!ready||inSilence()||talk.active||modal()||visiting())return;
  e.preventDefault();
  if(!started)opening.stay();
  if(camera){zoomTo(power*Math.exp(-.0016*px));return}
  if(flightTime!==null){
    el('level').value=Number(el('level').value)+px*.045;
    displayHeight();return;
  }
  rollTravel(px);
};
const views=['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','KeyA','KeyD','KeyW','KeyS'];
window.addEventListener('keydown',e=>{
  if(failed||interrupted)return;
  if(boarding){if(!e.metaKey&&!e.ctrlKey&&!e.altKey)e.preventDefault();return}
  if(photograph){photograph.key(e);return}
  if(!ready||e.metaKey||e.ctrlKey||e.altKey||modal())return;
  if(e.target===reelTime&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','End','Home','PageUp','PageDown'].includes(e.code))return;
  if(!started&&e.code==='KeyM'){if(!e.repeat)el('reelSound').click();return}
  if(!started&&opening.key(e)){e.preventDefault();return}
  if(inSilence()){
    revealCoda();
    if(e.code==='KeyJ')el('readPage').click();
    if(e.code==='KeyM')switchAudio();
    return;
  }
  if(e.code==='Escape'&&talk.active){talk.end();return}
  if(e.code==='KeyI'&&!e.repeat){plan();return}
  if(e.code==='KeyN'&&!e.repeat&&walk.active&&!camera&&!talk.active){walk.skipPath();return}
  if(e.code==='KeyP'&&!e.repeat){if(camera)take();else keepView();return}
  if(e.code==='KeyJ'&&!e.repeat){openBook();return}
  if(talk.active)return;
  if(visiting()&&!['KeyB','KeyH','KeyM','KeyF'].includes(e.code)){
    if(!e.repeat&&hostHere().key(e.code))e.preventDefault();
    return;
  }
  if(e.code==='KeyL'&&!e.repeat&&recordable()){watchAgain();return}
  if(camera&&!el('glassActions').hidden&&!e.repeat){
    if(e.code==='KeyK'){observation.keep();return}
    if(e.code==='KeyQ'){observation.explain();return}
  }
  if(e.code==='KeyQ'&&!e.repeat){meetHere();return}
  if(e.code==='Escape'&&!el('lightPanel').hidden){lightPanel(false);return}
  if(e.code==='KeyB'&&!e.repeat){e.preventDefault();atlas('keyboard');return}
  if(e.code==='KeyH'&&!e.repeat){cleanView();return}
  if(e.code==='Escape'&&document.body.classList.contains('clean')){cleanView();return}
  if(e.target.matches('input')&&e.code.startsWith('Arrow'))return;
  if(['Space','Enter'].includes(e.code)&&e.target.matches('button:focus-visible'))return;
  if(flightTime!==null){
    if(e.code==='Escape'){if(camera)showCamera(false);else switchRide(false);return}
    if(e.code==='KeyV'&&!e.repeat){raiseGlasses();return}
    if(e.code==='Space'||e.code==='Enter'){
      e.preventDefault();
      if(!e.repeat){if(camera)toggleDrive();else buttons.drift()}
      return;
    }
    if(e.code==='Slash')return;
  }
  if(walk.active&&e.code==='KeyV'&&!e.repeat){raiseGlasses();return}
  if(walk.active&&!camera){
    if(e.code==='KeyT'&&!e.repeat){toggleLight();return}
    if(e.code.startsWith('Shift')){keys.add(e.code);return}
    if(['Space','Enter','KeyG','KeyR','Escape'].includes(e.code)){
      e.preventDefault();
      if(!e.repeat){
        if(e.code==='KeyG'){keys.clear();walk.map()}
        else if(e.code==='KeyR')walk.recenter();
        else if(e.code==='Escape')walk.stop();
        else walk.action();
      }
      return;
    }
  }
  if(!drive&&started&&sec<DURATION&&e.code==='KeyV'&&!e.repeat){raiseGlasses();return}
  if(weather.night&&!camera&&e.code==='Space'){e.preventDefault();if(!e.repeat)nightToggle();return}
  if(log()){
    if(e.code==='KeyV'&&!e.repeat){raiseGlasses();return}
    if(!camera&&e.code==='KeyO'&&!e.repeat){reportOrbit();return}
    if(!camera&&e.code==='Escape'&&log().orbit?.active){e.preventDefault();reportOrbit();return}
    if(e.target instanceof HTMLButtonElement&&['Space','Enter'].includes(e.code))return;
    if(!camera&&['Space','Enter'].includes(e.code)){e.preventDefault();if(!e.repeat)reportToggle();return}
    if(e.code==='Escape'&&!camera){e.preventDefault();if(log().entry.personal)reportDrive();else if(log().home?.kind==='intro')returnTrip();else plan('reports');return}
  }else if(free()){
    if(e.code.startsWith('Shift')){keys.add(e.code);return}
    if(e.code==='KeyT'&&!e.repeat){toggleLight();return}
    if(e.code==='KeyU'&&!e.repeat){turnAround();return}
    if(e.code==='KeyV'&&!e.repeat){raiseGlasses();return}
    if(drive.ctx.passenger&&!camera&&!drive.ctx.skyWatch){
      if(e.code==='Space'){e.preventDefault();if(!e.repeat)passengerPause();return}
      if(['KeyW','KeyS'].includes(e.code)&&!weather.night)togglePassenger(true);
    }
    if(!camera&&!weather.night&&!drive.ctx.skyWatch&&(views.includes(e.code)||e.code==='Space')){
      if(!e.repeat)sound.unlock();
      keys.add(e.code);e.preventDefault();return
    }
  }
  if(views.includes(e.code)){keys.add(e.code);e.preventDefault();return}
  if(e.repeat)return;
  const actions={Space:toggleDrive,Enter:toggleDrive,KeyN:skipAhead,KeyM:switchAudio,KeyF:fullscreen,KeyJ:openBook,KeyR:resetAim,
    KeyC:()=>showCamera(!camera||glassing),Escape:()=>showCamera(false),Slash:buttons.guide,Equal:buttons.plus,Minus:buttons.minus};
  if(actions[e.code]){e.preventDefault();actions[e.code]()}
});
window.addEventListener('keyup',e=>keys.delete(e.code));
function releaseControls(){
  // A pointer or key can be released in a different window. Cancel
  // the held controls without turning a guided ride into a manual stop.
  keys.clear();pointers.clear();scrollTravel.stop();pace.stop();
  for(const pedal of document.querySelectorAll('[data-key].held'))pedal.classList.remove('held');
  photograph?.release();
  if(free()&&!log()&&!drive.ctx.passenger)brake();
  last=0;
}
window.addEventListener('blur',releaseControls);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){releaseControls();sound.update(sec,false,false)}
  last=0;
});

function tick(ms){
  if(failed)return;
  try{drawFrame(ms)}catch(error){failure(error)}
}
function drawFrame(ms){
  const dt=last?Math.min((ms-last)*.001,.25):0;
  last=ms;
  if(document.hidden||modal()||boarding){
    visit?.pause();
    clearHint();scrollTravel.stop();sound.update(sec,false,false);
    if(sunsetView.open&&!document.hidden&&!interrupted){
      world.sunsetDrive(t,sunsetAge);
      if(!sunsetPaused){
        sunsetAge=Math.min(6.2,sunsetAge+dt);
        if(sunsetAge>=6.2)pauseSunset(true);
      }
    }
    requestAnimationFrame(tick);return;
  }
  if(photograph){
    photograph.tick(dt,world.adapt);
    if(!ready)firstFrameReady();
    // The time spent drawing the first frame belongs to loading.
    if(!travelStatus.hidden){travelStatus.hidden=true;last=0}
    requestAnimationFrame(tick);return;
  }
  t+=dt;
  const key=(...codes)=>codes.some(c=>keys.has(c))?1:0;
  if(keys.size)scrollTravel.stop();
  const mode=roadMode();
  travelHint(mode);
  const jog=scrollTravel.take(mode,dt)+fastForward(mode,dt);
  if(free()){
    const {ctx}=drive;
    if(ctx.log){
      const wasPlaying=!ctx.log.paused;
      advanceTape(ctx,dt,jog);
      if(wasPlaying&&ctx.log.done)document.body.classList.remove('clean');
      advanceOrbit(ctx.log,dt,reduce);
      drive.clock=ctx.log.sec;drive.hour=ctx.hour;logAim();logPanel(ctx.log);
    }else{
    advanceLight(ctx);
    drive.clock+=dt;
    const throttle=key('ShiftLeft','ShiftRight')?.48:1;
    if(!ctx.visit&&ctx.passenger&&!ctx.skyWatch&&!camera&&key('KeyW','KeyS'))togglePassenger(true);
    if(ctx.visit){
      hostHere().update(dt);ctx.advance(dt,0,0,true,reserveTime());
    }else if(weather.night){
      const remain=nightLength-ctx.odometer;
      const pause=camera||(nightPaused&&!jog)||talk.active;
      acceleratedDrive(ctx,dt,jog,0,pause,Math.max(.09,remain*.068));
      nightSightings(ctx);
      if(ctx.odometer>=nightLength&&!nightPaused){
        brake();nightPaused=true;setUI();
      }
    }else if(ctx.skyWatch||talk.active)ctx.advance(dt,0,0,true,reserveTime());
    else if(ctx.passenger){
      const advice=destinationAdvice(ctx);
      const steer=camera||ctx.pilotStop?0:key('KeyD')-key('KeyA');
      if(!steer&&advice?.index>=0)ctx.selectExit(advice.index);
      if((advice?.arrived&&!ctx.pilotStop)||(ctx.fork?.distance<1.1&&!ctx.fork.choices.length)){
        if(!ctx.pilotStop&&!ctx.farewell)setVoice('Naserian',advice?.arrived?'Here we are. Shall we stop and look around?':'The track ends here. We can turn around.');
        ctx.pilotStop=true;
      }
      if(key('Space'))ctx.pilotStop=true;
      const pause=camera||(ctx.pilotStop&&(!jog||advice?.arrived||ctx.farewell?.arrived));
      const limit=ctx.farewell&&advice?Math.max(.16,advice.remaining*.019):1;
      acceleratedDrive(ctx,dt,jog,steer,pause,limit);
    }
    else if(jog)acceleratedDrive(ctx,dt,jog,0,false,1,false);
    else ctx.advance(dt,camera?0:throttle*key('KeyW','ArrowUp')-key('KeyS','ArrowDown'),
      camera?0:key('KeyD','ArrowRight')-key('KeyA','ArrowLeft'),camera||key('Space'),reserveTime());
    if(ctx.farewell)lastStop(ctx);
    moving=Math.abs(ctx.driver.speed)>.04;
    if(!ctx.visit&&!ctx.farewell?.arrived)onWatch(ctx);
    if(moving&&drive.atReception){
      if(ctx.guideRequest?.atWheel){ctx.studyArrival=false;clearVoice()}
      resetAim();drive.atReception=false;
    }
    if(moving&&!el('lightPanel').hidden)lightPanel(false);
    if(!ctx.passenger&&!camera&&!ctx.visit&&!weather.night&&key('KeyW','ArrowUp')&&Math.abs(Math.sin(yaw*.5))>.22&&!pointers.size){
      // A driver who turns away can see the road again on acceleration.
      if(!ctx.wasDriving)resetAim();
    }
    ctx.wasDriving=!!key('KeyW','ArrowUp');
    if(!camera&&!weather.night&&!ctx.visit)dashboard(ctx);
    }
    if(ctx.log)moving=!ctx.log.paused&&Math.abs(ctx.driver.speed)>.04;
  }else if(drive){
    const {ctx}=drive;
    drive.clock+=dt*(moving?drive.speed:1);
    if(moving||jog){
      const remaining=ctx.length-drive.s;
      drive.s=clamp(drive.s+((moving?dt*drive.speed:0)+jog)*(remaining<40?5.3:9.7),0,ctx.length);
      if(jog){drive.aim=drive.focus=null;if(remaining<=.01&&drive.s<ctx.length-.01)setUI()}
      if(drive.s===ctx.length)moveRegional(ctx.length,ctx.events.at(-1));
      else regionalMeter();
    }
  }else if(moving||jog&&!walk.active){
    sec=clamp(sec+(moving?dt:0)+jog,0,DURATION);
    if(shortRide&&jog<0){
      if(cut===2&&sec<timeAt(CAMP-25)){sec=timeAt(endOfBend(bend))-.03;cut=1;fade(270);outingUI()}
      else if(cut===1&&sec<timeAt(bend)){sec=timeAt(52)-.03;cut=0;fade(270);outingUI()}
    }else if(shortRide)transferUpdate();
    if(sec===DURATION){shortRide=false;pause()}
    else meter();
  }
  const speed=dt*1.1/Math.sqrt(zoom);
  if(walk.active){
    if(camera)pan(speed*(key('ArrowRight','KeyD')-key('ArrowLeft','KeyA')),speed*.75*(key('ArrowUp','KeyW')-key('ArrowDown','KeyS')));
    const route=walk.route();
    if(jog&&walk.roll(jog,keys))scrollTravel.stop(t);
    walk.step(dt,keys,camera);
    if(route&&!walk.route())scrollTravel.stop(t);
    reflectCampLight();
    walk.whoop=walk.dusk?gardenVoice(walk,reserveTime(),weather):null;
    if(walk.listening&&walk.whoop&&walk.momentTime>.94&&walk.whoop.age<1.77&&!walk.listening.heard&&!talk.active&&t>=voiceUntil){
      walk.listening.heard=true;
      setVoice('Peter',walk.whoop.round?'That rise and fall. A spotted hyena. Listen for the next one.':'Hear the pitch rise at the end? A spotted hyena. Listen for the next one.',5680);
    }
    if(walk.dusk&&walk.z< -43&&Math.abs(walk.x)<7)stay.mark('fire');
    if(walk.justWoke&&walk.unlocked)stay.mark('slept');
    if(walk.unlocked)stay.mark('room');
  }else if(!talk.active&&free()&&!camera&&!log()&&drive.ctx.passenger&&!drive.ctx.visit&&!drive.ctx.guidedNight&&!drive.ctx.skyWatch){
    // Looking from the passenger seat must never change route or put
    // the visitor in charge of the throttle. A/D pick forks in motion.
    const across=key('ArrowRight')-key('ArrowLeft')+(drive.ctx.pilotStop?key('KeyD')-key('KeyA'):0);
    if(across||key('ArrowUp','ArrowDown'))pan(speed*Math.sign(across),speed*.75*(key('ArrowUp')-key('ArrowDown')));
  }else if(!talk.active&&(!free()||log()||weather.night||drive.ctx.skyWatch||camera))pan(speed*(key('ArrowRight','KeyD')-key('ArrowLeft','KeyA')),speed*.75*(key('ArrowUp','KeyW')-key('ArrowDown','KeyS')));
  if(camera&&drive&&observation.active()){
    const change=observation.flyWith(regional.camera,drive.ctx.animalTime);
    if(change){
      yaw+=change.dx;desiredYaw+=change.dx;
      pitch=clamp(pitch+change.dy,-1.15,1.55);
      desiredPitch=clamp(desiredPitch+change.dy,-1.15,1.55);
    }
  }
  const damp=(v,q,r)=>reduce?q:v+(q-v)*(1-Math.exp(-r*dt));
  // Keep a continuous turn across north. Recentring, returning from
  // binoculars and speaking to a guide always take the shorter arc.
  if(Math.abs(desiredYaw-yaw)>Math.PI)desiredYaw=yaw+Math.atan2(Math.sin(desiredYaw-yaw),Math.cos(desiredYaw-yaw));
  yaw=damp(yaw,desiredYaw,17);pitch=damp(pitch,desiredPitch,17);
  if(Math.abs(yaw)>Math.PI){
    const lap=Math.sign(yaw)*2*Math.PI;
    yaw-=lap;desiredYaw-=lap;
  }
  lift=damp(lift,camera?1:log()?.lift??0,12);
  zoom=damp(zoom,camera?power:log()?.lens??1,log()&&!camera?3.7:12);
  const {metres,speed:velocity}=journey(sec);
  if(free()){
    const {ctx}=drive;
    sound.update(drive.clock,moving,!muted&&!ctx.log?.paused,ctx.odometer+80,Math.abs(ctx.driver.speed),ctx.driver.grade);
    if(recording?.pending){
      if(!muted&&!ctx.log?.paused&&!talk.active)sound.guide(recording);
      recording.pending=false;
    }
  }else if(drive)sound.update(drive.clock,moving,!muted,drive.s,9.7);
  else if(started)sound.update(sec,moving,!muted,metres,velocity,undefined,true,yaw);
  if(walk.active)sound.grounds(walk);
  if(flightTime!==null){
    const trip=wind.site?parkedSafari:null;
    const target=Number(el('level').value);
    wind.update(dt,target,hover||wind.landed,null,trip?.ctx);
    if(wind.landed&&!wind.finished){
      wind.finished=true;hover=true;setUI();
      notify('End of this drift  ·  Fly again or '+(flightCamp?'go back to camp.':'return to the jeep.'));
    }
    flightTime=wind.elapsed;level=wind.level;
    if(!wind.site&&!wind.overlook){
      const minute=Math.round(valleyMinute(flightTime));
      if(+el('sunHour').value!==minute)el('sunHour').value=minute;
    }
    const airLook=pitch<-.44?'Look ahead':'Look down';
    if(el('lookDown').textContent!==airLook)el('lookDown').textContent=airLook;
    el('flight').classList.toggle('aloft',wind.elapsed>6||!!wind.overlook);
    const height=Math.round(level)+' m';
    if(el('metres').textContent!==height)el('metres').textContent=height;
    if(trip){
      advanceLight(trip.ctx,trip);
      trip.clock+=dt;
      trip.ctx.fly(dt,reserveTime());
    }
    canvas.dataset.altitude=level.toFixed(2);
    canvas.dataset.drift=wind.distance.toFixed(2);
  }
  // Changing resolution clears WebGL. Always adapt just before drawing.
  if(t>1)world.adapt(dt);
  visible=!started?opening.draw(world,t,dt):drive||wind?.site?regional.render(t,yaw,pitch,zoom,+moving,lift,guidedSubject?.id):world.render(t,sec,yaw,pitch,zoom,+moving,lift,flightTime,level,walk.active?walk:null,picnic,wind);
  // The queued animation callback may still carry a timestamp from
  // before the upload. Start the clock at the next presented frame.
  if(!travelStatus.hidden){travelStatus.hidden=true;last=0}
  if(started&&moving&&!drive&&!walk.active&&flightTime===null&&!picnic){
    const destination=shortRide&&cut===0?nextBend(wildlifeSeed,reserveTime()):
      shortRide&&cut===1?CAMP-25:Math.min(CAMP,metres+14);
    world.prepareRoad(destination);
  }
  firstStop(metres);hintTick();
  if(guidedSubject){
    // Naserian may be in frame when the visitor asks her to point out an
    // animal. Wait until the view turns back before following that individual.
    if(!glassing||!drive||t>guidedSubject.until)guidedSubject=null;
    else{
      const p=visible.find(item=>item.animal?.id===guidedSubject.id&&!item.obscured);
      if(p&&lift>.78&&(p.score<1.8||guidedSubject.until-t<1.62)){
        const {ford,herd}=guidedSubject;
        guidedSubject=null;
        if(ford)fordFocus=p.animal.id;
        else if(!herd){
          zoomTo(framingPower(p,currentEye(),zoom));
          autoWidth=p.species==='Elephant'||p.species==='Giraffe';
        }
        studyAnimal(p);
      }
    }
  }
  if(passengerSight){
    // While the visitor raises the glasses, keep the original subject in
    // frame. A touch or a turn hands the view straight back to the guest.
    const p=camera&&glassing&&t<passengerSight.until&&world.sightlines().find(q=>q.object===passengerSight.object);
    if(p){
      const item=visible.find(q=>q.object===p.object&&q.score<.64);
      if(item&&lift>.78){
        observation.track(item,t);
        if(passengerSight.explain)setVoice('Naserian',noticeThroughGlass(item),5400);
        passengerSight=null;
      }else holdSight(p,metres);
    }else passengerSight=null;
  }
  if(watch.current){
    if(camera&&!glassing)el('starsHere').hidden=true;
    else if(camera&&(free()||walk.active))watch.frame(walk.active?world.camera:regional.camera,t,
      walk.active?world.campNorth:0,walk.active?walk.minute/60:drive.ctx.hour,weather.green);
    else watch.end();
  }
  if(viewPending)saveView();
  if(started){
    if(recordable()&&!talk.active)replayBook.push(drive.ctx,yaw,pitch,zoom,lift);
    recordJourney(dt);checkPoint(t);
  }
  updateCompany();
  if(!started)opening.listen(sound,previewSound);
  else if(!muted){
    sound.surroundings({
      field:free()?drive.ctx:wind?.site?parkedSafari.ctx:null,
      walk:walk.active?walk:null,air:wind,yaw,
      s:drive||picnic?null:metres,
      speed:free()?Math.abs(drive.ctx.driver.speed):moving?drive?9.7:velocity:0
    });
  }
  if(picnic)sound.roller(world.stop.bird.aim(),yaw);
  if(free())sound.herd(drive.ctx,drive.hour,yaw);
  else if(wind?.site)sound.herd(parkedSafari.ctx,parkedSafari.hour,yaw);
  if(camera){
    pointed=visible.find(v=>!v.obscured&&v.score<(drive?.48:.32)&&
      (!guidedSubject?.herd||v.animal?.id===guidedSubject.id)&&
      v.distance<(wind?Math.min(182,54*zoom):Math.min(v.animal?.passage?222:137,29*zoom)));
    if((glassing||observation.active())&&!watch.current){
      const eye=drive||wind?.site?regional.camera:world.camera;
      const correction=observation.update(visible,pointed,eye,t,!wind&&!walk.active,glassing);
      if(correction){
        passengerSight=null;
        pointed=correction.p.score<1.18?correction.p:null;
        if(fordFocus){
          const passage=drive?.ctx.passage;
          if(!passage||correction.p.animal?.id!==fordFocus||passage.age>6.1)fordFocus=null;
          else{
            const rise=clamp((passage.age+5.32)/3.92,0,1);
            const recede=clamp((passage.age-.57)/4.58,0,1);
            const strength=rise*rise*(3-2*rise)*(1-recede*recede*(3-2*recede));
            const portrait=Math.min(1,Math.pow(innerWidth/innerHeight,.54));
            const detail=Math.min(11.6,correction.p.distance/5.5)*portrait;
            const group=(passage.r.id==='wild0'?3.05:2.63)*(1-.103*recede);
            const fit=group+(detail-group)*strength;
            if(Math.abs(power-fit)>.042)zoomTo(fit,true);
          }
        }
        if(autoWidth&&pointed){
          // Leave room at the feet as a large animal walks towards us.
          // Any pinch, scroll or zoom button hands framing to the visitor.
          const fit=framingPower(pointed,eye,zoom);
          if(power>fit*1.085)zoomTo(fit,true);
        }
        centreOn(correction);
      }else if(observation.active())pointed=null;
    }else observation.drop();
    const focus=pointed?pointed.species+'  ·  '+Math.round(pointed.distance)+' m':watch.current?.title??'Landscape  ·  Drag to aim';
    if(el('identity').textContent!==focus)el('identity').textContent=focus;
    el('frame').classList.toggle('locked',!!pointed);
    if(pending&&lift>.94)expose();
  }
  if(!ready){
    // A recovered seat or a shared replay already chose its destination.
    const followLink=!started,params=new URLSearchParams(location.search);
    if(followLink&&params.has('camp')){
      started=true;seek(CAMP);
    }
    firstFrameReady();
    if(followLink&&params.has('map'))atlas();
    else if(followLink&&params.has('drive'))selfDrive(gate);
  }
  if(visit&&started&&!boarding&&!recovering){
    const river=drive?.ctx.passage??parkedSafari?.ctx.passage;
    const crossing=!!river?.group&&visible.some(p=>p.animal?.passage&&p.animal.inRiver&&
      !p.obscured&&Math.abs(p.x)<1&&Math.abs(p.y)<1);
    visit.frame(camera&&glassing,!!pointed&&lift>.7,!!drive&&!log()&&weather.night,
      flightTime!==null&&!wind?.overlook,!!river?.view,crossing);
  }else visit?.pause();
  requestAnimationFrame(tick);
}
let coverTimer,failed=false;
function firstFrameReady(){
  if(failed)return;
  ready=true;el('intro').inert=false;el('load').classList.add('ready');
  visit?.ready();
  coverTimer=setTimeout(()=>el('load').hidden=true,500);
}
function failure(error){
  if(failed)return;
  failed=true;ready=false;
  clearTimeout(coverTimer);
  travelStatus.hidden=true;
  for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
  // A film makes the regular game inert. Keep the retry action outside
  // it, so it is both visible and reachable with the keyboard.
  document.body.append(el('load'));
  el('game').inert=true;
  sound.update(sec,false,false);
  visit?.failed();
  console.error(error);
  el('intro').inert=true;el('load').classList.remove('ready');el('load').hidden=false;
  el('load').classList.add('failed');
  el('wait').textContent='The reserve could not open. Check your connection and make sure WebGL 2 is available.';
  el('retryLoad').hidden=false;el('retryLoad').focus();
}
el('retryLoad').onclick=()=>location.reload();
// Browsers can evict an inactive tab's WebGL buffers. Three rebuilds
// them on restore. Keep the trip, the replay and its clock in memory.
let interrupted;
function retryView(){
  // Only a deliberate reload after an interruption carries a frame.
  // Keep it on this history entry, separate from photos and save slots.
  try{
    const r=log();
    const frame=photograph?.checkpoint()??(r?
      {report:r.entry.id,sec:r.sec,angle:wildlifeHash(r)}:{trip:snapshotTrip()});
    history.replaceState({...history.state,maraRetry:frame},'');
  }catch{}
  location.reload();
}
function pendingView(){
  const {maraRetry:retry,...rest}=history.state??{};
  if(!retry)return;
  // Consume once. A second ordinary reload should open the usual menu.
  try{history.replaceState(Object.keys(rest).length?rest:null,'')}catch{return}
  return retry;
}
canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault();
  if(interrupted)return;
  if(failed||!ready||boarding){
    failure(new Error('Graphics interrupted during loading'));
    el('wait').textContent='Your browser stopped drawing the reserve. Close other games or videos, then try again.';
    return;
  }
  releaseControls();
  sound.update(sec,false,false);
  interrupted=document.createElement('dialog');
  interrupted.id='viewInterrupted';
  interrupted.setAttribute('aria-label','Restoring the view');
  interrupted.innerHTML='<h2>Restoring the view</h2><p>Your trip is paused while the graphics return.</p><button class="primary">Reload the reserve</button>';
  interrupted.oncancel=e=>e.preventDefault();
  interrupted.querySelector('button').onclick=retryView;
  const prompt=interrupted;
  setTimeout(()=>{
    if(interrupted!==prompt)return;
    prompt.querySelector('h2').textContent='Your trip is paused';
    prompt.querySelector('p').textContent='The graphics are taking longer to return. You can wait or reload to try again.';
  },3500);
  document.body.append(interrupted);
  interrupted.showModal();
});
canvas.addEventListener('webglcontextrestored',()=>{
  // A scene interrupted halfway through construction cannot be resumed.
  // Keep its retry button usable. Automatic reloads here can loop forever
  // on devices which repeatedly run out of graphics memory.
  if(failed||!interrupted)return;
  // Run after the renderer, visibility queries and viewport are reset.
  requestAnimationFrame(()=>{
    if(failed)return;
    world.lower();photograph?.resize();
    interrupted.close();interrupted.remove();interrupted=null;
    last=0;
  });
});
setUI();
function loadingStage(stage){if(!failed)el('wait').textContent=stage}
// Prepare the jeep sounds while the landscape is loading.
setTimeout(sound.prepare,0);
// A shared replay opens out in the reserve. It never draws the camp,
// balloon or opening sequence while its animal materials are linking.
const prepareOpening=!(sharedWildlife()||sharedRiver||sharedHunt);
Promise.all([build(canvas,loadingStage,wildlifeSeed,prepareOpening),loadAlbum()])
 .then(async ([result])=>{
   if(failed)return;
   world=result;updateJournalCount();
   const retry=pendingView();
   if(retry)world.lower();
   const river=retry?.river&&deserialize(retry.river);
   const hunt=Number.isFinite(retry?.hunt?.time)?retry.hunt:null;
   const scene=retry?.report&&findScene(retry.report);
   const sighting=sharedWildlife();
   if(river||hunt){
     await openEncounter(river||hunt,!!hunt,true);
     if(!photograph)return;
   }else if(scene&&Number.isFinite(retry.sec)){
     const view=wildlifeFrame(retry.angle,getReport);
     await openReport(scene.id,{sec:retry.sec,orbit:view?.id===scene.id?view.orbit:null},true);
     if(!log())return;
   }else if(retry?.trip&&validPoint(retry.trip)){
     await restoreTrip(retry.trip);
   }else if(sharedRiver||sharedHunt){
     el('wait').textContent=sharedHunt?'Finding the lioness':'Reopening the river photograph';
     await openEncounter(sharedRiver,sharedHunt,true);
     if(!photograph)return;
   }else if(sighting){
     el('wait').textContent='Finding the animals';
     await openReport(sighting.id,sighting,true);
     if(!log())return;
   }else await opening.prepare(world,loadingStage);
   requestAnimationFrame(tick);
 }).catch(failure);

setupMenu({plan,outing,showDialog,toCamp:finishTransfer,canSky:()=>!!(free()||walk.active)&&!weather.night&&!log(),canDrive:()=>!walk.active&&flightTime===null&&(!free()||(!log()&&drive.ctx.passenger&&!drive.ctx.guidedNight&&!drive.ctx.skyWatch&&!drive.ctx.visit)),takeWheel:()=>free()?togglePassenger():takeWheel(),closeLight:()=>lightPanel(false),extend:()=>{if(shortRide){shortRide=false;resetAim();play();notify("Full drive to camp  ·  "+km(CAMP-journey(sec).metres)+" left",3000)}},minutes:()=>Math.max(1,Math.ceil((DURATION-sec)/60)),visiting});
const opening=firstLight({reduce,enter:enterPreview,returning:!!previousStay});
el('reelSound').onclick=()=>{
  previewSound=!previewSound;
  muted=!previewSound;
  if(previewSound)sound.unlock();
  const button=el('reelSound');
  button.setAttribute('aria-pressed',String(previewSound));
  button.title=previewSound?'Mute sound':'Listen to the safari';
  label('reelSound',button.title);
  icon('reelSound',previewSound?'sound':'mute');
};
