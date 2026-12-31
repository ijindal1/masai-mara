// A search describes a habitat. The guide inspects the local simulation
// separately when asked. Neither step spawns or moves an animal.
import {branches} from './leopard.js';
import {road} from './roam.js';
import takes from './radio-takes.json' with {type:'json'};
import {relative,lineOfSight} from './signals.js';
import {searchPlaces} from './lodge-key.js';

const entries={
 elephant:['Elephant','elephants',[2,4,9,8],['Elephants and calf','family'],'Look for a grey back above the grass.'],
 lion:['Lion','lions',[7,10],['Lioness and cub','cubs'],'Look along the shady edges of the plain.'],
 giraffe:['Giraffe','giraffes',[6,7,11,14],['Giraffes at dusk','giraffe'],'Watch for a head moving above the acacias.'],
 wildebeest:['Wildebeest','wildebeest',[3,13,0,7],['Wildebeest sparring','spar'],'A line of dust can give a moving herd away.'],
 hippo:['Hippo','hippos',[0,5,8,9],['Hippos at the bend','pod'],'Look for ears breaking the surface.'],
 zebra:['Zebra','zebras',[4,9,7],['Zebra and foal','stripes'],'Look for stripes moving through the grass.'],
 leopard:['Leopard','leopards',[5,9,0,8],['Leopard in the branches','spotted'],'Check the low branches of the trees.'],
 gazelle:['Thomson’s gazelle','gazelles',[3,13,14],['A leaping gazelle','gazelle'],'Look for a pale rump above the grass.'],
 hyena:['Spotted hyena','hyenas',[11],['Spotted hyena','whoop'],'Look for rounded ears and high shoulders.'],
 crocodile:['Crocodile','crocodiles',[0],['Crocodile in the current','reeds'],'Look for a pair of eyes near the bank.']
};
export const fieldGuide=Object.entries(entries).map(([key,[kind,plural,ids,replay,clue]])=>
 ({key,kind,plural,label:plural[0].toUpperCase()+plural.slice(1),ids:ids.map(n=>'wild'+n),replay,clue}));
