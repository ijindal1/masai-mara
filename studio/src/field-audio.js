// Short sounds synthesised at 24 kHz. These are deliberately mono at
// source. The audio scene pans them in world space as the visitor turns.
const rate=24000,{sin,cos,abs,max,min,exp,random,PI}=Math,tau=2*PI;
const noise=()=>random()*2-1;
function sample(ctx,duration,voice){
  const sound=ctx.createBuffer(1,Math.ceil(rate*duration),rate),data=sound.getChannelData(0);
  for(let i=0;i<data.length;i++){
    const t=i/rate,ramp=min(1,t*157,(duration-t)*42);
    data[i]=voice(t,t/duration)*ramp;
  }
  return sound;
}
function formant(frequency,width){
  let p=0,q=0;
  const r=exp(-PI*width/rate),gain=2*r*cos(tau*frequency/rate);
  return wave=>{
    const now=(1-r)*wave+p*gain-r*r*q;
    q=p;p=now;return now;
  };
}
// Two beats of breath with a short nasal grunt. The low resonances wander
// between animals and calls, even with a stationary group.
export function grunt(ctx){
  const f=69+random()*34;
  const a=formant(327+noise()*33,119),b=formant(769+noise()*60,126),c=formant(1330,196);
  let phase=0,air=0;
  return sample(ctx,.61+random()*.29,(t,u)=>{
    const envelope=min(1,t*15)*(exp(-24*abs(u-.21)**1.52)+.45*exp(-23*abs(u-.64)**1.4));
    air+=.13*(noise()-air);
    phase+=tau*f*(.81+envelope*.42-.065*t+.044*air+.033*sin(t*32))/rate;
    const source=max(0,cos(phase))**7*(1+.14*air)-.14+air*.27;
    return envelope*(a(source)*.14+b(source)*.29+c(source)*.13+.033*air);
  });
}
export function current(ctx){
  let hiss=0,churn=0,low=0;
  return sample(ctx,1.62,(t,u)=>{
    hiss+=.29*(noise()-hiss);churn+=.092*(hiss-churn);low+=.024*(churn-low);
    return sin(PI*u)**.81*(.145*(churn-low)+.071*low+.011*hiss)*(.91+.11*sin(11*t));
  });
}
export function splash(ctx){
  let hiss=0,body=0,shadow=0;
  const hit=formant(240,113);
  return sample(ctx,.74,(t,u)=>{
    hiss+=.47*(noise()-hiss);body+=.108*(hiss-body);shadow+=.016*(body-shadow);
    const bubble=.06*(.7+.32*sin(146*t))*hiss;
    return min(1,25*t)*exp(-4*u)*(.37*body+.19*shadow+.17*hit(body)+bubble);
  });
}
export function hornStrike(ctx){
  let air=0;
  const base=284+57*noise();
  return sample(ctx,.31,t=>{
    air+=.68*(noise()-air);
    return (.075*sin(base*t*tau)+.052*sin(base*t*12.9)+.04*sin(base*t*18.4))*exp(-t*23)
      +air*(.19*exp(-t*79)+.13*exp(-130*abs(t-.054)));
  });
}
export function growl(ctx){
  let phase=0,throat=0;
  const a=formant(192,106),b=formant(383,127),c=formant(680,144);
  return sample(ctx,1.3,(t,u)=>{
    throat+=.09*(noise()-throat);
    const breath=sin(PI*(.4*u+.6*Math.sqrt(u)))**1.26;
    phase+=tau*(33+20*breath+5*throat+6*sin(14*t))/rate;
    const reed=max(0,sin(phase))**6-.14+.64*throat;
    return breath*(.11*a(reed)+.075*b(reed)+.068*c(reed)+.049*throat);
  });
}

