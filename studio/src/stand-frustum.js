// An instanced draw covering a square kilometre will pass a normal
// object-level frustum test even through binoculars. Keep the planting
// plan intact and compact only the visible matrices for each view.
import {Frustum,Matrix4,Sphere,Vector3} from 'three';

const eye=new Frustum(),clip=new Matrix4(),position=new Vector3();
function makeBatch(group,n){
  const bound=new Sphere();
  for(const mesh of group)bound.union(mesh.geometry.boundingSphere);
  // Include the full wind excursion of the thinnest branchlets.
  bound.radius+=.37;
  const spheres=Array.from({length:n},()=>new Sphere());
  const matrices=new Float32Array(16*n),colours=new Float32Array(3*n);
  const last=new Int32Array(n);
  function plant(i,matrix,colour){
    spheres[i].copy(bound).applyMatrix4(matrix);
    matrix.toArray(matrices,16*i);colour.toArray(colours,3*i);
    for(const mesh of group){
      mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,colour);
    }
  }
  function rebuild(count){
    last.fill(-1);
    for(const mesh of group){
      mesh.count=count;mesh.visible=count>0;
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      mesh.computeBoundingSphere();
    }
  }
  function select(n,light,nearbyLamp){
    if(!n)return;
    let count=0,dirty=false;
    const cast=group[0].castShadow&&light;
    for(let i=0;i<n;i++){
      const sphere=spheres[i];
      if(!eye.intersectsSphere(sphere)&&!(cast&&(
        cast.intersectsSphere(sphere)||nearbyLamp&&sphere.distanceToPoint(nearbyLamp)<57)))continue;
      if(last[count]!==i){
        dirty=true;
        const start=i*16,c=i*3;
        for(const mesh of group){
          const m=mesh.instanceMatrix.array,a=mesh.instanceColor.array;
          for(let j=0;j<16;j++)m[count*16+j]=matrices[start+j];
          a[count*3]=colours[c];a[count*3+1]=colours[c+1];a[count*3+2]=colours[c+2];
        }
        last[count]=i;
      }
      count++;
    }
    for(const mesh of group){
      mesh.count=count;mesh.visible=count>0;
      if(dirty){
        mesh.instanceMatrix.needsUpdate=true;
        mesh.instanceColor.needsUpdate=true;
      }
    }
  }
  return {plant,rebuild,select};
}
export function standFrustum(scene,solar,batches,ctx){
  const previous=scene.onBeforeRender;
  const prepare=function(renderer,world,camera,buffer){
    previous.call(this,renderer,world,camera,buffer);
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    eye.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth);
    let light=null;
    if(renderer.shadowMap.enabled&&renderer.shadowMap.autoUpdate&&solar.castShadow){
      solar.shadow.updateMatrices(solar);
      light=solar.shadow.getFrustum();
    }
    const lamp=ctx.guidedNight?position.setFromMatrixPosition(camera.matrixWorld):null;
    for(const batch of batches)batch.select(batch.count,light,lamp);
    // Reuse the actual light and view frusta for the river herd too.
    ctx.frameColumn?.(eye,light,lamp);
  };
  scene.onBeforeRender=prepare;
  return ()=>{if(scene.onBeforeRender===prepare)scene.onBeforeRender=previous};
}
export {makeBatch};
