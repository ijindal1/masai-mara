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

// In the close view the first two muzzles are only a few metres apart.
// The first animal takes a long, rasping breath and barks twice. A
// smaller, higher voice answers with a short catch and a single honk.
function wheeze(ctx,reply){
  const chest=formant(reply?151:108,72),throat=formant(reply?341:234,103);
  const nose=formant(reply?683:513,195),airway=formant(reply?1278:997,486);
  const whistle=formant(reply?411:279,reply?46:35);
  const pitch=reply?103+6*noise():68+4*noise();
  const gap=(reply?.958:1.019)+.024*noise(),end=reply?1.51:2.34;
  let soft=0,low=0,drift=0,phase=0,folds=0;
  // Leave air between the chin pulses on the surface.
  const bark=(age,fall,attack=32)=>age>0?(1-exp(-attack*age))*exp(-fall*age):0;
  return sample(ctx,end,t=>{
    const air=noise();
    soft+=.29*(air-soft);low+=.074*(soft-low);drift+=.0023*(low-drift);
    const intake=sin(PI*min(1,t/(reply?.51:.734)));
    // A brief catch in the intake, then the wet nasal opening flutters.
    // Drive its resonance with turbulent air instead of a sustained note.
    const strain=reply?1-.68*exp(-800*(t-.212)**2):
      1-.71*exp(-579*(t-.309)**2)-.4*exp(-21*abs(t-.472));
    const draw=intake*strain*(1+.17*sin(67*t+sin(31*t))+2.36*drift+.54*low);
    const open=reply?.17*bark(t-.62,12)+1.18*bark(t-gap,6.7):
      .51*bark(t-.637,9)+.92*bark(t-gap,6,18)+.69*bark(t-1.56,7);
    phase+=tau*pitch*(1+.148*draw+.15*open+2.48*drift+.24*low+.041*sin(38*t))/rate;
    const fold=max(0,sin(phase+.33*sin(.5*phase+.28)+.11*soft))**6;
    const voice=(fold-.135)*.38+.82*soft;
    const body=(reply?.025:.009)*chest(voice)+.101*throat(voice)+.12*nose(voice)+.045*voice;
    const rasp=airway(air)*(.229*draw+.134*open)+(reply?.222:.159)*whistle(soft)*draw;
    // The narrow wheeze breaks down to a low grunt as the jaw drops.
    const high=reply?388-178*t+47*draw:226-28*t+37*draw,base=reply?158:117;
    const f=base+(high-base)*min(1,5.7*intake)+93*open;
    folds+=tau*f*(1+1.49*drift+.078*low+.028*sin(39*t))/rate;
    const tone=sin(folds+.1*sin(2*folds+.49)+.08*soft)+.16*sin(2*folds+.4)+.05*sin(3*folds+.17);
    const cry=tone*((reply?.056:.048)*draw+.117*open)*(1+.25*soft+.79*low);
    return min(1,(end-t)*7)*(body*(.316*draw+.44*open)+rasp+cry);
  });
}
// Wet snort for the quieter members of the pod. A small second push
// shakes water from the nostrils after the first breath breaks through.
export function podHuff(ctx){
  const nose=formant(742+113*noise(),388),chest=formant(223+32*noise(),116);
  const gap=.247+.076*noise();
  let air=0,wet=0;
  return sample(ctx,.845,t=>{
    air+=.37*(noise()-air);wet+=.106*(air-wet);
    const puff=min(1,t*15)*exp(-6.7*t)+.24*exp(-23*abs(t-gap));
    const flutter=.9+.16*sin(t*73+.97*sin(t*44))+.4*wet;
    return puff*flutter*(.132*chest(wet)+.283*nose(air)+.31*air+.248*wet);
  });
}
export const podLead=ctx=>wheeze(ctx,false);
export const podReply=ctx=>wheeze(ctx,true);

