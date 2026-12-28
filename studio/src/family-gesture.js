import {Vector3,Quaternion} from 'three';

// Attention travels from the head into the ear margins and the trunk.
// Use the same clock as the steps, including while the feet are still.
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
export function familyGesture({age,small,side},head,face){
  const pulse=(a,b,c,d)=>smooth((age-a)/(b-a))*(1-smooth((age-c)/(d-c)));
  const listen=pulse(9.16,9.77,10.08,11.64);
  const nose=pulse(4.91,6.38,8.99,9.7);
  const call=pulse(7.31,9.41,11.74,13.68);
  const touch=pulse(11.82,13.83,15.5,17.44);
  const bow=pulse(9.59,12.53,14.85,16.67);
  if(small){
    head.rotation.z+=.192*listen-.096*nose+.12*touch;
    head.rotation.y+=side*(.26*listen-.21*nose+.29*touch);
  }else{
    head.rotation.y-=side*(.85*call+.8*touch+.128*bow);
    head.rotation.z+=.078*call-.043*touch-.106*bow;
    // Roll the near tusk clear as the calf lifts its forehead.
    head.rotateX(-side*.057*bow);
  }
  for(let i=0;i<2;i++){
    const s=i?1:-1;
    face.ears[i].rotation.y+=s*(small?.32*listen:.32*call-.28*bow);
    face.folds[i].rotation.y-=s*(small?.12*listen:.13*call+.22*bow);
  }
  face.joints.forEach((j,i)=>{
    const k=i/(face.joints.length-1);
    if(small){
      j.rotation.z+=listen*(.028+.066*k*k);
    }else{
      j.rotation.z+=call*(.029+.08*k*k);
      j.rotation.z+=touch*(.03+.058*k*k);
      j.rotation.x-=side*touch*.035;
    }
  });
}

// A brief brush against the calf's temple. Both animals may be on
// sloping ground, with different head heights and breathing phases.
// Steer the existing curl from the wrist, keeping every segment's length.
const goal=new Vector3(),tip=new Vector3(),toward=new Vector3(),from=new Vector3();
const rotation=new Quaternion(),rest=[];
export function greetCalf(mother,calf,{age,side}){
  const reach=smooth((age-12.02)/1.84)*(1-smooth((age-14.81)/1.47));
  if(!reach)return;
  const joints=mother.trunk,end=joints.at(-1);
  // Use head separation for the falloff. Measuring from a curling
  // tip would accelerate the release as the mother turns away.
  const gap=mother.head.getWorldPosition(tip).distanceTo(calf.head.getWorldPosition(goal));
  const weight=reach*(1-smooth((gap-2.54)/1.27));
  if(!weight)return;
  const offset=1.11-.26*smooth((age-13.61)/.53)+2.27*(1-reach);
  calf.head.localToWorld(goal.set(.66,.52,-side*offset));
  for(let i=4;i<joints.length-1;i++)(rest[i]??=new Quaternion()).copy(joints[i].quaternion);
  for(let sweep=0;sweep<8;sweep++){
    for(let i=4;i<joints.length-1;i++){
      const joint=joints[i];
      end.getWorldPosition(tip);
      joint.worldToLocal(from.copy(tip)).normalize();
      joint.worldToLocal(toward.copy(goal)).normalize();
      rotation.setFromUnitVectors(from,toward).premultiply(joint.quaternion);
      joint.quaternion.rotateTowards(rotation,.065);
    }
  }
  for(let i=4;i<joints.length-1;i++)joints[i].quaternion.slerp(rest[i],1-weight);
}
