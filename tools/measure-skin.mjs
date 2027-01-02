// Measure the torso and limbs in a scripted encounter. Exclude detached
// details (lashes, hair, claws, etc.) by using the largest connected surface.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {MeshBasicMaterial,Vector3} from 'three';
import {loadRelief} from '../studio/src/reserve.js';
import {newSafari} from '../studio/src/roam.js';
import {planting} from '../studio/src/standing-cover.js';
import {weather} from '../studio/src/conditions.js';
import {startReport,getReport,moveToFrame,reportFrame} from '../studio/src/radio.js';
import {newMammal} from '../studio/src/herds-animals.js';
import {mammal} from '../studio/src/wildlife.js';
import {greetCub} from '../studio/src/cub-contact.js';
import {greetCalf} from '../studio/src/family-gesture.js';
import {leafContact} from '../studio/src/browse.js';
import {treelineAttention} from '../studio/src/treeline-attention.js';

globalThis.__MARA_ASSETS__=Object.fromEntries(['hollows','relief','cover'].map(k=>
  [k,readFileSync(new URL('../studio/public/land/'+k+'.bin',import.meta.url)).toString('base64')]));
await loadRelief();
if(process.argv.includes('--control')){
  const {useFivePassControl}=await import('../studio/src/mantle.js');
  useFivePassControl();
}else if(!process.argv.includes('--source')){
  const {installSkins}=await import('../studio/src/animal-skin.js');
  installSkins(gunzipSync(readFileSync(new URL('../studio/public/land/skins.bin',import.meta.url))));
}
// A separate run isolates both pinnae on each elephant, including
// the rolled outer edge. Treat a 20 percent change as a large event
// on the ear. Use the wider thresholds below for the entire body.
const ears=process.argv.includes('--ears');
const upper=ears?1.2:2,lower=ears?.8:.5;
function mainSurface(mesh){
  const g=mesh.geometry,faces=g.index.array,pos=g.attributes.position;
  const link=Int32Array.from({length:pos.count},(_,i)=>i);
  function find(i){
    while(link[i]!==i)i=link[i]=link[link[i]];
    return i;
  }
  const end=i=>faces[i%3===2?i-2:i+1];
  for(let i=0;i<faces.length;i++)link[find(faces[i])]=find(end(i));
  const size=new Int32Array(pos.count);
  let best=0;
  for(let i=0;i<pos.count;i++){
    const p=find(i);
    if(++size[p]>size[best])best=p;
  }
  const within=i=>ears
    ?g.attributes.zone.getX(i)>=4&&g.attributes.zone.getX(i)<=4.5
    :find(i)===best;
  const points=[],edges=[],seen=new Set(),a=new Vector3(),b=new Vector3();
  for(let i=0;i<pos.count;i++)if(within(i))points.push(i);
  for(let i=0;i<faces.length;i++){
    const u=faces[i],v=end(i);
    if(!within(u)||!within(v))continue;
    const key=Math.min(u,v)*pos.count+Math.max(u,v);
    if(seen.has(key))continue;
    seen.add(key);
    const length=a.fromBufferAttribute(pos,u).distanceTo(b.fromBufferAttribute(pos,v));
    if(length>=.008)edges.push(u,v,length);
  }
  assert(points.length>1400&&edges.length>4000);
  return {points,edges};
}
const total={edges:0,stretched:0,compressed:0};
function probe({mesh},name){
  const {points,edges}=mainSurface(mesh);
  const pos=mesh.geometry.attributes.position,now=Array.from({length:pos.count},()=>null);
  for(const i of points)now[i]=new Vector3();
  const hist=new Uint32Array(1601);
  let count=0,large=0,small=0,peak=0,worst=0,time=0,frame=0;
  function sample(t){
    mesh.updateMatrixWorld(true);
    for(const i of points)mesh.getVertexPosition(i,now[i]);
    let misses=0;
    for(let j=0;j<edges.length;j+=3){
      const a=edges[j],b=edges[j+1],ratio=now[a].distanceTo(now[b])/edges[j+2];
      if(!Number.isFinite(ratio))throw Error('Non-finite skin position');
      hist[Math.min(1600,Math.floor(ratio*100))]++;
      if(ratio>upper){large++;misses++}
      if(ratio<lower){small++;misses++}
      if(ratio>peak){peak=ratio;worst=a;time=t}
      count++;
    }
    frame=Math.max(frame,misses);
  }
  function report(){
    let tail=0,q=0;
    for(;q<hist.length;q++)if((tail+=hist[q])>=.999*count)break;
    const at=new Vector3().fromBufferAttribute(pos,worst).toArray().map(n=>n.toFixed(3)).join(',');
    total.edges+=count;
    total.stretched+=large;
    total.compressed+=small;
    const pct=n=>(100*n/count).toFixed(3);
    console.log(name,points.length,'vertices',count,'edge samples >'+upper+'x',pct(large)+'%', '<'+lower+'x',pct(small)+'%', 'worst frame',(frame*300/edges.length).toFixed(2)+'%','p99.9',q/100,'max',peak.toFixed(2),at,'t',time,'stretched',large,'compressed',small);
    // Catch discontinuities where a joint is dropped, even when they
    // affect too few triangles to change the percentile.
    if(process.argv.includes('--check')){
      if(ears){
        assert(peak<1.5,'Local stretch on the ear of '+name);
        assert((large+small)/count<.001,'Excessive ear distortion on '+name);
        return;
      }
      assert(peak<5,'Local skin spike on '+name+' at '+time+' s near '+at);
      assert(q<220,'Excessive stretch on '+name);
      assert((large+small)/count<.008,'Excessive stretch or collapse on '+name);
    }
  }
  return {sample,report};
}
const ids=process.argv.slice(2).filter(a=>!a.startsWith('--'));
const mat=new MeshBasicMaterial(),fps=Number(process.env.SAMPLES||8);
assert(Number.isSafeInteger(fps)&&fps>0&&fps<=120);
if(ears)assert(ids.every(id=>id==='family'),'Use --ears with the elephant family');
for(const id of ids.length?ids:ears?['family']:['lion','cubs','family','stripes','browse','giraffe']){
  const entry=getReport(id);
  Object.assign(weather,{green:entry.green,rain:false,night:false});
  const ctx=newSafari({...entry,id:'view'},entry.seed,entry.start);
  startReport(ctx,entry,{});
  planting(ctx);
  const actors=()=>entry.actors.map(key=>ctx.creatures.find(a=>a.id===key));
  const rigs=actors().map(a=>{
    const {kind,phase,young,variant}=a;
    if(kind==='Zebra'||kind==='Giraffe')return mammal(kind,phase,mat,young);
    return newMammal(kind,phase,mat,kind==='Elephant'?young:variant,kind==='Lion'&&young);
  });
  const meters=rigs.map((rig,i)=>probe(rig,id+'/'+i));
  for(let n=0;n<=entry.length*fps;n++){
    const t=n/fps;
    moveToFrame(ctx,t);
    ctx.log.eye=reportFrame(ctx,16/9).eye;
    const group=actors();
    group.forEach((a,i)=>{
      const {kind,x,z,angle,size}=a,rig=rigs[i],{mesh}=rig;
      const w=(kind==='Elephant'?1.24:kind==='Giraffe'?.82:.57)*size;
      const dx=w*Math.cos(angle),dz=-w*Math.sin(angle);
      const front=ctx.height(x+dx,z+dz),rear=ctx.height(x-dx,z-dz);
      mesh.position.set(x,a.feet??((front+rear)*.5-.009),z);
      mesh.scale.setScalar(size);
      mesh.rotation.set(0,angle,a.feet!=null?a.tilt:Math.atan((front-rear)/(2*w)),'YXZ');
      if(a.browse)a.branchContact=leafContact(a.browse,x,z,angle);
      rig.pose(ctx.animalTime,a.graze,a.stride,a.step,a.look,a.run,a.stalk,a,ctx.height);
      if(a.invitation)greetCub(rig,a);
      if(kind==='Giraffe')treelineAttention(rig,a,ctx);
      mesh.updateMatrixWorld(true);
    });
    if(id==='family'&&group[0].reunion)greetCalf(rigs[0],rigs[1],group[0].reunion);
    for(const meter of meters)meter.sample(t);
  }
  for(const meter of meters)meter.report();
}
const extremes=total.stretched+total.compressed;
assert(total.edges>0);
console.log('At',fps,'Hz:',extremes,'of',total.edges,'edges outside '+lower+'x–'+upper+'x,',
  (100*extremes/total.edges).toFixed(6)+'%');
