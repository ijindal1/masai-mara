// Savanna vegetation. All positions are in world metres. Branches, branchlets and
// the fans of leaves attached to their tips share one travelling gust field.
import * as THREE from 'three';
import {windField,windUniform} from './wind-field.js';
import {fineLayer} from './view-layers.js';
import {thornFoot} from './entry.js';
import {gateBrush} from './browse-line.js';
import {onTrail} from './migration-paths.js';
import {fromGate} from './entry.js';
import {nestPosition} from './garden-walk.js';
import {densityAt} from './worldcover.js';
import {timber} from './timber.js';
import {oldThorn,openThorn} from './umbrella.js';
import {weatheredBark} from './bark.js';
import {sprayLight} from './sprays.js';
import {scans} from './surfaces.js';
import {gardenSpace,links} from './camp-layout.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const TAU = Math.PI * 2;
const { sin, cos, floor } = Math;
const polar = (a, d, h = 0) => V(cos(a)*d, h, sin(a)*d);
function noiseSource(seed) {
  let n = seed >>> 0;
  return (lo=0, hi=1) => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0;
    return lo + (hi - lo) * (n / 4294967296);
  };
}

// A periodic field of furrows, cracks, mossy flakes and grain along the stem.
function makeBark() {
  const rand = noiseSource(909);
  const lattice = Float32Array.from({ length: 256 * 256 }, () => rand());
  function noise(x, y, w, h) {
    const i = floor(x*w), j = floor(y*h);
    const a = x*w - i, b = y*h - j;
    const r0 = (j & (h-1)) * 256, r1 = ((j+1) & (h-1)) * 256;
    const u0 = i & (w-1), u1 = (i+1) & (w-1);
    return (lattice[r0+u0]*(1-a)+lattice[r0+u1]*a)*(1-b)
         + (lattice[r1+u0]*(1-a)+lattice[r1+u1]*a)*b;
  }
  const width = 256, height = 512;
  const rgb = new Uint8ClampedArray(width*height*4);
  for (let y=0;y<height;y++) for (let x=0;x<width;x++) {
    const u=x/width, v=y/height;
    const twist=u + noise(u,v,8,8)*.048 + noise(u,v,32,16)*.013;
    const coarse=noise(twist,v,32,8), fine=noise(twist,v,128,32);
    const lichen = Math.max(0,noise(u,v,16,32)*.67+noise(u,v,64,128)*.43-.67)*200;
    const crease = Math.abs(noise(twist,v,32,16)-.5)<.075 ? 50 : 0;
    const grey = 106 + 120*coarse + 94*fine - crease + rand(-38,38);
    const idx=(x+y*width)*4;
    rgb[idx]=grey+lichen*.4; rgb[idx+1]=grey*.94+lichen;
    rgb[idx+2]=grey*.88+lichen*1.2; rgb[idx+3]=255;
  }
  const tex = new THREE.DataTexture(new Uint8Array(rgb.buffer),width,height);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = tex.needsUpdate = true;
  return tex;
}

// Draw sixteen asymmetric sprays. The first twelve have narrow paired pinnate
// leaves. The last row is larger, elliptic and darker for the understory.
function makeLeafAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d'), rnd=noiseSource(187);
  const line=(x,y,u,v,w) => {
    ctx.strokeStyle='#816745'; ctx.lineWidth=w;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
  };
  function leaflet(x,y,a,s,dense) {
    const length=rnd(5,10)*s, width=length*rnd(.32,.56);
    const light = Math.min(252,floor(234-y*.29+rnd(-55,39)));
    ctx.fillStyle='rgb('+(light-rnd(0,11))+','+light+','+(light-rnd(0,19))+')';
    ctx.beginPath();ctx.ellipse(x,y,length,width,a,0,TAU);ctx.fill();
    if (dense && rnd()>.5) {
      ctx.strokeStyle='#ffffdd66';ctx.lineWidth=.85;
      ctx.beginPath();ctx.moveTo(x-length*cos(a),y-length*sin(a));ctx.lineTo(x+length*.4*cos(a),y+length*.4*sin(a));ctx.stroke();
    }
  }
  for(let tile=0;tile<16;tile++) {
    const dense=tile>=12;
    ctx.save();ctx.translate((tile%4)*256,floor(tile/4)*256);
    ctx.beginPath();ctx.rect(3,3,250,250);ctx.clip();
    const bias=rnd(-21,21);
    for(let i=0;i<5;i++) {
      const x=128 + (i-2)*36+rnd(-11,11)+bias*.48;
      const y=rnd(38,114)+Math.abs(i-2)*13;
      const midX=(x+128)*.5+rnd(-26,26), midY=(y+250)*.5;
      line(128,250,midX,midY,4);line(midX,midY,x,y,2.2);
      for(let twig=0;twig<7;twig++) {
        const t=1-twig*.1;
        const ax=t>.5?x+(midX-x)*(2-2*t):128+(midX-128)*2*t;
        const ay=y*t+(1-t)*250, a=-Math.PI*.5+(x-128)*.004+(twig%2===0?-1:1)*rnd(.34,1.25);
        const bx=Math.min(229,Math.max(27,ax+cos(a)*rnd(23,66)));
        const by=Math.max(25,ay+sin(a)*rnd(24,56));
        line(ax,ay,bx,by,1.8);
        for(let j=0;j<6;j++) {
          const q=(j+1)*.16;
          for(const side of [-1,1]) {
            const dir=a+side*rnd(.48,1.3), len=rnd(3,13);
            leaflet(ax+(bx-ax)*q+len*cos(dir),ay+(by-ay)*q+len*sin(dir),dir,
              dense?rnd(1.15,1.8):rnd(.72,1.21),dense);
          }
        }
      }
    }
    ctx.restore();
  }
  const atlas=new THREE.CanvasTexture(canvas);
  atlas.colorSpace=THREE.SRGBColorSpace;
  atlas.anisotropy=2;
  return atlas;
}

