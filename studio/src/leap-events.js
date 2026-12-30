// The tree and wildlife share a clock. Skipping along a route or opening
// the log partway through a sighting must not discharge earlier sounds.
import * as T from 'three';
import {branches,branchEnds,down,up,localSpot,landingSpot,forkHeight,rearContact} from './leopard.js';
const {cos,sin,min,max}=Math;
export function pawHits(cat,now,dt){
  if(!cat.trip||dt<=0||dt>.55)return [];
  const events=[];
  const hit=(time,sound)=>{
    if(now>=time&&now-dt<time)events.push({x:cat.x-cat.vx*(now-time),z:cat.z-cat.vz*(now-time),sound});
  };
  hit(cat.launch,'bark');
  hit(cat.launch+down,'pad');
  hit(cat.returnTime,'brush');
  hit(cat.returnTime+up,'bark');
  return events;
}
export function leapEvents(root,ctx,dust){
  // Dry pieces of bark and a few leaves, falling at different speeds.
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([-.55,0,0,-.13,.204,.01,.41,.17,0,.55,0,-.04,.19,-.17,0,-.21,-.21,.04,0,0,.053],3));
  g.setIndex([0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0,6]);
  g.computeVertexNormals();
  const number=14;
  const leaves=new T.InstancedMesh(g,new T.MeshLambertMaterial({side:T.DoubleSide}),number);
  leaves.frustumCulled=false;leaves.name='Under the bough';leaves.visible=false;root.add(leaves);
  const blade=new T.Object3D();
  for(let i=0;i<number;i++){
    leaves.setColorAt(i,new T.Color([0x988246,0xd5b476,0x776752,0x936239,0x575529,0x9b7237][i%6]));
  }
  let previous=-Infinity;
  return {
    begin(){ctx.pawHits=[];leaves.visible=false},
    near(a,time,dt,t,range){
      if(!a.trip||range>92)return;
      const replay=ctx.log?.entry.id==='spotted'&&ctx.log.entry.actors[0]===a.id;
      if(replay){
        // The four small puffs stay where the cat landed, even on a
        // direct seek into the prowl. Sound still requires a live hit.
        const at=a.launch+down-ctx.log.entry.start;
        if(t<previous)dust.rewind(t,0);
        if(t>=at&&t<at+rearContact+2&&(previous<at+rearContact||t<previous)&&!ctx.conditions.wet){
          const p=landingSpot(branches[a.tree]),c=cos(p.angle),s=sin(p.angle);
          // At touchdown the catLeg stride is zero. Recover the same
          // staggered stance without posing a second skeleton on a seek.
          const shift=.011*sin(a.phase*3.41);
          for(let i=0;i<4;i++){
            const fore=i<2,side=i%2?1:-1;
            const contact=fore?at:at+rearContact;
            if(t<contact||t>=contact+2||previous>=contact&&t>=previous)continue;
            const u=a.size*(shift+(fore?.48+.042*side:-.597+.053*side)),v=a.size*side*(fore?.108:.125);
            const x=p.x+u*c+v*s,z=p.z-u*s+v*c;
            dust.landing(x,ctx.height(x,z),z,contact,p.angle,side,a.size*(fore?.89:.66),3);
          }
        }
        previous=t;
      }
      for(const hit of pawHits(a,time,dt)){
        ctx.pawHits.push(hit);
        if(hit.sound==='pad'&&!replay&&!ctx.conditions.wet){
          for(let j=0;j<6;j++){
            const u=.36-.15*j,v=.09*(j%2?1:-1);
            const x=hit.x+u*cos(a.angle)+v*sin(a.angle),z=hit.z-u*sin(a.angle)+v*cos(a.angle);
            dust.emit(x,ctx.height(x,z),z,t,false,.31+.038*j);
          }
        }
      }
      const back=time>=a.returnTime;
      const age=time-(back?a.returnTime+up:a.launch);
      if(age<0||age>3.68)return;
      const tree=branches[a.tree],origin=branchEnds[back?0:1];
      const h=ctx.height(tree.x,tree.z)+forkHeight;
      let n=0;
      for(let i=0;i<number;i++){
        const phase=3.81*i+a.phase,j=i/number;
        const d=age-.043*i*(.54+.46*cos(phase));
        if(d<0)continue;
        const wood=i%2===0,flutter=d*(wood?1.5:6.7)+phase;
        const size=(wood?.022:.071)+.014*sin(phase);
        const z=(i%3?.27:-.22)+d*(.14+.28*sin(phase))+.18*(cos(flutter)-cos(phase));
        const x=origin+.47*cos(phase)+d*(.112+.34*j)+.063*sin(6*d);
        const p=localSpot(tree,x,z),ground=ctx.height(p.x,p.z);
        const y=h-.103+.14*sin(phase)+d*(.54+.27*cos(phase))-4.905*d*d/(1+(wood?.387:2.78+j)*d);
        blade.position.set(p.x,max(ground+.007,y),p.z);
        const w=min(1,max(0,1+8*(y-ground)));
        if(!w)continue;
        blade.scale.set(size*w,size*w*(wood?.63:1),size*w);
        blade.rotation.set(phase+5*d,flutter*2.3,cos(flutter));
        blade.updateMatrix();leaves.setMatrixAt(n++,blade.matrix);
      }
      leaves.visible=n>0;leaves.count=n;leaves.instanceMatrix.needsUpdate=true;
    }
  };
}
