// Outings anchor to the same road chainage and geographic points used by 3D.
// Keep the place and its state transition together when the map reopens.
import {places,sarova,gate,openingPoint} from './reserve.js';
import {HERD} from './route.js';
const at=id=>places.find(p=>p.id===id);
function stop(site,id,type,name,when,note,actions){
  return {x:site.x,z:site.z,id:'go-'+id,type,name,when,note,actions,outing:true};
}
export const mapTrips=[
  stop(gate,'gate','gate','Sekenani Gate','Arrival','Pull over to meet Leah at the gate or stay in the jeep and follow the full 2.5 km road to Sarova.',
    [['Meet Leah','gate'],['Drive in','opening']]),
  stop(sarova,'camp','camp','Sarova Mara Camp','On foot','Stop at reception, collect the key to Tent 17 and take the garden path to lunch or the pool.',
    [['Visit camp','camp'],['Meet the guides','guide']]),
  stop(openingPoint(HERD-19),'acacia','balloon','The picnic tree','Dawn or midday','Follow the wind over the first valley at sunrise. Come back later for lunch under the acacia with Naserian.',
    [['Take flight','air'],['Have a picnic','picnic']]),
  stop(at('figs'),'figs','savanna','Picnic Tree','Mara Triangle','Take a seat under the figs with Daniel and the other guests. Bring your camera for a group photo.',
    [['Join for lunch','figs'],['Drive there','fig-road']]),
  stop(at('town1'),'talek','village','Talek','Afternoon','Meet Sian, a Maasai beadworker. Walk to her stall and make a loop to take back to the jeep.',
    [['Meet Sian','talek'],['Take the wheel','town1']]),
  stop(at('wild0'),'river','river','Mara River','August','From a bend near the water, look for movement along the bank. The herd can gather and turn back before crossing.',
    [['Wait at the bend','river'],['Fly at dawn','air-wild0']]),
  stop(at('wild8'),'sand','river','Sand River','Southern border','Look south towards the Serengeti. During the migration the first animals can be hard to spot against the dry grass.',
    [['Explore the bank','wild8'],['Fly at dawn','air-wild8']]),
  stop(at('wild2'),'marsh','marsh','Musiara Marsh','Morning','Try the edge of the reeds. Listen for branches snapping before you look in the trees.',
    [['Morning drive','wild2'],['Fly at dawn','air-wild2']]),
  stop(at('wild11'),'north','night','Mara North','Night','Let Naserian lead a night drive in the conservancy. Watch how the light changes when a predator is hunting.',
    [['Join the night drive','night'],['Daylight','wild11']])
];
export const tripsKey='Go by jeep or join an outing';
export function launchTrip(selected,go,open){
  const [main,second]=selected.actions;
  const use=([label,id])=>()=>{if(id==='opening')open();else go(id)};
  for(const [id,item] of [['tripHere',main],['tripInstead',second]]){
    const b=document.getElementById(id);b.hidden=!item;
    if(item){b.textContent=item[0];b.onclick=use(item)}
  }
}
