import {placeFrames} from './place-frames.js';
import {animalCards,animalButton,areaPortrait} from './animal-map.js';
import {lookup,fieldStops,findOnMap,soughtAt,localClue} from './guide-search.js';
import {lodgeNumber,stayOrder,paperNumber} from './lodge-key.js';
import {trailSummary} from './trackbook.js';
import {mapTrips,tripsKey,launchTrip} from './map-trips.js';
import {road} from './roam.js';
import {places,habitats,sarova,isStay,directions,elevation,km,types,dist,loadRelief,gate,trackPoint} from './reserve.js';
import {chart,glyphs} from './cartography.js';

const $=id=>document.getElementById(id);
const svg=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const symbol=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(glyphs[k]||glyphs.track)+'"/></svg>';
const groups={
  Animals:animalCards(),
  Wildlife:[...['wild7','wild2','wild0'].map(id=>habitats.find(p=>p.id===id)),...habitats.filter(p=>!['wild7','wild2','wild0'].includes(p.id)),places.find(p=>p.id==='figs')],
  Stays:places.filter(isStay).sort(stayOrder),
  Villages:places.filter(p=>p.type==='village'),
  Gates:places.filter(p=>p.type==='gate'||p.name.includes('Bridge'))
};
const detailed=p=>p===sarova?'Walk through reception, visit the pool and return to your tent by torchlight.':
  p.note||({camp:'A tented camp on the safari circuit.',lodge:'A lodge set back from the track.',hotel:'A roadside hotel near the village.',village:'See the homes, roadside stalls and people in this community.',gate:'A checkpoint at the edge of the reserve.',river:'Cross the Mara on the southern drive.',track:'A stop on the mapped road network.'})[p.type];
