import {fineLayer} from './view-layers.js';
import {columnMesh} from './column-skin.js';

// Grazing grounds visible below Sekenani. Two renderers share the same
// individuals and the same clock. Only the coordinate frame and local
// ground interpolation change when the guest asks to take the wheel.
import * as T from 'three';
import {corridors,positionInFile,basinCentre} from './migration-paths.js';
import {mammal,coat} from './wildlife.js';
import {chosenForFocus} from './sightings.js';
import {fromGate,entryAngle} from './entry.js';
import {weather} from './conditions.js';
import {reserveTime} from './ecology.js';
import {driftField,windTravel} from './wind-field.js';

const {cos,sin,hypot,atan2,PI}=Math;
const TAU=2*PI;
function dustLayer(root,n,sky,basin){
  // Puffs are seeded by individual old hoof positions. Reconstructing the
  // footprint at the beginning of its life keeps it planted during a turn,
  // a new camera or a jump in time. No frame-to-frame particle history.
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  g.setIndex([0,1,2,0,2,3]);
  const centres=new T.InstancedBufferAttribute(new Float32Array(4*n),4).setUsage(T.DynamicDrawUsage);
  g.setAttribute('anchor',centres);
  const offsets=new T.InstancedBufferAttribute(new Float32Array(n*2),2).setUsage(T.DynamicDrawUsage);
  g.setAttribute('phase',offsets);
  const sun={value:1},windRun=windTravel();
  const dust=new T.ShaderMaterial({
    uniforms:{air:sky.airNoise,sun,sunDir:sky.sunDir,warmth:sky.dawn,rain:sky.rainAmount,windRun},
    defines:basin?{BASIN:1}:{},transparent:true,depthWrite:false,
    vertexShader:driftField+`
      attribute vec4 anchor;
      attribute vec2 phase;
      uniform vec3 sunDir;
      uniform float warmth,rain;
      varying vec2 circle,uvAir;
      varying float volume;
      varying vec3 veil;
      void main(){
        float f=anchor.w;
        float seed=phase.x;
        vec3 p=anchor.xyz;
        // The basket drifts with the current. Above the seed heads,
        // spiral out of the old tracks into a slow, low crosswind.
        #ifdef BASIN
          float mixAir=warmth*(1.-rain);
          p.xz+=driftAt(phase.y)*(.84+.51*seed)+.24*vec2(-downwind.y,downwind.x)*sin(15.*seed+6.*f);
          float stretch=1.23+seed;
          float high=(.328+f*1.795)*stretch;
          p.y+=.61*high;
          vec3 ray=p-cameraPosition;
          float range=length(ray);
          ray/=max(1.,range);
          float nearSun=pow(max(.0,dot(ray,sunDir)),3.);
          float width=(1.039+f*7.1)*stretch;
          // Project the soft ellipsoid from the side or through its top.
          // Fade to the ground before the cross section hits the grass.
          float rise=mix(high*1.12,width*.757,ray.y*ray.y);
          vec4 eye=viewMatrix*vec4(p,1.);
          eye.xy+=position.xy*vec2(width,rise);
          float face=clamp(.34+.5*nearSun+.22*seed,.0,1.);
          veil=mix(vec3(.704,.46,.239),mix(vec3(1.16,.466,.133),
                   vec3(2.83,1.38,.64),face),mixAir);
          float visible=smoothstep(6.,24.,range)*(1.-smoothstep(340.,492.,range));
          volume=visible*(.014+.027*seed)*mix(.526,1.22+nearSun*.68,mixAir)
                  *smoothstep(.0,.097,f)*(1.-smoothstep(.343,1.,f))*(1.-rain);
        #else
          p.xz+=driftAt(phase.y)*(.68+.39*seed);
          p.y+=.28+f*(1.38+seed*1.62);
          vec4 eye=viewMatrix*vec4(p,1.);
          float r=(1.1+4.7*f)*(1.26+seed);
          eye.xy+=position.xy*vec2(1.29,.61)*r;
          float visible=smoothstep(3.,19.,-eye.z)*(1.-smoothstep(227.,525.,-eye.z));
          volume=visible*(.091+.19*seed)*smoothstep(.0,.3,f)*(1.-smoothstep(.28,1.,f));
          veil=vec3(.886,.683,.438);
        #endif
        gl_Position=projectionMatrix*eye;
        circle=position.xy;
        uvAir=vec2(seed*3.61+f*.035,-.126*f+seed*8.);
      }`,
    fragmentShader:`
      uniform sampler2D air;
      uniform float sun;
      varying vec2 circle,uvAir;
      varying float volume;
      varying vec3 veil;
      void main(){
        vec2 b=texture2D(air,uvAir+circle*.026).rg-.5;
        vec2 f=texture2D(air,uvAir*1.2+circle*.092+b*.018).rg-.5;
        vec2 c=circle+.27*b+.055*f;
        float w=max(0.,1.-dot(c,c));
        float a=w*w*max(.0,1.+b.x+.53*f.y)*(1.-smoothstep(.85,1.,length(circle)));
        #ifdef BASIN
          a*=smoothstep(-.63,-.154,circle.y);
          a*=.91+.34*texture2D(air,uvAir+circle*.193+f*.021).x;
        #endif
        gl_FragColor=vec4(veil*sun,a*volume);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const motes=new T.Mesh(g,dust);motes.frustumCulled=false;motes.name='Crosswind above the herd';root.add(motes);
  return {
    add(n,p,f,phase,age){centres.setXYZW(n,p.x,p.y,p.z,f);offsets.setXY(n,phase,age)},
    finish(n,light,t){
      g.instanceCount=n;motes.visible=n>0;centres.needsUpdate=offsets.needsUpdate=true;sun.value=light;
      if(n)windRun.update(t);
    }
  };
}

function shadeLayer(root,n){
  // A short rounded penumbra touching each animal even beyond the range
  // of the near directional shadow. The vertex height follows the slope.
  const geo=new T.PlaneGeometry(3.44,1.72);
  geo.rotateX(-PI/2);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    polygonOffset:true,polygonOffsetFactor:-2,
    vertexShader:`
      varying vec2 where;
      void main(){
        vec4 p=instanceMatrix*vec4(position,1.);
        p.y+=.058;
        gl_Position=projectionMatrix*viewMatrix*p;
        where=uv*2.-1.;
      }`,
    fragmentShader:`
      varying vec2 where;
      void main(){
        float q=max(0.,1.-dot(where,where));
        gl_FragColor=vec4(.026,.017,.013,.63*q*q);
      }`
  });
  const shade=new T.InstancedMesh(geo,material,n);
  shade.name='Herd contact';shade.frustumCulled=false;shade.instanceMatrix.setUsage(T.DynamicDrawUsage);
  root.add(shade);return shade;
}

function travellingRig(root,count,fine){
  const mesh=columnMesh(count,fine,'gate');
  const steps=new T.InstancedBufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
  mesh.geometry.setAttribute('motion',steps);
  mesh.name=fine?'Migration · lead animals':'Migration · far winding trails';
  if(!fine)mesh.layers.set(fineLayer);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;
  mesh.receiveShadow=fine;
  root.add(mesh);
  return {mesh,steps};
}

export function grasslandMigration(scene,seed,sky,regional=false){
  const here=patch(scene,seed,sky,regional,false);
  const valley=patch(scene,seed,sky,regional,true);
  return (camera,targets,height,conditions=null,clock=reserveTime())=>{
    here(camera,targets,height,conditions,clock);
    valley(camera,targets,height,conditions,clock);
  };
}

function patch(scene,seed,sky,regional,basin){
  const base=basin?(regional?fromGate(basinCentre.x,basinCentre.z):basinCentre):{x:0,z:0};
  const root=new T.Group();root.name=basin?'Migration basin':'West of the entrance road';root.visible=false;scene.add(root);
  let paths,far,near,marks,dust,terrain,hide;
  const turn=regional?entryAngle:0,cc=cos(turn),ss=sin(turn);
  const temp={},past={},o=new T.Object3D(),colour=new T.Color(),v=new T.Vector3();
  const pool=[],candidates=[],projected=new T.Vector3(),at=new T.Vector3(),choose=[];
  const below=new T.Matrix4().makeTranslation(0,-15000,0);
  const upper=regional?fromGate(755,-924):{x:755,z:-924};
  const ux=upper.x-base.x,uz=upper.z-base.z,den=ux*ux+uz*uz;
  function init(){
    paths=corridors(seed,basin);
    const bunch=paths.flatMap(p=>p.column);
    near=travellingRig(root,bunch.length,true);
    far=travellingRig(root,bunch.length,false);
    if(basin){
      near.mesh.castShadow=far.mesh.castShadow=true;
      far.mesh.receiveShadow=true;
    }
    marks=shadeLayer(root,bunch.length);
    dust=dustLayer(root,bunch.length,sky,basin);
    for(const a of bunch){
      const mark=new T.Object3D();
      mark.matrixAutoUpdate=false;mark.name='On the grassland';
      a.target={object:mark,species:a.kind,animal:a};
    }
  }
  function prepare(height){
    terrain=height;
    for(const r of paths){
      for(const p of r.samples){
        const q=regional?fromGate(p.x,p.z):p;
        p.y=height(q.x,q.z);
      }
    }
  }
  function place(r,a,t,p){
    positionInFile(r,a,t,p);
    if(!regional)return;
    const x=p.x;
    p.x=cc*x+ss*p.z;p.z=cc*p.z-ss*x;
  }
  function detail(t){
    for(const rig of pool)if(rig.owner&&!choose.includes(rig.owner)){
      rig.mesh.visible=false;rig.owner.rig=null;rig.owner=null;
    }
    for(const a of choose){
      let rig=a.rig||pool.find(s=>!s.owner);
      if(!rig){
        hide??=coat('Wildebeest');
        rig=mammal('Wildebeest',a.phase,hide);
        pool.push(rig);root.add(rig.mesh);
      }
      if(rig.owner!==a)rig.individual(a.phase);
      a.rig=rig;rig.owner=a;
      rig.mesh.visible=true;
      rig.mesh.castShadow=a.range<56;
      a.mesh.getMatrixAt(a.slot,o.matrix);
      o.matrix.decompose(rig.mesh.position,rig.mesh.quaternion,rig.mesh.scale);
      rig.pose(t,.074+.087*sin(a.phase+t*.81),1,a.step,.097*sin(a.phase+t*.47));
      a.mesh.setMatrixAt(a.slot,below);
    }
  }
  return (camera,targets,height,conditions=null,clock=reserveTime())=>{
    camera.getWorldPosition(at);
    const dx=at.x-base.x,dz=at.z-base.z;
    const u=basin?Math.min(1,Math.max(0,(dx*ux+dz*uz)/den)):0;
    const beyond=hypot(dx-u*ux,dz-u*uz);
    root.visible=!weather.green&&beyond<(basin?626:985);
    if(!root.visible)return;
    if(!paths)init();
    if(height!==terrain)prepare(height);
    let n=0,cloud=0,index=0;
    near.mesh.count=far.mesh.count=0;
    candidates.length=choose.length=0;
    const fx=camera.projectionMatrix.elements[0];
    const t=clock,zoom=camera.projectionMatrix.elements[5],damp=weather.rain||conditions?.wet;
    const light=(1-T.MathUtils.smoothstep(sky.night.value,.05,.73))*(conditions?.afterDark?.06:1-.62*(conditions?.evening||0));
    const padX=3*Math.sqrt(1+fx*fx),padY=3*Math.sqrt(1+zoom*zoom);
    const thin=basin?T.MathUtils.smoothstep(beyond,485,625):T.MathUtils.smoothstep(beyond,775,978);
    for(const r of paths)for(const a of r.column){
      index++;
      place(r,a,t,temp);
      const x=temp.x,z=temp.z;
      const d2=(x-at.x)**2+(z-at.z)**2;
      if(d2>589**2)continue;
      const d=Math.sqrt(d2);
      // Spend the fine mesh on a visible animal or its nearby reflection.
      // The other file still draws through the mirrors when we face away.
      v.set(x,temp.y+a.size*1.02,z).applyMatrix4(camera.matrixWorldInverse);
      const visible=v.z<-.1&&Math.abs(v.x)*camera.projectionMatrix.elements[0]<-v.z*1.07+5
        &&Math.abs(v.y)*zoom<-v.z*1.07+5;
      const fine=d<25||(visible&&d<32*zoom*a.size);
      // Only the distant, non-shadow-casting gate herd is exclusive
      // to the main view. Dust, contacts and binocular targets persist.
      const draw=fine||basin||visible||(Math.abs(v.x)*fx<-v.z+padX&&Math.abs(v.y)*zoom<-v.z+padY);
      const batch=fine?near:far;
      const i=batch.mesh.count;
      const angle=atan2(-temp.dz,temp.dx)+turn;
      const swaying=sin(a.phase+t*.71);
      const size=a.size*(1-.99*thin)*(1-.8*T.MathUtils.smoothstep(d,504,588));
      o.position.set(x,temp.y-.026,z);
      o.rotation.set(0,angle,Math.atan(temp.tilt),'YXZ');
      o.scale.setScalar(size);o.updateMatrix();
      if(draw){
        batch.mesh.count++;
        batch.mesh.setMatrixAt(i,o.matrix);
        batch.mesh.setColorAt(i,colour.setScalar(a.colour));
        batch.steps.setXYZ(i,temp.step%TAU,.085*swaying-.039,a.phase);
      }
      if(d<192)marks.setMatrixAt(n++,o.matrix);
      if(!damp&&d<492&&(basin||index%2===0)){
        const life=(basin?9.25:6.35)+a.colour*3.7;
        const age=(t+a.phase*37.3)%life;
        place(r,a,t-age,past);
        dust.add(cloud++,past,age/life,a.phase/TAU,age);
      }
      if(d>146)continue;
      a.range=d;
      const marker=a.target.object;
      marker.position.set(x,temp.y+size*1.02,z);
      marker.matrix.makeScale(size,size,size).setPosition(marker.position);
      marker.matrixWorld.copy(marker.matrix);
      targets.push(a.target);
      if(!visible)continue;
      if(v.z>-.23||-zoom/v.z<.068&&!chosenForFocus(a.target))continue;
      projected.copy(v).applyMatrix4(camera.projectionMatrix);
      if(Math.abs(projected.x)>1.31||Math.abs(projected.y)>1.31)continue;
      a.mesh=batch.mesh;a.slot=i;a.step=temp.step;
      a.priority=chosenForFocus(a.target)?-100:(.13+projected.x**2+projected.y**2)*d*(a.rig?.73:1);
      candidates.push(a);
    }
    candidates.sort((a,b)=>a.priority-b.priority);
    for(let j=0;j<Math.min(6,candidates.length);j++)choose.push(candidates[j]);
    detail(t);
    for(const {mesh,steps} of [near,far]){
      mesh.visible=mesh.count>0;
      if(mesh.count){
        mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;steps.needsUpdate=true;
      }
    }
    marks.count=n;marks.instanceMatrix.needsUpdate=true;marks.visible=n>0;
    dust.finish(cloud,light*(1-thin),t);
  };
}
