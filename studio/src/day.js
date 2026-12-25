// The displayed hour controls routines. Movement uses the independent
// reserve clock. No camera, odometer or chosen subject enters this model.
const {min,max,abs}=Math;
function smooth(a,b,n){
  const x=min(1,max(0,(n-a)/(b-a)));
  return x*x*(3-2*x);
}
export function fieldConditions(hour=14,{green=false,rain=false,night=false}={}){
  const afterDark=night||hour<5.8||hour>18.7;
  const cool=afterDark?1:smooth(2.1,5.6,abs(hour-12));
  const heat=afterDark?0:(1-smooth(.55,3.8,abs(hour-12.5)))*(rain?.16:green?.72:1);
  const evening=afterDark?1:max(1-smooth(5.95,7.45,hour),smooth(16.8,18.55,hour));
  const wet=rain?1:0;
  // Art-directed biases, not estimates of real encounter probabilities.
  const hunt=min(.98,.72+.24*cool-.29*(1-smooth(.46,1.47,abs(hour-12.3)))+.06*wet);
  return {hour,afterDark,cool,heat,evening,wet,green,hunt,
    dust:rain?0:green?.26:1, grip:rain?.65:green?.94:1,
    id:Math.round(hour*60)*8+4*Number(green)+2*wet+Number(afterDark)};
}
export function activityNote(d){
  if(d.afterDark)return 'Give your eyes time to adjust. Listen for movement beyond the beam.';
  if(d.wet)return 'Listen under the rain. The wet track slows the jeeps and keeps the dust down.';
  if(d.hour<=8.1)return 'Watch the grass at first light. Cats may still be on the move.';
  if(d.hour>=17)return 'The plains are cooling. Watch the riverbank for hippos stirring.';
  if(d.heat>.45)return 'Scan the shade for a resting pride. Watch for the flick of an ear.';
  return d.green?'Look for resident families browsing in fresh grass.':'Look for dust rising above a moving column of wildebeest.';
}
