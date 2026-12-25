import * as T from 'three';

// The long axis of every board is V. Warp the entire fibre field around
// knots so the rings and the fine pores bend together. All fields wrap.
function cutTimber(){
  let seed=9517;
  const random=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
  const N=512, pixels=new Uint8Array(N*N*4);
  const field=(w,h)=>Float32Array.from({length:w*h},()=>random()-.5);
  const tone=field(N,1),ripples=field(96,4),streaks=field(N,8),knots=field(10,6);
  for(let y=0;y<N;y++){
    const v=y/N;
    const wave=.9*Math.sin(v*6.283)+1.1*Math.sin(v*12.566);
    for(let x=0;x<N;x++){
      const u=x/N,k=(y*N+x)*4,s=u*5,t=v*6,i=Math.floor(s),j=Math.floor(t);
      const p=j*10+i*2;
      const dx=s-i-.5-.44*knots[p],dy=t-j-.5-.45*knots[p+1];
      const r2=dx*dx*2+dy*dy;
      const knot=knots[p]>.17?Math.max(0,1-r2*12):0;
      const warp=knot*knot;
      const a=x+wave+7*Math.sin(6.283*(v+u*4))*.28+27*dx*warp+N;
      const b=Math.floor(a),f=a-b;
      const pore=tone[b%N]*(1-f)+tone[(b+1)%N]*f;
      const curl=Math.cos(a*.365+Math.sin(a*.12)+v*6.283);
      const cut=Math.abs(curl-.28);
      const late=Math.max(0,1-cut*5);
      const resin=warp*(9*Math.sin(79*r2)-Math.max(0,55-r2*6100));
      const stripe=a*96/N,h=Math.floor(stripe),g=stripe-h,y0=y>>7,y1=y>>6;
      const l=ripples[y0*96+h%96]*(1-g)+ripples[y0*96+(h+1)%96]*g;
      const m=ripples[((y0+1)%4)*96+h%96]*(1-g)+ripples[((y0+1)%4)*96+(h+1)%96]*g;
      const vein=l+(m-l)*(v*4-y0);
      const scratch=streaks[y1*N+b%N];
      const rough=32*pore+23*scratch+18*(random()-.5);
      const value=201+rough+75*vein+resin+17*curl-21*late;
      pixels[k]=Math.max(8,Math.min(255,value+4));
      pixels[k+1]=Math.max(8,Math.min(255,value+3*vein));
      pixels[k+2]=Math.max(8,Math.min(255,value-5+8*vein));
      pixels[k+3]=255;
    }
  }
  const map=new T.DataTexture(pixels,N,N,T.RGBAFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.anisotropy=4;map.needsUpdate=true;
  return map;
}

// A coarse reflection of the open sides, the dark rafters and the lamps.
// Express every ray in the frame of the lodge so the glints follow the
// visitor on the curved bell and the waxed floorboards. No extra scene pass.
export function finishes(materials,lodge){
  const timber=cutTimber(),sky={value:1};
  lodge.updateWorldMatrix(true,false);
  const axes={value:new T.Matrix3().setFromMatrix4(lodge.matrixWorld)};
  function finish(source,metal){
    const material=source.clone();
    if(metal){
      material.metalness=.68;
      material.roughness=.268;
    }else{
      material.map=material.bumpMap=material.roughnessMap=timber;
      material.bumpScale=.008;material.roughness=.658;
    }
    material.customProgramCacheKey=()=>metal?'lodge-metal':'lodge-timber';
    material.onBeforeCompile=shader=>{
      shader.uniforms.lodgeSun=sky;
      shader.uniforms.lodgeAxes=axes;
      shader.vertexShader='varying vec3 lodgeP;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n lodgeP=position;');
      shader.fragmentShader='varying vec3 lodgeP; uniform float lodgeSun; uniform mat3 lodgeAxes;\n'+shader.fragmentShader.replace(
        '#include <opaque_fragment>',`
          vec3 p=lodgeP;
          vec3 N=normal*mat3(viewMatrix)*lodgeAxes;
          vec3 R=reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix)*lodgeAxes;
          float angle=1.-max(0.,dot(normal,normalize(vViewPosition)));
          float openSide=1.-smoothstep(.76,.99,abs(R.x));
          float daylit=(1.-smoothstep(.046,.29,abs(R.y-.104)))*(.45+.55*openSide);
          float rim=1.-smoothstep(.02,.09,abs(R.y-.21));
          float window=daylit*(.36+rim*.68)*lodgeSun;
          vec3 sky=vec3(.91,.94,.84)*window;
          vec3 lantern=vec3(1.,.65,.28);
          float glint=pow(max(dot(R,vec3(-.68,.696,.23)),0.),54.)+
                      pow(max(dot(R,vec3(.089,.768,-.634)),0.),59.);
          ${metal?`
            vec3 reflected=sky*1.85+lantern*(.21+.21*R.y+.19*sin(10.*R.y)+glint*4.4);
            outgoingLight+=reflected*(.49*diffuseColor.rgb+vec3(.097)*angle*angle);
          `:`
            // Wax is worn down below the front edge and at the shelf joins.
            float wax=smoothstep(.6,.96,N.y)*(1.-smoothstep(1.14,1.17,p.y));
            float fresnel=angle*angle*angle;
            float varnish=clamp((.695-roughnessFactor)*4.,.38,1.);
            outgoingLight+=(sky*.022+lantern*(glint*.032+.007))*(.38+2.1*fresnel)*wax*varnish;
            // Narrow divisions and top shelf shield the back of each bay.
            vec2 grid=vec2((p.z+14.8)/.3,(p.y-1.125)/.273);
            if(p.x>3.62&&p.x<3.79&&all(greaterThan(grid,vec2(0.)))&&all(lessThan(grid,vec2(12.,4.)))){
              vec2 edge=abs(fract(grid)-.5);
              float depth=smoothstep(3.629,3.739,p.x);
              float shade=.31+.38*smoothstep(.08,.5,max(edge.x,edge.y));
              outgoingLight*=1.-shade*depth;
            }
          `}
          #include <opaque_fragment>
        `);
    };
    return material;
  }
  const wood=finish(materials.wood,false),iron=finish(materials.iron,true);
  return {wood,iron,light(evening,night){sky.value=(1-.52*evening)*(1-.92*night)}};
}

