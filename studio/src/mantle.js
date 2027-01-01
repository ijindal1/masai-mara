// A single deforming skin for a chest, neck and four legs. Each muscle is
// an elliptical loft with its original joint weights. Sample their soft
// union once in the bind pose, then let the ordinary GPU skeleton carry it.
// Face, eyes, hair, digits and other small movable details keep their meshes.
// All animals of a given build reuse the same topology and weights.
import {loadWeights} from './animal-skin.js';
const {cos,sin,max,min,abs,sqrt,floor,ceil}=Math;
const unit=t=>min(1,max(0,t));
const ease=t=>(t=unit(t),t*t*(3-2*t));
const gauss=t=>Math.exp(-t*t);
const cache=new Map();

export const generatedMantles=()=>cache.entries();

// The offline measurement tool can hold topology, poses and thresholds
// fixed and change only the weight solver. Select this before any rigs exist.
let control=false;
export function useFivePassControl(){
  if(cache.size)throw Error('Select the weight solver before constructing animals');
  control=true;
}

// Attach a fitted loft to the existing Form. Use the exact rings and
// blended joint weights the animator assigned, including subsequent edits.
export function muscle(m,key,rows,bone,part,colour,angle=0,n=14,sub=2,base=null){
  const v=m.pos.length/3,start=m.indices.length;
  m.sweep(rows,bone,part,colour,angle,n,sub,base);
  const c=cos(angle),s=sin(angle);
  const points=[];
  // Endpoints of a diameter give the centre in the XY plane.
  for(let i=v;i<m.pos.length/3;i+=n){
    const u=i*3,w=(i+floor(n/2))*3;
    const h=max(.001,((m.pos[u]-m.pos[w])*(-s)+(m.pos[u+1]-m.pos[w+1])*c)/(1-cos(2*Math.PI*floor(n/2)/n)));
    const x=m.pos[u]+s*h,y=m.pos[u+1]-c*h;
    const j=Math.round(n/4);
    points.push({t:x*c+y*s,b:-x*s+y*c,z:m.pos[u+2],h,
      w:max(.001,(m.pos[u+3*j+2]-m.pos[u+2])/sin(Math.PI*2*j/n)),v:i});
  }
  // Adjacent rings may coincide at the tip of a loft.
  for(let i=1;i<points.length;i++)points[i].t=max(points[i].t,points[i-1].t+.00001);
  (m.muscles??=[]).push({key,part,c,s,points,v,end:m.pos.length/3,start,last:m.indices.length,slot:bone.slot});
}

// Interpolate radius and centre on a plane through a waypoint of the loft.
function section(a,x,y,o,margin=0){
  const p=a.points;
  let t=x*a.c+y*a.s;
  let l=0,r=p.length-1;
  if(t<p[l].t-margin||t>p[r].t+margin)return false;
  if(margin)t=min(p[r].t,max(p[l].t,t));
  while(l+1<r){const j=(l+r)>>1;if(t>p[j].t)l=j;else r=j}
  const A=p[l],B=p[r],f=(t-A.t)/(B.t-A.t),g=1-f;
  const by=-x*a.s+y*a.c-A.b*g-B.b*f;
  const h=A.h*g+B.h*f,w=A.w*g+B.w*f;
  o.dy=by/h;
  o.yy=o.dy*o.dy;o.ww=1/(w*w);
  o.width=w;o.h=h;o.z=A.z*g+B.z*f;
  o.va=A.v;o.vb=B.v;o.f=f;
  o.scale=min(w,h);
  return true;
}
function distance(o,z){
  const dz=z-o.z;
  return (sqrt(o.yy+dz*dz*o.ww)-1)*o.scale;
}
const union=(a,b,r)=>{
  const g=max(0,r-abs(a-b));
  return min(a,b)-g*g*.25/r;
};

