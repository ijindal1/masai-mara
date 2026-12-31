import assert from 'node:assert/strict';
import {BufferGeometry,Float32BufferAttribute,PlaneGeometry,SphereGeometry} from 'three';
import {finishSurface} from '../../studio/src/mesh-surface.js';

const mixed=new BufferGeometry();
mixed.setAttribute('position',new Float32BufferAttribute([0,1,2,1,2,3,2,1,1,1,5,3,-10,0,2],3));
mixed.setIndex([0,1,2,2,3,0,0,1,1]);
for(const model of [mixed,new PlaneGeometry(1,1,20,20),new SphereGeometry(9,48,64),new PlaneGeometry(1,1,256,256)]){
  const source=model.clone(),p=source.attributes.position;
  model.deleteAttribute('normal');
  const dest=model.attributes.position;
  for(let round=0;round<2;round++){
    if(round)for(let i=0;i<p.count;i++){
      const y=Math.sin(p.getX(i)*8.46)+.184*Math.cos(p.getY(i)*i);
      p.setY(i,y);dest.setY(i,y);
    }
    source.computeVertexNormals();source.computeBoundingSphere();
    finishSurface(model);
    assert.deepEqual(model.attributes.normal.array,source.attributes.normal.array);
    assert.deepEqual(model.boundingSphere,source.boundingSphere);
  }
}
console.log('Streamed surfaces match the reference normals and bounds for both index widths and repeat updates.');