// The service bell is one smooth spun shell. Preserve the tiny rolled lip
// and curved plunger cap against the bright garden visible beyond the lodge.
export function deskBell(parent,material,x,y,z){
  const contour=[[.098,0],[.102,.002],[.102,.007],[.101,.009],[.094,.011],[.091,.014],[.09,.018],[.089,.024],[.084,.036],[.075,.047],[.064,.058],[.048,.067],[.032,.073],[.018,.074],[.012,.076],[.012,.079],[.009,.079],[.008,.08],[.008,.104],[.009,.106],[.026,.107],[.029,.109],[.03,.114],[.028,.117],[.02,.119],[0,.121]];
  const geo=new T.LatheGeometry(contour.map(p=>new T.Vector2(...p)),48);
  const pos=geo.attributes.position,cols=new Float32Array(pos.count*3);
  const c=new T.Color(0xd9a45b);
  for(let i=0;i<pos.count;i++){
    const j=i%contour.length;
    const tone=j===5||j===16?.28:j===18?.58:1;
    cols.set([c.r*tone,c.g*tone,c.b*tone],i*3);
  }
  geo.setAttribute('color',new T.BufferAttribute(cols,3));
  const bell=new T.Mesh(geo,material);
  bell.name='Reception bell';
  bell.position.set(x,y,z);bell.receiveShadow=bell.castShadow=true;
  parent.add(bell);
}
