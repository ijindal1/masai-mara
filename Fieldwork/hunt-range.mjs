// Run from the project root. Compile each variation in memory, leaving the game intact.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {loadRelief} from '../studio/src/reserve.js';
import {planting} from '../studio/src/standing-cover.js';
import {huntLocation} from '../studio/src/hunt-take.js';
import {createHunt} from '../studio/src/hunt-sim.js';
globalThis.__MARA_ASSETS__=Object.fromEntries(['hollows','relief','cover'].map(k=>
 [k,readFileSync('studio/public/land/'+k+'.bin').toString('base64')]));
await loadRelief();
const url=new URL('../studio/src/hunt-sim.js',import.meta.url);
const src=readFileSync(url,'utf8');
assert.equal(src.split('d>11.3').length,2);
function scene(build){
  const ctx=huntLocation();
  ctx.hunt=true;
  planting(ctx);
  return build(ctx);
}
const original=scene(createHunt);
const runs=[];
function verify(h,reference){
  for(let i=0;i<=1200;i++)assert.deepEqual(h.sample(i/60),reference.sample(i/60));
}
for(const range of [11,11.3,11.5,12,22.6]){
  const code=src.replace('d>11.3','d>'+range)
    .replace(/from '([.][^']+)'/g,(_,s)=>"from '"+new URL(s,url).href+"'")
    .replace('return {duration,alarm','return {trace:herd.map(m=>[m.id,m.sourceId,m.noticedAt]),duration,alarm');
  async function run(source){
    const mod=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
    return scene(mod.createHunt);
  }
  const h=await run(code);
  if(range===11.5){
    const edge="caller.id==='hunt/zebra/1' && q.id==='hunt/zebra/6'";
    const blocked=await run(code.replace('if(d>11.5)', 'if(d>11.5 || ('+edge+'))'));
    verify(blocked,original);
    const restored=await run(code.replace('if(d>11.5)', 'if(d>11.3 && !('+edge+'))'));
    verify(restored,h);
    console.log('Edge 1 -> 6 alone reproduces the change in both directions.');
  }
  const frames=[];
  let min=Infinity,at;
  for(let i=0;i<=h.duration*60;i++){
    const t=i/60,s=h.sample(t);
    if(range===11.3)assert.deepEqual(s,original.sample(t));
    assert.equal(s.animals.length,11);
    assert(Number.isFinite(s.distance));
    for(const a of s.animals) assert([a.x,a.z,a.angle].every(Number.isFinite));
    if(s.distance<min){min=s.distance;at=t}
    frames.push({target:s.targetId,gap:s.distance,xy:s.animals.map(a=>[a.x,a.z])});
  }
  const stats={range,alarm:h.alarm,full:Math.max(...h.trace.map(a=>a[2])),target:h.finalId,switch:h.switchTime,min,at};
  console.log(stats,h.trace[5]);
  runs.push({...stats,trace:h.trace,frames});
}
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(runs));