// Airy rising wheeze, then a descending series of resonant honks.
// Variation at the throat and around the nostrils differentiates a reply.
export function hippoVoice(ctx){
  const vocal=formant(244+23*noise(),66),nostril=formant(512+46*noise(),146);
  const hiss=formant(1040+58*noise(),258),f=74+8*noise();
  let phase=0,air=0;
  return sample(ctx,2.34,(t,u)=>{
    air+=.186*(noise()-air);
    const inhale=Math.pow(Math.max(0,sin(PI*min(1,t/.69))),1.16);
    const q=max(0,t-.627);
    const throat=(1-exp(-72*q))*exp(-1.27*q);
    const honk=throat*(.19+.96*max(0,cos(12.28*q+.47*sin(q*5.2)))**.94);
    phase+=tau*f*(.85+.87*inhale+.4*honk+.044*air+.031*sin(33*t))/rate;
    const pulse=(max(0,cos(phase))**5-.16)*(.68*inhale+1.22*honk);
    const voice=pulse+(.27*inhale+.32*honk)*air;
    return .14*vocal(voice)+.098*nostril(voice)+.09*hiss(air)*inhale+.17*pulse;
  });
}

// A voiced call with a rising onset, broken, falling pulses and a noisy
// breath. Pulse timing and resonance drift separately between individuals.
export function whinny(ctx){
  const tone=.91+random()*.15;
  const nose=formant(1460,662),high=formant(2640,1170);
  let phase=0,shiver=0;
  return sample(ctx,1.26,(t,u)=>{
    const fast=min(1,t/.15),breaks=max(0,min(1,(t-.25)*12));
    shiver+=tau*(7.6-2.27*u+.34*sin(31*t))/rate;
    const trem=.5+.5*sin(shiver);
    const fundamental=(438+197*fast-327*u+35*sin(8.32*t)+breaks*(59*trem-17)+4.8*noise())*tone;
    phase+=tau*fundamental/rate;
    const opening=min(t*32,1)*min(1,(1-u)*3.1);
    const pulses=1-breaks*(.87-.87*trem**.66);
    const rasp=noise();
    const chord=.65*sin(phase)+.29*sin(phase*2.01)+.15*sin(phase*3+.4*sin(t*17))+.06*sin(phase*5);
    const hiss=(nose(rasp)*.39+high(rasp)*.74);
    return (.162*chord*pulses+.17*hiss*(.31+.69*pulses))*opening*(1-.29*u);
  });
}
export function alarmSnort(ctx){
  const chest=formant(438+random()*127,282),mouth=formant(1431+random()*300,1188);
  let rough=0;
  return sample(ctx,.93,(t,u)=>{
    const breath=noise(),air=chest(breath),burst=mouth(breath);
    const body=exp(-abs(t-.071)*31)+.83*exp(-abs(t-.444)*10);
    rough+=tau*(134-62*u+13*sin(t*35))/rate;
    const puff=.73+.27*sin(rough);
    return ((.16*air+.31*burst)*puff+.051*sin(rough)+.025*sin(2*rough))*body;
  });
}

// Wet rubber crossing the screen. The stroke reverses with a quiet clack.
export function swish(ctx){
  const motor=formant(116,63),blade=formant(556+noise()*50,221);
  let low=0,air=0;
  return sample(ctx,.81,(t,u)=>{
    const n=noise(),arc=sin(PI*u);
    low+=.27*(n-low);air+=.078*(low-air);
    const clack=exp(-t*54)+.61*exp(-abs(t-.046)*156);
    return (.0065*motor(air)+.0026*blade(low)+.026*(low-air))*arc+
      clack*(.025*low+.009*sin(1040*t));
  });
}

