import * as T from 'three';
import {makeTable} from './beads.js';
import {workshop} from './places.js';
const V=(...a)=>new T.Vector3(...a);
export const table={u:12.17,v:12.81};
export function local(site,u,v){
  const a=site.angle;
  return {x:site.x+u*Math.cos(a)-v*Math.sin(a),z:site.z-u*Math.sin(a)-v*Math.cos(a)};
}
export function workbench(parent,ctx,site,materials){
  const stall=new T.Group();
  const p=local(site,table.u,table.v);
  stall.position.set(p.x,ctx.height(p.x,p.z),p.z);
  stall.rotation.y=site.angle-Math.PI/2;
  stall.name='Talek · Workshop';parent.add(stall);
  const {log,box,beam,quad,contact,finish,range}=workshop(stall,materials,142301);
  const oak=0x834920,dark=0x422714,cream=0xe5d9b7,blue=0x294663,red=0xbd412d;
  const colours=[0xe85828,0x284b5d,0xf0c273,0x7a292a,0x47512d,0x82b3bf];
  for(const k of [-1,1]){
    log(V(k*2.2,-.44,-1.68),V(k*2.2,3,-1.68),.063);
    log(V(k*2.2,-.44,1.1),V(k*2.2,2.46,1.1),.065);
    log(V(-2.2,2.64+k*.24,-.27-1.37*k),V(2.2,2.64+k*.24,-.27-1.37*k),.062);
    box('wood',oak,k*1.23,.695,0,.21,.129,.98);
    for(const z of [-.38,.38])box('wood',dark,k*1.204,.32,z,.09,.815,.09);
    box('wood',dark,0,.644,k*.38,2.45,.142,.063);
    box('wood',oak,0,.393,k*.877,.472,.084,.457);
    for(const s of [-1,1])for(const n of [-1,1])
      box('wood',dark,s*.174,.175,k*.877+n*.173,.063,.371,.064);
    contact(0,k*.86,.55,.55,.48,.005);
  }
  box('wood',dark,0,.98,-1.538,4.32,2.22,.063);
  for(let i=0;i<21;i++){
    const x=(i-10)*.209;
    box('wood',i%2?0x92532c:0x7d482f,x,1.18,-1.492,.195,2.47,.062);
  }
  for(let i=0;i<7;i++)box('wood',oak,0,.749,(i-3)*.15,2.84,.074,.147);
  box('cloth',cream,0,.791,.07,1.294,.008,.745);
  for(const side of [-1,1]){
    for(let i=0;i<12;i++){
      const x=side*(.432+i*.018);
      const c=i===4||i===6?red:i===7||i%3===1?cream:blue;
      box('cloth',c,x,.7948,.07,.018,.002,.736);
    }
    for(let i=0;i<7;i++){
      const x=side*(.91+.1521*Math.sin(i*6.74)),z=-.14;
      box('cloth',colours[i%6],x,.812+.057*i,z,.313,.056,.422);
    }
  }
  for(let j=0;j<16;j++){
    const x=-2.56+j*.32,y=.23+.029*Math.sin(j*2.7);
    const tint=j%2?0xd5bc86:0x9b3926;
    quad('cloth',tint,V(x,2.4,1.46),V(x+.32,2.4,1.46),V(x+.32,3,-1.96),V(x,3,-1.96));
    box('cloth',tint,x+.16,2.4-.5*y,1.46,.322,y,.022);
  }
  log(V(-1,1.34,-1.36),V(.316,1.34,-1.36),.009);
  for(const k of [-1,1]){
    const x=k*1.355;
    box('wood',oak,x,.975,-1.256,.96,.055,.44);
    box('wood',oak,x,1.371,-1.256,.96,.055,.44);
    for(let j=0;j<7;j++){
      const h=j%2?.98:1.37;
      beam('reeds',colours[j%6],V(x-.393+.12*j,h,-1.202),V(x-.393+.12*j,h+range(.152,.259),-1.202),.038,.065,14,.052);
    }
    for(let j=0;j<14;j++){
      const y=1.84+j*.022;
      box('cloth',colours[Math.floor(j*.6)%6],x,y,-1.42,1,.022,.035);
    }
  }
  contact(0,0,2.75,1.68,.54,.014);
  finish();
  ctx.table=makeTable(stall);
}
