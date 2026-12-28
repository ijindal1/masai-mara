// Wheelbase and tyre tracks, in metres. Use the same road frequencies as
// the tyre noise. Sample front and back separately so a bump passes under
// the car and each axle reaches it at the right time for the current speed.
const {sin,cos,exp,min,max,abs}=Math;
const clamp=(x,a,b)=>max(a,min(b,x));
function track(s,side){
  return -.013*sin(s*.92)+.005*cos(s*2.2)-.002*sin(s*3.7)
    +.011*sin(s*.52+sin(.27*s+side)+1.35*side)
    +.005*sin(s*1.28+.73*side)+.003*cos(s*2.91-2*side);
}
export function rideMotion(){
  const reduce=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let prev,at,velocity=0,heading=0,pulse=0;
  const state={lift:0,roll:0,nod:0,sway:0,seat:0,lean:0,shutter:0};
  return (time,station,speed,angle,amount=1,impacts)=>{
    const dt=time-(at??time);
    const jumped=prev===undefined||abs(station-prev)>max(4,dt*18)||dt>.4||dt<0;
    at=time;prev=station;
    if(reduce?.matches)amount=0;
    const v=abs(speed),strength=amount*clamp(v/3,0,1);
    const acceleration=jumped||dt===0?0:clamp((speed-velocity)/dt,-8,5);
    const yaw=jumped||dt===0?0:Math.atan2(sin(angle-heading),cos(angle-heading))/dt;
    const sideways=clamp(yaw*speed,-4,4);
    velocity=speed;heading=angle;
    const fl=track(station+1.37,-1),fr=track(station+1.37,1);
    const rl=track(station-1.37,-1),rr=track(station-1.37,1);
    const lift=(fl+fr+rl+rr)*.25;
    const roll=(fr+rr-fl-rl)/3.26;
    const pitch=(fl+fr-rl-rr)/5.48;
    const follow=(k,goal,rate)=>{
      state[k]=jumped||!amount?goal:goal+(state[k]-goal)*exp(-dt*rate);
    };
    // Gentle weight transfer while accelerating, cornering and braking.
    // The passenger moves more slowly than the steel and settles at rest.
    follow('lift',lift*strength,19);
    follow('roll',roll*strength-.0029*sideways*amount,8);
    follow('nod',pitch*strength+.0024*acceleration*amount,8.5);
    // A close footfall reaches the seat through the ground. Limit even
    // a whole passing herd to a few millimetres, with a stable horizon.
    pulse=jumped||!amount?0:pulse*exp(-21*dt);
    if(dt>0&&!jumped&&amount&&impacts)for(const hit of impacts){
      if(hit.range>=19||hit.cat)continue;
      pulse=min(.008,pulse+hit.volume*(hit.pad?.0075:.0032)*(1-hit.range/19));
    }
    follow('seat',-lift*.51*strength+.0045*strength*sin(station*1.62)-amount*pulse,10);
    follow('sway',.009*sideways*amount+roll*strength*.82,6.1);
    follow('lean',-.004*acceleration*amount,6.3);
    state.shutter=jumped?0:amount*clamp(speed,-12.2,12.2)/162;
    return state;
  };
}

// On a vertical screen a level eye is too far back to see much beyond
// the header. Lean forward on a straight-ahead look and settle back before
// turning to a person at either side. The lens has its own clear position.
export function frameRoad(point,aspect,yaw,pitch,lens){
  const ease=x=>{const k=clamp(x,0,1);return k*k*(3-2*k)};
  const portrait=ease((1.44-aspect)/.875);
  // Look up at the mirror without pushing the eye past it.
  const high=ease((pitch-.025)/.392)*(1-ease((pitch-.23)/.43));
  const k=ease((cos(yaw)-.47)/.43)*(1-ease(lens/.64))*(1-ease((-pitch-.08)/.47));
  point.z-=k*(portrait*.225+(.244-.034*portrait)*high);
  point.y-=k*(portrait*.042+.034*high);
}

