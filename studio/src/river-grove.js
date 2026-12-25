import * as T from 'three';
import {branches,forkHeight} from './leopard.js';
import {throughCrown} from './forest-light.js';
import {onBark} from './branch-contact.js';
import {fillFork,bladeMaterial} from './bank-canopy.js';
import {Batch,grove} from './flora.js';

export function riverGrove(root,ctx,mats){
  const seen=new Map(),contacts=new Map();
  const frond=throughCrown(bladeMaterial(mats.blades));
  ctx.boughContact=(animal,mesh)=>contacts.get(animal.tree)?.pose(animal,mesh);
  const dispose=tree=>{
    for(const mesh of tree.children)mesh.geometry.dispose();
    const key=tree.userData.branch;
    contacts.get(key).mat.dispose();contacts.delete(key);
    tree.removeFromParent();
  };
  function grow(b){
    const tree=new T.Group();
    tree.position.set(b.x,ctx.height(b.x,b.z),b.z);tree.rotation.y=b.a;
    tree.name='Low bough above the bank';root.add(tree);
    const recipe={wood:new Batch(),leaves:new Batch()};
    const blades=new Batch();
    grove(91557+921*b.key,recipe).riverside(forkHeight,(r,stem,fan)=>fillFork(r,blades,stem,fan));
    const bed=onBark(mats.wood,tree,b);
    throughCrown(bed.mat);
    tree.userData.branch=b.key;contacts.set(b.key,bed);
    recipe.wood.commit(tree,'Old fork',bed.mat,mats.woodDepth,true);
    recipe.leaves.commit(tree,'River canopy',mats.leaves,mats.leafDepth,true);
    blades.commit(tree,'Low sprays',frond,mats.woodDepth,true);
    tree.userData.light={position:tree.position,time:0};
    for(const mesh of tree.children)mesh.userData.riverTree=tree.userData.light;
    return tree;
  }
  return {
    update(x,z,t){
      if(!ctx.free)return;
      for(const b of branches){
        const dist=(x-b.x)**2+(z-b.z)**2;
        if(dist<483**2&&!seen.has(b))seen.set(b,grow(b));
        const model=seen.get(b);
        if(!model)continue;
        model.userData.light.time=t;
        contacts.get(b.key).clear();
        if(dist>597**2){dispose(model);seen.delete(b);continue}
        for(const mesh of model.children){
          mesh.castShadow=dist<95**2;
          const g=mesh.geometry;
          g.setDrawRange(0,g.userData.ranges[dist<104**2?2:dist<225**2?1:0]);
        }
      }
    },
    dispose(){for(const model of seen.values())dispose(model);seen.clear();frond.dispose();delete ctx.boughContact}
  };
}
