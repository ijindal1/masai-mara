import * as T from 'three';
import {scans} from './surfaces.js';
const {floor,max,min}=Math;
// Small seed heads, wiry awns and older blades folded towards the ground.
// Eight separate tufts taper to the roots with gaps visible through the tips.
export function veldMap(rng,photo=false){
  const c=document.createElement('canvas');c.width=2048;c.height=1024;
  const g=c.getContext('2d'),r=rng(8331);
  for(let i=0;i<8;i++){
    g.save();g.translate(i%4*512,floor(i/4)*512);
    // Keep fine straw coloured as the atlas shrinks. A nearly transparent
    // backing prevents black fringes on the palest hairs in the mip levels.
    const bed=g.createLinearGradient(0,512,0,0);
    bed.addColorStop(0,'#8b733e');bed.addColorStop(.56,'#c8b577');bed.addColorStop(1,'#eddbab');
    g.globalAlpha=.009;g.fillStyle=bed;g.fillRect(0,0,512,512);g.globalAlpha=1;
    g.beginPath();g.rect(9,10,494,486);g.clip();
    const sway=(r()-.35)*101,flower=i!==2&&i!==7;
    for(let j=0;j<(photo?178:298);j++){
      const x=(r()*2-1),origin=250+x*152+21*(r()-.5);
      const tall=flower&&r()<.043;
      const w=tall?1.56:1.21+r()**2*4.16;
      const h=tall?346+r()*109:59+(1-r()**.91)*351*(.95-(photo?.5:.21)*x*x);
      const bend=(sway+(r()-.49)*155+x*77)*(tall?.61:.86);
      const tip=max(17,min(495,origin+bend)),joint=origin+bend*r()*.76;
      const y=522-h,elbow=511-h*(r()<.17&&!tall?1.31:.77);
      const tint=r(),dry=tint>.33;
      const shade=g.createLinearGradient(0,517,0,y);
      shade.addColorStop(0,dry?'#947644':'#756d40');
      shade.addColorStop(.49,dry?'#c9ad77':'#afaa70');
      shade.addColorStop(1,tall?'#f2dba7':tint<.19?'#b7b578':tint<.67?'#dbbf88':'#f3dfa8');
      g.fillStyle=shade;g.beginPath();
      g.moveTo(origin-w*.5,524);
      g.quadraticCurveTo(joint-w*.76,elbow,tip,y);
      g.quadraticCurveTo(joint+w*.68,elbow,origin+w*.5,524);
      g.fill();
      if(tall){
        g.strokeStyle=r()<.3?'#c9af7e':'#ebd9ad';g.lineWidth=.88;
        const dir=(tip-joint)/h;
        for(let k=0;k<10;k++){
          const u=tip+dir*k*2.8,v=y-k*2.8;
          g.beginPath();g.moveTo(u,v);g.lineTo(u+(k%2?1:-1)*r()*5+dir*14,v-r()*13-6);g.stroke();
        }
      }
    }
    g.restore();
  }
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;
  return map;
}

