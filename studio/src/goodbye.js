// Optional last drive. A guest can leave at any point in the visit.
// No scores, resets or unlocks. Suggestions grow from this browser's stay.
import {loop} from './beads.js';
export const returnTrips=[
  ['lastMiles','Short ride','Join the last stretch','Ride the last bend with Naserian. Watch the gate appear through the same trees you saw on the way in.'],
  ['fullRoad','2.5 km','Leave from reception','Take the road all the way back from Sarova. Stop for a photograph or skip a stretch whenever you like.']
];
export function stories(stay,photos){
  const answers=[];
  const add=(name,line,note)=>answers.push({name,line,note});
  if(stay.has('talek')&&loop().length)add('The afternoon with Sian','I’ll tell Sian you’re thinking of her. Every time we passed a bump on this road, I could hear those beads against the dash.',
    'The sound of beads against the dashboard on the way back to Sekenani.');
  if(stay.has('air'))add('The first few metres in the air','The burner stops and it takes a second to realise you’re still rising. I always look down for the shadow.',
    'First light over the Mara. The burner fell silent. We were still rising.');
  if(stay.has('slept'))add('The walk with Peter','I like how he waits at the steps. It goes very quiet when the light from his torch disappears round that bend.',
    'I watched Peter’s light disappear around the bend outside Tent 17.');
  if(stay.has('picnic'))add('Sitting under the tree','That’s my favourite place for tea. You can sit there long enough for the animals to forget you’re watching.',
    'We stopped under the acacia and let the afternoon come to us.');
  if(stay.has('figs'))add('Lunch under the figs',stay.has('groupPhoto')?'Let me see the picture. Daniel’s put his tea down for once! I’ll have to show him this one.':'We sat there until the shade moved right off our table. Daniel always brings enough to feed an extra jeep.',
    'Under the figs in the Mara Triangle, there was a place for me at the table.');
  if(stay.has('river'))add('Waiting on the riverbank','You never know which one will make a move. Sometimes even the light changes before they do.',
    'On the bank of the Mara, watching and waiting for the first step.');
  const seen=Array.from(photos.keys()).at(-1);
  if(seen)add('My '+seen.toLowerCase()+' photograph','Keep that one. A year from now you’ll see things in the grass that you didn’t notice when you took it.',
    'Through the viewfinder, a moment with the '+seen.toLowerCase()+'. I can still hear the sounds around us.');
  if(answers.length<3&&stay.has('nature'))add('The weaver’s nest','Daniel will go back to that branch tomorrow. There’ll be a few more loops of grass by then.',
    'A nest growing one blade of grass at a time.');
  if(answers.length<3)add('The open grassland','All that space, and then it’s the smallest movement that catches your eye. I love that too.',
    'I remember trying to take in the whole plain at once.');
  return answers;
}

// Only suggest memories that the visitor actually collected. Their own
// caption always has a way in and an existing line is never overwritten.
export function farewell(trip,stay,photos,{write,listen,again,note}){
  const words=note.trim();
  const answers=stories(stay,photos);
  const picked=answers.find(s=>s.name===trip.choice);
  const parts=['Naserian','Sekenani Gate'];
  const choose=item=>[item.name,()=>again(item.name)];
  const own=()=>write('',true);
  const ownLine=words?'“'+(words.length>55?words.slice(0,52).trim()+'…':words)+'”':'Write my own line';
  if(trip.choice==='own'||picked){
    const comment=picked?.line||(words?'Keep those words. When you come back to them, see what else you remember.':'Take your time. The gate can wait.');
    return [...parts,comment,[
      [trip.read?'Look at my page':'Make my journal page',()=>write(picked?.note||'',false,comment)],
      ['Leave the engine off',()=>listen(picked?.note||'',comment)],
      ['Another memory',()=>again(null)]
    ]];
  }
  // Begin with a human encounter and the most recent animal when possible.
  const favourites=[answers.find(s=>s.name==='The walk with Peter'),answers.find(s=>s.name==='The afternoon with Sian'),
    answers.find(s=>s.name.endsWith('photograph')),...answers];
  const ordered=[...new Set(favourites.filter(Boolean))];
  if(Number.isInteger(trip.page)&&trip.page>0){
    const first=2+(trip.page-1)*3;
    return [...parts,'What else stayed with you?',[
      ...ordered.slice(first,first+3).map(choose),
      ...(first+3<ordered.length?[['More memories',()=>again(null,trip.page+1)]]:[]),
      ['Back',()=>again(null)]
    ]];
  }
  return [...parts,'Here we are, back at the gate. When someone asks about the Mara, what will you tell them first?',[
    [ownLine,words?()=>again('own'):own],
    ...ordered.slice(0,2).map(choose),
    ...(ordered.length>2?[['More memories',()=>again(null,1)]]:[])
  ]];
}
