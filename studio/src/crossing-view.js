import {relative,lineOfSight,aimAt} from './signals.js';

// The marked stop is a good place to wait. Leaving it does not mean a
// crossing has disappeared. Read the same, already simulated group for
// the camera, guide and button, including when it is behind the jeep.
const cache=new WeakMap();
export function crossingView(ctx){
  const w=ctx?.passage;
  if(!w||ctx.guidedNight||ctx.skyWatch||ctx.log||ctx.visit||ctx.conditions?.green||ctx.conditions?.afterDark)return null;
  if(cache.has(w))return cache.get(w);
  const view=findView(ctx,w);
  cache.set(w,view);
  return view;
}
function findView(ctx,w){
  const {r}=w,car=ctx.driver;
  const idle=w.view&&!w.group&&Number.isFinite(w.next)?{phase:'quiet',w}:null;
  if(!w.group||Math.hypot(car.x-r.x,car.z-r.z)>218)return idle;
  // Aim into the middle of the stream while it is occupied. On land
  // favour a leader near the water rather than a stray behind the car.
  const choices=[];
  let nearWater=false;
  for(const a of ctx.creatures){
    if(!a.passage||a.group!==w.group||a.range>208)continue;
    const distance=Math.hypot(a.x-r.x,a.z-r.z);
    if(distance>r.width+72)continue;
    const priority=a.inRiver?0:a.crossing?1:2;
    const score=priority*1000+distance+(a.id===w.leader&&w.gathered?-180:0);
    choices.push({a,score});
    if(a.inRiver)nearWater=true;
  }
  choices.sort((a,b)=>a.score-b.score);
  let animal;
  // Probe a handful of different sightlines, including the banks if
  // the water is hidden by the bend. Check foliage as well as terrain.
  for(let i=0;i<choices.length;i+=i<3?1:Math.max(1,Math.floor(choices.length/9))){
    const {a}=choices[i];
    if(lineOfSight(ctx,car,a,true)){animal=a;break}
  }
  if(!animal)return idle;
  const a=animal;
  const phase=a.inRiver?'swim':a.shore>.5?w.over?'past':'out':
    nearWater?'bank':a.crossing?'edge':a.speed<.16?'waiting':'approach';
  const bank=(car.x-r.x)*r.nx+(car.z-r.z)*r.nz;
  return {phase,w,animal:a,position:relative(car,a),aim:aimAt(ctx,a),bank};
}

export function crossingAction(view,yaw,pitch,moving,aspect){
  if(!view)return null;
  const {aim,w,phase,position}=view;
  if(moving)return aim?{kind:'turn',label:'Stop for the herd'}:null;
  if(!aim)return {kind:'wait',label:w.next<8?'Watch the crossing':'Wait for the herd'};
  const wide=Math.min(.65,Math.atan(.445*aspect));
  const angle=Math.atan2(Math.sin(aim.yaw-yaw),Math.cos(aim.yaw-yaw));
  if(Math.abs(angle)>wide||Math.abs(aim.pitch-pitch)>.35){
    const side=angle>0?'right':'left';
    const direction=Math.abs(angle)<.19?(pitch>aim.pitch?'Look down a little':'Look up a little'):
      Math.abs(angle)>1.98?'Look back over your '+side+' shoulder':'Look to your '+side;
    return {kind:'turn',direction,label:position.front<0?'Look back at the herd':'Face the herd'};
  }
  return {kind:'watch',label:w.passing&&phase!=='past'?'Watch the crossing':'Watch the herd'};
}

const riverLines={
  quiet:['Why wait here?','See the worn strip down to the water? That’s where the wildebeest come through. The bank is quiet just now.',
    'What should I watch for?','Start at the top of the bank. Look for a line of dark backs between the trees.'],
  approach:['Where are they going?','Those wildebeest are coming down to the Mara. Watch the ones at the front as they reach the edge.',
    'Will they go straight in?','They may turn back. Sometimes they bunch up at the water for a long time before one steps in.'],
  waiting:['Why are they waiting?','Look at the drop to the water. One wildebeest edges forward, then the whole line waits to see what it does.',
    'Which one goes first?','Watch the noses nearest the edge. The one that takes the first step can be quite hard to pick out.'],
  edge:['What happens now?','There, right at the lip of the bank. Keep your eye on that first wildebeest as it takes the drop.',
    'Will the others follow?','Watch the gap behind it. Once a few get into the water the rest can come down in a rush.'],
  swim:['How do they cross?','Watch the wildebeest in the water. See how they hold their noses up? You can follow a single pair of horns all the way across.',
    'Where do they get out?','On {bank}. Look for the first pair of shoulders to rise out of the water.'],
  out:['Where do they go next?','The wildebeest are climbing out. Look at the dark wet coats as they pick up speed on dry ground.',
    'Why keep moving?','They need room to climb out. Each one that clears the bank leaves a little space for the next.'],
  bank:['Where’s the crossing?','We can see the wildebeest on the bank from here. Follow that line of backs down towards the river.',
    'What should I watch for?','Look for splashes below the herd. Sometimes the bank hides the swimmers from this angle.'],
  past:['Did we miss it?','The last of this group are moving away from the river. You can still follow them up the bank.',
    'Will more come?','There can be a long gap between groups. We can wait at the crossing or keep going.']
};
export function riverLinesFor(offer){
  const {phase}=offer.view,lines=riverLines[phase];
  if(!offer.direction){
    if(phase!=='swim')return lines;
    const bank=offer.view.bank>0?'this side of the river':'the far side of the river';
    return [lines[0],lines[1],lines[2],lines[3].replace('{bank}',bank)];
  }
  const clue=phase==='swim'?'Follow the line of dark heads in the water.':
    phase==='out'||phase==='past'?'You’ll see the wet coats as they move away from the water.':
    'The wildebeest are bunched up along the riverbank.';
  return ['Where’s the herd?',offer.direction+'. '+clue,lines[0],lines[1]];
}
export function riverArrival(ctx){
  const phase=crossingView(ctx)?.phase;
  if(!phase)return '';
  if(phase==='quiet')return 'See the tracks on that bank? We can wait here for the herd.';
  if(phase==='swim')return 'There they are, already in the water. Follow the line of horns across the river.';
  if(phase==='out'||phase==='past')return 'Look just above the water. The wildebeest are on their way up the bank.';
  return 'Wildebeest by the water. Keep your eye on the ones nearest the edge.';
}