// Hold a mix of tightly interwoven leaf bases and fine seed panicles on
// the same sprung geometry. The old fine blades fill the gaps in the
// clumps. The atlas keeps its native alpha through the coverage pass.
export function cover(shader){
  shader.uniforms.panicum={value:scans.themeda};
  shader.vertexShader='varying float studyArea;varying float fineBed;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n studyArea=studyAt(position.xz);fineBed=nearTuft(position.xz);');
  shader.fragmentShader='varying float studyArea;varying float fineBed;uniform sampler2D panicum;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 cell=vMapUv*vec2(4.,2.);
      vec2 at=fract(cell);
      vec2 corner=floor(cell);
      float reverse=step(2.,corner.x);
      vec2 warp=vec2(mix(at.x,1.-at.x,reverse),at.y*.967+.021);
      vec2 sprig=.5*vec2(mod(corner.x,2.),corner.y)+.5*warp;
      vec2 dx=dFdx(vMapUv)*vec2(mix(2.,-2.,reverse),.967);
      vec2 dy=dFdy(vMapUv)*vec2(mix(2.,-2.,reverse),.967);
      vec4 wild=textureGrad(panicum,sprig,dx*.539,dy*.539);
      vec4 fine=texture2D(map,vMapUv,-.753);
      float shortGrass=step(.5,corner.y)*step(2.,corner.x);
      float d=length(vViewPosition);
      float elevation=dot(vViewPosition,viewMatrix[1].xyz);
      #ifdef MARA_RIVER_GRASS
        float overhead=smoothstep(6.,34.,elevation)*smoothstep(.114,.347,elevation/max(1.,d));
      #else
        float overhead=smoothstep(4.5,14.,elevation)*smoothstep(.114,.347,elevation/max(1.,d));
      #endif
      float depth=smoothstep(11.,59.,d);
      float side=abs(at.x-.5);
      // The edge rises irregularly where short leaves lean out from
      // compacted roots. Expose the actual stems of the fine blade layer.
      float skirt=side*side*(1.23+.39*shortGrass);
      float fringe=sin(at.x*164.3+corner.y*9.7)+cos(at.x*49.7+at.y*4.);
      float wear=smoothstep(.034,.282,at.y-skirt+.041*fringe+.038*shortGrass);
      float border=(1.-smoothstep(.317,.493,side))*(1.-smoothstep(.425,.488,at.y-.5));
      border*=smoothstep(.016,.161,at.y);
      float a=wild.a*mix(.019,.89+.107*depth,wear);
      float b=mix(.547,.895,shortGrass)*fine.a;
      #ifdef MARA_RIVER_GRASS
        // Break up the dense atlas with individual bent stems. Fade the
        // upper corners first, leaving a low, irregular fan at the roots.
        border*=1.-smoothstep(.13,.49,side+.13*at.y*at.y-.038*fringe);
        a*=.16+.23*depth;
        b=fine.a;
      #endif
      #ifdef MARA_FAMILY_GRASS
        // At grazing angles the folded sides of a tuft should dissolve
        // into fine strands instead of collapsing to a dark solid line.
        vec3 plane=cross(dFdx(vViewPosition),dFdy(vViewPosition));
        float facing=abs(dot(plane,vViewPosition))/max(1e-8,length(plane)*d);
        border*=smoothstep(.019,.342,facing);
        border*=1.-smoothstep(.21,.49,side+.113*at.y-.046*fringe);
        a*=.49+.51*depth;
        b=mix(.79,.93,shortGrass)*fine.a;
      #endif
      // Let side strands fall away ahead of the crown. Features stay
      // attached as the camera moves through the real stems between them.
      a*=1.-.45*smoothstep(.575,.951,at.y)*smoothstep(.12,.432,side);
      vec3 hay=mix(vec3(.52,.329,.132),wild.rgb*vec3(1.012,1.063,1.01),smoothstep(.024,.55,a)*.88+.12);
      vec3 straw=mix(hay,fine.rgb,b/max(.015,a+b));
      vec3 summer=mix(straw,vec3(.508,.348,.166),.23*depth);
      float sheath=smoothstep(.236,.686,at.y);
      float sheen=smoothstep(.24,.91,at.y)*.107;
      float sunEdge=clamp((fine.g-.508)+(.49-wild.g)*.47,-.40,.45);
      summer*=1.+(.92-.63*depth)*sunEdge*smoothstep(.015,.38,fine.a);
      summer*=vec3(1.,1.014,1.006)*(.947+.139*sheath);
      float roots=mix(.389,.93,smoothstep(.074,.685,at.y));
      diffuseColor.rgb *= summer*(.995+.14*depth+sheen)*roots;
      diffuseColor.a *= (1.-.455*fineBed)*(1.-overhead)*border*(a+b*(1.-a)*.856)*(1.-smoothstep(46.,74.,d)*(1.-studyArea));
    `).replace('#include <alphatest_fragment>',`
      diffuseColor.a=smoothstep(.126-.087*depth,.743-.134*depth,diffuseColor.a);
      if(diffuseColor.a<.014)discard;
    `);
}