export function buildAtlas({book,getHere,onDrive,onRoute,onOpening,onReturn,getTraffic,onTrip,showDialog,selfDrive,lookHere,recentSighting,takeWheel,free,isGuided}){
  const panel=document.createElement('dialog');panel.id='atlas';panel.setAttribute('aria-labelledby','atlasTitle');
  panel.innerHTML=`
    <div class="atlasPage">
      <div class="atlasRoute">
        <div class="atlasHeading">
          <div class="kicker">Kenya &nbsp; / &nbsp; Reserve &amp; surroundings</div>
          <h2 id="atlasTitle">Masai Mara</h2>
          <div class="atlasOrigin">${symbol('car')} <span id="origin"></span><button id="restartGate">Opening drive</button></div>
        </div>
        <div id="mapModes"><button id="manualMap">Self-drive</button><button id="guidedRoutes" aria-label="Guided routes">Routes</button><button id="mapTrips">Outings</button></div>
        <div class="atlasIndex">
          <div class="atlasSearch">${svg('target')}<input type="search" id="findPlace" placeholder="Find a camp, place or animal" aria-label="Find a camp, place or animal" autocomplete="off"></div>
          <div id="mapTabs">${Object.keys(groups).map(n=>'<button data-tab="'+n+'">'+n+'</button>').join('')}</div>
          <div id="fieldHeading" hidden>
            <button id="backToAnimals" type="button" hidden><svg aria-hidden="true"><use href="#arrow"/></svg>All animals</button>
            <h3 id="fieldTitle"></h3>
          </div>
          <div id="mapDirectory" aria-label="Map choices"></div>
        </div>
        <div class="atlasDetail">
          <div class="kicker" id="siteMeta"></div>
          <h3 id="siteName"></h3>
          <p id="siteNote"></p>
          <div id="startActions">
            <button class="primary" id="driveHere"></button>
            <button id="fromHere">Your jeep</button>
          </div>
          <div id="outingActions" hidden><button class="primary" id="tripHere"></button><button id="tripInstead"></button></div>
          <div id="mapActions">
            <button class="primary" id="driveThere"></button>
            <button id="nearby">Last 150 m</button>
          </div>
        </div>
      </div>
      <div class="atlasSheet">
        <canvas id="paper" aria-label="Mara relief map. Choose an animal portrait, place or point on a road. Use the directory for keyboard navigation."></canvas>
        <button class="atlasKey" id="mapClose" aria-label="Close map" autofocus>${svg('closer')}</button>
        <div class="rose" aria-hidden="true">N<svg viewBox="0 0 24 32"><path d="M12 1 20 29 12 23 4 29Z"/><path fill="#31472f" d="M12 1v22L4 29Z"/></svg></div>
        <div class="atlasZoom">
          <button class="atlasKey" id="fitMap" aria-label="Fit the reserve" title="Fit the reserve">${svg('target')}</button>
          <button class="atlasKey" id="mapPlus" aria-label="Zoom in">+</button>
          <button class="atlasKey" id="mapMinus" aria-label="Zoom out">−</button>
        </div>
        <div class="keyStrip" aria-label="Map layers">
          <button id="conservancies" aria-pressed="false">Conservancies</button>
          <button id="migrationFlow" aria-pressed="false">Migration</button>
          <button id="myTrail" aria-pressed="false" hidden>My trail</button>
        </div>
        <aside id="layerNote" hidden></aside>
        <div id="mapHint">Drag to explore &nbsp; · &nbsp; Choose a pin or a road</div>
        <div id="profile">
          <div><strong id="profileRange"></strong><span id="profileReadout"></span></div>
          <svg viewBox="0 0 450 42" preserveAspectRatio="none" aria-hidden="true">
            <path id="elevationPath" fill="#6f845554" stroke="#45613e" stroke-width="1.5"/>
            <path id="profileMark" d="M1 0V42" stroke="#a23e17" stroke-width="2.5"/>
          </svg>
          <input id="startingPoint" type="range" min="0" max="100" step="0.5" value="0" aria-label="Choose where on this route to start driving">
        </div>
        <div class="mapSource">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a> · ODbL &nbsp; / &nbsp; Copernicus DEM &nbsp; / &nbsp; <a href="https://esa-worldcover.org/en/data-access" target="_blank" rel="noopener noreferrer">© ESA WorldCover 2021</a></div>
      </div>
    </div>`;
  document.body.append(panel);
// Each map tab and map marker lead to the same destination actions.
const frameById={gate0:'gate',wild7:'plain',wild2:'marsh',wild0:'river',sarova:'camp',town1:'talek'};
const guidetext={
  wild7:'Look for lions along the edge of the shade. Some days only the zebras show.',
  wild2:'Look for elephants near the reeds. They may have moved on. Ask Naserian what she sees.',
  wild0:'Look for hippos by the bend. Go to the riverbank to wait for migrating wildebeest.',
  wild4:'Look for zebras and elephant families on the open plain.',
  wild5:'Scan the branches for a leopard and the pools for hippos.',
  wild11:'Look for giraffes by day. Join a guided drive here after dark.',
  town1:'Visit the town by road, or meet Sian at her stall.',
  sarova:'Pull up at reception. The garden path to your tent begins on foot.',
  figs:'A long table in the shade of the figs. Join the group for lunch.',
  gate0:'Return to the gate, or stop to talk with Leah.'
};
const recordings={wild7:['Lioness and cub','cubs'],wild2:['Elephants at Keekorok','family'],wild4:['Elephants and calf','family'],wild5:['Leopard','spotted'],wild6:['Giraffe','browse'],wild11:['Hippos','pod'],wild3:['Gazelle','gazelle'],gate0:['Crossing the road','road']};
const invitations={wild0:['Go to the riverbank','river'],wild11:['Guided night drive','night'],sarova:['Check in on foot','camp'],town1:['Meet Sian','talek'],figs:['Join the picnic','figs']};
$('atlasTitle').textContent='Mara map';
$('atlasTitle').previousElementSibling.textContent='Masai Mara   /   Kenya';
$('mapModes').insertAdjacentHTML('beforebegin',
 '<div id="mapChoices"><button id="allReplays"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8.5 8.5 0 1 1 .3 5.2M4 4v6h6M10 9l5 3-5 3z"/></svg>Wildlife replays</button><button id="allActivities"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20 12 4l9 16zM9 20l3-6 3 6M10 2l4 4m0-4-4 4"/></svg>Activities</button></div>');
$('allReplays').onclick=()=>{panel.close();onTrip('reports')};
$('allActivities').onclick=()=>{panel.close();onTrip('menu')};
$('fromHere').setAttribute('aria-controls','studyRoutes');
$('siteMeta').insertAdjacentHTML('beforebegin','<img id="sitePreview" alt="">');
$('startActions').insertAdjacentHTML('afterend','<section hidden id="studyRoutes"><button id="fullRide">Ride with Naserian</button><button id="selfRide">Drive yourself</button><small id="duration"></small></section><button id="alsoHere" hidden></button>');
function setupVisit(p,current,liveTrip){
  const img=$('sitePreview'),extra=$('alsoHere');
  current=current||liveTrip?.length<15||!!(p.id&&p.id===origin.nearPlace);
  $('driveHere').dataset.here=String(current);
  const sought=soughtAt(p,queryText());
  const frame=placeFrames[p.id]||placeFrames[frameById[p.id]];
  if(frame&&img.src!==frame)img.src=frame;
  img.hidden=!frame||current;
  $('studyRoutes').hidden=true;
  $('fromHere').setAttribute('aria-expanded','false');
  $('fromHere').textContent='Drive options';
  $('fromHere').title='See the full route with Naserian or drive it yourself';
  $('fromHere').hidden=current||liveTrip.length<15;
  $('driveHere').innerHTML=(current?'Look around here':'Visit now')+svg('arrow');
  $('driveHere').title=current?'Return to the current view':'Skip the drive and arrive at the nearest mapped road';
  const roadside=isStay(p)&&p!==sarova;
  panel.classList.toggle('speciesStop',!!sought);
  $('siteNote').textContent=roadside?
    (p.gap>75?'The road ends '+km(p.gap)+' from this stay. ':'You can visit the entrance here. ')+'Choose Sarova to check in and explore on foot.':
    sought?localClue({...sought,marsh:p.id==='wild2'})+' Sightings vary.':
    guidetext[p.id]||(current?'You’re already here. Look around or choose another place.':
    p.gap>75?'The mapped track stops '+km(p.gap)+' from this location.':p.note||'Start on this stretch of road.');
  const category=roadside?'Roadside stop':p===sarova?'Walkable camp':types[p.type]||'Place';
  const status=sought&&recent.has(p.id)?'Recent sighting':sought?'Live safari':km(liveTrip?.length||0)+' by road';
  $('siteMeta').textContent=current?'You are here':category+'   ·   '+status;
  extra.hidden=true;
  if(!current){
    const minutes=Math.max(1,Math.ceil(liveTrip.length/(8.9*60)));
    $('duration').textContent='Full route  ·  '+km(liveTrip.length)+'  ·  about '+minutes+' min with your guide, plus stops';
    $('fullRide').onclick=()=>{panel.close();onRoute(liveTrip,0,true,queryText())};
    $('selfRide').onclick=()=>{panel.close();onRoute(liveTrip,0,false,queryText())};
  }
    if(roadside){
      extra.hidden=false;
      extra.textContent='Find Sarova on the map  →';
      extra.setAttribute('aria-label','Find Sarova on the map');
      extra.onclick=()=>{choose(sarova,true);$('mapDirectory').querySelector('[data-stop="sarova"]')?.scrollIntoView({block:'nearest',inline:'nearest'})};
      return;
    }
    const rec=sought?sought.replay:recordings[p.id],act=invitations[p.id];
    if(rec||act){
      extra.hidden=false;
      const invitation=rec?'Replay  ·  '+rec[0]:act[0];
      extra.textContent=invitation+'  →';extra.setAttribute('aria-label',invitation);
      extra.onclick=()=>{panel.close();onTrip(rec?'report-'+rec[1]:act[1])};
    }
}

  let manual=true,outings=false;
  let origin,selected,tab='Animals',trip,items=[],map,loading=false,focusAnimal=null,subject=null,gallery=false;
  const input=$('findPlace');
  const queryText=()=>focusAnimal?.key||input.value;
  const recent=new Set();
  $('backToAnimals').onclick=()=>{
    const last=subject?.key;
    focusAnimal=null;tab='Animals';input.value='';map.reset();browse(true);
    const b=$('mapDirectory').querySelector('[data-animal="'+last+'"]');
    if(b){b.focus({preventScroll:true});b.scrollIntoView({block:'nearest',inline:'nearest'})}
  };
  function chooseAnimal(p,byKey=false){
    focusAnimal=p.card;tab='Animals';input.value='';map.reset();
    browse(true);
    if(byKey)focusVisit();
    else $('backToAnimals').focus({preventScroll:true});
  }
  function focusVisit(){
    // Selection and travel are separate, even for a single search result.
    const action=$(outings?'tripHere':manual?'driveHere':'driveThere');
    if(!action.disabled&&!action.hidden)action.focus();
  }
  let selectedDistance=0,profile=[];
  function showProfile(){
    const {route,length}=trip;
    $('profile').hidden=length<260;
    profile=[];selectedDistance=0;$('startingPoint').value=0;
    if(length>=260){
      let i=1,s=0;
      for(let j=0;j<=200;j++){
        const d=j*length/200;
        while(i<route.length-1&&s+dist(route[i-1],route[i])<d){
          s+=dist(route[i-1],route[i]);i++;
        }
        const a=route[i-1],b=route[i],t=(d-s)/dist(a,b);
        profile.push(elevation(a.x+t*(b.x-a.x),a.z+t*(b.z-a.z)));
      }
      const lo=Math.min(...profile),hi=Math.max(...profile);
      $('profileRange').textContent=Math.round(lo)+' – '+Math.round(hi)+' m';
      const path=profile.map((m,i)=>'L'+(i*2.25)+' '+(37-33*(m-lo)/Math.max(16,hi-lo)).toFixed(1)).join('');
      $('elevationPath').setAttribute('d','M0 45'+path+'L450 45');
    }
    moveStart();
  }
  function moveStart(){
    const fraction=Number($('startingPoint').value)/100;
    selectedDistance=Math.min(Math.max(0,trip.length-20),trip.length*fraction);
    $('profileMark').setAttribute('transform','translate('+(fraction*448)+' 0)');
    const desc=fraction?km(selectedDistance)+' in · '+Math.round(profile[Math.round(200*fraction)])+' m':'Choose a starting point';
    $('profileReadout').textContent=desc;
    $('startingPoint').setAttribute('aria-valuetext',desc);
    $('driveThere').innerHTML=trip.length<15?'Already here':('Ride '+km(trip.length-selectedDistance)+svg('arrow'));
    map.draw({origin,selected,trip,items,traffic:getTraffic(),start:selectedDistance});
  }
  $('startingPoint').oninput=moveStart;
  function choose(p,reveal=false){
    if(p.card){chooseAnimal(p);return}
    if(outings&&!p.outing){mode(true);choose(p,reveal);return}
    selected=p;
    panel.classList.remove('noMatch');
    panel.classList.toggle('atOrigin',p===origin);
    if(outings){
      $('siteMeta').textContent=p.when+'  /  '+Math.round(elevation(p.x,p.z)).toLocaleString('en-US')+' m';
      $('siteName').textContent=p.name;
      $('siteNote').textContent=p.note;
      launchTrip(p,id=>{panel.close();onTrip(id)},()=>{panel.close();onOpening()});
      for(const b of $('mapDirectory').children)b.classList.toggle('chosen',b.dataset.stop===p.id);
      map.draw({origin,selected:p,items,outings:true},reveal);
      return;
    }
    if(manual){
      const current=p===origin;
      $('siteName').textContent=current&&p.id==='current'?'Your jeep':p.name;
      const liveTrip=current?null:directions(origin,p);
      $('fromHere').disabled=current||liveTrip.length<15;
      for(const b of $('mapDirectory').children)b.classList.toggle('chosen',b.dataset.stop===p.id);
      setupVisit(p,current,liveTrip);
      // Show the full driving route only when the visitor asks for it.
      map.draw({origin,selected:current?null:p,trip:null,items,traffic:getTraffic(),start:0,subject,gallery},reveal);
      return;
    }
    trip=directions(origin,p);
    const same=trip.length<15;
    $('siteMeta').textContent=(p.panorama?'Valley lookout':p.species||types[p.type])+'  /  '+Math.round(elevation(p.x,p.z)).toLocaleString('en-US')+' m elevation';
    $('siteName').textContent=p.name;
    $('siteNote').textContent=trip.gap>75?'The mapped road ends '+km(trip.gap)+' from this '+types[p.type].toLowerCase()+'. Visit its imagined roadside arrival.':detailed(p);
    showProfile();
    $('driveThere').disabled=same;
    $('nearby').hidden=trip.length<250&&p!==sarova;
    $('nearby').textContent=p===sarova?'Enter camp':'Preview';
    $('nearby').title='Short staged preview of the final approach';
    $('driveThere').title='Ride with Naserian. Wildlife moves independently along the way.';
    for(const btn of $('mapDirectory').children)btn.classList.toggle('chosen',btn.dataset.stop===p.id);
    map.draw({origin,selected,trip,items,traffic:getTraffic()},reveal);
  }
  function browse(reset=false){
    const query=queryText().trim().toLowerCase();
    subject=manual&&!outings?lookup(query):null;
    gallery=manual&&!outings&&tab==='Animals'&&!query;
    panel.classList.toggle('animalList',gallery);
    panel.classList.toggle('animalFocus',!!subject);
    panel.classList.remove('speciesStop');
    $('fieldHeading').hidden=!gallery&&!subject;
    $('fieldTitle').textContent=subject?.label||(gallery?'What would you like to see?':'');
    $('backToAnimals').hidden=!subject;
    const number=paperNumber(query);
    const key=!outings&&(!query&&tab==='Stays'||Number.isFinite(number));
    const hint=key?'Numbers follow the 2019 Masai Mara Travel map':outings?tripsKey:manual?'Choose a place or a road':'Ride with Naserian · Preview shows a staged arrival';
    $('mapHint').textContent=gallery?'Choose an animal to see where to look':subject?'Wildlife moves. These are places to look.':hint;
    input.placeholder=key?'Camp name or map number':manual?'Find a place or animal':'Find a camp, place or animal';
    input.setAttribute('aria-label',input.placeholder);
    items=outings?mapTrips:focusAnimal?fieldStops(places,focusAnimal):query?findOnMap(places,query):groups[tab];
    if(focusAnimal){
      const preferred=groups.Animals.find(p=>p.card===focusAnimal).id;
      items.sort((a,b)=>Number(b.id===preferred)-Number(a.id===preferred));
    }
    const dir=$('mapDirectory');dir.replaceChildren();recent.clear();
    for(const b of $('mapTabs').children)b.setAttribute('aria-pressed',String(b.dataset.tab===(subject?'Animals':!query?tab:null)));
    for(const p of items){
      if(p.card){dir.append(animalButton(p,chooseAnimal));continue}
      const button=document.createElement('button');button.dataset.stop=p.id;
      const title=document.createElement('span');title.textContent=p.name;
      const animal=soughtAt(p,query);
      const note=document.createElement('small');note.textContent=outings?p.when:animal?types[p.type]:isStay(p)?(p===sarova?'Walkable camp':'Roadside stop'):p.panorama?'Valley lookout':p.species||types[p.type];
      if(animal&&recentSighting(p,animal)){
        recent.add(p.id);
        button.dataset.spotted='';note.textContent='Recently seen';
      }
      const n=lodgeNumber(p);
      if(isStay(p))button.dataset.stay=p===sarova?'walk':'road';
      if(n){
        const index=document.createElement('b');index.className='lodgeNumber';
        index.textContent=n;index.title='Masai Mara Travel map · 2019';
        index.setAttribute('aria-label','Map number '+n);button.append(index);
      }else{
        const photo=areaPortrait(p,animal);
        if(photo)button.append(photo);
        else button.innerHTML=symbol(p.type);
      }
      button.append(title,note);
      button.onclick=e=>{choose(p,true);if(e.detail===0)focusVisit()};dir.append(button);
    }
    if(!items.length){
      const tip=document.createElement('p');
      tip.textContent=Number.isFinite(number)?'Try 62 for Sarova.':'No match on the map. Try “lion”, “elephant” or “Talek”, or open Wildlife replays above.';
      tip.setAttribute('role','status');dir.append(tip);
      panel.classList.add('noMatch');$('profile').hidden=true;
      map.draw({origin,selected:null,items,traffic:getTraffic()});
      return;
    }
    if(reset)dir.scrollTop=dir.scrollLeft=0;
    if(outings){choose(items[0]);return}
    if(manual){choose(query&&items.length?items[0]:origin,!!query);return}
    choose((reset?(query?items[0]:items.find(p=>dist(p,origin)>40)):null)??selected??habitats[0],!!query);
  }
  function mode(self,focusTrips=false){
    if(!map)return;
    manual=self;outings=focusTrips;tab=manual?'Animals':'Wildlife';input.value='';focusAnimal=null;
    panel.classList.toggle('trips',outings);
    $('mapTrips').setAttribute('aria-pressed',String(outings));
    $('outingActions').hidden=!outings;
    $('manualMap').setAttribute('aria-pressed',String(manual));
    $('guidedRoutes').setAttribute('aria-pressed',String(!manual&&!outings));
    $('mapTabs').querySelector('[data-tab=Wildlife]').textContent='Places';
    $('mapTabs').querySelector('[data-tab=Animals]').hidden=!manual;
    $('mapActions').hidden=manual||outings;$('startActions').hidden=!manual||outings;
    $('profile').hidden=true;
    selected=origin;
    map.reset();browse(true);
  }
  function start(selectedPoint){
    panel.close();
    if($('driveHere').dataset.here==='true'){
      lookHere(selectedPoint,queryText());
      return;
    }
    if(selectedPoint!==origin)selfDrive(selectedPoint,queryText());
  }
  $('mapTrips').onclick=()=>mode(false,true);
  const layers={conservancies:false,migrationFlow:false,myTrail:false};
  function displayLayers(){
    for(const k in layers)$(k).setAttribute('aria-pressed',String(layers[k]));
    const note=$('layerNote');
    note.hidden=!Object.values(layers).some(Boolean);
    note.textContent=[
      layers.myTrail?trailSummary(book)+'. Tap a number to zoom. Gaps mark scene changes.':'',
      layers.conservancies?'Tinted areas show 11 mapped conservancies. The dashed line marks the reserve.':'',
      layers.migrationFlow?'July to September   •   Typical movement from the Serengeti. Routes shift with rain.':''
    ].filter(Boolean).join(' ');
    map?.layers({...layers,trail:layers.myTrail?book:null});
  }
  for(const k in layers)$(k).onclick=()=>{
    layers[k]=!layers[k];displayLayers();
    if(k==='myTrail'){
      if(layers[k])map?.fitTrail();
      else map?.reset();
    }
  };
  $('manualMap').onclick=()=>mode(true);
  $('guidedRoutes').onclick=()=>mode(false);
  $('driveHere').onclick=()=>start(selected);
  $('fromHere').onclick=()=>{
    const el=$('studyRoutes');el.hidden=!el.hidden;
    $('fromHere').setAttribute('aria-expanded',String(!el.hidden));
    const route=el.hidden?null:directions(origin,selected);
    map.draw({origin,selected,trip:route,items,subject,gallery,traffic:getTraffic(),start:0},true);
    if(!el.hidden)el.scrollIntoView({block:'nearest'});
  };
  function pickRoad(x,z){
    if(!manual)return trackPoint(x,z);
    const q=road(x,z,1800);
    return q.segment?{x:q.x,z:q.z,name:'Open track',type:'track',id:'custom'}:trackPoint(x,z);
  }
  function open(destination){
    if(panel.open||loading)return;
    const keyboard=destination==='keyboard'||document.activeElement?.matches('#atlasOpen:focus-visible');
    origin=getHere();$('origin').textContent=origin.flight?'Balloon  ·  '+origin.name:free()||origin.name==='Your jeep'?'Your jeep':'From '+origin.name;
    tab='Animals';focusAnimal=null;input.value='';loading=true;
    showDialog(panel);
    panel.classList.add('opening');
    loadRelief().then(grid=>{
      if(!map)map=chart($('paper'),grid,choose,pickRoad);
      mode(true);
      $('myTrail').hidden=!book?.legs.length;
      if(destination==='trail'&&book?.legs.length)layers.myTrail=true;
      displayLayers();
      if(layers.myTrail)map.fitTrail();
    }).catch(error=>{console.error(error);$('siteName').textContent='Could not load the reserve.'}).finally(()=>{
      panel.classList.remove('opening');loading=false;
      // A touch should open the map without also raising the phone keyboard.
      if(keyboard&&panel.open&&map)input.focus({preventScroll:true});
    });
  }
  $('mapClose').onclick=()=>panel.close();
  $('restartGate').onclick=()=>{panel.close();onOpening()};
  $('fitMap').onclick=()=>map?.reset();
  $('mapPlus').onclick=()=>map?.zoom(1.65);
  $('mapMinus').onclick=()=>map?.zoom(1/1.65);
  for(const btn of $('mapTabs').children)btn.onclick=()=>{if(!map)return;tab=btn.dataset.tab;input.value='';focusAnimal=null;map.reset();browse(true)};
  input.oninput=()=>{focusAnimal=null;if(map){map.reset();browse(true)}};
  const directory=$('mapDirectory');
  input.onkeydown=e=>{
    if(e.isComposing||!items?.length||loading)return;
    if(e.key==='ArrowDown'){
      e.preventDefault();directory.querySelector('button')?.focus();
    }else if(e.key==='Enter'){
      e.preventDefault();
      if(items[0].card)chooseAnimal(items[0],true);
      else{choose(items[0],true);focusVisit()}
    }
  };
  directory.onkeydown=e=>{
    if(!e.key.startsWith('Arrow')||e.altKey||e.ctrlKey||e.metaKey)return;
    const cards=Array.from(directory.querySelectorAll('button'));
    const index=cards.indexOf(e.target);
    if(index===-1)return;
    // Desktop portraits span two columns. A narrow phone uses one strip.
    const across=cards.findIndex(b=>b.offsetTop>cards[0].offsetTop);
    const stride=across>0?across:1;
    const step={ArrowLeft:-1,ArrowRight:1,ArrowDown:stride,ArrowUp:-stride}[e.key];
    if(!step)return;
    e.preventDefault();
    if(index+step<0)input.focus();
    else cards[index+step]?.focus();
  };
  $('driveThere').onclick=()=>{
    panel.close();
    onRoute(trip,selectedDistance,true);
  };
  $('nearby').onclick=()=>{panel.close();if(selected===sarova)onReturn();else onDrive(trip,Math.max(0,trip.length-150))};
  panel.onkeydown=e=>{if(e.code==='KeyB'&&e.target!==input)panel.close()};
  window.addEventListener('resize',()=>{if(panel.open)map?.resize()});
  return open;
}
