import {passage,reaches,riverPoint} from './passage.js';

// The river drive and its photograph share the same afternoon light.
export const riverMinute=955;
export const lightHour=light=>light==='sunset'?18.23:riverMinute/60;
export const ford=reaches.find(r=>r.id==='wild0'),seed=2654435761;
export const first=passage(seed)(ford.stop.x,ford.stop.z,0,{},[]).next;
export const start=-5.8,end=25,leap=-.32;
export const subjects=['4-0','1-0','0-0','9-0'].map(id=>ford.id+'@0/'+id);
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,f)=>a+(b-a)*f;
export const ease=x=>{const u=clamp(x,0,1);return u*u*(3-2*u)};
export const lens=()=>({wide:0,spin:0,tilt:0,zoom:1});
const limits={time:[start,end],actor:[0,subjects.length-1],wide:[0,1],spin:[-3.142,3.142],tilt:[-.85,1.3],zoom:[.55,1.8]};
// The scene owns the seed and cast. Version 1 always used sunset.
export function serialize(frame){
  return '#river=2.'+(frame.light??'day')+'.'+Object.keys(limits).map(k=>Math.round(frame[k]*1000)).join('.');
}
export function deserialize(hash){
  if(hash.length>64||!/^#river=(?:1|2\.(?:day|sunset))(?:\.-?\d{1,5}){6}$/.test(hash))return null;
  const [version,...values]=hash.split('.');
  const frame={light:version==='#river=1'?'sunset':values.shift()};
  for(const [key,[min,max]] of Object.entries(limits)){
    const v=Number(values.shift())/1000;
    if(v<min||v>max||key==='actor'&&!Number.isInteger(v))return null;
    frame[key]=v;
  }
  return frame;
}

// The animal and the virtual camera run on different clocks. The lift
// describes a curved dolly path, keeping the same body in focus on ascent.
export function compose(ctx,camera,aspect,state){
  const {time,wide,spin,tilt,zoom}=state,a=ctx.riverPhoto.subject;
  const {feet,soak}=a.foot;
  const water=ctx.bank(ford.x,ford.z).level;
  // Establish the river first. Keep the edge ahead of the runner in
  // frame as the lens comes down to hoof height for the final stride.
  const approach=1-ease((time-start)/-start);
  const runIn=1-ease((time+3.8)/3.62);
  const exit=ease((time-.42)/6.4);
  const nearBank=ease((time-11)/7);
  const portrait=1-ease((aspect-.56)/.77);
  const close=(4.22+.42*portrait+3.7*approach+7.54*runIn+exit*3.7)/Math.min(1,aspect*.94);
  const open=Math.max(82,142/Math.max(1,aspect));
  // Equal steps in magnification, including the start of a manual pullback.
  const gate=close*Math.pow(open/close,wide);
  const rise=(gate-close)/(open-close);
  const turn=ease((time-.28)/4.9);
  const orbit=spin+mix(-.11+approach*(.33-.95*portrait)+turn*1.12-nearBank*1.45,.62+portrait*.83,wide);
  const altitude=clamp(tilt+mix(.066+approach*(.079+.24*portrait)+.067*exit+nearBank*.2,.48+portrait*.24,wide),.025,1.52);
  const distance=mix(12.6+approach*16+exit*6.5,104,rise);
  const centre=riverPoint(ford,-35+time*1.32,2.3);
  const leadRoom=(.31+1.6*approach+3.8*runIn+1.1*(1-ease((time+1.48)/1.94)))*clamp(aspect/1.69,.56,1);
  const aimX=mix(a.x+ford.nx*leadRoom,centre.x,rise);
  const aimZ=mix(a.z+ford.nz*leadRoom,centre.z,rise);
  // Hold the horizon through the jump. Following the hooves vertically
  // cancels the arc onscreen and makes the bank appear to move instead.
  const edge=ctx.bank(a.x,a.z);
  const inland=edge?.r?-edge.u-edge.width:0;
  const steady=(1-ease((inland-3)/6))*(1-ease((-inland-5)/3));
  const landing=water+1.44-1.15*ease((-inland-.16)/5.4);
  const shoulder=mix(feet+a.size*(.83+.32*soak),landing,steady);
  const aimY=mix(shoulder,water+1.3,rise);
  const ground=distance*Math.cos(altitude);
  const x=aimX+ground*(Math.sin(orbit)*ford.nx-Math.cos(orbit)*ford.dx);
  const z=aimZ+ground*(Math.sin(orbit)*ford.nz-Math.cos(orbit)*ford.dz);
  const base=Math.max(ctx.height(x,z)+1.12,water+.83);
  const lift=aimY+distance*Math.sin(altitude)-base;
  const y=base+.5*(lift+Math.hypot(lift,.52));
  camera.position.set(x,y,z);
  camera.lookAt(aimX,aimY,aimZ);
  // Keep the subject just above the controls and widen the gate on phones.
  const span=gate/zoom;
  camera.fov=2*Math.atan(span/(2*Math.hypot(ground,y-aimY)))*180/Math.PI;
  camera.rotateX(-Math.atan(span*.061/distance));
}
