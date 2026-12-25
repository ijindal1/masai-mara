import {wing,silvering,pane as wingGlass} from './door-mirror.js';
import {cabinMirror} from './cabin-mirror.js';
import {landscapeView} from './view-layers.js';
import * as T from 'three';
import {instrumentPanel} from './instruments.js';
import {wheelCover} from './rim.js';
import {padCabin} from './fascia.js';
import {bonnetProbe} from './bonnet.js';
import {wipers} from './wipers.js';
import {inShade} from './surfaces.js';
import {onDashboard} from './beads.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cabinTrim,windscreen } from './car-trim.js';

const {sin,cos,PI,abs}=Math;

// A pressed steel skin. The slight crown and shoulder creases break up
// the reflected sky as the car turns. Coordinates are vehicle-local metres.
function bonnet(x,v){
  const strip=Math.exp(-((abs(x)-.629)**2)/.0014);
  const u=x/.773;
  return 1.343-.076*v+.016*sin(v*PI)-.022*u*u-.034*u**18
    +.011*strip*sin(PI*v)**.45+.0014*sin(19*x+3*v)+.0007*sin(12*x-9*v);
}
// Roll the pressed metal down into the leading edge. The fall starts at
// the base of the glass, leaving the wiper linkages and windscreen alone.
function slopingBonnet(geometry){
  const point=geometry.getAttribute('position'),normals=geometry.getAttribute('normal');
  const n=new T.Vector3();
  for(let i=0;i<point.count;i++){
    const u=Math.min(1,Math.max(0,(-point.getZ(i)-1.034)/1.365));
    point.setY(i,point.getY(i)-.106*u*(.81+.19*u));
    n.fromBufferAttribute(normals,i);
    n.z-=n.y*.106/1.365*(.81+.38*u);
    n.normalize();normals.setXYZ(i,n.x,n.y,n.z);
  }
  return geometry;
}
function pressing(){
  const a=[],uv=[],idx=[],nx=96,ny=42;
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const u=i/nx,v=j/ny,x=.773*(2*u-1);
    a.push(x,bonnet(x,v),-1.03-v*(1.328-.061*(2*u-1)**8));
    uv.push(u,v);
    if(i<nx&&j<ny){
      const p=i+(nx+1)*j,q=p+nx+1;
      idx.push(p,p+1,q,p+1,q+1,q);
    }
  }
  const g=new T.BufferGeometry();g.setIndex(idx);
  g.setAttribute('position',new T.Float32BufferAttribute(a,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();return g;
}
export function makeJeep(scene,renderer,cheap,sky,arrival=false) {
  const vec=(...a)=>new T.Vector3(...a);
  const jeep=new T.Group();scene.add(jeep);jeep.name='Safari vehicle · cabin';
  const gloss=bonnetProbe(scene,renderer,jeep,cheap);
  const {mat,trim,black,steel,hardware,dash,paint,faded,casework}=cabinTrim(sky,arrival===true,gloss.uniforms);
  const rubber=mat(0x242423,.011,.711),lip=mat(0x92918c,.33,.26);
  const leather=dash.clone();leather.onBeforeCompile=dash.onBeforeCompile;
  leather.color.setHex(0x44423d);leather.roughness=.49;
  const frame=new Map(),pairs=[];
  let layers=frame;
  // Batch each solid material into one draw, including the wiper
  // linkages, seal, bolt heads, air vents and small instrument details.
  function add(geo,m,x,y,z){
    if(!layers.has(m))layers.set(m,[]);
    const part=new T.Object3D();part.position.set(x,y,z);
    layers.get(m).push({part,geo});return part;
  }
  const box=(m,pos,size,r=.01)=>add(r?new RoundedBoxGeometry(...size,m===faded||r>.021?3:1,r):new T.BoxGeometry(...size),m,...pos);
  const pipe=(m,a,b,r,rb=r,n=10)=>{
    const A=vec(...a),B=vec(...b),p=add(new T.CylinderGeometry(rb,r,A.distanceTo(B),n),m,...A.clone().lerp(B,.5).toArray());
    p.quaternion.setFromUnitVectors(vec(0,1,0),B.sub(A).normalize());return p;
  };
  const bent=(m,points,r)=>{
    add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>vec(...p))),points.length*4,r,8),m,0,0,0);
  };
  function stud(x,y,z,r=.008){
    pipe(steel,[x,y-.003,z],[x,y+.001,z],r*1.42);
    pipe(hardware,[x,y+.001,z],[x,y+.007,z],r,r,6);
  }
  box(paint,[0,1.049,-1.55],[1.865,.322,1.766],.065);
  box(black,[0,1.168,-1.674],[1.56,.126,1.372],.037);
  add(pressing(),paint,0,0,0);
  // Folded leading edge, a rolled steel brush rail and its fixings.
  bent(steel,[[-.781,1.194,-2.337],[-.706,1.237,-2.366],[0,1.249,-2.386],[.706,1.237,-2.366],[.781,1.194,-2.337]],.008);
  for(const side of [-1,1]){
    const x=side*.776;
    box(paint,[x*.995,1.209,-1.655],[.017,.095,1.266],.008).rotation.x=.018;
    box(paint,[side*.846,1.174,-1.615],[.152,.157,1.421],.045);
    box(black,[x,1.24,-1.605],[.015,.021,1.277],.004);
    box(steel,[side*.824,1.254,-1.211],[.041,.008,.11],.004);
    stud(side*.824,1.259,-1.251);stud(side*.824,1.259,-1.174);
    const cx=side*.824;
    bent(hardware,[[cx-.038,1.247,-2.19],[cx-.036,1.271,-2.209],[cx,1.277,-2.212],[cx+.036,1.271,-2.209],[cx+.038,1.247,-2.19]],.005);
    box(trim,[side*.367,bonnet(side*.367,.21),-1.306],[.037,.026,.027],.009);
    stud(side*.367,bonnet(side*.367,.21)+.013,-1.306,.005);
  }
  for(const parts of frame.values())for(const {part} of parts)part.userData.nose=true;
  // Soft, slightly dusty dash pad. Set the vents down inside a raised lip.
  box(black,[0,1.166,-.696],[1.827,.363,.506],.041);
  box(black,[0,.822,-.67],[1.818,.496,.391],.051);
  box(black,[0,.574,.11],[1.779,.067,1.94],.028);
  padCabin({add,box,pipe,bent,black,trim,dash,rubber,steel,faded,lip,stud});
  for(const s of [-1,1]){
    // Painted pillar, padded lining, raised window seals and metal return.
    const x=s*.904;
    for(const [m,offset,z,width,depth,r] of [
      [steel,.001,-.845,.062,.038,.015],[black,0,-.823,.068,.046,.017],
      [faded,.002,-.799,.044,.042,.016],[steel,.021,-.803,.009,.014,.004],
      [trim,-.019,-.811,.017,.032,.008],[rubber,-.032,-.824,.018,.039,.009],
      [trim,.029,-.811,.02,.035,.009],[black,.036,-.823,.018,.048,.007]
    ])box(m,[x+s*offset,1.81,z],[width,1.024,depth],r).rotation.x=.29;
    // The retaining bead follows the seal all the way to the scuttle.
    pipe(faded,[x-s*.023,1.461,-.904],[x-s*.023,2.163,-.695],.0032);
    pipe(steel,[x-s*.028,1.458,-.906],[x-s*.028,2.17,-.693],.0021);
    box(trim,[x,1.145,.108],[.107,.281,1.91],.033);
    box(black,[x,.8,.108],[.13,.511,1.91],.017);
    box(dash,[x,1.247,.11],[.143,.076,1.848],.012);
    box(paint,[x+s*.02,1.077,.03],[.117,.3,1.865]);
    // Slim upright at the back of the open window.
    pipe(trim,[x,1.27,.483],[x,2.212,.483],.022);
    for(const y of [1.296,2.151])pipe(black,[x,y-.027,.483],[x,y+.027,.483],.028);
    box(steel,[x,2.201,.08],[.106,.076,1.404],.017);
    box(black,[x,1.279,.1],[.043,.018,1.56],.007);
    // Bent and articulated wiper arm. Blade rests on a rubber edge,
    // with two pairs of separate springs floating just above it.
    const q=s*.437,pivot=q+.261;
    pipe(black,[pivot,1.366,-.972],[pivot,1.441,-.994],.025,.019);
    stud(pivot,1.444,-.994,.013);
    layers=new Map();pairs.push({pivot,parts:layers});
    box(steel,[pivot-.029,1.455,-.99],[.068,.022,.032],.009).rotation.z=-.146;
    box(hardware,[pivot-.026,1.462,-.978],[.023,.004,.014],.001).rotation.z=-.12;
    const arm=box(steel,[pivot-.156,1.475,-.981],[.207,.011,.023],.003);
    arm.rotation.set(.13,.061,-.091);
    pipe(lip,[pivot-.245,1.488,-.976],[pivot-.071,1.471,-.992],.0018);
    pipe(hardware,[pivot-.238,1.483,-.968],[pivot-.052,1.466,-.981],.0012);
    for(const u of [.033,.054,.249]){
      const y=1.459+.1*u,z=-.99+.069*u;
      pipe(hardware,[pivot-u,y+.001,z+.01],[pivot-u,y+.002,z+.015],.0042,.0036,8);
      pipe(steel,[pivot-u,y+.0016,z+.014],[pivot-u,y+.002,z+.016],.0021,.002,8);
    }
    pipe(trim,[pivot-.232,1.473,-.987],[pivot-.066,1.459,-.994],.0029);
    bent(steel,[[q+.037,1.483,-.98],[q-.004,1.486,-.974],[q-.026,1.484,-.963],[q-.027,1.472,-.961]],.0047);
    box(black,[q-.036,1.472,-.956],[.046,.014,.028],.003);
    box(steel,[q-.03,1.453,-.955],[.623,.006,.012],.002);
    pipe(hardware,[q-.338,1.455,-.948],[q+.281,1.455,-.948],.0012);
    box(rubber,[q-.03,1.446,-.943],[.633,.01,.011],.003);
    for(const j of [-1,1]){
      const a=q-.032+j*.15;
      bent(trim,[[q-.034,1.473,-.966],[a,1.471,-.967],[a+.063*j,1.459,-.964]],.0033);
      bent(steel,[[a-.121,1.453,-.959],[a-.096,1.465,-.962],[a,1.468,-.964],[a+.099,1.464,-.962],[a+.118,1.453,-.961]],.0025);
      box(trim,[a,1.467,-.962],[.019,.012,.015],.003);
      pipe(lip,[a,1.468,-.971],[a,1.468,-.953],.0027);
      for(const k of [-1,1]){
        const x=a+k*.088;
        box(steel,[x,1.458,-.958],[.021,.011,.008],.002);
        pipe(lip,[x,1.46,-.961],[x,1.46,-.952],.0018);
      }
    }
    layers=frame;
  }
  box(trim,[0,2.219,-.69],[1.91,.079,.162],.036);
  box(dash,[0,2.274,.045],[1.891,.097,1.51],.035);
  const pane=windscreen();jeep.add(pane);
  // Passenger grab rail, inset glovebox, recessed instrument cluster.
  box(dash,[-.415,1.132,-.493],[.622,.231,.057],.018);
  pipe(steel,[-.69,1.234,-.444],[-.195,1.234,-.444],.022);
  for (const x of [-.686,-.20])pipe(black,[x,1.234,-.531],[x,1.234,-.437],.025);
  const ivory=mat(0xddd5ba),copper=mat(0xda7842);
  const clockwork=instrumentPanel(jeep,{box,pipe,stud,black,rubber,trim,steel,lip,ivory,copper,dash,mat});
  // Front seats, piped canvas cushions and the transmission tunnel.
  const fabric=dash.clone();fabric.onBeforeCompile=dash.onBeforeCompile;
  fabric.color.setHex(0x514a39);fabric.roughness=.97;
  for(const side of [-1,1]){
    const x=side*.42;
    box(black,[x,.702,.192],[.484,.191,.481],.036);
    box(fabric,[x,.864,.157],[.551,.164,.578],.07);
    box(fabric,[x,1.212,.393],[.54,.656,.161],.074).rotation.x=.103;
    for(const j of [-1,1]){
      box(leather,[x+j*.22,1.213,.354],[.098,.631,.142],.042).rotation.x=.119;
      box(leather,[x+j*.214,.925,.163],[.09,.071,.51],.028);
      pipe(steel,[x+j*.082,1.51,.433],[x+j*.082,1.684,.453],.011);
      bent(black,[[x+j*.187,.912,-.115],[x+j*.187,.938,-.046],[x+j*.187,.944,.285]],.0036);
    }
    box(fabric,[x,1.659,.445],[.343,.207,.139],.06).rotation.x=.093;
    box(black,[x-side*.287,.976,.214],[.061,.136,.095],.016);
    box(copper,[x-side*.287,1.044,.213],[.046,.009,.065],.003);
  }
  // Open observation bay, recessed footwell and side-facing folding seats.
  // Leave the sightline clear from the raised position above the front seats.
  box(black,[0,.572,1.746],[1.782,.067,1.462],.02);
  for(let i=-5;i<=5;i++)box(rubber,[i*.072,.61,1.693],[.042,.012,1.405],.006);
  box(trim,[0,.923,2.383],[1.815,.711,.102],.023);
  box(paint,[0,1.24,2.399],[1.866,.075,.137],.016);
  box(dash,[0,1.279,2.371],[1.835,.048,.141],.017);
  box(steel,[0,1.141,2.323],[.197,.079,.022],.01);
  box(black,[0,1.14,2.302],[.148,.041,.033],.008);
  for(const s of [-1,1]){
    const x=s*.901;
    box(trim,[x,.914,1.732],[.124,.69,1.361],.019);
    box(paint,[x,1.226,1.728],[.128,.067,1.387],.015);
    box(dash,[x,1.259,1.706],[.144,.057,1.413],.016);
    box(black,[s*.634,.759,1.628],[.418,.307,1.283],.028);
    box(fabric,[s*.626,.909,1.63],[.442,.12,1.279],.047);
    box(fabric,[s*.801,1.102,1.645],[.093,.301,1.269],.042).rotation.z=-s*.107;
    pipe(leather,[s*.414,.928,1.043],[s*.414,.928,2.221],.006);
    for(const z of [1.162,1.96]){
      box(leather,[s*.642,.972,z],[.036,.009,.353],.004);
      box(steel,[s*.444,.934,z],[.02,.039,.045],.006);
    }
    for(const y of [.824,1.177]){
      box(steel,[s*.746,y,2.32],[.114,.057,.029],.005);
      for(const u of [-1,1])stud(s*.746+u*.04,y,2.301);
    }
  }
  box(black,[0,.72,.154],[.281,.248,1.14],.044);
  box(leather,[0,.94,.341],[.261,.238,.487],.046);
  pipe(rubber,[0,.819,-.171],[0,.938,-.18],.098,.042,14);
  pipe(steel,[0,.904,-.182],[0,1.066,-.215],.017);
  add(new T.SphereGeometry(.043,16,14),black,0,1.085,-.218);
  pipe(black,[.42,1.193,-.498],[.42,1.27,-.312],.072,.047,26);
  const wheel=new T.Group();wheel.position.set(.42,1.268,-.314);
  wheel.rotation.x=-.47;jeep.add(wheel);
  const wrap=wheelCover();
  const rim=new T.Mesh(new T.TorusGeometry(.216,.019,28,98),wrap);
  rim.receiveShadow=true;
  wheel.add(rim);
  for(const [material,width,height,depth,z] of [[rubber,.418,.061,.043,0],[steel,.392,.012,.018,.014],[trim,.173,.119,.071,.015],[rubber,.157,.103,.037,.045],[trim,.053,.015,.004,.063]]){
    const bar=new T.Mesh(new RoundedBoxGeometry(width,height,depth,2,.017),material);
    bar.position.z=z;bar.receiveShadow=true;rim.add(bar);
  }
  const inside=cabinMirror(jeep,{pipe,trim,black,steel},cheap);
  const mirrors=makeMirrors(jeep,{add,box,pipe,bent,trim,steel,black,hardware,casework},cheap);
  function commit(parent,source,toLocal){
    for(const [material,parts] of source){
      const shapes=parts.map(({part,geo})=>{
        part.updateMatrix();
        const g=geo.index?geo.toNonIndexed():geo;
        if(toLocal)part.matrix.premultiply(toLocal);
        g.applyMatrix4(part.matrix);
        return part.userData.nose?slopingBonnet(g):g;
      });
      const mesh=new T.Mesh(mergeGeometries(shapes),material);
      mesh.receiveShadow=true;
      parent.add(mesh);
    }
  }
  commit(jeep,frame);
  const wipe=wipers(jeep,commit,pairs);
  if(arrival)for(const material of [dash,leather,fabric,paint,steel,rubber,wrap])inShade(material,arrival===true?null:arrival);
  const token=onDashboard(jeep);
  function reflection(camera,t,steer=0,turn=steer*8,night=0,rain=0,warm=0,speed=0){
    clockwork(t,speed,night);
    pane.userData.night=night;
    const reflected=gloss.refresh(camera,t,night,rain,warm);
    token(t,steer);
    rim.rotation.z=turn;
    mirrors(scene,renderer,camera,t,reflected);
    inside(scene,renderer,camera,t);
  }
  return {jeep,reflection,wipe};
}

