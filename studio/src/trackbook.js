// The trail belongs to this visitor in this browser. No GPS or device data.
// Metres east and south from Sekenani. Keep different modes and discontinuous
// transfers separate even when the two legs happen to be very close together.
export const trailKey='engine-off.traces.1';
export const travelModes=['jeep','foot','flight'];
const speeds={jeep:15,foot:6,flight:9},maxPoints=3200;
const point=(x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&x>=-73000&&x<=16000&&z>=-41000&&z<=35000;
const round=x=>Math.round(x*10)/10;
export function readBook(store){
  const book={legs:[],totals:{jeep:0,foot:0,flight:0}};
  try{
    const data=JSON.parse(store.getItem(trailKey));
    if(!data||!Array.isArray(data.legs))return book;
    for(const mode of travelModes){
      const v=data.totals?.[mode];
      if(Number.isFinite(v)&&v>=0&&v<1e9)book.totals[mode]=v;
    }
    let count=0;
    for(const row of data.legs.slice(-126)){
      if(!row||!travelModes.includes(row.mode)||!Array.isArray(row.line)||!row.line.length)continue;
      if(row.line.length>maxPoints||row.line.some(p=>!Array.isArray(p)||!point(p[0],p[1])))continue;
      if((count+=row.line.length)>maxPoints)break;
      book.legs.push({mode:row.mode,line:row.line.map(([x,z])=>[x,z])});
    }
  }catch{}
  return book;
}
export function traceBook(store){
  const book=readBook(store);
  let last,leg,next=0,dirty=false;
  function cut(){last=leg=null}
  function limit(){
    const legs=book.legs;
    while(legs.length>126)legs.shift();
    let count=legs.reduce((n,row)=>n+row.line.length,0);
    if(count<=maxPoints)return;
    // Retain both endpoints even on a very long, continuous drive.
    for(const row of legs){
      if(count<maxPoints*.76)return;
      const n=row.line.length;
      if(n<5)continue;
      row.line=row.line.filter((p,i)=>i%2===0||i===n-1);
      count-=n-row.line.length;
    }
  }
  function flush(t=Infinity){
    if(t<next||!dirty)return;
    if(Number.isFinite(t))next=t+5;
    try{store.setItem(trailKey,JSON.stringify(book));dirty=false}catch{}
  }
  function step(mode,p,dt){
    if(!p||!travelModes.includes(mode)||!point(p.x,p.z)){cut();return}
    const {x,z}=p;
    const d=last?Math.hypot(x-last.x,z-last.z):0;
    if(!last||leg.mode!==mode||d>.16+speeds[mode]*Math.max(0,Math.min(.3,dt))){
      leg={mode,line:[[round(x),round(z)]]};
      book.legs.push(leg);last={x,z};
      dirty=true;limit();return;
    }
    if(d<.00001)return;
    book.totals[mode]+=d;dirty=true;
    last.x=x;last.z=z;
    const line=leg.line;
    const n=line.length;
    const [u,v]=line[n-1],length=Math.hypot(u-x,v-z);
    if(length<.085)return;
    const at=[round(x),round(z)];
    if(n>=2){
      const [a,b]=line[n-2];
      const dx=x-a,dz=z-b,span=Math.hypot(dx,dz);
      const side=Math.abs((u-a)*dz-(v-b)*dx)/Math.max(.0001,span);
      // Remove nearly collinear samples but preserve forks and U-turns.
      const direct=(x-u)*(u-a)+(z-v)*(v-b);
      if(span<(mode==='foot'?4:28)&&side<.22&&direct>=0){line[n-1]=at;return}
    }
    line.push(at);limit();
  }
  return {book,cut,step,flush};
}

export function frameTrail(legs,width,height,minimum=620){
  if(!legs.length)return null;
  let lo=Infinity,hi=-lo,top=lo,base=hi;
  for(const {line} of legs)for(const [x,z] of line){
    lo=Math.min(lo,x);hi=Math.max(hi,x);top=Math.min(top,z);base=Math.max(base,z);
  }
  return {x:(lo+hi)/2,z:(top+base)/2,k:Math.min(width/Math.max(minimum,hi-lo),height/Math.max(minimum,base-top))};
}
export const inks={jeep:'#763053',foot:'#1d6351',flight:'#32588b'};
export function traceInk(c,legs,X,Y,scale=1){
  c.save();c.lineCap=c.lineJoin='round';
  for(const {line,mode} of legs){
    c.beginPath();
    for(const [x,z] of line)c.lineTo(X(x),Y(z));
    c.strokeStyle='#fff6de';c.lineWidth=6*scale;c.stroke();
    c.strokeStyle=inks[mode];c.lineWidth=3.4*scale;
    if(mode==='flight')c.setLineDash([6*scale,5*scale]);
    c.stroke();c.setLineDash([]);
    for(const [x,z] of [line[0],line.at(-1)]){
      c.beginPath();c.arc(X(x),Y(z),4.3*scale,0,Math.PI*2);
      c.lineWidth=1.7*scale;c.fillStyle=inks[mode];c.fill();
      c.strokeStyle='#fff7e0';c.stroke();
    }
  }
  c.restore();
}
export function trailSummary(book){
  const v=book.totals,dist=m=>m<995?Math.round(m)+' m':(m/1000).toFixed(1)+' km';
  return [v.jeep>.5&&dist(v.jeep)+' by jeep',v.foot>.5&&dist(v.foot)+' on foot',v.flight>.5&&dist(v.flight)+' aloft'].filter(Boolean).join('   ·   ')||'Your starting point';
}
