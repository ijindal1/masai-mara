import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// The distant baskets need to hold up when someone raises the binoculars.
// Fold the cords, passengers and rails into one fixed mesh per basket.
function rig(){
  const parts=[];
  function add(g,color){
    const p=g.index?g.toNonIndexed():g,c=new T.Color(color);
    const attr=new T.Float32BufferAttribute(new Float32Array(p.attributes.position.count*3),3);
    for(let i=0;i<attr.count;i++)attr.setXYZ(i,c.r,c.g,c.b);
    p.setAttribute('color',attr);
    parts.push(p);
  }
  const cane=0x975937,edge=0x653d27;
  add(new T.BoxGeometry(3.4,1.21,1.94),cane);
  for(const y of [-.59,.546])add(new T.BoxGeometry(3.48,.144,2.02).translate(0,y,0),edge);
  for(const x of [-1.34,-.45,.45,1.34]){
    add(new T.BoxGeometry(.062,1.18,1.973).translate(x,0,0),0x322822);
    for(const s of [-1,1]){
      const z=s*.754;
      if(Math.abs(x)>1){
        add(new T.CylinderGeometry(.079,.101,2.1,6).translate(x,1.65,z),0x362220);
        add(new T.CylinderGeometry(.049,.062,2.65,6).translate(x,3.96,z),0x291f1c);
      }
      if(x>1&&s===1)continue;
      const y=1+.083*Math.cos(x*12+s);
      add(new T.SphereGeometry(.255,6,4).scale(1,.59,.85).translate(x,y-.22,z*.6),x*s>0?0x493a29:0x243034);
      add(new T.SphereGeometry(.125,7,4).scale(.94,1.16,1).translate(x,y,z*.63),s>0?0x764c34:0x513627);
    }
  }
  for(const s of [-1,1]){
    add(new T.BoxGeometry(2.82,.116,.118).translate(0,2.72,.75*s),0x4d3a2b);
    add(new T.CylinderGeometry(.18,.23,.53,9).translate(.32*s,2.88,0),0x574931);
  }
  const hull=mergeGeometries(parts);
  for(const p of parts)p.dispose();
  return new T.Mesh(hull,new T.MeshLambertMaterial({vertexColors:true}));
}
export function companion(colours,offset){
  const group=new T.Group();group.add(rig());
  const profile=[[1.68,4.96],[1.895,6.7],[3.91,10],[7.58,15.28],[9.66,19.1],[10.1,22.32],[9.34,26.4],[7.16,29.58],[3.9,31.36],[1.82,31.89],[0,31.67]];
  const curve=new T.SplineCurve(profile.map(p=>new T.Vector2(...p))).getPoints(66);
  const geo=new T.LatheGeometry(curve,192),pos=geo.attributes.position;
  const colors=[],tint=new T.Color();
  for(let i=0;i<pos.count;i++){
    const panel=Math.floor(i/curve.length)/8,index=Math.floor(panel)%24,f=panel%1;
    const h=pos.getY(i),j=i%curve.length;
    const bulge=.984+.016*Math.pow(Math.sin(f*Math.PI),.625)+.002*Math.sin(j*1.047);
    // Paired gores, a reinforced throat, stepped bands sewn from
    // separate pieces of cloth, and subdued load tapes along each seam.
    pos.setXYZ(i,pos.getX(i)*bulge,h,pos.getZ(i)*bulge);
    const pair=Math.floor(index/2);
    const step=j+(pair%2===0?0:2);
    let stripe=1;
    if(colours.length>4){
      stripe=j<5||j>58?0:j<10?4:step<17?1:step<19?3:step<22?2:step<24?3:
        j<46?(pair%3===0?5:4):j<48?3:j<50?2:1;
    }else{
      stripe=j<7||j>55?1:j<11?0:j<14?3:j<45?(pair%3?0:1):j<50?2:3;
    }
    const tape=(j%5===0?.901:1)*(f===0?.587:1);
    const ripstop=.942+.049*Math.sin(13.83*index+.11*Math.floor(j/5));
    tint.setHex(colours[stripe]).multiplyScalar(tape*ripstop);
    colors.push(tint.r,tint.g,tint.b);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  const fire={value:0},mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  mat.onBeforeCompile=s=>{
    s.uniforms.burst=fire;
    s.vertexShader='varying float panelHeight;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n panelHeight=position.y;');
    s.fragmentShader='varying float panelHeight;uniform float burst;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float lift=1.-smoothstep(6.,24.,panelHeight);
      #if NUM_DIR_LIGHTS > 0
        float facing=dot(normal,directionalLights[0].direction);
        float through=smoothstep(.01,.971,-facing);
        vec3 light=directionalLights[0].color;
        totalEmissiveRadiance+=light*vColor.rgb*(.012+.041*through);
        totalEmissiveRadiance+=vec3(.176,.083,.031)*pow(1.-abs(facing),4.)*(.25+.75*through);
      #endif
      totalEmissiveRadiance+=burst*lift*lift*(vec3(.316,.052,.003)+vColor.rgb*vec3(1.31,.568,.316));
    `).replace('#include <fog_fragment>',`
      #ifdef USE_FOG
        float thick=1.-exp(-fogDensity*vFogDepth*.362);
        vec3 haze=mix(vec3(.42,.406,.449),fogColor,.526);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,haze,thick);
      #endif
    `);
  };
  const skin=new T.Mesh(geo,mat);skin.name='Balloon · stitched gores';group.add(skin);
  const flame=new T.Mesh(new T.ConeGeometry(.36,2.5,8),new T.MeshBasicMaterial({color:0xffd681}));
  flame.position.y=4.32;group.add(flame);
  group.burn=t=>{
    const u=(t+offset)%(16.9+offset*.26);
    fire.value=T.MathUtils.smoothstep(u,0,.16)*(1-T.MathUtils.smoothstep(u,1.51,1.91))*(.92+.08*Math.sin(49*t));
    flame.visible=fire.value>.1;flame.scale.y=fire.value;
  };
  return group;
}

// Different takeoff order in each valley. Side and forward distance are
// relative to the wind direction, independent of the heading of the camera.
const flights={
  wild0:[[-114,225,43,1.16],[90,375,34,.845]],
  wild2:[[138,313,29,.81],[-75,172,32,1.29]],
  wild8:[[-70,162,28,1.23],[271,370,65,.94]],
  wild13:[[48,210,32,.92],[-170,359,64,1.32]],
  picnic:[[154,352,48,1.074],[-211,441,44.7,.857]]
};
export function otherFlights(a,b,state,base,angle,time,level){
  const route=flights[state?.site?.id]??flights.picnic;
  const d=state?.distance||0;
  for(let i=0;i<2;i++){
    const obj=i?b:a;
    obj.visible=!state?.overlook;
    if(!obj.visible)continue;
    const [side,ahead,h,speed]=route[i];
    const f=ahead+time*2.68*speed-d,u=side-(state?.trim??0)+17*Math.sin(time*.016+side);
    const lift=state?.site?base.y-level:0;
    obj.position.set(base.x+u*Math.cos(angle)-f*Math.sin(angle),lift+h+2.83*Math.sin(time*.028+side),
                     base.z-u*Math.sin(angle)-f*Math.cos(angle));
    obj.rotation.set(.014*Math.sin(time*.29),time*.016+side,.025*Math.sin(time*.41+side));
    obj.burn(time);
  }
}