import {horizonLight} from './air.js';
let branchAtlas,trunkMap;
function materials(clock,sky=null) {
  const atlas=branchAtlas??=makeLeafAtlas(), bark=trunkMap??=makeBark();
  const wood = new THREE.MeshLambertMaterial({map:bark, vertexColors:true});
  const alphaTest=.337;
  const leaves = new THREE.MeshLambertMaterial({map:atlas,vertexColors:true,
    side:THREE.DoubleSide,alphaToCoverage:true,alphaTest});
  const leafDepth = new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,
    map:atlas, side:THREE.DoubleSide,alphaTest});
  const woodDepth = new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
  const blades = new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  // Each group stores already-transformed vertices, including the shadow pass.
  for (const mat of [wood,leaves,woodDepth,leafDepth,blades]) {
    mat.onBeforeCompile = shader=>{
      shader.uniforms.uFloraTime=clock;
      shader.uniforms.windStrength=windUniform(clock);
      shader.vertexShader=windField+'uniform float uFloraTime;\nattribute vec2 flex;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 fieldPosition=position;
        #ifdef USE_INSTANCING
          fieldPosition=(instanceMatrix*vec4(position,1.)).xyz;
        #endif
        float wave = windPhase(fieldPosition.xz,uFloraTime)-.61;
        float gust = .33+.84*windStrength;
        float sway = .044*windStrength+sin(wave)*.095+sin(wave*1.32+position.z*.76)*.046;
        float ripple = sin(uFloraTime*4.7 + dot(position,vec3(2.8,3.7,-2.05)));
        float amplitude = flex.x*sway + flex.y*ripple*.053;
        vec2 direction=downwind;
        #ifdef USE_INSTANCING
          direction=vec2(dot(instanceMatrix[0].xz,direction),dot(instanceMatrix[2].xz,direction));
          direction=normalize(direction);
        #endif
        transformed.xz += direction*amplitude*gust;
        transformed.y += (amplitude*.36 + flex.y*sin(wave*3.8+position.x)*.032)*gust;
      `);
      if(mat===wood||mat===leaves)horizonLight(shader,sky);
      if(mat===wood&&scans.bark)weatheredBark(shader,scans.bark);
      if(mat===leaves||mat===leafDepth)sprayLight(shader,scans.thorn,mat===leafDepth,scans.brush);
      if(mat===leaves) {
        // Sample the light as though it falls on a porous volume. Each side of
        // each fan has the same normals. A little skylight filters through it.
        shader.fragmentShader=shader.fragmentShader
          .replace('#include <normal_fragment_begin>',THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
          .replace('#include <opaque_fragment>',`
            outgoingLight += diffuseColor.rgb * vec3(.071,.087,.123);
            #include <opaque_fragment>
          `);
      }
    };
    mat.customProgramCacheKey=()=>'acacia-1-'+mat.id;
  }
  return {wood,leaves,woodDepth,leafDepth,blades};
}

// Merge each grove by material, so there are never draw calls per branch.
class Batch {
  p=[]; n=[]; c=[]; uv=[]; flex=[]; index=[[],[],[]];
  add(p,n,c,shade,u,v,f,r=0) {
    this.p.push(p.x,p.y,p.z);
    this.n.push(n.x*127,n.y*127,n.z*127);
    this.c.push(c.r*shade*255,c.g*shade*255,c.b*shade*255);
    this.uv.push(u,v); this.flex.push(f,r);
  }
  quad(i,j,k,l,detail=0) {this.index[detail].push(i,j,l,j,k,l);}
  // Make contiguous buffers once. The worker can hand them directly to
  // the renderer, or a smaller garden batch can use them immediately.
  buffers(){
    if(!this.p.length)return null;
    const [outline,branches,buds]=this.index,ix=outline.concat(branches,buds);
    return {p:new Float32Array(this.p),n:new Int8Array(this.n),
      c:new Uint8Array(new Uint8ClampedArray(this.c).buffer),uv:new Float32Array(this.uv),
      flex:new Float32Array(this.flex),index:this.p.length/3>65535?new Uint32Array(ix):new Uint16Array(ix),
      ranges:[outline.length,outline.length+branches.length,ix.length]};
  }
  commit(root,name,mat,depth,near){plantBatch(this.buffers(),root,name,mat,depth,near)}
}
export function plantGeometry(buffers){
  if(!buffers)return;
  const geometry=new THREE.BufferGeometry();
  const {p,n,c,uv,flex,index,ranges}=buffers;
  geometry.setAttribute('position',new THREE.BufferAttribute(p,3));
  geometry.setAttribute('normal',new THREE.BufferAttribute(n,3,true));
  geometry.setAttribute('color',new THREE.BufferAttribute(c,3,true));
  geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  geometry.setAttribute('flex',new THREE.BufferAttribute(flex,2));
  geometry.setIndex(new THREE.BufferAttribute(index,1));
  geometry.userData.ranges=ranges;
  geometry.computeBoundingSphere();geometry.boundingSphere.radius+=.28;
  return geometry;
}
function plantBatch(buffers,root,name,mat,depth,near){
  const geometry=plantGeometry(buffers);
  if(!geometry)return;
  const mesh=new THREE.Mesh(geometry,mat);
  mesh.name=name;mesh.matrixAutoUpdate=false;
  mesh.receiveShadow=mesh.castShadow=near;
  mesh.customDepthMaterial=depth;
  // In the small mirrors the last twigs are less than a pixel across.
  // Restore the actual distance level before the shadow and main passes.
  if(near&&name==='Bark'){
    let limit;
    mesh.onBeforeRender=(renderer,scene,camera)=>{
      limit=geometry.drawRange.count;
      if(!camera.layers.isEnabled(fineLayer))geometry.drawRange.count=Math.min(limit,buffers.ranges[1]);
    };
    mesh.onAfterRender=()=>{geometry.drawRange.count=limit};
  }
  root.add(mesh);
}
const sunTip = new THREE.Color(0xbaa366), shadeLeaf = new THREE.Color(0x283e38);
function grove(seed,{wood,leaves,form=null}) {
  const r=noiseSource(seed), shape=noiseSource(seed*43);
  const choose=arr=>arr[floor(r()*arr.length)];
  const colour=arr=>new THREE.Color(choose(arr));
  let bark,leaf,support=false;
  // Transport the ring tangent along an irregular stem. Rings have a little
  // fluting, especially at ground level where smaller roots splay off.
  function limb(path,radii,count,flex0,flex1,ledge) {
    form?.branch(path,radii,flex0,flex1);
    const detail=flex0>=.55||flex1===0 ? 2 : flex0>.12 ? 1 : 0;
    // Keep actual fork points on the centreline as we round the larger bends.
    if (count >= 6 && path.length > 2) {
      const spline = new THREE.CatmullRomCurve3(path);
      path = spline.getPoints(2*(path.length-1));
      radii = path.map((_,i)=>i%2 ? (radii[(i-1)/2]+radii[(i+1)/2])*.5 : radii[i/2]);
      for(let j=1;j<path.length;j+=2){
        const stagger=.035*path[j-1].distanceTo(path[j+1]);
        path[j].add(polar(shape(0,TAU),stagger,shape(-stagger,stagger)));
      }
    }
    if(ledge){
      // Resolve the edges of the worn bough, including the irregular lip
      // of bark above the side exposed to the jeep's camera.
      const points=[],widths=[];
      for(let j=1;j<path.length;j++){
        const steps=path[j].x>1&&path[j].x<4.3?4:1;
        for(let i=0;i<steps;i++){
          points.push(path[j-1].clone().lerp(path[j],i/steps));
          widths.push(THREE.MathUtils.lerp(radii[j-1],radii[j],i/steps));
        }
      }
      path=points.concat(path.at(-1));radii=widths.concat(radii.at(-1));
    }
    const axis=V(0,0,0), u=V(0,0,0), v=V(0,0,0);
    const first=wood.p.length/3;
    let along = r(), seed = r()*TAU;
    for(let i=0;i<path.length;i++) {
      const t=i/(path.length-1), p=path[i], radius=radii[i];
      axis.subVectors(path[Math.min(i+1,path.length-1)],path[Math.max(i-1,0)]).normalize();
      if(!i) u.copy(Math.abs(axis.x)>.91?UP:V(1,0,0));
      u.addScaledVector(axis,-axis.dot(u)).normalize();
      v.crossVectors(axis,u);
      if(i)along+=p.distanceTo(path[i-1])/(.4+radii[0]*4);
      for(let k=0;k<=count;k++) {
        const a=k*TAU/count;
        const normal=u.clone().multiplyScalar(cos(a)).addScaledVector(v,sin(a));
        const s=along*TAU;
        const age=count>8?.044:count>4?.023:0;
        const wound=age*(.69*sin(9*a+s+seed)+sin(3*a-1.7*s+sin(4.1*s))+.56*cos(11*a-6.7*s));
        const flute=1+.09*sin(4*a+seed+1.6*t)+.045*sin(7*a+seed)+.043*cos(2*a+seed+5*t)+wound;
        const pos=p.clone().addScaledVector(normal,flute*radius);
        if(ledge){
          // The worn centre of this old bough is nearly flat. Use the
          // same surface as the pads while keeping the fluted underside.
          const u=THREE.MathUtils.smoothstep(p.x,.69,1.05)*(1-THREE.MathUtils.smoothstep(p.x,3.92,4.22));
          const wear=u*THREE.MathUtils.smoothstep(normal.y,.11,.71);
          const z=Math.max(0,Math.abs(pos.z-.048)-.146);
          const rib=Math.abs(pos.z-.048);
          const swell=THREE.MathUtils.smoothstep(rib,.118,.192);
          const flake=.024*sin(9.7*p.x+sin(48.*pos.z))+.013*cos(17*p.x+83*pos.z)
            +.008*sin(71*p.x+32*pos.z)+.004*cos(96*p.x+31*pos.z);
          const contour=ledge-.004-.003*sin(p.x*11+pos.z*9)-1.75*z*z/radius+swell*(.014+flake);
          pos.y=THREE.MathUtils.lerp(pos.y,contour,wear);
          normal.lerp(UP,wear*(1-THREE.MathUtils.smoothstep(z,.00,.095)));
          normal.x+=swell*wear*(.086*cos(31*p.x)+.11*sin(61*p.x+24*pos.z));
          normal.normalize();
        }
        wood.add(pos,normal,bark,(flute-.26)*1.38*(.82+t*.26),k/count,along,flex0+(flex1-flex0)*t);
        if(i&&k) {
          const j=first+(i-1)*(count+1)+k-1;
          wood.quad(j,j+1,j+count+2,j+count+1,detail);
        }
      }
    }
    if (count >= 6) {
      const cap=wood.p.length/3;
      const tip=path.at(-1).clone().addScaledVector(axis,radii.at(-1)*.22);
      wood.add(tip,axis,bark,.88,.5,along,flex1);
      for(let i=cap-count-1;i<cap-1;i++) wood.index[detail].push(i,i+1,cap);
    }
  }

  // A pair of leaves may face up, out, or down. Each textured fan has an
  // independent angle, and tilts more at the tip than at the wood.
  function fan(p,angle,width,length,lift,shade,flex,shrub=false,detail=0) {
    const tile=shrub?12+floor(r()*4):floor(r()*12);
    const u=(tile%4)/4,v=(3-floor(tile/4))/4;
    const q=polar(angle,length*cos(lift),length*sin(lift)).add(p);
    form?.leaf(p,q,width,length);
    const right=polar(angle+Math.PI/2,width*.5,r(-.12,.12)*width);
    const normal=polar(angle,.64,r(.31,1.18)).normalize();
    const baseNormal=polar(angle,.87,r(-.24,.48)).normalize();
    const i=leaves.p.length/3;
    const ripple=Math.min(1,length)*r(.68,1.28);
    // Fresh tips and older, sun-browned sprays make broad patches of colour.
    const flush=.5+.3*sin(.84*p.x-.59*p.z+.53*p.y)+.2*sin(p.z*3.5+2.4*p.y);
    const tip=leaf.clone().lerp(sunTip,flush**5*.65);
    const shadow=leaf.clone().lerp(shadeLeaf,.46);
    leaves.add(p.clone().sub(right),baseNormal,shadow,shade*.62,u,v,flex);
    leaves.add(p.clone().add(right),baseNormal,shadow,shade*.62,u+.25,v,flex);
    leaves.add(q.clone().add(right),normal,tip,shade*1.18,u+.25,v+.25,flex,ripple);
    leaves.add(q.clone().sub(right),normal,tip,shade*1.18,u,v+.25,flex,ripple);
    leaves.quad(i,i+1,i+2,i+3,detail);
    if(support){
      // A smaller side spray is oblique to the first, carrying the
      // fine leaflets when the larger bough is seen edge on.
      if(detail===0){
        const out=polar(angle-1.179,length*.64* Math.cos(lift-.25),length*.641*sin(lift-.25)).add(p);
        const side=polar(angle+.392,width*.394,width*.11);
        const l=leaves.p.length/3,b=tile%2?.5:0;
        leaves.add(p.clone().sub(side),baseNormal,shadow,shade*.54,b,.25,flex);
        leaves.add(p.clone().add(side),baseNormal,shadow,shade*.672,b+.25,.25,flex);
        leaves.add(out.clone().add(side),normal,tip,shade*1.14,b+.25,.5,flex,ripple*.636);
        leaves.add(out.clone().sub(side),normal,tip,shade*1.24,b,.5,flex,ripple*.636);
        leaves.quad(l,l+1,l+2,l+3,1);
      }
      // A fan becomes very narrow edge-on. Model the actual supporting
      // twig from the branch to the fork in the leaf spray. Its tip shares
      // the sheet's flex instead of trailing a separate wind cycle.
      const end=p.clone().lerp(q,.57);
      const thin=Math.min(.013,.0146*length+.002);
      const run=q.clone().sub(p).normalize();
      const spine=run.clone().cross(right).normalize();
      const across=right.clone().normalize();
      const n=wood.p.length/3;
      for(let j=0;j<3;j++){
        const offset=across.clone().multiplyScalar(cos(TAU*j/3)).addScaledVector(spine,sin(TAU*j/3));
        const a=p.clone().addScaledVector(run,-thin*1.44).addScaledVector(offset,thin);
        const b=end.clone().addScaledVector(offset,.003);
        wood.add(a,offset,bark,.917,j*.036,.028,flex);
        wood.add(b,offset,bark,1.16,j*.036,.39,flex,.33*ripple);
        const next=n+2*((j+1)%3);
        wood.quad(n+j*2,next,next+1,n+j*2+1,detail);
      }
    }
  }

  function palettes(green) {
    bark=colour([0x847366,0x574c46,0x684d3f,0x776b60,0x958573]);
    leaf=colour(green?[0x657651,0x627b46,0x465f3c,0x587948,0x7c8650]:
      [0x747c51,0x968455,0x5d6942,0x79885f,0x5e6635,0x82814a,0x6b7355]);
  }

  function acacia(base,h,spread,angle,rich=true,green=false,habit=null) {
    palettes(green);
    if(habit){
      leaf=new THREE.Color(habit.leaf);
      bark=new THREE.Color(habit.bark);
    }
    support=rich&&Boolean(habit?.open||habit?.ancient);
    if(rich&&habit?.open&&!habit.lowFork)return openThorn({base,h,spread,angle,r,limb,fan,rich,habit});
    if(!habit?.lowFork&&rich&&(habit?.ancient||habit?.seed===5917||!habit&&spread>.865&&!green)){
      return oldThorn({base,h,spread,angle,r,limb,fan,rich,flush:habit?.flush,lean:habit?.lean,thin:habit?.thin});
    }
    const growth=habit&&(rich||habit.lowFork)?timber(h,noiseSource(seed*163+617),limb,fan):null;
    const stem=growth?.form??limb;
    const leaned=polar(angle,h*(habit?.lean??r(.07,.15))), size=h*r(.029,.046)*(habit?.thin??1);
    const width=spread*h, trunkTop=h*(habit?.fork??r(.27,.44));
    const arch=habit?.arch??shape(.11,.283), slope=habit?.slope??shape(.012,.11);
    const openCrown=habit?.width>1;
    const trunk=[base.clone().addScaledVector(UP,-.22)];
    const trunkR=[size*1.52];
    for(let i=1;i<=6;i++){
      const f=i/6;
      trunk.push(base.clone().addScaledVector(leaned,f).addScaledVector(UP,trunkTop*f)
        .add(polar(angle+1.5,h*(sin(f*5)*.027+r(-.009,.009)))));
      trunkR.push(size*(1.32-.56*f+(i===6 ? .1 : 0)));
    }
    limb(trunk,trunkR,rich?11:7,0,.026);
    if(green&&base.x===6.3&&base.z===-26)grove(31555,{wood,leaves}).overWater(trunk[3]);
    if(rich) for(let j=0;j<5;j++){
      const a=angle+TAU*j/5+r(-.3,.3), tip=polar(a,size*r(2,4),-.15);
      limb([trunk[1],base.clone().addScaledVector(tip,.47).addScaledVector(UP,.2),base.clone().add(tip)],
        [size*.69,size*.51,.04],6,0,0);
    }
    if(habit?.lowFork){
      const p=habit.lowFork;
      const a=trunk[5],b=a.clone().lerp(p,.43).add(V(-.05,.27,.16));
      const mid=b.clone().lerp(p,.53).add(V(.04,.17,.05));
      stem([a,b,mid,p],[.108,.069,.047,.021],9,0,.001);
      for(const s of [-1,1]){
        const elbow=mid.clone().add(V(.046,.39,s*.529));
        const tip=elbow.clone().add(V(-.064,.067,s*.48));
        limb([mid,elbow,tip],[.034,.027,.005],6,.01,.15);
        for(let k=0;k<13;k++){
          const q=elbow.clone().lerp(tip,k/13);
          fan(q,r(0,TAU),r(.26,.64),r(.22,.51),r(.1,.84),r(.79,1.19),.19);
        }
      }
    }
    const centre=trunk[6].clone().addScaledVector(leaned,.56);
    // The edge of the crown is much lower than the centre. Several independent
    // fans share the outline of an umbrella, with gaps between their tips.
    const crown=(a,d,delta=0)=>polar(a,d*width).add(centre).setY(
      base.y+h*(.94-arch*d*d+delta+slope*cos(a-angle)+.033*sin(a*3.7)));
    const major=rich?5:4, snags=[];
    for(let i=0;i<major;i++){
      const a=angle+TAU*i/major+r(-.31,.31);
      const start=i===0?trunk[4]:trunk[6];
      const centreStem=i===major-1;
      const extent=centreStem ? .28 : r(.68,.91);
      const elbow=crown(a,extent*(openCrown?.41:.49), r(-.325,-.135));
      const mid=start.clone().lerp(elbow,.45).add(polar(a+1.57,r(-.05,.05)*h,r(-.07,.03)*h));
      if(openCrown)mid.addScaledVector(UP,h*.04);
      const joint=start.clone().lerp(mid,.34).add(polar(a,r(.018,.068)*h));
      // Upward growth resumes at the outer side of a kink. The long
      // crooked side bough splits well below the short crown leaders.
      const shear=sin(3.7*a+i*13.7);
      joint.add(polar(a+1.57,shear*h*.029,cos(a*5)*h*.022));
      mid.add(polar(a+1.57,-shear*h*.031,cos(a*4.37+i)*h*.031));
      const leader=size*r(.29,.595);
      stem([start,joint,mid,elbow],[leader*1.24,leader,leader*.84,leader*.616],rich?8:5,.02,.17);

      const twos=rich?4:3;
      for(let j=0;j<twos;j++){
        const b=a+((j+.5)/twos-.5)*TAU/major*1.2+r(-.2,.2);
        const joint2=j===0?mid:j===1?growth?joint:mid.clone().lerp(elbow,.49):elbow;
        const d=extent*(j===0 ? .57 : 1)*r(.82,1.08);
        const tip=crown(b,d,openCrown?r(-.13,-.055):r(-.18,-.06));
        const bend=joint2.clone().lerp(tip,.54).add(polar(b+1.57,r(-.084,.084)*h,-r(0,.07)*h));
        const rad=leader*r(.34,.63);
        const forkFlex=j===0 ? .12 : .17;
        stem([joint2,bend,tip],[rad,rad*.57,rad*.313],rich?6:4,forkFlex,.38);
        if (rich && shape()<.42) snags.push([bend,b+shape(-1.4,1.4),rad*.35]);
        const threes=rich?5:3;
        for(let k=0;k<threes;k++){
          const c=b+k*2.4+r(-.44,.44);
          const end=tip.clone().add(polar(c,h*r(.05,.235),h*(openCrown?r(.018,.102):r(.016,.134))));
          const joint3=k===0?bend:tip;
          const f=joint3.clone().lerp(end,.49).add(polar(c+1.57,r(-.045,.045)*h,-.02*h));
          limb([joint3,f,end],[rad*.59,rad*.25,rad*.09],rich?4:3,k===0 ? (forkFlex+.38)*.5 : .38,.72);
          if(r()<.065) continue;
          const collar=rich?4:2;
          for(let q=0;q<collar;q++){
            const tw=c+q*2.4+r(-.55,.55);
            const source=q===0?f:end;
            const bud=source.clone().add(polar(tw,h*r(.04,.12),h*r(.012,.074)));
            // Simpler trees start their foliage directly on the twig.
            if(rich) limb([source,bud],[rad*.24,rad*.06],3,q===0 ? .55 : .72,.92);
            else bud.copy(source);
            const light=THREE.MathUtils.clamp(.96+((bud.y-base.y)/h-.86)*1.65,.52,1.36)*r(.86,1.19);
            const L=(rich?r(.061,.153)*h:r(.127,.235)*h)*(habit?.flush??1);
            const count=rich?4:6;
            for(let s=0;s<count;s++){
              const rise=s===0?r(.9,1.36):r(-.35,.76);
              const detail=s===0||(!rich&&s===3) ? 0 : s%2===0 ? 1 : 2;
              fan(bud,tw+TAU*s/count+r(-.5,.5),L*r(.97,1.53),L*r(.65,1.05),rise,light*r(.82,1.26),.92,false,detail);
            }
          }
        }
      }
    }
    growth?.fray();
    // Exposed dry side shoots feather the lower edge of the crown.
    for(const [base,a,diam] of snags) {
      const elbow=base.clone().add(polar(a,h*r(.052,.14),h*r(-.053,.047)));
      const tip=elbow.clone().add(polar(a+r(-.58,.58),h*r(.028,.11),h*r(.01,.11)));
      limb([base,elbow,tip],[diam,diam*.56,diam*.16],4,.27,.55);
      for (const side of [-1,1]){
        const fork=elbow.clone().add(polar(a+side*r(.55,1.3),h*.051,h*r(-.035,.038)));
        const end=fork.clone().add(polar(a+side*r(.3,2),h*.044,h*r(.004,.059)));
        limb([elbow,fork,end],[diam*.26,diam*.17,.003],3,.42,.55);
      }
    }
  }

  function reducedTree(form,rich,habit){
    leaf=new THREE.Color(habit.leaf);
    bark=new THREE.Color(habit.bark);
    form.reduce(rich,limb,fan,r);
  }

  // Simplified distant skeletons still have a front, a back and a fork,
  // so a different outline is visible from the road and through the side.
  function distant(base,h,rich,green=false,habit=null) {
    palettes(green || r()<.21);
    if(habit){
      leaf=new THREE.Color(habit.leaf);
      bark=new THREE.Color(habit.bark);
    }
    const a=habit?.angle??r(0,TAU),span=(habit?.width??r(.49,.94))*h;
    const knee=base.clone().add(polar(a,h*(habit?.lean??.164)*.5,h*(habit?.fork?habit.fork*.6:.25)));
    const joint=knee.clone().add(polar(a+(habit ? .41 : 1.18),h*(habit?.lean??.1514)*.7,h*(habit?.fork?habit.fork*.4:.19)));
    const thick=h*r(.024,.041);
    limb([base.clone().addScaledVector(UP,-.21),knee,joint],[thick*1.32,thick,thick*.75],rich?5:3,0,.08);
    const n=habit&&rich?8:rich?7:4;
    for(let i=0;i<n;i++) {
      const b=a+TAU*i/n+r(-.36,.36);
      const d=i===0 ? .11 : r(.31,.83);
      const height=habit?.fork?(.91-habit.fork-habit.arch*d*d+habit.slope*cos(b-a)+r(-.07,.03)):r(.415,.484)-d*.15;
      const tip=joint.clone().add(polar(b,span*d,h*height));
      const start=i===1?knee:joint;
      const mid=start.clone().lerp(tip,.5).add(polar(b+.4,thick,r(-.06,.03)*h));
      limb([start,mid,tip],[thick*.64,thick*.38,.013],3,.08,.61);
      const brightness=r(.67,1.13);
      const layers=habit?(rich?15:8):rich?13:6;
      for (let j=0;j<layers;j++) {
        const angle=b+j*2.3999;
        let root=tip;
        if(rich&&j%2) {
          root=tip.clone().add(polar(angle,h*.14,r(-.042,.067)*h));
          limb([tip,root],[.043,.006],3,.61,.81);
        }
        fan(root,angle,span*r(.56,.97),h*r(.157,.302),r(-.32,1.25),brightness,.72);
      }
    }
  }

  // Fine tips sit on forked grey-brown twigs. Split the outer sprays
  // around their own axes so a drive past the bush reveals new gaps.
  function brushTip(middle,end,angle,h,shade){
    const turn=angle+r(-1.273,1.491),up=r(.017,.168)*h;
    const stem=middle.clone().lerp(end,.683).add(polar(turn,.119*h,.077*h));
    const tip=stem.clone().add(polar(turn,r(.088,.239)*h,up));
    limb([middle,stem,tip],[.0058*h,.0039*h,.0011*h],3,.19,.348);
    fan(tip,turn,h*r(.164,.362),h*r(.172,.344),r(.05,1.17),shade*r(.72,1.38),.354,true,1);
    const bud=stem.clone().add(polar(turn-2.14,.087*h,.162*h));
    limb([stem,bud],[.003*h,.0012*h],3,.289,.344);
    fan(bud,turn+1,h*.284,h*.344,r(-.37,1.32),shade*r(.81,1.32),.344,true,1);
    if(r()<.65)fan(bud,turn+2.86,h*.269,h*.287,r(-.77,.97),shade,.344,true,2);
  }
  function scrub(base,h,rich,grounded=false) {
    palettes(true);
    leaf=colour([0x4c5632,0x7e8446,0x626d48,0x78723f,0x847e3c,0x75843c]);
    const start=base.clone().addScaledVector(UP,-.054),n=rich?12:6;
    const angle=r()*TAU;
    for(let i=0;i<n;i++) {
      const a=angle+i*2.4;
      const width=r(.07,.68);
      const end=base.clone().add(polar(a,width*h,(r(.52,.86)-width*.35)*h));
      if(rich) {
        const middle=start.clone().lerp(end,.53).add(polar(a+1.4,h*.123,-h*.07));
        limb([start,middle,end],[.019*h,.012*h,.004*h],3,0,.24);
        fan(middle,a,r(.54,.82)*h,r(.36,.6)*h,r(-.32,1.52),.697,.20,true);
        if(h>.62)brushTip(middle,end,a,h,.84+(end.y-base.y)*.31/h);
      }else if(grounded) {
        // The garden is visible at eye height, including underneath the hedge.
        limb([start,end],[.024*h,.007*h],3,0,.24);
        fan(start,a,h*.57,h*.62,.58,.74,.04,true);
      }
      const fans=rich?5:3;
      for(let j=0;j<fans;j++){
        const d=a+TAU*j/fans+r(-.48,.48);
        fan(end,d,h*r(.336,.526),h*r(.254,.528),j===0?r(.714,1.342):r(-.64,.86),
          r(.72,1.12)*(.66+(end.y-base.y)/h*.56),.24,true,rich && j>1 ? 2 : 0);
      }
    }
  }

  // Thorn bushes grow outwards from the litter, with shaded lower boughs
  // hiding the woody centre. Each elliptic mound varies its height, spread
  // and the balance of green shoots versus dry twig tips.
  function thorn(h,spread,tone) {
    leaf=new THREE.Color(tone);
    bark=new THREE.Color(0x574137);
    const base=V(0,-.094*h,0),phase=r(0,TAU);
    for(let j=0;j<8;j++){
      const a=phase+j*2.398+r(-.34,.34),d=j<2?r(.02,.22):r(.34,.74);
      const tip=polar(a,h*spread*d,h*(.79-.62*d*d+r(-.22,.05)));
      limb([base,tip],[h*.031,.009],3,0,.26);
      fan(base,a,h*spread*.91,h*.82,.69,.71,.13,true);
      if(j%2||j===2)brushTip(base.clone().lerp(tip,.39),tip,a,h,.858+tip.y/h*.42);
      for(let k=0;k<4;k++){
        const b=a+k*1.61+r(-.65,.65);
        fan(tip,b,r(.47,.99)*h*spread,h*r(.38,.63),k===0?r(.69,1.44):r(-1.17,.38),
          r(.71,1.29)*(.66+tip.y/h*.60),.24,true);
      }
    }
  }
  // A mature tree on the bank. Its low bough is shared with the paw
  // solver. The canopy forks behind it so that a clear sight line is
  // possible through the leaves, even at the height of a passenger.
  function riverside(top,fill){
    palettes(true);
    bark=new THREE.Color(0xa09a89);
    const limbAt=(path,width,n=9,a=.002,b=.028)=>limb(path.map(p=>V(...p)),width,n,a,b);
    const main=[[-.54,-.5,-1.23],[-.31,.24,-1.08],[.037,.95,-.83],[-.12,1.76,-.55],
      [-.25,2.16,-.54],[-.4,3.01,-.66],[-.27,3.85,-.82],[-.44,4.29,-1.24],[.18,5.4,-1.8]];
    limbAt(main,[.862,.698,.551,.485,.574,.386,.344,.281,.173],19);
    for(let i=0;i<9;i++){
      const a=i*TAU/9;
      const tip=polar(a,r(1.4,3.45),-.22).add(V(-.41,0,-1.1));
      limb([V(-.24,.97,-.92),V(-.43,.11,-1.1).lerp(tip,.341),tip],[r(.19,.37),.198,.038],8,0,.018);
    }
    // Transport a roughly circular cross-section at a fixed upper edge.
    const spine=[[-.24,1.93,-.54,.487],[.197,2.33,-.27,.428],
      [.616,2.51,-.071,.383],[.844,top-.353,.017,.353]];
    for(let j=0;j<=17;j++){
      const u=j/17,w=.336-.131*u+.011*sin(u*19);
      spine.push([.996+2.88*u,top-w+.011*sin(14*u),.029+.026*sin(9*u),w]);
    }
    spine.push([4.101,2.884,-.028,.193],[4.42,2.911,-.62,.175],[4.692,3.531,-1.14,.128],
      [5.11,3.927,-1.42,.096],[5.88,4.061,-1.67,.046]);
    limb(spine.map(p=>V(...p.slice(0,3))),spine.map(p=>p[3]),38,0,.001,top);
    limbAt([[1.146,2.63,.037],[1.5,3.07,-.47],[1.89,3.51,-1.44],[1.95,4.38,-1.62],[2.26,4.69,-2.32]],
      [.21,.164,.117,.083,.055]);
    limbAt([[.88,2.62,.017],[1.05,2.37,.32],[1.24,2.26,.47]],[.122,.091,.065]);
    for(let i=0;i<9;i++){
      const a=i*2.392+.27,origin=i===0?V(5.82,4.06,-1.67):i===1?V(2.23,4.67,-2.32):V(...main[4+i%5]);
      const heavy=i>1,d=r(3.84,6.7);
      const end=heavy?polar(a,d,r(5.18,9.28)).add(V(-.39,0,-1.13)):origin.clone().add(polar(a,1.13,1.05));
      if(end.z>.18)end.y=Math.max(6.4,end.y);
      const elbow=origin.clone().lerp(end,.46).add(polar(a+1.54,.586,.47));
      limb([origin,origin.clone().lerp(elbow,.55).add(V(-.29,-.061,-.1)),elbow,end],
        heavy?[.284,.21,.171,.073]:[.06,.049,.034,.027],10,.012,.17);
      for(let j=0;j<9;j++){
        const p=elbow.clone().lerp(end,r(.21,1));
        const dir=a+2.37*j;
        const q=p.clone().add(polar(dir,r(.66,2.87),r(.42,1.78)));
        if(q.z>0&&q.x>-.1)q.y=Math.max(5.84,q.y);
        const cut=p.clone().lerp(q,.56).add(polar(dir+.84,.41,.32));
        limb([p,cut,q],[heavy?.074:.044,.038,.018],6,.14,.4);
        for(let k=0;k<7;k++){
          const angle=dir+r(-1.9,1.9),twig=q.clone().add(polar(angle,r(.25,1.16),r(-.32,.74)));
          limb([q,twig],[.016,.006],4,.37,.71);
          for(let l=0;l<6;l++){
            fan(twig,l*1.29+angle,r(.39,.94),r(.46,1.17),r(-.87,.49),r(.62,1.21),.68,false,0);
          }
        }
      }
    }
    // A broken branch near the fork, smaller sprays behind the low limb
    // and a torn edge. Each twig starts inside its supporting branch.
    const patina=bark;
    for(const [x,y,z,tilt] of [[.867,2.54,.17,-.42],[3.85,2.79,.068,-.3],[-.35,3.4,-.6,.44]]){
      const base=V(x,y,z),end=base.clone().add(V(.19,tilt*.48,.25));
      limb([base,base.clone().lerp(end,.65).add(V(-.05,.02,.03)),end],[.087,.057,.033],11,0,.03);
      bark=new THREE.Color(0xb78b5b);
      for(let i=0;i<9;i++){
        const p=end.clone().add(polar(i*2.4,r(.012,.028),r(-.015,.015)));
        limb([p,p.clone().add(V(r(.01,.044),r(-.012,.014)+tilt*.032,r(.014,.07)))],[.008,.001],4,0,.011);
      }
      bark=patina;
    }
    for(const [x,y,z,angle,fall] of [[4.52,3.12,-.82,-.32,-.32],[5.04,3.89,-1.4,1.14,.16],
      [-.39,3.9,-.84,1.94,.16],[1.95,4.29,-1.62,3.82,-.17],[.93,2.68,-.15,3.83,-.48]]){
      const p=V(x,y,z),elbow=p.clone().add(polar(angle,.51,fall+.18)),end=elbow.clone().add(polar(angle-.24,.97,fall));
      limb([p,elbow,end],[.052,.028,.01],6,.02,.31);
      for(let i=0;i<8;i++){
        const q=elbow.clone().lerp(end,i/8),dir=angle+(i%2?-1:1)*r(.34,1.1);
        const tip=q.clone().add(polar(dir,r(.14,.51),r(-.34,.32)));
        limb([q,tip],[.011,.004],4,.32,.58);
        for(let k=0;k<3;k++)fan(tip,dir+k*1.97,r(.18,.53),r(.23,.54),r(-.89,.61),r(.56,1.19),.71,false,1);
      }
    }
    fill?.(r,limb,fan);
  }
  function overWater(trunk){
    palettes(true);
    const p=V(...nestPosition);
    const at=(x,y,z)=>p.clone().add(V(x,y,z));
    const points=[trunk,trunk.clone().lerp(at(.87,.49,-.43),.63).add(V(.2,.15,-.21)),
      at(.87,.49,-.43),at(.42,.428,-.29),at(.18,.373,-.16),at(.08,.272,-.049),
      at(0,.185,0),at(.021,.202,.116),at(-.135,.22,.257),at(-.192,.17,.37)];
    limb(points,[.106,.074,.053,.041,.027,.016,.009,.007,.004,.002],12,0,.004);
    // Vigorous shoots and a separate, older nest on last year's growth.
    const second=at(.238,.064,-.504);
    limb([points[3],at(.175,.344,-.474),at(.25,.28,-.54),second],[.014,.009,.007,.004],6,.0,.004);
    for(const [start,a,size,lift] of [[1,.51,1.2,.81],[2,1.24,.92,.59],[3,2.78,.84,.51],
      [4,3.08,.51,.04],[5,1.26,.274,.118],[7,.591,.27,.09],[8,1.44,.39,.19],[9,2.01,.25,-.15]]){
      const origin=points[start],end=origin.clone().add(polar(a,size,lift));
      const mid=origin.clone().lerp(end,.55).add(polar(a-.85,size*.19,lift*.19));
      limb([origin,mid,end],[size*.028,size*.019,.0019],6,.009,.27);
      for(let i=0;i<11;i++){
        const from=mid.clone().lerp(end,i*.1);
        const az=a+(i%2?1:-1)*r(.56,1.61);
        const to=from.clone().add(polar(az,r(.053,.18),r(-.04,.16)));
        limb([from,to],[.0048,.0015],4,.19,.266);
        for(let j=0;j<3;j++)fan(to,az+j*2.03,r(.109,.28),r(.116,.26),r(-.74,.59),r(.91,1.5),.33,false,1);
      }
    }
  }
  function feedingShoot(whole=true){
    palettes(true);
    const end=V(-1.14,-.19,0);
    const p=V(-.47,-.031,.088),q=V(-.883,-.138,.009);
    limb([V(0,0,0),p,q,end],[.023,.017,.0084,.0033],8,.001,.001);
    for(let i=0;i<15;i++){
      const f=i/15,a=i%2===0?1:-1;
      const start=i<8?p.clone().lerp(q,i/8):q.clone().lerp(end,(i-8)/7);
      const branch=start.clone().add(V(-.075,.029+.068*r(),a*r(.068,.18)));
      limb([start,branch],[.0062,.0023],4,.001,.001);
      for(let k=0;k<4;k++){
        const angle=a*r(.36,2.87);
        fan(branch,angle,r(.115,.238),r(.093,.196),r(-.16,.65),r(.88,1.42),.018);
      }
      if(i%3===0)limb([start,start.clone().add(V(-.049,.062,0))],[.0036,.0002],4,.001,.001);
    }
    if(whole)feedingTip(end);
  }
  function feedingTip(end){
    const bud=end??V(0,0,0);
    if(!end)leaf=new THREE.Color(0x87a84f);
    for(let j=0;j<7;j++)fan(bud,r(0,TAU),end?.097:.116,end?.113:.138,r(-.7,.79),1.15,.01);
  }
  // A wandering lateral limb at the lower edge of a fig canopy. Each
  // spray hangs from a real fork so the silhouette works looking up too.
  function figBough(points){
    leaf=new THREE.Color(0x84923e);bark=new THREE.Color(0x87735d);
    const path=points.map(p=>V(...p));
    limb(path,[.261,.201,.147,.105,.061,.018],11,0,.06);
    for(let k=1;k<path.length;k++){
      const a=path[k-1],b=path[k];
      for(let i=k===1?2:0;i<4;i++){
        const p=a.clone().lerp(b,(i+.16)*.25);
        const d=(i%2?1:-1);
        const mid=p.clone().add(V(r(-.36,.39),r(.01,.32),d*r(.14,.65)));
        const q=mid.clone().add(V(r(-.46,.39),r(-.22,.24),d*r(.17,.63)));
        limb([p,mid,q],[.047,.021,.007],7,.02,.08);
        for(let z=0;z<9;z++){
          const u=z<4?p.clone().lerp(mid,.18+z*.21):mid.clone().lerp(q,(z-4)*.25);
          const w=u.clone().add(V(r(-.22,.22),r(-.28,.196),r(-.23,.23)));
          limb([u,w],[.0082,.0026],4,.054,.13);
          for(let j=0;j<5;j++)fan(w,j*2.4+r(-.35,.35),r(.262,.598),r(.18,.417),r(-.82,.94),r(.59,1.94),.17,j%3!==1);
        }
      }
    }
    for(let n=0;n<13;n++)fan(path.at(-1),n*2.4,.39,.291,r(-.79,.74),1.38,.12,true);
  }
  return {acacia,reducedTree,distant,scrub,thorn,riverside,overWater,feedingShoot,feedingTip,figBough};
}

// A clump of succulents. The tightly rolled new leaves stand upright at the
// centre, older ones fold open and droop out towards the ground.
function rosette(batch,root,h,r) {
  const turn=r(0,TAU), count=floor(r(17,29));
  const olive=new THREE.Color(0x586c45).lerp(new THREE.Color(0x426257),r());
  const sun=new THREE.Color(0xb9b369), dry=new THREE.Color(0x926344);
  for(let i=0;i<count;i++) {
    const a=turn+i*2.4+r(-.14,.14), age=i/count;
    const length=h*r(.76,1.14), reach=.042+.75*age, drop=.095+.47*age*age;
    const side=polar(a+Math.PI*.5,1), bend=r(-.14,.14);
    const breadth=length*r(.036,.067);
    const blade=olive.clone().lerp(age>.88 ? dry : sun,age>.88 ? r(.28,.83) : r(0,.19));
    const rim=blade.clone().lerp(sun,r(.21,.48));
    for(let j=0;j<=3;j++) {
      const t=j/3, spread=reach*(.67*t+.33*t*t);
      const lift=t*(1-.22*age)-drop*t*t;
      const centre=polar(a,length*spread,length*lift-.05).add(root).addScaledVector(side,bend*length*t*t);
      const width=breadth*[.55,1,.69,.015][j];
      const fold=polar(a,width*.44,-width*.3);
      const normal=polar(a,2*t*drop-1+.22*age,reach+.16).normalize();
      const start=batch.p.length/3;
      for (const k of [-1,0,1]){
        const p=centre.clone().addScaledVector(side,width*k);
        if(k===0)p.add(fold);
        const n=normal.clone().addScaledVector(side,-k*.42).normalize();
        batch.add(p,n,k===1 ? rim : blade,(.37+t*.94)*(k===0 ? .69 : 1),0,0,.13*t,.21*t*t);
      }
      if(j>0) for(let k=start;k<start+2;k++) batch.quad(k-3,k-2,k+1,k);
    }
  }
}

// Ambient contact under trunks and scrub. A small tessellated patch follows
// the actual slope. Sun shadows are cast separately by branches and foliage.
function rootShade(parent,shadows,height,material) {
  const pos=[],alpha=[],indices=[];
  for (const [x,z,s,a] of shadows) {
    const start=pos.length/3, n=s>2?5:3;
    for(let i=0;i<=n;i++)for(let j=0;j<=n;j++){
      const u=i*2/n-1,v=j*2/n-1;
      const px=x+s*u,pz=z+s*v;
      pos.push(px,height(px,pz)+.018,pz);
      alpha.push(.038,.025,.012,a*Math.max(0,1-u*u-v*v)**2);
      if(i&&j){
        const k=start+i*(n+1)+j;
        indices.push(k-n-2,k-n-1,k-1,k-1,k-n-1,k);
      }
    }
  }
  const geom=new THREE.BufferGeometry();
  geom.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geom.setAttribute('color',new THREE.Float32BufferAttribute(alpha,4));
  geom.setIndex(indices);
  const patch=new THREE.Mesh(geom,material);
  patch.name='Ground · filtered skylight';
  parent.add(patch);
}

export function routePlants({height,along,nearest,length}){
  const foot=(x,z)=>V(x,height(x,z),z);
  const r=noiseSource(123457);
  const turn=1783;
  // Keep only compact placement records until a cell is built. The temporary
  // arrays for its bark and leaf vertices can be discarded as soon as it is.
  const plots=new Map();
  function plot(x,z,kind) {
    const step=kind==='Hills' ? 179 : kind==='Thorns'||kind==='Approach' ? 54 : kind==='Scrub' ? 64 : 112;
    const key=kind+' '+Math.round(x/step)+','+Math.round(z/step);
    if(!plots.has(key))plots.set(key,{key,kind,trees:[],scrub:[],aloe:[],distant:[]});
    return plots.get(key);
  }

  const end=along(length), c=cos(end.angle), s=sin(end.angle);
  // The garden has its own planting plan. Reserve the parcel for close
  // vegetation and keep the savanna on the far side of the entrance.
  function inCamp(x,z) {
    const dx=x-end.x,dz=z-end.z;
    const u=c*dx-s*dz, v=s*dx+c*dz;
    return u>-55 && u<65 && v<4 && v>-105;
  }
  function camp(side,ahead) {
    return {x:end.x+c*side-s*ahead,z:end.z-s*side-c*ahead};
  }
  // At the first stop the zebras stand below the skyline and the taller
  // giraffe breaks it. Keep trunks clear on the left and whole crowns on
  // the right. Small trees in the haze can still mark the distant ridge.
  const eye=along(39.5,-.32);
  function behindOpening(x,z,h) {
    const depth=eye.z-z, dx=x-eye.x;
    if(depth<15||depth>360)return false;
    return (dx>-.53*depth-.1*h && dx<-.21*depth+.1*h) ||
           (dx>.265*depth-.76*h && dx<.425*depth+.76*h);
  }
  const closeTrees=[];
  function plant(p,h,spread,lean,rich,green,seed) {
    const {x,z}=p, n=nearest(x,z);
    if(n.branch<3.8||n.dist<5.2||inCamp(x,z)||behindOpening(x,z,h))return;
    if(closeTrees.some(q=>(x-q.x)**2+(z-q.z)**2<(h+q.h)**2*.083))return;
    const tree={x,z,h,spread,lean,rich,green,seed};
    closeTrees.push(tree);
    plot(x,z,'Thorns').trees.push(tree);
  }
  function stand({x,z},h,count,seed,gate=false) {
    const target=plot(x,z,'Scrub');
    for(let k=0;k<count;k++) {
      const a=k*2.4,d=h*Math.sqrt(k)*.86;
      const u=x+cos(a)*d,v=z+sin(a)*d;
      const n=nearest(u,v);
      if(n.dist<4.7||n.branch<3.8||inCamp(u,v)||behindOpening(u,v,h))continue;
      if(gate && ((Math.abs(v)<4 && u>-11 && u<16) ||
         (v>-21.5 && v<1 && u>0 && u<9.35+.45*h-5.2*THREE.MathUtils.smoothstep(-v,8,23)) ||
         (v>3 && Math.abs(u+4.1+Math.max(0,17-v)*.64)<1.8)))continue;
      target.scrub.push({x:u,z:v,h:h*r(.54,1.18),seed:seed+k*73,rich:gate||k<3});
    }
  }
  function aloes({x,z},h) {
    const target=plot(x,z,'Scrub');
    for(const [u,v,size] of [[x,z,h],[x+h*.39,z+h*.28,h*.48]]) {
      const n=nearest(u,v);
      if(n.dist>4.4&&n.branch>=3.8&&!inCamp(u,v))target.aloe.push({x:u,z:v,h:size});
    }
  }

  // The gate is in world space. Keep the two large spreading crowns framing
  // the sign and an open view of the first wildlife encounter through the arch.
  const gate=[
    [-9.2,7.6,8.51,.823,.04,true],[14.1,6.6,7.1,.67,1.85,true],
    [-19.3,11,7.3,.78,1.39,false],[-8.3,-13.6,9.1,.89,-.85,true],
    [-12.2,-22.6,6.5,.83,1.1,false],[12.1,-17.6,7.8,.93,2.87,true],
    [20.5,-22,5.8,.74,.86,false],[-22.4,-38.7,6.1,.77,.73,false],
    [25.7,-37.6,8.2,.83,2.23,false],[-6.95,-23.05,6.24,.92,.39,true],
    [8.51,-25.79,8.27,.69,2.13,true],[-17.5,4.6,9.6,.84,.81,false],[-11.6,8.88,6.7,.71,.96,true],
  ];
  gate.forEach(([x,z,h,w,a,rich],i)=>plant({x,z},h,w,a,rich,z>-29,1000+i*114));
  // A single umbrella thorn marks the bend in either coordinate frame.
  const thorn={...thornFoot,h:7.82,spread:1.154,lean:.12,rich:true,green:false,seed:18987};
  plot(thorn.x,thorn.z,'Umbrella').trees.push(thorn);
  closeTrees.push(thorn);
  const borders=[
    [-6.9,6,1.25,7],[-17,4,2.1,11],[14.3,7.8,1.55,8],[17,-1,1.88,5],
    [-10,-11.5,1.55,6],[-14,-17,2,8],[13,-12.2,1.8,6],[15,-21,1.49,9],
    [-6,-28,.83,4],[10,-31,.92,3],[-16,-36,.78,3],[19,-46,.84,3]
  ];
  borders.forEach(([x,z,h,count],i)=>stand({x,z},h,count,1890+i*91,true));
  for(const [x,z,h,count] of [[-9.2,6.6,2.72,5],[-13,1.1,2.85,6],[-6.7,-19,1.62,9],
      [7.6,-20,1.81,4],[-14,-26,2.66,4],[11.7,-25.4,2.38,4],[9.72,-8.3,1.95,4]]){
    stand({x,z},h,count,13642+Math.round(147*x),true);
  }
  for(const [x,z,h] of [
    [-5.5,7.56,1.38],[-7.16,9.16,.96],[11.62,7.9,1.9],[12.52,9,1.13],[-13.4,5.8,1.3],
    [-6.1,-13.5,1.47],[11.1,-14,1.72],[10.36,-24,.9],[-6.2,-27,1.2]
  ]) aloes({x,z},h);
  const little=noiseSource(897);
  // Low drifts outside the portals catch oblique light between trunks.
  for(const [x,z,h] of [[-6.4,8.3,1.65],[11.6,8.1,1.4],[-9.4,-17.1,1.88],
      [11.8,-15.9,1.36],[-7.3,-27.9,1.04],[-34,-95,2.61],[44,-136,1.83]]){
    for(let i=0;i<11;i++){
      const u=x+little(-2.1,2.11),v=z+little(-3.35,3.36);
      const q=nearest(u,v);
      if(q.dist<5.2||q.branch<2.9||v>2&&u>-5&&u<11.5)continue;
      plot(u,v,'Scrub').scrub.push({x:u,z:v,h:h*little(.16,.95),rich:i<6,seed:18413+i*514});
    }
  }

  for(const brush of gateBrush()){
    const {x,z}=brush,q=nearest(x,z);
    if(q.dist<3.3+brush.h*.32||q.branch<3.2)continue;
    plot(x,z,'Scrub').scrub.push(brush);
  }
  // A few distinct silhouettes mark bends, changes in grade and the turnoff.
  // Arguments are distance along the track, lateral offset, height and spread.
  const landmarks=[
    [133,-66,6.16,.94],[162,8.61,6.02,.77],[226,-36.15,7.6,.899],
    [341,19,8.2,.98],[425,-10,9.1,.84],[533,13,8.4,1.08],
    [819,14,7.4,.74],[886,-15,9.5,1.03],[1014,-9,6.8,.62],
    [1118,12,8.4,.81],[1235,-14,9.7,.95],[1432,14,8.9,.82],
    [1512,-11,9.1,.85],[1642,15,10.2,.89],[1735,-16,8.3,.82],
    [1816,-10,9.9,.88],[1873,15,8.1,.74],[2036,10,9.2,.69],
    [2094,-9,10.4,.74],[2171,11,8.6,.87],[2230,-12,8.3,.78],
    [2291,9,10.6,.92],[2356,-9,11.1,.81],[2399,13,9.8,.79],
    [2449,-10,10.3,.95],[2470,9,9.7,.81]
  ];
  for(const [i,[m,side,h,w]] of landmarks.entries()) {
    const p=along(m,side);
    plant(p,h,w,(side<0?0:Math.PI)-p.angle+r(-.9,.9),true,m>turn,2026+i*91);
  }
  // Quieter gaps near the animals. Keep the entire left flank clear where the
  // herd crosses the valley, including the raised view from the balloon.
  function clearing(m,side) {
    return Math.abs(m-55)<39 || Math.abs(m-680)<(side<0?158:83) ||
           Math.abs(m-1330)<77 || Math.abs(m-1950)<65 ||
           (side<0 && (Math.abs(m-331)<32 || Math.abs(m-1612)<30)) ||
           (side>0 && (Math.abs(m-1045)<31 || Math.abs(m-2234)<30));
  }
  for(let m=134;m<length-55;) {
    const wooded=m>turn, bank=r()<.5?-1:1;
    const dense=m>2210;
    const number=floor(r(1,dense?5.8:wooded?4.5:3.3));
    for(let j=0;j<number;j++) {
      const station=m+r(-12,12), side=bank*r(wooded?9:14,38);
      if(clearing(station,side))continue;
      const p=along(station,side);
      const h=wooded?r(5.1,10.8):r(4.2,8.6);
      plant(p,h,r(.53,.92),r(0,TAU),false,wooded,r(1,1e7));
    }
    m+=dense?r(13,25):wooded?r(23,36):r(46,101);
  }
  for(let m=96;m<length-40;m+=m>turn?r(5.6,15):r(11,29)) {
    const side=(r()<.5?-1:1)*r(5.1,22);
    if(clearing(m,side)||Math.abs(m-turn)<22)continue;
    const p=along(m,side);
    stand(p,m>turn?r(.7,2.3):r(.5,1.46),floor(r(2,m>turn?7:5)),r(1,1e7));
    if(r()<.13)aloes(along(m+3,side*.86),r(.85,1.56));
  }

  // Roadside shade on the last curve, outside the garden boundary.
  for(const [i,[x,z,h,w]] of [
    [19.7,15,6.4,.66],[10.7,9.7,7.2,.71],[-8.7,5.8,11.7,.89],
    [15.5,5.6,10.2,.8],[-20,9,9.2,.76],[26,16,12,.87]
  ].entries()) {
    plant(camp(x,-z),h,w,i*2.47-end.angle,i<4,true,2140+i*114);
    stand(camp(x,-z),1.4,7,1822+i*26);
  }
  aloes(camp(8.4,-9),1.54);
  aloes(camp(-8,-6),1.28);

  // nearest() indexes only the road verge. A coarser list is enough to classify
  // hillsides hundreds of metres away without duplicating trees around bends.
  const samples=[];
  let left=Infinity,right=-Infinity,front=-Infinity,back=Infinity;
  for(let m=0;m<=length;m+=24) {
    const {x,z}=along(m);
    left=Math.min(left,x);right=Math.max(right,x);
    back=Math.min(back,z);front=Math.max(front,z);
    samples.push({m,x,z});
  }
  function hillside(x,z) {
    let d2=Infinity, station=0;
    for(const p of samples) {
      const candidate=(p.x-x)**2+(p.z-z)**2;
      if(candidate<d2){d2=candidate;station=p.m;}
    }
    return {station,distance:Math.sqrt(d2)};
  }
  const range=685, area=(right-left+2*range)*(front-back+2*range);
  const hills=noiseSource(9818), migration=along(680,-72);
  for(let i=0;i<area*.00049;i++) {
    const x=hills(left-range,right+range),z=hills(back-range,front+range);
    const {station,distance}=hillside(x,z);
    if(distance>range||distance<37)continue;
    const wooded=station>turn;
    // Low ridges of thorn scrub, bare knolls and occasional isolated pairs.
    const cover=.41+.17*sin(x*.022+z*.047)+.19*cos(x*.047-z*.013)+densityAt(x,z)*.51;
    if(hills()>cover+(wooded ? .10 : 0))continue;
    const count=hills()<(wooded ? .43 : .32) ? floor(hills(2,wooded?5.5:5)) : 1;
    for(let j=0;j<count;j++) {
      const u=x+(j?hills(-20,20):0),v=z+(j?hills(-20,20):0);
      if((u-migration.x)**2+(v-migration.z)**2<170**2)continue;
      if(inCamp(u,v)||(u-end.x)**2+(v-end.z)**2<52**2)continue;
      const n=nearest(u,v);
      if(n.dist<30||n.branch<3.8)continue;
      if(distance<67 && hillside(u,v).distance<42)continue;
      if(clearing(station,-1) && distance<91)continue;
      const h=hills(4.2,wooded?11.9:9.6);
      if(!behindOpening(u,v,h))plot(u,v,'Hills').distant.push({x:u,z:v,h,rich:distance<85});
    }
  }
  // Low scrub at mid-distance adds parallax without obstructing the animals.
  for(let i=0;i<1350;i++) {
    const m=hills(-70,length+80),side=(hills()<.5?-1:1)*hills(27,205);
    if(clearing(m,side)&&(side<0||side<80))continue;
    const {x,z}=along(m,side);
    const n=nearest(x,z);
    if(n.dist<23||n.branch<3.8||inCamp(x,z)||(x-end.x)**2+(z-end.z)**2<45**2)continue;
    if((x-migration.x)**2+(z-migration.z)**2<149**2||behindOpening(x,z,2))continue;
    plot(x,z,'Brush').scrub.push({x,z,h:hills(.67,m>turn?2.85:2.08),rich:false});
  }

  // Outcrops of short thorn and croton. Keep seed selection separate
  // from the mature trees, so changes in grazing cannot move a trunk.
  const patches=noiseSource(321072);
  for(let j=0;j<595;j++){
    const m=patches(82,length+30),side=(patches()<.5?-1:1)*patches(53,350);
    const {x,z}=along(m,side);
    const u=.45+.37*cos(x*.014+z*.033)+.36*sin(x*.023-z*.021)+.38*densityAt(x,z);
    if(u<patches(.12,.87)||(x-migration.x)**2+(z-migration.z)**2<74**2)continue;
    const count=floor(patches(4,14));
    const target=plot(x,z,'Brush'),span=patches(6,23),family=patches(1.25,4.5);
    for(let i=0;i<count;i++){
      const a=patches(0,TAU),d=span*Math.sqrt(i/count);
      const xx=x+cos(a)*d,zz=z+sin(a)*d*.66;
      const q=nearest(xx,zz);
      if(inCamp(xx,zz)||q.dist<22||q.branch<4.8||onTrail(xx,zz))continue;
      target.scrub.push({x:xx,z:zz,h:family*patches(.58,1.21)*(1-d*.51/span),rich:false,seed:floor(patches(1,1e8))});
    }
  }
  // Outside the arch, a line of larger trees shades the roadside
  // market. Reserve the footprint of the bicycle, fruit stall and
  // fences, the central track and the mapped buildings behind them.
  const market=[
    [7.74,37.26,7.38,.851,-.89,true],[-8.47,43.1,8.36,.881,1.7,true],
    [12.07,52.3,5.16,.811,.49,false],[-12.27,56.88,6.51,.84,.32,false],
    [8.13,68.35,7.63,.896,-1.53,true],[-6.34,75.78,5.84,.902,.968,false],
    [-14.4,94.56,7.66,.722,-.13,false],[10.28,92.13,7.4,.755,.188,false],
    [-5.23,110.49,8.51,1.08,.71,false],[12.14,118.27,4.96,.746,2.65,false],
    [-22.87,122.44,5.37,.782,.35,false],[8.67,125.5,7.08,.943,1.77,false]
  ];
  market.forEach(([x,z,h,spread,lean,rich],i)=>{
    plot(x,z,'Approach').trees.push({x,z,h,spread,lean,rich,green:i%3!==1,seed:33697+471*i});
  });
  const verge=noiseSource(459);
  for(const [x,z,count,h] of [
    [8.92,33.81,7,1.26],[-8.4,38,9,1.18],[10.21,44.4,6,1.77],[-7.2,51.3,9,1.41],
    [-12,64,8,1.27],[10.07,68.54,7,1.02],[-7.1,78.7,6,1.44],[11,88,6,1.11],
    [-18,94.2,9,2.081],[6.6,106,5,1.9],[-6.94,113,16,1.56],[9.17,121,11,1.437]
  ]){
    const group=plot(x,z,'Approach');
    for(let k=0;k<count;k++){
      const u=x+verge(-2.18,2.11),v=z+verge(-3.66,3.66);
      if(nearest(u,v).dist<5.092)continue;
      group.scrub.push({x:u,z:v,h:h*verge(.591,1.317),rich:k<2,seed:floor(verge(1,1e7))});
    }
  }
  const rows=[];
  for(const patch of plots.values()) {
    const shadows=[];
    const batches={wood:new Batch(),leaves:new Batch()},blades=new Batch();
    const wild=grove(hills(1,1e7),batches);
    for(const {x,z,h,spread,lean,rich,green,seed} of patch.trees) {
      const approach=(seed<2600&&z>-40&&Math.abs(x)<30)||patch.kind==='Approach';
      const habit=seed===2140?{ancient:true,leaf:0x949151,bark:0x75614e,lean:.116,thin:.865,flush:.741}:seed===thorn.seed?{ancient:true,leaf:0x8d8e44,bark:0x79644b,lean:.125,fork:.4,thin:.874,
        width:1.15,slope:.012,arch:.128,flush:.749}:approach?{open:true,leaf:z>0?0x92973a:seed%3?0x929347:0x87913f,
        bark:0x998b7d,lean:.141+.066*sin(seed),fork:.32+.083*cos(seed),width:1.03,thin:z>0?.729:.739,
        slope:.129+.04*cos(seed),arch:.197+.076*sin(seed),flush:z>0?.717:.762+.13*cos(seed)}:null;
      grove(seed,batches).acacia(foot(x,z),h,spread,lean,rich,green,habit);
      shadows.push([x,z,h*.33,.83],[x,z,h*.71,.25]);
    }
    for(const {x,z,h,rich,seed} of patch.scrub) {
      if(onTrail(x,z))continue;
      (seed?grove(seed,batches):wild).scrub(foot(x,z),h,rich);
      if(rich||h>1.29)shadows.push([x,z,h*1.52,.82]);
    }
    for(const {x,z,h} of patch.aloe) {
      rosette(blades,foot(x,z),h,hills);
      shadows.push([x,z,h*.99,.97]);
    }
    for(const {x,z,h,rich} of patch.distant)if(!onTrail(x,z))wild.distant(foot(x,z),h,rich);
    rows.push({name:patch.key,kind:patch.kind,shadows,wood:batches.wood.buffers(),leaves:batches.leaves.buffers(),blades:blades.buffers()});
  }
  return rows;
}
export function addFlora(scene,route,sky,rows=routePlants(route)){
  const {height}=route,thorn=thornFoot;
  const root=new THREE.Group();
  root.name='Mara · acacias and thorn scrub';
  scene.add(root);
  const gust={value:0}, mat=materials(gust,sky);
  const contact=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const cells=[];
  const limits={Thorns:602,Approach:336,Umbrella:611,Scrub:234,Hills:630,Brush:475};
  for(const {name,kind,shadows,wood,leaves,blades} of rows){
    const group=new THREE.Group();group.name=name;
    const near=kind==='Approach'||kind==='Umbrella'||kind==='Thorns'||kind==='Scrub';
    plantBatch(wood,group,'Bark',mat.wood,mat.woodDepth,near);
    plantBatch(leaves,group,'Leaves',mat.leaves,mat.leafDepth,near);
    plantBatch(blades,group,'Aloes',mat.blades,mat.woodDepth,near);
    if(shadows.length)rootShade(group,shadows,height,contact);
    if(!group.children.length)continue;
    const bounds=new THREE.Sphere();
    for(const mesh of group.children) {
      const g=mesh.geometry;
      if(!g.boundingSphere)g.computeBoundingSphere();
      bounds.union(g.boundingSphere);
    }
    const {center:{x,z},radius}=bounds;
    cells.push({group,x,z,radius,limit:limits[kind],near,level:-1});
    root.add(group);
  }


  // A seek or a switch to the balloon only changes visibility and index
  // counts. No new terrain samples or vertex generation during a drive.
  let lastX=Infinity,lastZ=Infinity;
  function update(t,x=0,z=23){
    gust.value=t;
    if((lastX-x)**2+(lastZ-z)**2<9)return;
    lastX=x;lastZ=z;
    for(const cell of cells) {
      const distance=Math.hypot(cell.x-x,cell.z-z)-cell.radius;
      const group=cell.group;
      group.visible=distance<cell.limit;
      if(!group.visible||!cell.near)continue;
      const level=distance<77?2:distance<177?1:0;
      if(cell.level===level)continue;
      cell.level=level;
      for(const mesh of group.children) {
        const geometry=mesh.geometry, ranges=geometry.userData.ranges;
        if(ranges)geometry.setDrawRange(0,ranges[level]);
        else mesh.visible=level>0;
      }
    }
  }
  update(0);
  function atGate(parent){
    const shared=[];
    for(const {group} of cells){
      if(!group.name.startsWith('Umbrella ')&&!group.name.startsWith('Approach ')&&!['Thorns 0,0','Scrub 0,0','Thorns 0,-1','Scrub 0,-1'].includes(group.name))continue;
      const copy=group.clone();
      copy.visible=true;
      copy.children.forEach((child,i)=>{
        child.customDepthMaterial=group.children[i].customDepthMaterial;
        child.visible=true;
      });
      shared.push(copy);parent.add(copy);
    }
    const bough=shared.find(g=>g.name.startsWith('Umbrella ')),anchor=fromGate(thorn.x,thorn.z);
    let model;
    return (t,x,z,ctx)=>{
      if(ctx!==model){
        model=ctx;
        bough.position.y=ctx.height(anchor.x,anchor.z)-ctx.height(0,0)-height(thorn.x,thorn.z);
      }
      // Restore LOD after visiting the far end of the transfer.
      update(t,x,z);
      for(const g of shared){
        const original=root.getObjectByName(g.name);
        g.visible=original.visible;
        for(let i=0;i<g.children.length;i++)g.children[i].visible=original.children[i].visible;
      }
    };
  }
  return {update,atGate};
}

// Walkers see the undersides of broad leaves and individual flower clusters
// up close. Fine veins, worn edges and overlapping bracts are drawn at native
// size once. The blades bend in 3D and turn along the central vein.
function borderAtlas() {
  const sheet=document.createElement('canvas');
  sheet.width=1024;sheet.height=512;
  const ctx=sheet.getContext('2d'),r=noiseSource(1876);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(256,2);
  ctx.bezierCurveTo(480,96,582,319,266,436);
  ctx.lineTo(263,512);ctx.lineTo(248,512);ctx.lineTo(247,438);
  ctx.bezierCurveTo(-43,323,-98,176,256,2);
  ctx.clip();
  ctx.fillStyle='#dddcd4';ctx.fillRect(0,0,512,512);
  for(let i=0;i<380;i++){
    const y=r(13,478);
    ctx.lineWidth=i%11===0?5:2;
    ctx.strokeStyle=i%11===0?'#56413271':r()<.48?'#1412102b':'#fffecc96';
    ctx.beginPath();ctx.moveTo(256,y);
    const u=r()<.5?1:-1;
    ctx.quadraticCurveTo(256+155*u,y-81,256+260*u,y-162+r(-15,12));
    ctx.stroke();
  }
  for(let j=0;j<4000;j++){
    ctx.fillStyle=r()>.45?'#f8eecc70':'#644a3347';
    ctx.fillRect(r(0,512),r(0,512),r(1,4),1.6);
  }
  ctx.fillStyle='#fffadc';ctx.fillRect(251,0,11,512);
  ctx.globalCompositeOperation='destination-out';
  for(let i=0;i<10;i++){
    const x=r()<.5?0:512,y=r(10,300);
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y+r(2,10));ctx.lineTo(256+(x-256)*r(.3,.81),y+103);ctx.fill();
  }
  ctx.restore();

  // A small flowering spray with a twig and interleaved three-bract flowers.
  for(let j=0;j<13;j++){
    const x=768+r(-168,168),y=r(70,302);
    ctx.strokeStyle='#8e8060';ctx.lineWidth=3.6;
    ctx.beginPath();ctx.moveTo(768,510);ctx.quadraticCurveTo(768,y+72,x,y);ctx.stroke();
    for(let k=0;k<3;k++){
      const a=r(0,TAU);
      ctx.save();ctx.translate(x+r(-20,20),y+r(-20,20));ctx.rotate(a);
      for(let i=0;i<3;i++){
        ctx.rotate(TAU/3);
        ctx.fillStyle=['#f5eddf','#fdfcdf','#d0afad','#a68b8c'][floor(r(0,4))];
        ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(-17,19,3,35);
        ctx.quadraticCurveTo(20,9,0,0);ctx.fill();
        ctx.lineWidth=1.5;ctx.strokeStyle='#fff5cd89';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(3,29);ctx.stroke();
      }
      ctx.fillStyle='#ffe4a5';ctx.beginPath();ctx.arc(0,0,3,0,TAU);ctx.fill();ctx.restore();
    }
  }
  const atlas=new THREE.CanvasTexture(sheet);
  atlas.colorSpace=THREE.SRGBColorSpace;atlas.anisotropy=4;
  return atlas;
}

function plantain(batch,base,h,r) {
  const start=r(0,TAU),count=floor(r(7,12));
  const green=new THREE.Color([0x568450,0x76984d,0x92a645,0x539356][floor(r(0,4))]);
  for(let k=0;k<count;k++) {
    const a=start+2.4*k+r(-.15,.15), age=k/count;
    const length=h*r(.76,1.1), width=length*r(.105,.18);
    const side=polar(a+Math.PI*.5,1), reach=.09+.91*age, drop=.09+age*age*.73;
    const tint=green.clone().lerp(new THREE.Color(0xbaa54e),age>.78?r(.08,.51):r(0,.068));
    const height=1-age*.11,bank=r(-.53,.53),bend=length*r(-.25,.25);
    for(let i=0;i<=5;i++) {
      const t=i/5, spread=length*reach*t*(.78+.22*t);
      const center=polar(a,spread,length*(height*t-drop*t*t)-.025).add(base).addScaledVector(side,bend*t*t);
      const normal=polar(a,2*drop*t-height,reach).normalize();
      const first=batch.p.length/3;
      for(const sign of [-1,0,1]) {
        const p=center.clone().addScaledVector(side,sign*width);
        p.y+=Math.abs(sign)*width*(.31-.58*t+bank*sign);
        const n=normal.clone().addScaledVector(side,sign*(.58*t-.31)-bank).normalize();
        batch.add(p,n,tint,(.45+.93*t)*(1+sign*.09),.25+sign*.248,t,.095*t,.34*t*t);
      }
      if(i)for(let k=first;k<first+2;k++)batch.quad(k-3,k-2,k+1,k);
    }
  }
}

function borderGrasses(batch,p,h,r) {
  const tint=new THREE.Color(r()<.6?0xa6a74e:0x779051),turn=r(0,TAU);
  for(let k=0;k<15;k++) {
    const a=turn+k*2.4,age=k/15;
    const side=polar(a+Math.PI*.5,1),len=r(.56,1.21)*h;
    const reach=.1+age*.68,drop=.04+age*age*.87;
    for(let j=0;j<=3;j++) {
      const t=j/3,base=polar(a,len*reach*t*t,len*(t-drop*t*t)-.015).add(p);
      const width=len*[.015,.037,.024,.002][j];
      const n=polar(a,2*drop*t-1,2*reach*t).addScaledVector(side,.34).normalize();
      const i=batch.p.length/3;
      for(const sign of [-1,1]){
        batch.add(base.clone().addScaledVector(side,width*sign),n,tint,
          (.28+t*.98)*(1+sign*.14),0,0,.09*t,.21*t*t);
      }
      if(j)batch.quad(i-2,i-1,i+1,i);
    }
  }
}

function flowerSprays(batch,base,h,r,tint) {
  const turn=r(0,TAU);
  for(let i=0;i<17;i++){
    const a=turn+i*2.4, radius=r(.21,.67)*h;
    const top=polar(a,radius,r(.76,.99)*h-radius*.41).add(base);
    const size=h*r(.18,.37);
    const normal=polar(a,.8,.6);
    for(let j=0;j<2;j++){
      const b=a+j*1.72;
      const side=polar(b+Math.PI*.5,size*.51,size*r(-.13,.13));
      const foot=top.clone().add(polar(b,-size*.32,-size*.66));
      const start=batch.p.length/3;
      batch.add(foot.clone().sub(side),normal,tint,.61,.502,0,.24);
      batch.add(foot.clone().add(side),normal,tint,.61,.998,0,.24);
      batch.add(top.clone().add(side),normal,tint,1.16,.998,1,.28,.35);
      batch.add(top.clone().sub(side),normal,tint,1.16,.502,1,.28,.35);
      batch.quad(start,start+1,start+2,start+3);
    }
  }
}

export function buildGarden(parent) {
  const gust={value:0};
  const mat=materials(gust);
  const atlas=borderAtlas();
  const hedge=mat.leaves.clone(), hedgeDepth=mat.leafDepth.clone();
  for(const [m,model] of [[hedge,mat.leaves],[hedgeDepth,mat.leafDepth]]){
    m.map=atlas;
    m.onBeforeCompile=model.onBeforeCompile;
    m.customProgramCacheKey=model.customProgramCacheKey;
  }
  const contact=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const r=noiseSource(13552);
  const plots=new Map(),trees=[];
  function plant(kind,x,z,h,extra={}) {
    if(!gardenSpace(x,z))return;
    // An open pool beneath the fork. Keep the planted area clear of
    // the path and of foreground shrubs on the west bank.
    if(kind!=='tree'&&((x-3.91)/2.27)**2+((z+24.93)/2.62)**2<1)return;
    const key=floor((x+6)/18)+','+floor((z+4)/18);
    if(!plots.has(key))plots.set(key,[]);
    plots.get(key).push({kind,x,z,h,...extra});
  }
  // The two entrance crowns frame the building. Behind them, occasional
  // open canopies cast shade over the main junction, hearth and tent walk.
  function tree(x,z,h,w,kind='tree') {
    if(!gardenSpace(x,z)||trees.some(t=>(t.x-x)**2+(t.z-z)**2<(.245*(h+t.h))**2))return;
    trees.push({x,z,h});
    plant(kind,x,z,h,{w,angle:r(0,TAU)});
  }
  for(const [x,z,h,w] of [
    [-11.9,-1.6,12.4,.73],[11.4,-2.9,10.7,.78],[-12.1,-16,14.2,.61],[13,-15,12.3,.68],
    [-4.5,-25,13.2,.67],[6.3,-26,11.2,.78],[-5,-38,10.5,.69],[6,-39,12,.8],
    [14,-30,12.5,.69],[21,-47,13.9,.71],[26,-37,10,.73],[33.4,-44,13.2,.61],
    [29,-57,12.3,.76],[39.8,-60,14.8,.65],[28.4,-70.4,11.4,.77],[46,-67,12,.73],
    [31,-77,13.5,.62],[47,-87,13.3,.74],[28,-93,12.2,.71],[4,-70,11.6,.75],
    [-9.6,-48,11.5,.65],[-7,-59,14.4,.76],[-19,-25,13.8,.69],[-32,-24,12.9,.74],
    [-46,-43,13,.63],[-47,-54,15,.74],[-25,-75,11,.78]
  ])tree(x,z,h,w);
  // Irregular tree line and a taller, dark green understory behind it.
  for(let i=0;i<1000;i++) {
    const x=r(-52,62), z=r(-100,1.5);
    const border=x<-44||x>53||z<-92||z>-20;
    if(!border&&r()<.75)continue;
    tree(x,z,r(5.8,14.7),1,'outlying');
  }
  for(const {x,z,h} of trees) {
    const n=floor(r(2,5));
    for(let i=0;i<n;i++) {
      const a=r(0,TAU), d=r(.1,2.6);
      plant('scrub',x+d*cos(a),z+d*sin(a),r(.11,.26)*h);
    }
  }
  // Drift planting, in groups of related hues. Leave breaks to see across
  // the lawn through the gardens. Keep each bed out of the walking corridor.
  const bloom=[0xe94930,0xd3395b,0xf39940,0xffe9bd,0xdb4360];
  function bed(x,z,size,colour) {
    if(!gardenSpace(x,z))return;
    const n=floor(r(4,8)),tint=new THREE.Color(colour);
    for(let i=0;i<n;i++) {
      const a=i*2.4,d=Math.sqrt(i)*size*.74,h=size*r(.59,1.21);
      const u=x+d*cos(a),v=z+d*sin(a);
      if(i===0||i===3)plant('flowers',u,v,h,{tint});
      else if(i===1||i===5)plant('broad',u,v,h*r(1.2,1.82));
      else if(i===2&&r()>.51)plant('aloe',u,v,h);
      else plant('scrub',u,v,h);
    }
  }
  for(const sign of [-1,1]){
    bed(10.2*sign,-3.25,1.53,bloom[0]);
    bed(11.9*sign,-6.25,1.21,bloom[3]);
    bed(10.7*sign,-18.3,1.56,bloom[1]);
    bed(8.1*sign,-22,1.5,bloom[2]);
    bed(3.25*sign,-23.6,1.22,bloom[1]);
    bed(3.18*sign,-28,1.07,bloom[0]);
  }
  for(const {x,z,dx,dz,len} of links) {
    for(const sign of [-1,1])for(let d=r(.65,2.4);d<len;d+=r(2.1,4.3)) {
      const offset=r(2.48,3.7)*sign;
      const u=x+(d*dx-dz*offset)/len,v=z+(d*dz+dx*offset)/len;
      bed(u,v,r(.63,1.43),bloom[floor(r(0,bloom.length))]);
    }
  }
  // Low leaves along the open edges soften the shadows under the shrubs.
  const bladesRng=noiseSource(9152);
  for(const {x,z,dx,dz,len} of links) {
    for(const sign of [-1,1])for(let d=.3;d<len;d+=bladesRng(.58,1.55)) {
      const offset=bladesRng(2.35,2.74)*sign;
      plant('grass',x+(dx*d-dz*offset)/len,z+(dz*d+dx*offset)/len,bladesRng(.24,.67));
    }
  }
  const plotsReady=[];
  const flat=()=>0;
  for(const [key,plants] of plots) {
    const group=new THREE.Group();
    group.name='Garden · '+key;
    const wood=new Batch(),leaves=new Batch(),blades=new Batch(),flowers=new Batch();
    const nursery=grove(r(1,1e7),{wood,leaves});
    const shadows=[];
    for(const {kind,x,z,h,w,angle,tint} of plants) {
      const p=V(x,0,z);
      if(kind==='tree'||kind==='outlying'){
        // Leave a clearing above the fire circle. The trees beside the lawn
        // have shorter, narrower crowns. Keep the same random sequence so
        // the rest of the garden (including the nest branch) stays put.
        const room=Math.hypot(x+3.3,z+47.5);
        const size=Math.max(.58,Math.min(1,(room-4.35)/(h*1.07)));
        if(kind==='tree')nursery.acacia(p,h*(.5+.5*size),w*size,angle,false,true);
        else nursery.distant(p,h*size,false,true);
      }
      else if(kind==='aloe')rosette(blades,p,h,r);
      else if(kind==='grass')borderGrasses(blades,p,h,bladesRng);
      else if(kind==='broad')plantain(flowers,p,h,r);
      else if(kind==='flowers'){
        nursery.scrub(p,h*.97,true);
        flowerSprays(flowers,p,h,r,tint);
      }else nursery.scrub(p,h,false,true);
      shadows.push([x,z,kind==='tree'||kind==='outlying'?h*.47:h,kind==='outlying'?.47:.75]);
    }
    wood.commit(group,'Canopy · bark',mat.wood,mat.woodDepth,true);
    leaves.commit(group,'Canopy · leaves',mat.leaves,mat.leafDepth,true);
    blades.commit(group,'Garden · grass and aloes',mat.blades,mat.woodDepth,true);
    flowers.commit(group,'Garden · flowers',hedge,hedgeDepth,true);
    rootShade(group,shadows,flat,contact);
    parent.add(group);
    const [i,j]=key.split(',').map(Number);
    plotsReady.push({group,x:i*18+3,z:j*18+5});
  }
  function update(t,x=0,z=0) {
    gust.value=t;
    for(const plot of plotsReady){
      const distance=Math.hypot(x-plot.x,z-plot.z);
      const level=distance<31?2:distance<52?1:0;
      if(level===plot.level)continue;
      plot.level=level;
      for(const mesh of plot.group.children) {
        const geometry=mesh.geometry, ranges=geometry.userData.ranges;
        if(ranges)geometry.setDrawRange(0,ranges[level]);
        if(mesh.material===hedge||mesh.material===mat.blades||mesh.material===contact)mesh.visible=level!==0;
      }
    }
  }
  update(0);
  return update;
}

// Shared by the regional drives.
export {Batch,grove,materials,borderAtlas,flowerSprays,borderGrasses,plantain,rosette,rootShade,noiseSource};
