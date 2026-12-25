import * as T from 'three';
import {Batch,grove} from './flora.js';
import {buildParked} from './parked.js';
import {kit,workshop} from './places.js';
import {hotCup} from './hospitality.js';
import {table,placesAtTable,lunchHour} from './figs.js';

const v=(...xyz)=>new T.Vector3(...xyz);
const {PI,cos,sin,hypot}=Math,tau=2*PI;
import {trees} from './picnic-patch.js';
function canopy(group,mats,height){
  const recipe={wood:new Batch(),leaves:new Batch()};
  // The stem builder accepts a branching habit. A low fork with a
  // high, rounded crown and a heavy base gives the figs their silhouette.
  for(const [i,[x,z,h,span,a]] of trees.entries()){
    const habit={width:span,arch:.283,slope:.032,fork:.226+.043*i,lean:.064,
      leaf:[0x56632c,0x747838,0x797733,0x6e792e][i],bark:0x8f7e68,thin:1.31,flush:1.46};
    grove(19477+i*991,recipe).acacia(v(x,height(x,z),z),h,span,a,true,true,habit);
  }
  grove(48115,recipe).figBough([[4.62,1.86,-3.27],[3.74,2.42,-3.49],[2.84,2.54,-3.93],[1.81,2.77,-4.38],[.76,2.73,-4.56],[-.32,2.91,-4.83]]);
  grove(73957,recipe).figBough([[-4.88,1.75,-4.13],[-4.11,2.27,-4.03],[-3.25,2.53,-4.28],[-3.02,2.76,-4.79],[-2.41,2.83,-5.04],[-1.48,3.02,-5.24]]);
  recipe.wood.commit(group,'Fig trunks',mats.wood,mats.woodDepth,true);
  recipe.leaves.commit(group,'Fig canopy',mats.leaves,mats.leafDepth,true);
}
function blanket(mat){
  const N=512,data=new Uint8Array(N*N*4);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const u=x%128,w=y%128;
    const stripe=i=>i<7?.83:i<11?.1:i<16?.81:i<32?.28:i<63?.12:i<98?.67:i<106?.06:i<110?.92:0;
    const a=stripe(u),b=stripe(w),t=.5*(a+b)+(a-b)*(.32*sin(PI*.5*(x+y)));
    const line=(u===54||w===54||u===43||w===43)?1:0;
    const fibre=.937+.037*cos(x*1.87)+.04*sin(y*2.09)+.04*cos(x*945.81+y*.112);
    data.set(line?[248,191,127,255]:[fibre*(205-165*t),fibre*(65-41*t),fibre*(29+38*t),255],4*(N*y+x));
  }
  const texture=new T.DataTexture(data,N,N);texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=8;
  texture.minFilter=T.LinearMipMapLinearFilter;texture.magFilter=T.LinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  mat.linen=new T.MeshStandardMaterial({map:texture,side:T.DoubleSide,roughness:.91,vertexColors:true});
}
function chair(draw,x,y,z,angle){
  const {beam,quad,contact}=draw,c=cos(angle),s=sin(angle);
  const p=(a,h,b)=>v(x+c*a+s*b,y+h,z-s*a+c*b);

  for(const k of [-1,1]){
    beam('wood',0x875536,p(.21*k,-.038,.221),p(.224*k,.589,-.211),.021,.018,7);
    beam('wood',0x875536,p(.236*k,-.038,-.218),p(.243*k,.59,.228),.021,.018,7);
    beam('wood',0x955f36,p(.221*k,.357,-.161),p(.221*k,.912,-.306),.018);
    beam('wood',0xaa744a,p(.229*k,.588,-.232),p(.232*k,.59,.278),.024);
    beam('iron',0xa4754d,p(.202*k,.272,0),p(.266*k,.272,0),.013);
    beam('wood',0x61412f,p(-.235,.137,.117*k),p(.235,.137,.117*k),.015);
  }
  quad('cloth',0xa5a27a,p(-.225,.426,-.22),p(-.225,.437,.216),p(.225,.437,.216),p(.225,.426,-.22));
  quad('cloth',0x908c64,p(-.225,.641,-.243),p(.225,.641,-.243),p(.225,.904,-.307),p(-.225,.904,-.307));
}
const top=.735;
function cloth(draw){
  const {beam,box,quad,contact}=draw;

  for(const a of [-1,1]){
    for(const b of [-1,1])beam('iron',0x49473e,v(.96*a,-.109,-.418*b),v(.96*a,top,.39*b),.023);
    beam('wood',0x755033,v(.96*a,.687,-.395),v(.96*a,.687,.395),.037);
  }
  box('wood',0x965a35,0,top-.025,0,2.46,.036,.917);
  quad('linen',0xfff7df,v(-1.24,top,-.47),v(-1.24,top,.47),v(1.24,top,.47),v(1.24,top,-.47),1.41,3.72);
  // Draped edge resolves individual folds and woven fringe.
  for(const a of [-1,1]){
    let previous;
    for(let i=0;i<=120;i++){
      const u=i/120,x=(u-.5)*2.48;
      const curl=.022*sin(x*22)+.011*cos(x*47)+.044*x*x;
      const p=v(x,top,a*.47),q=v(x+.012*sin(x*18),top-.115-.017*sin(x*7),a*(.475+curl*.61));
      const r=v(x+.018*sin(x*15),top-.193-.046*x*x-.031*cos(x*7),a*(.49+curl));
      if(previous){
        quad('linen',0xf0dac2,previous.p,previous.q,q,p,.173,.031,1.41,u*3.72);
        quad('linen',0xf0dac2,previous.q,previous.r,r,q,.154,.031,1.583,u*3.72);
      }
      if(i%2===1)beam('cloth',i%5?0xc9a064:0xefdebb,r,r.clone().add(v(.011*cos(i),-.037,.006)),.004,.0016,4);
      previous={p,q,r};
    }
    quad('linen',0xe5cabc,v(a*1.24,top,.47),v(a*1.24,top,-.47),
      v(a*1.268,top-.226,-.5),v(a*1.268,top-.228,.5),1.41,.35);
  }
}

