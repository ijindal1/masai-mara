import {newSafari} from './roam.js';
import {fieldConditions} from './day.js';

const {sin,cos,atan,atan2,hypot,min,max,PI}=Math;
const mix=(a,b,t)=>a+(b-a)*t;
function ease(a,b,t){
  const u=min(1,max(0,(t-a)/(b-a)));
  return u*u*(3-2*u);
}

export function huntLocation(){
  // A clearing on the dry plains west of Sekenani. Keep the original
  // elevation, tree plan and survey grids used by the free drive.
  const ctx=newSafari({id:'view',x:-6289,z:1886,angle:0},45921,0);
  ctx.hour=16.65;
  ctx.conditions=fieldConditions(ctx.hour);
  ctx.traffic.length=0;
  ctx.warnings.length=0;
  ctx.whoop=null;
  // Leave longer grass around the perimeter of the grazing lawn.
  const pasture=ctx.forage;
  ctx.forage=(x,z)=>max(pasture(x,z),.73*(1-ease(10,32,Math.abs(z-ctx.driver.z))));
  return ctx;
}

// Leave the close-up just as the next runner crosses the lens.
const firstCut=hunt=>hunt.launch+.3;
export function onFirstZebra(hunt,time){
  return time>=hunt.alarm-1.2&&time<firstCut(hunt);
}

