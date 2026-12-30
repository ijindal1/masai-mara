// Inspect the actual skinned rig at high cadence, independent of the camera.
import assert from 'node:assert/strict';
import {MeshBasicMaterial,Vector3} from 'three';
import {newMammal} from '../../studio/src/herds-animals.js';
import {restingPhase,support} from '../../studio/src/pasture-loop.js';
import {elephantRelease,heavySupport} from '../../studio/src/heavy.js';
import {hoofLead} from '../../studio/src/wildlife.js';

const flat=()=>0,world=b=>b.getWorldPosition(new Vector3());
const origin={x:0,z:0,c:1,s:0};
const phase=progress=>2*Math.PI*(restingPhase(true)+progress);
const mother=newMammal('Elephant',.957,new MeshBasicMaterial(),false);
const {mesh,mark}=mother,pads=mesh.skeleton.bones.filter(b=>b.name==='pad');
mesh.position.y=-.009;

function pivot(turn){
  const samples=600,seconds=2.31; // stress both directions at the quicker return pace
  const last=[];
  function pose(i){
    const t=i/samples,f=t*t*(3-2*t),progress=2*f,angle=turn*f;
    const at={x:0,z:0,c:Math.cos(angle),s:Math.sin(angle)};
    const track={long:true,weight:4*f*(1-f),turn,progress,steps:2,at,size:1};
    mesh.rotation.set(0,angle,0,'YXZ');
    mother.pose(t*seconds,0,0,phase(progress),0,0,0,{track},flat);
    mesh.updateMatrixWorld();
    return track;
  }
  const spine=mark.parent;
  let snapshot,left=0,right=0,previousAngle=0,first=0,middle=0,second=0;
  for(let i=0;i<=samples;i++){
    const track=pose(i);
    const angle=mesh.rotation.y+spine.rotation.y;
    const speed=(angle-previousAngle)*Math.sign(turn);
    previousAngle=angle;
    if(track.progress<.9)first=Math.max(first,speed);
    else if(track.progress>1.1)second=Math.max(second,speed);
    else if(i===samples/2)middle=speed;
    const shift=mesh.worldToLocal(world(mark)).z;
    left=Math.min(left,shift);right=Math.max(right,shift);
    let planted=0;
    for(const [j,pad] of pads.entries()){
      const fore=j%2===0,side=j<2?-1:1;
      const {u}=support(track,fore,side,heavySupport(true,fore),hoofLead('Elephant'));
      const p=world(pad),toe=pad.localToWorld(new Vector3(.296,-.19,0));
      const down=u===0||u===1;
      if(down){
        planted++;
        assert(Math.abs(p.y-.189)<1e-6,'A planted pad rose or sank');
        if(last[j]?.down)assert(p.distanceTo(last[j].p)<1e-6,'The turn dragged a supporting foot');
      }
      if(i){
        if(u>0&&u<elephantRelease(fore))
          assert(toe.distanceTo(last[j].toe)<.0001,'The toe skated during release');
        assert(p.distanceTo(last[j].p)*samples/seconds<6.8,'A pad whipped sideways during the pivot');
      }
      assert(world(pad.parent.parent).y>1.72,'A hip dropped out of reach of the body');
      last[j]={p,toe,down};
    }
    assert(planted>=2);
    assert(last[0].p.distanceTo(last[2].p)<1.46,'The forefeet split too wide before the closing step');
    for(const j of [0,1]){
      assert(last[j].p.distanceTo(last[j+2].p)>.6,'The pivot pinched the feet together');
      assert(world(pads[j].parent).distanceTo(world(pads[j+2].parent))>.56,'Knees crossed');
    }
    if(i===379)snapshot=[mark,...pads].map(world);
  }
  assert(left<-.055&&right>.055,'The body pivoted without transferring weight');
  assert(middle>0&&Math.min(first,second)>middle*1.2,'The two shifts of weight merged or stalled');
  pose(379);
  for(const [j,b] of [mark,...pads].entries())
    assert(world(b).distanceTo(snapshot[j])<1e-6,'Rewinding changed the balance');
}
for(const turn of [-1.01,1.01,-1.24,1.24])pivot(turn);

// At each end of the dash the torso can keep moving over four fixed feet.
const calf=newMammal('Elephant',3.26,new MeshBasicMaterial(),true);
const track={long:true,progress:0,steps:2,at:origin,size:.5,gait:0};
calf.mesh.scale.setScalar(.5);
function rest(age){
  calf.pose(age,0,0,phase(0),0,0,0,{track,reunion:{small:true,age,side:1}},flat);
  return calf.mesh.worldToLocal(world(calf.mark));
}
const before=rest(9.65),launch=rest(10.15),check=rest(13.25),settle=rest(14.1);
assert(launch.x<before.x-.05&&launch.y<before.y-.03,'Calf missed the push off the hind feet');
assert(check.x>settle.x+.05&&check.y<settle.y-.03,'Calf did not brake over its forefeet');
// The mother starts leaning into the walk while all four pads still hold.
mother.pose(17.68,0,0,phase(0),0,0,0,{track:{...track,size:1},reunion:{small:false,age:17.68,side:1}},flat);
assert(mesh.worldToLocal(world(mark)).x>.04,'The turn ended in a dead stop');
console.log('Elephant turn, reach, weight transfer and calf braking passed.');
