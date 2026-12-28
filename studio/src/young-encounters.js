// All timing comes from the same reserve clock as the rest of the herd.
// A pause or backwards seek never leaves a step or a gesture half-reset.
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
  // The first tap gets a flick of the ear. A firmer second try lifts the
  // chin from the paws and the lioness returns the greeting.
  const tap=hold(t,4.78,5.47,5.64,6.21);
  const ask=hold(t,6.97,7.75,8.04,8.7);
  const listen=hold(t,5.39,5.65,5.96,6.29)+hold(t,7.57,7.96,9,10.39);
  const greet=hold(t,8.54,9.87,10.56,11.79);
  const wake=hold(t,7.79,8.95,11.83,15.45);
  const sleep=1-.24*hold(t,5.42,5.92,6.01,6.99)-wake;
  const stand=hold(t,.43,1.95,11.47,14.75);
  Object.assign(mother,{variant:false,angle:-2.695,x:bed.x,z:bed.z,speed:0,step:0,
    vx:0,vz:0,stride:0,activity:'rest',rest:1,nuzzle:greet,turnToCub:0,look:0,graze:0,
    invitation:{tap,ask,listen,greet,sleep,wake}});
  walk(cub,{x:bed.x-3.373,z:bed.z+.732},.142,1.56,2,t,1.97,4.69);
  Object.assign(cub,{rest:1-stand,play:stand,nuzzle:greet,look:0,graze:0,pivot:null,
    turnToCub:0,invitation:{tap,ask,listen,greet,sleep:1-stand,wake:stand}});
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
  const hear=hold(t,2.76,3.16,3.8,4.67);
  const see=hold(t,3.04,4.35,8.71,9.94);
  const check=hold(t,8.66,9.88,11.53,13.6);
  const notice=hold(t,6.23,7.06,11.59,14.62);
  const guard=hold(t,8.82,9.98,12.64,14.87);
  walk(mare,bed,1.777,4.32,4,t,4.53,8.72);
  walk(foal,{x:bed.x+1.57,z:bed.z-4.52},2.36,1.46,2,t,9.24,11.91);
  mare.look=1.01*see-.97*check+.64*rise(t,12.02,14.6);
  mare.listen=max(hear,.82*see,.55*check);
  mare.graze=.826*(1-rise(t,2.97,4.1))+.234*check;
  mare.shelter={hear,check};
  foal.listen=.73*notice;
  const nibble=hold(t,.76,2.03,2.47,3.24);
  foal.look=.5*notice-.62*guard+.26*rise(t,12.1,14.7)-.42*nibble;
  foal.graze=.839*(1-notice)-.086*nibble;
  foal.shelter={hear:hold(t,6.12,6.43,6.88,7.42)+.53*nibble,check:guard};
}

export function youngEncounter(log,animals,time){
  const {actors,id,start}=log.entry;
  const mother=animals.find(a=>a.id===actors[0]),young=animals.find(a=>a.id===actors[1]);
  if(!mother||!young)return;
  const bed=log.nursery??={x:mother.x,z:mother.z};
  if(id==='cubs')play(mother,young,bed,time-start);
  else shelter(mother,young,bed,time-start,animals);
}
