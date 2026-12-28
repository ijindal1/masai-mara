// Follow one full stride on level ground, independently of the replay clock.
import assert from 'node:assert/strict';
import {MeshBasicMaterial,Vector3} from 'three';
import {newMammal} from '../../studio/src/herds-animals.js';
import {elephantRelease,heavySupport} from '../../studio/src/heavy.js';
import {restingPhase,support} from '../../studio/src/pasture-loop.js';
import {hoofLead} from '../../studio/src/wildlife.js';

const samples=600,ground=()=>0,locate=x=>({x,z:0,c:1,s:0});
const world=bone=>bone.getWorldPosition(new Vector3());
function stride(size,speed,length,gait){
  const rig=newMammal('Elephant',1.1,new MeshBasicMaterial(),size<.7);
  const {mesh}=rig,pads=mesh.skeleton.bones.filter(b=>b.name==='pad');
  mesh.scale.setScalar(size);
  const stats=pads.map(()=>({swing:0,out:0,tilt:0,peak:0}));
  const dt=length/speed/samples;
  for(let i=0;i<=samples;i++){
    const progress=8+i/samples,at=locate(progress*length);
    const track={long:true,progress,size,at,length,locate,steps:20,from:0,gait};
    const step=2*Math.PI*(restingPhase(true)+progress);
    mesh.position.set(at.x,-.009,0);
    rig.pose(i*dt,0,1,step,0,0,0,{track,speed},ground);
    mesh.updateMatrixWorld();
    let contacts=0;
    for(const [j,pad] of pads.entries()){
      const fore=j%2===0,side=j<2?-1:1;
      const {u}=support(track,fore,side,heavySupport(true,fore),hoofLead('Elephant'));
      const s=stats[j],down=u===0||u===1,p=world(pad);
      const toe=pad.localToWorld(new Vector3(.296,-.19,0));
      if(down)contacts++;
      if(i){
        if(down&&!s.down)s.land=i/samples;
        if(!down)s.swing++;
        if(down&&s.down)assert(p.distanceTo(s.p)<1e-6,'Planted pad slid');
        if(u>0&&u<elephantRelease(fore))
          assert(toe.distanceTo(s.toe)<1e-6,'Toe skated during heel rise');
        const velocity=(p.x-s.p.x)/dt;
        assert(velocity>-.001,'Pad reversed in world space');
        s.peak=Math.max(s.peak,velocity);
      }
      s.out=Math.max(s.out,side*p.z/size);
      s.tilt=Math.max(s.tilt,Math.atan2(p.y-toe.y,toe.x-p.x));
      s.p=p;s.toe=toe;s.down=down;
    }
    assert(contacts>=2,'Lost support at the tested speeds');
    for(const j of [0,2]){
      assert(stats[j].p.distanceTo(stats[j+1].p)>.6*size,'Passing feet collided');
      assert(world(pads[j].parent).distanceTo(world(pads[j+1].parent))>.56*size,'Legs crossed');
    }
  }
  for(const j of [0,2]){
    const fore=stats[j],hind=stats[j+1];
    assert(fore.swing<hind.swing,'Forefoot should bear weight longer');
    assert(fore.tilt>hind.tilt+.16,'Forefoot lost its stronger fold');
    assert(hind.out>fore.out+.07,'Hind foot should swing farther outward');
    assert(Math.abs(Math.abs(fore.land-stats[2-j].land)-.5)<.003);
    fore.delay=(1+fore.land-hind.land)%1;
    assert(fore.delay>.17&&fore.delay<.24,'Wrong lateral footfall sequence');
  }
  return stats;
}
const walk=stride(.974,1.5,2.35,.18),brisk=stride(.497,3.2,1.9,1);
assert(brisk[0].delay>walk[0].delay+.025,'Footfalls failed to spread with speed');
for(const foot of brisk){
  assert(foot.swing/samples>.46,'Free swing too brief for the calf');
  assert(foot.peak<12,'Calf flung a foot forward');
}
// First and last strides close into a four-foot stance. Shortening
// the intervals must not put both hind feet or both forefeet in flight.
for(const gait of [0,.4,.65,1])for(let i=0;i<=samples;i++){
  const track={progress:2*i/samples,steps:2,long:true,gait};
  for(const fore of [false,true]){
    const planted=[-1,1].filter(side=>{
      const {u}=support(track,fore,side,heavySupport(true,fore),hoofLead('Elephant'));
      return u===0||u===1;
    });
    assert(planted.length>0,'Both feet lost contact during the change of pace');
    if(i===0||i===samples)assert.equal(planted.length,2);
  }
}
console.log('Elephant stride order, support, toe roll, clearance and swing speed passed.');
