// Only the particular shot the visitor offers is discussed. A ranger's
// replay is identified as such, even when photographed from the same road.
import {cueLine} from './expression.js';

const subjects={
  'Cattle egret':[
    'Did you see it wait for the next footfall? There can be grasshoppers in that grass. The bird lets the elephant do the hard work.',
    'You caught the little white bird. I like to watch it get ahead of those huge feet and wait for the insects to jump.'],
  'Thomson’s gazelle':[
    'Watch the black tail. Even when the whole herd stays still, that little flick can give a gazelle away.',
    'I look past the legs of the zebra. These little gazelles can find fresh shoots in the short grass the big grazers leave behind.'],
  'Zebra':[
    'I’d start at the shoulder. See how the dark lines bend there? Try matching the stripes when two animals pass one another.',
    'When I lose one in the herd, I look for a fork in its stripes. You can sometimes pick it up again on the other side.'],
  'Giraffe':[
    'Put a finger just below the shoulder. Watch the two legs on that side when the giraffe walks. The hind foot comes through first.',
    'I like the slow sway of the neck. I follow it above the trees when the rest of the body disappears.'],
  'Wildebeest':[
    'See how the shoulders rise above the hips? Even from far away that line gives away a wildebeest.',
    'Single out the last animal you can see. I always leave space behind it. Another little group may still be coming.'],
  'Lion':[
    'Even when the lion is still, watch the ears. Then look in the same direction and see who else has noticed.',
    'I like to switch off a little further back. You can sit with a lion for a long time before anything changes.'],
  'Leopard':[
    'See those little rings of spots along her back? We call them rosettes. I first saw the pale tip of the tail.',
    'My eyes go to the tree first. If I see a tail under a branch I work my way up from there.'],
  'Elephant':[
    'Look right at the tip of the trunk. Two little projections can pinch together around a tuft of grass.',
    'Watch the ear as the elephant steps forward. Sometimes that little flap is all I can see through the leaves.'],
  'Spotted hyena':[
    'Follow the slope of the back, from those powerful shoulders to that short dark tail. Now look at the shape of the ears.',
    'I often hear one long before I see it. See those spots? I can sometimes recognise an individual by the pattern on the flank.'],
  'Hippo':[
    'Start with the top of the head. Eyes, ears and nostrils can all stay above the water while the body is hidden.',
    'I wait for the first call to finish. If you’re lucky, the answer gives away another hippo further along the bank.'],
  'Crocodile':[
    'Follow the line back from the eyes. See how little of a crocodile has to break the surface?',
    'I use a patch of reeds as a marker. If a ripple is moving against the current I look twice.'],
  'Weaver':[
    'I like to listen from inside the tent first. They’ll hop around the veranda until they hear your footsteps.',
    'You found our early visitors. You can sit and watch a dozen little things happen before we even reach the jeep.'],
  'Lilac-breasted roller':[
    'That small bird at the picnic tree is a hunter. Watch it watch the ground. Then see how quickly it drops.',
    'That’s the one from the picnic tree. When it opened its wings, did you catch the darker blue underneath?']
};
const reports={
  stand:'In Leah’s sequence one wildebeest turns back. Look at how the gap between it and the lioness closes. Now imagine being the driver.',
  gazelle:'Think back to the start of the replay. A whole group of gazelles lifted their heads before the first one jumped. Watch the zebra behind them on the next pass.',
  road:'I remember this entry in the log. There’s a long gap in the line and it looks safe to go. Watch what comes through next.',
  hunt:'In this replay the zebras look up before they run. Try it once more with your eyes on the herd instead of the lioness.',
  family:'This is the family in the evening replay. The young one takes more steps to cover the same stretch of ground.',
  cubs:'Look for the cub in this log entry. There’s a little greeting you can miss if you’re watching only the adult.',
  browse:'Right at the tip, did you see how that dark tongue went round the shoot? Watch the branch just after the giraffe lets go.',
  giraffe:'Follow a single foot through this replay. See how much ground the body covers before that foot lifts again?',
  pod:'This one is from Mara North. If you play it back, listen for two separate voices coming from the water.',
  spotted:'I saw the end of the tail drop. Then she lifted her head. You can catch that small change when you replay this sighting.',
  spar:'The others carry on grazing in this replay. That’s the part I like. Only two of them seem to care about the contest.'
};
const leads={
  stand:['Wildebeest','Lion'],hunt:['Zebra','Lion'],gazelle:['Thomson’s gazelle'],road:['Wildebeest'],
  family:['Elephant'],cubs:['Lion'],browse:['Giraffe'],giraffe:['Giraffe'],pod:['Hippo'],spotted:['Leopard'],spar:['Wildebeest']
};
export function sourceLabel(place,otherwise){
  if(place?.kind!=='report')return otherwise;
  return String(place.id).startsWith('my-')?'My drive':'Ranger’s log';
}

