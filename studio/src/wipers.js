import * as T from 'three';
// The rubber edge, the cleared area and the sound all sample the same
// linkage stroke. Coordinates are in metres along the raked glass.
const arc=1.794,period=2.36,stroke=1.69;
export function sweep(t){
  const u=t%period;
  return u===0||u>=stroke?0:-arc*(.5-.5*Math.cos(2*Math.PI*u/stroke));
}
export function wipers(jeep,commit,pairs){
  const blades=pairs.map(({pivot,parts})=>{
    const frame=new T.Group(),hinge=new T.Group();
    frame.position.set(pivot,1.441,-.947);
    frame.rotation.x=.29;frame.add(hinge);jeep.add(frame);
    frame.updateMatrix();
    commit(hinge,parts,frame.matrix.clone().invert());
    frame.rotation.z=-.018; // parked blade angle, independent of stroke
    return hinge;
  });
  let elapsed=0,passes=0;
  return function animate(climate,dt,reduce){
    const wet=climate.rainAmount.value>.17&&!reduce;
    const before=elapsed%period;
    if(wet||elapsed>0&&before<stroke)elapsed+=Math.min(.25,Math.max(0,dt));
    else elapsed=0;
    const now=elapsed%period;
    if((elapsed>0&&before===0)||(now<before&&elapsed>0)||(before<stroke*.5&&now>=stroke*.5))passes++;
    for(const b of blades)b.rotation.z=sweep(elapsed);
    climate.wipeTime.value=elapsed;
    climate.wipeBeat.value=passes;
  };
}
export const clearsGlass=`
uniform float wipeTime;
float strokeAge(vec2 p){
  float r=length(p);
  if(wipeTime<=0.||p.y<0.||r>.615)return 5.;
  float theta=atan(p.y,-p.x);
  if(theta>${arc})return 5.;
  float first=${stroke}*acos(clamp(1.-2.*theta/${arc},-1.,1.))/6.283185;
  float back=${stroke}-first;
  if(wipeTime<first)return 5.;
  return min(mod(wipeTime-first,${period}),mod(wipeTime-back,${period}));
}
float lastSweep(vec2 uv){
  vec2 p=vec2(1.754*(uv.x-.5),.79*uv.y+.004);
  return min(strokeAge(p-vec2(-.176,0.)),strokeAge(p-vec2(.698,0.)));
}
`;
