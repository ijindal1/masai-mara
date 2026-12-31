// Pass a checkout of the December 26 source as the first argument.
import {MeshBasicMaterial,Vector3} from 'three';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const runs=[];
for(const root of [process.argv[2],'.']){
  const src=file=>import(pathToFileURL(resolve(root,'studio/src',file)));
  const {newMammal}=await src('herds-animals.js');
  const {restingPhase}=await src('pasture-loop.js');
  const rig=newMammal('Elephant',1.1,new MeshBasicMaterial(),false);
  const {mesh}=rig,pads=mesh.skeleton.bones.filter(b=>b.name==='pad');
  const size=.974,speed=1.5,length=2.35,gait=.18,dt=length/speed/600;
  const locate=x=>({x,z:0,c:1,s:0});
  mesh.scale.setScalar(size);
  const frames=[];
  for(let i=0;i<=600;i++){
    const progress=8+i/600,at=locate(progress*length);
    const track={long:true,progress,size,at,length,locate,steps:20,from:0,gait};
    mesh.position.set(at.x,-.009,0);
    rig.pose(i*dt,0,1,2*Math.PI*(restingPhase(true)+progress),0,0,0,{track,speed},()=>0);
    mesh.updateMatrixWorld();
    const feet=pads.map(p=>p.getWorldPosition(new Vector3()).toArray());
    if(feet.length!==4||!feet.flat().every(Number.isFinite))throw Error('Invalid pad');
    frames.push({x:at.x,feet});
  }
  const stats=pads.map((_,j)=>{
    const v=frames.slice(1).map((f,i)=>(f.feet[j][0]-frames[i].feet[j][0])/dt);
    return {peak:Math.max(...v),min:Math.min(...v),still:v.filter(x=>Math.abs(x)<.001).length};
  });
  console.log(root,stats);
  runs.push({stats,frames});
}