function lunchBoxes(group,draw){
  const {beam,box,quad,range,contact}=draw;
  const napkin=0xf0e1bd,peel=0xd6b252;
  const geo=new T.SphereGeometry(1,16,10);
  const lit=new T.MeshStandardMaterial({roughness:.51});
  const fruit=new T.InstancedMesh(geo,lit,290);fruit.count=0;
  fruit.castShadow=fruit.receiveShadow=true;group.add(fruit);
  const part=new T.Object3D(),c=new T.Color();
  function morsel(x,y,z,w,h,d,color,rot=0){
    part.position.set(x,y,z);part.scale.set(w,h,d);part.rotation.set(range(-.11,.12),rot,range(-.11,.12));part.updateMatrix();
    fruit.setMatrixAt(fruit.count,part.matrix);fruit.setColorAt(fruit.count++,c.setHex(color));
  }
  const plate=(x,z,w)=>{
    const p=h=>v(x,top+h,z);
    contact(x,z,w*1.48,w*1.48,.66,top+.003);
    beam('plain',0xdfd6bd,p(.004),p(.011),w*.65,w*.83,32);
    beam('iron',0x315350,p(.011),p(.023),w*.833,w*.99,32);
    beam('plain',0xfff1ca,p(.022),p(.025),w,w*.99,32);
  };
  for(const [i,[x,z]] of [[-.856,-.253],[.016,-.268],[.829,-.266],[1.04,.108],[.006,.254]].entries()){
    plate(x,z,.139);
    // Sandwich triangles with tomato, lettuce, bread and a thin crust.
    const base=top+.025;
    for(let j=0;j<2;j++){
      const px=x-.033+j*.064;
      const wedge=(y,h,color,w)=>{
        const pt=(a,b,c)=>v(px+a*w,y+base+b,z+c*w);
        const p=pt(-.047,h,-.052),q=pt(.047,h,-.052),r=pt(-.047,h,.054);
        draw.tri('plain',color,p,q,r);
        for(const [a,b] of [[p,q],[q,r],[r,p]])quad('plain',color,a,b,b.clone().add(v(0,-h,0)),a.clone().add(v(0,-h,0)));
      };
      wedge(j*.013,.015,0xebc884,1.02);
      wedge(.015+j*.013,.006,0xb9321a,.99);wedge(.021+j*.013,.007,0x789529,1.08);
      wedge(.028+j*.013,.014,0xffdb95,.97);
      for(let b=0;b<12;b++)morsel(px+range(-.04,-.006),base+.043+j*.013,z+range(-.042,.012),.002,.0017,.002,0xb77b30);
    }
    for(let j=0;j<4;j++){
      const a=.49+j*.47,px=x+.087*cos(a),pz=z+.088*sin(a);
      morsel(px,base+.019,pz,.021,.021,.018,[0x5c832e,0xb15125,0x996332,0x7f9f28][j]);
    }
    const cupX=x+(i===3?-.226:i===4?.249:-.202);
    const q=h=>v(cupX,top+h,z);
    if(i!==1&&i!==3)contact(cupX,z,.091,.093,.63,top+.002);
    if(i===4){
      const mug=new T.Group();group.add(mug);mug.position.copy(q(.002));mug.rotation.y=PI;
      group.userData.steam=hotCup(mug);
    }else if(i!==1&&i!==3){
      beam('plain',i%2?0x11484a:0xc59454,q(.001),q(.102),.032,.044,25);
      beam('plain',0xffdfad,q(.101),q(.104),.046,.046,25);
      beam('plain',0x5c3524,q(.104),q(.105),.04,.04,25);
    }
    if(i!==3){
      box('cloth',napkin,x+.187,top+.008,z,.072,.011,.171);
      box('iron',0xcbbaa0,x+.183,top+.018,z,.011,.007,.156);
      for(let k=0;k<4;k++)box('iron',0xd3bfa3,x+.171+.007*k,top+.019,z-.063,.003,.004,.056);
    }
  }
  // A wicker fruit tray surrounded by thermoses and packed lunches.
  const bx=-.56,bz=.148;
  for(let i=0;i<19;i++){
    const a=i*2.412,d=.027*Math.sqrt(i);
    const x=bx+1.3*d*cos(a),z=bz+d*sin(a);
    const y=top+.052+(1-d/.117)*.136;
    morsel(x,y,z,.042,.039,.04,[0xf1930c,0xffbe25,0xa53318,0x899637,0xdb5123][i%5]);
    beam('wood',0x5a5327,v(x,y+.034,z),v(x+.007,y+.049,z-.005),.002);
  }
  for(let k=0;k<46;k++){
    const p=(u,h)=>v(bx+(.138+.55*h)*cos(u*tau/46),top+h,bz+(.107+.46*h)*sin(u*tau/46));
    beam('wood',peel,p(k,.004),p(k,.082),.005);
    for(let j=0;j<7;j++)beam('wood',j%2?0x906236:0xc29250,p(k,.011+j*.01),p(k+1,.011+j*.01),.006,.006,5);
  }
  for(const [x,z,h] of [[.498,.062,.26],[.625,.151,.19]]){
    contact(x,z,.126,.129,.55,top+.002);
    const p=f=>v(x,top+h*f,z);
    beam('iron',0xa6a695,p(0),p(1),.051,.052,25);
    beam('plain',0x24524e,p(.048),p(.85),.052,.053,25);
    beam('iron',0x929285,p(1),p(1.063),.052,.037,24);
    beam('plain',0x382d20,p(1.063),p(1.217),.037,.038,24);
  }
}
function groveAndTable(parent,mats,ctx){
  const group=new T.Group();parent.add(group);group.name='Picnic Tree • Mara Triangle';
  const base=ctx.height(table.x,table.z);
  group.position.set(table.x,base,table.z);
  const height=(x,z)=>ctx.height(table.x+x,table.z+z)-base;
  canopy(group,mats,height);
  const party=new T.Group();party.name='Folding table';group.add(party);
  const kitbag=kit();blanket(kitbag);
  groundAtLunch(group,party,kitbag,height);
  const car=buildParked(party,kitbag,workshop,{wheels:[],paint:0xb7af8d});
  car.position.set(6.35,height(6.35,8),8);
  car.rotation.set(.013,1.24,.042,'YXZ');
  const draw=workshop(party,kitbag,4392);
  for(const [,,x,z,angle] of placesAtTable)chair(draw,x,height(x,z),z,angle);
  chair(draw,0,height(0,1.032),1.032,PI);
  cloth(draw);
  lunchBoxes(party,draw);
  draw.finish();
  // A little bounce from the adjacent sunny patch under the crown.
  const bounce=new T.PointLight(0xffe6c7,5.61,6,1.84);
  bounce.position.set(-1.81,2.38,1.28);party.add(bounce);
  return {group,party,kitbag};
}
export function lunchScenery(parent,ctx,mats){
  let site;
  const dispose=()=>{
    if(!site)return;
    const {group,party,kitbag}=site;
    group.removeFromParent();
    const garbage=new Set(Object.values(kitbag));
    party.traverse(o=>{if(o.material)garbage.add(o.material)});
    group.traverse(o=>{o.geometry?.dispose();if(o.isInstancedMesh)o.dispose()});
    for(const mat of garbage){mat.map?.dispose();mat.bumpMap?.dispose();mat.dispose()}
    site=null;
  };
  function update(x,z,t){
    const d=hypot(x-table.x,z-table.z);
    if(d>420){dispose();return}
    if(!site&&d<364)site=groveAndTable(parent,mats,ctx);
    if(!site)return;
    const {party}=site;
    party.visible=!!ctx.visit?.kind||ctx.free&&d<92&&lunchHour(ctx);
    if(party.visible)party.userData.steam?.(t);
  }
  return {update,dispose};
}

