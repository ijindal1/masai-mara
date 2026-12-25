import {MathUtils} from 'three';
const {cos,sin,min,max,ceil,floor,hypot}=Math;
const clamp=(v,a,b)=>max(a,min(b,v));
const cell=80,id=(a,b)=>a*100000+b;

// Surveyed plan positions are identical between open drives. Share the
// immutable segment index, keeping all level queries local to this driver.
let freeShape;
export function waterPlan(ctx){
  const known=ctx.free&&freeShape&&freeShape.first===ctx.rivers[0]&&freeShape.length===ctx.rivers.length;
  const bins=known?freeShape.bins:new Map(),chunks=known?freeShape.chunks:new Map();
  function ingest(line,width,seasonal=false,pan=false){
    if(!line||line.length<2)return;
    const pts=[];
    let length=0;
    for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1],[u,v]=line[i],d=hypot(u-x,v-z);
      if(d<.01)continue;
      const n=ceil(d/18);
      for(let k=0;k<n;k++)pts.push({x:x+(u-x)*k/n,z:z+(v-z)*k/n,t:length+k*d/n});
      length+=d;
    }
    if(!pts.length)return;
    pts.push({x:line.at(-1)[0],z:line.at(-1)[1],t:length});
    for(let i=0;i<pts.length;i++){
      const p=pts[i],a=pts[max(i-1,0)],b=pts[min(i+1,pts.length-1)];
      const len=hypot(b.x-a.x,b.z-a.z)||1;
      p.ax=(b.z-a.z)/len;p.az=(a.x-b.x)/len;
      const factor=seasonal?Math.sqrt(max(0,1-(p.t*2/length-1)**2)):1;
      p.w=width*factor*(1+.082*sin(p.t*.109)+.116*cos(p.t*.037));
      const bed=ctx.bank?.(p.x,p.z);
      if(bed)p.w+=(bed.width-p.w)*bed.k;
      if(i===0)continue;
      const seg={a,b:p,pan};
      const column=floor((p.x+a.x)/2/cell),row=floor((p.z+a.z)/2/cell),key=id(column,row);
      if(!chunks.has(key))chunks.set(key,[]);
      chunks.get(key).push(seg);
      for(let q=column-1;q<=column+1;q++)for(let r=row-1;r<=row+1;r++){
        const k=id(q,r);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(seg);
      }
    }
  }
  function level(x,z){
    const q=ctx.nearest(x,z,0);
    const h=ctx.height(x,z,q)+.54-.79*(1-MathUtils.smoothstep(q.d,2.94,5.42));
    const bed=ctx.bank?.(x,z);
    return bed?h+bed.k*(bed.level-h):h;
  }
  function wet(x,z,withLevel=true){
    const rows=bins.get(id(floor(x/cell),floor(z/cell)));
    if(!rows)return null;
    let nearest=null,minD=80;
    for(const {a,b,pan} of rows){
      const dx=b.x-a.x,dz=b.z-a.z;
      const k=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1);
      const u=a.x+k*dx,v=a.z+k*dz,d=hypot(x-u,z-v);
      if(d>=minD)continue;
      minD=d;nearest={x:u,z:v,d,pan,width:a.w+k*(b.w-a.w)};
    }
    if(nearest&&withLevel)nearest.y=nearest.pan?ctx.marsh.level:level(nearest.x,nearest.z);
    return nearest;
  }

  if(!known){
    for(const line of ctx.rivers||[])ingest(line,9.2);
    // An oxbow or seasonal pool at a wildlife stop is an artistic placement.
    // Keep it away from the track and never substitute it for a mapped river.
    // Use one bank on both the guided trail and the open map. Settlement
    // stops exclude habitats in free drive, so anchor it to the track itself.
    // This shallow pan is scenery, independent of the mapped river network.
    if(ctx.marsh)ingest(ctx.marsh.rim,12.56,true,true);
    for(const spot of ctx.stops){
      if(spot.id==='wild2'||!['marsh','river'].includes(spot.type))continue;
      const p=ctx.along(spot.s),w=wet(p.x,p.z,false);
      if(w&&w.d<43)continue;
      const oxbow=[];
      for(let i=-9;i<=9;i++){
        const u=i*6,lateral=26+.006*u*u+1.97*sin(i*.7);
        oxbow.push([p.x+lateral*cos(p.angle)-u*sin(p.angle),p.z-lateral*sin(p.angle)-u*cos(p.angle)]);
      }
      ingest(oxbow,11.7,true);
    }
    if(ctx.free)freeShape={first:ctx.rivers[0],length:ctx.rivers.length,bins,chunks};
  }
  return {chunks,cell,id,wet,level};
}
