import {finishSurface} from './mesh-surface.js';
import * as T from 'three';
import {ridgeMaterial,ridgeTint} from './ridges.js';
import {valleyField} from './valley.js';
import {elevation} from './reserve.js';
import {standAt} from './low-groves.js';
import {woody} from './worldcover.js';
import {airAt} from './air.js';
import {canopyView} from './canopy-view.js';
import {ridgeCrown} from './woodland.js';

// Sample the same GLO-30 relief and surveyed land cover as the detailed
// terrain. Samples are locked to the survey grid, even at full zoom.
export function distanceLayer(root,small,scene,sky){
  const step=small?120:60,n=small?76:128;
  const geometry=new T.PlaneGeometry(1,1,2*n,2*n);
  const pos=geometry.getAttribute('position'),colors=new T.BufferAttribute(new Float32Array(pos.count*3),3);
  geometry.setAttribute('color',colors);
  const drainage=valleyField(false,small);
  const mat=ridgeMaterial(scene,sky.material.uniforms,drainage);
  const ridge=new T.Mesh(geometry,mat);
  ridge.name='Regional skyline';ridge.renderOrder=-12;ridge.frustumCulled=false;root.add(ridge);
  let grow=7182903;
  const {shape,material}=ridgeCrown(scene,()=>((grow=Math.imul(grow,1664525)+1013904223|0)>>>0)/4294967296,sky.material.uniforms);
  const countMax=small?5130:11960;
  const canopy=new T.InstancedMesh(shape,material,countMax);
  canopy.name='Thorn woodland · far slopes';canopy.frustumCulled=false;
  root.add(canopy);
  const crowns=canopyView(root,shape,material,countMax,canopy.name);
  const tmp=new T.Object3D(),shade=new T.Color();
  let lastX,lastZ;
  const radius=small?22:29;
  const cells=[];
  for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++)if(Math.hypot(i,j)<=radius)cells.push([i,j]);
  cells.sort(([a,b],[c,d])=>a*a+b*b-c*c-d*d);
  const spacing=small?144:120;
  // Preserve all the height samples near the skyline and smoothly
  // decimate farther away where the air has taken away most contrast.
  const shift=i=>step*(i+Math.sign(i)*Math.floor(Math.max(0,Math.abs(i)-n*.54)**2*.037));
  const update=(x,z)=>{
    // Dependent views may look behind the passenger.
    drainage.update(x,z);
    crowns.hide();canopy.visible=true;
    airAt(mat,scene);airAt(material,scene);
    const X=Math.floor(x/step)*step,Z=Math.floor(z/step)*step;
    if(X===lastX&&Z===lastZ)return;
    lastX=X;lastZ=Z;
    let k=0;
    for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++){
      const u=X+shift(i),w=Z+shift(j);
      const y=elevation(u,w)-1500;
      pos.setXYZ(k,u,y+woody(u,w)*2.04,w);
      ridgeTint(colors,k++,u,w);
    }
    finishSurface(geometry);pos.needsUpdate=colors.needsUpdate=true;
    let count=0;
    const add=(px,pz,h,width,angle,light,c)=>{
      const d2=(px-X)**2+(pz-Z)**2;
      if(d2<148**2||d2>3390**2||count>=countMax)return;
      tmp.position.set(px,elevation(px,pz)-1500,pz);
      tmp.scale.set(h*width,h,h*width*.81);
      tmp.rotation.y=angle;tmp.updateMatrix();
      canopy.setMatrixAt(count,tmp.matrix);
      shade.setRGB(.062+c*.037,.077+c*.046,.033+c*.011).multiplyScalar(light);
      canopy.setColorAt(count++,shade);
    };
    for(const [i,j]of cells){
      const a=Math.floor(X/spacing)+i,b=Math.floor(Z/spacing)+j;
      standAt(a,b,spacing,add);
      if(count>=countMax)break;
    }
    crowns.invalidate();canopy.count=count;canopy.instanceMatrix.needsUpdate=true;
    if(canopy.instanceColor)canopy.instanceColor.needsUpdate=true;
  };
  update.frame=camera=>{
    canopy.visible=false;
    crowns.begin(camera);crowns.add(canopy);crowns.finish();
  };
  update.uniforms=mat.uniforms;
  return update;
}
