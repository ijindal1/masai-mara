import * as T from 'three';
import {bytes} from './inline-bytes.js';
import {nearList,farList} from './column-index.js';
import {mammal,coat} from './wildlife.js';

// Use the foreground skeleton at every distance. Sample one cycle of
// each gait in 3D only once. A vertex lookup in the lower-detail skins
// then interpolates the pose of each animal using its own step and pace.
// The only baked data is a list of vertices and their reduced topology.
const library=new Map();
const frames=16;
function bake(near){
  const raw=bytes(near?nearList:farList);
  const list=new Uint16Array(raw.buffer,raw.byteOffset,raw.byteLength/2);
  const [count,len]=list,vertices=list.subarray(2,2+len),indices=list.subarray(2+len);
  const material=coat('Wildebeest');
  const a=mammal('Wildebeest',2.36,material);
  const {geometry,skeleton}=a.mesh;
  if(count!==geometry.attributes.position.count)throw new Error('Regenerate the column with tools/bake-column.mjs');
  const streams={};
  for(const name of ['position','normal','color','zone']){
    const values=geometry.attributes[name].array;
    streams[name]=new Float32Array(len*3);
    for(let i=0;i<len;i++)for(let j=0;j<3;j++)streams[name][i*3+j]=values[3*vertices[i]+j];
  }
  streams.cavity=Uint8Array.from(vertices,i=>geometry.attributes.cavity.array[i]);
  const data=new Float32Array(len*4*4*frames);
  const mats=skeleton.bones.map(()=>new T.Matrix4());
  const {skinIndex,skinWeight}=geometry.attributes;
  const p=new T.Vector3(),n=new T.Vector3(),pos=new T.Vector3(),normal=new T.Vector3();
  for(let gait=0;gait<4;gait++){
    for(let f=0;f<frames;f++){
      const step=f*2*Math.PI/frames,t=2.11+.223*Math.sin(step);
      a.pose(t,.065,gait===3?0:1,step,.032*Math.cos(step),gait===1?1:0,0,
        gait===2?{passage:true,swim:1,head:0,lift:0,impact:0,leap:1}:{});
      a.mesh.updateMatrixWorld(true);
      for(let j=0;j<mats.length;j++){
        mats[j].multiplyMatrices(skeleton.bones[j].matrixWorld,skeleton.boneInverses[j]);
      }
      for(let i=0;i<len;i++){
        const j=(gait*frames+f)*len*4+i*4;
        pos.set(0,0,0);normal.set(0,0,0);
        for(let k=0;k<4;k++){
          const q=vertices[i]*4+k,w=skinWeight.array[q];
          if(!w)continue;
          const mat=mats[skinIndex.array[q]];
          p.fromArray(streams.position,i*3).applyMatrix4(mat);
          n.fromArray(streams.normal,i*3).transformDirection(mat);
          pos.addScaledVector(p,w);normal.addScaledVector(n,w);
        }
        // Store the octahedral normal as two exact 11-bit integers.
        normal.multiplyScalar(1/Math.max(1e-8,Math.abs(normal.x)+Math.abs(normal.y)+Math.abs(normal.z)));
        const x=normal.z<0?(normal.x<0?-1:1)*(1-Math.abs(normal.y)):normal.x;
        const y=normal.z<0?(normal.y<0?-1:1)*(1-Math.abs(normal.x)):normal.y;
        data[j]=pos.x;data[j+1]=pos.y;data[j+2]=pos.z;
        data[j+3]=Math.round(1023.5*(1+x))+2048*Math.round(1023.5*(1+y));
      }
    }
  }
  material.dispose();geometry.dispose();skeleton.dispose();
  const map=new T.DataTexture(data,len,frames*4,T.RGBAFormat,T.FloatType);
  map.name=near?'Near joint poses':'Distant joint poses';
  map.needsUpdate=true;
  return {streams,indices,map};
}
export function columnMesh(count,near,kind,clock=null){
  if(!library.has(near))library.set(near,bake(near));
  const {streams,indices,map}=library.get(near);
  const g=new T.BufferGeometry();
  for(const [name,array] of Object.entries(streams))g.setAttribute(name,name==='cavity'?new T.BufferAttribute(array,1,true):new T.BufferAttribute(array,3));
  g.setIndex(new T.BufferAttribute(indices,1));
  const mat=coat('Wildebeest'),depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
  const common=mat.onBeforeCompile;
  const inputs={
    passage:['attribute vec4 signal;','vec4 state=signal;'],
    gate:['attribute vec3 motion;','vec4 state=vec4(motion.x,0.,1.,0.);'],
    valley:['attribute vec3 gait;uniform float wildTime;','vec4 state=vec4(wildTime*gait.x+gait.y,0.,1.,0.);'],
    pasture:['uniform float wildTime;','vec4 state=vec4(wildTime+float(gl_InstanceID)*.75,0.,.014,0.);']
  }[kind];
  const prelude=inputs[0]+`
    uniform highp sampler2D poses;
    vec3 jointNormal(float w){
      vec2 xy=vec2(mod(w,2048.),floor(w/2048.))*(1./1023.5)-1.;
      vec3 v=vec3(xy,1.-abs(xy.x)-abs(xy.y));
      if(v.z<0.)v.xy=(1.-abs(v.yx))*sign(v.xy);
      return v;
    }
    void stride(int layer,int i,float k,out vec3 p,out vec3 n){
      vec4 a=texelFetch(poses,ivec2(gl_VertexID,i+layer*16),0);
      vec4 b=texelFetch(poses,ivec2(gl_VertexID,((i+1)%16)+layer*16),0);
      p=mix(a.xyz,b.xyz,k);
      n=mix(jointNormal(a.w),jointNormal(b.w),k);
    }
  `;
  const sample=inputs[1]+`
    float place=16.*fract(state.x*.159154943091895);
    int frame=min(15,int(place));
    vec3 at,lit;
    float k=fract(place);
    int other=state.w>.03?2:state.y>.03?1:3;
    float blend=other==2?state.w:other==1?state.y:1.-state.z;
    if(blend>=.983)stride(other,frame,k,at,lit);
    else{
      stride(0,frame,k,at,lit);
      if(blend>.017){
        vec3 to,axis;
        stride(other,frame,k,to,axis);
        at=mix(at,to,blend);lit=mix(lit,axis,blend);
      }
    }
    float id=${kind==='gate'?'motion.z*3.71':kind==='passage'?'length(instanceMatrix[0].xyz)*62.52':'float(gl_InstanceID)'};
    float look=(.089+.042*state.z)*sin(id*1.24+.387*sin(state.x));
    float raise=.043*cos(5.57*id);
    ${kind==='gate'?'raise+=motion.y;':''}
    float neck=smoothstep(.54,1.25,position.x);
    at.z+=neck*look;
    at.y+=neck*raise;
  `;
  const program='column-joints-v1-'+kind;
  mat.customProgramCacheKey=()=>program;
  depth.customProgramCacheKey=()=>program+'-shadow';
  function patch(s,shadow){
    s.uniforms.poses={value:map};
    if(clock)s.uniforms.wildTime=clock;
    const normal='#include <beginnormal_vertex>',body='#include <begin_vertex>';
    s.vertexShader=prelude+s.vertexShader;
    if(shadow)s.vertexShader=s.vertexShader.replace(body,sample+'\nvec3 transformed=at;');
    else s.vertexShader=s.vertexShader.replace(normal,sample+'\n'+normal+'\nobjectNormal=normalize(lit);')
       .replace(body,'vec3 transformed=at;').replace('vZone=zone;','vZone=zone;vZone.y+=id*.732;');
  }
  mat.onBeforeCompile=(s,r)=>{common(s,r);patch(s,false)};
  depth.onBeforeCompile=s=>patch(s,true);
  const mesh=new T.InstancedMesh(g,mat,count);
  mesh.customDepthMaterial=depth;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  g.addEventListener('dispose',()=>depth.dispose());
  return mesh;
}
