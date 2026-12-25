import * as T from 'three';
import {workshop,kit} from './places.js';
import {workbench} from './workbench.js';
import {marketStreet} from './talek-street.js';
import {district} from './towns.js';
import {morningStand} from './verge.js';
import {parking} from './parking.js';
import {Batch,borderAtlas,flowerSprays,borderGrasses,plantain,rosette,rootShade,noiseSource} from './flora.js';

const V=(...v)=>new T.Vector3(...v),{cos,sin,PI}=Math, tau=2*PI;
const sides=[-1,1],dark=0x3b271b,oak=0x855534,leaf=0x394422;
const tones=[0xab5533,0x87603e,0x8b2e17,0x947039,0x6d7b5c,0x335657];
function seed(name){
  let n=178;
  for(let i=0;i<name.length;i++)n=Math.imul(n,31)+name.charCodeAt(i)|0;
  return n>>>0;
}

// The front of each building is +Z. The boards are painted individually so
// a visitor can read the destination from the approaching passenger seat.
function board(name,kind,tint){
  const c=document.createElement('canvas');c.width=1024;c.height=256;
  const g=c.getContext('2d'),bg=g.createLinearGradient(0,0,0,256);
  bg.addColorStop(0,'#412e22');bg.addColorStop(.28,'#613e2a');
  bg.addColorStop(.9,'#503120');bg.addColorStop(1,'#35271f');
  g.fillStyle=bg;g.fillRect(0,0,1024,256);
  let n=seed(name);
  const rand=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<2800;i++){
    g.fillStyle=rand()<.54?'#eecc9016':'#170d0518';g.fillRect(rand()*1200-180,rand()*256,rand()*204,rand()*1.4);
  }
  g.strokeStyle='#ddb777';g.lineWidth=3;g.strokeRect(12,12,1000,232);
  g.strokeStyle='#'+tint.toString(16).padStart(6,'0');g.lineWidth=6;g.strokeRect(19,19,986,218);
  g.textAlign='center';g.fillStyle='#ffeabd';g.font='bold 36px Arial';
  g.fillText(kind==='gate'?'M A A S A I   M A R A':kind==='village'?'M A R K E T':'K A R I B U',512,82,930);
  g.fillStyle='#fff5d8';g.shadowColor='#200c08';g.shadowOffsetY=5;g.shadowBlur=6;
  g.font='bold 88px Georgia, serif';g.fillText(name.toUpperCase(),512,184,928);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.MeshLambertMaterial({map,vertexColors:true});
}

// A planted threshold separates reception from the jeep turnout. Keep
// gaps for the central steps, the hosts and the path behind the sign.
function threshold(group,ctx,p,id,mats,village){
  const r=noiseSource(id),plants=new Batch(),tussocks=new Batch(),shadows=[];
  const colour=new T.Color([0xea7b30,0xd2444c,0xd6669b,0xdc3116][id%4]);
  function at(right,forward){
    const x=p.x+cos(p.angle)*right-sin(p.angle)*forward,z=p.z-sin(p.angle)*right-cos(p.angle)*forward;
    return V(x,ctx.height(x,z)-.048,z);
  }
  function bed(a,b,radius,count){
    const center=at(a,b);
    if((ctx.trackMargin?.(center.x,center.z)??ctx.nearest(center.x,center.z).d-3.1)<.71)return;
    shadows.push([center.x,center.z,radius*1.83,.65]);
    for(let j=0;j<count;j++){
      const turn=j*2.4,t=r(.23,radius);
      const q=at(a+t*cos(turn),b+t*sin(turn));
      const h=r(.37,.89);
      if(!village&&j%6===1)plantain(plants,q,h*1.75,r);
      else if(j%3===0)rosette(tussocks,q,h,r);
      else borderGrasses(tussocks,q,h,r);
      if(j%2===0&&!village)flowerSprays(plants,q,h*1.26,r,colour);
    }
  }
  for(const [a,b,radius] of [[6.4,9.6,1.26],[8.3,11.12,.97],[9.4,23.7,1.24],[8.8,-1.28,1.82]])
    bed(a,b,radius,9);
  if(!village){
    for(let j=0;j<12;j++){
      const side=j%2?1:-1;
      bed(11.63+j*.043,6.6+side*(3.52+Math.floor(j/2)*1.27),1.05,7);
    }
    for(const s of sides)for(let j=0;j<7;j++){
      const v=7.5+s*(13.4+j*2.69);
      if(v<-3&&v>-16)continue;
      bed(14+r(-2,6),v,2.36,8);
    }
  }
  plants.commit(group,'Kitchen garden',mats.hedge,mats.hedgeDepth,true);
  tussocks.commit(group,'Aloes and sedges',mats.blades,undefined,true);
  if(shadows.length)rootShade(group,shadows,ctx.height,mats.shadow);
}

