// Offline only. The browser reads one byte of occlusion per vertex and
// compact skin weights. It never casts these rays.
// Rebuild after changing a bind mesh. Keep the live shadow map for moving parts.
import {DoubleSide,MeshBasicMaterial,Ray,Vector3} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {gzipSync,gunzipSync} from 'node:zlib';
import {writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {mammal} from '../studio/src/wildlife.js';
import {newMammal,earProfile} from '../studio/src/herds-animals.js';
import {makeGazelle} from '../studio/src/gazelle.js';
import {generatedMantles} from '../studio/src/mantle.js';
import {decodeSkins,readWeights} from '../studio/src/animal-skin.js';

const path=new URL('../studio/public/land/skins.bin',import.meta.url);
const check=process.argv.includes('--check');
const samples=64;
const mat=new MeshBasicMaterial();
function* subjects(){
  for(const name of ['Zebra','Giraffe','Wildebeest'])
    yield [name,mammal(name,1,mat),name==='Giraffe'?.83:.54];
  yield ['Foal',mammal('Zebra',1,mat,true),.54];
  for(const buck of [false,true])yield [buck?'Buck':'Doe',makeGazelle(1,mat,buck),.23];
  for(const name of ['Hippo','Leopard','Lion'])
    yield [name+'0',newMammal(name,1,mat,false),name==='Hippo'?.79:.365];
  yield ['Lion-youngOrMale0',newMammal('Lion',1,mat,true),.365];
  yield ['Lion-cub0',newMammal('Lion',1,mat,false,true),.365];
  for(const calf of [false,true])for(let i=0;i<4;i++){
    const seed=(i+.5)/2.57;
    yield ['Elephant'+(calf?'-youngOrMale':'')+earProfile(seed),newMammal('Elephant',seed,mat,calf),1.18];
  }
}

// A cosine-weighted hemisphere. Ignore distant hits so that a lifted trunk
// or a leg in mid-stride cannot leave its shadow painted onto the animal.
function trace(g,radius){
  const bvh=new MeshBVH(g,{indirect:true});
  const {position,normal,zone}=g.attributes;
  const ray=new Ray(),n=new Vector3(),u=new Vector3(),v=new Vector3();
  const values=new Float32Array(position.count),bias=radius*.0016;
  for(let i=0;i<values.length;i++){
    const part=zone.getX(i);
    n.fromBufferAttribute(normal,i).normalize();
    if(n.lengthSq()<.5||part===-4)continue;
    const lock=part>=5&&part<5.5;
    const count=lock?12:samples;
    u.set(Math.abs(n.x)<.8?1:0,Math.abs(n.x)<.8?0:1,0).cross(n).normalize();
    v.crossVectors(n,u);
    ray.origin.fromBufferAttribute(position,i).addScaledVector(n,bias);
    let dark=0;
    for(let k=0;k<count;k++){
      const t=(k+.5)/count,r=Math.sqrt(t),a=(k+i)*2.399963229728653;
      ray.direction.copy(n).multiplyScalar(Math.sqrt(1-t))
        .addScaledVector(u,r*Math.cos(a)).addScaledVector(v,r*Math.sin(a));
      const hit=bvh.raycastFirst(ray,DoubleSide,bias*.2,radius);
      if(hit)dark+=(1-hit.distance/radius)**2;
    }
    values[i]=dark/count;
  }
  // One ring of smoothing, without crossing a separate surface.
  const index=g.index.array,sum=new Float32Array(values.length),count=new Uint16Array(values.length);
  for(let i=0;i<index.length;i++){
    const a=index[i],b=index[i%3===2?i-2:i+1];
    sum[a]+=values[b];sum[b]+=values[a];count[a]++;count[b]++;
  }
  return Uint8Array.from(values,(x,i)=>Math.round(255*(count[i]?.51*x+.49*sum[i]/count[i]:x)));
}

// The jaw and nape on short-haired cats have to move independently.
// Where the two forms overlap, a ray leaving the neck can start inside
// the jaw (or vice versa). That narrow strip is fur, not a deep cavity.
function softenNape(data,g){
  const {position:p,zone}=g.attributes;
  const ramp=(x,a,b)=>{
    const t=Math.min(1,Math.max(0,(x-a)/(b-a)));
    return t*t*(3-2*t);
  };
  for(let i=0;i<p.count;i++){
    const part=zone.getX(i),x=p.getX(i),y=p.getY(i);
    if(part<1.29||part>4.1)continue;
    const width=ramp(x,.476,.669)*(1-ramp(x,.793,.924));
    const side=ramp(Math.abs(p.getZ(i)),.032,.111);
    const nape=ramp(y,.613,.798)*(1-ramp(y,1.019,1.133));
    data[i]=Math.round(data[i]*(1-.93*width*nape*(.64+.36*side)));
  }
}

const force=process.argv.includes('--force');
if(force&&check)throw Error('Use either --force or --check');
let previous=new Map();
if(!force)try{previous=decodeSkins(gunzipSync(await readFile(path)))}
catch(e){if(check||e.code!=='ENOENT')throw e}
const sha=value=>createHash('sha256').update(value).digest('hex');
const pieces=[],header=[];
function add(name,digest,data){
  header.push([name,digest,data.length,sha(data)]);
  pieces.push(data);
}
function reusable(name,input,length){
  const last=previous.get(name);
  const valid=last?.digest===input&&last.data.length===length&&sha(last.data)===last.checksum;
  if(check&&!valid)throw Error('Stale '+name+' skin. Run npm run bake:skins');
  return valid&&!force?last.data:null;
}

for(const [key,{mesh},radius] of subjects()){
  const g=mesh.geometry,{position,normal,zone}=g.attributes;
  const mask=Uint8Array.from({length:position.count},(_,i)=>{
    const part=zone.getX(i);
    return part===-4?0:part>=5&&part<5.5?1:2;
  });
  const cat=key==='Lion0'||key==='Lion-cub0';
  const recipe=String([radius,samples,trace])+(cat?String(softenNape):'');
  const digest=createHash('sha256').update(recipe.replaceAll('\r',''))
    .update(position.array).update(normal.array).update(g.index.array).update(mask).digest('hex');
  let data=reusable(key,digest,position.count);
  if(!data){
    console.time(key);
    data=trace(g,radius);
    if(cat)softenNape(data,g);
    console.timeEnd(key);
  }
  add(key,digest,data);
}
const subjectsCount=header.length;
const total=pieces.reduce((n,d)=>n+d.length,0);
let worst=0;
for(const [name,{weights,joints}] of generatedMantles()){
  // The five-pass rigs are already inexpensive to construct.
  if(!/^(Lion|Zebra|Giraffe|Elephant):/.test(name))continue;
  const key='joints/'+name;
  const bytes=Buffer.alloc(joints.length*2.5);
  bytes.set(joints);
  for(let j=0,k=joints.length;j<weights.length;j+=4){
    for(let h=1;h<4;h++,k+=2)bytes.writeUInt16LE(Math.round(weights[j+h]*65535),k);
  }
  const digest=sha(bytes);
  const data=reusable(key,digest,bytes.length)??bytes;
  // Check the exact decoder used in the game, including the largest
  // reconstructed weight and the joint indices in every row.
  const ids=new Uint16Array(joints.length),decoded=new Float32Array(weights.length);
  if(!readWeights(data,decoded,ids))throw Error('Missing '+key);
  for(let i=0;i<ids.length;i++){
    worst=Math.max(worst,Math.abs(decoded[i]-weights[i]));
    if(ids[i]!==joints[i]||!(decoded[i]>=0&&decoded[i]<=1))throw Error('Invalid '+key);
  }
  add(key,digest,data);
}
if(!(worst<.000023))throw Error('Excess weight error: '+worst);
if(check&&previous.size!==header.length)throw Error('Unexpected skin blocks');
if(!check){
  const packed=gzipSync(Buffer.concat([Buffer.from(JSON.stringify(header)+'\n'),...pieces]),{level:9});
  await writeFile(path,packed);
}
console.log(subjectsCount,'animal meshes,',total,'vertices,',header.length-subjectsCount,
  'weight tables, max weight error',worst.toFixed(8));