// The ground slopes across the picnic site. Build a soft occlusion layer
// against that slope, including distinct pools at feet, legs and wheels.
function groundAtLunch(group,party,material,height){
  const draw=workshop(group,material,8706);
  const under=[],seat=[];
  function drop(list,x,z,w,d,f){
    list.push({x,z,w:1/(w*w),d:1/(d*d),f});
  }
  for(const [x,z] of trees){
    drop(under,x,z,2.1,2,.789);
    drop(under,x,z,5,5,.209);
  }
  drop(seat,0,0,1.7,.82,.73);
  drop(seat,6.35,8,2.9,1.73,.78);
  for(const [,,x,z,a] of [...placesAtTable,[0,0,0,1.032,PI]]){
    drop(seat,x,z,.647,.51,.672);
    const foot=(u,v,scale,weight)=>drop(seat,x+u*cos(a)+v*sin(a),z+v*cos(a)-u*sin(a),scale,scale,weight);
    for(const s of [-1,1]){
      foot(s*.125,.53,.245,.59);
      for(const n of [-1,1])foot(s*.23,n*.215,.133,.67);
    }
  }
  for(const s of [-1,1])for(const n of [-1,1])drop(seat,s*.96,n*.421,.16,.17,.47);
  function wash(into,list,w,d,n,m,midX,midZ){
    const field=new T.PlaneGeometry(w,d,n,m).rotateX(-PI/2);
    const p=field.attributes.position;
    const colors=new Float32Array(p.count*4);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i)+midX,z=p.getZ(i)+midZ;
      const y=height(x,z);
      p.setXYZ(i,x,y+.012,z);
      let a=1;
      for(const l of list){
        const d=(x-l.x)**2*l.w+(z-l.z)**2*l.d;
        if(d<5.5)a*=1-l.f*Math.exp(-1.62*d);
      }
      const falloff=Math.min(1,(w-2*Math.abs(x-midX))*.8,(d-2*Math.abs(z-midZ))*.8);
      colors.set([.014,.007,.003,Math.min(.78,1-a)*falloff],i*4);
    }
    field.setAttribute('color',new T.BufferAttribute(colors,4));
    const o=new T.Mesh(field,material.shadow);into.add(o);
  }
  wash(party,seat,14,14,128,128,3,4);
  wash(group,under,20,19,91,87,1,1);
  // Fallen leaves collect near the roots. Deliberately leave bare sandy
  // paths where boots and camp stools disturb the litter.
  for(let i=0;i<2065;i++){
    const x=draw.range(-7.5,8),z=draw.range(-6.5,9);
    const near=trees.some(([u,f])=>(x-u)**2+(z-f)**2<6.83);
    if(!near&&(Math.abs(x+.15*z)<.8&&z>1||draw.rand()<.66))continue;
    const a=draw.range(0,tau),w=draw.range(.025,.088),d=w*draw.range(.26,.52);
    const y=height(x,z)+.014,k=draw.rand();
    const p=(u,h,f)=>v(x+cos(a)*u+sin(a)*f,y+h,z+cos(a)*f-sin(a)*u);
    const c=k<.45?0x6a4b2b:k<.62?0x859051:k<.84?0xb07732:0xc59b4c;
    const b=p(-w,0,0),tip=p(w,.016,0);
    for(const s of [-1,1])draw.tri('plain',c,b,p(0,draw.range(.002,.031),s*d),tip);
    if(k<.11)draw.beam('wood',0x725534,b,p(-w*3.1,.01,.026),.005,.002,4);
  }
  draw.finish();
}
