// The same instant must restore the same wind, airborne soil and grass
// pressure, whether approached by playing, seeking or rewinding.
import assert from 'node:assert/strict';
import * as T from 'three';
import {windTravel} from '../../studio/src/wind-field.js';
import {hoofDust} from '../../studio/src/hoof-dust.js';
import {contactGrass,groundContact} from '../../studio/src/underfoot.js';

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
groundContact(camera,[]);
assert(!field.some(Boolean));
console.log('Wind, dust replay and grass recovery passed');
