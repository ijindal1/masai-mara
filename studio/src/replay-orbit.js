// Offsets belong to this viewing of the replay. The driver, recording,
// wildlife clock and the camera's original framing stay untouched.
export function toggleOrbit(record,reduced=false){
  if(record?.entry.id!=='family')return;
  const orbit=record.orbit??={turn:0,height:0};
  orbit.active=!orbit.active;
  record.follow=true;
  if(orbit.active)record.paused=true;
  // A short first move makes the depth visible before the first drag.
  orbit.aim=orbit.active&&!reduced?.105:0;
  orbit.rise=orbit.active&&!reduced?.47:0;
  orbit.speed=5;
}

const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function steerOrbit(orbit,dx,dy){
  orbit.aim=clamp(orbit.aim-dx,-.45,.45);
  orbit.rise=clamp(orbit.rise+dy*8,-.42,3.8);
  orbit.speed=16;
}

export function advanceOrbit(record,dt,reduced){
  const o=record.orbit;
  if(!o)return;
  if(o.active&&!record.paused)toggleOrbit(record);
  const k=reduced?1:1-Math.exp(-o.speed*dt);
  o.turn+=(o.aim-o.turn)*k;
  o.height+=(o.rise-o.height)*k;
  if(!o.active&&Math.abs(o.turn)<.0001&&Math.abs(o.height)<.001)delete record.orbit;
}

// Swing the eye about the exact subject the wildlife lens was tracking.
// Keep the same horizontal distance and allow for the slope underfoot.
export function orbitView(ctx,eye,tx,tz,target,range,pitch){
  const {turn,height}=ctx.log.orbit;
  const dx=eye.x-tx,dz=eye.z-tz,c=Math.cos(turn),s=Math.sin(turn);
  eye.x=tx+c*dx-s*dz;
  eye.z=tz+s*dx+c*dz;
  eye.y=Math.max(ctx.height(eye.x,eye.z)+.57,eye.y+height);
  return {turn,tilt:Math.atan2(target-eye.y,range)-pitch};
}

// A link holds only the time in the public encounter and a point on
// its viewing arc. No photo, visitor identifier or saved trip leaves
// the device. Match the river photograph's millisecond precision.
export function elephantFrame(hash,duration){
  if(hash==='#elephants')return {sec:0};
  const parts=/^#elephants=(\d{1,5}),(-?\d{1,3}),(-?\d{1,4})$/.exec(hash);
  if(!parts)return;
  const [sec,turn,height]=parts.slice(1).map(n=>Number(n)/1000);
  if(sec>duration||Math.abs(turn)>.45||height<-.42||height>3.8)return;
  return {sec,orbit:{turn,aim:turn,height,rise:height,speed:16,active:true}};
}
export function elephantHash({sec,orbit}){
  return '#elephants='+[sec,orbit.turn,orbit.height].map(n=>Math.round(n*1000)).join(',');
}
