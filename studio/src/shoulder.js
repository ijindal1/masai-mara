import * as T from 'three';
import {panel,textile} from './textiles.js';

const {sin,cos,PI}=Math,{smoothstep}=T.MathUtils;

// Each row runs from the diagonal edge of the cloth towards the outside
// of the left shoulder. Millimetres in the bind pose, from front to back.
// The two tails meet under the belt. The arm passes through the open side.
const crossed=[
  [[-170,1083,38],[-116,1087,126],[-8,1086,157],[113,1086,131],[170,1085,32]],
  [[-167,1165,78],[-110,1150,154],[4,1146,183],[130,1142,155],[190,1144,21]],
  [[-119,1270,151],[-46,1242,188],[77,1227,187],[165,1216,146],[201,1200,19]],
  [[-20,1370,174],[49,1345,195],[128,1319,174],[175,1293,142],[210,1272,24]],
  [[58,1457,148],[91,1422,174],[151,1403,157],[184,1379,130],[207,1357,91]],
  [[82,1514,109],[111,1499,133],[148,1486,123],[183,1473,110],[209,1456,98]],
  [[85,1562,79],[111,1553,86],[148,1548,84],[177,1542,78],[213,1524,68]],
  [[86,1594,8],[112,1589,10],[143,1581,16],[182,1572,11],[214,1563,3]],
  [[79,1572,-69],[108,1561,-86],[146,1553,-82],[188,1540,-80],[221,1525,-69]],
  [[58,1528,-111],[98,1500,-126],[148,1494,-123],[186,1474,-116],[207,1458,-91]],
  [[-21,1451,-135],[51,1413,-162],[125,1390,-145],[177,1372,-117],[194,1346,-95]],
  [[-128,1346,-118],[-53,1324,-155],[73,1301,-178],[169,1289,-120],[208,1266,12]],
  [[-184,1226,-41],[-127,1215,-118],[-5,1206,-155],[132,1199,-123],[199,1190,21]],
  [[-190,1147,24],[-126,1148,-94],[-11,1150,-137],[121,1145,-100],[190,1146,24]],
  [[-172,1085,34],[-116,1086,-82],[-1,1084,-117],[110,1086,-88],[172,1087,33]]
];

// A narrower cloth, folded lengthways over the field shirt. It sits to
// the outside of the binocular strap and clears both elbows at the wheel.
const folded=[
  [[58,1061,166],[91,1049,151],[126,1038,141],[158,1018,128],[179,1017,91]],
  [[66,1171,168],[91,1167,169],[125,1155,157],[153,1149,141],[173,1148,108]],
  [[78,1267,147],[97,1262,158],[126,1256,154],[155,1248,142],[171,1231,124]],
  [[83,1338,112],[102,1332,132],[129,1324,124],[154,1315,118],[178,1304,108]],
  [[85,1400,75],[103,1389,96],[128,1382,87],[158,1374,81],[184,1358,76]],
  [[83,1445,-10],[104,1439,-7],[131,1430,-9],[154,1429,-14],[179,1411,-4]],
  [[80,1412,-91],[107,1407,-114],[131,1406,-111],[157,1399,-103],[189,1382,-94]],
  [[64,1311,-145],[93,1315,-155],[129,1319,-141],[163,1318,-134],[187,1310,-111]],
  [[49,1216,-147],[83,1213,-151],[125,1207,-142],[160,1202,-123],[182,1198,-92]],
  [[19,1102,-148],[69,1095,-154],[121,1086,-137],[162,1081,-108],[199,1071,-78]],
  [[-18,994,-158],[50,981,-161],[110,974,-148],[179,971,-108],[201,952,-97]]
];

const cache=new Map();
function fold(o,driver,loose,skeleton){
  const rows=driver?folded:crossed;
  const spans=rows.map(row=>new T.CatmullRomCurve3(row.map(v=>new T.Vector3(...v))));
  const cols=loose?30:60,steps=(rows.length-1)*(loose?3:6);
  const geometry=panel(cols,steps);
  const {position,color,uv}=geometry.attributes;
  const bones=[],weight=[];
  const id=name=>skeleton.bones.indexOf(o.bones[name]);
  const pelvis=id('pelvis'),chest=id('spine_03'),spine=id('spine_01');
  const p=new T.Vector3(),tangent=new T.Vector3();
  const lines=Array.from({length:cols+1},(_,i)=>new T.CatmullRomCurve3(spans.map(span=>span.getPoint(i/cols))));
  for(let j=0;j<=steps;j++){
    for(let i=0;i<=cols;i++){
      const line=lines[i],u=i/cols,hem=Math.min(u,1-u);
      const v=j/steps,k=j*(cols+1)+i;
      line.getPoint(v,p);line.getTangent(v,tangent);
      const draw=sin(v*PI),gather=sin(PI*u);
      const f=2*PI*((driver?2.9:4.26)*u+.125*sin(v*8+u*7)+.08*sin(v*10-7*u));
      const ridge=.77*sin(f)+.175*cos(f*1.73+v*6)+.13*sin(2*f+.5);
      const pinch=Math.exp(-(((v-.457)*24)**2));
      const tuck=driver?1:smoothstep(p.y,1090,1160);
      const depth=(driver?4.5:6.74)*ridge*(1+.24*draw)*tuck+1.86*(hem<.02?1:0);
      p.x+=.24*depth*sin(3*u)+(driver?0:7)*sin(8*v)*gather-9*(u-.5)*pinch;
      p.y-=tangent.z*depth+gather*(1-draw)*(driver?7:4);
      p.z+=tangent.y*depth;
      if(!driver){
        const belt=1-smoothstep(p.y,1102,1143);
        p.x*=1-.103*belt;
        p.z=(p.z-20)*(1-.087*belt)+20;
      }
      if(loose&&!driver){
        const fall=1-smoothstep(p.y,1085,1230);
        p.x*=1.042+.197*fall;
        p.z=(p.z-20)*(1.107+.217*fall)+21;
        p.y-=fall*(134+41*cos(4*u+v*6)+24*ridge);
      }
      position.setXYZ(k,p.x*.001,p.y*.001,p.z*.001);
      const w=driver?.51:1.418,h=driver?3.01:3.49;
      uv.setXY(k,u*w+.09*sin(v*5),v*h+.18*u+.018*ridge);
      const a=(.864+.163*ridge+.041*sin(31*u))*(hem<.01?.37:1);
      color.setXYZ(k,a,a,a);
      const upper=smoothstep(p.y,driver?1035:1110,driver?1160:1240);
      const lower=1-smoothstep(p.y,driver?912:1087,driver?1040:1160);
      bones.push(pelvis,spine,chest,0);weight.push(lower,1-lower-upper,upper,0);
    }
  }
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(bones,4));
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weight,4));
  geometry.computeVertexNormals();
  return geometry;
}
export function shoulder(o){
  const driver=o.kind==='driver',extra=o.extra;
  const key=o.kind+(extra?'road':'camp');
  const skeleton=o.group.children.find(child=>child.isSkinnedMesh).skeleton;
  if(!cache.has(key))cache.set(key,fold(o,driver,extra,skeleton));
  const mesh=new T.SkinnedMesh(cache.get(key),textile(extra?'indigo':'red'));
  mesh.name='Folded shúkà';mesh.castShadow=mesh.receiveShadow=true;
  o.group.add(mesh);mesh.bind(skeleton,new T.Matrix4());
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,1.23,0),.64);
}
