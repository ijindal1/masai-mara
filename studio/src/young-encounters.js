// All timing comes from the same reserve clock as the rest of the herd.
// A pause or backwards seek never leaves a step or a gesture half-reset.
import {onArc} from './field-steps.js';
const {sin,cos,min,max,PI}=Math;
const ease=u=>(u=max(0,min(1,u)),u*u*(3-2*u));
const rise=(t,a,b)=>ease((t-a)/(b-a));
const hold=(t,a,b,c,d)=>rise(t,a,b)*(1-rise(t,c,d));

// Footprints are laid out before the body travels between them. Accelerate
// into a few whole strides, braking to the same four-foot stance.
function walk(a,origin,heading,distance,steps,t,begin,end){
  const u=max(0,min(1,(t-begin)/(end-begin)));
  const r=.23,v=distance/((end-begin)*(1-r));
  const f=u<r?u*u/(2*r*(1-r)):u>1-r?1-(1-u)**2/(2*r*(1-r)):(u-r*.5)/(1-r);
  const length=f*distance,c=cos(heading),s=sin(heading);
  a.x=origin.x+length*c;a.z=origin.z-length*s;a.angle=heading;
  a.speed=v*min(1,u/r,(1-u)/r);
  a.stride=ease(a.speed/.59);
  a.vx=c*a.speed;a.vz=-s*a.speed;
  a.step=2*PI*(.41+steps*f);
  a.track={progress:steps*f,size:a.size,steps,weight:1,long:false,angle:heading,
    arc:{len:distance,bend:0,forward:0,side:0},at:{x:length,z:0,c:1,s:0}};
  a.run=0;
  a.activity=a.speed>.03?'travel':'watch';
}

function play(mother,cub,bed,t){
  // Each paw rises clear of the nose before the pads come down. Only
  // the ear answers the first touch. The cub calls into the silence.
  const tap=hold(t,4.78,5.43,5.62,6.21);
  const ask=hold(t,6.97,7.73,7.91,8.61);
  const arc=hold(t,4.78,5.19,5.21,5.49)+hold(t,5.6,5.81,5.84,6.21)
    +hold(t,6.97,7.48,7.51,7.79)+hold(t,7.89,8.12,8.17,8.61);
  const listen=hold(t,5.53,5.71,5.78,6.21)+hold(t,7.86,8.06,8.35,9.18);
  const mew=hold(t,5.66,5.84,5.97,6.21);
  const watch=hold(t,3.67,4.81,8.23,9.17);
  const wake=hold(t,7.98,9.47,12.31,14.97);
  const greet=rise(t,8.88,9.53);
  const nudge=hold(t,9.45,9.96,10.05,10.75);
  const bow=rise(t,10.32,11.88);
  const handover=rise(t,12.36,14.99);
  const pair={tap,ask,arc,listen,mew,watch,greet,nudge,bow,handover};
  // Eyes close in anticipation. She keeps her head up to receive the
  // little one's forehead, then follows it all the way down.
  const sleep=1-.19*hold(t,5.68,6.01,6.09,6.91)-hold(t,7.85,8.63,10.19,11.65);
  Object.assign(mother,{variant:false,angle:-2.695,x:bed.x,z:bed.z,speed:0,step:0,
    vx:0,vz:0,stride:0,activity:'rest',rest:1,nuzzle:greet,turnToCub:0,look:0,graze:0,
    invitation:{pair,sleep,wake}});
  walk(cub,{x:bed.x-3.373,z:bed.z+.86},.142,1.56,2,t,1.97,4.69);
  if(t>10.61)walk(cub,cub,.142,.143,1,t,10.61,11.88);
  const sit=rise(t,11.89,13.54),sink=rise(t,12.52,14.77);
  const stand=rise(t,.43,1.95)-(.43*sit+.57*sink);
  const blink=hold(t,3.2,3.28,3.31,3.43)+hold(t,6.49,6.58,6.62,6.75);
  Object.assign(cub,{rest:1-stand,play:stand,nuzzle:greet,look:0,graze:0,pivot:null,
    turnToCub:0,invitation:{pair,fold:sit-sink,wake:stand,sleep:1-hold(t,.43,1.49,10.54,11.61)*(1-blink)}});
}

