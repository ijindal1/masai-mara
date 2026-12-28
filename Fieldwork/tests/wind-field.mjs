// The same instant must restore the same wind, airborne soil and grass
// pressure, whether approached by playing, seeking or rewinding.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {windTravel} from '../../studio/src/wind-field.js';
import {hoofDust} from '../../studio/src/hoof-dust.js';
import {contactGrass,groundContact} from '../../studio/src/underfoot.js';
import {stepMarks} from '../../studio/src/prints.js';
import {loadRelief} from '../../studio/src/reserve.js';
import {newSafari} from '../../studio/src/roam.js';
import {planting} from '../../studio/src/standing-cover.js';
import {weather} from '../../studio/src/conditions.js';
import {startReport,getReport} from '../../studio/src/radio.js';

const travel=windTravel();
travel.update(-3.1);
const run=travel.value.slice();
assert.equal(run[0],0);
assert(run.every((d,i)=>!i||d>run[i-1]));
travel.update(9);
assert.notDeepEqual(travel.value,run);
travel.update(-3.1);
assert.deepEqual(travel.value,run);

const scene=new T.Group(),dust=hoofDust(scene),mesh=scene.children[0];
const day={hour:12,dust:1,evening:0};
const photo={bank:()=>null,height:()=>0,hunt:{sample:t=>({
  animals:[{x:7*t,z:0,run:t>0?1:0,step:10*t,angle:0,kind:'Zebra'}]
})}};
function frame(t){
  photo.huntTime=t;
  dust.update(t,day,photo,t);
  const count=mesh.geometry.instanceCount;
  const read=name=>mesh.geometry.getAttribute(name).array.slice(0,count*4);
  return [read('plant'),read('kick'),mesh.material.uniforms.windRun.value.slice()];
}
const chase=frame(4.25);
assert(chase[0].length>0);
assert.equal(frame(-1)[0].length,0);
frame(8);
assert.deepEqual(frame(4.25),chase);
dust.update(5,{...day,dust:0});
assert.equal(mesh.visible,false);

const shader={uniforms:{},vertexShader:T.ShaderLib.lambert.vertexShader};
contactGrass(shader,{value:0});
const field=shader.uniforms.trampled.value.image.data;
const camera=new T.PerspectiveCamera();
const body=new T.SkinnedMesh();
body.bind(new T.Skeleton([]));
const elephant={species:'Elephant',body,object:body,animal:{speed:3,vx:3,vz:0}};
groundContact(camera,[elephant]);
const running=field.slice();
assert(running.some((v,i)=>i%4===2&&v*2>running[i-1]+10));
elephant.animal.speed=0;
groundContact(camera,[elephant]);
assert.notDeepEqual(field,running);
elephant.animal.speed=3;
groundContact(camera,[elephant]);
assert.deepEqual(field,running);
elephant.animal.rush=1;
groundContact(camera,[elephant]);
assert(field.some((v,i)=>i%4===1&&v>running[i]+50),'Hurrying pads press a deeper trail');
groundContact(camera,[]);
assert(!field.some(Boolean));

// Rebuild the family's actual dry contacts, without a rendered frame
// history. A reverse seek should restore even the fine cloud's texture.
globalThis.__MARA_ASSETS__=Object.fromEntries(['hollows','relief','cover'].map(k=>
  [k,readFileSync('studio/public/land/'+k+'.bin').toString('base64')]));
await loadRelief();
const entry=getReport('family');
weather.green=entry.green;
const ctx=newSafari({...entry,id:'view'},entry.seed,entry.start);
planting(ctx);
startReport(ctx,entry,{});
const marks=stepMarks(scene,ctx,dust);
function family(t){
  ctx.log.sec=t;
  ctx.advance(0,0,0,true,entry.start+t);
  marks.begin();marks.finish();
  dust.update(t,ctx.conditions,null,ctx.animalTime);
  const read=name=>{
    const a=mesh.geometry.getAttribute(name);
    return a.array.slice(0,mesh.geometry.instanceCount*a.itemSize);
  };
  return {plant:read('plant'),pad:read('pad'),kick:read('kick'),wind:mesh.material.uniforms.windRun.value.slice()};
}
const peak=family(8);
// Light soil still lifts at a walk. Only the hurrying calf should leave
// a dense sequence of full-strength puffs, each at a different landing.
function burstSince({pad,plant},t){
  const times=new Set();
  for(let i=0;i<plant.length/4;i++){
    if(!pad[3*i+2]||pad[3*i+1]<=.5||plant[4*i+3]<t)continue;
    assert(pad[3*i]>0&&pad[3*i]<.65,'An adult kicked up a running plume');
    times.add(plant[4*i+3]);
  }
  return times.size;
}
assert(burstSince(peak,5)>=9,'The calf left no airborne trail');
assert(peak.plant.every((v,i)=>i%4!==3||v<=8),'Dust appeared before a landing');
assert.equal(burstSince(family(16),12),0,'Running plumes lingered after the reunion');
assert.equal(burstSince(family(2),0),0);
family(6.33);
assert.deepEqual(family(8),peak);
dust.update(8,{...ctx.conditions,dust:0});
assert.equal(mesh.visible,false);
console.log('Wind, dust replay and grass recovery passed');
