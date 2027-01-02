import * as T from 'three';
const {abs,cos,sin,max,min,floor,sqrt}=Math;
const clamp=t=>max(0,min(1,t));
// The soft tips at the silhouette and a few longer guard hairs catch
// light over the short coat. They use the same joints and pigmentation
// as their roots, including the spots on the tail of the leopard.
export function cut({attributes,index:id,spotted,male,cub=false}){
  const a={};
  for(const [name,data] of Object.entries(attributes))a[name]=new T.BufferAttribute(data,name==='cavity'?1:name.startsWith('skin')?4:3);
  let seed=32281;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const v=()=>new T.Vector3();
  const p=v(),b=v(),c=v(),n=v(),s=v(),d=v(),root=v(),side=v(),out=v(),tip=v();
  const batches=[];
  let count=0;
  for(let j=0;j<id.length;j+=3){
    const i=id[j],t=a.zone.getX(i);
    if(t<0||t>=5&&t<5.5)continue;
    p.fromBufferAttribute(a.position,i);
    if(p.y<.044&&t<2||male&&p.x>.42&&p.x<.775&&p.y>.5)continue;
    if(t===3&&p.x>.917&&p.y>.913&&p.y<1.061&&abs(p.z)<.115)continue;
    b.fromBufferAttribute(a.position,id[j+1]).sub(p);
    c.fromBufferAttribute(a.position,id[j+2]).sub(p);
    const area=out.crossVectors(b,c).length()*.5;
    const freq=t>=5.9?27700:t>2.5?19100:cub?10240:7410;
    const size=min(24,floor(rand()+area*freq));
    if(!size)continue;
    batches.push(j,size);count+=size;
  }
  const fine={};
  for(const [name,attr] of Object.entries(a)){
    const dst=new (attr.array.constructor)(count*3*attr.itemSize);
    fine[name]=dst;
  }
  const position=new T.BufferAttribute(fine.position,3),zone=new T.BufferAttribute(fine.zone,3),normal=new T.BufferAttribute(fine.normal,3);
  function copy(source,dest,base,k,width){
    const from=width*base;
    for(let h=0;h<width;h++){
      const q=source[from+h];
      dest[width*k+h]=dest[width*(k+1)+h]=dest[width*(k+2)+h]=q;
    }
  }
  let k=0;
  for(let t=0;t<batches.length;t+=2){
    const j=batches[t],num=batches[t+1],i=id[j];
    const layer=a.zone.getX(i);
    const tail=layer>6.5,cheek=layer>2.5&&!tail,ear=layer>5.5&&!tail;
    p.fromBufferAttribute(a.position,i);
    b.fromBufferAttribute(a.position,id[j+1]).sub(p);
    c.fromBufferAttribute(a.position,id[j+2]).sub(p);
    for(let m=0;m<num;m++){
      const u=sqrt(rand()),r=u*rand(),w=u-r;
      root.copy(p).addScaledVector(b,r).addScaledVector(c,w);
      const base=id[j+(1-u>max(r,w)?0:r>w?1:2)];
      n.fromBufferAttribute(a.normal,base);
      if(n.lengthSq()<.1)n.set(0,1,0);
      const {x,y,z}=root;
      const fore=x>0;
      const leg=(1-clamp((y-.437)*4.4))*clamp(layer*1.56)*(1-+tail);
      const belly=clamp((.62-y)*6.8)*(1-leg)*(1-+tail);
      const wave=cos(43*x+17*y+7.1*z)+.54*sin(121*y-31*z);
      const f=rand();
      const angle=rand()*6.283;
      d.set(tail?.041:ear?-.36:leg>0?(fore?-.34:.19)*leg-1+leg:-1.,
        tail?-1:ear?.62:cheek?-.519:-.24-.92*leg-.44*belly,
        cheek?z*2.1:.22*sin(x*14.+y*6.));
      d.addScaledVector(n,-n.dot(d));
      if(d.lengthSq()<.018)d.set(.061,-.94,.274);
      d.normalize();
      side.crossVectors(n,d).normalize();
      d.addScaledVector(side,.133*wave+.564*(rand()-.5)).normalize();
      const factor=tail?.83:ear?.701:cheek?.631:1.-.17*leg+.283*belly;
      const fluff=cub&&!cheek&&!tail?1.37+.41*belly+.05*wave:1;
      const height=(.003+.0098*f*f)*(1+.135*wave)*factor*fluff;
      const length=(.012+.017*r+.004*rand())*factor*fluff;
      out.copy(root).addScaledVector(n,-.0027*factor);
      tip.copy(root).addScaledVector(n,height).addScaledVector(d,length);
      const spread=(.00046+.00138*rand())*factor;
      s.copy(side).multiplyScalar(spread*cos(angle)).addScaledVector(n,spread*sin(angle));
      const light=(.68+.43*rand()+.106*wave)*(spotted?.96:1.);
      const lift=.21+.41*rand();
      const value=a.zone.getZ(base)*light;
      position.setXYZ(k,out.x-s.x,out.y-s.y,out.z-s.z);
      position.setXYZ(k+1,out.x+s.x,out.y+s.y,out.z+s.z);
      position.setXYZ(k+2,tip.x,tip.y,tip.z);
      n.addScaledVector(side,(rand()-.5)*.64).normalize();
      copy(attributes.skinIndex,fine.skinIndex,base,k,4);
      copy(attributes.skinWeight,fine.skinWeight,base,k,4);
      copy(attributes.color,fine.color,base,k,3);
      // The root lies inside a face. Sample its exact bind coordinate,
      // so a whole triangle's worth of hair cannot pick up one spot.
      for(let h=0;h<3;h++){
        const src=attributes.coatPoint;
        const q=(1-u)*src[3*i+h]+r*src[3*id[j+1]+h]+w*src[3*id[j+2]+h];
        fine.coatPoint[k*3+h]=fine.coatPoint[k*3+3+h]=fine.coatPoint[k*3+6+h]=q;
      }
      if(fine.cavity){
        const a=attributes.cavity;
        const shade=Math.round((1-u)*a[i]+r*a[id[j+1]]+w*a[id[j+2]]);
        fine.cavity[k]=fine.cavity[k+1]=fine.cavity[k+2]=shade;
      }
      for(let f=0;f<3;f++){
        const h=k+f;
        normal.setXYZ(h,n.x,n.y,n.z);
        zone.setXYZ(h,a.zone.getX(base),0,-value*(f===0?.785:f===1?.974:1.+lift));
      }
      k+=3;
    }
  }
  return fine;
}