// Each component is rasterized over only the part of the volume it
// occupies. Slices in Z share a single ellipse and an axial interpolation.
function volume(parts,step,radius){
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,zw=0;
  for(const {points,c,s} of parts)for(const p of points){
    const x=p.t*c-p.b*s,y=p.t*s+p.b*c;
    x0=min(x0,x-p.h*abs(s));x1=max(x1,x+p.h*abs(s));
    y0=min(y0,y-p.h*abs(c));y1=max(y1,y+p.h*abs(c));zw=max(zw,abs(p.z)+p.w);
  }
  const border=step*2+radius*.5;
  x0-=border;y0-=border;
  const nx=ceil((x1+border-x0)/step)+1,ny=ceil((y1+border-y0)/step)+1,nz=ceil((zw+border)/step)*2+1;
  const z0=-(nz-1)*.5*step,nxy=nx*ny;
  const field=new Float32Array(nxy*nz).fill(step*3);
  const s={};
  for(let i=0;i<parts.length;i++){
    const a=parts[i],k=a.soft;
    for(let iy=0;iy<ny;iy++)for(let ix=0;ix<nx;ix++){
      if(!section(a,x0+ix*step,y0+iy*step,s))continue;
      if((abs(s.dy)-1)*s.scale>k+step*2)continue;
      const span=s.width*(1+(k+step*1.55)/s.scale);
      const lo=max(0,floor((s.z-span-z0)/step)),hi=min(nz-1,ceil((s.z+span-z0)/step));
      for(let z=lo,j=ix+iy*nx+lo*nxy;z<=hi;z++,j+=nxy){
        const d=distance(s,z0+step*z);
        field[j]=i?union(field[j],d,k):d;
      }
    }
  }
  return {field,x0,y0,z0,nx,ny,nz,nxy,step};
}

// Dual surface nets. Place one vertex at the mean of the contour
// crossings of each mixed cell. Connect its neighbours across each
// crossing edge, using the sign to preserve orientation.
function extract({field,x0,y0,z0,nx,ny,nz,nxy,step}){
  const indices=[],coords=[];
  const verts=new Int32Array(field.length).fill(-1);
  const stride=[1,nx,nxy];
  const cube=[0,1,nx,nx+1,nxy,nxy+1,nxy+nx,nxy+nx+1];
  const edges=[];
  for(let i=0;i<8;i++)for(let d=0;d<3;d++)if(!(i&(1<<d)))edges.push([cube[i],stride[d],i&1,i>>1&1,i>>2,d]);
  for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=0,p=y*nx+z*nxy;x<nx-1;x++,p++){
    const inside=field[p]<0;
    let diff=false;
    for(let j=1;j<8;j++)if((field[p+cube[j]]<0)!==inside){diff=true;break}
    if(!diff)continue;
    let X=0,Y=0,Z=0,N=0;
    for(const [i,k,dx,dy,dz,axis] of edges){
      const a=field[p+i],b=field[p+i+k];
      if((a<0)===(b<0))continue;
      const t=a/(a-b);
      X+=dx+(axis===0?t:0);Y+=dy+(axis===1?t:0);Z+=dz+(axis===2?t:0);N++;
    }
    const v=verts[p]=coords.length/3;
    coords.push(x0+step*(x+X/N),y0+step*(y+Y/N),z0+step*(z+Z/N));
    for(let d=0;d<3;d++)if((field[p+stride[d]]<0)!==inside){
      const a=stride[(d+1)%3],b=stride[(d+2)%3];
      const i=verts[p-a],j=verts[p-a-b],k=verts[p-b];
      if(min(i,j,k)<0)throw Error('Missing skin neighbour');
      if(inside)indices.push(v,i,j,v,j,k);
      else indices.push(v,k,j,v,j,i);
    }
  }
  // A small, volume-preserving relaxation evens the triangulation along
  // the flanks and withers. Keep narrow pasterns and ears at full size.
  const pos=new Float32Array(coords),buffer=new Float32Array(pos.length);
  const counts=new Uint8Array(pos.length/3);
  for(const v of indices)counts[v]++;
  for(const k of [.46,.39,-.34]){
    buffer.fill(0);
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
      for(let j=0;j<3;j++){
        buffer[a+j]+=pos[b+j];buffer[b+j]+=pos[c+j];buffer[c+j]+=pos[a+j];
      }
    }
    for(let j=0;j<pos.length;j++)pos[j]+=k*(buffer[j]/max(1,counts[floor(j/3)])-pos[j]);
  }
  return {indices,pos};
}


// Physical grid spacing and blend width in model metres. The grid only
// needs to resolve anatomical contours. Fine coat detail lives on the skin.
const fitting={
  Zebra:[.030,.126,1.06,.12],Wildebeest:[.029,.121,1.02,.109],
  Giraffe:[.029,.186,2.15,.195],Elephant:[.052,.214,2,.336],Hippo:[.035,.204,.89,.178],
  Crocodile:[.0126,.064,.34,.071],
  Lion:[.023,.094,.736,.074],Leopard:[.023,.094,.736,.074]
};

