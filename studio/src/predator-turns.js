// An animal has a direction even when its feet stop. Pick the arc from
// two stable bearings once, including through a backwards step. Blending
// from the instantaneous velocity via an idle pose made a lion spin.
const {PI,sin,cos,atan2,abs,hypot,min,max,ceil}=Math;
const delta=a=>atan2(sin(a),cos(a));
const heading=(a,b)=>atan2(a.z-b.z,b.x-a.x);
const smooth=(a,b,t)=>{let s=min(1,max(0,(t-a)/(b-a)));return s*s*(3-2*s)};
const span=(a,b)=>hypot(b.x-a.x,b.z-a.z);

// Carry angular distance through the paw phase. A cat changing course
// picks up the outside forepaw, then brings the hindquarters round.
function arc(p,t,lo,hi,from,to,prefer=0){
  let turn=delta(to-from);
  if(abs(turn)>2.88&&turn*prefer<0)turn+=2*PI*Math.sign(prefer);
  const u=smooth(lo,hi,t),k=4*u*(1-u);
  if(k>0&&abs(turn)>.055){
    const steps=max(1,ceil(abs(turn)/.72));
    p.pivot={at:u*steps,angle:turn/steps,steps,amount:k*min(1,abs(turn)*1.25)};
    p.headLead=.4*k*turn/min(2.4,max(1,abs(turn)));
  }
  return from+turn*u;
}
function settle(p,t,end,dir,rest,period){
  const duration=1.22+abs(delta(rest-dir))*.91;
  const at=min(end+1.6,period-duration-.07);
  return arc(p,t,at,at+duration,dir,rest);
}
// Once the call has gone up, some animals break before the cat
// launches. A fast burst rides on a slower departure so the herd keeps
// going while the cat slows down. The same clock drives body bearings.
export function flightPace(l,m){
  const early=(m.kind==='Zebra'?.854:.35)+.076*sin(m.phase)+(l.cat.lead||0);
  const start=Math.max(l.cat.alarm+.64,l.depart-early+m.delay*.164);
  const portion=Math.min(.873,(64+3.41*sin(m.phase))/l.len);
  const sprint=portion*l.len/(m.kind==='Zebra'?9.71:8.86);
  const duration=min(l.duration/m.pace,l.period-start-6);
  const durationHome=Math.max(sprint*1.8,duration*(1-portion)+sprint*.78);
  return {start,portion,sprint,duration:Math.min(l.period-start-4,durationHome)};
}
export function course(l,m,t,p,rest,hunter){
  const c=l.cat,depart=l.depart;
  if(hunter){
    if(!c.stalk){
      const d=span(c.hide,c.den);if(d<.02)return rest;
      const dir=heading(c.hide,c.den),end=depart+min(l.period-depart-1,max(12,d/1.93));
      if(t<depart)return arc(p,t,depart-1.2-.91*abs(delta(dir-rest)),depart,rest,dir);
      return settle(p,t,end,dir,rest,l.period);
    }
    const approach=heading(c.hide,l.from),duel=c.duel;
    const duration=c.chase?c.duration:0;
    const takeoff=duel?duel.axis:c.chase?heading(c.launch,c.end)-atan2(4.4,span(c.launch,c.end)):approach;
    if(t<2.67)return arc(p,t,.03,2.67,rest,approach);
    if(t<depart)return arc(p,t,depart-.5-.74*abs(delta(takeoff-approach)),depart,approach,takeoff);
    if(duel){
      const {axis,closing,flank,quit}=duel;
      const u=t-depart-closing;
      // The forequarters face the bull through the dodge. The side step
      // puts the cat at an oblique angle to it, looking back at the horns.
      const slip=smooth(.637,1.36,u);
      const evade=axis+flank*.45*slip;
      const exit=heading(quit,c.den);
      if(u<6.4)return arc(p,u,3.45,6.4,evade,exit);
      const end=depart+closing+6.4+min(l.period-depart-closing-7.5,max(14,span(quit,c.den)/1.87));
      return settle(p,t,end,exit,rest,l.period);
    }
    const end=c.chase?c.end:c.launch;
    const axis=heading(c.launch,end);
    const dist=span(c.launch,end);
    if(t<depart+duration)return axis-atan2(4.4*(1-2*(p.runMeters||0)/max(.1,dist)),dist);
    const face=c.chase?axis+atan2(4.4,dist):approach;
    const leave=depart+duration+7;
    const retreat=heading(end,c.den);
    if(t<leave)return arc(p,t,leave-1.19-.78*abs(delta(retreat-face)),leave,face,retreat);
    return settle(p,t,leave+min(44,max(8,span(end,c.den)/2.1)),retreat,rest,l.period);
  }
  const contested=c?.duel&&c.target===m.i?c.duel:null;
  const startled=c?.stalk;
  const escape=c?.chase&&!contested?flightPace(l,m):null;
  const start=escape?.start??(depart+(contested?0:m.delay*(startled?.19:1)));
  const travel=escape?.duration??min(l.duration/m.pace,l.period-start-6);
  if(l.len<.1)return rest;
  const bend=l.curve+sin(m.phase)*min(1.15,l.len*.04);
  const dir=contested?heading(contested.launch,contested.brace):l.axis-atan2(4*bend,l.len);
  if(t<start){
    const turn=abs(delta(dir-rest)),wait=startled?.42+.42*turn:1.17+turn;
    return arc(p,t,start-wait,start-.012,rest,dir);
  }
  if(contested){
    const {axis,flank,sprintTime,closing,brace,target}=contested;
    const elapsed=t-depart,u=elapsed-closing;
    // Turn before the stop. Keep this choice of arc even as the front
    // feet brake and the measured velocity falls through zero.
    const look=axis+PI;
    if(elapsed<sprintTime+.55)return arc(p,elapsed,sprintTime-.72,sprintTime+.55,dir,look);
    const horns=look-.34*flank*smooth(.634,1.25,u);
    const exit=heading(brace,target);
    if(u<4.8)return arc(p,u,3.1,4.8,horns,exit,delta(dir-look));
    const leg=span(brace,target),fast=min(21,leg*.71)/7.1;
    const slow=min(l.period-depart-closing-6.9-fast,max(4,(leg-fast*7.1)/1.84));
    return settle(p,t,depart+closing+4.8+fast+slow,exit,rest,l.period);
  }
  const end=start+travel;
  const tangent=l.axis-atan2(4*bend*(1-2*min(1,p.phase/l.len)),l.len);
  if(t<end)return tangent;
  return settle(p,t,end,tangent,rest,l.period);
}