// Each shot is a function of the same reserve clock as the animals. A
// rewind, a resize and a direct seek all give the same camera position.
export function composeHunt(ctx,camera,aspect,state,hunt,sample){
  const {time:t,mode,spin,tilt,zoom}=state;
  const {animals}=sample;
  const find=id=>animals.find(a=>a.id===id);
  const cat=find(hunt.lionId),first=find(hunt.firstId);
  const portrait=1-ease(.54,1.15,aspect);
  const pan=.067+portrait*.018;
  // Gate height is in world metres at the plane of focus. The near and
  // far shots can share framing while having very different perspective.
  function frame(x,y,z,azimuth,pitch,distance,gate,offset=pan){
    const turn=azimuth+spin,angle=min(1.56,max(-.24,pitch+tilt));
    const radius=distance*cos(angle);
    const u=x+radius*sin(turn),v=z+radius*cos(turn);
    camera.position.set(u,max(ctx.height(u,v)+.59,y+distance*sin(angle)),v);
    camera.lookAt(x,y,z);
    const span=gate/zoom;
    const h=span/(2*hypot(radius,camera.position.y-y));
    camera.fov=2*atan(h)*180/PI;
    camera.rotateX(-atan(2*h*offset));
  }

  if(mode==='above'){
    // Rotate the long axis into the tall dimension on a phone. Bound
    // the entire group in camera coordinates, including the stragglers.
    const yaw=portrait*PI/2+spin,c=cos(yaw),s=sin(yaw);
    let left=Infinity,right=-Infinity,near=-Infinity,far=Infinity;
    for(const a of animals){
      const u=a.x*c-a.z*s,v=a.x*s+a.z*c;
      left=min(left,u);right=max(right,u);near=max(near,v);far=min(far,v);
    }
    const u=(left+right)/2,v=(near+far)/2;
    const x=u*c+v*s,z=v*c-u*s;
    // The notes take more room on a phone. Fit the map inside the
    // visible interval, leaving space for the markers at either end.
    const {top=.12,bottom=.7,room=1}=state;
    const span=max((right-left+8)/(.89*aspect*room),(near-far+5)/max(.2,bottom-top),36);
    const shift=span*aspect*(1-room)*.5;
    frame(x+shift*c,ctx.height(x,z)+.8,z-shift*s,yaw-spin,1.53,max(44,1.15*span),span,(1-top-bottom)/2);
    return;
  }
  if(mode==='zebra'){
    // Head-height look behind, then follow the animal's turn. The
    // horizon is stabilised independently of the leg cycle.
    const flee=ease(first.noticedAt+.29,first.fleeAt+1.06,t);
    const eye=ctx.height(first.x,first.z)+first.size*(1.82-.89*first.graze-.14*first.run);
    const bearing=atan2(first.x-cat.x,first.z-cat.z);
    const forward=mix(bearing,1.5*PI+first.angle,flee);
    // As the pursuer changes direction the first zebra can see the
    // chase alongside it, then watch the distance open up behind it.
    // Keep the angles unwrapped for a single continuous glance.
    const target=find(hunt.finalId);
    const glance=ease(hunt.switchTime+1.17,hunt.finish+.04,t);
    const escape=ease(hunt.finish+.64,hunt.finish+4.7,t);
    const quarry=atan2(first.x-target.x,first.z-target.z);
    const back=2*PI+mix(quarry,bearing,.47*(1-escape))-.15*escape;
    const yaw=mix(forward,back,glance)+spin;
    const pitch=-.079-first.graze*.063+tilt;
    camera.position.set(first.x,eye,first.z);
    camera.rotation.set(pitch,yaw,0,'YXZ');
    const gate=mix(.34+.066*first.graze,1.12-(.31-.15*portrait)*glance,flee);
    camera.fov=2*atan(gate/(2*zoom*min(1,aspect*1.68)))*180/PI;
    return;
  }

  const y=ctx.height(cat.x,cat.z);
  if(mode==='lion'){
    const sprint=ease(hunt.launch-.6,hunt.launch+1,t)*(1-ease(hunt.finish-1,hunt.finish+1,t));
    const gate=mix(2.33,3.62,sprint);
    frame(cat.x+.35+.31*sprint,y+.62,cat.z,.57-.77*sprint-.36*t/hunt.duration,.079+.054*sprint,
      7.7+3.8*sprint,max(gate,(3.49+sprint*.8)/aspect));
    return;
  }

  if(t<hunt.alarm-2.45){
    // Grass-level approach, holding the eyes while the camera slides
    // from a three-quarter portrait to a view of the shoulder.
    const u=ease(0,hunt.alarm-2.45,t);
    frame(cat.x+.39,y+.56-.128*u,cat.z,1.13-.71*u,.052,8.1-u,
      max(1.73-.26*u,(2.36+.46*u)/aspect));
  }else if(t<hunt.alarm-1.2){
    // Reveal the herd along the lioness's line of sight.
    const u=ease(hunt.alarm-2.45,hunt.alarm-1.2,t);
    frame(cat.x+1.1,y+.78,cat.z,-1.33+.036*u,.092-.013*u,6.2,
      max(3.74,3.28/aspect),.063);
  }else if(onFirstZebra(hunt,t)){
    const u=ease(hunt.alarm-.08,firstCut(hunt),t);
    const alert=ease(hunt.alarm-.02,hunt.alarm+.33,t);
    const head=ctx.height(first.x,first.z)+.814+.206*alert;
    frame(first.x-.24+.76*u,head,first.z,-.58+.32*u,.064+.06*u,9.2+u*4,
      max(2.72+.49*alert+2.62*u,(2.34+2.36*u)/aspect));
  }else if(t<hunt.launch+1.91){
    // Match the direction of the fleeing zebra. Stay low through the
    // first bound, then cut on the shoulder as the chase opens out.
    const u=ease(firstCut(hunt),hunt.launch+1.91,t);
    frame(cat.x+.42+.34*u,y+.49+.14*u,cat.z,.37-.58*u,.04+u*.037,7.6+2.2*u,
      max(2.08+u*1.26,(3.27+1.33*u)/aspect));
  }else if(t<hunt.finish+2.04){
    // Follow behind the lioness as the herd splits, then swing into a
    // broadside run. On a phone, look down the line of pursuit longer.
    const u=ease(firstCut(hunt),hunt.finish+.12,t);
    const prior=find(hunt.originalId)??first,next=find(hunt.finalId)??prior;
    const turn=ease(hunt.switchTime-.64,hunt.switchTime+.74,t);
    const dx=mix(prior.x,next.x,turn)-cat.x,dz=mix(prior.z,next.z,turn)-cat.z;
    const arc=mix(.26+u*.97,.074+u*.26,portrait);
    // Settle onto the original line of travel. Following the changing
    // bearing here would pan away the very swerve that saves the zebra.
    const peel=hunt.escape?ease(hunt.escape.t-2.09,hunt.escape.t-.04,t):0;
    const yaw=mix(arc-PI/2-atan2(dz,dx),(hunt.escape?.angle??0)-.86-.56*portrait,peel);
    const along=-dx*sin(yaw)-dz*cos(yaw),across=dx*cos(yaw)-dz*sin(yaw);
    const distance=8.9+along*.56+4.8*u+portrait*4;
    const pitch=mix(.067+.053*sin(PI*u)+.071*portrait,.366+.092*portrait,peel);
    const room=3.6-portrait*1.3+sin(arc)*1.7-(1.19-.71*portrait)*peel;
    const gate=max(4.92+(.49+5.86*portrait)*peel,(Math.abs(across)+room)/aspect/.89,along*pitch+4.3);
    const weight=.47-.11*along/distance;
    const x=cat.x+dx*weight,z=cat.z+dz*weight;
    frame(x,ctx.height(x,z)+.8,z,yaw,pitch,distance,gate);
  }else{
    const u=ease(hunt.finish+1.8,hunt.duration,t);
    frame(cat.x+.36,y+.69,cat.z,.42+.54*u,.071,10-u*1.3,
      max(2.72-.8*u,(3.62-.59*u)/aspect));
  }
}
