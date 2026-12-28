// Family members keep their own feet. A dependent follows the *pace* of
// one adult, with enough freedom to stop at something and run the gap down.
// All quantities derive from the leg and time, including behind the viewer.
const {min,max,hypot,cos,sin,abs}=Math;
const smooth=(a,b,x)=>{
  const f=min(1,max(0,(x-a)/(b-a)));
  return f*f*(3-2*f);
};
const distance=(a,b)=>hypot(b.x-a.x,b.z-a.z);
export function besideAdults(members){
  if(members[0].kind!=='Elephant')return;
  const adults=members.filter(m=>!m.young);
  for(const m of members){
    if(!m.young)continue;
    // Keep the distribution of family sizes and the original RNG stream.
    const guardian=adults.reduce((a,b)=>distance(b,m)<distance(a,m)?b:a);
    const age=.5+.5*cos(m.phase+.2*m.i);
    m.size*=.708+.282*age;
    const start=distance(m,guardian);
    const gap=max(3.57,guardian.size*2.4+m.size*2.74+.27)+.37*age;
    const nx=(m.x-guardian.x)/start,nz=(m.z-guardian.z)/start;
    for(let d=gap;d<=start;d+=.21){
      const q={x:guardian.x+nx*d,z:guardian.z+nz*d};
      if(members.some(p=>p!==m&&p!==guardian&&distance(q,p)<2.32*(m.size+p.size)))continue;
      Object.assign(m,q);break;
    }
    m.withAdult={dx:m.x-guardian.x,dz:m.z-guardian.z,phase:guardian.phase,size:guardian.size};
    m.delay=guardian.delay;
    m.pace=guardian.pace;
    m.angle=guardian.angle+.53*sin(m.phase*2.35);
  }
}

export function besideFlank(l,m,f){
  if(!m.withAdult||f<=0||f>=1||l.len<10)return f;
  const {dx,dz,phase,size}=m.withAdult,c=cos(l.axis),s=sin(l.axis);
  const gap=dx*c-dz*s,off=abs(dx*s+dz*c);
  const room=smooth(.964*(size+m.size),1.22*(size+m.size),off);
  // A small calf coming up alongside can draw level, but one directly
  // behind a larger animal stays clear of its hind feet.
  const approach=min(2.91,max(0,abs(gap)-(1-room)*(2.11*size+2.37*m.size+.28)-.27));
  const travelled=f*l.len;
  // During the hurry, save the final few metres of catching up for
  // when the adult shortens its stride again.
  const first=(l.hurry?9.5:4.3)+1.37*sin(m.phase*2.63+phase);
  const length=(l.hurry?20.6:9.83)+2.61*cos(m.phase*3.);
  const envelope=smooth(first,first+length,travelled)*(1-smooth(l.len-14,l.len-1,travelled));
  const settle=.87+.117*cos(.27*travelled+m.phase);
  const attend=smooth(1.4,4.8,travelled)*(1-smooth(5.14,11,travelled));
  const lag=.68*attend*(1-smooth(.47,.68,m.size))*(1-smooth(l.len-6,l.len,travelled));
  const delta=(approach*envelope*settle-lag)*smooth(10,29,l.len);
  return f-(gap<0?-1:1)*delta/l.len;
}