// A seated passenger turns at the waist, then rises to look out over
// the back seat. Rotating the camera in front of the chest used to put
// the eye outside its own body, staring at the collar and headrest.
// Keep the optical pose (and its aiming inverse) exact at full zoom.
export function lookBack(point,yaw,lens,driving=false){
  const forward=cos(yaw),across=sin(yaw),side=driving?1:-1;
  const inside=across*side<0;
  const turn=ease(-forward,inside?.176:-.072,.812);
  const rise=ease(-forward,inside?.097:-.178,.503);
  if(!rise)return;
  const bare=1-ease(lens,.018,1);
  const slide=turn*bare;
  const target=side*.233+across*.235;
  point.y+=(2.058-point.y)*rise*bare;
  point.x+=(target-point.x)*slide;
  point.z+=(.934-point.z)*slide;
}

// Keep the ranger clear of the conversation. On a wide view the sheet is
// on the left, and on a phone the available space is above it. The shot
// follows the same lean into the window as the physical camera.
export function frameRanger(camera,aspect,weight,bias=0){
  if(weight<.0001)return;
  const portrait=aspect<=1;
  const half=Math.tan(camera.fov*Math.PI/360);
  const room=portrait?0:Math.min(.16,.128*1430/Math.max(840,innerWidth));
  const pan=Math.atan(2*room*half*aspect);
  camera.rotation.y+=weight*(pan+bias);
  camera.rotation.x-=weight*(portrait?Math.atan(.32*half):.012);
}

// Both the camera and a guide following an animal use this position.
// The observer leans farther out toward the opposite side of the jeep.
const ease=(v,a,b)=>{const u=clamp((v-a)/(b-a),0,1);return u*u*(3-2*u)};
export function seatOffset(turn,lens,driving,speaking=false){
  const right=ease(turn,.28,.79),left=ease(-turn,.24,.78);
  const across=speaking?.022:.14+.85*lens;
  return driving?.356+right*.346-left*across:-.381+right*across-left*.319;
}
export const eyeForward=(yaw,lens)=>.084+cos(yaw)*lens*1.185;
export const eyeHeight=lens=>1.792+.289*lens;
export const standUp=(pitch,lens)=>.548*lens*ease(pitch,.29,.55);
export function throughLens({front,right,bearing},height,grade,driving){
  // Bring the subject into the pitched jeep's coordinates first. Then
  // converge on its bearing from the window instead of the front axle.
  const forward=front*cos(grade)+height*sin(grade);
  const up=height*cos(grade)-front*sin(grade);
  let yaw=bearing,pitch=0;
  for(let i=0;i<5;i++){
    const turn=sin(yaw);
    const x=right-seatOffset(turn,1,driving)-turn*.77;
    const z=forward-eyeForward(yaw,1);
    const y=up-eyeHeight(1)-standUp(pitch,1);
    yaw=Math.atan2(x,z);
    pitch=Math.atan2(y,Math.hypot(x,z))+.078;
  }
  return {yaw,pitch:clamp(pitch,-1.15,1.55)};
}

// Counter the grade projected across the passenger's view. On a hillside,
// looking sideways used to transfer the entire uphill pitch onto the
// horizon. Keep the movement of the seat and the driver's line of sight.
export function levelEyes(camera,grade,lens,driving=false){
  const {x,y}=camera.rotation;
  if(x<-.41&&lens<.95){
    // On a glance down, lean the eye forward of the collar. Account for
    // the bottom ray of a tall screen as well as the direction of gaze.
    const p=camera.position,dx=-sin(y),dz=-cos(y);
    const ahead=(p.x-(driving?.42:-.42))*dx+(p.z-(driving?.14:.19))*dz;
    const beyond=clamp(-x+camera.fov*Math.PI/360-Math.PI/2,0,.46);
    const clearance=.168+Math.tan(beyond)*max(.1,p.y-1.47);
    const lean=max(0,clearance-ahead)*ease(-x,.41,.89)*(1-ease(lens,0,.95));
    p.x+=lean*dx;p.z+=lean*dz;
  }
  const right=sin(y)*sin(grade);
  const up=cos(x)*cos(grade)-sin(x)*cos(y)*sin(grade);
  const follow=clamp((up-.089)*3.947,0,1);
  camera.rotation.z-=Math.atan2(right,max(.01,up))*follow*(.958+.042*lens);
}

