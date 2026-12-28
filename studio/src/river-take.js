import {passage,reaches,riverPoint} from './passage.js';

// The river drive and its photograph share the same afternoon light.
export const riverMinute=955;
export const lightHour=light=>light==='sunset'?18.23:riverMinute/60;
export const ford=reaches.find(r=>r.id==='wild0'),seed=2654435761;
export const first=passage(seed)(ford.stop.x,ford.stop.z,0,{},[]).next;
export const start=-5.8,end=25,leap=-.41;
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
  const approach=1-ease((time-start)/5.35),exit=ease((time-.1)/6.3);
  const nearBank=ease((time-11)/7);
  const portrait=1-ease((aspect-.56)/.77);
  const rise=ease(wide);
  // Pass the near shoulder as the leader leaves the bank. The slower
  // pace here gives the eye time to pick out the silhouette over water.
  const turn=ease((time+.38)/1.54);
  const orbit=spin+mix(-.106+approach*1.4+turn*.78+exit*.2-nearBank*1.49,.62+portrait*.83,rise);
  const altitude=clamp(tilt+mix(.026+approach*.04+.11*exit+nearBank*.2,.48+portrait*.24,rise),.025,1.52);
  const distance=mix(12.6+approach*13+exit*4.8,104,wide*wide);
  const centre=riverPoint(ford,-35+time*1.32,2.3);
  const leadRoom=.47-.12*portrait;
  const aimX=mix(a.x+ford.nx*leadRoom,centre.x,rise);
  const aimZ=mix(a.z+ford.nz*leadRoom,centre.z,rise);
  const aimY=mix(feet+a.size*(.83+.32*soak),water+1.3,rise);
  const ground=distance*Math.cos(altitude);
  const x=aimX+ground*(Math.sin(orbit)*ford.nx-Math.cos(orbit)*ford.dx);
  const z=aimZ+ground*(Math.sin(orbit)*ford.nz-Math.cos(orbit)*ford.dz);
  const y=Math.max(aimY+distance*Math.sin(altitude),ctx.height(x,z)+1.7,water+.83);
  camera.position.set(x,y,z);
  camera.lookAt(aimX,aimY,aimZ);
  // Keep the subject just above the controls and widen the gate on phones.
  const close=(4+.42*portrait+5.4*approach+exit*2)/Math.min(1,aspect*.94);
  const span=mix(close,Math.max(82,142/Math.max(1,aspect)),rise)/zoom;
  camera.fov=2*Math.atan(span/(2*Math.hypot(ground,y-aimY)))*180/Math.PI;
  camera.rotateX(-Math.atan(span*.061/distance));
}
