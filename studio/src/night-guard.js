import * as T from 'three';
const {sin,cos,PI,sqrt,max,abs}=Math,{lerp,clamp,smoothstep}=T.MathUtils;
const down=new T.Vector3(),knee=new T.Vector3(),plane=new T.Vector3(),tmp=new T.Vector3(),rot=new T.Quaternion();

// Walk in distance, including when the guest speeds up. Plant the heel,
// transfer to the forefoot, release the toe, then clear the ground as
// the knee brings the other foot forward. All dimensions are from the rig.
export const strideLength=1.484;
export function footPhase(phase,sign,amount){
  const f=(phase/(PI*2)+(sign<0?.5:0))%1;
  return (f<.615?1.-2.*f/.615:-cos(((f-.615)/.385)*PI))*amount;
}
export function footPose(o,sign,phase,amount,hip,thigh,calf,foot){
  const u=(phase/(2*PI)+(sign<0?.5:0))%1;
  const r=o.rest,side=sign<0?'_r':'_l';
  const swing=clamp((u-.615)/.385,0,1),sway=sin(swing*PI);
  const roll=-.221*(1-smoothstep(u,0,.104))+.572*smoothstep(u,.397,.646)-
    .793*smoothstep(u,.696,.997);
  const ball=roll>0?.193:-.052;
  const toe=ball*sin(roll)+.097*(cos(roll)-1);
  const lift=toe+(.11+.047*cos(PI*swing))*sway;
  const heel=ball*(1-cos(roll))+.097*sin(roll);
  const placed=.375-strideLength*u;
  const through=lerp(.375-.615*strideLength,.375,smoothstep(swing,0,1))-.048*sin(2*PI*swing);
  const slide=lerp(.022,(u<.615?placed:through)+heel,amount);
  placeFoot(sign,thigh,calf,foot,roll*amount,sign*lerp(.034,-.026+.016*sway,amount)-o.bones.pelvis.position.x,
    r['foot'+side].y-r['thigh'+side].y-hip+amount*lift,slide-r['thigh'+side].z);
}

// Two-link solution in the pelvis frame. Use the actual distance to
// each ankle and fold the knee in the plane of that foot.
export function placeFoot(sign,thigh,calf,foot,roll,x,y,z){
  down.set(x,y,z);
  const a=calf.position.length(),b=foot.position.length(),d=clamp(down.length(),abs(b-a)+.001,a+b-.00013);
  down.normalize();
  const length=(d*d+a*a-b*b)/(2*d),height=sqrt(max(0,a*a-length*length));
  plane.set(.122*sign,0,1);plane.addScaledVector(down,-down.dot(plane)).normalize();
  knee.copy(down).multiplyScalar(length).addScaledVector(plane,height);
  thigh.quaternion.setFromUnitVectors(tmp.copy(calf.position).normalize(),plane.copy(knee).normalize());
  down.multiplyScalar(d).sub(knee).normalize();
  rot.setFromUnitVectors(tmp.copy(foot.position).normalize(),down);
  calf.quaternion.copy(thigh.quaternion).invert().multiply(rot);
  foot.quaternion.copy(rot).invert();foot.rotateY(.087*sign);foot.rotateX(roll);
}

