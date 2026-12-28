import {landscapeView} from './view-layers.js';
import * as T from 'three';

// A second view through the local water plane. Draw it only while stopped
// nearby or as the bank comes into view. Nothing is baked into the sky.
// The near plane is tilted onto the waterline to exclude submerged bodies.
export function riverMirror(ctx,water,earth){
  const glass={value:null},matrix={value:new T.Matrix4()},amount={value:0};
  const view=landscapeView(new T.PerspectiveCamera());
  const up=new T.Vector3(),ahead=new T.Vector3(),sky=new T.Vector3(0,1,0);
  const floor=new T.Plane(),corner=new T.Vector4(),clip=new T.Vector4();
  const ripple={value:0},daylight={value:new T.Vector3()};
  const lastView=new T.Matrix4(),lastLens=new T.Matrix4();
  let target,last=-10,lastInstant,lastHour;
  function draw(renderer,scene,camera,jeep,small,t,sun){
    daylight.value.copy(sun);
    const p=camera.getWorldPosition(view.position);
    const r=ctx.marsh&&Math.hypot(p.x-ctx.marsh.x,p.z-ctx.marsh.z)<148?ctx.marsh:ctx.passage?.r??ctx.pod;
    if(!r){amount.value=0;return}
    const range=Math.hypot(p.x-r.x,p.z-r.z);
    const level=(r.level??ctx.bank(r.x,r.z).level)+.016;
    if(range>148||p.y<level+.21||p.y>level+91){amount.value=0;return}
    const a=camera.getWorldDirection(ahead);
    const dot=(a.x*(r.x-p.x)+a.z*(r.z-p.z))/Math.max(1,range);
    if(dot<-.47){amount.value=0;return}
    const show=(1-T.MathUtils.smoothstep(range,80,148))*T.MathUtils.smoothstep(dot,-.47,.36)
      *(1-T.MathUtils.smoothstep(p.y-level,72,91));
    if(show<=0){amount.value=0;return}
    amount.value=show;
    // In an interactive photograph the viewer can move while the river
    // clock stands still. Cache a stationary shot, never the previous lens.
    if(ctx.riverPhoto){
      if(target&&ctx.hour===lastHour&&ctx.animalTime===lastInstant&&lastView.equals(camera.matrixWorld)&&
          lastLens.equals(camera.projectionMatrix))return;
      lastView.copy(camera.matrixWorld);lastLens.copy(camera.projectionMatrix);
      lastInstant=ctx.animalTime;lastHour=ctx.hour;
    }else{
      lastInstant=undefined;
      if(target&&t>=last&&t-last<(small?.115:.067))return;
    }
    last=t;
    if(!target){
      target=new T.WebGLRenderTarget(small?322:622,small?224:376,{depthBuffer:true});
      target.texture.colorSpace=T.LinearSRGBColorSpace;
      target.texture.name='Bank and animals above the ford';
      glass.value=target.texture;
    }
    p.y=2*level-p.y;
    up.set(0,1,0).applyQuaternion(camera.getWorldQuaternion(view.quaternion));
    up.y=-up.y;a.y=-a.y;
    view.up.copy(up);
    view.lookAt(a.add(p));
    view.near=camera.near;view.far=camera.far;
    view.projectionMatrix.copy(camera.projectionMatrix);
    view.projectionMatrix.elements[0]*=.88;view.projectionMatrix.elements[5]*=.8;
    view.projectionMatrixInverse.copy(view.projectionMatrix).invert();
    view.updateMatrixWorld();
    matrix.value.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse);
    ripple.value=level;
    floor.set(sky,-level+.034).applyMatrix4(view.matrixWorldInverse);
    clip.set(floor.normal.x,floor.normal.y,floor.normal.z,floor.constant);
    corner.set(Math.sign(clip.x)||1,Math.sign(clip.y)||1,1,1).applyMatrix4(view.projectionMatrixInverse);
    clip.multiplyScalar(2/clip.dot(corner));
    const m=view.projectionMatrix.elements;
    m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1;m[14]=clip.w;
    view.projectionMatrixInverse.copy(view.projectionMatrix).invert();
    const prev=renderer.getRenderTarget(),shadows=renderer.shadowMap.autoUpdate,car=jeep.visible;
    water.visible=earth.visible=jeep.visible=false;
    renderer.shadowMap.autoUpdate=false;
    try{renderer.setRenderTarget(target);renderer.render(scene,view)}
    finally{
      renderer.setRenderTarget(prev);water.visible=earth.visible=true;
      jeep.visible=car;renderer.shadowMap.autoUpdate=shadows;
    }
  }
  if(ctx.free){ctx.drawRiver=draw;ctx.riverSun=daylight}
  return {uniforms:{riverGlass:glass,riverMatrix:matrix,mirrorWeight:amount,baseStage:ripple,riverSun:daylight},
    dispose(){target?.dispose();delete ctx.drawRiver;delete ctx.riverSun}};
}
