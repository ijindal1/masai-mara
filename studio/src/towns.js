// Individual building outlines, no addresses or identifying building tags.
// The facades, roofing, colour and height are invented. Keep the market
// clear of permanent buildings and the moving vehicle on the real road.
import * as T from 'three';
import {streetSurfaces,roadsideShop} from './shopfronts.js';
import settlements from './settlements.json' with {type:'json'};
const V=(...q)=>new T.Vector3(...q);
const {min,max,hypot,abs,cos,sin}=Math;
const plaster=[0xa88058,0xf4e2c0,0xce966c,0xbca790,0xc48859,0xabbeaf,0xd8cab5,0xffefbf];
const paint=[0x3f6f63,0x3f79a2,0xc25035,0x794335,0xe0a832,0x6f927a,0x8e5526];
const roof=[0x9c8267,0x9f462f,0x9a9486,0xb1ada5,0x968671,0xc45241,0xacb3af,0x8c999e];
export function district(root,ctx,station,origin,materials,workshop){
  if(!ctx.free||!settlements[station.id])return false;
  const district=new T.Group();
  district.position.copy(origin);district.name=station.name+' · Streets';
  root.add(district);
  streetSurfaces(materials);
  const build=workshop(district,materials,4201);
  const {quad,tri,tone,contact,beam,finish}=build;
  const sn=sin(station.angle),cs=cos(station.angle);
  const height=(x,z)=>ctx.height(x+origin.x,z+origin.z)-origin.y;
  for(const [id,coordinates] of settlements[station.id]){
    let points=coordinates.map(([x,z])=>[x-origin.x,z-origin.z]);
    const cx=points.reduce((n,p)=>n+p[0],0)/points.length,cz=points.reduce((n,p)=>n+p[1],0)/points.length;
    const x=cx+origin.x,z=cz+origin.z;
    const r=hypot(cx,cz),right=cx*cs-cz*sn,ahead=-cx*sn-cz*cs;
    if(right>2&&right<20&&ahead>-10&&ahead<28)continue;
    const track=ctx.nearest(x,z);
    if(r>292||track.d<4.3)continue;
    const water=ctx.water?.(x,z);
    if(water&&water.d<water.width+3)continue;
    const axis=points.map(([u,v],i)=>{
      const [a,b]=points[(i+1)%points.length];return [a-u,b-v,hypot(a-u,b-v)];
    }).sort((a,b)=>b[2]-a[2])[0];
    if(axis[2]<1.42)continue;
    const c=axis[0]/axis[2],s=axis[1]/axis[2];
    if(points.reduce((k,[x,z],i)=>k+x*points[(i+1)%points.length][1]-z*points[(i+1)%points.length][0],0)<0)points.reverse();
    const heights=points.map(p=>height(...p));
    const low=min(...heights)-.39,ground=max(...heights)+.22;
    const floors=id%13===0?2:1;
    const top=ground+(2.32+.095*(id%7))*floors;
    const face=plaster[id%plaster.length],trim=paint[(id>>3)%paint.length],roofing=roof[(id>>1)%roof.length];
    const radius=max(...points.map(([x,z])=>hypot(cx-x,cz-z)));
    const slope=(id%2===0?.122:-.116)*Math.min(1,5.64/radius);
    const local=track.d<34||r<64;
    const frontage=local&&radius>2&&id%5!==0?points.reduce((best,[u,v],i)=>{
      const [a,b]=points[(i+1)%points.length],l=hypot(a-u,b-v);
      if(l<3.9)return best;
      const cosine=((b-v)*(track.x-x)-(a-u)*(track.z-z))/(l*track.d);
      const score=cosine+.018*min(l,12);
      return score>best.score?{score,i}:best;
    },{score:.66,i:-1}).i:-1;
    const cap=(x,z)=>top+max(0,.45+((x-cx)*s-(z-cz)*c)*slope);
    const cornice=points.map(([x,z])=>[cx+(x-cx)*(1+.32/radius),cz+(z-cz)*(1+.32/radius)]);
    const tris=T.ShapeUtils.triangulateShape(cornice.map(([x,z])=>new T.Vector2(x,-z)),[]);
    const surface=i=>V(cornice[i][0],cap(...cornice[i])+.085,cornice[i][1]);
    for(const [i,j,k] of tris)tri('iron',tone(roofing,.86),surface(i),surface(j),surface(k));
    contact(cx,cz,radius*1.31,radius*1.1,.48,height(cx,cz)+.042);
    for(let i=0;i<points.length;i++){
      const j=(i+1)%points.length,[u,v]=points[i],[a,b]=points[j];
      const len=hypot(a-u,b-v);
      if(len<.033)continue;
      const ex=(a-u)/len,ez=(b-v)/len;
      const p=(m,y,o=0)=>V(u+ex*m+ez*o,y,v+ez*m-ex*o);
      const panel=(mat,color,x1,x2,y1,y2,offset)=>quad(mat,color,p(x1,y1,offset),p(x1,y2,offset),p(x2,y2,offset),p(x2,y1,offset),x2-x1,y2-y1);
      const shop=i===frontage;
      const wall=tone(face,shop?.76:.92),h1=cap(u,v),h2=cap(a,b);
      quad('plaster',wall,p(len,low),p(0,low),p(0,h1),p(len,h2),len,top-low+.49);
      if(len>1.47){
        quad('wood',tone(trim,.68),p(0,h1-.19,.021),p(0,h1,.021),p(len,h2,.021),p(len,h2-.19,.021),.19,len);
        quad('plaster',tone(wall,.64),p(0,h1-.36,.014),p(0,h1-.18,.014),p(len,h2-.18,.014),p(len,h2-.36,.014),.18,len);
      }
      const start=surface(i),end=surface(j);
      quad('iron',roofing,start.clone().add(V(0,-.168,0)),start,end,end.clone().add(V(0,-.168,0)));
      if(len<1.7)continue;
      if(shop)roadsideShop(build,p,ground,len,trim,id);
      panel('stone',0x694d40,0,len,low,ground+.15,.012);
      panel('cloth',trim,0,len,ground+.14,ground+.26,.022);
      if(len>2.35){
        const n=max(1,Math.floor(len/(local?2.95:4.02)));
        for(let f=0;f<floors;f++)for(let k=0;k<n;k++){
          const m=(k+.5)*len/n,y=ground+(top-ground)*f/floors;
          const door=f===0&&(shop?k===Math.floor(n/2):k===0&&i%2===0);
          const half=door?(shop?.73:.51):.65;
          const bottom=door?y:y+.98;
          panel('wood',trim,m-half-.071,m+half+.071,bottom-.067,y+2.17,.052);
          panel('plain',door?0x271c1a:0x243236,m-half,m+half,bottom,y+2.085,.059);
          if(local&&!door){
            panel('plain',tone(0x536564,.72+.32*Math.sin(id+k)),m-half+.05,m+half-.05,y+1.47,y+2.014,.061);
            panel('stone',0xbda58a,m-half-.11,m+half+.11,bottom-.122,bottom-.008,.116);
          }
          if(local&&door){
            panel('tin',tone(trim,.66),m-half,m-half+.43,bottom,y+2.077,.068);
            panel('wood',0xbda58a,m-half+.375,m-half+.421,bottom,y+2.077,.071);
            panel('wood',0x48352b,m-half,m+half,y+2.047,y+2.091,.078);
          }
          if(local&&!door){
            for(let j=-2;j<=2;j++)panel('iron',trim,m+j*.18,m+j*.18+.022,bottom,y+2.11,.064);
            panel('wood',0xe6d3ac,m-half,m+half,y+1.65,y+1.71,.072);
            if(id%4===1)panel('wood',trim,m-.025,m+.025,bottom,y+2.11,.076);
          }
        }
      }
    }
  }
  finish();return true;
}
