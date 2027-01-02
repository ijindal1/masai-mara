// Sew the pockets and strap to the shirt in its bind pose. Sample depth
// and bone weights together, so a turning shoulder carries both along.
import * as T from 'three';
const {cos,sin,PI,abs,min,max}=Math;
const {smoothstep,lerp}=T.MathUtils;
const cache=new Map();

export function shirtSurface(outfit,origin){
  const {position:p,skinIndex:index,skinWeight:weight}=outfit.attributes,faces=outfit.index.array;
  const verts=Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i).sub(origin).multiplyScalar(1000));
  const rows=new Map();
  for(let i=0;i<faces.length;i+=3){
    const a=verts[faces[i]],b=verts[faces[i+1]],c=verts[faces[i+2]];
    if(max(a.z,b.z,c.z)<-3||min(a.x,b.x,c.x)>139||max(a.x,b.x,c.x)<-139)continue;
    const x=b.x-a.x,y=b.y-a.y,u=c.x-a.x,v=c.y-a.y,d=x*v-y*u;
    if(abs(d)<.0001)continue;
    const record={a,b,c,i,x,y,u,v,d};
    const start=max(-17,Math.floor(min(a.y,b.y,c.y)/10)),end=min(31,Math.floor(max(a.y,b.y,c.y)/10));
    for(let j=start;j<=end;j++){
      if(!rows.has(j))rows.set(j,[]);
      rows.get(j).push(record);
    }
  }
  function surface(x,y){
    let best=-Infinity,blend;
    for(const t of rows.get(Math.floor(y/10))??[]){
      const {a,b,c,i}=t;
      const k=((x-a.x)*t.v-(y-a.y)*t.u)/t.d,l=((y-a.y)*t.x-(x-a.x)*t.y)/t.d;
      if(k<-.0001||l<-.0001||k+l>1.0001)continue;
      const z=a.z+(b.z-a.z)*k+(c.z-a.z)*l;
      if(z>best){best=z;blend=[i,1-k-l,k,l]}
    }
    if(!blend)throw Error('No surface on field shirt at '+[x,y]);
    const [i,...bary]=blend,w=new Map();
    for(let j=0;j<3;j++){
      const vertex=faces[i+j];
      for(let m=0;m<4;m++){
        const k=index.getComponent(vertex,m);
        w.set(k,(w.get(k)||0)+weight.getComponent(vertex,m)*bary[j]);
      }
    }
    const top=[...w.entries()].sort((a,b)=>b[1]-a[1]).slice(0,4);
    while(top.length<4)top.push([0,0]);
    const sum=top.reduce((s,[,v])=>s+v,0);
    return {z:best,b:top.map(([b])=>b),w:top.map(([,v])=>v/sum)};
  }
  return surface;
}

