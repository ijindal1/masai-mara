import {tripStorage} from './storage.js';
import {collections,outingButton,rowsFor} from './outings.js';
import './stay.css';
import {invitation} from './invitations.js';
import {photoQuestion} from './field-notes.js';
import {cueLine} from './expression.js';
import './radio.css';
const $=id=>document.getElementById(id);
const historyKey='engine-off.stay.1';
export function makeStay({select,dialog,context,accept}){
  const tabs=$('browseStay');
  function cards(page,i){
    const state=context();
    list.replaceChildren(...rowsFor(page,i).map(item=>outingButton(item,state,choose)));
    for(const [n,b] of [...tabs.children].entries())b.setAttribute('aria-pressed',String(n===i));
    $('planIntro').hidden=page==='menu'&&i!==1;
    if(page==='menu'&&i===1)$('planIntro').textContent='Live sightings change as animals move. For the jeep crossing, choose Giraffes at sunset.';
    pane.scrollTop=0;
  }
  tabs.replaceChildren(...collections.map(([label],i)=>{
    const b=document.createElement('button');b.type='button';b.textContent=label;
    b.onclick=()=>cards('menu',i);return b;
  }));
  const pane=$('outings'),list=$('planList'),footer=$('planFooter');
  let done=new Set(),byRoad=false;
  function transfer(road){
    byRoad=road;
    $('byRoad').setAttribute('aria-pressed',String(road));
    $('startNearby').setAttribute('aria-pressed',String(!road));
    $('planIntro').textContent=road?'Follow directions from camp or your current jeep. You choose each turn.':'Jump straight to a road. Wildlife moves freely.';
  }
  $('startNearby').onclick=()=>transfer(false);
  $('byRoad').onclick=()=>transfer(true);
  try{done=new Set(JSON.parse(tripStorage.getItem(historyKey))||[])}catch{}
  function mark(id){
    if(done.has(id))return;
    done.add(id);
    try{tripStorage.setItem(historyKey,JSON.stringify([...done]))}catch{}
  }
  function choose(id){
    if(id==='day'||id==='menu'||id==='reports'||id==='flights'||id==='leaving'){open(id);return}
    pane.close();select(id,byRoad&&id.startsWith('wild'));
  }
  function open(page='menu'){
    const leaving=page==='leaving',areas=page==='day',records=page==='reports',air=page==='flights';
    $('planTitle').textContent=leaving?'One last drive':air?'Balloon flights':records?'Wildlife replays':areas?'Choose a road':'Explore';
    $('planKicker').textContent=leaving?'Sarova to Sekenani  /  Late afternoon':air?'Sunrise  /  Above the Mara':records?'From the ranger’s log':areas?'Jeep  /  Starting area':'Masai Mara';
    const menu=!leaving&&!air&&!areas&&!records;
    $('suggestion').hidden=$('browseStay').hidden=!menu;
    $('planBack').hidden=menu;$('planBack').onclick=()=>open('menu');
    $('planIntro').hidden=menu;
    if(menu){
      const tip=invitation(done,context());
      $('planKicker').textContent='Masai Mara';
      $('accept').title=tip.person+'  ·  '+tip.line;
      $('hostLine').textContent=tip.person+'  /  '+tip.when;
      $('inviteLine').textContent='“'+tip.line+'”';
      $('accept').dataset.invite=tip.id;
      $('accept').querySelector('span').textContent=tip.label;
      $('accept').onclick=()=>{pane.close();accept(tip.id)};
    }
    $('transferChoice').hidden=!areas;
    if(leaving)$('planIntro').textContent='We’ll move to late afternoon for the drive back to the gate. Your key and journal stay with you. You can keep exploring afterwards.';
    else if(air)$('planIntro').textContent='Choose a landscape. Rise for the view, or stay low to watch the animals. Drag up to look down over the rail.';
    else if(records)$('planIntro').textContent='Choose a moment from the ranger’s log. Tap an animal to follow it or drag to look around.';
    else if(areas)transfer(false);
    else $('planIntro').textContent='';
    pane.classList.toggle('studyReplays',records);
    pane.dataset.page=page;cards(page,0);
    footer.replaceChildren();
    const actions=areas||records||air||leaving?[['menu','Back to Explore'],['map','Mara map']]:[['map','Mara map'],['journal','Field journal']];
    for(const [id,text] of actions){
      const b=document.createElement('button');
      b.textContent=text;b.onclick=()=>choose(id);footer.append(b);
    }
    if(!pane.open)dialog(pane);
    pane.scrollTop=0;
  }
  return {open,mark,has:id=>done.has(id)};
}