function bind(m,name,key){
  const parts=m.muscles,[step,k,level,depth]=fitting[name];
  const long=name==='Giraffe',w=name==='Wildebeest',cat=name==='Lion'||name==='Leopard';
  for(const part of parts)part.soft=part.part===2?k*.54:part.part===1&&!cat?k*1.18:k;
  const {indices,pos}=extract(volume(parts,step,k));
  const n=pos.length/3,weights=new Float32Array(n*4),joints=new Uint16Array(n*4);
  const partsAt=new Float32Array(n),occlusion=new Float32Array(n);
  const scratch=parts.map(()=>({})),mass=new Float32Array(m.bones.length);
  for(let i=0;i<n;i++){
    const j=i*3,x=pos[j],y=pos[j+1],z=pos[j+2];
    mass.fill(0);
    let sum=0,ao=0,leg=0,face=0;
    for(let q=0;q<parts.length;q++){
      const a=parts[q],s=scratch[q];
      // The extracted cap can lie a fraction of a cell past the last
      // loft slice. Bind it to the sole instead of the root joint.
      if(!section(a,x,y,s,a.s<-.7?step:0))continue;
      const d=distance(s,z)/a.soft;
      // Weight the exposed muscle most heavily. Keep some of its neighbour
      // at the join so the coat stretches across the shoulder on a stride.
      const gain=ease(.88-d*.91)**2;
      if(gain<.00001)continue;
      sum+=gain;
      const flank=abs(z-s.z)/s.width;
      ao+=gain*(.853+.146*a.c*max(-1,min(1,s.dy))-.086*(a.s<-.7&&flank>.3&&z*(z-s.z)<0?1:0));
      // A wildebeest carries its muzzle almost vertically. The loft
      // angle alone cannot distinguish the skull from a limb.
      if(a.s<-.7&&!(w&&a.part===2))leg+=gain;
      else if(a.part===2)face+=gain;
      for(let h=0;h<4;h++){
        const ia=4*s.va+h,ib=4*s.vb+h;
        mass[m.joints[ia]]+=gain*m.weights[ia]*(1-s.f);
        mass[m.joints[ib]]+=gain*m.weights[ib]*s.f;
      }
    }
    if(sum===0){mass[0]=sum=1;ao=.82}
    leg/=sum;face/=sum;ao/=sum;
    const skin=cat||name==='Elephant'||name==='Hippo'||name==='Crocodile';
    // For ungulates the markings are continuous across the body. The
    // face has its own marked region, independent from the neck.
    partsAt[i]=cat?leg+face*2:skin?leg:face*2;
    ao*=.67+.33*ease(y/(level*.52));
    ao*=1-.096*ease((level-y)/depth)*(1-ease(abs(z)/(depth*2.5)));
    if(!skin){
      // A pair of fine hollows behind the scapula, a raised line of
      // muscle above the foreleg, a shallow flank and a gluteal fold.
      const u=x/(long?1.49:1),v=(y-level)/(long?1.56:1);
      const ribs=gauss((u-.048)*3.58)*gauss((v-.037)*5.5);
      const blade=gauss((u-.37+.31*v)*12.6)*gauss((v-.028)*3.7);
      const rear=gauss((u+.583-.33*v)*10.9)*gauss((v+.071)*4.1);
      const waist=gauss((u+.329)*9.7)*gauss((v-.026)*7.2);
      const fold=gauss((u-.245+.25*v)*23.5)*gauss((v+.02)*4.6);
      const muscle=blade*.046+rear*.051-waist*.041-fold*.023+.009*ribs*sin(56*u+v*22+v*v*41);
      pos[j+2]*=1+muscle*(1-leg*.7);
      ao*=1+muscle*.83-.09*fold-.06*waist;
      if(w)pos[j+1]-=.025*ease((-.34-x)/.57)*ease((y-.76)/.43);
    }
    if(cat){
      const v=y-.734,u=abs(z);
      const side=ease((u-.049)/.12);
      const blade=gauss((x-.408+.23*v-.62*v*v)*9.76)*gauss((v+.026)*3.84);
      const groove=gauss((x-.263+.273*v+.47*v*v)*20)*gauss((v-.01)*5.51);
      const ribs=gauss((x-.062)*5.13)*gauss((v+.037)*6.2);
      const flank=gauss((x+.331+.37*v)*10.81)*gauss((v-.01)*5.49);
      const haunch=gauss((x+.569-.18*v-.57*v*v)*9.7)*gauss((v+.044)*4.06);
      const seam=gauss((x+.406+.58*v)*24.65)*gauss((v+.054)*5);
      // Lion shoulder blades have a second, moving layer. A shallower
      // stationary fold lets the skin travel with the foreleg.
      const fixed=name==='Lion'?.55:1;
      const contour=fixed*(.018*blade-.012*groove-.009*seam)-.012*flank+.019*haunch+.0022*ribs*sin(73*x+22*v+56*v*v);
      pos[j+2]+=side*(z>0?1:-1)*contour;
      pos[j+1]+=(.024*blade+.014*haunch-.016*flank)*ease((v+.03)/.21);
      ao*=1+contour*2.96-fixed*(.065*groove+.087*seam)-.066*flank;
    }
    if(name==='Elephant'){
      // The underside still catches light from the pale soil. Keep
      // the contact shadow under the pad and between the inner legs.
      ao=ao*(1+.35*(1-ease(y/1.56)))+.061*ease((.76-y)/.41);
    }
    if(name==='Hippo'){
      const u=abs(z),v=y-.92,w=ease((u-.08)/.3);
      // Loose folds across the neck, the roll behind the ear and
      // hollows under each cheek. Each side meets the back smoothly.
      const rim=x-.695+.097*v+.47*v*v;
      const fold=gauss((rim-.202)*27.8)+.65*gauss((rim-.047)*32.5)+.49*gauss((rim-.302)*24);
      const bulge=gauss((rim-.166)*13.3)+.44*gauss((rim-.024)*15);
      const cheek=gauss((x-1.36+.56*v+.61*v*v)*31)*gauss((v+.017)*5.2);
      const jaw=gauss((x-1.273+.53*v+.41*v*v)*17)*gauss((v+.017)*4);
      const ham=gauss((x+1.02+.47*v)*8)*gauss((v+.12)*3.7);
      const delta=.032*bulge-.039*fold-.038*cheek+.037*jaw+.024*ham;
      pos[j+2]+=(z<0?-1:1)*w*delta;
      pos[j+1]+=v*(.022*bulge-.046*fold)+.004*sin(x*22.17+u*5.73)*ease((y-.964)/.48);
      ao*=1-.21*fold-.16*cheek;
    }
    occlusion[i]=ao;
    let total=0;
    for(let b=0;b<4;b++){
      let peak=0,id=0;
      for(let s=0;s<mass.length;s++)if(mass[s]>peak){id=s;peak=mass[s]}
      if(peak===0)break;
      joints[4*i+b]=id;weights[4*i+b]=peak;total+=peak;mass[id]=0;
    }
    if(total<1e-7){weights[4*i]=total=1}
    for(let b=0;b<4;b++)weights[4*i+b]/=total;
  }
  if(!control&&loadWeights(key,weights,joints))return {indices,pos,weights,joints,partsAt,occlusion};
  // Spread bone influence across the skin, not across empty space
  // between the legs. The top four influences are renormalized after
  // diffusion. Leave the lowest joints close to the animator's solution.
  const used=Array.from(new Set(joints)),width=used.length;
  const field=new Float32Array(n*width),adjacent=new Float32Array(n*width);
  for(let i=0;i<n;i++)for(let a=0;a<4;a++)field[i*width+used.indexOf(joints[4*i+a])]+=weights[4*i+a];
  // At the centre of the belly two shoulders, two elbows and a trunk
  // compete for four slots. Keeping the strongest four alone can bind
  // neighbouring points to opposite knees. Give their common movement
  // to the torso before diffusing over the connected skin.
  const stride=!control&&(cat||long||name==='Zebra'||name==='Elephant');
  const centre=used.indexOf(0);
  const hips=cat?used.findIndex(id=>m.bones[id].name==='lumbar'):centre;
  const chest=cat?used.findIndex(id=>m.bones[id].name==='chest'):centre;
  const rate=new Float32Array(n),massAt=new Float32Array(n);
  for(let j=0;j<n;j++){
    const x=pos[3*j],y=pos[3*j+1]/level,z=pos[3*j+2]/level;
    rate[j]=stride?.856*ease((y-.132)*3.85):.617*ease((y-.49)*3.85);
    if(!stride)continue;
    const hold=ease((y-.328)/.23)*gauss(z/.176);
    const torso=x>0?chest:hips;
    if(hold<.001||torso<0)continue;
    for(let v=0;v<width;v++){
      if(!m.origins[used[v]].z)continue;
      const transfer=field[j*width+v]*hold;
      field[j*width+v]-=transfer;
      field[j*width+torso]+=transfer;
    }
  }
  // Short edges near a joint deserve more weight than the long diagonal
  // of a quad. Limit the effect near a very small triangle.
  const weight=new Float32Array(indices.length);
  for(let t=0;t<indices.length;t++){
    const j=indices[t],a=3*j,b=3*indices[t%3===2?t-2:t+1];
    const length2=(pos[a]-pos[b])**2+(pos[a+1]-pos[b+1])**2+(pos[a+2]-pos[b+2])**2;
    weight[t]=stride?1/sqrt(.167+length2/(step*step)):1;
    massAt[j]+=weight[t];
  }
  for(let pass=0;pass<(stride?43:5);pass++){
    adjacent.fill(0);
    for(let t=0;t<indices.length;t+=3){
      const a=indices[t]*width,b=indices[t+1]*width,c=indices[t+2]*width;
      const ab=weight[t],bc=weight[t+1],ca=weight[t+2];
      for(let v=0;v<width;v++){
        adjacent[a+v]+=field[b+v]*ab;
        adjacent[b+v]+=field[c+v]*bc;
        adjacent[c+v]+=field[a+v]*ca;
      }
    }
    for(let j=0;j<n;j++){
      const k=rate[j],a=j*width;
      if(k<.001||!massAt[j])continue;
      for(let v=a;v<a+width;v++)field[v]+=k*(adjacent[v]/massAt[j]-field[v]);
    }
  }
  for(let j=0;j<n;j++){
    const a=width*j;
    let sum=0;
    for(let b=0;b<4;b++){
      let id=a;
      for(let v=a+1;v<a+width;v++)if(field[v]>field[id])id=v;
      joints[4*j+b]=used[id-a];weights[4*j+b]=field[id];sum+=field[id];field[id]=0;
    }
    for(let b=0;b<4;b++)weights[4*j+b]/=sum;
  }
  return {indices,pos,weights,joints,partsAt,occlusion};
}