// Only update a mirror in view. Looking from a different seat changes
// the angle of the reflected track. At most one mirror pass per refresh.
function makeMirrors(jeep,parts,cheap){
  const rear=landscapeView(new T.PerspectiveCamera(53.8,.609,.26,1760)),projected=new T.Vector3();
  const wings=[-1,1].map(side=>{
    const back=wing(parts,side);
    const w0=cheap?154:228,h0=cheap?252:374;
    const target=new T.WebGLRenderTarget(w0,h0,{depthBuffer:true});
    target.depthTexture=new T.DepthTexture(w0,h0,T.UnsignedIntType);
    const reprojection=new T.Matrix4(),oldView=new T.Matrix4(),oldEye=new T.Vector3(),direction=new T.Quaternion();
    target.texture.repeat.x=-1;target.texture.offset.x=1;
    // Mount the glass on the shell normal. A box with a reflective
    // side wrapped the image around the edge and lost the bottom bezel.
    const normal=new T.Vector3(0,0,1).applyQuaternion(back.quaternion);
    const g=silvering();
    const glass=new T.MeshBasicMaterial({map:target.texture,color:0xe0e0db});
    glass.onBeforeCompile=s=>{
      s.uniforms.rearView={value:reprojection};
      s.uniforms.rearDepth={value:target.depthTexture};
      s.fragmentShader='uniform mat4 rearView;uniform highp sampler2D rearDepth;\n'+s.fragmentShader.replace('#include <map_fragment>',`
        // Reproject the last rear view each frame at the depth of the
        // road, animals or gate seen in it. The overscan covers the rim
        // as the passenger moves between full reflection passes.
        vec2 centre=vMapUv-.5;
        float radius=dot(centre,centre);
        vec2 image=centre*(.814+.167*radius)+.5;
        vec4 nearPoint=rearView*vec4(2.*image-1.,-1.,1.);
        vec4 line=rearView*vec4(0.,0.,2.,0.);
        vec2 view=image;
        for(int i=0;i<3;i++){
          float d=2.*texture2D(rearDepth,view).r-1.;
          float h=(d*nearPoint.w-nearPoint.z)/(line.z-d*line.w);
          vec4 q=nearPoint+h*line;
          view=clamp(.5+.5*q.xy/max(.012,q.w),.003,.997);
        }
        diffuseColor*=texture2D(map,view);
        // Millimetre-scale edge of the bevel. Road dust accumulates
        // along the seal, leaving the centre wiped mostly clear.
        vec2 corner=abs(centre)*vec2(.157,.2776)-vec2(.049,.1093);
        float dist=.0295-length(max(corner,0.))-min(0.,max(corner.x,corner.y));
        float edge=1.-smoothstep(.0003,.006,dist);
        float haze=1.-smoothstep(.001,.024,dist);
        float dust=fract(52.36*fract(dot(floor(vMapUv*vec2(329.,582.)),vec2(.06711056,.00583715))));
        float grit=smoothstep(.891,.984,dust)*haze;
        float day=smoothstep(.0015,.117,dot(diffuseColor.rgb,vec3(.33,.47,.2)));
        diffuseColor.rgb*=1.-edge*.49-.18*step(.9983,dust)-.053*grit-.104*radius;
        diffuseColor.rgb+=vec3(.97,.794,.643)*day*(.009+.016*radius+.038*grit+.012*haze*dust);
      `);
    };
    const mirror=new T.Mesh(g,glass);
    mirror.position.copy(back.position).addScaledVector(normal,wingGlass.z);
    mirror.quaternion.copy(back.quaternion);jeep.add(mirror);
    return {target,mirror,normal,updated:-1,reprojection,oldView,oldEye,direction};
  });
  const ray=new T.Vector3(),rotation=new T.Quaternion(),axis=new T.Euler(0,0,0,'YXZ');
  return (scene,renderer,camera,t,reflected)=>{
    for(const side of wings){
      side.mirror.getWorldPosition(projected).project(camera);
      if(projected.z>=1||projected.z<0||Math.abs(projected.x)>1.19||Math.abs(projected.y)>1.32)continue;
      rear.position.copy(side.mirror.position).applyMatrix4(jeep.matrixWorld);
      ray.subVectors(side.mirror.position,camera.position).normalize().reflect(side.normal);
      axis.x=Math.asin(ray.y);axis.y=Math.atan2(-ray.x,-ray.z);
      rear.quaternion.copy(jeep.quaternion).multiply(rotation.setFromEuler(axis));
      rear.updateMatrixWorld();
      const interval=t-side.updated;
      // Reproject for one extra tick if the bonnet view just drew.
      // On a large move, turn or time jump render both immediately.
      const spare=reflected?(cheap?.051:.043):0;
      if(side.updated>=0&&interval>=0&&interval<(cheap?.226:.139)+spare&&
         rear.position.distanceToSquared(side.oldEye)<(cheap?1.31:.554)+spare*7.8&&
         Math.abs(side.direction.dot(rear.quaternion))>.99939){
        side.reprojection.multiplyMatrices(side.oldView,rear.matrixWorld).multiply(rear.projectionMatrixInverse);
        continue;
      }
      side.updated=t;
      side.direction.copy(rear.quaternion);side.oldEye.copy(rear.position);
      side.oldView.multiplyMatrices(rear.projectionMatrix,rear.matrixWorldInverse);
      side.reprojection.identity();
      const last=renderer.getRenderTarget(),shadows=renderer.shadowMap.autoUpdate,visible=jeep.visible;
      try{
        jeep.visible=false;renderer.shadowMap.autoUpdate=false;
        renderer.setRenderTarget(side.target);renderer.render(scene,rear);
      }finally{
        renderer.shadowMap.autoUpdate=shadows;renderer.setRenderTarget(last);jeep.visible=visible;
      }
      break;
    }
  };
}
