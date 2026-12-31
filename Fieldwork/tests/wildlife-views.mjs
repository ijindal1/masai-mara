// Rebuild each view from just its time, lateral arc and elevation.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadRelief} from '../../studio/src/reserve.js';
import {newSafari} from '../../studio/src/roam.js';
import {planting} from '../../studio/src/standing-cover.js';
import {weather} from '../../studio/src/conditions.js';
import {reports,startReport,getReport,moveToFrame,reportFrame} from '../../studio/src/radio.js';
import {advanceOrbit,canOrbit,steerOrbit,toggleOrbit,wildlifeFrame,wildlifeHash} from '../../studio/src/replay-orbit.js';

globalThis.__MARA_ASSETS__=Object.fromEntries(['hollows','relief','cover'].map(k=>
  [k,readFileSync('studio/public/land/'+k+'.bin').toString('base64')]));
await loadRelief();
const subjects={
  family:['elephants',10.3],lion:['lion',7],cubs:['lioness-and-cub',11.52],stripes:['zebra-and-foal',11.24],
  gazelle:['gazelle',6.4],spotted:['leopard',14.58],browse:['giraffe',6.8],
  giraffe:['giraffes-at-dusk',6.41],pod:['hippos',7.71]
};
const parse=hash=>wildlifeFrame(hash,getReport);
for(const [slug,id] of [['lioness-and-zebra','hunt'],['lioness-and-wildebeest','stand']]){
  assert.deepEqual(parse('#'+slug),{id,sec:0});
  assert.equal(parse('#'+slug+'=500,0,0'),undefined);
}
for(const entry of reports){
  const {id}=entry;
  if(!subjects[id]){
    const log={entry};
    assert(!canOrbit(id));toggleOrbit(log);
    assert.equal(log.orbit,undefined);assert.equal(wildlifeHash(log),undefined);
    continue;
  }
  const [slug,time]=subjects[id];
  assert.deepEqual(parse('#'+slug),{id,sec:0});
  Object.assign(weather,{green:entry.green,rain:!!entry.rain,night:false});
  const ctx=newSafari({...entry,id:'view'},entry.seed,entry.start);
  startReport(ctx,entry,{});planting(ctx);
  const capture=()=>[16/9,390/844].map(aspect=>reportFrame(ctx,aspect));
  const {log}=ctx;
  for(const sec of [0,time,entry.length]){
    moveToFrame(ctx,sec);
    const seat={...ctx.driver},before=capture();
    toggleOrbit(log,true);
    assert(log.paused&&log.orbit.active);
    assert.equal(log.orbit.turn,0);
    for(const dir of [-1,1]){
      steerOrbit(log,-dir*2,dir*2);
      advanceOrbit(log,.1,true);
      const view=capture(),hash=wildlifeHash(log);
      assert(hash.startsWith('#'+slug+'='));
      assert.equal(log.sec,sec);
      const frame=parse(hash);
      assert.deepEqual(frame,{id,sec,orbit:log.orbit});
      const {turn,height}=frame.orbit;
      assert(Math.sign(turn)===dir&&Math.sign(height)===dir);
      assert.equal(parse(hash.replace(/,(-?\d+)$/,','+Math.round(height*1000+dir))),undefined);
      assert.equal(parse(hash.replace(/,(-?\d+),/,','+Math.round(turn*1000+dir)+',')),undefined);
      assert.deepEqual(view[0].eye,view[1].eye);
      for(const shot of view){
        const {eye,offset}=shot;
        assert.equal(offset.turn,turn);
        assert(Number.isFinite(shot.pitch+offset.tilt+shot.yaw+offset.turn+shot.zoom));
        assert(eye.y>=ctx.height(eye.x,eye.z)+.299);
        assert(Math.hypot(eye.x-before[0].eye.x,eye.z-before[0].eye.z)>.3);
      }
      moveToFrame(ctx,sec?0:entry.length);moveToFrame(ctx,frame.sec);
      log.orbit=frame.orbit;
      assert.deepEqual(capture(),view);
      assert.deepEqual(ctx.driver,seat);
    }
    toggleOrbit(log);advanceOrbit(log,.1,true);
    assert.deepEqual(capture(),before);
    assert.equal(wildlifeHash(log),undefined);
  }
  assert.equal(parse('#'+slug+'='+(Math.round(entry.length*1000)+1)+',0,0'),undefined);
}
const personal={entry:{...getReport('family'),personal:true}};
toggleOrbit(personal);assert.equal(personal.orbit,undefined);
assert.equal(wildlifeFrame('#elephants',()=>personal.entry),undefined);
for(const hash of ['#','#__proto__','#hunt','#river=bad','#family','#zebra-and-foal=1,0,0,0',
  '#leopard=0,+3,0','#hippos=NaN,0,0','#gazelle=0,0,0&key','#giraffe=1000,0,-131',
  '#giraffe=0,0,Infinity','#lioness-and-cub=0,00.,0','#giraffes-at-dusk=100000,0,0']){
  assert.equal(parse(hash),undefined);
}
console.log(Object.keys(subjects).length,'wildlife views passed arc limits, terrain clearance, rewind, restore and private replay checks.');