// A flexing limb, short rake of claws and individual falling fragments.
export function woodSpring(ctx){
  const wood=formant(242+noise()*22,56),snap=formant(1634+noise()*200,348);
  let grain=0;
  return sample(ctx,.66,t=>{
    const tremor=.78*exp(-t*20)+.42*exp(-32*abs(t-.13));
    const rub=.4*exp(-29*abs(t-.061));
    const bits=exp(-85*abs(t-.146))+.66*exp(-78*abs(t-.311))+.4*exp(-100*abs(t-.52));
    const r=noise();
    grain+=.29*(r-grain);
    return tremor*(.158*wood(grain)+.118*grain)+(.16*rub+.056*bits)*(snap(r)+.58*(r-grain));
  });
}
// Soft contacts a fraction of a second apart, then stems springing back.
export function grassLanding(ctx){
  const band=formant(129+noise()*21,74);
  let air=0,low=0;
  return sample(ctx,.63,t=>{
    const r=noise();
    air+=.47*(r-air);low+=.088*(air-low);
    const body=exp(-19*t)+.79*exp(-32*abs(t-.124));
    const rush=exp(-11*abs(t-.13))+.28*exp(-18*abs(t-.32));
    const stems=exp(-67*abs(t-.08))+.71*exp(-95*abs(t-.24));
    return body*(.146*band(air)+.19*low+.052*sin(t*tau*(104-107*t)))+rush*.091*(air-low)+.055*stems*r;
  });
}

// Spotted hyenas use both asymmetric (A) and rounded (S) whoops.
// A high overtone falls away at the relaxed end of a rounded call.
// Synthesised from scratch, not a field recording.
function whoop(ctx,round){
  const low=251+noise()*10;
  const mouth=formant(632+22*noise(),154),nose=formant(1281,132),chest=formant(419,201);
  let phase=0,air=0,rumble=0;
  return sample(ctx,round?1.88:1.43,(t,u)=>{
    air+=.26*(noise()-air);
    rumble+=.0016*(air-rumble);
    const rise=round?sin(PI*u)**2.3:Math.min(1,u*1.14)**3.5;
    const fade=round?sin(PI*u)**.62:min(1,u*9)**.8*min(1,(1-u)*7)**.72;
    const turn=round?1-u*.39:1;
    const f=low*(.932+.094*u+.91*rise+.011*sin(24*t+2*u)+rumble*.46);
    phase+=tau*f/rate;
    const voice=.089*sin(phase)+.058*sin(phase*2+.36)+.027*sin(phase*3+.77)
      +.012*sin(phase*4)*turn+.02*air;
    return fade*(.83*voice+.055*mouth(voice)+.051*nose(voice)+.033*chest(voice)
      +.031*sin(phase*1.0057+.061*sin(phase*3))*rise);
  });
}
export const risingWhoop=ctx=>whoop(ctx,false);
export const roundWhoop=ctx=>whoop(ctx,true);

// A low, irregular throat pulse under a brief, reedy lift. Let a little
// of the nasal resonance carry on speakers too small for the low rumble.
// A calf calls in a shorter arc with more air at the end of the note.
function contactCall(ctx,young){
  const f=young?73+noise()*6:30+noise()*2;
  const chest=formant(young?202:126,97),throat=formant(young?355:231,132);
  const nasal=formant(young?612:438,194),buzz=formant(young?1350:980,362);
  const tone=(young?584:436)*(1+.043*noise());
  let phase=0,reed=0,air=0,drift=0,tremor=0;
  return sample(ctx,young?1.09+.08*noise():2.04+.12*noise(),(t,u)=>{
    air+=.26*(noise()-air);
    drift+=.005*(air-drift);
    tremor+=.00087*(drift-tremor);
    const swell=sin(PI*u)**.76;
    const lift=min(1,t*(young?10:3.7))*exp(-3.5*(u-.28)**2);
    const quiver=.029*sin(32*t+1.5*sin(8*t))+.013*sin(77*t)+1.14*drift+2*tremor;
    const breath=1+.124*sin(33*t+2*lift)+.08*sin(61*t)+2.4*tremor;
    phase+=tau*f*(.87+.42*lift-.16*u+quiver)/rate;
    const pulse=(max(0,cos(phase))**9-.13)*(.88+.23*air)+.22*air;
    reed+=tau*tone*(.74+.44*lift+.028*sin(13*u)-.41*u+quiver+.042*sin(phase))/rate;
    const grit=young?0:sin(phase+.7)*.29+.86*drift;
    const rasp=Math.tanh((1.96*sin(reed)+1.37*sin(reed*2+.55))*(1+grit)+
      (young?.8:2.53)*air+.48*sin(phase));
    const body=.009*chest(pulse)+.017*throat(pulse)+.038*nasal(pulse);
    const call=.041*rasp+.084*buzz(rasp)+.106*air;
    const rough=young?0:grit*call+.15*body+.045*air;
    const flare=min(1,max(0,(u-.095)*24))*exp(-11*(u-.31)**2);
    return .35*Math.tanh(3*swell*breath*(body+(call+rough)*flare+.041*air));
  });
}
export const elephantCall=ctx=>contactCall(ctx,false);
export const calfCall=ctx=>contactCall(ctx,true);

