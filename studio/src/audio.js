import {locationAudio} from './location-audio.js';
import {risingWhoop,roundWhoop,current,splash as waterHit,grunt,hornStrike,growl,hippoVoice,whinny,alarmSnort,swish,woodSpring,grassLanding} from './field-audio.js';
import { along, journey } from './route.js';

// Web Audio uses its own clock. The jeep follows the route timeline while the
// sound of the grasses continues during a stop, even when the camera is still.
const random = (a, b) => a + (b - a) * Math.random();
const tau = 2 * Math.PI;
const rate = 24000;

function shutterBuffer(ctx) {
  const sound = ctx.createBuffer(1, Math.ceil(rate * .245), rate);
  const data = sound.getChannelData(0);
  // Mirror lift, two curtains, mirror return and the last little catch.
  for (const [start, hz, level, decay] of [
    [0, 424, .108, .016], [.013, 1230, .087, .008], [.037, 2030, .055, .007],
    [.087, 680, .105, .011], [.097, 273, .144, .021], [.129, 1890, .039, .009]
  ]) {
    let grain = 0;
    for (let i = Math.floor(start * rate); i < data.length; i++) {
      const t = i / rate - start;
      const attack = Math.min(1, Math.max(0, t) * 1600);
      const phase = hz * tau * t * (1 - .87 * t);
      grain = .52 * grain + .48 * random(-1, 1);
      const body = Math.sin(phase) + .36 * Math.sin(phase * 2.73);
      data[i] += level * attack * Math.exp(-t / decay) * (body * .59 + 1.42 * grain);
    }
  }
  return sound;
}

function breeze(ctx, out) {
  // Decorrelated stereo noise with two independent, slow gust cycles.
  const white = ctx.createBuffer(2, rate * 3.75, rate);
  for (let c = 0; c < 2; c++) {
    const channel = white.getChannelData(c);
    for (let i = 0; i < channel.length; i++) channel[i] = random(-1, 1);
  }
  const source = ctx.createBufferSource();
  source.buffer = white;
  source.loop = true;
  const air = ctx.createBiquadFilter();
  air.type = 'highpass';
  air.frequency.value = 88;
  air.Q.value = -3;
  source.connect(air);
  const volume = ctx.createGain();
  volume.gain.value = 0;
  volume.connect(out);
  const layer = (type, hz, resonance, level, speed, sweep) => {
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = hz;
    filter.Q.value = resonance;
    const gain = ctx.createGain();
    gain.gain.value = level;
    air.connect(filter).connect(gain).connect(volume);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = speed;
    const drift = ctx.createGain();
    drift.gain.value = sweep;
    lfo.connect(drift).connect(filter.frequency);
    lfo.start();
  };
  layer('lowpass', 444, -3, .147, .091, 175);
  layer('bandpass', 1640, 1.28, .021, .137, 730);
  layer('bandpass', 4960, 6, .007, .231, 760);
  source.start();
  return volume.gain;
}

// Original short phrases. Each note bends between three pitches, with a
// little vibrato and air. Rendering once keeps pitch independent of frame rate.
function birdsong(ctx, pan, level) {
  const notes = Math.random() < .55
    ? [[0, .18, 1410, 1830, 1720], [.222, .315, 1680, 1860, 1170]]
    : [[0, .089, 2210, 3280, 2590], [.128, .084, 2390, 3050, 2670],
       [.293, .192, 2720, 3100, 1790]];
  const call = ctx.createBuffer(2, rate * .62, rate);
  const left = call.getChannelData(0), right = call.getChannelData(1);
  const pitch = random(.83, 1.14);
  for (const [start, duration, a, b, c] of notes) {
    const n = Math.floor(duration * rate);
    let phase = 0;
    const offset = Math.floor(start * rate);
    const volume = level * random(.77, 1);
    for (let i = 0; i < n; i++) {
      const u = i / n, t = i / rate;
      const f = a * (1 - u) ** 2 + 2 * b * u * (1 - u) + c * u * u;
      phase += tau * (pitch * f + 34 * Math.sin(tau * t * 21)) / rate;
      const envelope = Math.sin(Math.PI * u) ** .7 * (1 + .15 * Math.sin(tau * t * 38));
      const sample = volume * envelope * (Math.sin(phase) + .10 * Math.sin(phase * 2) + random(-.026, .026));
      const k = offset + i;
      left[k] += sample * Math.sqrt((1 - pan) / 2);
      right[k] += sample * Math.sqrt((1 + pan) / 2);
      // Faint scattering from trees across the track.
      left[k + 790] += sample * .073;
      right[k + 971] += sample * .064;
    }
  }
  return call;
}

// Centre a repeating signal and set its level independently of the random
// cylinder and gravel variations chosen for this trip.
function level(samples, rms) {
  let sum = 0, power = 0;
  for (const x of samples) { sum += x; power += x*x; }
  const mean = sum / samples.length;
  const scale = rms / Math.sqrt(power/samples.length - mean*mean);
  for (let i = 0; i < samples.length; i++) samples[i] = (samples[i]-mean)*scale;
}

// A six-cylinder four-stroke diesel fires 72 times a second at 1,440 rpm.
// Each pressure pulse excites the exhaust, the block and a brief injector
// knock. Wrap the tails onto the first revolution for a seamless crank cycle.
function diesel(ctx) {
  const fires = 240, length = rate * fires / 72;
  const sound = ctx.createBuffer(1, length, rate);
  const data = sound.getChannelData(0);
  const cylinders = [1.04, .88, 1.1, .97, 1.03, .92];
  for (let i = 0; i < fires; i++) {
    const start = Math.round(i*length/fires + random(-7,7));
    const pressure = cylinders[i%6] * random(.83, 1.15);
    const ring = random(201,239), knock = random(568,744);
    let air = 0;
    for (let j=0; j<rate*.048; j++) {
      const t = j/rate, phase = tau*t;
      air += .21 * (random(-1,1)-air);
      const exhaust = .78 * Math.sin(phase*73) + .35 * Math.sin(phase*139+.32);
      const block = .38 * Math.sin(phase*ring) + .13 * Math.sin(phase*knock);
      const wave = (exhaust + 1.08*air) * Math.exp(-117*t)
        + (block + .22*random(-1,1)) * Math.exp(-387*t);
      data[(start+j+length)%length] += pressure * Math.min(1,t*1800) * wave;
    }
  }
  level(data,.048);
  return sound;
}

