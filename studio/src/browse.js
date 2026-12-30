// One metre-space description drives the skeleton, twig and collision test.
// The tree is a permanent part of a feeding patch. Restoring a home range
// after a drive or advancing time reconstructs the same points of contact.
const {sin,cos,atan,hypot,floor}=Math;
const unit=x=>Math.max(0,Math.min(1,x));
const ease=x=>unit(x)**2*(3-2*unit(x));
const windowed=(x,a,b,c,d)=>ease((x-a)/(b-a))*(1-ease((x-c)/(d-c)));
export const tongueRoot=[2.33,4.139,0];
export const pluckTime=4.68;
// The two neck joints carry the muzzle down towards a leafy shoot.
// A small head extension counteracts the rotation of the upper neck.
export function reachPose(tree,pull=0,bite=1){
  const neck=tree.lean-.043*pull,upper=-.094-.025*pull;
  const poll=-tree.tilt-neck-upper-.026-.044*pull;
  const a=neck+tree.tilt,b=a+upper,c=b+poll;
  const x=.775*cos(tree.tilt)-2.48*sin(tree.tilt)+.438*cos(a)-.854*sin(a)+.536*cos(b)-1.023*sin(b);
  const y=.775*sin(tree.tilt)+2.48*cos(tree.tilt)+.438*sin(a)+.854*cos(a)+.536*sin(b)+1.023*cos(b);
  const u=tongueRoot[0]-1.749+.223*bite,v=tongueRoot[1]-4.357+.027*bite;
  return {neck,upper,poll,x:x+u*cos(c)-v*sin(c),y:y+u*sin(c)+v*cos(c)};
}
export function addBrowseSite(ctx,point,m,key){
  const {x,z}=point,{angle,size}=m;
  const c=cos(angle),s=sin(angle),half=.82*size;
  const front=ctx.height(x+half*c,z-half*s),back=ctx.height(x-half*c,z+half*s);
  const tilt=atan((front-back)/(2*half));
  if(Math.abs(tilt)>.119)return;
  const lean=-.217-(key%2531)*.000092-.73*tilt;
  const height=(front+back)*.5-.009;
  const rest=reachPose({lean,tilt});
  const stem=rest.x+2.48;
  const tx=x+stem*c*size,tz=z-stem*s*size;
  if(ctx.nearest(tx,tz,0).d<8||ctx.near(tx,tz,54))return;
  return {key,x,z,c,s,tx,tz,height,stem,size,angle,tilt,lean,rest,owner:m.id};
}
export function browseCycle(tree,time,day){
  // More frequent bouts on fresh leaf flush. During peak heat a longer
  // pause separates bites. The season and home range set the rhythm.
  const period=(day.green?8.3:10.6)+(tree.key%701)*.003;
  const clock=time+tree.key%500;
  const cycle=floor(clock/period),t=clock-cycle*period;
  const slack=day.heat*.44;
  const reach=windowed(t,.32+slack,2.74,5.63,7.54);
  const pick=windowed(t,2.22,3.12,4.66,5.19);
  const pull=windowed(t,3.26,4.33,4.82,5.52);
  const chew=windowed(t,5.14,5.62,period-.9,period-.17);
  const release=Math.max(0,t-pluckTime);
  const bend=release>0?cos(17*release)*Math.exp(-5.92*release):pull;
  return {tree,reach,pick,pull,chew,bend,t,period,cycle};
}

export function browsing(m,l,age,time){
  if(m.kind!=='Giraffe'||m.i!==0)return null;
  const start=l.depart+m.delay;
  const stop=start+Math.min(l.duration/m.pace,l.period-start-6);
  const tree=age<start?l.from.browse:age>stop?l.to.browse:null;
  if(!tree)return null;
  const settled=ease((age<start?start-age:age-stop)/2.52);
  if(!settled)return null;
  const state=browseCycle(tree,time,l.day);
  state.settled=settled;
  return state;
}

export function leafContact(state,x,z,angle){
  if(!state)return 0;
  const {tree}=state;
  // Break contact when another animal or the jeep forces a sidestep.
  const off=hypot(x-tree.x,z-tree.z)+3.4*Math.abs(sin((angle-tree.angle)*.5))*2;
  return state.settled*(1-ease((off-.008)/.21));
}
