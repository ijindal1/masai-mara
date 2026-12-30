// Six original Sound recordings. They share the visitor's volume and leave
// the brief, directional calls, footfalls and tyre impacts in the main mix.
import {bytes} from './inline-bytes.js';
const sources=import.meta.glob('./tracks/*.mp3',{query:'?inline',import:'default',eager:true});
const smooth=x=>(x=Math.max(0,Math.min(x,1)),x*x*(3-2*x));
const near=(d,lo,hi)=>1-smooth((d-lo)/(hi-lo));
// Leave different patches of birdsong between the near sounds in
// consecutive sightings. The recorded canopy has its own 29 s loop.
const canopyEntry={cubs:8.6,stripes:18.32,browse:12.47,giraffe:2.4,
  spotted:21.3,gazelle:6.95,pod:16.12};

export function locationAudio(ctx,master){
  const loops={};
  let gas,wasHot=false,lastAt=-5;
  function startLoop(c,buffer,offset=0){
    const at=ctx.currentTime,change=!!c.source;
    if(change){
      c.fade.gain.setTargetAtTime(0,at,.031);
      c.source.stop(at+.21);
    }
    const source=c.source=ctx.createBufferSource();
    source.buffer=buffer;source.loop=true;
    source.playbackRate.value=c.rate;
    const fade=c.fade=ctx.createGain();
    if(change){
      fade.gain.value=0;
      fade.gain.setTargetAtTime(1,at,.069);
    }
    source.connect(fade);fade.connect(c.bus);
    source.start(at,offset%buffer.duration);
  }
  for(const [path,data] of Object.entries(sources)){
    const name=path.split('/').at(-1).split('.')[0];
    const bus=ctx.createGain();
    bus.gain.value=0;
    const stereo=ctx.createStereoPanner?.();
    bus.connect(stereo||master);stereo?.connect(master);
    const c=loops[name]={bus,stereo,level:0,balance:0,rate:1};
    // Safari requires a user gesture to create the context. Decoding starts
    // then, and never issues a network request, including in a file:// tab.
    ctx.decodeAudioData(bytes(data.slice(data.indexOf(',')+1)).buffer,buffer=>{
      if(name==='aloft'){gas=buffer;return}
      startLoop(c,buffer,c.offset);
    },()=>{ /* The existing positional sounds can play on their own. */ });
  }
  function set(name,level,balance=0,attack=.22,rate=1){
    const c=loops[name];if(!c)return;
    const at=ctx.currentTime;
    if(Math.abs(c.level-level)>.006||level===0&&c.level){
      c.bus.gain.setTargetAtTime(level,at,level?attack:Math.min(.12,attack));
      c.level=level;
    }
    if(Math.abs(c.balance-balance)>.035){
      c.stereo?.pan.setTargetAtTime(balance,at,.13);
      c.balance=balance;
    }
    if(Math.abs(rate-c.rate)>.029){
      c.source?.playbackRate.setTargetAtTime(rate,at,.18);
      c.rate=rate;
    }
  }
  function listen({speed=0,s,walk,field,air,yaw=0},shelterAt,mix){
    const night=walk?.night||field?.climate?.moonAmount.value>.3;
    const wet=field?.climate?.rainAmount.value||walk?.climate?.rainAmount.value||0;
    const outside=1-.83*wet;
    const ride=!air&&!walk;
    const high=air?26/(air.level+36):1;
    const garden=walk?1-.74*shelterAt(walk.x,walk.z):1;
    const far=walk?.dusk?.68:1;
    const pace=ride?smooth(speed/4.9):0;
    set('gravel',pace*(.315+.17*smooth(speed/10)),0,.086,.915+.22*smooth(speed/10));
    const airLevel=mix?(mix.playing?.56+.69*mix.gusts:0)*mix.quiet:1;
    // Keep the canopy quiet through the call and the calf's approach.
    const log=field?.log,sec=log?.sec,trees=loops.acacia;
    const offset=log&&!log.entry.personal&&Object.hasOwn(canopyEntry,log.entry.id)?canopyEntry[log.entry.id]:null;
    if(trees&&offset!=null&&trees.offset!==offset){
      trees.offset=offset;
      if(trees.source)startLoop(trees,trees.source.buffer,offset);
    }
    const canopy=mix?.family?.3-.17*smooth((sec-3.42)/1.04)*near(sec,11.81,13.45):
      (offset!=null?.61:1)*(1-.64*(mix?.surge||0));
    set('acacia',night?0:outside*(ride?.244-.091*pace:.218)*high*garden*far*airLevel*canopy,mix?.windPan,.21);
    let water=0,stream=0,herd=0,group=0;
    if(mix?.playing){
      water=mix.water;stream=mix.stream;
      herd=night?0:mix.herd*mix.quiet;group=mix.group;
    }else if(!field&&!walk&&s!=null){
      // The arrival column is behind the first zebras, then crosses the
      // road. At the gate it should only be a suggestion in the distance.
      const count=17*near(s-34,17,70)*smooth((s-12)/28)+22*near(Math.abs(s-685),33,99);
      group=.33*Math.sin((s-36)*.017-yaw);
      herd=smooth((count-.65)/10);
    }
    set('herd',.465*herd*outside*high*(1-water*.52),group,.21);
    set('river',.67*water*high,stream,.16);
    const fire=walk&&(night||walk.dusk)?near(Math.hypot(walk.x+2,walk.z+51),4.8,23):0;
    set('fire',fire*.42*outside,fire?.39*Math.sin(Math.atan2(-2-walk.x,walk.z+51)-walk.yaw):0);
    // A single recording per real ignition. Lowering or leaving the
    // balloon may interrupt a burst. Hovering can't sustain a gas sound.
    const hot=air&&!air.overlook&&air.heat>.02;
    if(hot&&!wasHot&&gas&&ctx.currentTime>lastAt+2.3){
      const source=ctx.createBufferSource();
      source.buffer=gas;
      source.connect(loops.aloft.bus);
      source.start(ctx.currentTime,Math.max(0,Math.min(1.69,air.age-air.fireAt-.07)));
      lastAt=ctx.currentTime;wasHot=true;
    }else if(!hot)wasHot=false;
    set('aloft',hot?.73:0,0,.025);
  }
  return listen;
}
