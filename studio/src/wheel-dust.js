import * as T from 'three';
import {onEstate,campEdge} from './forecourt.js';
import {driftField,windTravel} from './wind-field.js';

const {clamp,smoothstep}=T.MathUtils;
const {sin,cos,hypot,abs}=Math;
const capacity=376,life=4.4;
// The plume belongs to the air, not to the jeep. Emit by wheel travel,
// retain each contact in world space and let the breeze carry it away.
export function wheelDust(root,local=false){
  const g=new T.InstancedBufferGeometry();
  g.setIndex([0,1,2,0,2,3]);
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  const birth=new T.InstancedBufferAttribute(new Float32Array(capacity*4).fill(-18),4).setUsage(T.DynamicDrawUsage);
  const spin=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
  g.setAttribute('wheelAt',birth);g.setAttribute('exhaust',spin);g.instanceCount=0;
  const clock={value:0},dust={value:1},light={value:1},windRun=windTravel();
  const mat=new T.ShaderMaterial({
    uniforms:{clock,dust,light,windRun},transparent:true,depthWrite:false,
    vertexShader:driftField+`
      uniform float clock,dust;
      attribute vec4 wheelAt,exhaust;
      varying vec2 q;varying float mass,turn;
      void main(){
        float age=clock-wheelAt.w;
        float r=exhaust.z;
        float f=age*(.24+r*.13);
        if(f<0.||f>1.||dust<.001){gl_Position=vec4(2.,2.,2.,1.);mass=0.;return;}
        turn=r*23.+age*.68;
        float width=.14+(.58+.58*r)*sqrt(f)+f*(.94+exhaust.w);
        vec2 drift=exhaust.xy*(1.-exp(-2.6*age))+driftAt(age)*(.55+.42*r);
        vec3 p=wheelAt.xyz+vec3(drift.x,(.43+1.13*r)*sqrt(f)+f*.92*exhaust.w,drift.y);
        vec4 v=modelViewMatrix*vec4(p,1.);
        // Fade the last wisps as the observer moves through a wake.
        float weight=smoothstep(.06,1.86,-v.z)*(1.-smoothstep(81.,213.,-v.z));
        mass=weight*dust*exhaust.w*(1.-f)*(1.-f)*smoothstep(.001,.042,f)*.352;
        q=position.xy;v.xy+=q*vec2(1.31,1.)*width;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying vec2 q;varying float mass,turn;
      uniform float light;
      void main(){
        float d=dot(q,q);
        if(d>1.)discard;
        float ripple=sin(q.x*8.+q.y*4.+turn)*sin(q.y*10.+turn);
        float air=sin(q.x*15.-q.y*5.+2.3*turn)*cos(q.y*17.2+turn*.5);
        float f=clamp(1.-d+d*(.21*ripple+.13*air),0.,1.);
        vec3 rgb=vec3(.674,.454,.269)*(.925+.062*ripple+.049*air)*light;
        gl_FragColor=vec4(rgb,mass*f*f*(.78+.13*air+.095*ripple));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const cloud=new T.Mesh(g,mat);
  cloud.name='Wheel dust';cloud.frustumCulled=false;cloud.visible=false;root.add(cloud);
  const memory=new WeakMap();
  let random=7831,cursor=0,last=-111;
  const roll=()=>((random=Math.imul(1664525,random)+1013904223|0)>>>0)/4294967296;
  function begin(t,day){
    if(t<clock.value){g.instanceCount=0;last=-100;cursor=0}
    clock.value=t;
    dust.value=day?.dust??1;
    light.value=day?.afterDark?.056:1-(day?.evening??0)*.48;
    if(dust.value===0){last=-111;g.instanceCount=0;cursor=0}
  }
  function follow(id,p,velocity){
    const t=clock.value,prev=memory.get(id);
    const {x,y,z,angle:a,grade=0}=p;
    const travel=prev?hypot(prev.x-x,prev.z-z):0;
    const residual=prev?.residual??0;
    const it=prev??{};if(!prev)memory.set(id,it);
    const duration=t-it.t;
    const amount=smoothstep(abs(velocity),.35,10.5);
    const dirt=local?p.s>21&&p.s<2495:x*x+z*z>24**2&&(!onEstate(x,z)||campEdge(x,z)>2);
    const period=.36+.09*(1-amount);
    if(dirt&&dust.value>0&&prev&&duration>0&&duration<.42&&travel>0&&travel<5&&amount>.001){
      const reverse=velocity<0?-1:1,c=cos(a),s=sin(a);
      const power=.13+.88*Math.sqrt(amount);
      for(let d=period-residual;d<=travel;d+=period){
        const f=d/travel;
        const u=it.x+(x-it.x)*f+1.77*s*reverse;
        const v=it.z+(z-it.z)*f+1.77*c*reverse;
        for(const sign of [-1,1]){
          const k=sign*(.762+.18*roll()),push=sign*(.34+.75*roll())*power,lift=roll();
          birth.setXYZW(cursor,u+c*k,y+.085-1.68*grade*reverse,v-s*k,t-duration*(1-f));
          spin.setXYZW(cursor,c*push+s*.13,s* -push+c*.13,lift,power*(.67+.48*roll()));
          cursor=(cursor+1)%capacity;g.instanceCount=Math.min(g.instanceCount+1,capacity);last=t;
        }
      }
      it.residual=(travel+residual)%period;
    }else if(duration>0)it.residual=0;
    it.x=x;it.z=z;it.t=t;
  }
  let initial=true;
  function finish(){
    // The first frame has an empty particle buffer. Prepare the material
    // then, before the first wheel reaches loose gravel.
    cloud.visible=initial||last+life>clock.value&&dust.value>0;
    if(cloud.visible)windRun.update(clock.value);
    initial=false;
    if(last===clock.value){spin.needsUpdate=true;birth.needsUpdate=true}
  }
  return {begin,follow,finish};
}
