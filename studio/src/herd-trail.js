// Choose a walkable curve through boulders and trunks for a family.
// Once decided, its centre and its feet use the same distance table.
// No part of the calculation depends on the view or the frame step.
const {hypot,ceil,sqrt,sin,cos,abs,min,max,PI,floor,atan2}=Math;

function landscape(cell,a,b,spread){
  const n=max(1,ceil(hypot(b.x-a.x,b.z-a.z)/22)),seen=new Set(),pieces=[];
  for(let j=0;j<=n;j++){
    const x=a.x+(b.x-a.x)*j/n,z=a.z+(b.z-a.z)*j/n;
    for(let u=floor((x-spread)/48);u<=floor((x+spread)/48);u++)
      for(let v=floor((z-spread)/48);v<=floor((z+spread)/48);v++){
        const key=u*100000+v;
        if(seen.has(key))continue;
        seen.add(key);
        for(const q of cell(u,v).solid)pieces.push(q);
      }
  }
  return pieces;
}

// The final patch also has to leave room to turn before the next walk.
// Pick the same point on arrival and departure, whatever the bearing.
function spaceAt(a,m,stones){
  const x=a.x+m.x,z=a.z+m.z;
  const clear=(px,pz)=>{
    for(const q of stones){
      const r=q.r+2.08*m.size+.213;
      if((q.x-px)**2+(q.z-pz)**2<r*r)return false;
    }
    return true;
  };
  if(clear(x,z))return {x,z};
  const near=stones.filter(q=>abs(q.x-x)<19&&abs(q.z-z)<19);
  stones=near;
  for(let k=1;k<=52;k++){
    const radius=k*.258;
    for(let i=0;i<48;i++){
      const u=2*PI*i/48+m.phase,px=x+radius*cos(u),pz=z+radius*sin(u);
      if(clear(px,pz))return {x:px,z:pz};
    }
  }
  return {x,z};
}

// Find a low-cost route through the usable gaps. Keep a little extra
// clearance when choosing a side, since a real body rounds the corner.
function corridor(centres,spacing,obstacles,scale){
  const n=centres.length-1;
  const half=23,width=half*2+1,step=.594;
  const start=new Float64Array(width);
  const cost=new Float64Array(width);
  const parents=new Uint8Array(width*n);
  const cross=new Float32Array(width);
  const left=step/spacing;
  start.fill(Infinity);start[half]=0;
  let old=start,next=cost;
  for(let i=1;i<n;i++){
    cross.fill(0);
    const x=i*spacing;
    for(const q of obstacles){
      const dx=x-q.x,r=q.r+.9*scale;
      if(abs(dx)>r)continue;
      const ry=sqrt(r*r-dx*dx),off=q.z-centres[i];
      const low=max(0,ceil((off-ry)/step)+half),high=min(width-1,floor((off+ry)/step)+half);
      for(let j=low;j<=high;j++){
        const dz=(j-half)*step-off;
        const penetration=r-sqrt(dx*dx+dz*dz);
        cross[j]+=17*penetration**2+270*max(0,penetration-.73*scale)**2;
      }
    }
    for(let j=0;j<width;j++){
      let low=Infinity,pick=j;
      const from=max(j-3,0),to=min(j+3,width-1);
      for(let k=from;k<=to;k++){
        const slope=(j-k)*left;
        const expense=old[k]+slope*slope*8.61;
        if(expense<low){low=expense;pick=k}
      }
      const offset=(j-half)*step;
      next[j]=low+.087*offset*offset+cross[j];
      parents[i*width+j]=pick;
    }
    const tmp=next;next=old;old=tmp;
  }
  let j=half;
  for(let k=0;k<width;k++)if(old[k]+16*(k-half)**2<old[j]+16*(j-half)**2)j=k;
  for(let i=n-1;i>0;i--){
    centres[i]+=(j-half)*step;
    j=parents[i*width+j];
  }
  // Diffuse the changes in direction before making a smooth spline.
  // Obstacles push on the whole arc, not separately on each footstep.
  const work=new Float64Array(n+1);
  for(let round=0;round<22;round++){
    for(let i=1;i<n;i++){
      const dz=centres[i-1]+centres[i+1]-2*centres[i];
      work[i]=.256*dz;
    }
    for(const q of obstacles){
      const r=q.r+.25*scale;
      const low=max(1,ceil((q.x-r)/spacing)),high=min(n-1,floor((q.x+r)/spacing));
      for(let i=low;i<=high;i++){
        const dx=i*spacing-q.x,dz=centres[i]-q.z;
        const miss=sqrt(max(0,r*r-dx*dx))-abs(dz);
        if(miss>0){
          const shift=(dz>=0?1:-1)*min(.19,.42*miss);
          work[i]+=shift;work[i-1]+=.71*shift;work[i+1]+=.71*shift;
        }
      }
    }
    for(let i=1;i<n;i++)centres[i]+=work[i];
  }
}

