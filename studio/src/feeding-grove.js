import * as T from 'three';
import {Batch,grove} from './flora.js';
import {leafContact,reachPose,pluckTime} from './browse.js';
const point=(x,y,z)=>new T.Vector3(x,y,z);
const {atan2,hypot}=Math;

// The tree and the giraffe have independent lifetimes. A twig flexes about
// its fork, with a short, damped return when the leaf is stripped away.
export function brushBend(branch,force){
  const rest=branch.rest,dip=reachPose(branch,force);
  const x=1.14+rest.x-dip.x,y=.19+rest.y-dip.y;
  return [atan2(y,x)-atan2(.19,1.14),hypot(x,y)/hypot(1.14,.19)];
}
export function feedingGrove(root,ctx,mats){
  const trees=new Map();
  const entry=ctx.log?.entry;
  const close=entry?.id==='browse'?ctx.creatures.find(a=>a.id===entry.actors[0])?.browse?.tree.key:null;
  function grow(b){
    const model=new T.Group(),tip=new T.Group();
    model.name='Browse patch';model.position.set(b.x,b.height,b.z);
    model.rotation.y=b.angle;model.scale.setScalar(b.size);
    tip.name='Low shoot';
    tip.position.set(b.rest.x+1.14,b.rest.y+.19,0);
    const build=(group,make)=>{
      const pair={wood:new Batch(),leaves:new Batch()};
      make(grove(b.key,pair));
      pair.wood.commit(group,'Thorn wood',mats.wood,mats.woodDepth,true);
      pair.leaves.commit(group,'Thorn leaf',mats.leaves,mats.leafDepth,true);
    };
    const h=5.48+(b.key%147)*.0062;
    const axis=(b.key%100)*.012-.6;
    const level=(ctx.height(b.tx,b.tz)-b.height)/b.size;
    build(model,g=>g.acacia(point(b.stem,level,0),h,.421+(b.key%73)*.001,axis,false,false,
      {lowFork:tip.position,lean:.084,fork:.46,width:.47,thin:.79,bark:0x574435,
        leaf:[0x6d8047,0x798653,0x676d3a,0x7d7d44][b.key%4]}));
    const sprig=b.key===close?new T.Group():null;
    build(tip,g=>g.feedingShoot(!sprig));
    if(sprig){
      sprig.name='Tender leaves';
      build(sprig,g=>g.feedingTip());
      model.add(sprig);
    }
    model.add(tip);root.add(model);
    return {model,tip,tree:b,sprig};
  }
  const remove=branch=>{
    branch.model.traverse(m=>m.geometry?.dispose());
    branch.model.removeFromParent();
  };
  const swaying=new Map();
  return {
    update(x,z){
      if(!ctx.browseTrees)return;
      swaying.clear();
      let bite;
      for(const a of ctx.creatures)if(a.browse){
        const b=a.browse;
        const d=hypot(ctx.driver.x-a.x,ctx.driver.z-a.z);
        const quiet=ctx.flight?1:T.MathUtils.smoothstep(d,6,18+Math.abs(ctx.driver.speed)*1.7);
        const strength=leafContact(b,a.x,a.z,a.angle)*(1-(a.listen||0))*quiet;
        swaying.set(b.tree.key,strength*b.bend);
        if(b.tree.key===close&&strength>.98)bite=b;
      }
      for(const b of ctx.browseTrees){
        const d=(b.x-x)**2+(b.z-z)**2;
        if(d<292**2&&!trees.has(b.key))trees.set(b.key,grow(b));
      }
      for(const [id,branch] of trees){
        const {model,tip,tree,sprig}=branch;
        const d=(tree.x-x)**2+(tree.z-z)**2;
        if(d>338**2){remove(branch);trees.delete(id);continue}
        const level=d<96**2?2:d<168**2?1:0;
        for(const mesh of model.children)if(mesh.geometry){
          mesh.castShadow=level===2;
          mesh.geometry.setDrawRange(0,mesh.geometry.userData.ranges[level]);
        }
        tip.visible=d<150**2;
        if(!tip.visible){if(sprig)sprig.visible=false;continue}
        const [angle,stretch]=brushBend(tree,swaying.get(id)||0);
        tip.rotation.z=angle;tip.scale.setScalar(stretch);
        if(!sprig)continue;
        // The bud follows the twig until release, then the curled tongue.
        // Resolve the last bite across the cycle boundary even on rewind.
        const age=bite?bite.t-pluckTime+(bite.t<pluckTime?bite.period:0):Infinity;
        if(age>ctx.animalTime-entry.start){
          sprig.visible=true;
          sprig.position.set(-1.14,-.19,0).multiplyScalar(stretch).applyQuaternion(tip.quaternion).add(tip.position);
          sprig.rotation.set(0,0,angle);sprig.scale.setScalar(stretch);
        }else if(age<.51&&bite.pick>.03){
          const p=reachPose(tree,bite.pull,bite.pick);
          const [tilt,length]=brushBend(tree,bite.pull);
          const fold=1-bite.pick;
          sprig.visible=true;
          sprig.position.set(p.x,p.y,0);
          sprig.rotation.set(.52*fold,-.42*fold,tilt+.84*fold);
          const size=length*T.MathUtils.smoothstep(bite.pick,.01,.49);
          sprig.scale.set(size,size*(1-.38*fold),size*(1-.53*fold));
        }else sprig.visible=false;
      }
    },
    dispose(){for(const tree of trees.values())remove(tree);trees.clear()}
  };
}