export function annotation(subject,where,position){
  const wildlife=subject.animal;
  const site=where?.trim()||'On safari';
  return {
    site:site.slice(0,84),activity:wildlife?.activity||'',
    alert:!!wildlife?.alarm,young:!!wildlife?.young,crossing:!!wildlife?.crossing,
    log:position?.kind==='report'?position.id:''
  };
}
export function discuss(name,shot,daniel){
  const h=shot.note;
  const replay=h?.log||shot.place?.kind==='report'&&shot.place.id;
  if(replay&&Object.hasOwn(leads,replay)&&leads[replay].includes(name))return reports[replay];
  if(h?.alert)return 'You caught the alarm call. I’d look where the ears and the nose are pointing. The animal has noticed something before us.';
  if(h?.crossing)return 'I’m glad you kept the river in this picture. The current, the slope and the crowd behind the first animal all matter here.';
  if(h?.activity==='browse')return 'You caught the giraffe feeding. The tongue curls round a shoot and the upper lip helps strip off the leaves.';
  if(h?.activity==='stot')return 'You caught it stotting! There’s a strip of daylight under all four hooves. I’m always a little late with my camera.';
  if(h?.activity==='spar')return 'Look where their horns meet. It’s a contest between bulls. I’d watch how the rest of the herd reacts.';
  if(h?.activity==='stand')return 'You caught that turn. One wildebeest held its ground. That changes everything for the lioness.';
  if(h?.activity==='whoop')return 'The head is down. That’s how a spotted hyena can stand to give that long whoop. Listen for a reply.';
  if(h?.activity==='flee')return 'That’s the burst of speed I meant. We stop the engine and leave the whole track open when the herd scatters.';
  if(h?.activity==='stalk')return 'Notice how low she’s carrying herself. Even a little grass can hide a lioness like that.';
  if(h?.activity==='pursuit')return 'You caught a lioness in pursuit. A few seconds later we might have driven right past without knowing she was there.';
  if(h?.young&&name==='Elephant')return 'You picked out the calf. Next time, compare its short steps with the long ones the adults take.';
  if(shot.place?.rain&&name!=='Lilac-breasted roller')return 'That was a wet drive. With the dust down, you can miss a whole group coming over a rise. I look for movement against the grass.';
  return subjects[name]?.[daniel?0:1]??'What did you notice first?';
}

function byTheFire(name,shot){
  if(shot.note?.crossing)return 'I can almost hear the hooves. Even from far off, that sound carries all the way across the water.';
  if(shot.note?.young&&name==='Elephant')return 'Look at the little one. The last calf I saw came through behind its mother, trying to pick up a stick.';
  const lines={
    'Cattle egret':'You spotted that tiny bird? I’ve seen a whole flock cross the road in the wake of a single elephant.',
    Elephant:'One evening I walked out with my torch and saw a branch moving on a perfectly still night. An elephant was feeding on the other side of the hedge.',
    Giraffe:'I always look too low at first. Once, by the side of the road, I looked up and there were two faces looking down at me.',
    Lion:'Sometimes I hear one roar in the valley and have to wait a full minute for an answer. That’s a long minute in the dark.',
    Zebra:'Have you heard them call? The first time I did, I looked around for a dog.',
    Wildebeest:'I love that soft grunting. After a few nights with a herd nearby, I miss it when they’ve moved on.',
    Weaver:'They wake me up just as I’m getting to bed. You can probably guess which tree is beside my window.'
  };
  return lines[name]??'Imagine coming back to this picture a year from now. What do you think you’ll hear first?';
}

export function photoQuestion(id,photos,back){
  if(!['naturalist','driver','picnic','cab','birdwalk','picnicHost','escort'].includes(id)||!photos.size)return;
  const reply=document.getElementById('reply'),questions=document.getElementById('questions');
  const box=document.getElementById('conversation');
  const pairs=[...photos].reverse();
  const show=document.createElement('button');
  show.dataset.share='';
  show.textContent=photos.size===1?'Show my photo':'Show my photos';
  show.onclick=()=>browse(0);
  questions.append(show);
  function browse(i){
    const [name,shot]=pairs[i];
    const line=id==='escort'?byTheFire(name,shot):id==='birdwalk'&&name==='Weaver'?'His feet do half the work. If you have time, watch him tuck a blade of grass into the side of the nest.':discuss(name,shot,id==='naturalist'||id==='birdwalk'||id==='picnicHost');
    const photo=document.createElement('figure');photo.id='sharedShot';
    const img=new Image();img.src=shot.url;img.alt=name;
    const caption=document.createElement('figcaption');
    const site=shot.note?.site;
    caption.textContent=[name,sourceLabel(shot.place,site)].filter(Boolean).join('  ·  ');
    photo.append(img,caption);
    reply.replaceChildren(photo,document.createTextNode(line));
    questions.replaceChildren();cueLine(id,line);
    const button=(label,act)=>{
      const b=document.createElement('button');b.textContent=label;b.onclick=act;questions.append(b);
    };
    if(pairs.length>1)button('Next photo · '+(i+1)+' / '+pairs.length,()=>browse((i+1)%pairs.length));
    button('Put photos away',back);
    box.scrollTop=0;
  }
}
