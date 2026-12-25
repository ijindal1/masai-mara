import {Vector3,Matrix4} from 'three';
import {person} from './company.js';
import {roll} from './album.js';

const point=new Vector3(),inverse=new Matrix4();
// Props are specified in the same metre frame as the visitor and their
// meshes. Project on demand so targets follow a pan, resize or change in
// aspect ratio. Clamp a small prop to a finger-sized hit area.
function tester(eye,x,y,rect,hint){
  const px=x-rect.left,py=y-rect.top;
  const f=eye.projectionMatrix.elements[5]*rect.height*.5;
  inverse.copy(eye.matrix).invert();
  let closest=Infinity,action,label;
  return {
    test(pos,radius,choose,name='',limit=6){
      point.fromArray(pos).applyMatrix4(inverse);
      const d=-point.z;
      if(d<=.04||d>limit)return;
      const cx=rect.width*.5+point.x*f/d,cy=rect.height*.5-point.y*f/d;
      const r=Math.max(23,radius*f/d);
      const distance=Math.hypot(cx-px,cy-py);
      if(distance<=r&&distance/r<closest){action=choose;closest=distance/r;label=name}
    },
    result(){if(action&&label)hint?.(label);return action}
  };
}
export function reachGuest(w,eye,x,y,rect,{meet,book,moment,atlas,hint}){
  const {test,result}=tester(eye,x,y,rect,hint);
  const at=(u,v,max)=>Math.hypot(w.x-u,w.z-v)<max;
  if(w.approach||w.handover)return;
  if(at(1.06,-12.57,2.45)&&!w.moment){
    if(!w.hasKey){
      test([2.33,1.16,-12.777],.135,w.register,'Take key 17');
      test([2.346,1.16,-12.859],.11,w.register,'Take key 17');
    }
    if(atlas)test([2.316,1.16,-12.479],.137,atlas,'Open the Mara map');
    test([2.148,1.218,-12.205],.145,()=>meet('desk'),'Talk to Grace');
    test([2.178,1.191,-13.32],.244,()=>w.hasKey?meet('desk'):w.register(),w.hasKey?'Talk to Grace':'Check in');
  }
  if(at(38,-84.31,2.24)&&!w.moment){
    const enter=()=>w.unlocked?w.go('room'):w.useKey();
    const action=w.unlocked?'Step inside':w.hasKey?'Unlock Tent 17':'Go to reception';
    for(const s of [-1,1]){
      test([38+.15*s,1.647,-86.013],.23,enter,action);
      test([38+.36*s,2.19,-86.157],.52,enter,action);
    }
    test([38,3.05,-86.11],.239,enter,action);
  }
  if(w.unlocked&&w.z< -86.2&&at(38,-89.1,4.7)){
    if(roll.length)test([37.55,1.38,-92.75],.33,book,'Open your photos');
    test([40.34,1.58,-92.15],.62,book,'Open your journal');
    const relax=()=>w.night?w.sleep():w.dusk?w.go('fire'):w.restHere();
    const next=w.night?'Sleep until sunrise':w.dusk?'Walk to the fire':'Rest until sunset';
    test([35.85,1.29,-91.95],1.15,relax,next);
    test([35.85,1.46,-92.8],1,relax,next);
    test([38,1.94,-86.1],.94,()=>w.go('deck'),'Step onto the deck');
  }
  if(!w.moment&&at(-2,-51,5.45)){
    test([-2,.58,-51],1.13,()=>w.dusk?moment('fireside'):w.setSun(1080),w.dusk?'Sit by the fire':'Stay until sunset');
  }
  if(!w.moment||w.moment==='quiet'||w.moment==='fireside'){
    for(const id of ['desk','drinks','welcome','driver','naturalist','pool','dining','escort','birdwalk']){
      if(w.night&&['naturalist','driver','pool','birdwalk'].includes(id)||w.nature&&id==='naturalist')continue;
      const p=person(id,w);
      if(!p||!at(p.x,p.z,id==='pool'?7.35:id==='escort'?6.8:4.2))continue;
      const visit=()=>meet(id),name='Talk to '+p.name;
      test([p.x,p.height,p.z],.215,visit,name);
      test([p.x,p.height-.38,p.z],.30,visit,name);
      test([p.x,p.height-.79,p.z],.24,visit,name);
    }
  }
  if(w.moment==='pool')test([-30.2,.2,-45.7],3.6,w.action,'Swim',13);
  if(!w.moment&&at(-26,-36,3.6))test([-27.1,.05,-45],4.22,()=>moment('pool'),'Sit by the pool',14);
  if(!w.moment&&at(-26,-63,3.5))test([-30,.79,-60],1.66,()=>moment('lunch'),'Join the table');
  return result();
}
export function reachPicnic(stop,eye,x,y,rect,{tea,meet,glasses,hint}){
  const {test,result}=tester(eye,x,y,rect,hint);
  const mug=stop.mug.position,bin=stop.fieldGlasses.position;
  test([mug.x-.436,mug.y+.056,mug.z-.078],.105,tea,'Share tea');
  test([mug.x-.795,mug.y+.084,mug.z-.026],.196,tea,'Share tea');
  test([bin.x,bin.y+.048,bin.z],.137,glasses,'Use the binoculars');
  test([1.25,1.18,-1.35],.44,meet,'Talk to Naserian');
  return result();
}
