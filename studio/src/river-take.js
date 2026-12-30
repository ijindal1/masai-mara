import {Vector3} from 'three';
import {passage,reaches,riverPoint} from './passage.js';
import {underPointer} from './sightings.js';

// The river drive and its photograph share the same afternoon light.
export const riverMinute=955;
export const lightHour=light=>light==='sunset'?18.23:riverMinute/60;
export const ford=reaches.find(r=>r.id==='wild0'),seed=2654435761;
export const first=passage(seed)(ford.stop.x,ford.stop.z,0,{},[]).next;
export const start=-5.8,end=25,leap=-.32;
// Keep the first four IDs in their original order for old photograph links.
export const subjects=['4-0','1-0','0-0','9-0'].map(id=>ford.id+'@0/'+id);
function cast(){
  const herd=[];
  const {group}=passage(seed)(ford.stop.x,ford.stop.z,first,{},herd);
  return [...new Set([...subjects,...herd.filter(a=>a.group===group).map(a=>a.id)])];
}
export const herdIds=cast();
const indices=new Map(herdIds.map((id,i)=>[id,i]));
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,f)=>a+(b-a)*f;
export const ease=x=>{const u=clamp(x,0,1);return u*u*(3-2*u)};
export const lens=()=>({wide:0,spin:0,tilt:0,zoom:1});
const limits={time:[start,end],actor:[0,herdIds.length-1],wide:[0,1],spin:[-3.142,3.142],tilt:[-.85,1.3],zoom:[.55,1.8]};
// The scene owns the seed and cast. Version 1 always used sunset.
// During a change of subject, the shutter can also save the outgoing
// animal and the camera's exact position between the two moving animals.
export function serialize(frame){
  const values=Object.keys(limits).map(k=>Math.round(frame[k]*1000));
  if(frame.pan)values.push(frame.pan.from,Math.round(frame.pan.at*1000));
  return '#river=2.'+(frame.light??'day')+'.'+values.join('.');
}
export function deserialize(hash){
  if(hash.length>64||!/^#river=(?:1|2\.(?:day|sunset))(?:\.-?\d{1,6}){6}(?:\.\d{1,3}\.\d{1,4})?$/.test(hash))return null;
  const [version,...values]=hash.split('.');
  const frame={light:version==='#river=1'?'sunset':values.shift()};
  for(const [key,[min,max]] of Object.entries(limits)){
    const v=Number(values.shift())/1000;
    if(v<min||v>max||key==='actor'&&!Number.isInteger(v))return null;
    frame[key]=v;
  }
  if(version==='#river=1'&&(frame.actor>=subjects.length||values.length))return null;
  if(values.length){
    const from=Number(values[0]),at=Number(values[1])/1000;
    if(from>=herdIds.length||at>1)return null;
    frame.pan={from,at};
  }
  return frame;
}

// Only the foreground animals have skeleton landmarks. Add equivalent
// marks for the batched herd from the same foot poses that went to the GPU.
// Build them on demand and reuse them until another frame is rendered.
export function pickHerd(animals,visible,camera){
  const points=visible.filter(p=>indices.has(p.animal?.id));
  const point=new Vector3();
  for(const a of animals){
    if(!indices.has(a.id)||a.detail||!a.foot)continue;
    const {feet,tilt}=a.foot;
    const c=Math.cos(tilt),s=Math.sin(tilt);
    const mark=(x,y)=>{
      const d=(c*x-s*y)*a.size;
      point.set(a.x+d*Math.cos(a.angle),feet+(c*y+s*x)*a.size,a.z-d*Math.sin(a.angle));
      const distance=point.distanceTo(camera.position);
      point.applyMatrix4(camera.matrixWorldInverse);
      if(point.z>=-.05)return;
      const unit=-camera.projectionMatrix.elements[5]*a.size/point.z;
      point.applyMatrix4(camera.projectionMatrix);
      return {x:point.x,y:point.y,distance,unit,animal:a,species:a.kind};
    };
    const body=mark(.17,1.07),head=mark(1.1,1.3+a.foot.soak*.11);
    if(!body||!head)continue;
    body.head=body.mate=head;
    points.push(body);
  }
  return (x,y,w,h,touch)=>indices.get(underPointer(points,x,y,w,h,touch)?.animal?.id);
}

// The animal and the virtual camera run on different clocks. The lift
// describes a curved dolly path, keeping the same body in focus on ascent.
export function compose(ctx,camera,aspect,state){
  const {time,wide,spin,tilt,zoom,pan}=state,a=ctx.riverPhoto.subject;
  const water=ctx.bank(ford.x,ford.z).level;
  // Establish the river first. Keep the edge ahead of the runner in
  // frame as the lens comes down to hoof height for the final stride.
  const approach=1-ease((time-start)/-start);
  const runIn=1-ease((time+3.8)/3.62);
  const exit=ease((time-.42)/6.4);
  const nearBank=ease((time-11)/7);
  const portrait=1-ease((aspect-.56)/.77);
  const turn=ease((time-.28)/4.9);
  function shot(animal){
    const {x,z,foot:{feet,soak}}=animal;
    const edge=ctx.bank(x,z);
    const inland=edge?.r?-edge.u-edge.width:0;
    // Hold the horizon through the jump instead of bobbing with the hooves.
    const steady=(1-ease((inland-3)/6))*(1-ease((-inland-5)/3));
    const landing=water+1.44-1.15*ease((-inland-.16)/5.4);
    const shoulder=mix(feet+animal.size*(.83+.32*soak),landing,steady);
    // Inside the column, rise above nearby backs. The camera descends
    // again over open water as this particular animal begins to swim.
    const herd=!subjects.includes(animal.id);
    // Close the space around the leader's look back. The water stays
    // visible beyond the nose before the last stride and take-off.
    const leader=animal.id===subjects[0];
    const establish=1-ease((time-start)/2.23);
    const check=1-ease((time+3.05)/2.97);
    const followers=leader?ease((time-.32)/1.7)*(1-ease((time-4.15)/5.95)):0;
    // Come down alongside the first runner at the bank, then round
    // its shoulder to see the line that followed it into the water.
    const climb=leader?ease((time-10.7)/4.65):0;
    const reveal=leader?ease((time-15.1)/7.37):0;
    const ahead=leader?1.14*check-1.07*establish-1.48*followers:
      1.6*approach+3.8*runIn+1.1*(1-ease((time+1.48)/1.94));
    // Ease magnification itself so the closing shot does not rush in
    // just as the leader looks back.
    const width=leader?5.29*(2.45**establish-1)+1.07*check:3.7*approach+7.54*runIn;
    const narrow=leader?portrait*check*(1-establish):0;
    const leadRoom=herd?.35:(.31+ahead)*clamp(aspect/1.69,.56,1)+.49*narrow;
    return {
      x:x+ford.nx*leadRoom,y:shoulder+(leader?.18*check*(1-establish):0)+.58*followers+.24*climb+.23*reveal,z:z+ford.nz*leadRoom,
      width:herd?5.55:(4.22+.42*portrait+width+exit*3.7+3.05*followers-3.05*climb+2.14*reveal),
      orbit:herd?.32+.28*turn:-.11+approach*(.33-.95*portrait)-.21*narrow+turn*1.12+(leader?-.56*climb+.92*reveal:-nearBank*1.45),
      altitude:herd?.47-.22*ease((-inland-3)/6):.066+approach*(.079+.24*portrait)+.067*exit+.086*followers+(leader?-.087*climb+.059*reveal:nearBank*.2),
      distance:herd?10.2:12.6+approach*16+exit*6.5-5.35*climb+3*reveal
    };
  }
  const aim=shot(a);
  if(pan){
    const source=shot(ctx.creatures.find(p=>p.id===herdIds[pan.from]));
    const k=ease(pan.at);
    const lift=4*k*(1-k)*Math.min(28,Math.hypot(aim.x-source.x,aim.z-source.z));
    for(const key in aim)aim[key]=mix(source[key],aim[key],k);
    aim.altitude+=lift*.013;
    aim.width+=lift*.48;
    aim.distance+=lift*.64;
  }
  // Equal steps in magnification, including the start of a manual pullback.
  const close=aim.width/Math.min(1,aspect*.94);
  const open=Math.max(82,142/Math.max(1,aspect));
  const gate=close*Math.pow(open/close,wide);
  const rise=(gate-close)/(open-close);
  const orbit=spin+mix(aim.orbit,.62+portrait*.83,wide);
  const altitude=clamp(tilt+mix(aim.altitude,.48+portrait*.24,wide),.025,1.52);
  const distance=mix(aim.distance,104,rise);
  const centre=riverPoint(ford,-35+time*1.32,2.3);
  const aimX=mix(aim.x,centre.x,rise);
  const aimZ=mix(aim.z,centre.z,rise);
  const aimY=mix(aim.y,water+1.3,rise);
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
