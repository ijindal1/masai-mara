import {CAMP,journey,timeAt} from './route.js';
import {km} from './reserve.js';

// On the short arrival, keep one continuous shot through the checkpoint.
// A second stretch of real road varies between visits. It can be stopped,
// photographed, driven from, saved, or extended into the full journey.
export const HERD_APPROACH=654;
const bends=[HERD_APPROACH,1019,1321,1581,1941,2211];
export function nextBend(seed,clock){
  return bends[Math.abs((seed|0)+Math.floor(clock/180))%bends.length];
}
export function partway(metres){
  // Include the earlier edit point so existing saves keep their place.
  const bend=[...bends,1692].filter(start=>start<=metres+.05).sort((a,b)=>b-a)[0];
  const cut=metres>=CAMP-25.05?2:metres<50?0:1;
  return {cut,bend:bend??metres};
}
export const endOfBend=station=>journey(timeAt(station)+6.75).metres;
const directions={
  Zebra:'Start with the dark line of its mane. It’s easier to keep in sight than the stripes when the grass is high.',
  Giraffe:'Find the ears above the grass. When it starts walking, follow the two legs nearest us.',
  Wildebeest:'See the beard? Now let your eyes travel down the line. There may be more in the grass.'
};

export function ridingWith({m,views,watch,wheel,drive,short,stay,collect,preferred}){
  const remaining=CAMP-m;
  const camp=remaining<54;
  const find=views();
  const picked=find.find(q=>q.object===preferred);
  const here=camp?null:picked||find[0],side=b=>b.yaw<0?'left':'right';
  const hello=camp?'I’ll park here. Kamau will take the bags. Walk up to reception and ask Grace for your key.':
    here?'Look '+(Math.abs(here.yaw)<.13?'ahead':'to your '+side(here))+'. '+directions[here.species]:
    remaining>2320?'Let your eyes settle on the grass. Watch for the bit that moves against the wind.':
    'When you go quiet you start hearing things on both sides of the road. I’ll switch off here for a minute.';
  const choices=[];
  if(here)choices.push([picked?'About this '+picked.species.toLowerCase():'Show me where',()=>watch(here,!!picked)]);
  const other=here&&find.find(q=>q.species!==here.species&&side(q)!==side(here));
  if(camp)choices.push(['What happens at camp?',stay]);
  choices.push(['Continue to camp',collect]);
  if(other)choices.push(['And on the '+side(other)+'?',()=>watch(other)]);
  if(!camp)choices.push(['How far to camp?',km(remaining)+' on this road. At the entrance we’ll leave the jeep. If you hear something outside your tent tonight, wait for Peter.']);
  if(!camp&&m>8)choices.push(['I’ll take the wheel',wheel]);
  if(short&&!camp)choices.push(['Let’s drive the whole way',drive]);
  choices.push(['Stay here a minute',()=>{}]);
  return ['Naserian','Maasai driver',hello,choices,here&&!camp?()=>views().find(q=>q.object===here.object):null];
}
