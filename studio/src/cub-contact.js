import {Vector3} from 'three';

// A fresh pair is created for every sample, even on a backwards seek.
// Either cat can be posed first. Never bind to a previous frame's rig.
const pending=new WeakMap(),aim=new Vector3(),point=new Vector3();

function follow(head,weight){
  head.getWorldPosition(point).addScaledVector(aim,weight);
  head.position.copy(head.parent.worldToLocal(point));
}

export function greetCub(rig,animal){
  const {pair}=animal.invitation;
  const {greet,bow,handover}=pair;
  if(!greet)return;
  const other=pending.get(pair);
  if(!other||other===rig){pending.set(pair,rig);return}
  pending.delete(pair);
  const mother=(animal.young?other:rig).head,cub=(animal.young?rig:other).head;
  // The lioness draws her chin in as the cub steps beneath it. Both
  // turn onto the same cheek before letting their heads come to rest.
  mother.rotation.y-=.094*handover;
  cub.rotation.y-=.17*handover;
  mother.rotation.z+=.172*handover;
  mother.position.x-=.067*bow;
  cub.position.x-=.038*bow;
  // Follow the surface from the small nose, across the brow, to the
  // far cheek. Share the last few cm of reach between the two necks.
  aim.set(.56,.105,-.023)
    .lerp(point.set(.427,.311,-.068),bow)
    .lerp(point.set(.43,.225,-.137),handover);
  aim.x-=.06*bow*(1-bow); // Dip into the concave bridge of the nose.
  // The bridge widens below the brow. Ride over it as the cub ducks.
  const bridge=(bow-.65)/.129;
  aim.x+=.012*Math.exp(-bridge*bridge);
  cub.localToWorld(aim).sub(mother.localToWorld(point.set(.598,.076,0))).multiplyScalar(greet);
  follow(mother,.61);
  follow(cub,-.39);
}
