// An indication is attached to a particular line of dialogue. Keep following
// that individual even if a closer animal arrives in the meantime.
import * as T from 'three';
const {clamp,smoothstep}=T.MathUtils;
const {sin,cos,atan2,abs}=Math;
const V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
const arm=V(),pole=V(),palm=V(),finger=V(),knuckle=V(),up=V(),towards=V(),root=V();
const long=Q(),fore=Q(),touch=Q(),torso=Q(),temp=Q();
const forward=(v,y,p)=>v.set(-sin(y)*cos(p),sin(p),cos(y)*cos(p));

export function cueMotion(){
  let previous,start,amount=0,yaw=0,pitch=0,seat=null,cross=false;
  const now={hand:0,head:0,eyes:0,yaw,pitch};
  return (cue,t,dt,self,speed,conversation=false)=>{
    if(cue!==previous||seat!==self){
      if(seat!==self)amount=0;
      // Give the camera time to turn towards her for a direct question.
      // Spontaneous wildlife reactions still start immediately.
      seat=self;previous=cue;start=t+(cue&&conversation?.92:0);
    }
    const age=t-start,tracking=cue&&age<3.82;
    const seen=tracking?cue():null;
    const inView=seen&&Number.isFinite(seen.yaw+seen.pitch)&&abs(seen.yaw)<1.81;
    // A moving driver scans ahead. A guest at the wheel can still see
    // Naserian indicate a sighting from the adjacent passenger seat.
    const driving=!self&&abs(speed)>.05;
    if(inView){
      if(amount<.001)cross=(self?1:-1)*sin(seen.yaw)>.748;
      const rate=amount<.001?1:1-Math.exp(-dt*12);
      yaw+=(seen.yaw-yaw)*rate;
      pitch+=(clamp(seen.pitch,-.34,.32)-pitch)*rate;
    }
    // Acquire the animal with the eyes first. Give the elbow time to
    // rise before the index straightens and let the hand relax on return.
    const reach=inView?smoothstep(age,.408,1.21)*(1-smoothstep(age,2.51,3.43)):0;
    amount=driving?0:clamp(reach,amount-dt*3.12,amount+dt*2.34);
    now.hand=amount;now.cross=cross;
    now.head=driving?0:Math.max(amount,inView?smoothstep(age,.181,.79)*(1-smoothstep(age,2.77,3.56)):0);
    now.eyes=driving?0:Math.max(now.head,inView?smoothstep(age,.047,.16)*(1-smoothstep(age,2.89,3.57)):0);
    now.yaw=yaw;now.pitch=pitch;
    return now;
  };
}

// Solve the two links from shoulder to wrist. Roll the wrist about the
// index ray until the thumb is up. Use the actual rest pose on each side.
export function pointField(o,self,cue){
  if(cue.hand<.001)return;
  const w=cue.hand,b=o.bones,s=self!==cue.cross?-1:1,side=s<0?'_r':'_l';
  const shoulder=b['upperarm'+side],elbow=b['lowerarm'+side],hand=b['hand'+side];
  const first=b['index_01'+side],second=b['index_02'+side],third=b['index_03'+side];
  const lift=smoothstep(w,0,.86),extend=smoothstep(w,.09,.976);
  const wrist=smoothstep(w,.21,.988),indicate=smoothstep(w,.28,1);
  const aim=forward(towards,cue.yaw,cue.pitch);
  // Lead with the elbow. When indicating something across the cabin,
  // reach from the far shoulder so the fingertip stays clear of the
  // listener. Let the forearm take most of the change in direction.
  pole.set(-s*(cue.cross?.54:.64+.32*s*aim.x),.53+.12*sin(Math.PI*w),1).normalize();
  arm.set(.94*aim.x,.332+.66*aim.y,.96*aim.z+.04).normalize();
  torso.identity();
  for(let p=shoulder.parent;p!==o.group;p=p.parent)torso.premultiply(p.quaternion);
  long.setFromUnitVectors(root.copy(elbow.position).normalize(),up.copy(pole).normalize());
  shoulder.quaternion.slerp(torso.invert().multiply(long),lift);

  // Leave the index finger relaxed at the last joint. Its two proximal
  // segments supply a much steadier reference than the centre of the palm.
  finger.copy(second.position).add(third.position).normalize();
  touch.setFromUnitVectors(finger,aim);
  knuckle.subVectors(first.position,b['pinky_01'+side].position).applyQuaternion(touch);
  knuckle.addScaledVector(aim,-knuckle.dot(aim)).normalize();
  up.set(s*.18,1,0).addScaledVector(aim,-up.dot(aim)).normalize();
  const twist=atan2(palm.crossVectors(knuckle,up).dot(aim),knuckle.dot(up));
  touch.premultiply(temp.setFromAxisAngle(aim,twist));
  // Transfer pronation onto the forearm instead of twisting the wrist.
  fore.setFromUnitVectors(root.copy(hand.position).normalize().applyQuaternion(touch),arm).multiply(touch);
  elbow.quaternion.slerp(temp.copy(long).invert().multiply(fore),extend);
  hand.quaternion.slerp(fore.invert().multiply(touch),wrist);
  for(const [name,curl] of [['index',.015],['middle',.69],['ring',.76],['pinky',.8]]){
    for(const [joint,k] of [['01',.83],['02',1.2],['03',.92]]){
      const finger=b[name+'_'+joint+side];
      finger.quaternion.slerp(temp.setFromAxisAngle(root.set(0,0,1),-s*curl*k),name==='index'?indicate:wrist);
    }
  }
  b['thumb_01'+side].quaternion.slerp(temp.setFromAxisAngle(root.set(1,0,0),.55),wrist);
  b['thumb_02'+side].quaternion.slerp(temp.setFromAxisAngle(root.set(0,1,0),s*.56),wrist);
}
