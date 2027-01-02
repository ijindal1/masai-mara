import * as T from 'three';

// Coordinates below are millimetres in the ankle frame, starting on the
// medial side of the heel. Both soles are cut to their actual foot prints.
const sole=[
  [-30,-49],[-15,-66],[7,-68],[27,-59],[39,-36],[45,17],[52,66],
  [62,104],[61,150],[51,177],[26,206],[-8,219],[-36,217],[-45,204],
  [-49,172],[-48,118],[-40,72],[-34,37],[-34,-26]
];
const cache=new Map(),material=new T.MeshStandardMaterial({
  vertexColors:true,side:T.DoubleSide,roughness:.79
});
function cut(maker,side,height){
  const positions=[],colors=[],indices=[];
  const tone=new T.Color();
  function add(x,y,z,c,light=1){
    positions.push(side*x*.001,y*.001-height,z*.001);
    tone.setHex(c).multiplyScalar(light);
    colors.push(tone.r,tone.g,tone.b);
    return positions.length/3-1;
  }
  function quad(a,b,c,d){indices.push(a,b,c,a,c,d)}
  const charcoal=0x201f1e,leather=maker?0x83462c:0x50301f;
  const edge=new T.CatmullRomCurve3(sole.map(([x,z])=>new T.Vector3(x,0,z)),true);
  const n=64;
  // Rounded rubber tread, then a thin contrasting welt and foot bed.
  for(const [y,r,c] of [[0,.924,charcoal],[2,.985,charcoal],[10,1,charcoal],
    [11,.993,0x986548],[13,1,leather],[18,.998,leather],[20,.955,0x4c3426]]){
    for(let i=0;i<n;i++){
      const p=edge.getPointAt(i/n);
      const z=76+(p.z-76)*r;
      const k=add((5+(p.x-5)*r)*(maker?.91:1),y+Math.max(0,z-172)**2*.002,
        maker?z*.817+4:z,c,.88+.086*Math.sin(i*16));
      const next=i===n-1?k-n+1:k+1;
      if(k>=n)quad(k-n,k,next,next-n);
    }
  }
  const end=positions.length/3-n;
  for(let i=1;i<n-1;i++)indices.push(0,i+1,i,end,end+i,end+i+1);
  // Sweep the bands across the instep and round the heel. A recessed line
  // on each side catches the light even when the shoe is mostly in shade.
  function strap(path,width,axis){
    const curve=new T.CatmullRomCurve3(path.map(a=>new T.Vector3(...a)));
    const widthAxis=new T.Vector3(...axis),v=new T.Vector3();
    const section=[-.5,-.45,-.4,-.37,.37,.4,.45,.5];
    for(let i=0;i<=24;i++){
      const s=i/24,p=curve.getPoint(s),along=curve.getTangent(s);
      v.copy(widthAxis).addScaledVector(along,-widthAxis.dot(along)).normalize();
      for(const [j,d] of section.entries()){
        const q=p.clone().addScaledVector(v,d*width);
        const k=add(q.x,q.y,q.z,leather,[.6,1.4,1.74,.8,.96,1.74,1.4,.6][j]);
        if(i&&j)quad(k-9,k-8,k,k-1);
      }
    }
  }
  if(maker){
    strap([[-43,14,91],[-41,43,94],[-24,59,99],[7,61,110],[38,53,110],[50,40,108],[51,13,107]],26,[0,0,1]);
    strap([[-33,16,24],[-32,49,23],[-27,83,41],[0,89,59],[33,66,71],[47,45,83],[46,15,87]],24,[0,0,1]);
    strap([[-30,31,25],[-30,63,-14],[-14,60,-42],[11,60,-45],[33,57,-24],[39,19,28]],19,[0,1,0]);
  }else{
    strap([[-46,15,137],[-44,43,138],[-28,62,138],[0,66,134],[27,62,131],[50,53,127],[58,38,124],[58,16,120]],35,[0,0,1]);
    strap([[-35,17,39],[-33,58,39],[-26,94,54],[-4,112,69],[26,95,76],[49,62,85],[54,16,88]],32,[0,0,1]);
    strap([[-34,25,50],[-30,68,-5],[-24,70,-45],[-1,64,-61],[27,64,-43],[42,50,0],[45,22,40]],23,[0,1,0]);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}
export function sandals(o){
  for(const side of [-1,1]){
    const foot=side>0?'foot_l':'foot_r',key=o.kind+foot;
    if(!cache.has(key))cache.set(key,cut(o.kind==='maker',side,o.rest[foot].y));
    const m=new T.Mesh(cache.get(key),material);
    m.name='Leather sandal';m.castShadow=m.receiveShadow=true;o.bones[foot].add(m);
  }
}
