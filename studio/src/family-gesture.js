import {Vector3,Quaternion} from 'three';

// Attention travels from the head into the ear margins and the trunk.
// Use the same clock as the steps, including while the feet are still.
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
export function familyGesture({age,small,side},head,face){
  const pulse=(a,b,c,d,t=age)=>smooth((t-a)/(b-a))*(1-smooth((t-c)/(d-c)));
  const listen=pulse(9.16,9.77,10.08,11.64);
  const nose=pulse(4.55,6.24,7.93,8.97);
  const alert=pulse(7.82,8.31,8.52,9.49);
  const call=pulse(8.36,9.66,11.74,13.68);
  const touch=pulse(11.82,13.83,14.89,18.02);
  const release=pulse(14.88,15.19,15.54,16.23);
  const bow=pulse(10.14,13.52,14.62,16.28);
  if(small){
    head.rotation.z+=.222*listen-.145*nose+.087*pulse(8.1,8.89,9.11,9.79)+.12*touch;
    head.rotation.y+=side*(.29*listen-.34*nose+.012*touch-.19*release);
  }else{
    const answer=pulse(13.74,14.57,15.04,15.84);
    head.rotation.y-=side*(.921*call+.936*touch+.084*bow);
    head.position.y-=.054*answer;
    head.rotation.z+=.065*bow-.044*answer;
    head.rotation.z+=.093*call-.015*touch-.043*bow;
    // Roll the near tusk clear as the calf lifts its forehead.
    head.rotateX(-side*.057*bow);
  }
  for(let i=0;i<2;i++){
    const s=i?1:-1;
    const {hinge,fold,fringe,lobe,corner}=face.fans[i];
    // The near ear tips back before the mother turns her head.
    const check=s*side<0?.31:.085;
    const lift=small?.32*listen:.32*call-.28*bow+check*alert;
    face.eyes[i].scale.y*=1-(small?.62:.43)*(small?pulse(14.27,14.36,14.39,14.51):pulse(14.43,14.51,14.55,14.64));
    hinge.rotation.y+=s*lift;
    fold.rotation.y-=s*(small?.12*listen:.13*call+.22*bow);
    // The lower edge trails the pinna during a sudden listening
    // gesture too. Evaluate it at the earlier time for deterministic seeks.
    const t=age-(small?.126:.188);
    const delayed=small?.32*pulse(9.16,9.77,10.08,11.64,t)
      :check*pulse(7.82,8.31,8.52,9.49,t)+.32*pulse(8.36,9.66,11.74,13.68,t)-.28*pulse(10.14,13.52,14.62,16.28,t);
    const lag=delayed-lift;
    lobe.rotation.x-=s*.7*lag;
    lobe.rotation.z+=.49*lag;
    fringe.rotation.y+=s*.57*lag;
    corner.rotation.y+=s*.65*lag;
    if(!small){
      const near=s*side<0;
      const relax=pulse(11.29,13.61,15.33,17.59);
      hinge.rotation.y+=s*(near?-.231:.492)*relax;
      fold.rotation.y+=s*(near?-.101:.423)*relax;
      fringe.rotation.y-=side*.078*pulse(11.69,14.07,15.45,17.92);
    }
  }
  face.joints.forEach((j,i)=>{
    const k=i/(face.joints.length-1);
    if(small){
      j.rotation.z+=listen*(.028+.066*k*k)+nose*(.049-.076*k*k);
      // A loose tip trails the uneven first pair of quick steps.
      j.rotation.z+=.017*k*Math.sin(9.6*age-2.2*k)*pulse(10.39,10.86,11.48,12.16);
      j.rotation.z+=.039*k*pulse(6.62,7.31,7.62,8.31);
    }else{
      // Extend the middle section as the shortened walking curl opens.
      if(i>=5&&i<13)j.position.multiplyScalar(1+.141*touch-.018*pulse(15.86,16.29,16.71,17.27));
      j.rotation.z+=call*(.029+.08*k*k);
      j.rotation.z+=touch*(.03+.058*k*k);
      j.rotation.x-=side*touch*.035;
    }
  });
}

