// Rough posts retain a taper and the slight bow of the original trunk.
// UVs follow the grain and the wood at a joint is protected from bleaching.
import {Vector3} from 'three';

export function hewnLogs({quad,tri,tone},seed){
  const {ceil,sin,cos,PI,min,max,abs}=Math;
  const next=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  return (a,b,r,c=0x966541,taper=.95)=>{
    const z=b.clone().sub(a),length=z.length();
    z.normalize();
    const t=z.clone().cross(abs(z.x)<.91?new Vector3(1,0,0):new Vector3(0,0,1)).normalize();
    const n=z.clone().cross(t).normalize();
    const step=ceil(min(28,max(3,length/.315))),sides=r>.105?15:11;
    const ph=next()*7,skew=next()*3,du=next(),dv=next(),kink=next()-.5;
    const width=2*PI*r/sides;
    const along=dv+length*.43;
    let prev;
    for(let i=0;i<=step;i++){
      const f=i/step;
      const m=a.clone().lerp(b,f).addScaledVector(n,sin(f*PI)*r*(.106*sin(ph+5*f)+kink*.34))
        .addScaledVector(t,sin(f*PI)*r*.156*sin(skew+f*6));
      const u=du+.018*sin(ph+f*6);
      const v=dv+f*length*.43;
      const ring=[];
      for(let j=0;j<sides;j++){
        const angle=j*PI*2/sides;
        const flute=1+.041*sin(3*angle+ph+f*.86)+.044*cos(5*angle+.76*ph-f*1.6)
          +.027*sin(7*angle+skew+f*4.51)+.035*(next()-.5);
        const radius=r*(1-(1-taper)*f)*flute;
        const site=m.clone().addScaledVector(n,radius*sin(angle)).addScaledVector(t,radius*cos(angle))
          .addScaledVector(z,(next()-.5)*.033);
        ring.push(site);
      }
      for(let j=0;j<sides;j++){
        const k=(j+1)%sides;
        if(i){
          const dry=1-.25*max(0,1-min(i-.45,step+.45-i)*length/step/.51);
          const exposure=.883+.15*sin(12*j+ph+f*4)+.147*next();
          quad('wood',tone(c,dry*exposure),prev[j],prev[k],ring[k],ring[j],width,(along-dv)/step,u+j*width,v-(along-dv)/step);
        }
        if(!i)tri('wood',tone(c,.69),m,ring[k],ring[j],r,r);
        if(i===step)tri('wood',tone(c,j===2?.32:.771),m,ring[j],ring[k],r,r);
      }
      prev=ring;
    }
  };
}