function fit(outfit,origin,shade,driver,lodge){
  const surface=shirtSurface(outfit,origin);
  const pos=[],tint=[],bones=[],weights=[],indices=[];
  const cloth=new T.Color(shade),button=new T.Color(0x61462d),strap=new T.Color(0x493523);
  function sheet(cols,rows,paint){
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const [x,y,offset,c,intensity,lift=-Infinity]=paint(i/cols,j/rows);
      const {z,b,w}=surface(x,y);
      pos.push(origin.x+x*.001,origin.y+y*.001,origin.z+max(z+offset,lift)*.001);
      tint.push(c.r*intensity,c.g*intensity,c.b*intensity);
      bones.push(...b);weights.push(...w);
      const k=pos.length/3-1;
      if(i&&j)indices.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
    }
  }
  function fastener(x,y,r,depth){
    sheet(16,5,(u,v)=>{
      const a=u*2*PI,rad=r*[0,.45,.77,1,1,.98][Math.round(v*5)];
      return [x+rad*cos(a),y-rad*sin(a),depth+[2.1,1.8,2.8,2.6,.3,0][Math.round(v*5)],button,v>.6?.45:.94+.17*cos(7*a)];
    });
  }
  function seam(x,w){return abs(x-w)<.041?1.13:abs(x-w)<.074?.72:1}
  if(lodge){
    // Narrow button stand under an open collar. The edges and the two
    // rows of stitching follow the same curve as the linen underneath.
    const tape=cloth.clone().multiplyScalar(.82);
    sheet(12,74,(u,v)=>{
      const edge=lerp(-116,141,v);
      return [(u-.5)*24,edge,1.67+.95*sin(PI*u),cloth,(.869+.087*sin(5.32*v)*sin(u*6))*seam(u,.083)*seam(u,.917)];
    });
    for(let j=0;j<5;j++)fastener(-1,129-j*55,5.1,3.3);
    for(const s of [-1,1]){
      sheet(4,40,(u,v)=>{
        const x=s*(10.8+v*(11.6+6.8*v)+2.18*u);
        return [x,133+113*v,2.3+.57*sin(PI*u),tape,.8+.27*sin(PI*u)+.14*cos(v*107)];
      });
    }
  }else{
    // Placket, stitched panel, softly pointed flap and horn buttons.
    sheet(10,42,(u,v)=>[(u-.5)*26,-141+357*v,1.37+.63*sin(PI*u),cloth,.96*seam(u,.12)*seam(u,.88)]);
    for(let j=0;j<6;j++)fastener(0,203-j*62,5.6,3.3);
    for(const s of [-1,1]){
      sheet(20,20,(u,v)=>{
        const fold=.37*cos(2*PI*u)+.35*sin(14*u+2*v);
        const bottom=58+12*abs(2*u-1)**6;
        const pleat=1-smoothstep(abs(u-.5),.078,.13);
        return [s*79+(u-.5)*88,lerp(bottom,168,v),
          1.51+sin(PI*v)*(2.4+fold)+pleat*1.4,cloth,
          (.96+fold*.086+pleat*.054)*seam(u,.05)*seam(u,.95)*seam(v,.05)*smoothstep(v,.0,.047)];
      });
      sheet(20,9,(u,v)=>{
        const bottom=136+11.2*abs(2*u-1);
        return [s*79+(u-.5)*91,lerp(bottom,171,v),4.9+1.26*sin(PI*v)+2.73*(1-v),
          cloth,(.93+.084*sin(u*8))*seam(u,.05)*seam(u,.95)*seam(v,.1)*(v===0?.59:1)];
      });
      fastener(s*79,151,5.4,8.4);
      if(driver){
        // The lower end hangs free, ending at the binocular hinge.
        sheet(8,60,(u,v)=>{
          const x=s*(46+50*sin(v*PI*.69))+13.6*(u-.5);
          const y=7+273*v;
          const lift=190-95*v-80*smoothstep(v,.65,1);
          return [x,y,13+1.04*sin(u*PI),strap,
            (.73+.19*cos(25*u)+.07*sin(191*v))*seam(u,.125)*seam(u,.875),lift];
        });
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  g.setAttribute('skinIndex',new T.Uint8BufferAttribute(bones,4));
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

const fabric=new T.MeshStandardMaterial({vertexColors:true,roughness:.88,side:T.DoubleSide});
export function fieldShirt(actor,shirt,dye){
  const {kind,group,rest}=actor;
  const strap=kind==='driver'&&!actor.inCabin&&!actor.extra;
  const key=kind+':'+dye+':'+strap;
  if(!cache.has(key))cache.set(key,fit(shirt.geometry,rest.spine_03,dye,strap,kind==='desk'));
  const patch=new T.SkinnedMesh(cache.get(key),fabric);
  patch.name=kind+(kind==='desk'?' · placket':' · pockets');patch.castShadow=patch.receiveShadow=true;
  patch.boundingSphere=shirt.boundingSphere;
  group.add(patch);patch.bind(shirt.skeleton,shirt.bindMatrix);
}

// Sample the fitted cloth under a woven name strip. Both sides of the
// label follow the right chest as the collar and shoulder turn.
export function nameTape(actor,name){
  const shirt=actor.group.getObjectByName(actor.kind+' · outfit');
  if(!shirt||!name)return;
  const origin=actor.rest.spine_03;
  const surface=shirtSurface(shirt.geometry,origin);
  const ix=[],uv=[],p=[],bones=[],weights=[];
  const cols=18,rows=7;
  const front=actor.kind==='desk'||actor.kind==='steward';
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,v=j/rows;
    const x=77+74*(u-.5);
    const y=(front?161:168)+(front?27:24)*(v-.5);
    const {z,b,w}=surface(x,y);
    const k=p.length/3;
    p.push(origin.x+x*.001,origin.y+y*.001,origin.z+.001*(z+2.71+.7*sin(PI*u)*sin(PI*v)));
    bones.push(...b);weights.push(...w);uv.push(u,v);
    if(j&&i)ix.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('skinIndex',new T.Uint8BufferAttribute(bones,4));
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  g.setIndex(ix);g.computeVertexNormals();
  const cloth=document.createElement('canvas');cloth.width=384;cloth.height=128;
  const c=cloth.getContext('2d');
  c.fillStyle='#635346';c.fillRect(0,0,384,128);
  c.fillStyle='#e6cf9e';c.fillRect(5,5,374,118);
  c.strokeStyle='#875a37';c.lineWidth=3;c.setLineDash([6,4]);c.strokeRect(12,12,360,104);
  c.fillStyle='#332820';c.font='bold 72px sans-serif';c.textAlign='center';
  c.fillText(name.toUpperCase(),192,89,321);
  const map=new T.CanvasTexture(cloth);map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  const tag=new T.SkinnedMesh(g,new T.MeshStandardMaterial({map,roughness:.87,polygonOffset:true,polygonOffsetFactor:-1}));
  tag.name=name+' · name tape';
  tag.receiveShadow=true;tag.boundingSphere=shirt.boundingSphere;
  actor.group.add(tag);tag.bind(shirt.skeleton,shirt.bindMatrix);
}