// A broad pad loads progressively. Pressure reaches the ground first,
// then the heel settles through the loose topsoil. Leave the low tails
// long enough to overlap the next foot without adding extra footfalls.
function padStep(ctx,front){
  // A nearby adult's front pad transfers the weight of the shoulders.
  // A short hollow knock carries the impact above the rolling low end.
  const wood=formant(372+noise()*58,157),base=137+noise()*13;
  const earth=formant(69+noise()*9,54),pad=formant(167+noise()*18,107);
  const grass=formant(486+noise()*86,322),heel=.047+noise()*.014;
  let air=0,soil=0;
  return sample(ctx,.56,t=>{
    const n=noise();
    air+=.39*(n-air);
    soil+=.094*(air-soil);
    const load=min(1,t*49)*exp(-9.1*t)+.42*exp(-33*abs(t-heel));
    const brush=exp(-20*abs(t-heel-.023))+.22*exp(-32*abs(t-.17));
    const low=.053*earth(soil)+.107*pad(air)+.147*soil;
    const scuff=.058*grass(air)+.047*(air-soil)+.009*n;
    if(!front)return .3*Math.tanh(3.2*(load*low+brush*scuff));
    const hit=min(1,170*t)*exp(-19*t);
    const knock=sin(tau*(base*t+.86*(1-exp(-67*t))))+.46*sin(tau*t*(base*2.36-327*t));
    const strike=hit*(.196*knock+.51*wood(air)+.25*air);
    return .55*Math.tanh(2.3*(load*low+brush*scuff+strike));
  });
}
export const elephantStep=ctx=>padStep(ctx,false);
export const elephantStamp=ctx=>padStep(ctx,true);

// The same turbulent air sounds shorter and higher through the lioness's
// muzzle. There is a little catch at the end of the longer elephant breath.
export function breath(ctx){
  const chest=formant(269+noise()*43,173),nose=formant(867+noise()*73,642);
  let air=0;
  return sample(ctx,.93,(t,u)=>{
    const n=noise();
    air+=.22*(n-air);
    const puff=min(1,t*13)*exp(-3.65*u)+.23*exp(-17*abs(t-.57));
    return puff*(.094*chest(air)+.137*nose(n)+.055*(n-air));
  });
}

export function heavyStep(ctx){
  const earth=formant(76+noise()*9,61);
  let air=0;
  return sample(ctx,.39,t=>{
    const n=noise();
    air+=.23*(n-air);
    const press=min(1,t*96)*exp(-15*t);
    const scrape=exp(-32*abs(t-.054))+.38*exp(-31*abs(t-.113));
    return press*(.174*earth(air)+.164*air)+scrape*(.044*n+.069*air);
  });
}

// Distant onsets overlap in the earth. This short cluster has no
// repeating pulse. Its level and direction follow the moving group.
export function hoofRoll(ctx){
  const sound=ctx.createBuffer(1,rate*.54,rate),data=sound.getChannelData(0);
  for(let j=0;j<14;j++){
    const at=Math.floor(random()*.28*rate),hz=73+random()*78;
    let air=0;
    for(let i=0;i<rate*.26;i++){
      const t=i/rate;
      air+=.177*(noise()-air);
      data[i+at]+=(.058*sin(tau*t*(hz-105*t))+.149*air)*min(1,t*320)*exp(-t*24);
    }
  }
  return sound;
}
