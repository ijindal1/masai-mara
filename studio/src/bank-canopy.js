// A tangle of leaves on the shaded side of a river tree. The outer
// fans are seen at a distance. The smaller shoots are actual folded
// leaves, anchored to the same stems and using the same travelling wind.
import {Vector3 as V, Color,DoubleSide} from 'three';
const {sin,cos,PI}=Math;
const vec=(a,l,h)=>new V(l*cos(a),h,l*sin(a));
const old=new Color(0x3d561c),jade=new Color(0x224d2e);
const young=new Color(0x90a838),faded=new Color(0xa48b3e);

export function fillFork(random,blades,stem,fan){
  const r=random;
  function leaf(base,angle,len,lift,width,tilt,shade,wet,flex,detail){
    const axis=vec(angle,cos(lift),sin(lift));
    const across=vec(angle+PI/2,1,0).applyAxisAngle(axis,tilt);
    const normal=across.clone().cross(axis);
    const bent=r(.04,.24),turn=r(-.27,.27),cup=r(-.23,.38);
    const dye=old.clone().lerp(jade,wet).lerp(young,r()**2*.94);
    if(r()<.059)dye.lerp(faded,r(.44,.81));
    const light=r(.66,1.32)*shade;
    const rings=[0,.22,.51,.784,1],girth=[.046,.761,1,.644,.018];
    const ripple=len*r(.57,1.63);
    for(let j=0;j<rings.length;j++){
      const t=rings[j],w=width*girth[j],curve=t*turn;
      const p=base.clone().addScaledVector(axis,len*t)
        .addScaledVector(normal,-bent*len*t*t).addScaledVector(across,w*curve);
      const d=across.clone().applyAxisAngle(axis,curve*1.33);
      const n0=normal.clone().addScaledVector(axis,2*bent*t);
      const i=blades.p.length/3;
      for(const side of [-1,0,1]){
        const f=p.clone().addScaledVector(d,w*side).addScaledVector(n0,w*side*side*cup);
        const n=n0.clone().addScaledVector(d,-side*cup*1.63).normalize();
        blades.add(f,n,dye,light*(.669+.37*t)*(side?1:1.073),.5+.5*side,t,flex,ripple*t);
      }
      if(j){
        blades.quad(i-3,i-2,i+1,i,detail);
        blades.quad(i-2,i-1,i+2,i+1,detail);
      }
    }
  }
  // The leaflets along one shoot all belong to the same flush.
  function spray(p,q,dir,scale,shade,detail=2,flex=.128){
    const middle=p.clone().lerp(q,.53).add(vec(dir+1.52,r(-.052,.052),r(-.04,.08)));
    stem([p,middle,q],[.008*scale,.0041*scale,.0017*scale],4,flex*.71,flex);
    const wet=r(),lift=r(-.62,.81),slope=r(-.788,.781);
    const n=7+Math.floor(4*r());
    for(let j=0;j<n;j++){
      const t=(j+r(.168,.741))/n;
      const at=t<.5?p.clone().lerp(middle,t*2):middle.clone().lerp(q,t*2-1);
      const s=j%2===0?-1:1;
      const a=dir+s*r(.72,1.456)*(1-.47*t);
      const size=scale*r(.105,.211)*(.814+.21*sin(PI*t));
      leaf(at,a,size,lift+r(-.734,.53),size*r(.14,.273),
        slope+r(-.793,.85),shade*(.792+.516*t),wet,flex*(.71+.29*t),detail);
    }
  }
  function sprayTip(from,to,scale,n,shade,flex=.124){
    const bend=from.clone().lerp(to,.514).add(new V(r(-.14,.14),r(.014,.23),r(-.15,.13)));
    stem([from,bend,to],[.028*scale,.013*scale,.004*scale],6,.027,flex*.85);
    const phi=r(0,2*PI);
    for(let j=0;j<n;j++){
      const f=(j+.86)/n;
      const a=phi+2.397*j+r(-.343,.461);
      const base=f<.5?from.clone().lerp(bend,2*f):bend.clone().lerp(to,2*f-1);
      const tip=base.clone().add(vec(a,r(.21,.49)*scale,r(-.27,.37)*scale));
      spray(base,tip,a,scale,shade,j%4?2:1,flex);
    }
  }
  // Rear branches fill the space below the larger crown. Vary their
  // depths so parallax opens small windows onto the opposite bank.
  for(const [start,end,size] of [
     [[-.341,3.28,-.722],[1.55,2.455,-4.218],1.21],
     [[1.986,4.423,-1.708],[-1.23,3.258,-2.421],1.036],
     [[2.253,4.69,-2.315],[3.905,3.014,-4.1],1.212],
     [[4.658,3.441,-1.083],[2.642,2.26,-2.047],.915],
     [[-.036,5.079,-1.634],[3.789,4.721,-3.781],1.293],
     [[4.923,3.81,-1.371],[2.931,4.043,-1.519],.923]
  ]){
    const a=new V(...start),b=new V(...end);
    const mid=a.clone().lerp(b,.5).add(new V(r(-.117,.171),r(-.142,.184),r(-.16,.31)));
    stem([a,mid,b],[.076*size,.053*size,.017*size],7,.009,.082);
    const phi=r(0,6.28);
    for(let k=0;k<9;k++){
      const t=k/8;
      const origin=t<.5?a.clone().lerp(mid,2*t):mid.clone().lerp(b,2*t-1);
      const angle=phi+2.392*k;
      const target=origin.clone().add(vec(angle,r(.481,1.19)*size,r(-.742,.91)*size));
      target.z=Math.min(-.955,target.z);
      const shade=r(.59,1.16);
      sprayTip(origin,target,size,8,shade);
      if(target.z< -2.137)for(let i=0;i<4;i++){
        fan(target,angle+i*1.497,r(.58,1.82),r(.739,1.492),r(-.94,.53),shade*r(.62,1.19),.31,false,1);
      }
    }
  }
  // Crossing shoots at the lip of the frame. Keep the opening through
  // which the cat walks to the end of the bough and jumps clear.
  for(const [p,q,s,h] of [
    [[-.31,3.51,-.756],[.71,3.967,.311],.973,.897],
    [[.716,2.53,.186],[.967,2.897,.651],.767,.957],
    [[-.31,3.74,-.855],[.303,3.093,.481],.936,.946],
    [[3.866,2.764,.091],[3.51,2.432,.475],.771,1.071],
    [[1.979,4.392,-1.677],[1.696,4.213,.487],.912,1.016],
    [[4.591,3.287,-.93],[3.786,3.761,-.36],.989,1.244]
  ])sprayTip(new V(...p),new V(...q),s,9,h,.107);
}

