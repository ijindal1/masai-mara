// Coordinates along the market aisle (u, v) in metres. Two tangent
// turns take Sian through the gap between the awnings and around the
// end of her table. Her position and stride derive from one distance.
const {sin,cos,PI}=Math;
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
export const welcome=[9.36,-3.74],seat=[13.047,12.81];
export const walkEnd=12.38;
const corner=9.48,r=.704,arc=PI*r*.5;
const a=corner-welcome[1]-r,b=a+arc,c=b+seat[0]-welcome[0]-2*r,d=c+arc;
const length=d+seat[1]-corner-r;
const start=.38,stop=11.45,fade=.37;
const speed=length/(stop-start-fade);
function path(t){
  if(t<a)return [welcome[0],welcome[1]+t,0];
  if(t<b){
    const f=(t-a)/r;
    return [welcome[0]+r*(1-cos(f)),corner-r+r*sin(f),f];
  }
  if(t<c)return [welcome[0]+r+t-b,corner,PI/2];
  if(t<d){
    const f=(d-t)/r;
    return [seat[0]-r*(1-cos(f)),corner+r-r*sin(f),f];
  }
  return [seat[0],corner+r+t-d,0];
}
// Integrate the start and stop ramps so standing still mid-visit never
// advances a stride and the actor finishes exactly on the stool.
function station(elapsed){
  if(elapsed<=start)return 0;
  if(elapsed>=stop)return length;
  if(elapsed<start+fade)return speed*(elapsed-start)**2/(2*fade);
  if(elapsed>stop-fade)return length-speed*(stop-elapsed)**2/(2*fade);
  return (elapsed-start-.5*fade)*speed;
}
export function hostPath(v){
  if(!v||v.stage==='hello')return {u:welcome[0],f:welcome[1],angle:0,desk:false,sit:0,pickup:0,walk:0,step:false};
  const moving=v.stage==='walk',t=moving?v.elapsed:walkEnd,walk=station(t);
  const [u,f,turn]=path(walk);
  const seated=smooth((t-11.65)/(walkEnd-11.65));
  const angle=PI*smooth(t/.58)-turn+PI*.5*smooth((t-11.01)/.69);
  const pickup=moving?0:v.satAt==null?1:smooth((v.age-v.satAt-.04)/.73);
  return {u,f,angle,desk:t>=11.65,sit:seated,pickup,walk,step:moving&&!v.paused&&t>start&&t<stop};
}
