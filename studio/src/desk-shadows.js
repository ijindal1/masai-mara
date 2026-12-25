import * as T from 'three';
// The overhead pendant and the open sides give very broad shadows.
// Use the actual finger joints, not a texture welded to the counter.
// All of the little occluders share one dynamic mesh.
export function handShade(room,host,guest){
  const thumb='thumb',digits=[thumb,'index','middle','ring','pinky'];
  const pads=[];
  function add(actor,side){
    const joint=name=>actor.bones[name+'_'+side];
    const place=(a,b,alpha,r,w=0)=>pads.push({actor,a:joint(a),b:joint(b),alpha,r,w});
    place('hand','lowerarm',.33,.116);
    place('hand','middle_01',.41,.089,.03);
    place('middle_01','hand',.24,.069,.026);
    for(const n of digits){
      place(n+'_02',n+'_01',.285,.029);
      place(n+'_03',n+'_02',.47,.025,-.54);
    }
  }
  add(host,'l');add(host,'r');add(guest,'r');
  const count=14,fan=count+1,p=new Float32Array(pads.length*fan*3),colors=new Float32Array(pads.length*fan*4),indices=[];
  const unit=Array.from({length:count},(_,i)=>[Math.cos(i*Math.PI*2/count),Math.sin(i*Math.PI*2/count)]);
  for(let j=0;j<pads.length;j++){
    const f=j*fan;
    for(let i=0;i<count;i++)indices.push(f,f+1+(i+1)%count,f+1+i);
    for(let i=f;i<f+fan;i++)colors.set([.008,.004,.002,0],4*i);
  }
  const geo=new T.BufferGeometry();
  const xyz=new T.BufferAttribute(p,3).setUsage(T.DynamicDrawUsage);
  const rgba=new T.BufferAttribute(colors,4).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',xyz);geo.setAttribute('color',rgba);geo.setIndex(indices);
  const shadows=new T.Mesh(geo,new T.MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
  shadows.frustumCulled=false;shadows.name='Fingertips on the counter';shadows.visible=false;
  room.add(shadows);
  const toLocal=new T.Matrix4(),a=new T.Vector3(),b=new T.Vector3();
  return show=>{
    shadows.visible=!!show;
    if(!show)return;
    room.updateWorldMatrix(true,false);
    toLocal.copy(room.matrixWorld).invert();
    host.group.updateMatrixWorld(true);
    if(guest.group.visible)guest.group.updateMatrixWorld(true);
    for(let k=0;k<pads.length;k++){
      const {actor,a:from,b:to,alpha,r,w}=pads[k];
      const base=k*fan;
      if(!actor.group.visible){colors[base*4+3]=0;continue}
      a.setFromMatrixPosition(from.matrixWorld).applyMatrix4(toLocal);
      b.setFromMatrixPosition(to.matrixWorld).applyMatrix4(toLocal);
      a.lerp(b,w);
      const h=Math.max(0,a.y-1.154);
      const radius=r+h*.332;
      const x=a.x+.096*h,z=a.z+.124*h;
      const falloff=1/(1+h*h/(.0031+r*r));
      colors[base*4+3]=alpha*falloff;
      const height=(u,v)=>u>1.89&&u<2.50&&Math.abs(v+13)<.717?1.1456:1.127;
      xyz.setXYZ(base,x,height(x,z),z);
      for(let j=0;j<count;j++){
        const px=x+radius*unit[j][0],pz=z+radius*unit[j][1];
        xyz.setXYZ(base+1+j,px,height(px,pz),pz);
      }
    }
    xyz.needsUpdate=rgba.needsUpdate=true;
  };
}
