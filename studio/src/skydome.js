import {entryAngle} from './entry.js';

// Align reflections on the bonnet and both versions of the road to the
// same cloud bank. The latitude bias makes the dry air visible at low angles.
export const longitude=.864;
export const mapPhase=longitude+entryAngle/(Math.PI*2);
// The upper 9/16 of the equirectangular sky carries the entire visible
// hemisphere plus room for terrain below the eye line. Keep tiny devices
// on a scaled copy. Never upload the unused lower half to GPU memory.
export const latitude=`float panoLatitude(float y){
  return (.19634954+y)*.56588424;
}
float cloudLatitude(float y){
  // The lowest bank sits just above the hazy horizon. Return to
  // zero offset at the zenith to keep the pole continuous overhead.
  float h=-.008*cos(y)+.135*sin(y*2.);
  return panoLatitude(y+h);
}`;
