// A puff through both nostrils, then the falling beads. Sample the
// ballistic arcs directly from breath age so a scrub cannot replay a
// previous splash. Water ripples are drawn on the river itself.
import * as T from 'three';
export function riverBreath(root){
  const count=148,geometry=new T.InstancedBufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  geometry.setIndex([0,1,2,0,2,3]);
  const centres=new T.InstancedBufferAttribute(new Float32Array(count*4*4),4).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('droplet',centres);
  const mat=new T.ShaderMaterial({
    depthWrite:false,transparent:true,
    vertexShader:`
      attribute vec4 droplet;
      varying vec2 uvDrop;
      varying float haze;
      void main(){
        vec4 centre=modelViewMatrix*vec4(droplet.xyz,1.);
        haze=1.-step(0.,droplet.w);
        uvDrop=position.xy;
        centre.xy+=position.xy*abs(droplet.w)*vec2(1.,1.68-.89*haze);
        gl_Position=projectionMatrix*centre;
      }`,
    fragmentShader:`
      varying vec2 uvDrop;
      varying float haze;
      void main(){
        float d=1.-dot(uvDrop,uvDrop);
        if(d<=0.)discard;
        gl_FragColor=vec4(.93,.887,.784,mix(.61*d,.062*d*d,haze));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geometry,mat);
  mesh.name='Droplets on exhalation';mesh.frustumCulled=false;root.add(mesh);
  const nostrils=[new T.Vector3(),new T.Vector3()];
  let seed=33;
  const unit=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const drops=Array.from({length:count},(_,i)=>({
    delay:.299*unit()**1.8,up:1.18+unit()*2.16,out:unit()*1.51-.1,side:unit()*1.69-.49,
    mist:i%4===1,width:.003+.006*unit()
  }));
  return {
    begin(){geometry.instanceCount=0;mesh.visible=false},
    exhale(rig,a,level){
      const age=a.blow+.07,scale=a.size,fx=Math.cos(a.angle),fz=-Math.sin(a.angle);
      nostrils.forEach((p,i)=>rig.head.localToWorld(p.set(1.06,.22,i?.167:-.167)));
      for(let i=0;i<count&&geometry.instanceCount<centres.count;i++){
        const {delay,up,out,side,width,mist}=drops[i],t=age-delay;
        if(t<=0)continue;
        const p=nostrils[i%2],h=mist?.053+.115*t:width;
        const y=p.y+t*(up*scale-4.905*t);
        if(y<level+h)continue;
        const f=t*scale*out,s=(i%2?1:-1)*t*scale*side;
        const fade=Math.min(1,32*t,Math.max(0,1-t/(mist?.53:.96)));
        if(!fade)continue;
        centres.setXYZW(geometry.instanceCount++,p.x+fx*f-fz*s+.39*t*t,y,p.z+fz*f+fx*s,h*fade*(mist?-1:1));
      }
      if(geometry.instanceCount){mesh.visible=true;centres.needsUpdate=true}
    }
  };
}
