import * as T from 'three';
import {valleyField} from './valley.js';
import {airAt} from './air.js';
import {densityAt} from './woodland.js';
import {ridgeMaterial,ridgeTint} from './ridges.js';
import {elevation} from './reserve.js';
import route from './road.json' with {type:'json'};

// The arrival road has its own coordinates, with the incoming lane on -Z.
// Continue the GLO-30 relief beyond the detailed ground tiles. The middle
// distance uses the same height samples as the regional driving map.
export function arrivalSkyline(scene,sky,small){
  const {north,east}=route;
  const step=small?90:60,edge=small?79:103;
  const g=new T.PlaneGeometry(1,1,edge*2,edge*2),positions=g.attributes.position;
  const colour=new T.Float32BufferAttribute(new Float32Array(positions.count*3),3);
  g.setAttribute('color',colour);
  const zero=elevation(0,0);
  const span=i=>step*(i+Math.sign(i)*(Math.max(0,Math.abs(i)-edge*.57)**2)*.068);
  let n=0;
  for(let j=-edge;j<=edge;j++)for(let i=-edge;i<=edge;i++){
    const x=span(i)+640,z=span(j)-670;
    const u=north*x-east*z,v=east*x+north*z;
    const y=elevation(u,v)-zero;
    positions.setXYZ(n,x,y+densityAt(x,z)*2.04,z);
    ridgeTint(colour,n++,u,v);
  }
  g.computeVertexNormals();
  const drainage=valleyField(true,small);
  drainage.update(0,0);
  const m=ridgeMaterial(scene,{...sky.sphere.material.uniforms,greenAmount:sky.greenAmount},drainage,true);
  const ridge=new T.Mesh(g,m);
  ridge.name='Sekenani · far hills';ridge.renderOrder=-12;
  scene.add(ridge);
  return ()=>airAt(m,scene);
}
