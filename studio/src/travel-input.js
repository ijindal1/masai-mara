// Wheel events come in pixels, lines or pages. Convert once, then feed
// additional time to the current path. The last pulse is scoped to that
// path so inertial trackpad events cannot accept a key or board a vehicle.
const limit=(x,m)=>Math.max(-m,Math.min(m,x));
export function wheelPixels(event,screen=840){
  if(event.ctrlKey||event.metaKey||event.altKey||Math.abs(event.deltaX)>Math.abs(event.deltaY)*1.25)return 0;
  const y=event.deltaY*(event.deltaMode===1?26:event.deltaMode===2?Math.min(640,screen):1);
  return Number.isFinite(y)?limit(y,640):0;
}
const rate={
  path:[.012,5.8],walk:[.0092,4.65],ride:[.015,6.9],
  trail:[.027,12],jeep:[.013,4.65],night:[.013,4.1],replay:[.0108,4.5]
};
export function travelInput(reduce=false){
  let due=0,owner='',until=-1;
  const clear=()=>{due=0;owner=''};
  return {
    stop(when){if(when!==undefined&&owner)until=when+.18;clear()},
    push(id,px,t){
      if(!rate[id]||!px||until>t)return false;
      if(owner!==id||due*px<0)clear();
      owner=id;
      const [scale,max]=rate[id],cap=reduce?Math.min(max,2.27):max;
      due=limit(due+px*scale,cap*.68);
      return true;
    },
    take(id,dt){
      if(id!==owner||!rate[id]){clear();return 0}
      const cap=reduce?Math.min(2.27,rate[id][1]):rate[id][1];
      const part=limit(due*(1-Math.exp(-dt*13)),cap*dt);
      due-=part;
      if(Math.abs(due)<.003)clear();
      return part;
    }
  };
}

// The same control travels with the visitor. Stop accelerating as soon
// as the selected walk, passenger leg or driver changes.
export function travelPace(focus){
  let fast=false,owner='';
  const b=document.createElement('button');
  b.className='glass';b.id='speedUp';b.type='button';b.hidden=true;
  b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4.5 5 7 7-7 7M13 5l7 7-7 7" stroke-width="2.6"/></svg><span>3×</span>';
  const set=value=>{
    fast=value;
    b.setAttribute('aria-pressed',String(fast));
    b.title=fast?'Return to normal speed':'Fast forward at 3× speed';
    b.setAttribute('aria-label',b.title);
  };
  b.onclick=()=>{set(!fast);focus()};
  set(false);
  return {
    stop(){if(fast)set(false)},
    boost(leg,anchor,dt){
      if(owner!==leg){
        owner=leg;set(false);
        if(leg&&anchor)anchor.after(b);
        b.hidden=!leg||!anchor;
      }
      return fast&&leg?dt*2:0;
    }
  };
}
