import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {fineLayer,landscapeView,reflectionLayer} from './view-layers.js';

// A convex mirror under the windscreen header. Only render it when it
// can actually be seen. The two wing mirrors look down the road as before.
export function cabinMirror(jeep,{pipe,trim,black,steel},cheap){
  const housing=new T.Group();
  housing.position.set(0,2.135,-.592);
  housing.rotation.x=.538;
  jeep.add(housing);
  pipe(steel,[0,2.224,-.646],[0,2.122,-.618],.009);
  pipe(black,[0,2.215,-.644],[0,2.186,-.636],.019);
  const shell=new T.Mesh(new RoundedBoxGeometry(.314,.108,.036,3,.016),trim);
  shell.receiveShadow=true;
  housing.add(shell);
  const adjust=new T.Mesh(new RoundedBoxGeometry(.036,.024,.014,2,.005),black);
  adjust.position.set(0,-.055,-.004);
  housing.add(adjust);
  const target=new T.WebGLRenderTarget(cheap?288:474,cheap?96:158);
  target.texture.repeat.x=-1;
  target.texture.offset.x=1;
  const glass=new T.Mesh(new RoundedBoxGeometry(.294,.095,.009,3,.004),
    new T.MeshBasicMaterial({map:target.texture,color:0xf9fcfb,fog:false}));
  glass.layers.set(fineLayer);
  glass.position.z=.017;
  housing.add(glass);
  const rear=landscapeView(new T.PerspectiveCamera(31,3,.13,1760));
  rear.layers.enable(reflectionLayer);
  const local=new T.Quaternion().setFromEuler(new T.Euler(-.485,Math.PI,0,'YXZ'));
  const frustum=new T.Frustum(),matrix=new T.Matrix4(),bounds=new T.Box3();
  const box=new T.Box3(new T.Vector3(-.156,-.054,-.019),new T.Vector3(.156,.054,.024));
  let last=-Infinity;
  return (scene,renderer,camera,t)=>{
    if(!jeep.visible||camera.position.z<-.517)return;
    const dt=t-last;
    if(dt>=0&&dt<(cheap?.137:.08))return;
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    // During setup the mirror sits just outside a wide windscreen. Draw
    // it once under the cover so the first hill cannot stall the jeep.
    const prepare=last===-Infinity&&t===0&&!cheap;
    if(!prepare&&!frustum.intersectsBox(bounds.copy(box).applyMatrix4(housing.matrixWorld)))return;
    last=t;
    rear.position.copy(housing.position).applyMatrix4(jeep.matrixWorld);
    rear.quaternion.copy(jeep.quaternion).multiply(local);
    rear.updateMatrixWorld();
    const previous=renderer.getRenderTarget(),shadows=renderer.shadowMap.autoUpdate;
    try{
      renderer.shadowMap.autoUpdate=false;
      renderer.setRenderTarget(target);
      renderer.render(scene,rear);
    }finally{
      renderer.setRenderTarget(previous);
      renderer.shadowMap.autoUpdate=shadows;
    }
  };
}
