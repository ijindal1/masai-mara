import {riverLinesFor} from './crossing-view.js';
import {noticeThroughGlass,throughLensQuestion} from './field-glasses.js';
import {explainCall} from './warnings.js';
import {weather} from './conditions.js';
import {callType,otherDrivers} from './dispatch.js';
import {guideSearch,localClue,speciesInfo} from './guide-search.js';
import {activityNote} from './day.js';
import {describe,callBearing,noteDirection} from './signals.js';
import './company.css';

// These characters and their conversations are fiction. Positions follow
// the staff rigs in cast.js. Stay where the visitor actually stopped.
const staff=[
  ['desk','Grace',3,-13.014,3.4,1.59],
  ['drinks','Faith',1.61,-9.18,2.85,1.60],
  ['welcome','Kamau',-1.47,-7.43,3.16,1.66],
  ['dining','Joseph',-28.4,-62.25,3.9,1.61],
  ['pool','Zawadi',-29.95,-40.48,7.1,1.56],
  ['naturalist','Daniel',-4.21,-4.18,2.9,1.61],
  ['driver','Naserian',3.92,-3.61,3.2,1.60]
];
export function atCamp(w){
  const g=w.escort;
  if(w.dusk&&g&&!(g.route==='desk'&&Math.hypot(w.x-1.06,w.z+12.57)<2.55)&&Math.hypot(w.x-g.x,w.z-g.z)<(w.moment==='fireside'?6.8:6))return {id:'escort',name:'Peter',x:g.x,z:g.z,height:1.62};
  const n=w.nature;
  if(n?.ready&&n.phase==='out'&&Math.hypot(w.x-n.x,w.z-n.z)<4)return {id:'birdwalk',name:'Daniel',x:n.x,z:n.z,height:1.61};
  let closest;
  for(const [id,name,x,z,r,height] of staff){
    if(n&&id==='naturalist')continue;
    if(w.night&&(id==='naturalist'||id==='driver'||id==='pool'))continue;
    const d=Math.hypot(w.x-x,w.z-z);
    if(d<r&&(!closest||d<closest.d))closest={id,name,x,z,d,height};
  }
  return closest;
}
export function person(id,w){
  if(id==='birdwalk'&&w.nature)return {...w.nature,height:1.61,name:'Daniel'};
  if(id==='escort'&&w.escort)return {...w.escort,height:1.62,name:'Peter'};
  const p=staff.find(q=>q[0]===id);
  return p&&{name:p[1],x:p[2],z:p[3],height:p[5]};
}
// Choose the subject once for both the question and the opening line.
// A recent observation counts only while its subject is still in view.
export function cabTopic(ctx,observed,key){
  if(observed)return {label:throughLensQuestion(observed),kind:'observed'};
  const search=guideSearch(ctx),real=ctx.field?.interest;
  const specific=search?.request.requested;
  const missing=search&&!search.match&&(specific||!real?.urgent);
  const interest=missing&&real?.a.kind===search.request.kind?null:
    !specific&&real?.urgent?real:search?.match??real;
  const requested=search&&(specific||interest===search.match&&search.match);
  const topic={search,missing,interest};
  if(requested)return {...topic,label:'About '+search.request.plural};
  if(ctx.nearStay?.id==='sarova'&&!ctx.farewell)return {label:key?'Where do we get out?':'Where do we check in?',kind:'camp'};
  if(ctx.heard)return {...topic,label:'What was that call?',kind:'call'};
  if(ctx.whoop)return {...topic,label:'What made that sound?',kind:'whoop'};
  if(ctx.hazard<28)return {...topic,label:'Is the road clear?',kind:'stop'};
  return {...topic,label:interest?'What can you see?':'Where should I look?'};
}
export function say(id,{ctx,w,key,outing,resume,stay,passenger,look,stars,meet,record,report,radio,observed,revisit,river,watchRiver}){
  const walk=dest=>()=>w.go(dest);
  const stop=()=>{};
  const visit=dest=>()=>outing(dest);
  const guide=()=>meet('naturalist');
  const name=key?'Tent 17':'your tent';
  const host={
    welcome:['Kamau','Camp host',key?'Welcome back. Did you have a good drive?':'Karibu. Leave the bags with us. You’ll walk the rest of the way.',
      [['Where is reception?',walk('desk')],['Tell me about camp','The path divides behind the lodge. Left for a swim or lunch. Straight on for the fire. After dark, Peter will walk with you.'],['Meet the guides',guide],['Thank you',stop]]],
    drinks:['Faith','Guest services','Long drive? Here, try some cold passion fruit juice.',
      [['Yes, please',()=>record('welcome')],['Is there shade outside?','Try the chairs beside the pool. Keep an eye on the branches above you. The birds can be quite bold.'],['On to reception',walk('desk')]]],
    desk:['Grace','Reception',key?'There you are. Can I arrange something for you before supper?':'Welcome to Sarova. I have a key here for Tent 17. What would you like to do first?',
      [key?['Show me the way to my tent',walk('door')]:['Take key 17',()=>w.register()],
       ['When can we fly?','We leave early, while the grass is still damp. Sleep in your tent tonight and we’ll wake you before sunrise.'],
       ['How do we get back after dark?','Ask Peter beside the fire. He’ll bring a torch and wait by your stairs until you’re inside.'],
       ['Can I go for a nature walk?',visit('nature')],['Walk to lunch',walk('isokon')],['Plan my stay',stay],...(key?[['Could Naserian take me back to the gate?',visit('leaving')]]:[])]],
    pool:['Zawadi','Pool terrace','All quiet over here. The dining room is just beyond the trees.',
      [['What’s that sound?','The water runs over the far edge. Stay a moment. Once you get used to it you can pick the birds out behind it.'],
       ['Sit by the pool',()=>record('pool')],['Walk to lunch',walk('isokon')]]],
    dining:['Joseph','Isokon Restaurant','We have a table near the open side. You can watch the garden as you eat.',
      [['Sit for lunch',()=>record('lunch')],['Can we take lunch outside?','We can pack a basket and a flask. Naserian will take you to the picnic tree.'],
       ['Take a picnic',visit('picnic')],['Go back to the pool',walk('pool')]]],
    birdwalk:['Daniel','Maasai naturalist','That’s a vitelline masked weaver. Watch the end of his beak. He can thread a strip of grass while he’s hanging on with his feet.',
      [['Let me see',()=>w.findWeaver()],
       ['Which nest is new?','The green one. Look at the paler one beside it. Those old strips have dried in the sun.'],
       ['Does the pair build it together?','He does the weaving. The female will make her own inspection before she settles in.'],
       ['What do you listen for?','There’s a chatter here that I know even from inside the lodge. On the plains I listen for silences too. A bird that stops singing can make me look up.'],
       ['Back to reception',walk('desk')],['Stay awhile',stop]]],
    escort:['Peter','Night guard',w.moment==='fireside'?'When I first came here, I’d sit by this fire and try to name every sound. I still get the odd one wrong.':w.moment==='quiet'&&w.whoop?'That rising whoop is a spotted hyena. Hear the little break before it calls again?':w.escort?.route==='desk'&&w.escort?.phase==='arrived'?'Go ahead. I’ll wait here for you.':w.escort?.phase==='arrived'?'Here we are. I’ll keep the light on the steps until you’re in.':'Ready for the walk back to '+name+'? Stay with me. If you stop, I’ll wait.',
      [...(w.whoop&&w.moment!=='quiet'?[['What was that whoop?','A spotted hyena, out beyond the paths. One long call can carry a long way. Wait for the little break and the next call.']]:[]),
       ['What do you listen for?','The ground tells you quite a bit. A branch cracking overhead, something heavy moving behind a hedge. I stop and listen before we go on.'],
       ...(w.moment==='fireside'?[['Which one fooled you?', 'I was sure there was a big cat behind the kitchen. Then the cook came round the corner, dragging a chair.']]:[['Could we listen for a moment?',()=>record('quiet')]]),
       ...(w.night&&!weather.rain&&w.escort?.approach?[['What’s above us tonight?',stars]]:[]),
       w.escort?.route==='desk'&&w.escort?.phase==='arrived'?(key?['Walk to my tent',()=>w.follow()]:['Talk to Grace',stop]):w.escort?.phase==='arrived'?['Good night',stop]:key?['Walk with me',()=>w.follow()]:['Collect a key',walk('desk')]]]
  };
  if(host[id])return host[id];
  if(id==='ranger')return ['Ranger Leah','Sekenani Gate','Welcome to the Mara. You’re on the road to Sarova. An animal can step across before you’ve even left the gate.',
    [['What if a herd is crossing?','Stop well back. Leave both verges open and wait for the last animal. Sometimes another group comes out just when you think it’s clear.'],
     ['How do you help on a busy day?','We keep the track open and ask drivers to take turns. A line of jeeps can close off the very route the herd is trying to use.'],
     ['Where does the migration come from?','From the Serengeti to the south. The herds follow grazing. Some gather for hours along a river and then simply turn away.'],
     ['Continue to camp',resume]]];
  if(id==='radio'){
    const field=ctx.field?.interest;
    const type=callType(ctx);
    const actions=[];
    if(type)actions.push([type==='crossing'?'Report the crossing':type==='hunt'?'Give the hunt space':'Tell drivers we’ve stopped',radio]);
    actions.push(['Any other jeeps nearby?',otherDrivers(ctx)]);
    return ['Ranger Leah','Field radio',field?.urgent?'I hear you. Keep the route clear. Tell me what you can see.':'Go ahead. How’s the track where you are?',
      [...actions,[field?.urgent?'There’s movement ahead':'What should we watch for?',field?.key==='crossing'?'Stay where you are and leave room on both sides. You can report the crossing so other drivers know before they reach it.':
        ctx.conditions?.wet?'Ruts are filling with water. Slow down before the bend. If a track is blocked, turn back.':
        'Watch how the animals stand. If a whole line has stopped feeding, give them space and wait.'],
       ['What happens after dark?','We leave the reserve to the animals. For a night outing, Naserian guides in a designated area of Mara North.'],
       ['Any recent reports?',report],['Back to Naserian',()=>meet('cab')]]];
  }
  if(id==='cab'){
    const wheel=[ctx.passenger?'I’ll take the wheel':'Would you drive?',passenger];
    const radioCall=['Call the ranger',()=>meet('radio')];
    if(river){
      const [,line,follow,answer]=riverLinesFor(river);
      return ['Naserian','Maasai driver',line,[
        [river.label,watchRiver],[follow,answer],wheel,radioCall,['Watch quietly',stop]
      ]];
    }
    const {search,interest,missing,kind}=cabTopic(ctx,observed,key);
    if(kind==='camp'&&key)return ['Naserian','Maasai driver','I’ll leave you at the entrance. From reception, you can walk back to your tent.',[
      ['Where can I find Peter?','Look near reception or by the fire. After dark he’ll walk back with you.'],
      ['What’s on at camp?',stay],wheel,radioCall
    ]];
    if(kind==='camp')return ['Naserian','Maasai driver','We leave the jeep at the entrance. Follow the path to reception. Grace will have your key.',[
      ['And my bags?','Kamau can take them from the jeep. You can walk to your tent once you have the key.'],
      ['What about after dark?','Ask Peter to walk with you. He’ll meet you at reception or by the fire.'],
      wheel,radioCall
    ]];
    const call=ctx.heard&&explainCall(ctx.heard,ctx.creatures);
    const whoop=ctx.whoop&&'That’s a spotted hyena. Listen '+callBearing(ctx)+'. A whoop like that carries a long way.';
    const waiting=ctx.field?.lightsOut?'A cat is hunting nearby. Any light could give her away. Let’s stay still.':
      'There’s an animal close to the track. Let’s leave room for it to get clear.';
    const what=kind==='call'?call:kind==='whoop'?whoop:kind==='stop'?waiting:
      observed?noticeThroughGlass(observed):missing?
      'I can’t see any '+search.request.plural+' from here yet. '+(interest?describe(interest):localClue(search.request)):
      interest?describe(interest):activityNote(ctx.conditions);
    const topics=[];
    if(observed)topics.push(['Keep watching the '+observed.species.toLowerCase(),()=>revisit(observed)]);
    else if(interest){
      const other=missing&&speciesInfo(interest.a.kind);
      topics.push([other?'See the '+other.key:'Show me where',()=>look(interest)]);
    }
    if(!observed&&missing&&search.request.replay){
      const [title,id]=search.request.replay;
      topics.push(['Replay · '+title,()=>outing('report-'+id)]);
    }
    if(call&&kind!=='call')topics.push(['What was that call?',call]);
    if((ctx.guidedNight||ctx.skyWatch)&&!weather.rain)topics.push(['What’s above us tonight?',stars]);
    if(whoop&&kind!=='whoop')topics.push(['What made that whoop?',whoop]);
    if(!ctx.guidedNight&&!ctx.skyWatch)topics.push(wheel);
    const print=ctx.spoor;
    if(print)topics.push(['Whose tracks are those?',()=>look({print})]);
    if(kind!=='stop'&&(ctx.hazard<28||ctx.field?.lightsOut))topics.push(['Is the road clear?',waiting]);
    topics.push(radioCall,['Watch quietly',stop]);
    return ['Naserian','Maasai driver',what,topics,!kind&&interest?()=>noteDirection(interest,ctx):null];
  }
  throw Error('Unknown speaker '+id);
}
