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

// A nearly level call to a wandering calf, followed by the shorter
// rising and falling voice of the youngster. Reinforce the low harmonics
// so the call carries even on speakers that cannot play its fundamental.
function contactCall(ctx,young){
  const f=young?29+.6*noise():20.3+.38*noise();
  const chest=formant(young?66:40,young?22:15),nose=formant(young?164:116,young?23:13);
  const throat=formant(young?249:184,young?33:21),airway=formant(young?369:267,62);
  const rasp=formant(young?642:418,young?218:129),breath=formant(young?1130:845,360);
  const duration=young?1.26+.06*noise():1.86+.11*noise();
  let phase=0,air=0,flow=0,jitter=0,pressure=0,drift=0,low=0;
  return sample(ctx,duration,(t,u)=>{
    air+=.069*(noise()-air);
    low+=.034*(air-low);
    jitter+=.0042*(air-jitter);
    pressure+=.00049*(jitter-pressure);
    drift+=.0003*(pressure-drift);
    // Air pressure wanders independently of individual vocal fold cycles.
    const swell=sin(PI*(.54*u+.46*Math.sqrt(u)))**.85;
    const contour=young?.90+.219*sin(u*PI)-.049*u:1-.048*u+.042*sin(PI*u);
    phase+=tau*f*(contour+1.36*jitter+3.18*drift)/rate;
    // Differentiate glottal flow before resonating it in the trunk.
    const open=max(0,cos(phase+.6*sin(phase-.81)))**(12+3*swell);
    const pulse=open*(1+low+11*pressure)+(.47-.31*swell)*low+.014*air;
    const source=pulse-flow;
    flow=pulse;
    const body=1.24*chest(source)+(4.35-.68*swell)*nose(source)
      +(1.4+2.55*swell)*throat(source)+(.72+3.7*swell**3)*airway(source);
    // A little air escapes at each opening and roughens the release.
    const texture=(air-low)*(.21+.33*u+1.17*open);
    const grain=.41*rasp(texture)+.37*breath(texture)+.048*air;
    return (young?.36:.77)*swell*(body+(young?1.98:.92)*grain);
  });
}
export const elephantCall=ctx=>contactCall(ctx,false);
export const calfCall=ctx=>contactCall(ctx,true);

// The broad pad takes weight gradually, with a little extra pressure
// under the shoulders. Stems scrape and release at different moments.
function padStep(ctx,front){
  const earth=formant(73+noise()*15,68),pad=formant(154+noise()*31,124);
  const settle=.079+.025*noise(),release=.16+random()*.18;
  const rustle=.068+random()**2*.186;
  const stems=Array.from({length:6},()=>[.02+random()*.44,48+random()*215,random()]);
  let air=0,soil=0,straw=0;
  return sample(ctx,.57+.072*noise(),t=>{
    const n=noise();
    straw+=.44*(n-straw);
    air+=.22*(straw-air);
    soil+=.056*(air-soil);
    const load=min(1,t/settle)*exp(-7*t)+.39*exp(-24*abs(t-settle));
    const body=(front?1:.63)*load*(.031*earth(soil)+.066*pad(soil)+.19*soil);
    const brush=exp(-9*abs(t-release))+.43*exp(-15*abs(t-settle));
    let crackle=0;
    for(const [at,width,level] of stems)crackle+=level*exp(-width*abs(t-at));
    return body+rustle*(.34*brush*(air-soil)+(.13*brush+.53*crackle)*(straw-air));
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

// Two soft paw contacts, a sleepy answer and the little rising sound
// of the cub. Separate sources keep the exchange in the animals' places.
export function cubMew(ctx){
  const chest=formant(640+noise()*48,223),mouth=formant(1480+noise()*90,293);
  let angle=0,air=0;
  return sample(ctx,.53,(t,u)=>{
    air+=.43*(noise()-air);
    const swell=Math.sin(PI*u)**.76;
    angle+=tau*(305+87*swell-98*u+5*sin(53*t)+13*air)/rate;
    const voice=(.48*sin(angle)+.23*sin(angle*2)+.12*sin(angle*3)+.29*air);
    return min(1,t*19)*swell*(.063*voice+.23*chest(voice)+.14*mouth(voice)+.028*air);
  });
}
export function leaves(ctx){
  let air=0,low=0;
  const phase=noise()*4;
  return sample(ctx,.67,(t,u)=>{
    const r=noise();
    air+=.5*(r-air);low+=.19*(air-low);
    const scrape=exp(-9*abs(t-.14))+.61*exp(-13*abs(t-.38));
    const tip=.17+.83*max(0,cos(83*t+sin(46*t)+phase))**3;
    return sin(PI*u)**.4*scrape*(.109*low+.061*(air-low)+.046*(r-air)*tip);
  });
}
export function riverBlow(ctx){
  const chest=formant(176,103),nose=formant(849,457);
  let low=0,hiss=0;
  return sample(ctx,.98,(t,u)=>{
    const r=noise();hiss+=.42*(r-hiss);low+=.123*(hiss-low);
    const burst=min(1,t*41)*exp(-5.4*u)*(.77+.23*sin(63*t+sin(91*t)));
    const fall=sin(PI*u)*exp(-1.72*u);
    return (.39*low+.18*chest(hiss)+.28*nose(r)+.073*(r-hiss))*burst+.136*fall*hiss;
  });
}
