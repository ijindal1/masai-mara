import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {fieldMix,filmStep,familyCall,elephantImpact} from '../../studio/src/field-listener.js';
import {elephantCall,calfCall,elephantStep,elephantStamp,trunkBreath,egretWings,breath,heavyStep,hoofRoll} from '../../studio/src/field-audio.js';
import {podLead,podReply,podHuff,whinny} from '../../studio/src/field-audio.js';
import {gust} from '../../studio/src/gust.js';
import {passage} from '../../studio/src/passage.js';
import {first,seed,ford,herdIds} from '../../studio/src/river-take.js';

const field={driver:{x:100,z:0,angle:0,speed:0},height:()=>0,animalTime:5,
  creatures:[{kind:'Elephant',x:8,z:0,speed:2}],hunt:{alarm:5.2}};
const camera=new PerspectiveCamera();
camera.position.set(0,1.5,0);
camera.updateMatrixWorld();
const drive=fieldMix(field),film=fieldMix(field,0,camera);
assert(drive.rush===0&&film.rush>0&&film.side>0);
assert.equal(film.elephantD,8);
assert.equal(film.hoofRush,0);
field.creatures[0].rush=1;
assert.equal(fieldMix(field,0,camera).surge,1);
assert.equal(fieldMix(field).surge,0);
const zebra={kind:'Zebra',speed:6,x:-8,z:0};
const running=fieldMix({...field,creatures:[zebra]},0,camera);
const both=fieldMix({...field,creatures:[...field.creatures,zebra]},0,camera);
assert.equal(both.hoofRush,running.rush);
assert.equal(both.hoofSide,running.side);
assert(both.rush>running.rush);
// A second chase moves out of the story as the gazelle catches its
// breath. Its sound must also reverse on seek and never duck free play.
const chase=sec=>fieldMix({...field,creatures:[zebra],hunt:undefined,
  log:{entry:{id:'gazelle'},sec}},0,camera);
const early=chase(8.85),closing=chase(9.9),late=chase(11.12);
assert(early.hoofRush>closing.hoofRush&&closing.hoofRush>late.hoofRush);
assert(late.hoofRush<early.hoofRush*.13);
assert.equal(chase(8.85).hoofRush,running.hoofRush);
assert.equal(running.backgroundFeet,1);
assert.equal(film.gusts,gust(5));
assert(film.quiet<.2);
camera.rotation.y=Math.PI;
camera.updateMatrixWorld();
assert(fieldMix(field,0,camera).side<0);
camera.position.y=80;
camera.updateMatrixWorld();
assert.equal(fieldMix(field,0,camera).rush,0);
field.animalTime=8;
assert.equal(fieldMix(field).quiet,1);

// The replay follows the named pair even with another family between
// them and the road. Free play still uses the closest adult.
const adult={kind:'Elephant',x:4,z:-40,id:'mother'};
const calf={...adult,x:-4,young:true,id:'young',size:.5,angle:0};
const others=[{...adult,id:'near',z:-9},{...calf,id:'another',z:-10}];
const family={...field,driver:{x:0,z:0,angle:0},creatures:[...others,adult,calf],
  log:{entry:{id:'family',actors:[adult.id,calf.id]}}};
const pair=fieldMix(family);
assert.equal(pair.elephant,adult);
assert.equal(pair.calf,calf);
assert.equal(fieldMix({...family,log:null}).elephant,others[0]);
assert.equal(fieldMix({...family,creatures:others}).elephant,undefined);
assert.equal(fieldMix({...family,creatures:others}).calf,undefined);
assert(pair.windPan<0&&fieldMix(family,Math.PI).windPan>0);

// Moving the ear into the hide brings a passing foot close without
// moving the footprint. The named pair can still be farther away.
const earAt=(sec,z=-30)=>fieldMix({...family,log:{...family.log,sec,eye:{x:0,z}}});
const passing=earAt(2),summons=earAt(4.65),runUp=earAt(7.2),touch=earAt(10);
assert(Math.abs(passing.elephantD-Math.hypot(4,10))<1e-8);
assert(summons.quiet<passing.quiet*.35&&touch.quiet<runUp.quiet*.25);
assert(touch.wind>runUp.wind*.58&&touch.wind<runUp.wind*.8);
assert(summons.wind>summons.quiet&&film.wind===film.quiet);
assert.equal(earAt(7.2).wind,runUp.wind,'The wind failed to return on a seek');
const pad={dx:0,dz:-35,range:35,side:1,fore:true,elephant:{size:1,angle:0}};
const impact=(mix,hit=pad)=>elephantImpact(hit,family.driver,mix);
const foot=impact(passing);
assert.deepEqual([foot.x,foot.z,foot.range,foot.front],[0,-35,5,true]);
assert(foot.volume>3*impact(earAt(2,0)).volume);
assert(foot.volume>impact(passing,{...pad,side:-1}).volume);
assert(impact(touch).volume<foot.volume*.25);
const small={...pad,elephant:calf};
const walking=impact(runUp,small);
const runningCalf={...calf,rush:1};
assert(impact({...runUp,calf:runningCalf},{...small,elephant:runningCalf}).volume>walking.volume*2);
assert(!walking.front&&walking.rate>foot.rate);
assert.equal(impact(earAt(2,45)).volume,0);
for(const fps of [24,30,48,60]){
  const calls=[];
  let sec=0;
  for(let frame=0;frame<16*fps;frame++){
    sec+=1/fps;
    const speaker=familyCall(sec,1/fps);
    if(speaker)calls.push(pair[speaker]);
  }
  assert.deepEqual(calls,[adult,calf]);
}
assert.equal(familyCall(4.65,0),undefined);
assert.equal(familyCall(4.65,.02),'elephant');
assert.equal(familyCall(10.08,.02),'calf');
assert.equal(familyCall(10.08,0),undefined);

