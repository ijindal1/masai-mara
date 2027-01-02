import * as T from 'three';

// The print and checks are drawn at the scale of individual threads. Mipmaps
// keep the checks stable at driving distance. No photographic fabric samples.
const fabrics=new Map();
const {PI,cos,sin,abs}=Math;
function print(c,bluePrint){
  const navy=bluePrint?'#10232d':'#1b2333',sun=bluePrint?'#d59146':'#f9b647',chalk='#ffebbb';
  const blue=bluePrint?'#b53425':'#1a7376',rust=bluePrint?'#226987':'#ac301b';
  c.fillStyle=bluePrint?'#23386a':'#c24623';c.fillRect(0,0,512,512);
  function ellipse(x,y,a,b,color,angle=0){
    c.beginPath();c.ellipse(x,y,a,b,angle,0,PI*2);c.fillStyle=color;c.fill();
  }
  function petalRing(n,r,a,b,ink,offset=0){
    for(let i=0;i<n;i++){
      const t=PI*2*i/n+offset;
      ellipse(r*cos(t),r*sin(t),a,b,ink,t);
    }
  }
  for(let i=0;i<=4;i++)for(let j=0;j<=4;j++){
    c.save();c.translate(i*128,j*128);
    if((i+j)%2){
      ellipse(0,0,28,28,rust);
      petalRing(8,24,12,6,navy);
      petalRing(8,16,8,3,sun,PI/8);
      ellipse(0,0,8,8,navy);ellipse(0,0,4,4,chalk);
    }else{
      c.rotate(i*.24+j*.13);
      petalRing(12,75,12,3.8,navy,PI/12);
      petalRing(12,51,23,14,navy);
      petalRing(12,54,14,9,sun);
      petalRing(12,55,9,4,rust);
      ellipse(0,0,45,45,navy);
      petalRing(18,39,3.6,3.6,chalk);
      petalRing(9,21,11,7,blue);
      petalRing(9,24,6,2.6,chalk);
      ellipse(0,0,10,10,sun);ellipse(0,0,6,6,rust);
    }
    c.restore();
    ellipse(i*128+64,j*128+64,8,8,rust);
    ellipse(i*128+64,j*128+64,4,4,navy);
  }
}
function checks(c,name){
  const indigo=name==='indigo',fine=name==='garnet';
  const dye=indigo?'#254c85':fine?'#a41123':'#cf201d';
  const dark=indigo?'#101528':fine?'#321027':'#13162b';
  const light=indigo?'#d24130':fine?'#eb4823':'#ed6834';
  c.fillStyle=dye;c.fillRect(0,0,512,512);
  for(let k=0;k<2;k++){
    c.save();
    if(k){c.translate(512,0);c.rotate(PI/2)}
    const pitch=fine?64:128;
    for(let n=0;n<512;n+=pitch){
      for(const [at,w,d,ink] of [[0,17,.75,dark],[21,4,.93,dark],[28,2,.66,light],
        [46,2,.63,light],[57,6,.77,dark],[67,4,.65,dark],[85,2,.44,'#f4c87a'],[111,17,.75,dark]]){
        c.globalAlpha=d*(k?.82:1);c.fillStyle=ink;c.fillRect(n+at*pitch/128,0,w*pitch/128,512);
      }
    }
    c.restore();
  }
}
export function textile(name){
  if(fabrics.has(name))return fabrics.get(name);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');
  if(name==='flower'||name==='dusk')print(ctx,name==='dusk');else checks(ctx,name);
  const cloth=ctx.getImageData(0,0,512,512),data=cloth.data;
  let seed=1467;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)-.5;
  const yarn=Array.from({length:512},()=>.047*random());
  for(let j=0;j<512;j++)for(let i=0;i<512;i++){
    const at=(j*512+i)*4;
    const sheen=1+(((i+j)%4)<2?.048:-.048)+.111*random()+yarn[i]+yarn[j];
    const lint=abs(random())>.497?21:0;
    for(let k=at;k<at+3;k++)data[k]=data[k]*sheen+lint;
  }
  ctx.putImageData(cloth,0,0);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8;
  const fabric=new T.MeshStandardMaterial({map,side:T.DoubleSide,vertexColors:true,roughness:.945});
  fabrics.set(name,fabric);return fabric;
}

// A shared topology for the shoulder pleats and moving hem. The vertical
// seam is deliberately split to let the outer layer overlap the inner edge.
export function panel(cols,rows){
  const g=new T.BufferGeometry(),size=(cols+1)*(rows+1);
  for(const [key,stride] of [['position',3],['color',3],['uv',2]])
    g.setAttribute(key,new T.BufferAttribute(new Float32Array(size*stride),stride));
  const indices=[];
  for(let y=1;y<=rows;y++)for(let x=1;x<=cols;x++){
    const i=y*(cols+1)+x;
    indices.push(i-cols-2,i-1,i,i,i-cols-1,i-cols-2);
  }
  g.setIndex(indices);
  return g;
}
export function attach(parent,geometry,material,name){
  const obj=new T.Mesh(geometry,material);
  obj.castShadow=obj.receiveShadow=true;obj.name=name;parent.add(obj);
  return obj;
}
