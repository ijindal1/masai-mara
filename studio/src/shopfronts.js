// A small, hand-painted set of fictional signboards, shared across a
// settlement. The land records supply the outline only.
import * as T from 'three';
import {scans} from './surfaces.js';
const labels=[
 ['CHAI','#923525','#faf1d9'],['DUKA','#20524f','#f6e5a6'],
 ['CHAPATI','#eee1b7','#864332'],['MARKET','#195069','#e8eee9'],
 ['KARIBU','#f1d4a2','#414c31'],['SOKO','#872521','#f8e78e'],
 ['REPAIRS','#4d372d','#efe7d9'],['FRESH FRUIT','#37573c','#fff1b8']
];
function painted(){
  const sheet=document.createElement('canvas');
  sheet.width=1024;sheet.height=labels.length*176;
  const pen=sheet.getContext('2d');
  pen.textAlign='center';pen.textBaseline='middle';
  let s=17;
  const rand=()=>((s=Math.imul(1664525,s)+1013904223|0)>>>0)/4294967296;
  labels.forEach(([text,paint,letters],i)=>{
    const y=i*176;
    pen.fillStyle=paint;pen.fillRect(0,y,1024,176);
    pen.lineWidth=4;pen.strokeStyle=letters;pen.strokeRect(17,y+14,990,147);
    pen.font=(i%3?'bold 121px Arial':'bold 122px Georgia');
    pen.shadowOffsetX=3;pen.shadowOffsetY=3;pen.shadowColor='#120d0a77';
    pen.fillStyle=letters;pen.fillText(text,512,y+94,890);
    pen.shadowColor='transparent';
    for(let j=0;j<1450;j++){
      pen.fillStyle=rand()>.43?'#3624132e':'#ffe8c528';
      pen.fillRect(rand()*1024,y+172*rand(),.7+23*rand()**4,.7+4*rand()**4);
    }
    for(let j=0;j<13;j++){
      pen.fillStyle='#36190718';
      pen.fillRect(j*103*rand(),y,rand()*14,rand()*86);
    }
  });
  const map=new T.CanvasTexture(sheet);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  return new T.MeshStandardMaterial({map,roughness:.86,vertexColors:true,side:T.DoubleSide});
}
export function streetSurfaces(materials){
  if(materials.lettering)return;
  materials.lettering=painted();
  const plaster=materials.plain.clone(),tin=materials.iron.clone();
  // Keep the neutral roughness scan out of material disposal. Shared
  // textures stay alive if a visitor drives away, then comes back.
  plaster.onBeforeCompile=s=>{
    s.uniforms.grit={value:scans.rough};
    s.uniforms.fine={value:scans.scree};
    s.vertexShader='varying vec2 wall;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwall=uv;');
    s.fragmentShader='uniform sampler2D grit,fine;varying vec2 wall;\n'+s.fragmentShader.replace('#include <color_fragment>',`
       #include <color_fragment>
       float foot=1.-smoothstep(.18,1.63,wall.y);
       float stain=texture2D(fine,wall*.115).r-.56;
       float chalk=texture2D(grit,wall*.58).r-.58;
       float runoff=texture2D(fine,wall*vec2(.36,.042)).r-.55;
       diffuseColor.rgb*=max(.45,.94+.26*stain+.58*chalk+.25*runoff-foot*.44);
    `);
  };
  tin.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 ironUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nironUV=uv;');
    s.fragmentShader='varying vec2 ironUV;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float corrugation=ironUV.x*42.31;
      float light=sin(corrugation)*.15+.068*sin(2.*corrugation-.81);
      diffuseColor.rgb*=.91+light*(1.-smoothstep(.52,2.95,fwidth(corrugation)));
    `);
  };
  materials.plaster=plaster;materials.tin=tin;
}

export function roadsideShop(build,p,ground,width,trim,id){
  const {beam,quad,tone}=build;
  const y=ground;
  const right=width-.18,left=.18,middle=.5*width;
  const sign=Math.min(width*.44,3.06);
  const depth=1.06+.22*(id%4);
  const cloth=id%3===0,cream=0xf1dbab;
  const ridge=y+2.64,eave=y+2.27;
  for(const u of [.32,right-.14]){
    beam('wood',0x574131,p(u,y-.94,depth-.08),p(u,eave,depth-.08),.053,.047,6);
    beam('wood',0x614a35,p(u,y+2.21,.04),p(u,eave,depth-.1),.046,.042,5);
    beam('wood',0x705139,p(u,y+1.79,depth-.1),p(u,eave,depth-.65),.031,.033,5);
  }
  const n=cloth?Math.max(5,Math.round(width/.62)):1;
  for(let i=0;i<n;i++){
    const a=left+(right-left)*i/n,b=left+(right-left)*(i+1)/n;
    const color=tone(cloth?(i%2===0?trim:cream):0x918574,.93+.13*Math.sin(i));
    quad(cloth?'cloth':'tin',color,p(b,eave,depth),p(a,eave,depth),p(a,ridge),p(b,ridge),b-a,depth);
    quad(cloth?'cloth':'wood',cloth?color:trim,p(b,eave-.136,depth),p(a,eave-.129,depth),p(a,eave,depth),p(b,eave,depth),b-a,.17);
  }
  const b=middle+sign,a=middle-sign,y0=ridge+.028,h=sign*.303;
  for(const x of [middle-.58*sign,middle+.58*sign])
    beam('iron',0x4d4742,p(x,ridge-.16,.11),p(x,ridge+h,.11),.022,.022,4);
  quad('lettering',0xfff8ed,p(b,y0,.17),p(a,y0,.17),p(a,y0+h,.17),p(b,y0+h,.17),
       .99,.124,.005,(7-((id>>>4)%8))*.125+.0005);
  // A shallow step under the eaves catches a strip of light.
  quad('stone',0x917665,p(right,y,.97),p(left,y,.97),p(left,y),p(right,y),width,1);
  quad('stone',0x5f4939,p(right,y-.51,.97),p(left,y-.51,.97),p(left,y,.97),p(right,y,.97),width,.51);
}