// Bracket the first splash with the same herd clock used in the film.
const run=passage(seed);
function river(t){
  const creatures=[];
  const group=run(ford.stop.x,ford.stop.z,first+t,{},creatures);
  const {x,z}=creatures.find(a=>a.id===herdIds[0]);
  return fieldMix({animalTime:first+t,creatures,passage:group,driver:{x,z,angle:0}});
}
assert.equal(river(-.06).hit,undefined);
assert(river(.025).hit.age<.03);
assert(river(.31).water>river(-.29).water);

const leg={kind:'Zebra',speed:5,run:.6,step:2*Math.PI-.02},land={...leg,step:leg.step+.04};
assert(filmStep(land,leg));
assert(!filmStep(leg,land)&&!filmStep(land,land)&&!filmStep(land,undefined));
assert(!filmStep({...land,inRiver:true},leg)&&!filmStep({...land,lift:.32},leg));

const ctx={createBuffer(channels,length,rate){
  assert.equal(channels,1);
  assert.equal(rate,24000);
  const data=new Float32Array(length);
  return {getChannelData:()=>data};
}};
const energy=sound=>sound.reduce((s,v)=>s+v*v,0);
// A long intake and two honks, a short answer, then only wet breaths.
// Check the timing of the bursts even when the texture changes.
for(const make of [podLead,podReply,podHuff]){
  const data=make(ctx).getChannelData(0);
  const power=at=>energy(data.subarray(at*24000,(at+.1)*24000));
  assert(data.every(v=>Math.abs(v)<1)&&Math.abs(data.at(-1))<.001);
  assert(power(.08)>.1);
  if(make===podHuff){
    assert(data.length<24000&&power(.08)>power(.54)*8);
    continue;
  }
  assert(power(1.04)>power(.81)*6&&power(1.04)>.1);
  if(make===podLead){
    assert(data.length===2.34*24000&&power(1.59)>power(1.41)*2);
    assert(power(.52)>power(.25)*.1);
  }else{
    assert(data.length<1.56*24000&&power(.52)<power(.25)*.06);
  }
}
const levels=new Map();
for(const make of [elephantCall,calfCall,elephantStep,elephantStamp,trunkBreath,egretWings,breath,heavyStep,hoofRoll,whinny]){
  const sound=make(ctx).getChannelData(0);
  const peak=sound.reduce((p,v)=>Math.max(p,Math.abs(v)),0);
  assert(peak>.01&&peak<1);
  const power=energy(sound);
  levels.set(make,Math.sqrt(power/sound.length));
  if(make===elephantCall||make===calfCall){
    // A low rumble with midrange harmonics. Check the RMS frequency
    // via the first difference, well below the old piercing reed.
    const change=sound.reduce((s,v,i)=>i?s+(v-sound[i-1])**2:0,0);
    const hz=24000/(2*Math.PI)*Math.sqrt(change/power);
    assert(hz>80&&hz<360);
    assert(sound.length>24000&&sound.length<2*24000);
  }
  if(make===elephantStamp||make===elephantStep){
    // A cushioned foot has very little energy in the first ten ms.
    assert(energy(sound.subarray(0,240))<.05*power);
    assert(energy(sound.subarray(240,4320))>.52*power,'The settling pad lost its impact');
    assert(levels.get(make)<.06);
  }
  if(make===egretWings){
    // The two downstrokes are about one third of a second apart.
    const rest=energy(sound.subarray(6600,8800));
    assert(energy(sound.subarray(2800,5200))>rest*4);
    assert(energy(sound.subarray(10400,13200))>rest*2);
  }
  assert(Math.abs(sound[0])<.001&&Math.abs(sound.at(-1))<.001);
}
assert(levels.get(calfCall)<levels.get(elephantCall));
console.log('Field sound passed camera, herd, alarm, landing, river entry and sample checks.');
