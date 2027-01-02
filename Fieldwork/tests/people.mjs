// Metric tests use the shipped skeletons. Testing just projected positions
// would miss slipping feet, a reversed index or a knee entering the stool.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Bone,Group,Vector3,Quaternion} from 'three';
import {sandalStep,stride} from '../../studio/src/sandal-step.js';
import {sandals} from '../../studio/src/sandals.js';
import {cueMotion,pointField} from '../../studio/src/field-gesture.js';
import {grip} from '../../studio/src/cabin.js';
import {beadwork} from '../../studio/src/beadwork.js';
import {hostPath,walkEnd} from '../../studio/src/market-path.js';
import {cueLine,expression,finishLine} from '../../studio/src/expression.js';
import {guideTake,phrases,followVoice,silenceVoice} from '../../studio/src/speech-timing.js';

const open=name=>JSON.parse(gunzipSync(readFileSync('studio/public/land/'+name+'.bin')));
const db=open('visitors'),wardrobe=open('wardrobe');
const V=(...p)=>new Vector3(...p),tau=2*Math.PI;
function actor(kind){
  const group=new Group(),bones={},rest={},model=db.actors[kind];
  for(const [i,name] of db.names.entries()){
    bones[name]=new Bone();rest[name]=V(...model.bind[i]);
  }
  for(const [i,name] of db.names.entries()){
    const b=bones[name],parent=db.parent[i];b.position.copy(rest[name]);
    if(parent)b.position.sub(rest[parent]);
    (bones[parent]??group).add(b);
  }
  return {bones,rest,group,kind,mode:'talk',y:0,seed:3.2,scale:1,contact:0};
}
const xyz=b=>b.getWorldPosition(V());

function wardrobeTest(kind){
  const {bind}=db.actors[kind];
  const parts=wardrobe[kind];
  assert.deepEqual(parts.map(p=>p.type),kind==='maker'?['limbs']:['jersey','limbs']);
  for(const part of parts){
    const stream=k=>Buffer.from(part[k],'base64');
    const n=stream('p').length/6,weights=stream('w'),indices=stream('b');
    assert.equal(stream('uv').length,n*4);assert.equal(stream('n').length,n*3);
    assert.equal(indices.length,n*4);assert.equal(weights.length,n*4);
    for(const i of indices)assert(i<bind.length);
    if(part.type==='jersey'){
      const edges=stream('seam');
      assert.equal(edges.length,n);assert(edges.includes(0)&&edges.includes(255));
    }
    const faces=stream('i');assert.equal(faces.length%6,0);
    for(let i=0;i<faces.length;i+=2)assert(faces.readUInt16LE(i)<n);
    for(let i=0;i<weights.length;i+=4)
      assert.equal(weights[i]+weights[i+1]+weights[i+2]+weights[i+3],255);
  }
}

function walkTest(kind){
  const o=actor(kind),r=o.rest,b=o.bones,length=stride(o);sandals(o);
  const makers=kind==='maker',ankle=b.foot_l;
  const p=ankle.children.find(m=>m.name==='Leather sandal').geometry.attributes.position;
  let slip=0,clearance=0,contact=0,prev;
  for(let j=0;j<=400;j++){
    const f=j/400;
    o.group.position.z=length*f;
    sandalStep(o,1,f*tau,0,.45);o.group.updateMatrixWorld(true);
    const toe=V(0,-r.foot_l.y,makers?.174:.208).applyMatrix4(ankle.matrixWorld);
    const heel=V(0,-r.foot_l.y,makers?-.046:-.062).applyMatrix4(ankle.matrixWorld);
    const point=f<.395?heel:toe;
    if(f<.586){
      if(j!==0&&j!==158)slip=Math.max(slip,point.distanceTo(prev));
      contact=Math.max(contact,Math.abs(point.y));
      prev=point;
    }
    const q=V();let y=Infinity;
    for(let i=0;i<p.count;i++)y=Math.min(y,q.fromBufferAttribute(p,i).applyMatrix4(ankle.matrixWorld).y);
    clearance=Math.max(clearance,y);assert(y>-.005,'sole below ground '+kind+' '+y);
  }
  assert(slip<.0001&&contact<.0002&&clearance>.062,JSON.stringify({kind,slip,contact,clearance}));
  o.mode='dine';o.y=makers?.434:.457;
  for(let j=0;j<=50;j++){
    sandalStep(o,0,0,j/50,.04);
    for(const foot of ['foot_l','foot_r']){
      const pos=xyz(b[foot]);assert(Math.abs(pos.y-r[foot].y)<.001,'seated contact');
    }
  }
  console.log(kind,'worst contact error',Math.round(contact*100000)/100,'mm, toe clearance',Math.round(clearance*1000),'mm');
}

