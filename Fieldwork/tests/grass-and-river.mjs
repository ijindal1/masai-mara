import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadRelief,dist} from '../../studio/src/reserve.js';
import {newSafari} from '../../studio/src/roam.js';
import {weather} from '../../studio/src/conditions.js';
import {startReport,getReport,moveToFrame} from '../../studio/src/radio.js';
import {surfacing} from '../../studio/src/surfacing.js';
import {wildlifeCues} from '../../studio/src/wildlife-cues.js';

globalThis.__MARA_ASSETS__=Object.fromEntries(['hollows','relief','cover'].map(k=>
  [k,readFileSync('studio/public/land/'+k+'.bin').toString('base64')]));
await loadRelief();
function replay(id,length){
  const entry={...getReport(id),length};
  Object.assign(weather,{green:entry.green,rain:false,night:false});
  const ctx=newSafari({...entry,id:'view'},entry.seed,entry.start);
  startReport(ctx,entry,{});
  return t=>{
    moveToFrame(ctx,t);
    return entry.actors.map(key=>ctx.creatures.find(a=>a.id===key));
  };
}

// Extend the observation past the end of the shot to see the herd set off again.
const gazelles=replay('gazelle',25);
const waiting=gazelles(10);
assert(gazelles(4)[0].listen>.9);
let previous=gazelles(6);
for(let frame=6*24+1;frame<=15*24;frame++){
  const t=frame/24,pair=gazelles(t);
  for(const [i,a] of pair.entries()){
    const b=previous[i];
    assert(a.launches>=b.launches&&a.landings>=b.landings);
    assert.equal(a.launches-a.landings,a.lift>0?1:0,'Landing and flight disagreed');
    if(a.landings>b.landings)assert(a.speed>3,'Stopped mid-bound');
    if(t>=7.75){
      assert.equal(a.landings,2);
      assert.equal(a.lift,0);
      assert(Math.abs(a.speed-b.speed)*24<4,'Abrupt change in pace after landing');
      assert(Math.abs(dist(a,b)-(a.speed+b.speed)/(2*24))<.001,'Gazelle slid or jumped ahead');
    }
    if(t>=9.75&&t<=11.75){
      assert(a.still>.9&&a.speed===0&&a.stride===0);
      assert.equal(dist(a,waiting[i]),0,'Moved during the watchful pause');
    }
    if(t===15)assert(a.speed>1&&dist(a,waiting[i])>3,'Failed to set off again');
  }
  previous=pair;
}
for(const a of gazelles(25))assert(a.speed===0&&a.landings===2);
assert.deepEqual(gazelles(10),waiting,'Seeking changed the resting pose');

// Compare the breath with the same water level, swell and call but no blow.
const pod=replay('pod',15),start=getReport('pod').start;
const calls=pod(5).map(a=>5-a.blow);
assert(calls[1]>calls[0]+2.34,'The second hippo answered before the first finished');
for(const [i,at] of calls.entries()){
  const below=pod(at-1.4)[i];
  assert(below.waterborne&&below.submerge>.95&&below.call<0);
  for(const offset of [0,.65,1.3]){
    const t=at+offset,a=pod(t)[i];
    const response=surfacing(a,start+t),base=surfacing({...a,blow:undefined},start+t);
    assert(a.submerge===0&&Math.abs(a.blow-offset)<1e-6);
    if(offset===0){
      assert(response.breath>.95&&response.ear>.95);
      assert(response.immersion<base.immersion-.1&&response.tilt>base.tilt+.05,'Muzzle failed to lift');
    }else if(offset===.65){
      assert(Math.abs(a.call-offset)<1e-6);
      assert(response.immersion>base.immersion&&response.tilt<base.tilt,'Missed the settling motion');
    }else assert.deepEqual(response,base,'Breath altered the next call');
  }
}

// Check the first frame crossing each cue, including exact frame boundaries.
const beats={
  cubs:[2.02,5.49,5.72,7.79,8.23,9.78,13.46],stripes:[2.83,3.57,6.3,9.98,11.42],
  browse:[5.16,6.88,7.69,10.62],giraffe:[4.12,6.31],spotted:[1.5,4.2,9.42,12.97,14.7],
  gazelle:[3.32,5.84,8.88,10.08],hunt:[3.5],passage:[1.87]
};
for(const [id,times] of Object.entries(beats))for(const fps of [12,24,30,48,60,120]){
  const entry=getReport(id),creatures=(entry?.actors??['leader']).map(id=>({id}));
  const view={creatures,log:entry&&{entry,sec:0},animalTime:100};
  if(id==='hunt')view.hunt={lionId:creatures[0].id,alarm:104.23};
  if(id==='passage')view.passage={leader:'leader',age:-5};
  const dt=1/fps,heard=[];
  for(let n=1;n<=(entry?.length??4)*fps;n++){
    if(view.log)view.log.sec+=dt;
    if(view.passage)view.passage.age+=dt;
    view.animalTime+=dt;
    wildlifeCues(view,dt,(a,make)=>{
      assert(a&&typeof make==='function','Cue missing actor or sound');
      heard.push(n);
    });
    wildlifeCues(view,0,()=>assert.fail(id+' sound repeated while paused'));
  }
  assert.deepEqual(heard,times.map(t=>Math.ceil(t*fps-1e-7)),id+' cue frames at '+fps+' fps');
}
console.log('Gazelle landings and restart, hippo breath and reply, wildlife sound crossings and pauses passed.');
