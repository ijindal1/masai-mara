import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const {sin,cos,PI}=Math;
const v=(...a)=>new T.Vector3(...a);
export function rigging(basket){
  const sections=new Map(),dark=0x332b26,brass=0xb08343;
  const add=(g,col)=>{
    if(!sections.has(col))sections.set(col,[]);
    sections.get(col).push(g.index?g.toNonIndexed():g);
  };
  const tube=(p,q,w,col)=>{
    const a=v(...p),b=v(...q),d=a.distanceTo(b);
    const g=new T.CylinderGeometry(w,w,d,8);
    const rot=new T.Quaternion().setFromUnitVectors(v(0,1,0),b.clone().sub(a).normalize());
    const m=a.lerp(b,.5);
    add(g.applyQuaternion(rot).translate(m.x,m.y,m.z),col);
  };
  for(const side of [-1,1]){
    const x=1.102*side,z=.718*side;
    tube([x,3.02,-.716],[x,3.02,.716],.029,dark);
    tube([-1.12,3.02,z],[1.12,3.02,z],.029,dark);
    tube([-1.11,2.988,.259*side],[1.11,2.988,.259*side],.022,0x9c886f);
    const u=.266*side;
    for(let i=0;i<12;i++){
      const r=.177+.013*sin(i*.37);
      add(new T.TorusGeometry(r,.0164,7,38).rotateX(PI/2).translate(u,3+i*.035,-.044),i%5===0?brass:0x443d34);
    }
    for(let j=0;j<5;j++){
      const a=j*2*PI/5;
      tube([u+.203*cos(a),2.94,.203*sin(a)-.044],[u+.203*cos(a),3.42,.203*sin(a)-.044],.01,dark);
    }
    tube([u,2.82,-.044],[u,2.99,-.044],.055,brass);
    tube([u,2.81,-.04],[u,2.81,.292],.014,brass);
    tube([u-.112,2.81,.3],[u+.112,2.81,.3],.022,0x882b17);
    const hose=new T.CatmullRomCurve3([[u,2.858,.023],[u+.152*side,2.681,.23],[x,2.672,.676],[x,1.7,.74],[x,.47,.708]].map(q=>v(...q)));
    add(new T.TubeGeometry(hose,44,.017,8),dark);
  }
  for(const [color,parts] of sections){
    const mesh=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({color,roughness:.39,metalness:.38}));
    mesh.name='Burner · Frame';basket.add(mesh);
    for(const g of parts)g.dispose();
  }
  const profile=[[1.94,5.45],[2.44,6.6],[4.83,10.21],[7.9,14.24],[9.8,19.2],[10,23.4],[8.6,27.08],[5.4,30.1],[2.3,31.27],[0,31.42]];
  const curve=new T.SplineCurve(profile.map(p=>new T.Vector2(...p))).getPoints(48);
  const g=new T.LatheGeometry(curve,192),p=g.attributes.position;
  const c=[],id=new T.Color();
  for(let i=0;i<p.count;i++){
    const panel=Math.floor(i/curve.length)/8,t=panel%1;
    const factor=.973+.027*sin(t*PI);
    const y=p.getY(i);
    p.setXYZ(i,p.getX(i)*factor,y,p.getZ(i)*factor);
    const fabric=y<7.3?0x782b20:y>30.6?0x806049:[0xc54d2e,0xc7552b,0xef992d,0xf1c063,0xefd5a4,0x395f57][Math.floor(panel)%6];
    id.setHex(fabric).multiplyScalar((.65+.29*sin(t*PI))*(i%49%4===0?.92:1));
    c.push(id.r,id.g,id.b);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();
  const cloth=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,emissive:0xff842e,emissiveIntensity:.067,roughness:.81});
  const canopy=new T.Mesh(g,cloth);canopy.name='Balloon · Envelope';basket.add(canopy);
  const uniforms={time:{value:0},power:{value:0}};
  const flame=new T.Mesh(new T.CylinderGeometry(.41,.132,3.54,27,34,true),new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms,
    vertexShader:`
      varying vec2 coord;uniform float time,power;
      void main(){
        coord=uv;vec3 p=position;
        p.y=(p.y+1.77)*power-1.77;
        float z=uv.y;
        p.xz*=.8+.18*sin(uv.x*37.7+time*11.+z*35.);
        p.x+=.11*z*sin(z*12.-time*7.);
        p.z+=.08*z*cos(z*12.-time*9.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 coord;uniform float time,power;
      void main(){
        float z=coord.y;
        float bands=.53+.23*sin(coord.x*87.9646+time*10.+z*12.)+.15*sin(z*23.-time*14.);
        float a=(1.-smoothstep(.1,.58+.56*bands,z))*power*(.33+.33*bands);
        vec3 color=mix(vec3(.37,.51,.98),vec3(1.,.66,.21),smoothstep(0.,.17,z));
        gl_FragColor=vec4(color,a);
      }`
  }));
  const fire=new T.Group();fire.add(flame);
  flame.position.set(.266,5.18,-.044);basket.add(fire);
  const warm=new T.PointLight(0xff9a3e,0,7.1,1.86);warm.position.set(.245,3.56,-.041);
  basket.add(warm);
  return f=>{
    const heat=f?.heat||0,t=f?.age||0;
    fire.visible=heat>.016;
    uniforms.time.value=t;uniforms.power.value=heat;
    warm.intensity=heat*(3.6+.4*sin(t*51));
    cloth.emissiveIntensity=.041+.124*heat;
  };
}