const byKind=new Map(fieldGuide.map(subject=>[subject.kind,subject]));
export const speciesInfo=kind=>byKind.get(kind);
const aliases=new Map();
for(const item of fieldGuide)for(const word of [item.key,item.kind.toLowerCase(),item.plural])aliases.set(word,item);
for(const [key,words] of Object.entries({
 wildebeest:['migration','the great migration','great migration','gnus','wildebeests','herd'],
 lion:['male lion','maned lion','lioness','lionesses','cub','cubs','lion cub','lion cubs','pride','lioness and cub'],
 elephant:['calf','calves','elephant calf','baby elephant','baby elephants'],
 hyena:['spotted hyenas','hyaena','hyaenas'],zebra:['foal','zebra foal'],
 hippo:['hippopotamus','hippopotamuses','hippopotami'],
 crocodile:['croc','crocs','nile crocodile','nile crocodiles'],
 gazelle:['thomson gazelle','thomson gazelles','thomsons gazelles']
}))for(const word of words)aliases.set(word,aliases.get(key));
export function lookup(query){
 const stem=query.trim().toLowerCase().replace(/^thomson[’']s /,'');
 return aliases.get(stem);
}
// These two territories are close to the named landmark but use different
// stretches of road. Only use the road location. The current time, weather,
// population and behaviour always come from the live reserve.
export function lookout(place,subject){
 const stop=subject?.key==='leopard'?takes.spotted:subject?.key==='hyena'?takes.whoop:null;
 if(subject?.key==='leopard'&&place.id!==stop?.place){
   // Surveyed trees in the game have fixed road approaches. Look near a
   // second stretch of the river without transplanting the Talek cat.
   const tree=branches[{wild9:40,wild0:21,wild8:36}[place.id]];
   if(tree){
     const p=road(tree.x,tree.z,95);
     if(p&&p.d<80)return {...place,x:p.x,z:p.z,angle:p.angle};
   }
 }
 if(!stop||stop.place!==place.id)return place;
 const {x,z,angle}=stop;
 return {...place,x,z,angle};
}
export function fieldStops(places,subject){
 return subject.ids.map(id=>places.find(p=>p.id===id)).filter(Boolean).map(p=>lookout(p,subject));
}
export function findOnMap(places,query){
 const animal=lookup(query);
 if(!animal)return searchPlaces(places,query,false);
 const matches=fieldStops(places,animal);
 // An exact animal name is a stronger match than the name of a lodge.
 const others=searchPlaces(places,animal.kind,false).filter(p=>!animal.ids.includes(p.id));
 return [...matches,...others];
}
export function soughtAt(place,query){
 const animal=lookup(query);
 if(!animal?.ids.includes(place.id))return null;
 if(animal.key==='lion'&&/^(?:(?:male|maned) )?lions?$/i.test(query.trim()))return {...animal,replay:['Male lion','lion']};
 return animal;
}
export function fieldRequest(place,query=''){
 if(place.panorama)return {at:place.name,placeId:place.id,x:place.x,z:place.z,panorama:true,
   plural:'the valley',clue:'Look down the slope. See how far the plains stretch beyond the trees?'};
 const selected=soughtAt(place,query),subject=selected??byKind.get(place.species);
 return subject&&{...subject,requested:!!selected,at:place.name,placeId:place.id,x:place.x,z:place.z,marsh:place.id==='wild2'};
}
export function localClue(request){
 return request.marsh&&request.kind==='Elephant'?'Watch the reeds for a grey back or a flicking ear.':request.clue;
}
// A low cat facing away disappears into the grass, even with an
// unobstructed sightline. Favour a front or profile view when possible.
export function lionBearingCost(eye,a){
 if(a.kind!=='Lion')return 0;
 const x=a.x-eye.x,z=a.z-eye.z;
 const away=(Math.cos(a.angle)*x-Math.sin(a.angle)*z)/Math.max(.01,Math.hypot(x,z));
 return 32*Math.max(0,away-.04);
}
export function guideSearch(ctx){
 if(!ctx.studyArrival||!ctx.guideRequest||ctx.skyWatch||ctx.guidedNight)return;
 const request=ctx.guideRequest;
 if(request.panorama)return;
 // A stopped driver may take the wheel and continue along the track.
 // A selection at a previous bend must not follow them across the reserve.
 if(Math.hypot(ctx.driver.x-request.x,ctx.driver.z-request.z)>150)return;
 let match;
 for(const a of ctx.creatures){
   if(a.kind!==request.kind||a.submerge>.32||a.dive>.06)continue;
   // The crocodile is a swimmer even at the surface. Only a dive hides its eyes.
   if(a.submerged&&a.kind!=='Crocodile')continue;
   const q=relative(ctx.driver,a);
   if(q.range> (ctx.conditions?.wet?85:132)||q.range<1.1||Math.abs(q.bearing)>2.58)continue;
   // Prefer the individual Naserian pointed out while it is in the
   // opening. A fully obscured animal never counts as a sighting.
   const same=request.subjectId!=null&&request.subjectId===a.id;
   const angle=request.atWheel?-q.bearing:q.bearing;
   const pillar=angle>-.94&&angle<-.36||angle>.77;
   const score=q.range+lionBearingCost(ctx.driver,a)+Math.abs(q.bearing)*6+(pillar?44:0)-(a.young&&request.requested?9:0)-(same?27:0);
   if((match&&match.score<score)||!lineOfSight(ctx,ctx.driver,a,true))continue;
   const side=q.right>0?'right':'left';
   const where=q.front<-.24*q.range?'behind us on the '+side:Math.abs(q.right)<.23*q.range?'straight ahead':'on the '+side;
   const known=ctx.field?.interest;
   const key=known?.a.id===a.id?known.key:
     a.kind==='Crocodile'?'eyes':a.kind==='Spotted hyena'?'hyena':a.kind==='Leopard'?'spots':
     a.kind==='Hippo'&&a.waterborne?'pod':a.kind==='Lion'&&a.rest>.56?'rest':
     a.kind==='Giraffe'&&a.browse?'browse':a.young?'family':'wildlife';
   match={...q,a,where,score,key};
 }
 return {request,match};
}