// A low rolling tread and a finer hiss of dirt, with independent tyre tracks.
function tyres(ctx) {
  const sound = ctx.createBuffer(2, rate*4.25, rate);
  for (let c=0; c<2; c++) {
    const data = sound.getChannelData(c);
    let sand = 0, rubber = 0, body = 0, sub = 0;
    for (let i=0; i<data.length; i++) data[i] = random(-1,1);
    // Prime each filter from the end of the loop to prevent a periodic tick.
    for (let i=-1024; i<data.length; i++) {
      const grain = data[i<0 ? data.length+i : i];
      sand += .29*(grain-sand);
      rubber += .095*(sand-rubber);
      body += .038*(rubber-body);
      sub += .014*(body-sub);
      if (i>=0) data[i] = (body-sub) + .26*(rubber-body) + .061*(sand-rubber);
    }
    level(data,.029);
  }
  return sound;
}

// A small suspension clunk followed by a loose fitting or a seat spring.
function rattle(ctx, creak) {
  const sound = ctx.createBuffer(2, rate*.23, rate);
  const left = sound.getChannelData(0), right = sound.getChannelData(1);
  const pan = random(.21,.79), squeal = random(518,806);
  const taps = [[0,104,.055,.029], [.012,837,.021,.008], [random(.031,.065),1670,.011,.013]];
  for (const [start,freq,gain,decay] of taps) {
    const at = Math.floor(start*rate);
    for (let i=at; i<left.length; i++) {
      const t = (i-at)/rate;
      const v = Math.min(1,t*934)*gain*Math.exp(-t/decay)
        * (Math.sin(tau*freq*t) + random(-.5,.5));
      left[i] += v*pan;
      right[i] += v*(1-pan);
    }
  }
  if (creak) {
    let phase = 0;
    for (let i=0; i<rate*.129; i++) {
      const u = i/(rate*.129);
      phase += tau*squeal*(1-.23*u+.018*Math.sin(21*u))/rate;
      const v = .014 * Math.sin(Math.PI*u)**2 * (Math.sin(phase)+.31*Math.sin(2*phase));
      left[i] += v*pan;
      right[i] += v*(1-pan);
    }
  }
  return sound;
}

// Short, asymmetric reflections from the stone piers and the timber soffit.
// Disconnect its input once clear of the gate so the tail can die out.
function gateEcho(ctx, bus, out) {
  const send = ctx.createGain(), echo = ctx.createConvolver();
  const hz = ctx.sampleRate;
  const impulse = ctx.createBuffer(2, Math.ceil(hz*.25), hz);
  for (let c=0; c<2; c++) {
    const d = impulse.getChannelData(c);
    d[Math.floor(hz*(.014+c*.003))] = .214;
    d[Math.floor(hz*(.025-c*.002))] = .139;
    d[Math.floor(hz*(.039+c*.005))] = .084;
    let diffuse = 0;
    for (let i=Math.floor(.018*hz); i<d.length; i++) {
      diffuse += .24*(random(-1,1)-diffuse);
      d[i] += .038*diffuse*Math.exp(-28*(i/hz-.018));
    }
  }
  echo.normalize = false;
  echo.buffer = impulse;
  send.gain.value = 0;
  send.connect(echo).connect(out);
  let connected = false;
  return (distance, now) => {
    const near = distance < 11;
    if (near !== connected) {
      if (near) bus.connect(send);
      else {
        bus.disconnect(send);
        send.gain.setTargetAtTime(0,now,.03);
      }
      connected = near;
    }
    if (near) {
      const under = Math.max(0,Math.min(1,(6.5-distance)/4));
      send.gain.setTargetAtTime(under*under*(3-2*under),now,.06);
    }
  };
}

