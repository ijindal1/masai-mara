import {tagOf,same,aimFor,focusOn} from './sightings.js';
// The guide talks about the individual in the glasses. No animal search,
// location jump or new activity is triggered by an observation.
const lookFor={
  'Cattle egret':'See that quick jab into the grass? The elephant stirs up insects with each step. The egret gets lunch.',
  'White-backed vulture':'A white-backed vulture. See the spread of the feathers at the tips? Watch how long it goes without a wingbeat.',
  'Thomson’s gazelle':'Thomson’s gazelle. Follow the black stripe along the flank. See that little black tail flicking?',
  Zebra:'Look at the shoulder. See the fork in the stripes? Use it to pick this zebra out again.',
  Giraffe:'A giraffe. Watch the two feet on this side. When it walks, the back one comes through first.',
  Elephant:'Follow the tip of the elephant’s trunk. Even when the feet are still it can be busy.',
  Wildebeest:'See the high shoulders and that slope down to the tail? A wildebeest. I watch the one at the back.',
  Lion:'A lion. Watch the ears. Sometimes that is the only movement you’ll see.',
  Leopard:'See that leopard’s tail? I often find the tail before I find the cat.',
  Hippo:'A hippo. Keep your eyes on that stretch of water when it goes under.',
  Crocodile:'A Nile crocodile. Follow the water back from its eyes. There’s a line of ridges.',
  'Spotted hyena':'A spotted hyena. Look at those shoulders, then follow the slope of its back.'
};
export function noticeThroughGlass(p){
  const a=p.animal;
  if(!a)return lookFor[p.species];
  if(a.stot)return 'That leap is called stotting. Watch how all four feet leave the ground together.';
  if(a.alarm)return 'There’s the alarm. Look along the line of its nose. Who else is listening?';
  if(a.kind==='Leopard'&&a.listen>.41)return 'Did you catch that? One ear turned our way first. Let’s keep still.';
  if(a.listen>.41)return 'See the head come up? It’s listening. Let’s wait and see which way it turns.';
  if(a.activity==='browse')return 'Watch the giraffe’s tongue. When it lets go, that little branch flicks straight back.';
  if(a.kind==='Cattle egret'&&a.activity==='flying')return 'Watch where it lands. Each time an elephant puts a foot down, insects jump out of the grass.';
  if(a.activity==='spar')return 'Those are two bulls testing each other. Watch their front legs as they push.';
  if(a.activity==='stand')return 'He’s bringing his horns round to face her. Watch the gap between them now.';
  if(a.activity==='stalk')return 'Look how low she is in the grass. We’ll leave the engine off.';
  if(a.activity==='pursuit'||a.activity==='flee')return a.activity==='pursuit'?'Watch the gap between her nose and the last animal. It can change in a single stride.':'They’ve broken into a run. Look back along their tracks for a cat in the grass.';
  if(a.passage&&a.inRiver)return a.swim>.65?'Yes. You can just see its nose and horns above the water. Follow the ripples behind its head.':
    a.shore>.5?'It’s finding its footing. See how the shoulders rise as the hooves reach the bank?':'It’s starting to wade in. Watch how high the water comes up its sides.';
  if(a.passage&&a.shore>.5)return 'It’s clear of the river. See the wet coat? Watch how quickly it moves on to make space.';
  if(a.passage)return a.speed<.16?'The wildebeest have paused at the bank. Watch for the first one to break away.':
    'Follow this wildebeest towards the edge. Watch what the ones behind do as it reaches the water.';
  if(a.young&&a.kind==='Elephant')return 'Watch the calf’s feet. Count its steps against one stride of the adult.';
  if(a.young&&a.kind==='Lion')return 'A cub. Keep the adult in the edge of your view and watch the space between them.';
  if(a.kind==='Leopard'&&a.perch)return 'There, in the fork. Follow that hanging tail up to the branch.';
  if(a.kind==='Hippo'&&!a.waterborne)return 'That hippo may head straight back to the water. We’ll keep the bank clear.';
  if(a.kind==='Lion'&&(a.rest>.6||a.activity==='rest')){
    if(a.chinDown>.9)return 'Looks like it. See the chin resting on that paw? Watch the ribs rise and fall.';
    if(a.chinDown>.22)return 'Watch the chin. It’s moving, even with the eyes closed.';
    return 'Resting, at least. Watch the ears for a moment. They can turn separately.';
  }
  if(a.kind==='Spotted hyena'&&a.activity==='whoop')return 'That’s the whoop. Listen for another one answering.';
  return lookFor[p.species];
}