export function mantle(m){
  if(!m.muscles?.length)return;
  const name=m.muscles[0].key;
  const key=name+':'+m.muscles.map(a=>a.slot).join(',');
  let skin=cache.get(key);
  if(!skin){skin=bind(m,name,key);cache.set(key,skin)}
  const {weights,joints,indices,partsAt,occlusion,pos}=skin;
  const [r,g,b]=m.cols.slice(3*m.muscles[0].v,3*m.muscles[0].v+3);
  // Remove construction lofts. Other primitives keep their original
  // vertices, indices and light response, even when interleaved.
  let v=0,out=0,first=0;
  for(const s of m.muscles){
    for(;first<s.start;first++)m.indices[out++]=m.indices[first]-v;
    first=s.last;v+=s.end-s.v;
  }
  for(;first<m.indices.length;first++)m.indices[out++]=m.indices[first]-v;
  m.indices.length=out;
  for(let i=m.muscles.length-1;i>=0;i--){
    const {v,end}=m.muscles[i];
    m.uv?.splice(v*2,(end-v)*2);
    for(const a of [m.pos,m.cols,m.zone])a.splice(v*3,(end-v)*3);
    for(const a of [m.joints,m.weights])a.splice(v*4,(end-v)*4);
  }
  const start=m.pos.length/3;
  for(let i=0;i<pos.length;i++)m.pos.push(pos[i]);
  if(m.shapeMantle)m.shapeMantle(start,indices);
  for(let i=0;i<partsAt.length;i++){
    m.uv?.push(0,0);
    m.zone.push(partsAt[i],m.seed,occlusion[i]);m.cols.push(r,g,b);
  }
  for(let i=0;i<joints.length;i++){m.joints.push(joints[i]);m.weights.push(weights[i])}
  for(let i=0;i<indices.length;i++)m.indices.push(start+indices[i]);
  m.muscles.length=0;
}
