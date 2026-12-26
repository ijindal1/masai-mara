import {placeFrames} from './place-frames.js';
import {fieldGuide} from './guide-search.js';
import {places} from './reserve.js';
import {reportRows} from './radio.js';
import {airRoutes} from './wind.js';
import {returnTrips} from './goodbye.js';

// Keep the same names and order each time. A look-out on a live road is a
// different invitation from a replay. The latter always carries its label.
const activities=[
 ['sunset-view','Opening scene','Giraffes at sunset','Watch the family cross in front of the jeep.'],
 ['air','First light','Ride a balloon','Drift over the migration at sunrise.'],
 ['report-hunt','Replay','Lioness on the hunt','Watch the zebras spot her in the grass.'],
 ['camp','Sarova','Check in at camp','Meet Grace and collect your room key.'],
 ['river','Mara River','Wait for a crossing','Let the herd gather on the far bank.'],
 ['day','Game drive','Take the wheel','Choose a road and drive at your own pace.'],
 ['night','Mara North','Go on a night drive','Watch the edges of the red headlights.'],
 ['picnic','Lunch','Picnic under a tree','Stop for tea with Naserian above the plains.'],
 ['find-elephant','Live','Look for elephants','Start beside Musiara Marsh.'],
 ['reports','Replays','Wildlife encounters','Follow a cub, a leopard or a herd on the move.'],
 ['talek','Talek market','Beadwork with Sian','Choose your colours and make a loop for the jeep.'],
 ['fire','After dark','Sit by the fire','Join Peter, the night guard, at the fire circle.'],
 ['gate','Sekenani Gate','Meet Ranger Leah','Ask what to do when a herd crosses the road.'],
 ['pool','Camp','Take a swim','Walk to a shaded chair before you get in.'],
 ['isokon','Camp','Lunch at Isokon','Join Joseph at a table in the garden.'],
 ['nature','Garden walk','Find a weaver’s nest','Let Daniel show you where to look.'],
 ['guide','Sarova','Meet the Maasai guides','Talk with Daniel and Naserian beside the jeeps.'],
 ['figs','Mara Triangle','Lunch with the group','Join Daniel under the figs for a group photo.'],
 ['room','Tent 17','Stay the night','Pick up your key. Peter can walk you back after dark.'],
 ['leaving','Farewell','One last drive','Choose a memory on the ride back to the gate.']
];
const lookouts=fieldGuide.map(a=>['find-'+a.key,'Live','Look for '+a.plural,places.find(p=>p.id===a.ids[0])?.name??a.clue]);
const directory=new Map([...lookouts,...activities].map(row=>[row[0],row]));
const byId=keys=>keys.split(' ').map(id=>directory.get(id));
export const collections=[
 ['All',activities],
 ['Animals',byId('sunset-view reports find-lion find-elephant find-giraffe find-zebra find-wildebeest find-leopard find-hippo find-gazelle find-hyena find-crocodile river')],
 ['Safaris',byId('air day river night picnic reports figs leaving')],
 ['Camp',byId('camp room fire pool isokon nature guide')],
 ['People',byId('gate guide talek nature figs isokon fire')]
];
const trips=[
 ['base','Sarova','Leave from camp','Take the first turn at the parking court.'],
 ['wild7','Paradise Plain','Lions and zebra','Look for lion tracks in the shade.'],
 ['wild2','Musiara Marsh','Elephants','Check the edge of the reeds.'],
 ['wild6','Sekenani','Giraffes','Look above the thorn trees.'],
 ['wild13','Topi plains','Wildebeest','Watch for dust in migration season.'],
 ['wild0','Mara River','Hippos','Look for ears breaking the surface.'],
 ['wild8','Sand River','River tracks','Follow the sandy banks near Tanzania.']
];
const images={
 reports:'replay-cubs',lastMiles:'gate',fullRoad:'visit-day',leaving:'gate',base:'visit-camp',
 wild7:'animal-lion',wild2:'animal-elephant',wild6:'animal-giraffe',
 wild13:'animal-wildebeest',wild0:'animal-hippo',
 'report-reeds':'animal-crocodile','report-whoop':'animal-hyena','report-stripes':'animal-zebra'
};
export function coverFor(id){
 const take=id.startsWith('find-')?id.replace('find-','animal-'):id.replace('report-','replay-');
 return placeFrames[images[id]]??placeFrames['visit-'+id]??placeFrames[take];
}
export function rowsFor(page,tab){
 return page==='day'?trips:page==='reports'?reportRows:page==='flights'?airRoutes:page==='leaving'?returnTrips:collections[tab][1];
}
export function outingButton(row,state,choose){
 let [id,when,title,note]=row;
 const b=document.createElement('button');
 const active=state.w.active,hasKey=state.w.hasKey;
 if(id==='camp'&&hasKey){
   title=active?'Camp map':'Back to camp';note='Find the pool, restaurant or your tent.';
 }
 if(id==='room'){
   if(hasKey){
     title=state.w.unlocked?'Return to Tent 17':'Find Tent 17';
     note=state.w.night?'Walk with Peter along the lantern path.':'Follow the path past the pond.';
   }else note='Check in with Grace first.';
 }
 if(id==='find-elephant')note='Musiara Marsh';
 const replay=id.startsWith('report-');
 if(replay&&when!=='Replay')when='Replay  ·  '+when;
 b.type='button';b.dataset.outing=id;
 const art=id==='sunset-view'?document.getElementById('arrivalImage').src:coverFor(id);
 if(art){
   const cover=new Image();cover.alt='';cover.src=art;cover.decoding='async';cover.draggable=false;
   const frame=document.createElement('picture');frame.append(cover);b.append(frame);
 }
 const words=document.createElement('span');
 words.innerHTML='<small></small><strong></strong><span></span>';
 words.querySelector('small').textContent=when;
 words.querySelector('strong').textContent=title;
 words.querySelector('span').textContent=note;
 b.append(words);b.insertAdjacentHTML('beforeend','<svg aria-hidden="true"><use href="#arrow"/></svg>');
 b.onclick=()=>choose(id);
 return b;
}