function buildSite(scene,ctx,station,materials){
  const {name,type,s}=station;
  const stop=new T.Group();stop.name=name;scene.add(stop);
  const id=seed(name),tint=tones[id%tones.length],plate=board(name,type,tint);
  const civic=type==='village',gate=type==='gate',lodge=type==='lodge'||type==='hotel';
  const right=ctx.along(s),origin=V(right.x,right.y,right.z);
  if(ctx.free&&station.id==='town1'){
    workbench(stop,ctx,right,materials);
    marketStreet(stop,ctx,right,materials);
  }
  else threshold(stop,ctx,right,id,materials,civic||gate);
  const newBuilding=(across,ahead,rotation=0)=>{
    const g=new T.Group(),p=origin.clone().addScaledVector(V(cos(right.angle),0,-sin(right.angle)),across)
      .addScaledVector(V(-sin(right.angle),0,-cos(right.angle)),ahead);
    p.y=ctx.height(p.x,p.z);g.position.copy(p);g.rotation.y=right.angle-PI/2+rotation;
    const cam=ctx.nearest(p.x,p.z);
    if(cam.d<8&&Math.abs(across)>=10)return;
    if(ctx.water){const w=ctx.water(p.x,p.z);if(w&&w.d<w.width+1)return}
    g.name=name;stop.add(g);
    const build=workshop(g,{...materials,board:plate},id+Math.round(ahead*190));
    build.ground=(x,z)=>{
      const a=g.rotation.y;
      return ctx.height(p.x+x*cos(a)+z*sin(a),p.z-x*sin(a)+z*cos(a))-p.y;
    };
    build.lift=y=>g.position.y+=y;
    return build;
  };
  const signage=newBuilding(6.95,9.7,.89);
  if(signage){
    const {box,quad,log,finish}=signage;
    const width=type==='gate'?4.2:3.74,span=width/2;
    for(const k of sides){
      log(V(k*(span-.23),-.62,0),V(k*(span-.23),2.21,0),.122,dark);
      for(let i=0;i<3;i++)box('wood',i===1?0xddba70:tint,k*(span-.23),.71-.074*i,0,.205,.074,.204);
      box('stone',0x816853,k*(span-.23),.065,0,.427,.57,.47);
    }
    box('wood',oak,0,1.47,0,width+.1,1.05,.21);
    quad('board',0xffffff,V(-span,.99,.15),V(span,.99,.15),V(span,1.95,.15),V(-span,1.95,.15));
    box('wood',dark,0,2.034,0,width+.3,.11,.42);
    finish();
  }

  function lodgeHouse(across,ahead,yaw,main){
    const b=newBuilding(across,ahead,yaw);if(!b)return;
    const {box,log,beam,quad,tri,finish,tone,range:r}=b;
    const hipped=lodge||main&&id%3===0,thatched=lodge||main&&id%3===0;
    const w=main?lodge?9.9:7.15:lodge?5.1:3.66,d=main?5.3:3.82,h=main?4.05:3.03;
    const deck=main?.49:.69,rise=main?(lodge?3.82:2.48):2.14,top=h+rise;
    // Anchor the outer deck to the high side on a sloping escarpment.
    const feet=[-w,0,w].flatMap(x=>[-d,0,d].map(z=>b.ground(x,z)));
    const lift=Math.max(...feet.slice(1,3),...feet.slice(4,6),...feet.slice(7),.09)-.09;b.lift(lift);
    const drop=deck+lift-Math.min(...feet)+1.28;
    const roof=thatched?(id%2?0xb58952:0x9d7744):[0xb4a27d,0xaa9156,0x8e895a,0x867953][id%4];
    const cloth=thatched?'reeds':'cloth',n=thatched?57:17,overhang=w+.99;
    const ridge=w*(hipped?.49:1.12);
    box('stone',0x71513a,0,deck-.115-drop/2,0,w*1.963,drop,d*1.93);
    for(let j=0;j<drop/.31;j++)box('stone',tone(0x886452,r(.82,1.18)),0,deck-.339-j*.31,d*.97,w*1.968,.296,.099);
    box('wood',0x65301e,0,deck-.12,0,w*2,.23,d*2);
    for(let j=0;j<21;j++)box('wood',tone(0xb47a50,r(.8,1.15)),0,deck-.026,-d+(j+.5)*d/10.5,w*2,.055,d/10.5-.013);
    const steps=Math.min(15,Math.max(3,Math.ceil((deck+lift-b.ground(0,d+2.31))/.169)));
    const riser=Math.max(.07,(deck+lift-b.ground(0,d+.32*steps)+.125)/steps);
    for(let j=0;j<steps;j++){
      box('wood',0x7c5033,0,deck-.075-j*riser-(steps-j)*riser/2,d+.233+j*.32,main?4.17:2.18,(steps-j)*riser+.1,.35);
      box('wood',0xb78b6a,0,deck-.079-j*riser,d+.4+j*.32,main?4.17:2.18,.044,.047);
    }
    for(let j=0;j<2;j++){
      const front=j===0;
      box(front?'cloth':'wood',front?0x473122:dark,0,(h+deck)/2,front?.07:-d+.1,2*w-.25,h-deck,.15);
      if(!front)continue;
      for(let k=-2;k<=2;k++){
        const x=k*w*.39;
        box('plain',k===0?0x140f0b:0x1f2929,x,(h+deck)/2-.145,.168,w*.348,h-deck-.48,.086);
        for(const s of sides){
          box('wood',oak,x+s*w*.172,h*.5+.187,.224,.059,h-deck-.115,.112);
          box('cloth',0xf1d5a5,x+s*w*.114,h*.76,.246,w*.08,h*.352,.045);
        }
        if(k!==0)box('wood',dark,x,h*.45,.26,w*.35,.047,.044);
      }
    }
    for(const k of sides){
      box('cloth',0xc5a672,k*(w-.148),(h+deck)/2,-d*.51,.12,h-deck,d-.108);
      for(let j=0;j<3;j++){
        const x=k*(1.59+j*(w-1.79)*.5);
        log(V(x,deck,d-.24),V(x,h+.18,d-.24),main?.148:.117,oak);
        log(V(x,h-1.08,d-.24),V(x-k*.98,h+.031,d-.24),.076,dark);
        for(let i=0;i<3;i++)beam('cloth',i===1?0xd69654:tint,V(x,1.43+i*.089,d-.24),V(x,1.513+i*.089,d-.24),.149,.151,10);
      }
      log(V(k*1.6,deck+1.01,d-.228),V(k*(w-.2),deck+1.01,d-.228),.06,dark);
      for(let j=0;j<11;j++){
        const x=k*(1.64+j*(w-1.9)*.1);
        log(V(x,deck,d-.227),V(x,deck+1,d-.227),.029,dark);
      }
      for(let j=0;j<(main?2:1);j++){
        const x=k*(1.92+j*2.08);
        box('wood',dark,x,deck+.27,1.55,1.54,.52,.79);
        box('cloth',0xd6b987,x,deck+.513,1.55,1.55,.18,.84);
        box('cloth',0xdac5a2,x,deck+.8,1.23,1.55,.59,.197);
        box('cloth',tint,x-k*.318,deck+.764,1.432,.47,.399,.226);
      }
      log(V(-w,h,d*k),V(w,h,d*k),.15,oak);
      for(let j=0;j<n;j++){
        const p=(t,v)=>{
          const u=t*2/n-1;
          return V(u*(overhang*(1-v)+ridge*v),h+rise*v-.295*sin(v*PI)+.032*cos(13*u),k*(d+1.01)*(1-v));
        };
        const shade=tone(roof,r(.83,1.13));
        for(let f=0;f<4;f++){
          quad(cloth,shade,p(j,f/4),p(j+1,f/4),p(j+1,(f+1)/4),p(j,(f+1)/4),.26,1.47,j*.26,f*1.47);
        }
        const a=p(j,0),c=p(j+1,0);
        quad(cloth,tone(shade,.57),a,c,c.clone().add(V(0,-.24,0)),a.clone().add(V(0,-.24,0)));
        if(thatched)for(let i=0;i<5;i++){
          const x=a.clone().lerp(c,i*.2);
          tri('reeds',shade,x,x.clone().add(V(.036,r(-.44,-.18),k*.14)),x.clone().add(V(.088,-.015,0)));
        }
        if(j%4===0)log(a,p(j,1),.059,thatched?0x836342:oak);
      }
      const peak=V(k*ridge,top,0);
      if(hipped)tri(cloth,roof,V(k*overhang,h,d+1),V(k*overhang,h,-d-1),peak,d*2,4);
      for(const m of sides)log(peak,V(k*overhang,h,m*(d+1)),.13,oak);
    }
    log(V(-ridge,top,0),V(ridge,top,0),.17,dark);
    if(main){
      const span=2.04;
      if(lodge){
        // Rubble piers and a rhythmic carved surround under the thatch.
        for(let j=0;j<3;j++)for(const k of sides){
          const x=k*(1.59+j*(w-1.79)*.5);
          for(let course=0;course<9;course++){
            const height=deck+.118+course*.218;
            const width=course===8?.722:course===0?.79:.625;
            box('stone',tone(0xa96a42,r(.74,1.24)),x,height,d-.24,width,.205,width);
          }
        }
        for(let j=0;j<52;j++){
          const x=-w+(j+.5)*w/26;
          box('wood',j%3===0?tint:oak,x,h-.25,d-.27,w/28,.49,.29);
        }
      }else{
        for(const k of sides){
          const x=k*(w-.281);
          const sail=(u,v)=>{
            const span=(1-v)*(1-v)*1.27+.39+v**5*1.12;
            return V(x-k*span*u,h-v*(h-deck),d-.086+.039*cos(46*u));
          };
          for(let j=0;j<8;j++)for(let k=0;k<28;k++){
            const u=k/28,v=j/8;
            quad('cloth',0xdcc6a1,sail(u,v),sail(u+1/28,v),sail(u+1/28,v+.125),sail(u,v+.125),.051,.41);
          }
          box('cloth',tint,x-k*.22,h*.431,d-.08,.72,.181,.193);
        }
      }
      box('wood',dark,0,h-.493,d-.01,span*2+.14,1.15,.217);
      quad('board',0xffffff,V(-span,h-1,d+.112),V(span,h-1,d+.112),V(span,h+.014,d+.112),V(-span,h+.014,d+.112));
      for(const k of sides){
        log(V(k*2.56,h,d-.35),V(k*2.56,2.73,d-.35),.021,dark);
        beam('reeds',0xe8c381,V(k*2.56,2.436,d-.35),V(k*2.56,2.773,d-.35),.239,.119,13);
      }
    }
    finish();
  }

  function circularHouse(across,ahead,yaw){
    const b=newBuilding(across,ahead,yaw);if(!b)return;
    const {beam,box,tone,range:r,finish}=b;
    const rad=r(2.67,3.4),h=r(2.04,2.54);
    beam('stone',tone(0xba7954,r(.86,1.16)),V(0,-.84,0),V(0,h,0),rad,rad-.075,22,.017);
    beam('reeds',0x715032,V(0,h-.25,0),V(0,h,0),rad+.57,rad+.55,25,.028);
    beam('reeds',tone(0xae854c,r(.88,1.2)),V(0,h-.04,0),V(0,h+2.2,0),rad+.58,.116,31,.069);
    box('wood',dark,0,.884,rad,.974,1.815,.121);
    box('plain',0x19120c,0,.853,rad+.074,.823,1.725,.036);
    box('wood',0x70412a,-1.49,1.24,rad-.33,.58,.46,.33);
    finish();
  }
  function stall(across,ahead,yaw,i){
    const b=newBuilding(across,ahead,yaw);if(!b)return;
    const {box,log,beam,quad,tone,range:r,finish}=b;
    const colour=tones[(id+i)%tones.length];
    box('wood',oak,0,.795,0,4.37,.19,1.232);
    box('cloth',colour,0,.32,.61,4.33,.92,.072);
    box('wood',dark,0,.81,-1.714,4.23,2.525,.133);
    for(const k of sides){
      log(V(k*2.07,-.57,-1.77),V(k*2.07,2.924,-1.77),.066);
      log(V(k*2.07,-.57,.63),V(k*2.07,2.365,.63),.068);
    }
    for(let j=0;j<9;j++){
      const x=j*.575-2.5875,c=tone(j%2?0xe6cda0:colour,r(.86,1.13));
      quad('cloth',c,V(x,2.33,1.19),V(x+.575,2.33,1.19),V(x+.575,2.99,-2.23),V(x,2.99,-2.23));
      box('cloth',c,x+.288,2.226,1.165,.57,r(.216,.29),.045);
      const u=x*.804+.19,w=r(.091,.179),h=r(.15,.48);
      beam('reeds',tone(0xc38348,r(.63,1.36)),V(u,.89,.41),V(u,.89+h,.41),w*.67,w,10,.046);
      for(let l=0;l<3;l++)box('cloth',tones[(i+j+l)%tones.length],u,.976+.124*l,-.124,.398,.125,.49);
    }
    finish();
  }
  if(civic){
    if(ctx.free&&station.id==='town7')morningStand(stop,ctx,materials,workshop);
    const streets=district(stop,ctx,station,origin,materials,workshop);
    for(let j=0;j<4;j++){
      if(ctx.free&&station.id==='town1'&&j===2)continue;
      stall(12.2+j%2*.726,7.38*j-2,j%2?.18:-.08,j);
    }
    if(!streets)for(let j=0;j<9;j++)circularHouse(23+8*(j%2),9.81*j-30,Math.sin(j)*.63);
  }else if(gate){
    lodgeHouse(15.7,9,.05,false);
    const posts=newBuilding(6.2,18,PI/2);
    if(posts){
      const {box,log,beam,finish}=posts;
      for(const k of [-1,1]){
        const x=k*4.76-6.2;
        log(V(x,-1.3,0),V(x,5.13,0),.32,oak);
        box('stone',0x93705a,x,.74,0,1.126,2.51,1.174);
        for(let j=0;j<3;j++)beam('cloth',j===1?0xe7c28a:tint,V(x,2.32+j*.121,0),V(x,2.42+j*.121,0),.341,.345,10);
      }
      box('wood',dark,-6.2,4.64,0,11.24,.89,.47);finish();
    }
  }else{
    parking(stop,materials,workshop,ctx,right,id);
    lodgeHouse(19.02,7.49,.117,true);
    const round=lodge&&id%3===1;
    for(const k of sides)for(let j=0;j<3;j++){
      const x=24+6.1*j,u=7.49+k*(18.5+j*13),yaw=k*.375;
      if(round)circularHouse(x,u,yaw);else lodgeHouse(x,u,yaw,false);
    }
  }
  return {group:stop,dispose(){
    if(ctx.free&&station.id==='town1')delete ctx.table;
    stop.traverse(m=>{
      m.geometry?.dispose();
      if(m.isInstancedMesh)m.dispose();
      if(m.userData.disposeMap)m.material.map?.dispose();
      if(m.material&&m.material!==plate&&!Object.values(materials).includes(m.material))m.material.dispose();
    });
    stop.removeFromParent();plate.map.dispose();plate.dispose();
  }};
}