// Ask about something visible. The answer still uses the animal that
// holds focus when the visitor presses the button.
export function throughLensQuestion(p){
  const a=p?.animal;
  if(a){
    if(a.stot)return 'Why that leap?';
    if(a.alarm)return 'What was that call?';
    if(a.kind==='Leopard'&&a.listen>.41)return 'Did it hear us?';
    if(a.listen>.41)return 'Why the raised head?';
    const special={browse:'How does it eat thorns?',spar:'Why lock horns?',stand:'Why did it turn?',stalk:'Is she hunting?',pursuit:'Is she gaining?',flee:'What scared them?'};
    if(special[a.activity])return special[a.activity];
    if(a.passage)return a.inRiver?'Is it swimming?':a.shore>.5?'Did it make it across?':a.speed<.16?'Why have they stopped?':'Where should I look?';
    if(a.kind==='Elephant'&&a.young)return 'Can the calf keep up?';
    if(a.kind==='Lion'&&a.young)return 'Where’s the adult?';
    if(a.kind==='Lion'&&(a.rest>.6||a.activity==='rest'))return 'Is the lion asleep?';
    if(a.kind==='Hippo'&&!a.waterborne)return 'Why give it space?';
  }
  return ({'Cattle egret':'Why follow elephants?',Giraffe:'How does it walk?',Zebra:'Which zebra is which?',Lion:'What’s moving?',Leopard:'How did you spot it?',Elephant:'What’s the trunk doing?',Wildebeest:'How can I tell?',Hippo:'Where will it surface?',Crocodile:'Where’s its tail?','White-backed vulture':'Is it flapping?','Thomson’s gazelle':'What gives it away?','Spotted hyena':'How can I tell?'})[p?.species]||'What do you see?';
}
export function fieldGlasses({tell,notify}){
  const bar=document.getElementById('glassActions'),follow=document.getElementById('keepSubject'),ask=document.getElementById('askAbout');
  let chosen=null,watch=null,began=0,lastSeen=0,asking=false,recent=null,until=0,hiddenSince=null;
  let airborne=null;
  // Rotate with the change in bearing since the previous exposure. This
  // leaves the same small tracking correction as for a stationary bird,
  // even if the previous frame arrived a little late. A brief obstruction
  // can hide the subject, so keep the camera moving but withhold ID and
  // photo credit until a clear line of sight has been measured again.
  function flyWith(eye,time){
    if(!watch||!airborne)return;
    const {path,air,time:before}=airborne,dt=time-before;
    if(Math.abs(dt)>.39){airborne=null;return}
    if(!dt)return;
    airborne={path,air,time};
    const m=eye.matrixWorld.elements;
    const bearing=p=>{
      const dx=p.x-m[12],dy=p.y-m[13],dz=p.z-m[14];
      return [Math.atan2(dx,-dz),Math.atan2(dy,Math.hypot(dx,dz))];
    };
    const [a,b]=bearing(path.at(before,air)),[u,v]=bearing(path.at(time,air));
    return {dx:Math.atan2(Math.sin(u-a),Math.cos(u-a)),dy:v-b};
  }
  function drop(){
    if(!chosen&&!watch)return;
    watch=null;airborne=null;focusOn(null);chosen=null;began=0;hiddenSince=null;bar.hidden=true;
    follow.setAttribute('aria-pressed','false');
  }
  function track(p,t){
    if(!p)return;
    airborne=p.animal?.flight;
    watch=tagOf(p);focusOn(watch);chosen=p;recent=watch;lastSeen=began=t;until=t+16;
    hiddenSince=null;
    follow.setAttribute('aria-pressed','true');
  }
  function keep(){
    if(watch){watch=null;focusOn(null);follow.setAttribute('aria-pressed','false');return}
    if(!chosen||bar.hidden)return;
    track(chosen,lastSeen);
  }
  function explain(){
    if(!chosen||bar.hidden||ask.hidden)return;
    const line=noticeThroughGlass(chosen);
    if(!line)return;
    tell(line);asking=true;
  }
  function update(items,p,eye,t,guide,lens){
    if(watch){
      // A running zebra may interrupt a sighting. Do not let a foreground
      // subject steal focus or replace the identity on the photograph.
      p=items.find(s=>same(watch,s)&&!s.obscured);
      if(!p){
        hiddenSince??=t;
        if(t-hiddenSince>1.85){
          drop();notify('Out of sight  ·  Drag to look around',2100);
        }else if(t-hiddenSince>.28){
          ask.hidden=true;
          follow.textContent='Waiting for '+watch.species.toLowerCase()+'  ×';
        }
        return;
      }
      hiddenSince=null;
    }
    if(!p){if(t-lastSeen>.48)drop();return}
    if(!chosen||!same(tagOf(chosen),p))began=t;
    chosen=p;lastSeen=t;
    const hidden=!(watch||lens&&t-began>.14);
    if(bar.hidden!==hidden)bar.hidden=hidden;
    const unavailable=!guide||!lens||!noticeThroughGlass(p);
    if(ask.hidden!==unavailable)ask.hidden=unavailable;
    if(!unavailable){
      const question=throughLensQuestion(p);
      if(ask.textContent!==question)ask.textContent=question;
    }
    const species=p.animal?.young&&p.species==='Elephant'?'elephant calf':
      p.animal?.young&&p.species==='Lion'?'lion cub':p.species==='Cattle egret'?'egret':p.species==='Lilac-breasted roller'?'roller':p.species==='Thomson’s gazelle'?'gazelle':p.species.toLowerCase();
    const label=(watch?'Following ':'Follow ')+species+(watch?'  ×':'');
    if(follow.textContent!==label){
      follow.textContent=label;
      follow.title=(watch?'Stop following ':'Keep following ')+species+' (K)';
    }
    if(!watch)return;
    airborne=p.animal?.flight;
    recent=watch;until=t+16;
    return {p,...aimFor(p,eye)};
  }
  return {drop,track,update,explain,keep,flyWith,active:()=>!!watch,
    last:t=>t<until?recent:null,
    forget(){recent=null;drop()},
    answered(){const asked=asking;asking=false;return asked}};
}