function jeep(ctx, out) {
  const bus = ctx.createGain();
  bus.gain.value = 0;
  bus.connect(out);
  const echo = gateEcho(ctx, bus, out);
  function loop(buffer, destination=bus) {
    const source = ctx.createBufferSource(), level = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    source.connect(level).connect(destination);
    source.start(0,destination===bus?0:buffer.duration*.37);
    return {source,pitch:source.playbackRate, volume:level.gain};
  }
  const crank=diesel(ctx),tread=tyres(ctx);
  const motor=loop(crank),track=loop(tread);
  // Borrow the existing buffers, with the crank out of phase, for the
  // closest jeep on the other side of the track. Pay only for audible cars.
  let passing;
  function traffic(cars,driver,angle){
    let car,range=57;
    for(const v of cars||[]){
      const distance=Math.hypot(v.x-driver.x,v.z-driver.z);
      if(distance<range){car=v;range=distance}
    }
    const now=ctx.currentTime;
    if(!car){
      if(passing){
        passing.gain.setTargetAtTime(0,now,.035);
        passing.block.source.stop(now+.2);
        passing.road.source.stop(now+.2);
        passing=null;
      }
      return;
    }
    if(!passing){
      const gain=ctx.createGain(), tone=ctx.createBiquadFilter();
      const pan=ctx.createStereoPanner?.();
      gain.gain.value=0;
      tone.type='lowpass';tone.Q.value=-3;
      gain.connect(tone);
      if(pan)tone.connect(pan).connect(out);else tone.connect(out);
      passing={gain:gain.gain,pan:pan?.pan,tone:tone.frequency,block:loop(crank,gain),road:loop(tread,gain),last:-1};
    }
    if(now-passing.last<.024)return;
    passing.last=now;
    const x=(car.x-driver.x)/Math.max(1,range),z=(car.z-driver.z)/Math.max(1,range);
    const speed=car.velocity;
    // Relative velocity projected onto the line of sight. The camera may
    // turn independently without changing the pitch as the vehicle passes.
    const closing=x*(speed*Math.sin(car.angle)-driver.speed*Math.sin(driver.angle))
      +z*(speed*Math.cos(car.angle)-driver.speed*Math.cos(driver.angle));
    const shift=343/(343-closing);
    passing.block.pitch.setTargetAtTime((.52+.078*speed)*shift,now,.056);
    passing.block.volume.setTargetAtTime(.49+.026*speed,now,.056);
    passing.road.pitch.setTargetAtTime((.46+.07*speed)*shift,now,.04);
    passing.road.volume.setTargetAtTime(.12*speed,now,.04);
    passing.gain.setTargetAtTime((1-range/57)**2*7/(4+range),now,.041);
    passing.pan?.setTargetAtTime(.89*(x*Math.cos(angle)-z*Math.sin(angle)),now,.033);
    passing.tone.setTargetAtTime(480+5300/(1+range*.11),now,.042);
  }
  let running = false, last = -1, lastSec = -1, lastPoint = 0, nextJolt = 0;
  let gear = 1;
  function driveJeep(sec, run, metres, speed, roadGrade, transfer) {
    const now = ctx.currentTime;
    const starting = run && !running;
    if (running !== run) {
      running = run;
      // Gravel stops first. Let the last few firings lose compression
      // before the engine falls silent and the open-air sound returns.
      if(!run){
        track.volume.setTargetAtTime(0,now,.028);
        motor.pitch.setTargetAtTime(.29,now,.102);
      }
      bus.gain.setTargetAtTime(run ? 1 : 0,now,run ? .103 : .136);
    }
    if (!run) return;
    // Keep the crank phase continuous on a seek. Only the load, gear and
    // acoustic surroundings change. No caught-up impacts for skipped metres.
    const jump = starting || sec < lastSec || sec-lastSec > .5 || Math.abs(metres-lastPoint)>6;
    if (!jump && now-last < .032) return;
    last = now;
    lastSec = sec;
    lastPoint = metres;
    const v = Math.max(0,Math.min(11,speed)), drive = v/11;
    if (jump) {
      gear = v>8.1 ? 3 : v>4.7 ? 2 : 1;
      nextJolt = metres+random(1,5);
    }
    // Different shift points on acceleration and deceleration avoid hunting.
    if (gear===1 && v>5.1) gear=2;
    if (gear===2 && v>8.5) gear=3;
    if (gear===3 && v<7.5) gear=2;
    if (gear===2 && v<4.2) gear=1;
    // The same surveyed grade used for the horizon changes the engine load
    // without changing the pitch imposed by the gearbox and wheel speed.
    const load = Math.max(-1,Math.min(1,(roadGrade??along(metres).grade)*v/.48));
    const rpm = Math.max(780, [0,338,218,155][gear]*v);
    const throttle = .018*Math.sin(sec*1.68)+.012*Math.sin(sec*4.16)+.024*Math.sin(metres*.064);
    motor.pitch.setTargetAtTime(rpm*(1+throttle)/1440,now,jump ? .035 : .173);
    motor.volume.setTargetAtTime(.69+.26*drive+throttle*2+.18*load,now,.15);

    // Absolute curvature of the same wheel-height profile as the jeep camera.
    const z = -metres;
    const bump = Math.abs(.107*Math.sin(.92*z)+.46*Math.cos(2.2*z)+.433*Math.sin(3.7*z));
    track.pitch.setTargetAtTime(.52+.66*drive,now,.14);
    // In the entrance lane the front tyres leave the seal just before
    // metre 26, followed by the rear axle. Match the paving in land.js.
    const unsealed=transfer?Math.max(0,Math.min(1,(metres-24.5)/3)):1;
    const treadLevel=.16+.84*unsealed;
    track.volume.setTargetAtTime(treadLevel*Math.sqrt(drive)*(.76+.81*bump+.12*Math.abs(load)),now,.039);
    if (metres >= nextJolt && bump>.51 && v>1.4 && unsealed>.5) {
      const tap = ctx.createBufferSource(), gain = ctx.createGain();
      tap.buffer = rattle(ctx,Math.random()<.19);
      tap.playbackRate.value = random(.73,1.17);
      gain.gain.value = (.42+.62*drive)*bump;
      tap.connect(gain).connect(bus);
      tap.start();
      nextJolt = metres+random(3.2,11.7);
    }
    echo(transfer?Math.abs(metres):Infinity,now);
  }
  return {driveJeep,traffic};
}

// Short, overlapping pieces of sound keep the camp changing, and die away
// on their own. No recurring timers or audio files are needed on the walk.
function campBuffer(ctx, seconds) {
  return ctx.createBuffer(1,Math.ceil(seconds*rate),rate);
}

function hearth(ctx) {
  const sound=campBuffer(ctx,1.06), d=sound.getChannelData(0);
  let hiss=0, flame=0, low=0;
  for(let i=0;i<d.length;i++) {
    const t=i/rate;
    hiss+=.25*(random(-1,1)-hiss);
    flame+=.044*(hiss-flame);
    low+=.009*(flame-low);
    const fade=Math.sin(Math.min(1,t/.22,(1.06-t)/.22)*Math.PI/2);
    d[i]=fade*(.15*(flame-low)+.016*hiss)*(.83+.17*Math.sin(t*17));
  }
  // Tiny brittle splinters and the occasional lower, longer split in a log.
  for(let at=random(.025,.1);at<.89;at+=random(.026,.17)) {
    const decay=random(45,258), amp=random(.032,.125), hz=random(368,1150);
    const start=Math.floor(at*rate);
    let grain=0;
    for(let j=0;j<rate*.16;j++) {
      const t=j/rate;
      grain+=.58*(random(-1,1)-grain);
      d[start+j]+=amp*Math.min(1,2400*t)*Math.exp(-decay*t)
        *(grain+.26*Math.sin(tau*hz*t));
    }
  }
  return sound;
}

function crickets(ctx) {
  const hz=random(3260,4620), gap=random(.17,.29);
  const count=1+Math.floor(random(0,4)), chirps=3+Math.floor(random(0,3));
  const sound=campBuffer(ctx,gap*count), d=sound.getChannelData(0);
  for(let i=0;i<count;i++) {
    const amp=random(.005,.011);
    for(let k=0;k<chirps;k++) {
      const at=Math.floor(rate*(i*gap+k*.023+random(0,.003)));
      const f=hz+random(-29,29);
      for(let j=0;j<rate*.018;j++) {
        const u=j/(rate*.018), phase=tau*(f+62*u)*j/rate;
        d[at+j]+=amp*Math.sin(Math.PI*u)**1.6*(Math.sin(phase)+random(-.17,.17));
      }
    }
  }
  return sound;
}