export function sites(scene,ctx,foliage){
  const materials=kit(),cache=new Map(),atlas=borderAtlas();
  for(const [name,source] of [['hedge',foliage.leaves],['hedgeDepth',foliage.leafDepth]]){
    const m=source.clone();
    m.map=atlas;m.onBeforeCompile=source.onBeforeCompile;
    m.customProgramCacheKey=source.customProgramCacheKey;materials[name]=m;
  }
  materials.blades=foliage.blades;
  const choices=ctx.stops.filter(p=>!(ctx.free&&(p.id==='gate0'||p.id==='sarova'))&&['gate','camp','lodge','hotel','village'].includes(p.type));
  return {
    update(x,z){
      for(const loc of choices){
        const p=ctx.along(loc.s),d=Math.hypot(p.x-x,p.z-z);
        const extent=ctx.free&&loc.type==='village'?615:330;
        if(d<extent&&!cache.has(loc))cache.set(loc,buildSite(scene,ctx,loc,materials));
        const building=cache.get(loc);
        if(!building)continue;
        building.group.visible=d<extent;
        if(d>extent+120){building.dispose();cache.delete(loc)}
      }
    },
    dispose(){
      for(const b of cache.values())b.dispose();
      for(const m of Object.values(materials)){m.map?.dispose();m.dispose()}
      cache.clear();
    }
  };
}