export function bladeMaterial(source){
  const mat=source.clone();
  mat.side=DoubleSide;
  mat.customProgramCacheKey=()=>source.customProgramCacheKey()+'/forest';
  mat.onBeforeCompile=(s,renderer)=>{
    source.onBeforeCompile(s,renderer);
    s.vertexShader='varying vec2 leaflet;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      leaflet=uv;
    `);
    s.fragmentShader='varying vec2 leaflet;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float lateral=abs(leaflet.x-.5);
        float width=max(fwidth(leaflet.x),.003);
        float vein=1.-smoothstep(.007,.018+width,lateral);
        float nip=abs(fract(leaflet.y*8.2-1.52*lateral+.2*sin(leaflet.y*8.))-.5);
        float secondary=1.-smoothstep(0.,.083+width,nip);
        diffuseColor.rgb*=1.+(.31*vein+.132*secondary)*(1.-smoothstep(.026,.134,width));
      `)
      .replace('#include <opaque_fragment>',`
        // Transmitted light is warmer than the reflected canopy light.
        #if NUM_DIR_LIGHTS > 0
          float back=abs(dot(directionalLights[0].direction,normal));
          outgoingLight+=diffuseColor.rgb*directionalLights[0].color
             *vec3(.158,.131,.060)*(.381+.713*back);
        #endif
        #include <opaque_fragment>
      `);
  };
  return mat;
}