function indicateTest(){
  const o=actor('driver'),{bones:b,group}=o;
  let worst=0,maxWrist=0,n=0;
  for(const self of [false,true])for(const pitch of [-.28,-.087,.18])for(let i=-16;i<=16;i++){
    for(const bone of Object.values(b))bone.quaternion.identity();
    b.spine_01.rotation.set(.081,-.067,0);b.spine_03.rotation.set(-.019,.055,.014);
    const yaw=i*.108,read=()=>({yaw,pitch}),watch=cueMotion();
    let cue;
    for(let j=0;j<=96;j++){
      cue=watch(read,j/60,1/60,self,0);
      if(j===10)assert(cue.eyes>.97&&!cue.head&&!cue.hand);
      if(j===23)assert(cue.head>.1&&!cue.hand);
    }
    assert.equal(cue.hand,1);
    pointField(o,self,cue);group.updateMatrixWorld(true);
    const side=self!==cue.cross?'_r':'_l';
    const tip=xyz(b['index_03'+side]).sub(xyz(b['index_01'+side])).normalize();
    const aim=V(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    const error=tip.angleTo(aim)*360/tau;
    worst=Math.max(worst,error);
    maxWrist=Math.max(maxWrist,b['hand'+side].quaternion.angleTo(new Quaternion())*360/tau);
    assert(Number.isFinite(error)&&error<2.1);
    if(!self)assert.equal(watch(read,1.62,.02,false,.15).hand,0);
    for(let j=1;j<=28;j++)cue=watch(null,1.63+j/60,1/60,self,0);
    assert.equal(cue.hand,0);n++;
  }
  assert(maxWrist<65);
  const read=()=>({yaw:.83,pitch:.12}),w=cueMotion();
  w(read,0,.016,false,0,true);assert.equal(w(read,.86,.016,false,0,true).eyes,0);
  group.position.set(.42,.928+.103-o.rest.thigh_l.y,.174);
  for(let j=-8;j<=8;j++){
    b.clavicle_l.quaternion.identity();b.clavicle_r.quaternion.identity();
    for(const sign of [-1,1])grip(o,sign,j*.1);
    const current=w(read,1+(j+8)*.12,.12,false,4.5);
    assert.equal(current.eyes,0);assert.equal(current.hand,0);
    const hands=[b.hand_l,b.hand_r].map(xyz);
    pointField(o,false,current);
    assert(xyz(b.hand_l).distanceTo(hands[0])===0&&xyz(b.hand_r).distanceTo(hands[1])===0);
  }
  console.log(n,'sight lines, largest finger error',worst.toFixed(2),'degrees');
}

function handTest(){
  const o=actor('maker');beadwork(o);
  o.working=true;o.bones.spine_01.rotation.x=.133;
  const strap=o.group.getObjectByName('Leather strap');
  const thread=o.group.getObjectByName('Waxed thread');
  let shortest=1,longest=0;
  for(let j=0;j<=120;j++){
    o.stitch(j/30,1);o.group.updateMatrixWorld(true);
    const leather=strap.geometry.attributes.position;
    const tip=leather.getY(leather.count-3)+strap.position.y;
    assert(Math.abs(tip-1.121)<.0001,'strap must rest on the tabletop');
    const positions=thread.geometry.attributes.position;
    const end=V().fromBufferAttribute(positions,0);
    const gap=end.distanceTo(strap.position);
    shortest=Math.min(shortest,gap);longest=Math.max(longest,gap);
    for(const [side,goal] of [['_l',strap.position],['_r',end]]){
      for(const digit of ['thumb','index']){
        const dist=xyz(o.bones[digit+'_03'+side]).distanceTo(goal);
        assert(dist<.044,'pinch '+side+' '+digit+' missed by '+dist);
      }
    }
  }
  assert(shortest<.064&&longest>.18);
  o.stitch(5,0);assert.equal(strap.parent.visible,false);
  o.sampleHome=new Group();o.sampleHome.position.y=1.12;
  o.pickup=hostPath({stage:'hello'}).pickup;o.stitch(5,0);
  const original=xyz(strap);
  assert.equal(strap.parent.parent,o.sampleHome);
  for(let j=0;j<=40;j++){
    const host=hostPath({stage:'walk',elapsed:walkEnd-1+j/40});
    assert.equal(host.pickup,0);o.pickup=host.pickup;
    o.stitch(5+j/40,host.sit);
    assert(xyz(strap).distanceTo(original)<.0001,'strap moved before pickup');
  }
  let y=original.y;
  for(let j=1;j<=24;j++){
    const host=hostPath({stage:'seated',satAt:15,age:15+j/30});
    o.pickup=host.pickup;o.stitch(6+j/30,host.sit);
    assert(xyz(strap).y>=y-.001,'strap jumps at pickup');
    y=xyz(strap).y;
  }
  assert(y-original.y>.11);
}

function voiceTest(){
  const times={calf:[.42,.69,.914],listen:[.25,1.51],chase:[.216,.73,1.29],
    eyes:[.45,1.34,1.54,1.94,2.19,2.61],herd:[.52,.71,.85]};
  const rests={calf:[.2,1.18],listen:[.13,.6,.95,1.27,1.76],chase:[.5,1.02,1.6],
    eyes:[.2,.9,1.17,2.88],herd:[.3,1.17]};
  assert.deepEqual(Object.keys(phrases).sort(),Object.keys(times).sort());
  for(const name of Object.keys(times)){
    const take=guideTake(name,'test'),o=actor('driver');
    assert.equal(take.pending,true,'the next game frame queues the guide audio');
    const v=[0,0,0,0];o.blink=[{morphTargetDictionary:{speak:0,round:1,raise:2,smile:3},morphTargetInfluences:v}];
    o.id='cab';o.mode='wheel';
    cueLine('remark','Only this first phrase. Extra directions must stay silent.',null,take);
    const clock={currentTime:9};take.elapsed=()=>-1;
    let t=7;
    const sample=sec=>{
      clock.currentTime=9+sec;
      expression(o,t+=.016,.016,true,false);
      return v[0];
    };
    assert.equal(sample(.38),0);
    const loud=new Float32Array(36000).fill(.11);
    followVoice(take,clock,{getChannelData:()=>loud,sampleRate:10000},9);
    for(const s of times[name])assert(sample(s)>.032,name+' missing gesture '+s);
    for(const s of rests[name])assert.equal(sample(s),0,name+' breath '+s);
    assert(sample(times[name][0])>.032);
    silenceVoice(take);assert.equal(sample(.27),0);
    finishLine('remark');
  }
}
for(const name of ['maker','naturalist']){wardrobeTest(name);walkTest(name)}
indicateTest();handTest();voiceTest();
console.log('Sandal contact, beading, steering, gaze and voice cues passed');
