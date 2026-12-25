import * as T from 'three';

// Cull individual trees in the passenger's view. On a distant crown
// the secondary forks are subpixel, but the outline of every spray is
// still important. Keep those in their original world positions. The
// reflection cameras have independent access to the complete forest.
export function canopyView(scene,shape,material,capacity,name,layer){
  const farShape=shape.clone();
  farShape.setIndex(shape.userData.distantIndex);
  function stream(geometry){
    const mesh=new T.InstancedMesh(geometry,material,Math.max(1,capacity));
    if(layer!==undefined)mesh.layers.set(layer);
    mesh.setColorAt(0,new T.Color());
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled=false;mesh.name=name;mesh.count=0;
    scene.add(mesh);
    return mesh;
  }
  const detailed=stream(shape),distant=stream(farShape);
  const view=new T.Frustum(),projection=new T.Matrix4(),globe=new T.Sphere();
  const eye=new T.Vector3(),last=new T.Vector3(),rotation=new T.Quaternion(),previous=new T.Quaternion();
  let dirty=true,refresh=false,extent=0,width=0,f=0;
  function begin(camera){
    camera.updateWorldMatrix(true,false);
    eye.setFromMatrixPosition(camera.matrixWorld);
    rotation.setFromRotationMatrix(camera.matrixWorld);
    const sx=camera.projectionMatrix.elements[0],sy=camera.projectionMatrix.elements[5];
    // Expand the frustum by more than a refresh step. Limit changes to
    // the instance buffers as the vehicle follows the undulations.
    refresh=dirty||eye.distanceToSquared(last)>4.1**2||
      Math.abs(previous.dot(rotation))<1.-.000384/Math.max(1,sx*sx,sy*sy)||
      Math.abs(sy/f-1)>.073||Math.abs(sx/width-1)>.073;
    if(!refresh)return;
    dirty=false;last.copy(eye);previous.copy(rotation);f=sy;width=sx;
    projection.copy(camera.projectionMatrix);
    projection.elements[0]*=.796;projection.elements[5]*=.796;
    projection.multiply(camera.matrixWorldInverse);
    view.setFromProjectionMatrix(projection);
    extent=Math.min(6800,346*Math.pow(sy*.493,1.39));
    detailed.count=distant.count=0;
  }
  function add(source){
    if(!refresh)return;
    const m=source.instanceMatrix.array,c=source.instanceColor?.array;
    for(let i=0,j=0,h=0;i<source.count;i++,j+=16,h+=3){
      const x=m[j+12],y=m[j+13],z=m[j+14],height=m[j+5];
      globe.center.set(x,y,z);
      globe.radius=2.63*height+6.4;
      if(!view.intersectsSphere(globe))continue;
      const dist=globe.center.distanceToSquared(eye);
      const near=extent*(.792+.033*height);
      const into=dist<near*near?detailed:distant;
      const u=into.count*16,v=into.count*3;
      const poses=into.instanceMatrix.array,tones=into.instanceColor.array;
      for(let k=0;k<16;k++)poses[u+k]=m[j+k];
      tones[v]=c[h];tones[v+1]=c[h+1];tones[v+2]=c[h+2];
      into.count++;
    }
  }
  const streams=[detailed,distant];
  function finish(){
    for(const mesh of streams){
      mesh.visible=mesh.count>0;
      if(!mesh.visible||!refresh)continue;
      const a=mesh.instanceMatrix,b=mesh.instanceColor;
      a.clearUpdateRanges();b.clearUpdateRanges();
      a.addUpdateRange(0,mesh.count*16);b.addUpdateRange(0,mesh.count*3);
      a.needsUpdate=b.needsUpdate=true;
    }
  }
  return {begin,add,finish,hide(){detailed.visible=distant.visible=false},invalidate(){dirty=true}};
}