// The mare bows her path toward the vehicle, then rounds the last
// stride toward the foal. Use the same curve under the four hoofprints.
function zebraArc(a,origin,heading,distance,bend,steps,t,begin,end){
  walk(a,origin,heading,distance,steps,t,begin,end);
  const {track}=a;
  track.arc.bend=bend;
  const at=track.at=onArc(track.arc,track.progress/steps);
  a.x+=at.z*sin(heading);a.z+=at.z*cos(heading);
  a.angle=track.angle=heading+Math.atan2(at.s,at.c);
  a.speed/=at.c;
  a.vx=a.speed*cos(a.angle);a.vz=-a.speed*sin(a.angle);
}

function shelter(mare,foal,bed,t,herd){
  // The far grazer is already leaving. On the near side the youngster
  // hangs back with its nose down while the rest of the family moves on.
  const rear=herd.find(a=>a.group===mare.group&&a.kind==='Zebra'&&!a.young&&
    a.x>bed.x+4&&a.z<bed.z);
  if(rear){
    walk(rear,rear,1.91,11.56,9,t,-2.84,8.85);
    rear.graze=.81*rise(t,8.69,10.35);
  }
  // The youngster is still picking through the short grass when the
  // mare hears the vehicle. She crosses the gap, ears first. Only then
  // does the foal take its two short steps into her shade.
  const hear=hold(t,.86,1.05,1.51,2.24);
  const see=hold(t,1,1.71,6.39,7.76);
  const check=hold(t,6.35,7.74,11.46,13.44);
  const notice=hold(t,4.47,5.18,12.14,14.02);
  const guard=hold(t,6.56,7.66,11.74,13.52);
  zebraArc(mare,bed,1.76,4.78,-.355,4,t,2.08,6.42);
  walk(foal,{x:bed.x+1.57,z:bed.z-4.52},2.444,1.55,2,t,7.35,10.95);
  mare.look=(.79+.26*rise(t,2.27,5.92))*see-1.275*check+.85*rise(t,12.02,13.77);
  mare.listen=max(hear,.82*see,.55*check);
  mare.graze=.826*(1-rise(t,1.01,1.65));
  // Keep her chin clear until the little one ducks out from the
  // far shoulder. She lowers her nose first, the foal leans back in.
  const duck=hold(t,7.19,8.21,8.42,9.62);
  const touch=hold(t,9.13,10.52,11.74,12.86);
  const answer=hold(t,10.66,11.16,11.56,12.04);
  mare.shelter={hear,check,touch,answer,load:hold(t,1.59,2,2.08,2.75),brake:hold(t,5.71,6.31,6.48,7.2)};
  foal.listen=.73*notice;
  const nibble=hold(t,.76,1.83,2.47,3.24);
  foal.look=.5*notice-.62*guard+.26*rise(t,12.1,14.7)-.42*nibble-.24*duck;
  foal.graze=.839*(1-notice)-.086*nibble+.182*duck;
  foal.shelter={hear:hold(t,4.39,4.58,4.93,5.38)+.53*nibble,check:guard,touch,answer,
    load:hold(t,7.03,7.32,7.41,7.78),brake:hold(t,10.52,10.85,10.96,11.25)};
}

export function youngEncounter(log,animals,time){
  const {actors,id,start}=log.entry;
  const mother=animals.find(a=>a.id===actors[0]),young=animals.find(a=>a.id===actors[1]);
  if(!mother||!young)return;
  const bed=log.nursery??={x:mother.x,z:mother.z};
  if(id==='cubs')play(mother,young,bed,time-start);
  else shelter(mother,young,bed,time-start,animals);
}
