// The surface supports a floating hippo at the head while its hindquarters
// can hang lower. Fold the weight shift into the body pitch so the nose
// can stay in the air while the ridge of the back disappears.
const {sin,cos,max,PI}=Math;
const ramp=(a,b,v)=>{const t=Math.min(1,max(0,(v-a)/(b-a)));return t*t*(3-2*t)};
export function surfacing(a,t){
  const {phase,size,call,submerge:dive=0}=a;
  const inhale=.81*t+phase;
  const swell=.054*sin(inhale)+.064*sin(t*.23+size*31);
  const roll=.5+.5*cos(.296*t+.114*phase+size*29.);
  const relax=ramp(.05,.936,roll)*(1-.83*a.stride);
  const low=.064+.223*relax;
  const sound=call>=0?sin(PI*call/2.34):0;
  // The raised chin lasts through the intake. Shorter, falling head
  // movements follow the pulses after it. Keep both ends continuous.
  const release=max(0,call-.627);
  const bark=max(0,cos(12.28*release+.47*sin(5.2*release)));
  const callOpen=call<0?0:.58*max(0,sin(PI*Math.min(1,call/.69)))+
    sound*(.24+.98*bark)*ramp(0,.118,release)*Math.exp(-.83*release);
  const exhale=max(0,cos(inhale))**10;
  const flinch=max(0,sin(inhale+.132))**8;
  const age=a.blow;
  // Reach for air with the muzzle first. The submerged rump follows
  // as the animal rolls level into its exhalation.
  const reach=age==null?0:ramp(-1.53,-.83,age)*(1-ramp(-.69,-.03,age));
  const push=age==null?0:ramp(-.76,-.09,age)*(1-ramp(.05,.88,age));
  const settle=age==null?0:ramp(.13,.54,age)*(1-ramp(.54,1.13,age));
  return {
    immersion:1.141+.024*sin(phase*.477)+swell*.734+.79*dive+low-.094*sound-.132*push+.053*settle+.032*reach,
    tilt:.74*low+.069*push-.015*settle+.023*sin(.623*t+.17*phase)+.105*reach,
    reach,
    gesture:callOpen,ear:Math.max(flinch,.91*sound,push),
    breath:max(exhale,callOpen,push)
  };
}
