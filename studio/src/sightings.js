import {Vector3,Object3D} from 'three';

// Pairs stay attached to the same rig. A pooled rig can acquire a new owner,
// so store its individual ID as well as the attachment point when following.
// A neck joint pivots at the shoulder. Put the optical reference
// closer to the eyes. The face may turn without the animal taking a step.
export function landmarks(species,body,head){
  if(head&&(species==='Lion'||species==='Leopard'||species==='Elephant')){
    const mark=new Object3D();
    mark.name='eye-line';mark.userData.focusPoint=true;
    if(species==='Elephant')mark.position.set(.72,.125,0);
    else mark.position.set(.451,.191,0);
    head.add(mark);head=mark;
  }
  return [{species,object:body,body,head},{species,object:head,body,head}];
}
export function tagOf(p){
  return {id:p.animal?.id,body:p.body||p.object,species:p.species};
}
export function same(tag,p){
  if(!p||!tag||tag.species!==p.species)return false;
  return tag.id!=null?p.animal?.id===tag.id:(p.body||p.object)===tag.body;
}
// Each open view has one optical subject. Carry its identity to the
// next exposure, even if another subject passes nearer the frame centre.
let priority=null;
export function focusOn(tag){priority=tag}
export function chosenForFocus(p){return same(priority,p)}
const offset=new Vector3();
const position=new Vector3();
const centre=new Vector3();
// Approximate dimensions in rig space. The marks ride the animated trunk,
// neck and head. Together with the projected feet they bound a tap, without
// a screen full of floating icons or a ray test of every blade of grass.
const sizes={
  'Cattle egret':[.48,1.02,.204],
  'White-backed vulture':[.57,2.22,.56],
  Giraffe:[5.32,3.15,1.06],Zebra:[1.85,2.58,.63],Wildebeest:[1.6,2.37,.69],
  Elephant:[3.32,5.75,1.32],Lion:[1.15,2.25,.52],Leopard:[.86,1.68,.47],
  Hippo:[1.62,3.15,1.01],Crocodile:[.55,3.9,.45],'Spotted hyena':[1.03,1.57,.42],
  'Thomson’s gazelle':[1.08,1.32,.36],Weaver:[.19,.21,.11],'Lilac-breasted roller':[.28,.38,.13]
};
const dimensions=p=>sizes[p.species]||[1.4,2.24,.56];
const clip=n=>Math.max(0,Math.min(1,n));
export function projectWildlife(subjects,eye,time,optics,above=false){
  const result=[];
  // Read matrices *after* drawing so pose, sway, vehicle suspension, zoom
  // and perspective always match the frame a visitor has under a finger.
  const f=eye.projectionMatrix.elements[5];
  centre.setFromMatrixPosition(eye.matrixWorld);
  for(const s of subjects){
    position.setFromMatrixPosition(s.object.matrixWorld);
    const distance=position.distanceTo(centre);
    if(distance<.15||distance>(s.animal?.passage?222:above?205:137))continue;
    position.applyMatrix4(eye.matrixWorldInverse);
    const depth=-position.z;
    if(depth<=.05)continue;
    position.applyMatrix4(eye.projectionMatrix);
    // Retain off-screen landmarks for a moment while a lens centres and
    // when a fast animal leaves the narrowest angle of view.
    const {x,y}=position;
    const score=Math.hypot(x*eye.aspect,y);
    const scale=s.body?offset.setFromMatrixScale(s.body.matrixWorld).y:1;
    const point={...s,score,distance,x,y,scale,unit:f*scale/depth};
    result.push(point);
  }
  result.sort((a,b)=>a.score-b.score);
  const pairs=new Map();
  for(const p of result)if(p.body){
    const mate=pairs.get(p.body);
    if(mate){p.mate=mate;mate.mate=p}
    else pairs.set(p.body,p);
  }
  optics?.sight(result,eye,time);
  return result;
}
const bodyOf=p=>p.body&&p.body!==p.object?p.mate||p:p;
const headOf=p=>p.head&&p.head!==p.object?p.mate||p:p;
const covered=p=>!!p.obscured&&(!p.mate||p.mate.obscured);
const inside=p=>Math.abs(p.x)<1.01&&Math.abs(p.y)<1.01;
const segment=(x,y,a,b,c,d)=>{
  const dx=c-a,dy=d-b;
  const k=clip(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1));
  return Math.hypot(x-a-k*dx,y-b-k*dy);
};
export function underPointer(items,x,y,w,h,touch=false){
  let winner,rank=Infinity;
  for(const p of items){
    if(p!==bodyOf(p)||covered(p))continue;
    const q=headOf(p);
    const [height,width,bulk]=dimensions(p);
    const u=p.unit*h*.5,hh=height*u;
    if(hh<3&&!(p.species==='White-backed vulture'&&width*u>5.8))continue;
    const bx=(p.x+1)*w*.5,by=(1-p.y)*h*.5;
    const hx=(q.x+1)*w*.5,hy=(1-q.y)*h*.5;
    const pad=touch?21:Math.min(16,9+hh*.06);
    const side=Math.min(1,Math.abs(hx-bx)/(u*width*.36));
    const rump=u*width*(.18+.24*side),sign=hx>bx?-1:1;
    const chest=bx-sign*rump*.52,hip=bx+sign*rump;
    const trunk=segment(x,y,chest,by,hip,by)-u*bulk*.72;
    const neck=segment(x,y,bx,by,hx,hy)-u*bulk*(p.species==='Giraffe'?.3:.58);
    const nose=Math.hypot(x-hx,y-hy)-u*bulk*.69;
    const foot=by+hh*(p.species==='Giraffe'?.43:.53)*(1-.66*(p.animal?.rest||0));
    const legs=Math.min(segment(x,y,chest,by,chest,foot),segment(x,y,hip,by,hip,foot))-u*bulk*.24;
    const gap=Math.min(trunk,neck,nose,legs);
    if(gap>pad)continue;
    // A broad torso can project underneath a much smaller animal.
    // Cap the bonus for being deep inside its outline and honour a
    // direct tap on a visible bird, even when the wings cross a flank.
    const bird=p.species==='Cattle egret'&&!p.obscured&&gap<Math.min(touch?8:4,u*.071);
    const score=Math.max(-12,gap)+Math.min(16,p.distance*.14)-(bird?21:0);
    if(score<rank){rank=score;winner=nose<Math.min(trunk,neck)?q:p}
  }
  return winner;
}

