import {Vector3} from 'three';
const {ceil,cos,sin,atan2,max,min,PI}=Math;
const unit=(a,len,y)=>new Vector3(cos(a)*len,y,sin(a)*len);

// Pick out the growth on each side of a fork. Preserve the actual ends
// of every bough, including live attachment points for feeding shoots.
export function timber(h,random,limb,fan){
  const branches=[];
  function form(path,radii,sides,base,tip){
    const line=[path[0]],radius=[radii[0]];
    for(let k=1;k<path.length;k++){
      const a=path[k-1],b=path[k];
      const d=a.distanceTo(b);
      const yaw=atan2(b.z-a.z,b.x-a.x);
      const n=min(5,ceil(d/(.081*h)));
      // The first bend is frequently down and away from the older wood.
      // Short growth years leave much smaller changes in lean and girth.
      const side=random(-1,1),height=random(-.758,.612);
      for(let i=1;i<n;i++){
        const f=i/n,span=sin(f*PI)*min(.036*h,d*.137);
        const u=yaw+1.57+random(-.54,.54);
        const p=a.clone().lerp(b,f).add(unit(u,span*(side+random(-.58,.58)),span*(height+random(-.47,.513))));
        line.push(p);
        radius.push((radii[k-1]+(radii[k]-radii[k-1])*f)*random(.884,1.141));
      }
      line.push(b);
      radius.push(radii[k]);
    }
    limb(line,radius,max(6,sides),base,tip);
    if(line.length>3)branches.push({line,radius,base,tip});
  }
  function fray(){
    for(const {line,radius,base,tip} of branches){
      const n=line.length,high=base>.07;
      const count=high?4:6;
      for(let i=0;i<count;i++){
        const k=1+Math.floor(random(0,n-2));
        const a=line[k],b=line[k+1];
        const yaw=atan2(b.z-a.z,b.x-a.x)+(i%2?1:-1)*random(.62,1.81);
        const start=base+(tip-base)*k/(n-1);
        const reach=h*random(.052,.186)*(high?.84:.91);
        const stem=min(.0076*h,radius[k]*random(.23,.49));
        const stunted=!high&&random()<.54;
        const run=reach*(stunted?.55:1);
        const elbow=a.clone().add(unit(yaw-.31,run*.314,run*random(-.28,.239)));
        const fork=elbow.clone().add(unit(yaw+.21,run*.422,run*random(-.14,.36)));
        const last=fork.clone().add(unit(yaw-.34,run*.278,run*random(-.27,.49)));
        limb([a,elbow,fork,last],[stem,stem*.774,stem*.522,stem*(stunted?.432:.116)],4,start,start+.178);
        const splits=stunted?1:3;
        for(let j=0;j<splits;j++){
          const u=yaw+2.4*j+random(-.36,.36),p=j===1?elbow:fork;
          const q=p.clone().add(unit(u,run*random(.217,.638),run*random(-.209,.516)));
          const t=q.clone().add(unit(u+.63,run*.227,run*random(.015,.223)));
          limb([p,q,t],[stem*.367,stem*.185,.00097*h],3,start+.094,start+.266);
          if(stunted||random()<(high?.264:.59))continue;
          const L=h*random(.042,.083);
          const shade=.618+random(.027,.462);
          fan(t,u,L,L*.79,random(-.19,1.26),shade,start+.27);
          fan(q,u+1.84,L*.87,L*.71,random(-.47,1.16),shade*.94,start+.243);
        }
      }
    }
  }
  return {form,fray};
}