// Sweep down from the root and back up to the other animal. Fit the
// hanging arc to the available length, then lay out the original bone
// lengths on it. Both animals keep their footing on uneven ground.
const goal=new Vector3(),start=new Vector3(),delta=new Vector3(),axis=new Vector3();
const parent=new Quaternion(),rotation=new Quaternion(),inverse=new Quaternion();
const from=new Vector3(),toward=new Vector3(),arc=[],lengths=[],weights=[];
function cradle(rig,first,last,target,strength,cheek,side){
  const {trunk:joints,mesh}=rig;
  const length=mesh.scale.x;
  joints[first].getWorldPosition(start);
  delta.subVectors(target,start);
  const span=Math.hypot(delta.x,delta.z);
  let total=0;
  for(let i=first;i<last;i++){
    total+=lengths[i]=joints[i+1].position.length()*length;
    weights[i+1]=total;
  }
  // The middle sections turn slowly. Place the sharper part of the
  // bend towards the tip on the adult and towards the root on the calf.
  for(let i=first;i<last;i++){
    const u=(weights[i+1]-.5*lengths[i])/total;
    weights[i]=cheek?u**1.77:1-(1-u)**1.47;
  }
  // A straight trunk has the greatest reach. Increase the bend until
  // the chord matches the gap and turn the whole arc onto its target.
  const chord=delta.lengthSq();
  let lo=0,hi=4.49,turn,tilt;
  for(let pass=0;pass<13;pass++){
    turn=(lo+hi)*.5;
    let x=0,y=0;
    for(let i=first;i<last;i++){
      const angle=turn*weights[i];
      x+=lengths[i]*Math.cos(angle);y+=lengths[i]*Math.sin(angle);
    }
    if(x*x+y*y<chord)hi=turn;else lo=turn;
    if(pass===12)tilt=Math.atan2(delta.y,span)-Math.atan2(y,x);
  }
  axis.set(delta.x,0,delta.z).normalize();
  (arc[first]??=new Vector3()).copy(start);
  for(let i=first;i<last;i++){
    const q=arc[i+1]??=new Vector3();
    const angle=turn*weights[i]+tilt;
    q.copy(arc[i]).addScaledVector(axis,lengths[i]*Math.cos(angle));
    q.y+=lengths[i]*Math.sin(angle);
  }
  if(cheek){
    // Roll the last few centimetres up and across the forehead.
    const tip=arc[last+3]??=new Vector3();
    cheek.localToWorld(tip.set(.717+2*(1-strength),.421,side*(.537+3.44*strength*(1-strength))));
    for(let i=1;i<=3;i++){
      const q=arc[last+i]??=new Vector3();
      q.lerpVectors(target,tip,i/3);
      if(i<3)q.addScaledVector(delta,-.052);
    }
  }
  joints[first].parent.getWorldQuaternion(parent);
  for(let i=first;i<joints.length-1;i++){
    const joint=joints[i];
    inverse.copy(parent).invert();
    toward.subVectors(arc[i+1],arc[i]).normalize().applyQuaternion(inverse);
    from.copy(joints[i+1].position).normalize().applyQuaternion(joint.quaternion);
    rotation.setFromUnitVectors(from,toward).multiply(joint.quaternion);
    parent.multiply(rotation);
    joint.quaternion.slerp(rotation,strength);
  }
}

export function greetCalf(mother,calf,{age,side}){
  const reach=smooth((age-12.15)/1.69)*(1-smooth((age-14.887)/1.604));
  if(!reach)return;
  const gap=mother.head.getWorldPosition(start).distanceTo(calf.head.getWorldPosition(goal));
  const weight=reach*(1-smooth((gap-3)/1.1));
  if(!weight)return;
  const stroke=smooth((age-13.68)/1.05);
  calf.head.localToWorld(goal.set(.991-.043*stroke+2*(1-weight),-.243+.172*stroke,-side*(.436+.028*stroke+3.44*weight*(1-weight))));
  cradle(mother,4,13,goal,weight,calf.head,-side);
  const reply=weight*smooth((age-13.12)/1.412)*(1-smooth((age-14.99)/.64));
  if(reply){
    mother.trunk[4].getWorldPosition(goal);
    calf.head.getWorldQuaternion(rotation);
    goal.add(axis.set(-.072,-.166,side*.221).applyQuaternion(rotation));
    cradle(calf,2,16,goal,reply);
  }
}