// A deliberate tap always wins. With the toolbar, prefer the last animal
// still in frame, or a clearly visible near subject. Leave open views alone.
export function bestInView(items,previous,preferredId){
  let best,score=Infinity;
  for(const p of items){
    if(!inside(p)||covered(p))continue;
    const [height,width]=dimensions(p);
    // A crocodile at the surface presents a long, low silhouette. Its
    // height alone rejects a clearly visible subject on a narrow phone.
    const span=(p.species==='White-backed vulture'?width:p.species==='Crocodile'?Math.max(height,width*.5):height)*p.unit;
    const intended=preferredId&&p.animal?.id===preferredId&&!p.obscured&&Math.abs(p.x)<.9;
    if(!intended&&(span<.044||p.distance>117))continue;
    if(same(previous,p))return p;
    const rank=p.score*.71+1/(span+.12)*.26+Math.abs(p.y)*.18+(p.obscured?.53:0)-(intended?.79:0);
    if(rank<score){score=rank;best=p}
  }
  return best;
}
export function framingPower(p,eye,zoom){
  const [h,w]=dimensions(p);
  // A phone has extra headroom. Frame from horns to feet, also allowing
  // for a turn broadside and for the field above and below a running animal.
  const portrait=Math.min(1,eye.aspect/(p.species==='Giraffe'?1.13:1.25));
  const vertical=(p.species==='Elephant'?.94:1.06)*Math.min(1,eye.aspect*2.07);
  // Looking straight over the balloon rail, nose to tail can occupy
  // the frame vertically. Leave the horns and the shadow in the picture.
  const fromAbove=clip((-eye.rotation.x-.46)/.79);
  const span=h+Math.max(0,w*1.17-h)*fromAbove;
  const across=p.species==='Crocodile'?1.99:1.61;
  const ideal=Math.min(vertical/(span*p.unit),across*portrait/(w*p.unit))*zoom;
  return Math.round(Math.max(1.5,Math.min(p.species==='White-backed vulture'||p.species==='Cattle egret'?14:p.species==='Lion'||p.species==='Leopard'?11:8,ideal))*10)/10;
}
export function aimFor(p,eye){
  const a=bodyOf(p),b=headOf(p);
  // A full-height subject keeps its feet. At higher magnification let
  // the head stay near the middle rather than cropping off the eyes.
  const [h,w]=dimensions(a);
  const close=clip((Math.max(h,w*.67)*a.unit-.99)*1.26);
  const x=a.x+(b.x-a.x)*(.28+.69*close);
  const y=a.y+(b.y-a.y)*(.23+.74*close)-(a.species==='Elephant'?.31:a.species==='Giraffe'?.13:.065)*a.unit*(1-close);
  const m=eye.projectionMatrix.elements,tilt=eye.rotation.x;
  const dx=x/m[0],dy=y/m[5];
  const horizontal=Math.cos(tilt)-dy*Math.sin(tilt);
  const turn=Math.atan2(dx,Math.max(.04,horizontal));
  const pitch=Math.atan2(Math.sin(tilt)+dy*Math.cos(tilt),Math.hypot(dx,horizontal))-tilt;
  return {dx:turn,dy:pitch};
}
