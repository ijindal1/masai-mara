// Calls originate at the animal's position when it called, even after it
// has bolted. Distances and reaction strengths are tuning values. The
// ordering of reactions is informed by Palmer & Gross (2018).
const {min,max,abs,hypot,cos,sin,atan2}=Math;
const smooth=u=>u<0?0:u>1?1:u*u*(3-2*u);
export function warningAt(q,after,day){
  const zebra=q.kind==='Zebra';
  const radius=(zebra?143:108)*(day.wet?.66:1)*(day.afterDark?1.11:1);
  return {x:q.x,z:q.z,kind:q.kind,id:q.id,group:q.group,after,radius,zebra};
}
export function hear(call,x,z){
  const distance=hypot(call.x-x,call.z-z);
  if(distance>call.radius)return;
  const age=call.after-distance/343;
  if(age<0)return;
  return {distance,age,strength:1-smooth((distance/call.radius-.61)/.39)};
}
export function reactions(calls,animals){
  for(const q of calls)for(const a of animals){
    if(a.group===q.group||a.run>.12||a.threat||a.spar>.06||a.passage||a.alarm)continue;
    if(a.kind!=='Zebra'&&a.kind!=='Wildebeest'&&a.kind!=='Thomson’s gazelle'&&!a.browse)continue;
    if(abs(a.x-q.x)>q.radius||abs(a.z-q.z)>q.radius)continue;
    const reception=hear(q,a.x,a.z);
    if(!reception)continue;
    const delay=.11+.072*a.phase+(a.young?.23:0);
    const age=reception.age-delay;
    const k=q.zebra?1:a.kind==='Zebra'?.39:.89;
    const time=(3.6+.43*a.phase)*k;
    if(age<0||age>time)continue;
    const weight=k*reception.strength*smooth(age/.34)*smooth((time-age)/1.13);
    if(weight<.03||(a.listen??0)>weight)continue;
    const turn=atan2(a.z-q.z,q.x-a.x)-a.angle;
    const target=min(1,max(-1,atan2(sin(turn),cos(turn))));
    a.listen=weight;
    a.look+=(target-a.look)*weight;
    a.graze*=1-weight;
    a.listeningFor=q.kind;
    if(weight>.61&&(a.activity==='feed'||a.activity==='browse'))a.activity='listen';
  }
}
export function closestWarning(ctx,driver){
  let closest;
  for(const event of ctx.warnings??[]){
    const at=hear(event,driver.x,driver.z);
    if(!at||at.age>12||at.strength<.02)continue;
    if(!closest||at.age<closest.age)closest={...event,...at};
  }
  return closest;
}
export function explainCall(call,animals){
  const heard=animals.some(a=>a.listeningFor===call.kind&&a.listen>.16);
  return (call.zebra?'That high whinny was a zebra.':'That sharp, sneezing sound came from a wildebeest.')+' '+
    (heard?'Even the next group has heard it. Look at the heads coming up.':
      'Watch where their ears point. Something has caught their attention.');
}

// Visual response is separate from hearing a call. Grazers on other
// lawns can see a running cat after the call itself has died away. A
// resting lion is a different cue. Distances here tune the simulation.
export function watchForCats(animals){
  for(const cat of animals){
    if(cat.kind!=='Lion'||cat.young||cat.rest>.48)continue;
    const chase=cat.activity==='pursuit'||cat.activity==='stand',stalk=cat.activity==='stalk';
    const reach=chase?78:stalk?31:cat.stride>.2?25:14;
    for(const a of animals){
      if(a.passage||a.threat||a.run>.14||a.spar>.1||a.activity==='stand')continue;
      if(a.kind!=='Zebra'&&a.kind!=='Thomson’s gazelle'&&a.kind!=='Wildebeest'&&a.kind!=='Giraffe')continue;
      const dx=cat.x-a.x,dz=a.z-cat.z;
      if(abs(dx)>reach||abs(dz)>reach)continue;
      const distance=hypot(dx,dz);
      const radius=reach*(.86+.14*sin(a.phase));
      if(distance>=radius)continue;
      const weight=smooth((radius-distance)/(radius*.55))*(1-smooth(cat.rest*1.95));
      if(weight<.04||(a.listen??0)>weight)continue;
      const turn=atan2(dz,dx)-a.angle;
      a.look+=(min(1,max(-1,atan2(sin(turn),cos(turn))))-a.look)*weight*(1-a.stride*.85);
      a.graze*=1-weight;
      if(a.browse&&weight>.3)a.listen=weight;
      if(weight>.43&&a.stride<.34)a.activity='alert';
    }
  }
}
