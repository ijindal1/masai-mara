import * as T from 'three';
import {animalSurface} from './animal-shapes.js';
import {closePatch} from './underfoot.js';

import {cut} from './groom.js';
import {inBackground} from './in-background.js';
const cache=new WeakMap();
let factory;
export const groomInBackground=makeWorker=>{factory=makeWorker};

export function guardHairs(g,spotted,male,cub=false){
  const key=g.attributes.position.array;
  if(cache.has(key))return cache.get(key);
  const data={index:g.index.array,attributes:{},spotted,male,cub};
  for(const [name,attribute] of Object.entries(g.attributes))data.attributes[name]=attribute.array;
  const result={};
  cache.set(key,result);
  const ready=payload=>{
    const fine=new T.BufferGeometry();
    for(const [name,buffer] of Object.entries(payload)){
      fine.setAttribute(name,name==='cavity'?new T.BufferAttribute(buffer,1,true):new T.BufferAttribute(buffer,name.startsWith('skin')?4:3));
    }
    fine.boundingSphere=g.boundingSphere.clone();
    result.template=fine;
    return fine;
  };
  if(factory&&typeof Worker!=='undefined')result.task=inBackground(factory,()=>cut(data),data).then(ready);
  else ready(cut(data));
  return result;
}

export function furLayer(mesh,spotted,male,cub=false){
  let layer,seed;
  let pending;
  function build(template){
    const g=mesh.geometry;
    seed=g.attributes.zone.getY(0);
    const geometry=animalSurface(template,mesh.material,seed);
    const coat=new T.SkinnedMesh(geometry,mesh.material);
    coat.bind(mesh.skeleton,mesh.bindMatrix);
    coat.boundingSphere=mesh.boundingSphere;
    coat.name='Guard hairs';
    coat.receiveShadow=true;
    mesh.add(coat);
    return coat;
  }
  return function update(range,flight=false){
    const close=range<23||closePatch.strength>.1&&Math.hypot(mesh.position.x-closePatch.x,mesh.position.z-closePatch.z)<5.2;
    if(!flight&&(close||range<57))pending??=guardHairs(mesh.geometry,spotted,male,cub);
    if(flight||!close||!pending?.template){if(layer)layer.visible=false;return}
    layer??=build(pending.template);
    const tone=mesh.geometry.attributes.zone.getY(0);
    if(seed!==tone){
      seed=tone;
      const zones=layer.geometry.attributes.zone;
      for(let i=1;i<zones.array.length;i+=3)zones.array[i]=seed;
      zones.needsUpdate=true;
    }
    layer.visible=true;
  };
}