const hosts={
  naturalist:['Daniel','Maasai naturalist','Karibu. I’m Daniel. Before we set off, tell me what you’d like to see.',
    [['How do you find lions?','I watch the animals they might be watching. If a whole group stops feeding and looks the same way, I stop the jeep too.'],
     ['Where would you start?','I’d head for the marsh this morning. At the edge of the reeds, look for the slow movement of an elephant’s ear.'],
     ['Walk to the weaver tree','nature'],['Meet the driver','driver'],['How is the land shared?','land'],['Choose a drive','day']]],
  land:['Daniel','Maasai naturalist','My family has cattle. When I’m here with visitors we look for lions. When we take the herd out, we’re looking for signs of the very same lions.',
    [['What is a conservancy?','Here in the Mara, landowners can bring their parcels together. Tourism partners lease the land. Neighbours and the conservancy work out where cattle can graze.'],
     ['What do you notice first?','Grass. After rain you can see a green line growing across a valley. Where the cattle find fresh grazing, the zebra often do too.'],
     ['Where would we go?','I like the country north of the Talek. Look for where the broad grassland gives way to trees along a stream.'],
     ['Back to Daniel','naturalist'],['Explore the map','map']]],
  driver:['Naserian','Maasai driver','I’m Naserian. You can sit up front with me this evening. When the engine goes quiet, listen.',
    [['What changes at night?','We use a red filter on this drive. Let your eyes adjust. Watch the edge of the light, just beyond the ruts.'],
     ['Why stop so far back?','See that gap between the animals? There might be a calf coming through. I like to give the last one time to cross.'],
     ['Meet Daniel','naturalist'],['When did you learn these roads?','I knew some of the paths on foot before I ever learned to drive. The turn I remember best is still the one beside a crooked thorn tree.'],['Join the night drive','night']]],
  picnic:['Naserian','Maasai driver','Try putting the binoculars down for a moment. Pick out one animal and follow it with your eyes.',
    [['Share a cup of tea','tea'],['What bird is that?','Identify bird'],
     ['How do I follow one?','Choose a tree behind it. When you lift the glasses, start with the tree and lower your gaze.'],
     ['What should I listen for?','A clatter of hooves, then silence. Watch for a head coming up above the grass.'],
     ['Watch the herd','listen']]]
};
export function conversation({face,select,close,extra,photos=new Map()}){
  const box=$('conversation');
  function end(){
    if(box.hidden)return;
    box.hidden=true;document.body.removeAttribute('data-talking');cueLine();close();
  }
  function meet(id){
    const [name,role,hello,topics,sighting]=hosts[id]??extra(id);
    box.hidden=false;document.body.dataset.talking=id;
    $('speaker').textContent=name+'  /  '+role;$('reply').textContent=hello;
    $('questions').replaceChildren();face(id);cueLine(id,hello,sighting);
    for(const [q,a] of topics){
      const b=document.createElement('button');b.textContent=q;
      b.onclick=()=>{
        if(typeof a==='function'){end();a();return}
        if(Object.hasOwn(hosts,a))meet(a);
        else if(a==='nature'||a==='day'||a==='night'||a==='map'||a==='tea'||a==='Identify bird'){end();select(a)}
        else if(a==='listen')end();
        else {
          $('reply').textContent=a;cueLine(id,a);
          for(const choice of $('questions').children)choice.classList.toggle('asked',choice===b);
        }
      };
      $('questions').append(b);
    }
    const questions=$('questions');
    if(!document.body.hasAttribute('data-farewell'))photoQuestion(id,photos,()=>meet(id));
    // For a first conversation give the guest one invitation and one
    // question. Bring their own photo forward when they have one.
    // The walk back and the seat at the pool should stay within one tap.
    if(id==='escort'||id==='pool'){
      const invitation=[...questions.children].find(b=>['Walk with me','Good night','Collect a key','Sit by the pool'].includes(b.textContent));
      if(invitation)questions.prepend(invitation);
    }
    const photo=questions.querySelector('[data-share]');
    const firstReplies=[...questions.children].slice(0,2);
    const immediateReplay=firstReplies.some(b=>b.textContent.startsWith('Replay · '));
    if(photo&&questions.children.length>2&&!immediateReplay&&id!=='picnic'&&id!=='cab')questions.insertBefore(photo,questions.children[1]);
    if(questions.children.length>3&&!document.body.hasAttribute('data-farewell')&&!['maker','picnicHost'].includes(id)){
      const others=Array.from(questions.children).slice(2);
      const more=document.createElement('button');
      more.className='moreTopics';
      const list=expanded=>{
        for(const b of others)b.hidden=!expanded;
        more.textContent=expanded?'Fewer questions':'More questions';
        more.setAttribute('aria-expanded',String(expanded));
      };
      list(false);
      more.onclick=()=>{
        const next=more.getAttribute('aria-expanded')==='false';
        list(next);if(next)others[0].focus({preventScroll:true});
      };
      questions.append(more);
    }
    box.scrollTop=0;
  }
  // Reframe at the same position when the phone rotates while talking.
  window.addEventListener('resize',()=>{
    if(!box.hidden)face(document.body.dataset.talking);
  });
  $('endTalk').onclick=end;
  return {meet,end,get active(){return !box.hidden}};
}
