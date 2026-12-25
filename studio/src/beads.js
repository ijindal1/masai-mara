import {tripStorage} from './storage.js';
import * as T from 'three';
const {sin,cos,PI}=Math;
const key='engine-off.talek.loop.1',tau=PI*2;
export const palette=[
  ['Red',0xd62f1b],['Orange',0xff9719],['Ivory',0xfff5d5],
  ['Green',0x14966e],['Blue',0x2698da],['Indigo',0x162d65]
];
export const count=24;
let saved=[];
try{
  const list=JSON.parse(tripStorage.getItem(key));
  if(Array.isArray(list)&&list.length===count&&list.every(i=>Number.isInteger(i)&&i>=0&&i<palette.length))saved=list;
}catch{}
export function loop(){return saved}
export function keepLoop(list){
  if(list.length!==count)return;
  saved=list.slice();
  try{tripStorage.setItem(key,JSON.stringify(saved))}catch{}
}
const V=(...a)=>new T.Vector3(...a);
function item(parent,geo,mat,x,y,z){
  const m=new T.Mesh(geo,mat);m.position.set(x,y,z);
  m.receiveShadow=m.castShadow=true;parent.add(m);return m;
}
function material(color,metalness=0,roughness=.54){
  return new T.MeshStandardMaterial({color,metalness,roughness});
}
function glass(parent,number,detail=false){
  // A rounded seed bead with a real bore and a slightly flared lip.
  const section=[[.26,-.73],[.71,-.73],[.94,-.61],[1,-.38],[1,.42],[.9,.6],[.71,.71],[.26,.71],[.26,-.73]];
  const geo=detail?new T.LatheGeometry(section.map(p=>new T.Vector2(...p)),16):new T.IcosahedronGeometry(1,0);
  const crystal=material(0xffffff,.069,.237);
  if(detail){
    // Pale rims catch sky from the open side of the stall. The bore is
    // darker than the lip even when the little beads are in diffuse light.
    const shade=[.18,.72,.93,1.04,1.04,.89,.7,.12,.18];
    const values=new Float32Array(geo.attributes.position.count*3);
    for(let j=0;j<values.length/3;j++)values.fill(shade[j%section.length],j*3,j*3+3);
    geo.setAttribute('color',new T.BufferAttribute(values,3));
    crystal.vertexColors=true;
    crystal.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 gaze=normalize(vViewPosition);
        vec3 skyRay=reflect(-gaze,normal);
        float cap=pow(max(0.,dot(skyRay,normalize(vec3(-.61,.42,.65)))),14.);
        float strip=exp(-pow(abs(skyRay.y-.34)*7.5,2.))*smoothstep(-.15,.56,skyRay.z);
        float fres=pow(1.-clamp(dot(normal,gaze),0.,1.),3.);
        outgoingLight*=.8+.37*clamp(dot(normal,gaze),0.,1.);
        outgoingLight+=vec3(.8,.9,1.)*(.046*fres+.56*cap+.23*strip);
        #include <opaque_fragment>
      `);
    };
    crystal.customProgramCacheKey=()=>'enamel bead';
  }
  const m=new T.InstancedMesh(geo,crystal,number);
  m.count=0;parent.add(m);
  m.frustumCulled=false;
  m.castShadow=m.receiveShadow=true;
  const transform=new T.Object3D(),col=new T.Color();
  const set=(i,x,y,z,angle,scale,color,u=0,v=0)=>{
    transform.position.set(x,y,z);
    transform.rotation.set(u,angle,v+PI*.5,'YXZ');
    transform.scale.setScalar(scale);transform.updateMatrix();
    m.setMatrixAt(i,transform.matrix);
    m.setColorAt(i,col.setHex(color).multiplyScalar(.94+.16*sin(38.517*i+1.078)));
    m.count=Math.max(m.count,i+1);
  };
  return {m,set,refresh(){
    m.instanceMatrix.needsUpdate=true;
    if(m.instanceColor)m.instanceColor.needsUpdate=true;
  }};
}
const radius=.042,r=.00662;
const theta=i=>(i+.5)*tau/count;
const bowlAt=i=>[.089*(i-2.5),.033,-.124+.012*(i-2.5)**2];
function string(parent,interactive=false){
  const group=new T.Group();parent.add(group);
  const beads=glass(group,count,true);
  const cord=material(0x51301d),metal=material(0xcc9a4e,.63,.31);
  item(group,new T.TorusGeometry(radius,.00134,7,72),cord,0,0,0).rotation.x=PI/2;
  item(group,new T.TorusGeometry(.0123,.00161,9,37),metal,0,0,-.052).rotation.x=PI/2;
  item(group,new T.CylinderGeometry(.003,.003,.012,10),metal,0,.001,-.047).rotation.x=1.57;
  let last=null;
  return {group,paint(list,moment=0,start=0,first=-1){
    const flight=interactive&&first>=0&&moment-start<1.36;
    if(!flight&&list===last)return;
    last=flight?null:list;
    beads.m.count=0;
    for(let i=0;i<list.length;i++){
      const a=theta(i),slot=list[i],color=palette[slot][1];
      const t=flight&&i>=first?T.MathUtils.smoothstep(moment-start-(i-first)*.032,0,.33):1;
      const q=bowlAt(slot);
      beads.set(i,t*radius*sin(a)+(1-t)*q[0],.00067*sin(a*7)+(1-t)*.031+.069*sin(t*PI),
        -t*radius*cos(a)+(1-t)*(q[2]-.062),-a+2.52*(1-t),r,color,0,.036*cos(i*7));
    }
    beads.refresh();
  }};
}
export function onDashboard(jeep){
  const hanger=new T.Group();
  hanger.name='The bead loop from Talek';jeep.add(hanger);
  hanger.position.set(.163,2.19,-.717);
  const token=string(hanger);
  token.group.position.set(0,-.164,0);token.group.rotation.x=PI/2;
  item(hanger,new T.CylinderGeometry(.0015,.0015,.116,7),material(0x5b341d),0,-.055,0);
  item(hanger,new T.CylinderGeometry(.004,.004,.012,8),material(0xbd8544,.39),0,-.101,0);
  let last=0,roll=0,rate=0;
  return (time,steer)=>{
    hanger.visible=!!saved.length;
    if(!saved.length)return;
    token.paint(saved);
    const dt=T.MathUtils.clamp(time-last,0,.07);last=time;
    // Small damped pendulum mounted to the headliner. Dashboard and mirror
    // remain unobstructed when the guest is looking down the road.
    const target=T.MathUtils.clamp(-steer*.48-jeep.rotation.z,-.22,.22);
    rate+=(target-roll)*51*dt-rate*3.5*dt;
    roll+=rate*dt;
    hanger.rotation.set(-.023+.032*sin(time*2.2),.24*sin(time*.83),roll+.029*cos(time*1.4),'ZXY');
  };
}
export function makeTable(parent){
  const tray=new T.Group();parent.add(tray);tray.position.set(0,.795,.14);
  const thread=string(tray,true);thread.group.position.set(0,.008,.062);
  const teak=material(0x75462a,.05),pot=material(0xbd5629,.041),brass=material(0xc89147,.51,.26);
  const profile=[[0,.004],[.022,.004],[.031,.011],[.036,.03],[.038,.032],[.039,.029],[.033,.01],[.027,.001],[0,.001]];
  const dish=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),32);
  teak.side=pot.side=T.DoubleSide;
  const filler=new T.CylinderGeometry(.033,.028,.017,24);
  const rim=new T.TorusGeometry(.038,.0013,6,32);
  // Keep the small contact patches anchored to the cloth. A shadow-map
  // texel is wider than a bead at the regional rendering distance.
  const shadow=tableShadow(tray);
  const scatter=glass(tray,530,true);
  let particle=0;
  for(let i=0;i<palette.length;i++){
    const [x,,z]=bowlAt(i);
    item(tray,dish,i%2?teak:pot,x,0,z);
    shadow.spot(x,z,.053,.051,.68);
    const well=material(palette[i][1],0,.52);
    well.color.multiplyScalar(.21);
    item(tray,filler,well,x,.0152,z);
    item(tray,rim,brass,x,.03,z).rotation.x=PI/2;
    for(let j=0;j<72;j++){
      const a=j*2.399963+1.4*i,dist=Math.sqrt((j+1)/72)*.031;
      scatter.set(particle++,x+dist*sin(a),.032-.004*j/72+.002*cos(j*(i+1)+4),z+dist*cos(a),a,.00475,
        palette[i][1],.38*sin(a*3.7),.75*cos(a*4.1));
    }
  }
  for(let i=0;i<20;i++){
    const x=Math.sign(sin(i+.01))*(.113+.041*cos(i*7.12));
    const z=.04+.051*cos(i*4.33);
    scatter.set(particle++,x,.005,z,i,.0055,palette[i%6][1],.1,i%4===0?1.48:.09);
    shadow.spot(x+.0006,z+.0005,.0097,.0085,.78);
  }
  const needle=item(tray,new T.CylinderGeometry(.00076,.00032,.118,7),brass,.163,.002,.091);
  needle.rotation.set(.14,.31,PI/2,'YXZ');
  shadow.finish();
  scatter.refresh();
  // Several finished loops are displayed on a beechwood bar at the stall.
  for(let i=0;i<9;i++){
    const sample=string(parent);
    sample.group.position.set(-.78+i*.102,1.306,-1.355);
    sample.group.rotation.set(PI*.5,0,.033*sin(61*i));
    sample.group.scale.setScalar(.942);
    sample.paint(Array.from({length:count},(_,j)=>(i+Math.floor(j/3)+(j%4===1?2:0))%6));
  }
  const point=V();
  return (visit,camera)=>{
    thread.paint(visit?.beads||saved,visit?.age,visit?.threadAt,visit?.from);
    if(visit?.stage!=='make')return;
    visit.targets=palette.map((_,i)=>{
      point.set(...bowlAt(i));tray.localToWorld(point).project(camera);
      return [(point.x+1)*.5,(1-point.y)*.5];
    });
  };
}

// Soft contact in the short space between the table and its light objects.
// Only the fixed objects leave marks in this local texture.
function tableShadow(parent){
  const sheet=document.createElement('canvas');
  sheet.width=1536;sheet.height=1024;
  const pen=sheet.getContext('2d');
  pen.translate(768,512);pen.scale(2048,2048);
  const spot=(x,z,w,d,opacity)=>{
    pen.save();pen.translate(x,z);pen.scale(w,d);
    const g=pen.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,'rgba(27,13,6,'+opacity+')');
    g.addColorStop(.34,'rgba(27,13,6,'+opacity*.84+')');
    g.addColorStop(.73,'rgba(40,19,9,'+opacity*.28+')');
    g.addColorStop(1,'rgba(53,29,14,0)');
    pen.fillStyle=g;pen.fillRect(-1,-1,2,2);pen.restore();
  };
  const finish=()=>{
    pen.strokeStyle='#30170793';pen.lineWidth=.0023;
    pen.beginPath();pen.moveTo(.107,.11);pen.lineTo(.221,.074);pen.stroke();
    pen.lineWidth=.0038;pen.strokeStyle='#28140662';
    for(const [z,r] of [[.0625,.042],[.011,.012]]){
      pen.beginPath();pen.arc(.001,z,r,0,Math.PI*2);pen.stroke();
    }
    pen.lineWidth=.009;pen.strokeStyle='#26140737';
    pen.beginPath();pen.arc(.001,.0625,.042,0,Math.PI*2);pen.stroke();
    const map=new T.CanvasTexture(sheet);map.anisotropy=4;map.colorSpace=T.SRGBColorSpace;
    const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
    const plane=item(parent,new T.PlaneGeometry(.75,.5),mat,0,.00056,0);
    plane.rotation.x=-PI/2;plane.castShadow=plane.receiveShadow=false;
    plane.userData.disposeMap=true;
  };
  return {spot,finish};
}
