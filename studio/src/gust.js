// One wind clock across the canopy, grass, airborne soil and listener.
// Sample on wildlife time so gusts stay in place on an encounter rewind.
export function gust(t=0){
  const wave=.5+.24*Math.sin(.72*t+.9)+.16*Math.sin(1.34*t-1.2)+.1*Math.sin(2.71*t+.3);
  // Longer fronts pick up loose soil between the short ripples. Use
  // the wildlife clock, independent of the player's view or camera.
  // The broad front lasts about fifteen seconds every two minutes.
  const crest=Math.sin(.052*t-.296);
  const front=Math.max(0,(crest-.92)/.08)**2;
  const wind=wave+.78*front*(1-wave);
  return wind*wind*(3-2*wind);
}
