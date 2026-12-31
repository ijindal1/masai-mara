// Sampling the road ahead must neither change this frame nor alter the
// next one, even if the visitor turns around halfway through preparation.
import assert from 'node:assert/strict';
import * as T from 'three';
import {tussocks,tuftShade} from '../../studio/src/tussocks.js';
import {understory} from '../../studio/src/sward.js';
import {scans} from '../../studio/src/surfaces.js';
import {along} from '../../studio/src/route.js';

scans.themeda=new T.Texture();
const soil=(x,z)=>x%13>10?null:{y:Math.cos(x+z),h:.8+Math.sin(x-z)*.4,green:+(z<0)};
function field(recorded=false){
  const root=new T.Group(),clock={value:0},climate={greenAmount:{value:.5}};
  const a=tussocks(root,clock,climate,soil,false,recorded),b=understory(root,clock,soil,climate);
  const shader={uniforms:{},fragmentShader:''};
  tuftShade(shader,climate.greenAmount,'p');
  return {root,shade:shader.uniforms.tuftCover.value.image.data,
    move({x,z}){a(x,z);b(x,z)},
    *ahead({x,z}){yield* a.ahead(x,z);yield* b.ahead(x,z)},
    dispose(){a.dispose();b.dispose();assert.equal(root.children.length,0)}};
}
function compare(a,b){
  assert.equal(a.root.children.length,b.root.children.length);
  for(const [i,m] of a.root.children.entries()){
    const q=b.root.children[i];
    assert.equal(m.name,q.name);
    assert.equal(m.count,q.count);
    assert(m.boundingSphere.equals(q.boundingSphere));
    for(const name of ['instanceMatrix','instanceColor']){
      if(!m.count)continue;
      const length=m.count*m[name].itemSize;
      assert.deepEqual(m[name].array.subarray(0,length),q[name].array.subarray(0,length));
    }
  }
  assert.deepEqual(a.shade,b.shade);
}
for(const small of [true,false]){
  globalThis.matchMedia=()=>({matches:small});
  const direct=field(),prepared=field();
  for(const pos of [0,654,670,1581,2482,0]){
    const dest=along(pos);
    if(pos===670){
      const abandoned=prepared.ahead(along(2211));
      for(let i=0;i<27;i++)abandoned.next();
    }
    for(const _ of prepared.ahead(dest)){}
    compare(direct,prepared);
    direct.move(dest);prepared.move(dest);
    compare(direct,prepared);
  }
  prepared.dispose();
  // A saved drive can reuse a previous bend when seeking backwards.
  const replay=field(true);
  replay.move(along(0));
  for(const pos of [42,121,175,121,42,0,175]){
    const point=along(pos);
    replay.move(point);direct.move(point);
    compare(direct,replay);
  }
  replay.dispose();direct.dispose();
}
console.log('Grass, matrices, colours and ground shadows agree before and after preparing road cuts.');