// A diffuse wash over the plains and short, irregular impacts against
// the canvas roof. This buffer is only created when the first rain falls.
function shower(ctx,out){
  const bus=ctx.createGain();bus.gain.value=0;bus.connect(out);
  const stereo=ctx.createBuffer(2,Math.floor(rate*6.35),rate);
  for(let channel=0;channel<2;channel++){
    let low=0,air=0;
    const data=stereo.getChannelData(channel);
    for(let i=0;i<data.length;i++){
      const n=random(-1,1);
      air+=.62*(n-air);low+=.087*(air-low);
      data[i]=.043*low+.019*(air-low);
    }
    for(let j=0;j<423;j++){
      const start=Math.floor(random(0,data.length)),tone=random(180,630),a=random(.012,.06);
      for(let k=0;k<rate*.041;k++){
        const t=k/rate;
        data[(start+k)%data.length]+=a*Math.exp(-135*t)*Math.min(1,t*3100)
          *(.72*Math.sin(tau*t*tone)+.46*random(-1,1));
      }
    }
  }
  const source=ctx.createBufferSource();
  source.buffer=stereo;source.loop=true;source.connect(bus);source.start();
  return bus.gain;
}

// Two distant, descending notes punctuate the insect sounds at night.
function nightCall(ctx){
  const sound=campBuffer(ctx,1.79),data=sound.getChannelData(0);
  for(const [offset,duration,tone] of [[0,.45,462],[.68,.87,402]]){
    const start=Math.floor(offset*rate);
    let phase=0;
    for(let i=0;i<rate*duration;i++){
      const t=i/rate,u=t/duration;
      phase+=tau*(tone+20*Math.sin(Math.PI*u)-41*u+2.6*Math.sin(t*38))/rate;
      data[start+i]=.008*Math.sin(Math.PI*u)**1.4*(Math.sin(phase)+.18*Math.sin(2*phase));
    }
  }
  return sound;
}

function poolWater(ctx, splash) {
  const sound=campBuffer(ctx,.87), d=sound.getChannelData(0);
  let wave=0, foam=0;
  for(let i=0;i<d.length;i++) {
    const t=i/rate;
    foam+=.39*(random(-1,1)-foam);
    wave+=.12*(foam-wave);
    const wash=Math.sin(Math.PI*i/d.length)**2;
    d[i]=.089*wave*wash;
    if(splash) d[i]+=.083*foam*Math.max(0,Math.min(1,(t-.086)*40))*Math.exp(-7*(t-.1));
  }
  // Rising resonances of a few small air bubbles just after a splash.
  for(let i=0;i<(splash?21:4);i++) {
    const at=Math.floor(rate*random(.12,.63)), hz=random(480,2060);
    const amp=random(.004,.017);
    for(let j=0;j<rate*.048;j++) {
      const t=j/rate;
      d[at+j]+=amp*Math.sin(tau*hz*t*(1+3.5*t))*Math.min(1,t*890)*Math.exp(-114*t);
    }
  }
  return sound;
}

function tableware(ctx) {
  const sound=campBuffer(ctx,.59), d=sound.getChannelData(0);
  const glass=Math.random()<.63, pitch=glass?random(1510,2340):random(715,1080);
  const strikes=Math.random()<.46?[0]:[0,random(.047,.175)];
  for(const at of strikes) {
    const hz=pitch*random(.91,1.08), amp=random(.012,.021);
    for(let i=Math.floor(at*rate);i<d.length;i++) {
      const t=i/rate-at;
      const ring=Math.sin(tau*hz*t)+.28*Math.sin(tau*2.43*hz*t);
      const tap=Math.sin(tau*237*t)+random(-.74,.74);
      d[i]+=amp*Math.max(0,Math.min(1,t*1700))*
        (ring*Math.exp(-t*(glass?18:41))+tap*Math.exp(-93*t));
    }
  }
  return sound;
}

// The drop-off opens into a covered hall, then back out into the garden.
// Use a gradual change at the eaves, including on the walk into Tent 17.
function shelterAt(x,z){
  const under=(u,v,w,d)=>{
    const rim=Math.max(Math.abs(x-u)-w,Math.abs(z-v)-d);
    const f=Math.max(0,Math.min(1,.5-rim*.25));
    return f*f*(3-2*f);
  };
  return Math.max(.75*under(0,-13,9,7),.67*under(-26,-63,13,7),under(38,-90,5,5));
}

