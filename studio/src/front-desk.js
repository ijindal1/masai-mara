// Grace finishes looking over the ledger, catches the guest's eye,
// indicates the key, then looks down to slide it towards them. The
// movement follows their actual distance, conversation and handover.
import {MathUtils} from 'three';
const {lerp,smoothstep}=MathUtils;
const {sin,cos}=Math;
const between=(s,a,b,c,d)=>smoothstep(s,a,b)*(1-smoothstep(s,c,d));
export function receptionPose(o,w,dt,dist,facing,contact,talk,t){
  const h=w?.handover,near=dist<2.48&&Math.abs(facing)<.93;
  o.atDesk=near?(o.atDesk||0)+dt:0;
  const arrive=o.atDesk,phase=t+o.seed;
  const nod=between(arrive,.32,.73,.74,1.16);
  const show=h?0:!w?.hasKey?between(arrive,1.49,2.24,2.73,3.67):0;
  const hand=h?.time??-1;
  const direction=!w?.night&&w?.hasKey?between(hand,2.84,3.48,3.61,4.46):0;
  const headToKey=h?between(hand,-.12,.46,1.49,2.61):show;
  const turnAway=1-smoothstep(dist,2.57,4.9);
  // Waiting for a guest to choose a walk can take minutes. Check the
  // register occasionally. A question or a reach for the key takes over.
  const waiting=between(arrive,6.57,7.56,9.58,10.94)
    +smoothstep(arrive,14,16)*smoothstep(sin(phase*.381+.54*sin(phase*.78)),.49,.871);
  const reading=lerp((1-turnAway)*(.81+.18*sin(phase*.88)),.87,waiting);
  const read=talk||h?0:reading;
  const attend=Math.min(1,Math.max(0,turnAway));
  o.down=lerp(o.down||0,.92*headToKey+read,1-Math.exp(-dt*7.9));
  o.indicate=lerp(o.indicate||0,show,1-Math.exp(-dt*9.4));
  o.bend=lerp(o.bend||0,read,1-Math.exp(-dt*5.6));
  o.grin=.016+attend*(.042+.019*sin(1.43*phase))*(1-read)+.234*between(arrive,.02,.54,.92,1.97)
    +.123*between(hand,1.86,2.56,2.83,3.45);
  const line=o.bones;
  // Settle into the right elbow instead of moving both shoulders in
  // unison with the guest. The opposite shoulder leads the handoff.
  const action=h?.reach||0;
  const sway=.037*sin(phase*.93)+.016*sin(phase*1.87);
  const turn=.149*(1-action)+sway+.124*o.down-.165*o.bend-.22*direction;
  const lean=.064+.099*o.reach+.257*action+.047*o.bend;
  line.spine_01.rotation.set(lean+.009*cos(phase*1.82),turn*.59,.045+sway*.47-.101*action,'YXZ');
  line.spine_03.rotation.set(.019*nod+.015*sin(phase*1.43),turn*.41,.018+action*-.037,'YXZ');
  const bearing=contact?MathUtils.clamp(facing,-.8,.8)*.91:.056*sin(1.63*phase);
  const at=bearing*(1-o.down)+.31*o.down-.58*o.bend-turn-.48*direction;
  // The eyes arrive first. The lower neck carries a share of the gaze.
  o.followDown=Math.min(1,Math.max(o.down,headToKey,.934*o.bend)+.57*direction);
  o.gazeY=-.241*o.down-.065*headToKey-.078*o.bend;
  o.squint=.04+.219*o.down+.109*o.bend;
  o.gazeX=-.097*o.bend+.073*headToKey-.26*direction;
  line.neck_01.rotation.set(-.183*lean+.089*o.down,.23*at,-.018*sin(phase*.64));
  line.head.rotation.set(-.642*lean+.094*nod+.349*o.down+.028*sin(phase*1.93)+.016*sin(phase*.83),
    .77*at,-.071+.043*sin(phase*.83)+.059*nod+.049*headToKey,'YXZ');
  // The earrings follow gravity a little later than the head.
  for(const [i,hoop] of (o.hoops||[]).entries()){
    hoop.rotation.z=.042-.044*sin(phase*.83-.29)-.072*nod;
    hoop.rotation.x=-.27*o.down+.033*sin(phase*2.31+.42*i);
  }
}
