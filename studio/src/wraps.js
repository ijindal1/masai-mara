import * as T from 'three';
import {attach,panel,textile} from './textiles.js';
import {shoulder} from './shoulder.js';
import {belt,waist,waistHeight} from './belt.js';

const {sin,cos,PI,max,min,abs,atan2}=Math,{lerp,clamp,smoothstep}=T.MathUtils;
const leg=()=>({hip:new T.Vector3(),knee:new T.Vector3(),ankle:new T.Vector3()});
function measure(o,q,side){
  const b=o.bones,u=b['thigh'+side].quaternion,shin=b['calf'+side];
  q.hip.copy(o.rest['thigh'+side]);
  q.knee.copy(shin.position).applyQuaternion(u).add(q.hip);
  q.ankle.copy(b['foot'+side].position).applyQuaternion(shin.quaternion).applyQuaternion(u).add(q.knee);
}
function section(q,y){
  const a=y>q.knee.y?q.hip:q.knee,b=y>q.knee.y?q.knee:q.ankle;
  const t=clamp((y-a.y)/min(-.01,b.y-a.y),0,1);
  q.x=lerp(a.x,b.x,t);q.z=lerp(a.z,b.z,t);
}

// Drive the cloth from the skeleton in the pelvis frame. The waist is
// sewn down, the knees push the folds apart and only the hem is free to
// lag a turn. Keep the simulation independent of the display frame rate.
function lower(o){
  const maker=o.kind==='maker',top=waistHeight(maker),length=maker?.83:.534;
  const cols=o.extra?52:112,rows=o.extra?16:maker?36:28,g=panel(cols,rows);
  const {position:p,color,uv}=g.attributes;
  p.setUsage(T.DynamicDrawUsage);
  const skirt=attach(o.bones.pelvis,g,textile(o.extra?'dusk':maker?'flower':'garnet'),maker?'Printed skirt':'Belted wrap');
  skirt.position.copy(o.rest.pelvis).negate();
  g.boundingSphere=new T.Sphere(new T.Vector3(0,top-length*.5,.15),.81);
  const right=leg(),left=leg(),hinge=o.rest.spine_01,raised=new T.Vector3();
  // Precompute pleats, the overlapping free edge and the bias of the hem.
  const rings=[];
  for(let j=0;j<=rows;j++){
    const v=j/rows,line=[];
    for(let i=0;i<=cols;i++){
      const u=i/cols,k=j*(cols+1)+i;
      const a=-.95+(2*PI+.54)*u+(maker?.19:.31)*v+.038*sin(v*7);
      const x=sin(a),z=cos(a),s=sin(a*3.1-.9*v);
      const f=10*a+1.07*s+.48*sin(5*a-4*v)-1.27*v;
      const fold=.74*sin(f)+.251*sin(a*16+3*v)+.13*cos(2*f+.21)+.15*cos(7*a+4*v);
      const overlap=smoothstep(u,.921,1);
      const hem=(maker?.013:.023)*sin(a*2+.2)+.008*s+.009*fold-.021*overlap;
      const light=(.826+.233*fold+.041*cos(a*9+v*3))*(i===cols?.52:1)*(j===rows?.65:1);
      color.setXYZ(k,light,light,light);
      uv.setXY(k,(maker?4.04:4.12)*u+.063*v, v*(maker?2.28:1.5)+.082*hem+.017*fold);
      line.push({k,x,z,v,fold,overlap,hem,f,side:clamp(.5+.86*x,0,1),start:waist(maker,x,z)});
    }
    rings.push(line);
  }
  let lag=0,velocity=0,bias=0,prev;
  o.drape=(t,dt,walk,step,sit)=>{
    measure(o,left,'_l');measure(o,right,'_r');
    const yaw=o.group.rotation.y,turn=yaw-(prev??yaw);prev=yaw;
    const tug=clamp(atan2(sin(turn),cos(turn)),-.15,.15);
    for(let time=min(.16,dt);time>0;time-=.012){
      const h=min(.012,time);
      velocity+=((step-lag)*109-velocity*13)*h;
      lag+=velocity*h;
      bias=clamp(bias*Math.exp(-h*8)-tug*h/dt,-.36,.36);
    }
    const ripple=lag-step;
    const air=(.003+.005*walk)*sin(3.69*t+o.seed);
    for(const line of rings){
      const v=line[0].v,y0=top-v*length;
      section(left,y0);section(right,y0);
      const hip=smoothstep(v,0,maker?.21:.34),below=smoothstep(v,.19,.84);
      const legRoom=maker?.09:.092;
      const rx=lerp(maker?.144:.174,max((left.x-right.x)*.5+legRoom,
        (maker?.206:.211)+.016*v),hip)+(maker?.039:.017)*v*v;
      const rz=lerp(maker?.104:.146,maker?.148:.157,hip)+.018*v;
      const binding=maker?1-smoothstep(v,0,.183):0;
      const pull=(left.z-right.z)*hip;
      // A long skirt spans the whole step. Keep one rounded section
      // around both shins so the print doesn't fan out between the feet.
      const stretch=smoothstep(v,.16,.84)*abs(pull);
      const half=rz+abs(pull)*.49-.093*stretch;
      const middle=lerp(.021,.012+(right.z+left.z)*.5,hip);
      for(const point of line){
        const {x,z,side,start,fold,overlap,k,hem,f}=point;
        const flutter=(air+.013*ripple*x)*v*v;
        const depth=hip*((.008+.012*v)*fold+.017*overlap+
          v*(.004*sin(f*.67+t*2.14)+.007*sin(f+lag)));
        const lateral=.5*(right.x+left.x)*below+v*v*bias*.051;
        const centre=middle+.136*x*pull;
        let px=lateral+x*(rx+depth-.106*stretch)*(.998+.09*hip*z*z);
        let py=start-v*length+v*v*(hem+.027*abs(pull)+.167*stretch*z*z+flutter);
        let pz=centre+z*(half+depth)*(1+.18*hip*x*x)+flutter;
        if(sit>0){
          // Turn the front panel over the lap. The back gathers under the
          // thighs before coming down behind the calves on the long skirt.
          const kneeY=lerp(right.knee.y,left.knee.y,side);
          const kneeZ=lerp(right.knee.z,left.knee.z,side);
          const ankleZ=lerp(right.ankle.z,left.ankle.z,side);
          const crest=maker?.554:.932;
          const back=max(0,-z),front=max(0,z);
          const lap=clamp((v/crest-back*.31)/(1-.31*back),0,1);
          const tuck=smoothstep(v,0,crest*.415);
          const down=smoothstep(v/crest,.704,1);
          const over=clamp((v-crest)/(1-crest),0,1);
          const thickness=depth*.64+.124;
          const rowX=x*(lerp(maker?.144:.174,maker?.237:.251,tuck)+.74*depth+.026*over)*(1+.14*tuck*z*z);
          const level=lerp(o.rest.thigh_l.y,kneeY,lap)+z*thickness-.007;
          const edge=lerp(level,kneeY-.082*back-.046-.014*front,down);
          const rowY=lerp(start,edge,tuck)-(maker?.328:.038)*over+v*hem*.6;
          const halfWidth=lerp(maker?.104:.146,.147+depth,tuck);
          const ease=lap+front*.142*sin(PI*lap);
          const rowZ=lerp(.02,kneeZ-.006,ease)+z*halfWidth*(1+.18*tuck*x*x)+(ankleZ-kneeZ)*.78*over;
          px=lerp(px,rowX,sit);py=lerp(py,rowY,sit);
          pz=lerp(pz,rowZ,sit);
        }
        // Follow the blouse at the binding. Fade out the lean above the hips.
        if(binding){
          raised.set(px,py,pz).sub(hinge).applyQuaternion(o.bones.spine_01.quaternion).add(hinge);
          px=lerp(px,raised.x,binding);py=lerp(py,raised.y,binding);pz=lerp(pz,raised.z,binding);
        }
        p.setXYZ(k,px,py,pz);
      }
    }
    p.needsUpdate=true;g.computeVertexNormals();
  };
}
// A second walker on the Talek footpath. Fold the scarf back from the
// hairline in two layers and finish it with a knot behind the left ear.
function kerchief(head){
  const n=64,rows=22,cloth=panel(n,rows);
  const {position,color,uv}=cloth.attributes;
  for(let j=0;j<=rows;j++)for(let i=0;i<=n;i++){
    const k=j*(n+1)+i,a=2*PI*i/n,v=j/rows;
    const roll=sin(23*v+1.9*cos(a-.18)+.56*sin(a*3));
    const r=cos(v*PI*.5)*(.104+.006*roll+.0018*cos(a*7+v*5));
    const base=.044+.028*cos(a)+.012*sin(a);
    const y=lerp(base,.18,sin(v*1.53))+.002*cos(9*a+13*v);
    position.setXYZ(k,r*sin(a)+.013*v,y,.008+r*cos(a)*1.077-.019*v);
    uv.setXY(k,i/n*2.8,v*.79+.08*cos(a));
    const tint=.81+.19*roll;
    color.setXYZ(k,tint,tint,tint);
  }
  cloth.computeVertexNormals();
  attach(head,cloth,textile('dusk'),'Headscarf');
  const knot=new T.TorusKnotGeometry(.029,.015,64,7,2,3);
  const tint=new Float32Array(knot.attributes.position.count*3).fill(.82);
  knot.setAttribute('color',new T.BufferAttribute(tint,3));
  const m=attach(head,knot,textile('dusk'),'Knot');
  m.position.set(.057,.059,-.082);m.rotation.x=.54;
}
export function dress(o){
  if(o.extra&&o.kind==='maker')kerchief(o.bones.head);
  if(o.kind==='naturalist'||o.kind==='driver'&&!o.extra)shoulder(o);
  if(o.wrapped){belt(o);lower(o)}
}
