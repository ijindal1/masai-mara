// One wind clock across the canopy, grass, airborne soil and listener.
// Sample on wildlife time so gusts stay in place on an encounter rewind.
export function gust(t=0){
  const wave=.5+.24*Math.sin(.72*t+.9)+.16*Math.sin(1.34*t-1.2)+.1*Math.sin(2.71*t+.3);
  return wave*wave*(3-2*wave);
}