export function makeSound() {
  let ctx, master, wind, click, engine, camp, exterior, field, listen;
  let drivingClimate,rain=0,rainGain,nightBird=0,lastStroke=0;
  let visiting=false, previousWalk=null, light='day';
  let shelter=0, fieldActive=false, heardField=false, fieldGain=1;
  let enabled = false, driving = false, nextCall = Infinity, pan = -.5;
  let nextClick = 0;

  function unlock() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return;
    if (!ctx) {
      try { ctx = new Audio(); } catch { return; }
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      camp = ctx.createGain();
      camp.gain.value = 0;
      camp.connect(master);
      field=ctx.createGain();
      field.gain.value=0;
      field.connect(master);
      exterior=ctx.createBiquadFilter();
      exterior.type='lowpass';
      exterior.frequency.value=11200;
      exterior.Q.value=-3;
      exterior.connect(master);
      click = shutterBuffer(ctx);
      wind = breeze(ctx, exterior);
      engine = jeep(ctx,master);
      listen = locationAudio(ctx,master);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  function play(buffer, at, speed = 1, out = master) {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = speed;
    source.connect(out);
    source.start(at);
  }

  // The ears turn with the camera even in the middle of a call. Retain
  // only the panners for audible one-shots, and only until each one ends.
  const local=[],wild=[];
  function locate(buffer,points,out,x,z,level,at,speed=1){
    const gain=ctx.createGain();
    gain.gain.value=level;
    if(ctx.createStereoPanner){
      const node=ctx.createStereoPanner();
      gain.connect(node).connect(out);
      points.push({x,z,pan:node.pan,until:at+buffer.duration/speed});
    }else gain.connect(out);
    play(buffer,at,speed,gain);
  }
  function orient(points,x,z,angle,now){
    if(!points.length)return;
    const rightX=Math.cos(angle),rightZ=-Math.sin(angle);
    for(let i=points.length-1;i>=0;i--){
      const s=points[i];
      if(now>=s.until){points.splice(i,1);continue}
      const dx=s.x-x,dz=s.z-z;
      const side=.84*(dx*rightX+dz*rightZ)/Math.max(1,Math.hypot(dx,dz));
      if(s.side===undefined)s.pan.value=side;
      else if(Math.abs(side-s.side)>.005)s.pan.setTargetAtTime(side,now,.03);
      else continue;
      s.side=side;
    }
  }

  function update(sec, moving, audible, metres, speed, roadGrade, transfer=false, yaw=0) {
    if (!ctx) return;
    const now = ctx.currentTime;
    const entering = audible && !enabled;
    if (enabled !== audible) {
      master.gain.setTargetAtTime(audible ? .88 : 0, now, audible ? .035 : .008);
      enabled = audible;
    }
    // grounds follows update in the frame. Read its live walk reference once
    // so leaving the camp, opening a dialog and switching rides all fade out.
    const here=enabled && !moving && previousWalk && previousWalk.active!==false;
    const cover=here?shelterAt(previousWalk.x,previousWalk.z):0;
    const changed=Math.abs(shelter-cover)>.012||cover===0&&shelter!==0;
    if(changed){
      shelter=cover;
      exterior.frequency.setTargetAtTime(11200*Math.pow(.102,cover),now,.19);
    }
    if(fieldActive&&(!heardField||!enabled)){
      fieldActive=false;
      field.gain.setTargetAtTime(0,now,.025);
      wild.length=0;
      engine.traffic();
      warning=false;
      nightBird=0;
    }
    heardField=false;
    const nightDrive=drivingClimate?.moonAmount.value>.3;
    const wet=enabled?(drivingClimate?.rainAmount.value||0)*(here?1-.49*shelter:1):0;
    if(Math.abs(wet-rain)>.01||wet===0&&rain>0){
      rain=wet;
      if(!rainGain)rainGain=shower(ctx,master);
      rainGain.setTargetAtTime(rain,now,.11);
    }
    drivingClimate=null;
    const sky=nightDrive||here&&previousWalk.night?'night':here&&previousWalk.dusk?'dusk':'day';
    previousWalk=null;
    if(visiting && !here) {
      visiting=false;
      camp.gain.setTargetAtTime(0,now,.033);
      local.length=0;
      lastStride=null;
    }
    if(changed||entering||driving!==moving||light!==sky){
      const air=moving?.34:sky==='night'?.59:sky==='dusk'?.81:1;
      wind.setTargetAtTime(air*(1-.61*shelter),now,moving?.17:.43);
    }
    if (entering || driving !== moving || light !== sky) {
      driving = moving;
      light=sky;
      nextCall = now + random(.58, 1.76);
    }
    if (enabled && moving && (metres == null || speed == null)) {
      const leg = journey(sec);
      metres ??= leg.metres;
      speed ??= leg.speed;
    }
    engine.driveJeep(sec,enabled && moving,metres,speed,roadGrade,transfer);
    if(enabled&&moving&&transfer&&metres>5&&metres<34&&now>=nextCall){
      // A short call from the left canopy as the roof clears the windscreen.
      const dx=-8, dz=metres-12;
      const side=(dx*Math.cos(yaw)+dz*Math.sin(yaw))/Math.hypot(dx,dz);
      play(birdsong(ctx,.83*side,random(.026,.041)),now,1,exterior);
      nextCall=now+random(6.5,12);
    }
    if (enabled && !moving && light!=='night' && wet<.4 && now >= nextCall) {
      pan = -Math.sign(pan) * random(.28, .76);
      const twilight=light==='dusk';
      play(birdsong(ctx, pan, random(.017, .031)*(twilight ? .6 : 1)),now,1,exterior);
      nextCall = now + (twilight?random(10,18):random(4.2,9.5));
    }
  }

  function surroundings(view){
    if(enabled&&listen)listen(view,shelterAt);
  }
  function shutter() {
    if (!enabled || !ctx || ctx.currentTime < nextClick) return;
    nextClick = ctx.currentTime + .14;
    play(click, ctx.currentTime, random(.976, 1.026));
  }

  function footfall(wood){
    const buf=ctx.createBuffer(1,rate*.23,rate),d=buf.getChannelData(0);
    let grain=0;
    for(let i=0;i<d.length;i++){
      const t=i/rate;
      grain=.78*grain+.22*random(-1,1);
      const strike=Math.min(1,t*180)*Math.exp(-t*23);
      d[i]=strike*((wood?.14:.24)*grain+.089*Math.sin(tau*t*(wood?152:80)))+
        (wood?.022:.07)*grain*Math.exp(-Math.abs(t-.09)*28);
    }
    return buf;
  }
  function step(wood){
    if(!enabled||!ctx)return;
    play(footfall(wood),ctx.currentTime,random(.84,1.13));
  }
  // Tag scraping leather, followed by an irregular cluster of impacts
  // between the bow, ring and brass shaft. The pocket damps the overtones.
  function keys(stage){
    if(!enabled||!ctx)return;
    const slide=stage==='slide',take=stage==='take';
    const buf=campBuffer(ctx,slide?.77:.59),data=buf.getChannelData(0);
    let smooth=0,prev=0;
    for(let i=0;i<data.length;i++){
      const t=i/rate,u=i/data.length,r=random(-1,1);
      smooth+=.118*(r-smooth);
      const texture=(smooth-prev)*.13+smooth*.068;
      const fabric=(.83+.17*Math.sin(74*t+3*Math.sin(47*t)))*Math.sin(Math.PI*u)**2;
      data[i]=texture*fabric*(slide?1.71:take?.36:.94);
      prev=smooth;
    }
    const taps=slide?[.031,.582,.626]:take?[.023,.098,.112,.301]:[.037,.069,.159];
    for(const at of taps){
      const level=random(.051,.085)*(take?1:.46);
      for(const [hz,decay,amp] of [[647,45,.31],[1885,23,.56],[3092,27,.37],[4653,43,.29],[5420,38,.19]]){
        const w=2*Math.PI*hz*random(.988,1.012);
        for(let j=0,k=Math.round(at*rate);j<.32*rate&&k+j<data.length;j++){
          const t=j/rate;
          data[k+j]+=level*amp*Math.sin(w*t)*Math.exp(-decay*t*(take?1:1.92))*Math.min(1,970*t);
        }
      }
    }
    play(buf,ctx.currentTime);
  }
  function chime(){
    if(!enabled||!ctx)return;
    for(const [delay,hz] of [[0,1660],[.046,2450],[.089,1960]]){
      const ping=ctx.createOscillator(),gain=ctx.createGain(),at=ctx.currentTime+delay;
      ping.frequency.value=hz;ping.connect(gain).connect(master);
      gain.gain.setValueAtTime(.031,at);gain.gain.exponentialRampToValueAtTime(.0001,at+.23);
      ping.start(at);ping.stop(at+.24);
    }
  }
  function bead(n){
    if(!enabled||!ctx)return;
    const when=ctx.currentTime;
    for(let i=0;i<n;i++){
      const a=when+.029*i+random(0,.011);
      for(const [d,hz] of [[0,3500],[.021,1270]]){
        const node=ctx.createOscillator(),vol=ctx.createGain(),start=a+d;
        node.frequency.value=hz*random(.83,1.23);
        node.connect(vol).connect(master);
        vol.gain.setValueAtTime(d?.026:.018,start);vol.gain.exponentialRampToValueAtTime(.0001,start+.07);
        node.start(start);node.stop(start+.08);
      }
    }
  }
  function campCue(id){
    if(!enabled||!ctx)return;
    const water=id==='swim';
    play(water?poolWater(ctx,true):tableware(ctx),ctx.currentTime,water?.86:id==='welcome'?1.17:.91,camp);
  }
  let nextFire=0,nextWater=0,nextClink=0,nextInsect=0,lastStride=null,nextFlock=0;
  function wake(){
    if(!enabled||!ctx)return;
    // Several short voices outside the canvas, with a quieter reply.
    const t=ctx.currentTime;
    for(const [at,pan,level] of [[.11,-.34,.079],[.43,.45,.056],[.8,-.19,.076],[1.73,.66,.047],[2.27,.16,.064]]){
      play(birdsong(ctx,pan,level),t+at,random(1.11,1.29),camp);
    }
    nextFlock=t+2.72;
  }
  function flutter(){
    const buf=campBuffer(ctx,.63),data=buf.getChannelData(0);
    let last=0,a=0,b=0;
    const rhythm=random(11.8,14.2);
    for(let i=0;i<data.length;i++){
      const t=i/rate;
      const wind=random(-1,1);a+=.18*(wind-a);b+=.69*(wind-b);
      const flap=(.58+.42*Math.sin(tau*rhythm*t))**2;
      last=.49*last+.51*(b-.74*a);
      data[i]=.15*last*flap*Math.exp(-3.4*t)*Math.min(1,t*77);
    }
    return buf;
  }
  let weaverCall=0,guideStep=0;
  function grounds(walk){
    if(!enabled||!ctx||driving||walk.active===false)return;
    previousWalk=walk;
    if(walk.climate)drivingClimate=walk.climate;
    const {x,z,yaw=0,dusk,night,escort}=walk, now=ctx.currentTime;
    if(!visiting) {
      visiting=true;
      camp.gain.setTargetAtTime(1,now,.09);
      nextFire=nextWater=nextInsect=now;
      nextClink=now+random(.45,1.45);
    }
    const near=(dx,dz,r)=>{
      const a=Math.max(0,1-Math.hypot(dx,dz)/r);
      return a*a*(3-2*a);
    };
    function place(buffer,level,u,v,speed=1){
      locate(buffer,local,camp,u,v,level,now,speed);
    }
    const nest=walk.nest;
    if(nest&&now>weaverCall){
      const volume=near(x-3.65,z+24.93,17)*nest.volume;
      if(volume>.004)play(birdsong(ctx,.42,.093*volume),now,random(1.12,1.348),camp);
      weaverCall=now+random(1.68,4.13);
    }
    if(nest?.flutter){
      place(flutter(),.66,3.59,-24.9,1.11);nest.flutter=0;
    }
    const g=walk.nature;
    if(g?.step&&guideStep<now){
      place(footfall(g.z< -6&&g.z> -20),.28,g.x,g.z,random(.9,1.08));guideStep=now+.365;
    }
    const flock=walk.flock;
    if(flock?.flutter){
      const n=Math.min(4,flock.flutter);
      for(let i=0;i<n;i++)place(flutter(),.8,38+random(-1.8,1.8),-83.8,random(.92,1.21));
      flock.flutter=0;
      if(Math.random()<.61)play(birdsong(ctx,random(-.57,.57),.077),now,1.31,camp);
    }
    if(walk.morning&&flock&&now>nextFlock){
      const near=!flock.finished&&walk.z<-86.4;
      play(birdsong(ctx,random(-.7,.7),near?.053:.023),now,random(1.08,1.34),camp);
      nextFlock=now+(near?random(.72,1.58):random(2.1,4.15));
    }
    if(walk.whoop)carry(walk.whoop,now,true,walk.climate?.rainAmount.value>.4);
    if((dusk||night)&&now>=nextFire){
      const fire=near(x+2,z+51,16);
      if(fire>.01) {
        place(hearth(ctx),fire,-2,-51);
        nextFire=now+.82;
      }
    }
    if((night||dusk)&&now>=nextInsect){
      const a=random(0,tau);
      place(crickets(ctx),(night?1:.48)*(1-.6*shelter),x+9*Math.sin(a),z+9*Math.cos(a));
      nextInsect=now+(night?random(.54,1.87):random(1.86,4.41));
    }
    // The water is an ellipse. Fade from its edge so both long and short
    // sides of the terrace hear it, without carrying it into the fire circle.
    const edge=1-1/Math.max(1,Math.hypot((x+26)/9.63,(z+47)/5.63));
    const pool=near((x+26)*edge,(z+47)*edge,11);
    if(pool>.02&&now>=nextWater){
      const splash=!night && Math.random()<(dusk ? .09 : .23);
      place(poolWater(ctx,splash),pool*(night ? .34 : .92),-26+random(-5,5),-47,random(.81,1.08));
      nextWater=now+random(.45,.84);
    }
    if(now>=nextClink){
      const dining=near(x+26,z+63,24);
      const terrace=night?0:pool*.27;
      if(Math.max(dining,terrace)>.02){
        const sourceZ=dining>terrace?-63:-41;
        place(tableware(ctx),Math.max(dining,terrace)*(night ? .42 : .79),
          -26+random(-8,8),sourceZ,random(.86,1.03));
        nextClink=now+(night?random(5,11):random(2.2,6.8));
      }
    }
    // Offset the escort's cadence from the guest's. A paused walk, a change
    // of route or an escort catching up must never produce a burst of steps.
    if(escort?.walking&&Number.isFinite(escort.distance)){
      const stride=Math.floor((escort.distance+.39)/.82);
      if(lastStride!==null&&stride===lastStride+1){
        place(footfall(z<-82||z>-20&&z<-6),random(.26,.37),escort.x,escort.z,random(.76,.94));
      }
      lastStride=stride;
    }else{
      lastStride=null;
    }
    orient(local,x,z,-yaw,now);
  }
  let nextBeat=0,warning=false,podVoice=null;
  let flowAt=0,gruntAt=0,surfAt=0,clackAt=0,snarlAt=0;
  const samples=new Map();
  function fieldSound(make,n=4){
    if(!samples.has(make))samples.set(make,[]);
    const bank=samples.get(make);
    if(bank.length<n)bank.push(make(ctx));
    return bank[Math.floor(random(0,bank.length))];
  }
  let lastWhoop='';
  function carry(q,now,garden,wet){
    if(lastWhoop===q.key||q.age>.37)return;
    const buffer=fieldSound(q.round?roundWhoop:risingWhoop,3);
    const attenuation=127/(107+.88*q.range)*(garden?1-.53*shelter:1)*(wet?.72:1);
    locate(buffer,garden?local:wild,garden?camp:field,q.x,q.z,attenuation,now,q.pitch);
    lastWhoop=q.key;
  }
  let insectsAt=0,dawnCall=0,nextRustle=0;
  // Compact soil under the hoof, with a softer attack in tall grass.
  const strikes=[];
  function impact(hit,driver,now,level){
    if(!strikes.length)for(let k=0;k<8;k++){
      const buf=campBuffer(ctx,.21),data=buf.getChannelData(0);
      const tone=random(80,123);
      let air=0;
      for(let i=0;i<data.length;i++){
        const t=i/rate;
        air+=.34*(random(-1,1)-air);
        const body=.071*Math.sin(tau*t*(tone-111*t))*Math.exp(-t*33);
        const edge=(k>=4?.042:.134)*air*(Math.exp(-t*77)+.29*Math.exp(-Math.abs(t-.037)*55));
        data[i]=Math.min(1,1300*t)*(body+edge);
      }
      strikes.push(buf);
    }
    const index=(hit.pad||hit.grass?4:0)+Math.floor(random(0,4));
    locate(strikes[index],wild,field,driver.x+hit.dx,driver.z+hit.dz,
      hit.volume*level*(hit.grass?.61:1),now+hit.range/343,hit.cat?random(1.1,1.24):hit.pad?random(.53,.7):random(.91,1.1));
  }
  function herd({hooves,whoop,cue,heard,impacts,pawHits,driver,climate,traffic,creatures,passage,splash,surge,flight},hour,yaw){
    if(!ctx||!enabled)return;
    if(flight){driver=flight.ground;impacts=null;traffic=[]}
    const now=ctx.currentTime,angle=driver.angle-yaw;
    heardField=true;
    const gain=flight?32/(37+flight.level):1;
    if(!fieldActive||Math.abs(gain-fieldGain)>.018){
      fieldActive=true;fieldGain=gain;
      field.gain.setTargetAtTime(gain,now,.065);
    }
    engine.traffic(climate?.moonAmount.value>.52?[]:traffic,driver,angle);
    drivingClimate=climate;
    const stroke=climate?.wipeBeat.value;
    if(stroke!==lastStroke&&stroke&&!flight&&climate.rainAmount.value>.15){
      play(fieldSound(swish,3),now,stroke%2?1.03:.96,field);
    }
    lastStroke=stroke;
    const night=climate?.moonAmount.value>.3;
    const wet=climate?.rainAmount.value>.4;
    if(whoop)carry(whoop,now,false,wet);
    if(!night)nightBird=0;
    else if(!nightBird)nightBird=now+random(1.9,3.4);
    else if(now>=nightBird){
      const a=random(0,tau);
      locate(nightCall(ctx),wild,field,driver.x+37*Math.sin(a),driver.z+37*Math.cos(a),1,now,random(.85,1.09));
      nightBird=now+random(17,31);
    }
    for(const hit of pawHits||[]){
      const d=Math.hypot(hit.x-driver.x,hit.z-driver.z);
      const gain=(hit.sound==='brush'?12:hit.sound==='pad'?34:25)*(wet?.76:1)/(14+d);
      locate(fieldSound(hit.sound==='bark'?woodSpring:grassLanding),wild,field,
        hit.x,hit.z,gain,now+d/343,hit.sound==='brush'?1.29:random(.91,1.08));
    }
    if(impacts?.length){
      const scale=.77/Math.sqrt(Math.max(1,impacts.length*.48));
      impacts.sort((a,b)=>a.range-b.range);
      for(const hit of impacts.slice(0,8))impact(hit,driver,now,scale);
    }
    if(!wet&&(night||hour>=17)&&now>=insectsAt){
      play(crickets(ctx),now,random(.81,1.12),field);
      insectsAt=now+(night?random(.46,1.42):random(1.13,3.36));
    }
    if(!wet&&!night&&hour<=8&&now>=dawnCall){
      play(birdsong(ctx,random(-.87,.87),random(.014,.028)),now,1,field);
      dawnCall=now+random(1.7,4.6);
    }
    if(passage){
      const r=passage.r,d=Math.hypot(driver.x-r.x,driver.z-r.z);
      if(d<148&&now>flowAt){
        const at=random(-17,17);
        locate(fieldSound(current),wild,field,r.x+at*r.dx,r.z+at*r.dz,(.31+.72*splash)*39/(22+d),now,random(.84,1.06));
        flowAt=now+.68;
      }
      if(now>surfAt&&splash>.018){
        const tip=creatures.find(a=>a.impact>.64&&a.range<108)??creatures.find(a=>a.swim>.3&&a.range<78);
        if(tip){
          locate(fieldSound(waterHit),wild,field,tip.x,tip.z,(.15+.34*tip.impact+.35*splash)*49/(20+tip.range),
            now+tip.range/343,random(.76,1.2));
          surfAt=now+random(.085,.17);
        }
      }
      hooves=Math.min(1,hooves+surge*.79);
    }
    if(now>=gruntAt||now>=clackAt||now>=snarlAt){
      let gruntSource,clash,cat,n=0;
      for(const a of creatures){
        const range=Math.hypot(a.x-driver.x,a.z-driver.z);
        if(range>91)continue;
        if(a.clash>.54)clash=a;
        if(a.kind==='Wildebeest'&&!a.inRiver&&!a.young&&a.activity!=='flee'&&Math.random()<1/(++n))gruntSource=a;
        if(a.kind==='Lion'&&a.activity==='stand')cat=a;
      }
      if(clash&&now>=clackAt){
        const d=Math.hypot(clash.x-driver.x,clash.z-driver.z);
        locate(fieldSound(hornStrike),wild,field,clash.x,clash.z,21/(11+d),now+d/343,random(.79,1.1));
        clackAt=now+.62;
      }
      if(cat&&now>=snarlAt){
        const d=Math.hypot(cat.x-driver.x,cat.z-driver.z);
        locate(fieldSound(growl,2),wild,field,cat.x,cat.z,26/(11+d),now+d/343,random(.84,1.07));
        snarlAt=now+random(2.6,4);
      }
      if(now>=gruntAt){
        if(gruntSource){
          const a=gruntSource,d=Math.hypot(a.x-driver.x,a.z-driver.z);
          locate(fieldSound(grunt,8),wild,field,a.x,a.z,24/(16+d),now+d/343,random(.79,1.21));
        }
        gruntAt=now+(n>23?random(.29,1.43):n>0?random(3.44,9.45):.92);
      }
    }
    const voice=creatures.find(a=>a.kind==='Hippo'&&a.call>=0&&a.call<.36&&Math.hypot(a.x-driver.x,a.z-driver.z)<115);
    if(voice&&voice.id!==podVoice){
      const d=Math.hypot(voice.x-driver.x,voice.z-driver.z);
      locate(fieldSound(hippoVoice),wild,field,voice.x,voice.z,27/(19+d),now+d/343,voice.young?1.14:random(.955,1.04));
    }
    podVoice=voice?.id;
    const source=cue&&heard;
    if(source&&source.id!==warning){
      // The simulator already delayed the call at the speed of sound.
      const call=fieldSound(source.zebra?whinny:alarmSnort);
      const gain=source.strength*(source.zebra?18:26)/(12+source.distance);
      locate(call,wild,field,source.x,source.z,gain,now,random(.925,1.063));
    }
    warning=source?.id;
    // A feeding animal can be heard even while all four feet are still.
    // The soft parting of stalks is local and stops when the head lifts.
    if(!cue&&!wet&&Math.abs(driver.speed)<1&&now>=nextRustle){
      const grazing=creatures?.find(a=>a.graze>.47&&a.kind!=='Hippo'&&
        Math.hypot(a.x-driver.x,a.z-driver.z)<18);
      if(grazing){
        const range=Math.hypot(grazing.x-driver.x,grazing.z-driver.z);
        const bite=campBuffer(ctx,.58),d=bite.getChannelData(0);
        let grain=0,hush=0;
        for(let i=0;i<d.length;i++){
          const t=i/rate;
          grain+=.68*(random(-1,1)-grain);
          hush+=.085*(grain-hush);
          const brush=Math.sin(Math.PI*i/d.length)**2;
          const snap=Math.exp(-Math.abs(t-.19)*110)+.59*Math.exp(-Math.abs(t-.24)*89);
          d[i]=.08*brush*hush+(.014*brush+.048*snap)*(grain-hush);
        }
        locate(bite,wild,field,grazing.x,grazing.z,6/(4+range),now,random(.84,1.11));
      }
      nextRustle=now+(grazing?random(1.6,4.2):.37);
    }
    orient(wild,driver.x,driver.z,angle,now);
    if(hooves>.02&&nextBeat<=now){
      const sound=ctx.createBuffer(2,rate*.43,rate);
      const left=sound.getChannelData(0),right=sound.getChannelData(1);
      for(let j=0;j<4+hooves*7;j++){
        const at=Math.floor(random(0,.21)*rate),tone=random(71,161),pan=random(.13,.87);
        let air=0;
        for(let i=0;i<rate*.18;i++){
          const t=i/rate;
          air+=.26*(random(-1,1)-air);
          const pulse=(.072*Math.sin(tau*t*(tone-110*t))+.117*air)*Math.min(1,t*970)*Math.exp(-t*29)*hooves;
          left[at+i]+=pulse*pan;
          right[at+i]+=pulse*(1-pan);
        }
      }
      play(sound,now,1,field);nextBeat=now+.185;
    }
  }
  function radio(){
    if(!ctx||!enabled)return;
    const buffer=campBuffer(ctx,.36),a=buffer.getChannelData(0);
    let hiss=0,low=0;
    for(let i=0;i<a.length;i++){
      const t=i/rate;
      hiss+=.41*(random(-1,1)-hiss);
      low+=.23*(hiss-low);
      const press=Math.min(1,t*270)*Math.exp(-t*11);
      const pip=Math.min(1,Math.max(0,(t-.095)*124))*Math.exp(-Math.max(0,t-.13)*46);
      a[i]=.16*(hiss-low)*press+.038*pip*Math.sin(2*Math.PI*1041*t);
    }
    play(buffer,ctx.currentTime,.97,exterior);
  }
  function tea(){
    if(!ctx||!enabled)return;
    play(tableware(ctx),ctx.currentTime,1.07,exterior);
  }
  function roller({cue,yaw,range},look){
    if(!enabled||!ctx||!cue)return;
    const pan=Math.sin(yaw-look),now=ctx.currentTime;
    play(birdsong(ctx,pan,.19/(range+1)),now,.71,exterior);
    play(birdsong(ctx,pan,.12/(range+1)),now+.24,.63,exterior);
  }
  return { unlock, update, wake, roller, tea, radio, surroundings, shutter,step,chime,keys,bead,campCue,grounds,herd };
}