function pathTable(centres,spacing,scale){
  const count=centres.length-1,divisions=6,n=count*divisions;
  const table=new Float64Array((n+1)*5);
  let length=0;
  for(let i=0;i<=n;i++){
    const k=min(count-1,floor(i/divisions)),t=i/divisions-k;
    const a=centres[k],b=centres[k+1];
    const m=k?.5*(b-centres[k-1]):b-a;
    const l=k+1<count?.5*(centres[k+2]-a):b-a;
    const u=3*(b-a)-2*m-l,v=l+m-2*(b-a);
    const x=spacing*(k+t),z=a+t*(m+t*(u+t*v));
    const slope=m+2*t*u+3*t*t*v,d=hypot(spacing,slope);
    const c=spacing/d,s=-slope/d,j=5*i;
    if(i){
      const distance=hypot(x-table[j-5],z-table[j-4]);
      const angle=abs(atan2(s*table[j-3]-c*table[j-2],c*table[j-3]+s*table[j-2]));
      length+=distance+.84*max(0,scale*angle-.107*distance);
    }
    table[j]=x;table[j+1]=z;table[j+2]=c;table[j+3]=s;table[j+4]=length;
  }
  return {table,n,length};
}

export function followTrail(trail,f){
  const {n,table,length,x,z,c,s}=trail;
  if(!n)return {x,z,c,s};
  const at=length*f;
  let low=0,high=n;
  while(high-low>1){
    const mid=(high+low)>>1;
    if(table[mid*5+4]<at)low=mid;else high=mid;
  }
  const j=low*5,t=(at-table[j+4])/(table[j+9]-table[j+4]);
  const u=table[j]+t*(table[j+5]-table[j]);
  const v=table[j+1]+t*(table[j+6]-table[j+1]);
  const a=table[j+2]+t*(table[j+7]-table[j+2]);
  const b=table[j+3]+t*(table[j+8]-table[j+3]);
  const inv=1/hypot(a,b);
  return {x:x+c*u+s*v,z:z-s*u+c*v,c:(a*c-b*s)*inv,s:(b*c+a*s)*inv};
}

function route(cell,m,leg,motion){
  const pieces=landscape(cell,leg.from,leg.to,34+abs(motion.bend)+hypot(m.x,m.z));
  const a=spaceAt(leg.from,m,pieces),b=spaceAt(leg.to,m,pieces);
  const len=hypot(b.x-a.x,b.z-a.z);
  const cover=m.i===0?pieces:undefined;
  if(len<.001)return {...a,c:cos(m.angle),s:sin(m.angle),n:0,length:0,cover};
  const c=(b.x-a.x)/len,s=(a.z-b.z)/len;
  const obs=[];
  let adjust=false;
  const bow=f=>(motion.pace?.inward?.(f)??0)+4*f*(1-f)*motion.bend+.34*sin(PI*f)*sin(leg.axis-m.angle);
  for(const piece of pieces){
    const dx=piece.x-a.x,dz=piece.z-a.z;
    const x=dx*c-dz*s,z=dx*s+dz*c,r=piece.r+1.155*m.size+.279;
    if(x<-r-2||x>len+r+2)continue;
    const lateral=abs(z-bow(max(0,min(1,x/len))));
    if(lateral>r+15)continue;
    if(lateral<r+1.37)adjust=true;
    obs.push({x,z,r});
  }
  const n=max(5,ceil(len/1.145)),spacing=len/n;
  const centres=Float64Array.from({length:n+1},(_,i)=>bow(i/n));
  if(adjust)corridor(centres,spacing,obs,m.size);
  return {...a,c,s,cover,...pathTable(centres,spacing,m.size)};
}

export function elephantTrails(cell){
  const found=new WeakMap();
  return (m,l,p,a,b)=>{
    let group=found.get(l);
    if(!group){group=new Map();found.set(l,group)}
    let trail=group.get(m);
    if(!trail){trail=route(cell,m,l,p.motion);group.set(m,trail)}
    for(const u of [a,p,b]){
      u.motion.trail=trail;
      const v=followTrail(trail,u.motion.f);
      u.x=v.x;u.z=v.z;
    }
  };
}