// A voiced call with a rising onset, broken, falling pulses and a noisy
// breath. Pulse timing and resonance drift separately between individuals.
export function whinny(ctx){
  // A short push of air, one strained cry, then two broken pulses that
  // fall back into the breath. The larynx slows as pressure drops.
  const tone=1+noise()*.057;
  const chest=formant(344+36*noise(),160),nose=formant(917+73*noise(),214);
  const throat=formant(1590+125*noise(),545),spray=formant(2730,1230);
  const gap=.282+.025*noise();
  let phase=0,rumble=0,air=0,drift=0;
  return sample(ctx,1.01,(t,u)=>{
    const r=noise();
    air+=.27*(r-air);drift+=.006*(air-drift);
    const burst=exp(-31*abs(t-.063));
    const drive=min(1,max(0,(t-.041)*17))*min(1,max(0,(gap+.065-t)*14));
    const catchAir=max(0,t-gap);
    const break1=exp(-430*(catchAir-.122)**2),break2=exp(-284*(catchAir-.294)**2);
    const open=drive+.69*break1+.42*break2;
    const pressure=(.45*burst+.94*open+1.12*exp(-8*abs(t-gap-.486)))*(1-u**3);
    const pitch=249+164*drive+92*break1+31*break2+139*min(t*5.1,1)-165*t;
    phase+=tau*tone*pitch*(1+1.06*drift+.092*air+.029*sin(58*t))/rate;
    rumble+=tau*(119-47*u+24*open+12*sin(52*t))/rate;
    const split=sin(.5*phase+.65*sin(rumble));
    const throatPulse=max(0,sin(phase+.24*split))**4-.187;
    const voice=open*(throatPulse*(.67+.25*split+1.71*drift)+.09*split);
    const effort=pressure*(.66+.18*sin(rumble))*(.48*r+.69*air);
    const grain=voice+effort;
    return .067*chest(grain)+.088*nose(grain)+.12*throat(grain)+.19*spray(effort)+
      .096*voice+.044*effort;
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

// A low, open rumble from the adult. The calf's reply briefly catches
// higher in the trunk before falling back to a breath. Keep the resonant
// bands audible on small speakers that roll off the fundamental.
function contactCall(ctx,young){
  const base=young?42+4*noise():22.5+1.38*noise();
  const chest=formant(young?83:47,young?36:22),nose=formant(young?203:108,young?60:37);
  const throat=formant(young?355:181,young?102:72),trunk=formant(young?706:383,159);
  const airBand=formant(young?703:491,270),rasp=formant(young?1207:661,288);
  const duration=young?1.12+.071*noise():1.86+.081*noise();
  const tilt=noise(),catchAt=young?.44+.06*noise():.55+.04*noise();
  let phase=0,air=0,soft=0,drift=0,reed=0,low=0;
  return sample(ctx,duration,(t,u)=>{
    const r=noise();
    air+=.31*(r-air);soft+=.081*(air-soft);
    low+=.02*(soft-low);drift+=.0019*(low-drift);
    const wave=sin(PI*u),rise=sin(PI*u**.73),catching=exp(-abs(u-catchAt)*13);
    const power=rise*(1-.27*catching);
    const slope=young?.82+.42*rise-.11*u:.97+.116*rise-.088*u+.044*catching;
    phase+=tau*base*(slope+.17*low+2.41*drift+.035*sin(19*t+tilt))/rate;
    const folds=max(0,cos(phase+.41*sin(phase-.8)));
    const pulse=folds**(7+7*power)*(1+.54*soft+1.42*low);
    const body=(young?.014:.0058)*chest(pulse-.2)+(young?.057:.011)*nose(pulse)
      +(young?.047:.024)*throat(pulse)+.081*trunk(pulse);
    // Air leaking past the tip gives a shorter voiced syllable. The
    // narrow opening closes before the lower vibration dies away.
    const pressure=young?sin(PI*min(1,u*1.46)):min(1,3*u,2.83*(1-u))*(1-.22*catching);
    const bend=sin(t*21+tilt)*.012+.15*low+1.42*drift;
    const pitch=young?191+36*pressure-37*u+34*catching:181+11*wave-28*u*u-12*catching+6*tilt;
    reed+=tau*pitch*(1+bend)/rate;
    const tone=sin(reed+.22*sin(reed*2+.4)+.24*soft);
    const cry=young?exp(-12*abs(u-.31))*(sin(2*reed+.31*sin(4*reed))+.14*sin(4*reed+.12*air)):0;
    const edge=.61*cry+pressure**2*(tone+.204*sin(2*reed+.91)+.18*sin(3*reed+.36))*(.93+.45*pulse+1.83*low);
    const flutter=wave*(.36+.85*pulse+.71*catching);
    const grain=flutter*(.087*airBand(air)+.052*rasp(air)+.004*air);
    return (young?.51:.70)*power*(body+(young?.225:.203)*edge)+grain;
  });
}
export const elephantCall=ctx=>contactCall(ctx,false);
export const calfCall=ctx=>contactCall(ctx,true);

// The pad meets the soil gently, loads it under the animal's weight,
// then the displaced grass springs back. A second, lower resonance
// carries the shoulder, with a brief scrape as the pad settles.
function padStep(ctx,front){
  const earth=formant(60+noise()*12,48),pad=formant(167+noise()*33,101);
  const load=.025+.007*noise(),settle=.068+.016*noise();
  const release=.142+random()*.091,rustle=.10+random()*.08;
  const grain=51+noise()*9,ring=128+noise()*26;
  const stems=Array.from({length:4},()=>[.036+random()*.23,88+random()*275,random()]);
  let air=0,soil=0,straw=0;
  const sound=sample(ctx,.49+.049*noise(),t=>{
    straw+=.59*(noise()-straw);
    air+=.24*(straw-air);soil+=.11*(air-soil);
    const press=min(1,t/load)**1.6*exp(-13*t);
    const heel=exp(-29*abs(t-settle));
    const weight=(.9*press+.28*heel)*(.036*earth(soil)+.105*pad(air)+.235*soil);
    const deep=.156*press*sin(tau*t*(grain+26*exp(-32*t)));
    const knock=.078*heel*sin(tau*t*(ring+19*exp(-14*t)));
    const brush=exp(-15*abs(t-release))+.5*exp(-19*abs(t-settle));
    let crackle=0;
    for(const [at,width,level] of stems)crackle+=level*exp(-width*abs(t-at));
    const scrape=rustle*((.48*brush+.46*heel)*(air-soil)+(.09*brush+.33*crackle)*(straw-air));
    return min(1,t*68)*((front?1:.74)*(weight+deep+knock)+scrape);
  });
  // A narrow soil resonance occasionally reinforces the whole strike.
  // Cap those outliers without evening out ordinary differences in weight.
  const data=sound.getChannelData(0);
  let power=0;
  for(let i=0;i<data.length;i++)power+=data[i]*data[i];
  const ceiling=.052*Math.sqrt(data.length/power);
  if(ceiling<1)for(let i=0;i<data.length;i++)data[i]*=ceiling;
  return sound;
}
export const elephantStep=ctx=>padStep(ctx,false);
export const elephantStamp=ctx=>padStep(ctx,true);

export function trunkBreath(ctx){
  const trunk=formant(215+noise()*48,155),airway=formant(693+noise()*118,422);
  const catchAt=.52+.17*noise(),finish=.66+.15*noise();
  let wind=0,low=0,air=0;
  return sample(ctx,.98+.11*noise(),(t,u)=>{
    const r=noise();
    wind+=.55*(r-wind);air+=.089*(wind-air);low+=.039*(air-low);
    const draw=sin(PI*min(1,u/finish))**1.2;
    const puff=exp(-22*abs(t-.125))+.67*exp(-14*abs(u-catchAt));
    const flow=(draw+.57*puff)*(.86+.126*sin(t*49)+1.62*low);
    return flow*(.078*trunk(air)+.081*airway(wind)+.092*(air-low)+.056*(wind-air));
  });
}

// Two downstrokes at the egret's three beats a second. A shorter
// flutter from the tips comes through as the wing folds on the return.
export function egretWings(ctx){
  const wing=formant(247+noise()*26,170);
  let air=0,edge=0;
  return sample(ctx,.68,t=>{
    edge+=.61*(noise()-edge);air+=.18*(edge-air);
    const beat=t*3.0335;
    const push=max(0,-cos(tau*beat))**2;
    const tips=max(0,sin(tau*(beat-.45)))**3;
    const fold=(.78+.22*cos(181*t))*tips;
    return exp(-1.9*t)*(.156*push*wing(air)+.17*push*air+.078*fold*(edge-air));
  });
}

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
