// Re-record with node Fieldwork/tests/road-replay.mjs --record when
// changing this route. Only the vehicles are sampled. The animals and
// the rest of the world still run on the reserve clock.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {loadRelief} from '../../studio/src/reserve.js';
import {weather} from '../../studio/src/conditions.js';
import {newSafari} from '../../studio/src/roam.js';
import {planting} from '../../studio/src/standing-cover.js';
import {guideDrive} from '../../studio/src/signals.js';
import {roadRecorder} from '../../studio/src/rewind.js';
import {getReport,startReport,moveToFrame,advanceReport} from '../../studio/src/radio.js';

globalThis.__MARA_ASSETS__=Object.fromEntries(['hollows','relief','cover'].map(k=>
 [k,readFileSync('studio/public/land/'+k+'.bin').toString('base64')]));
await loadRelief();
const entry=getReport('road');
Object.assign(weather,{green:entry.green,rain:false,night:false});
const create=()=>newSafari({...entry,id:'view'},entry.seed,entry.start);
const route=create();
route.passenger=true;
route.hour=entry.minutes/60;
route.traffic.length=0;
route.log={entry,guided:true,sec:0};
route.meetJeep(234);
route.advance(0,0,0,false,entry.start);
planting(route);
const frames=[],record=roadRecorder();
for(let i=0;i<=entry.length*60;i++){
  const t=i/60;
  route.log.sec=t;
  if(i)route.advance(1/60,guideDrive(route,1/60),0,false,entry.start+t);
  if(i%10===0)frames.push(record(route,0,0,1,0));
}
if(process.argv.includes('--record')){
  const body=frames.map(f=>'  '+JSON.stringify(f)).join(',\n');
  writeFileSync('studio/src/road-vehicles.json','[\n'+body+'\n]\n');
  console.log(frames.length+' samples, '+route.odometer.toFixed(1)+' metres');
  process.exit(0);
}
assert.equal(entry.frames.length,frames.length);
const car=ctx=>[ctx.driver.x,ctx.driver.z,ctx.driver.angle,ctx.odometer,
  ...ctx.traffic.flatMap(v=>[v.x,v.z,v.angle]),ctx.animalTime];
for(const personal of [false,true]){
  const ctx=create(),take=personal?{...entry,id:'my-123',personal,lines:[]}:entry;
  startReport(ctx,take,{});
  planting(ctx);
  const start=car(ctx);
  const snapshot=roadRecorder();
  let previous,peak=0;
  for(const [index,reference] of frames.entries()){
    const t=reference[0]-entry.start;
    moveToFrame(ctx,t);
    const got=snapshot(ctx,0,0,1,0);
    assert.equal(got.length,reference.length);
    peak=Math.max(peak,...got.map((n,i)=>Math.abs(n-reference[i])));
    if(index===42)previous=car(ctx);
  }
  assert(peak<.01,'Drive no longer matches the recorded route at '+peak);
  assert(ctx.log.done);
  moveToFrame(ctx,7);
  assert.deepEqual(car(ctx),previous);
  assert(ctx.log.paused&&!ctx.log.done);
  moveToFrame(ctx,0);
  assert.deepEqual(car(ctx),start);
  const at=t=>{moveToFrame(ctx,t);return car(ctx)};
  const midway=at(4.42);
  at(25.31);at(17.73);
  assert.deepEqual(at(4.42),midway);
  ctx.log.paused=false;
  advanceReport(ctx,.5,()=>{});
  const resumed=car(ctx);
  assert.deepEqual(at(4.92),resumed);
}
console.log('Guided replay and saved drives rewind and resume in the same lane.');
