// Run against the production location, including the real hill and rocks.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadRelief} from '../../studio/src/reserve.js';
import {planting} from '../../studio/src/standing-cover.js';
import {huntLocation} from '../../studio/src/hunt-take.js';
import {createHunt} from '../../studio/src/hunt-sim.js';
import {closestWarning} from '../../studio/src/warnings.js';

globalThis.__MARA_ASSETS__=Object.fromEntries(['hollows','relief','cover'].map(k=>
 [k,readFileSync('studio/public/land/'+k+'.bin').toString('base64')]));
await loadRelief();
const ctx=huntLocation();
ctx.hunt=true;
const field=planting(ctx);
const hunt=createHunt(ctx);
const {duration,alarm,launch,switchTime,finish,firstId,lionId,originalId,finalId,sample}=hunt;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const byId=(t,id)=>sample(t).animals.find(a=>a.id===id);
assert(alarm>0&&alarm<launch&&launch<switchTime&&switchTime<finish&&finish<duration);
const cast=sample(0).animals,herd=cast.filter(a=>a.kind==='Zebra');
const first=byId(0,firstId);
assert.equal(cast.length,herd.length+1);
assert.equal(herd.length,10);
assert.equal(byId(0,lionId).variant,false);
assert.equal(byId(0,lionId).kind,'Lion');
assert.equal(first.noticedAt,alarm);
assert.equal(first.sourceId,lionId);
assert.equal(sample(alarm-.01).alertCount,0);
assert.equal(sample(alarm+.39).alertCount,1);
assert.equal(sample(launch).alertCount,herd.length);
assert(byId(alarm-.1,firstId).graze>.6&&byId(alarm+.39,firstId).graze<.01);
assert.equal(sample(alarm-.1).warnings.length,0);
const {warnings}=sample(alarm+.4);
assert.equal(closestWarning({warnings},ctx.driver).id,firstId);
assert.deepEqual([warnings[0].x,warnings[0].z],[first.x,first.z]);

// Follow the actual relay. It must terminate at the first animal and
// carry the cue through at least one intermediate observer.
for(const m of herd){
  assert(Number.isFinite(m.noticedAt)&&m.noticedAt<m.fleeAt);
  assert.equal(byId(m.fleeAt-.02,m.id).speed,0);
  assert(byId(m.fleeAt+2,m.id).speed>8);
  assert(Number.isFinite(m.routeGrade)&&Number.isFinite(m.routeCost));
  if(m.id===firstId)continue;
  const source=byId(0,m.sourceId);
  assert(source.noticedAt<m.noticedAt&&distance(source,m)<=11.3);
}
assert(herd.some(m=>m.sourceId!==firstId&&m.sourceId!==lionId));

// The replacement target has a shorter predicted interception line.
assert.notEqual(originalId,finalId);
assert.equal(sample(switchTime-.001).targetId,originalId);
assert.equal(sample(switchTime).targetId,finalId);
const lion=byId(switchTime,lionId);
const gap=m=>Math.hypot(m.x+.72*m.vx-lion.x,m.z+.72*m.vz-lion.z);
assert(gap(byId(switchTime,finalId))<gap(byId(switchTime,originalId)));
assert.equal(byId(duration,lionId).speed,0);
assert(sample(duration).distance>40);

// Check each step, including the turn, top speed and braking. Reconstruct
// the encounter in a fresh simulation and compare in reverse order.
let margin=Infinity,previous;
const frames=[];
for(let tick=0;tick<=duration*60;tick++){
  const frame=sample(tick/60);
  const {animals}=frame;
  margin=Math.min(margin,frame.distance);
  for(const [i,m] of animals.entries()){
    for(const k of ['x','z','angle','step','speed','run','graze','look'])assert(Number.isFinite(m[k]));
    if(previous){
      const a=previous[i];
      assert(distance(a,m)<.25&&Math.abs(m.angle-a.angle)<.07);
      assert(m.step>=a.step&&m.step-a.step<.52);
    }
    for(let j=0;j<i;j++)assert(distance(m,animals[j])>3,'Overlapping animals at '+tick);
  }
  if(tick%15===0)frames.push(frame);
  previous=animals;
}
assert.equal(margin,hunt.margin);
assert(margin>3&&margin<6);
const replay=createHunt(ctx);
for(let i=frames.length-1;i>=0;i--)assert.deepEqual(replay.sample(i/4),frames[i]);
const changed=other=>herd.some(m=>distance(byId(14,m.id),other.sample(14).animals.find(a=>a.id===m.id))>1);
assert(changed(createHunt({...ctx,height:()=>0})),'Elevation must influence escape routes');
assert(changed(createHunt({...ctx,blockedView:null})),'Cover must influence escape routes');
field.dispose();
console.log('Lioness hunt passed with '+herd.length+' zebras, '+frames.length+' reverse checks and '+margin.toFixed(2)+' m clearance');