// A woollen wrap folded over the free shoulder. A section drapes across
// the back, with a looser pleat beneath the arm. The cloth hangs from the
// collar and the free hem lags the turn of the body.
export function wrapForNight(person){
  const anchor=person.rest.spine_03;
  const warp=512,canvas=document.createElement('canvas');canvas.width=canvas.height=warp;
  const c=canvas.getContext('2d');
  c.fillStyle='#bb3024';c.fillRect(0,0,warp,warp);
  let id=3879;
  const rand=()=>((id=(Math.imul(id,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<2;i++){
    c.save();if(i){c.translate(warp,0);c.rotate(PI/2)}
    for(let u=0;u<warp;u++){
      const a=u%128,d=abs(a-64);
      c.fillStyle=d<5?'#151826':d<16?'#30202d':d>20&&d<25?'#3a3032':d>59?'#a88b4a':u%16===1?'#b57d50':'#a01816';
      c.globalAlpha=(i?.55:.87)*(.68+.32*rand());c.fillRect(u,0,1,warp);
    }
    c.restore();
  }
  const cloth=new T.CanvasTexture(canvas);
  cloth.wrapS=cloth.wrapT=T.RepeatWrapping;cloth.colorSpace=T.SRGBColorSpace;cloth.anisotropy=8;
  const fabric=new T.MeshStandardMaterial({map:cloth,bumpMap:cloth,bumpScale:.0018,roughness:.94,
    vertexColors:true,side:T.DoubleSide,emissiveMap:cloth,emissive:0xffbca4,emissiveIntensity:.071});
  const root=new T.Group();root.name='Checked wool · shoulder fold';person.bones.spine_03.add(root);
  const time={value:0},walk={value:0};
  fabric.customProgramCacheKey=()=> 'night-weave';
  fabric.onBeforeCompile=sh=>{
    sh.uniforms.clothAt=time;sh.uniforms.walkAt=walk;
    sh.vertexShader='uniform float clothAt,walkAt;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float hem=1.-smoothstep(-.31,.202,position.y);
      float tail=step(position.z,0.);
      transformed.x+=hem*(.009*sin(2.5*clothAt+position.y*18.)+.022*walkAt);
      transformed.z-=hem*(.009+.011*sin(2.4*clothAt+position.x*23.)+.018*walkAt)*(2.*tail-1.);`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`
      float velour=1.-abs(dot(normal,normalize(vViewPosition)));
      outgoingLight+=vec3(.17,.069,.032)*velour*velour*
        clamp(dot(diffuseColor.rgb,vec3(3.,2.,1.)),.21,1.);
      #include <opaque_fragment>`);
  };
  const pos=[],uv=[],idx=[],colour=[];
  function weave(w,h,point){
    const start=pos.length/3;
    for(let i=0;i<=h;i++)for(let j=0;j<=w;j++){
      const f=j/w,t=i/h;
      const [x,y,z,u,v,shade]=point(f,t);
      pos.push(x-anchor.x,y-anchor.y,z-anchor.z);
      uv.push(u*2.7,v*2.7);colour.push(shade,shade*.935,shade*.907);
      if(i&&j){
        const n=start+i*(w+1)+j;
        idx.push(n-w-2,n-w-1,n,n,n-1,n-w-2);
      }
    }
  }
  weave(28,56,(f,t)=>{
    const a=sin(32.4*f+2.06*t),fold=.015*a+.005*cos(53*f-4.95*t);
    const top=1.623-.081*f**1.42;
    let x=.088+.182*f,y,z;
    if(t<.258){
      const k=1-t/.258;
      x+=k*(-.056+.018*f);
      y=lerp(top-.146,1.186-.143*f-.04*sin(2*PI*f),k);
      z=.155-.038*f+.064*k+fold;
    }else if(t<.538){
      const r=(t-.258)/.28*PI;
      y=top+.145*(sin(r)-1)+fold*sin(r);
      z=(.155-.038*f+fold)*cos(r);
      x+=.013*sin(r);
    }else{
      const k=(t-.538)/.462;
      x+=(-.252+.177*f)*k;
      y=lerp(top-.146,1.065-.206*f-.028*sin(PI*f),k);
      z=-.155+.038*f-.097*smoothstep(k,0,.5)-fold+.034*f*f;
      if(x>.2)z-=.072*smoothstep(k,.016,.31);
    }
    const tone=(.884+.19*a)+.104*cos(42*f)+((f<.055||f>.957||t<.034||t>.953)?.33:0);
    return [x,y,z,f*(.184+.17*smoothstep(t,.52,.84)),1.38*t,tone];
  });
  weave(52,12,(u,v)=>{
    const a=PI*2*u+.04*sin(13*v);
    const section=.126+.048*v+.011*cos(9*v+2*a);
    return [section*cos(a),1.617-.119*v-.023*sin(a)+.008*cos(4*a+.3),.009+section*.929*sin(a),.91*u,.156*v,.88+.19*cos(11*v)];
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(colour,3));g.setIndex(idx);g.computeVertexNormals();
  const shawl=new T.Mesh(g,fabric);shawl.castShadow=shawl.receiveShadow=true;root.add(shawl);
  person.checks=(t,step)=>{time.value=t;walk.value=step};
}
