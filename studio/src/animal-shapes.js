import {applySkylight} from './animal-skin.js';
// Keep the expensive construction geometry in bind pose. Independent
// skeletons, joints, coat seeds, approach responses and world clocks still
// belong to each animal. Even on the long route no two poses share bones.
import * as T from 'three';
const stock=new Map(),partsByMaterial=new WeakMap();
export function animalSurface(base,material,seed){
  // One set of GPU buffers per herd's material. Other scenes own their
  // own handles, so disposing a region cannot invalidate a returning jeep.
  let map=partsByMaterial.get(material);
  if(!map)partsByMaterial.set(material,map=new WeakMap());
  let shared=map.get(base);
  if(!shared){
    const fresh=a=>new T.BufferAttribute(a.array,a.itemSize,a.normalized);
    shared={index:base.index?fresh(base.index):null,attributes:{}};
    for(const [k,a] of Object.entries(base.attributes))if(k!=='zone')shared.attributes[k]=fresh(a);
    map.set(base,shared);
  }
  const g=new T.BufferGeometry();
  if(shared.index)g.setIndex(shared.index);
  for(const [k,a] of Object.entries(shared.attributes))g.setAttribute(k,a);
  const zone=base.attributes.zone.clone();
  for(let i=1;i<zone.array.length;i+=3)zone.array[i]=seed;
  g.setAttribute('zone',zone);
  g.boundingSphere=base.boundingSphere.clone();
  return g;
}
export function animalShape(key,build,material,seed){
  let template=stock.get(key);
  if(!template){
    template=build();
    applySkylight(template.mesh.geometry,key);
    stock.set(key,template);
  }
  const {mesh:base}=template,source=base.skeleton.bones;
  const mesh=new T.SkinnedMesh(animalSurface(base.geometry,material,seed),material);
  const bones=source.map(original=>{
    const bone=new T.Bone();
    bone.name=original.name;bone.slot=original.slot;
    bone.position.copy(original.position);
    bone.quaternion.copy(original.quaternion);bone.scale.copy(original.scale);
    return bone;
  });
  for(let j=0;j<bones.length;j++){
    const parent=source[j].parent;
    (parent===base?mesh:bones[parent.slot]).add(bones[j]);
  }
  mesh.bind(new T.Skeleton(bones));
  mesh.name=base.name;
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.boundingSphere=base.boundingSphere.clone();
  const mark=template.mark.clone();bones[template.mark.parent.slot].add(mark);
  function remap(a){
    if(!a||typeof a!=='object')return a;
    if(a.isBone)return bones[a.slot];
    if(Array.isArray(a))return a.map(remap);
    if(a.isVector3||a.isQuaternion)return a.clone();
    const b={};
    for(const k of Object.keys(a))b[k]=remap(a[k]);
    return b;
  }
  return {mesh,mark,...remap(template.links)};
}

