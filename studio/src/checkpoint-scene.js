import * as T from 'three';
import {entryAngle,toGate} from './entry.js';

// Only the transforms are new. Stone, wood, shadow data and the two
// spreading trees are shared with the opening, including the wind clock.
export function sekenani(scene,opening,cast,flora){
  const root=new T.Group();
  root.name='Sekenani on the Mara map';
  scene.add(root);
  root.rotation.y=entryAngle;
  const source=opening.getObjectByName('Sekenani · portal');
  const portal=source.clone();portal.visible=true;root.add(portal);
  const trees=flora.atGate(root);
  const keeper=cast.gate(root);
  const inverse=new T.Matrix4();
  let previous=0;
  return {
    inverse,
    sync(ctx){
      root.visible=false;
      root.position.y=ctx.free?ctx.height(0,0):0;
      root.updateMatrixWorld();
      inverse.copy(root.matrixWorld).invert();
    },
    update(t,ctx,eye){
      const d=Math.hypot(eye.x,eye.z);
      root.visible=ctx.free&&d<615;
      if(!root.visible)return;
      const p=toGate(eye.x,eye.z);
      trees(t,p.x,p.z,ctx);
      keeper(t,d,Math.min(.1,t-previous),p.x,p.z);
      previous=t;
    }
  };
}
