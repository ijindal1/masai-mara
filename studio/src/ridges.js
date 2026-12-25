import * as T from 'three';
import {airColumn,horizonUniforms} from './air.js';
import {canopyMap,landSampling} from './woodland.js';
import {exposure} from './reserve.js';
import route from './road.json' with {type:'json'};

// In both scenes the field is sampled in metres east and south of the
// gate. A ridge keeps its colours when changing seats, moving towards
// another area or flying over the plains. Only the near overlap differs.
export function ridgeTint(value,k,x,z){
  const texture=Math.sin(x*.011+Math.sin(z*.01))+Math.sin(z*.017+x*.003);
  const tone=(.922+.109*texture)*(1-1.46*exposure(x,z));
  value.setXYZ(k,tone*.374,tone*.296,tone*.147);
}


// The far edge of the independently tessellated drive and the kilometre
// scale elevation grid overlap. Shade the overlap in exactly the same
// colour space, from the same field coordinates and atmospheric uniforms.
export const openCountry=`
  uniform sampler2D survey;
  uniform vec2 surveyCorner;
  uniform float lowClock;
  vec3 openCountry(vec2 field,float range,vec3 tint,sampler2D artNoise){
    vec2 broad=texture2D(artNoise,field*.000047).rg-.5;
    vec2 soil=texture2D(artNoise,field*.00026+.044*broad).rg-.5;
    vec2 patchy=texture2D(artNoise,field*.00136+soil*.028).rg-.5;
    float brush=habitat(field+soil*27.+patchy*14.);
    float low=smoothstep(-.09,.26,.51*broad.r+.81*soil.g+.27*patchy.g+.19*patchy.r);
    vec2 thickets=texture2D(artNoise,field*.00539+patchy*.049).rg-.5;
    float openings=smoothstep(-.12,.31,.53*patchy.g+.567*soil.g+.56*thickets.x+.22*thickets.y);
    vec3 green=mix(vec3(.023,.033,.013),vec3(.108,.133,.054),openings);
    vec3 fieldColour=mix(tint,green,min(.993,.41*low+brush)*(1.-.14*openings));
    fieldColour*=mix(vec3(1.),vec3(.47,.898,.632),greenAmount);
    float shadow=clamp(.754+.616*broad.g+.71*soil.r+.658*patchy.g+.683*thickets.g,.26,1.36);
    float slope=lookingIntoValley();
    float reach=1.-smoothstep(6220.,7650.,range);
    if(slope>.001){
      vec2 breaks=texture2D(artNoise,field*.0000751+broad*.006+soil*.001).rg-.5;
      vec2 windrow=texture2D(artNoise,field*.000421+soil*.014).rg-.5;
      vec2 cloud=texture2D(artNoise,field*.0000101+broad*.002+lowClock*vec2(.000044,.000015)).rg-.5;
      float old=smoothstep(-.24,.32,.353*patchy.x+.71*cloud.y+breaks.g*.56);
      vec3 hay=mix(vec3(.41,.246,.081),vec3(.533,.384,.171),old);
      vec3 color=mix(hay,vec3(.184,.186,.073),.57*low);
      color=mix(color,green,brush);
      color*=mix(vec3(1.),vec3(.56,.93,.68),greenAmount);
      fieldColour=mix(fieldColour,color,slope*.865);
      float shade=smoothstep(-.311,.024,cloud.x+.171*broad.x+.075*breaks.g);
      float bank=.85+.246*shade-.328*(1.-shade);
      float cover=.64*windrow.g-.22*soil.g+.26*breaks.r;
      float roots=smoothstep(.049,.325,cover)*(.33+.54*smoothstep(-.21,.12,broad.y));
      float gleam=1. +.294*broad.g+.183*soil.r+.341*breaks.r+.446*windrow.g+.7*patchy.x;
      float drifts=bank*clamp(gleam,.482,1.51)*(1.-.546*roots);
      shadow=mix(shadow,drifts,slope*.945);
    }
    if(reach>.001){
      // The hollows are vegetation, including during a dry spell.
      // Thin tracks lay precisely over the existing road network.
      vec2 surveyUV=(field-surveyCorner)/20480.;
      vec2 dx=dFdx(field)/20480.,dy=dFdy(field)/20480.;
      vec2 cut=surveyUV+(22.*patchy+11.*thickets)/20480.;
      float draws=textureGrad(survey,cut,.736*dx,.736*dy).g;
      float track=textureGrad(survey,surveyUV,.783*dx,.783*dy).r;
      float banks=textureGrad(survey,cut,3.7*dx,3.7*dy).g;
      float hollow=clamp(draws*1.38+banks*.62,0.,1.);
      float broken=smoothstep(-.48,.21,.62*thickets.y+patchy.x+.37*thickets.x);
      float strip=hollow*reach*(.51+.49*broken);
      vec3 richness=mix(vec3(.167,.161,.044),vec3(.037,.057,.027),.52+.43*broken);
      fieldColour=mix(fieldColour,richness,min(.95,strip*(.436+.34*slope)));
      float dust=clamp(track*1.08,0.,.81)*reach*(1.-.85*brush);
      vec3 way=vec3(.714,.483,.223)*(.91+.112*openings-.53*greenAmount);
      fieldColour=mix(fieldColour,way,dust*(.19+.756*slope));
      shadow*=1.-.346*strip*broken;
      if(slope>.001){
        vec2 towards=surveyUV+lowSunDir.xz*(.00031+.00092*lowWarmth);
        float under=textureGrad(survey,surveyUV,dx*.493,dy*.493).g;
        float wash=textureGrad(survey,towards,dx*.586,dy*.586).g;
        float crowns=smoothstep(.128,.898,max(under,1.39*wash));
        shadow*=1.-.846*slope*reach*crowns*(1.-.633*lowShower);
      }
    }
    vec3 col=inAir(fieldColour,mistColour,range,shadow,airDensity*1.214);
    float raking=morningPart();
    if(raking>.001){
      vec3 plain=fieldColour*shadow*vec3(1.34,.782,.527);
      col=mix(col,rakingAir(plain,airDensity),raking);
    }
    if(lowWarmth>.005||lowNight>.005){
      // In cold, still air mist pools in the valley bottoms. Use the
      // surveyed relief along the ray and the same patches on both sides
      // of the change in resolution. The far hills can show through.
      float band=smoothstep(410.,1140.,range)*(1.-smoothstep(4200.,9300.,range));
      float b=clamp(-airPath.y*.0059+.32,.15,1.);
      vec2 valley=mat2(.869,-.495,.495,.869)*field;
      vec2 pools=texture2D(artNoise,valley*vec2(.000024,.000093)+broad*.006).rg-.5;
      vec2 eddy=texture2D(artNoise,valley*vec2(.000068,.000344)+pools*.003).rg-.5;
      float veil=smoothstep(-.171,.32,.426*broad.r+.806*pools.x+.413*eddy.g+.11*patchy.x);
      float sky=clamp(.46+.45*dot(normalize(airPath),lowSunDir),.0,1.);
      vec3 shafts=mix(vec3(.387,.407,.498),vec3(.97,.612,.293),sky*sky*sky);
      float blue=smoothstep(.11,.572,lowNight);
      float cool=smoothstep(.514,.96,lowNight);
      vec3 ground=fieldColour*shadow;
      if(blue>.001){
        vec3 d=mix(vec3(.418,.421,.482),vec3(.089,.135,.238),cool);
        vec3 light=ground*d;
        float back=smoothstep(300.,14500.,range);
        vec3 ambient=mistColour*(.57+.489*back);
        float deep=1.-exp(-range*.000333);
        vec3 shadowLand=mix(light,ambient,.296+.697*deep);
        col=mix(col,shadowLand,blue*smoothstep(230.,1130.,range));
      }
      float cover=band*(.019+.125*b*veil*veil)*lowWarmth;
      vec3 vapour=mix(shafts,mistColour*1.17,blue);
      col=mix(col,vapour,cover*(1.-.74*lowShower));
    }
    return col;
  }
`;

export function meetRidge(shader,ridge){
  for(const k of ['mistColour','airDensity','lightDir','survey','surveyCorner','lowClock'])shader.uniforms[k]=ridge[k];
  shader.vertexShader='uniform vec3 lightDir; varying vec3 valleyTint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    float slopeLight=clamp(.428+.788*dot(normal,lightDir),.172,1.28);
    float regionTone=sin(position.x*.011+sin(position.z*.01))+sin(position.z*.017+position.x*.003);
    valleyTint=vec3(.374,.296,.147)*slopeLight*(.894+.109*regionTone);
  `);
  const prefix='uniform vec3 mistColour; uniform float airDensity; varying vec3 valleyTint;\n';
  shader.fragmentShader=prefix+shader.fragmentShader.replace('void main() {',openCountry+'\nvoid main() {')
    .replace('#include <dithering_fragment>',`
      // Three applies its display transform before the standard fog chunk.
      float rangeToRidge=distance(site,cameraPosition.xz);
      if(rangeToRidge>510.){
        vec3 farTerrain=openCountry(site,rangeToRidge,valleyTint,lowEddies);
        #ifdef TONE_MAPPING
          farTerrain=toneMapping(farTerrain);
        #endif
        vec3 converted=linearToOutputTexel(vec4(farTerrain,1.)).rgb;
        gl_FragColor.rgb=mix(gl_FragColor.rgb,converted,smoothstep(510.,1220.,rangeToRidge));
      }
      #include <dithering_fragment>
    `);
}

export function ridgeMaterial(scene,uniforms,drainage,arrival=false){
  const {east,north}=route;
  return new T.ShaderMaterial({
    transparent:true,depthWrite:true,vertexColors:true,uniforms:{...drainage.uniforms,lowClock:uniforms.time,...horizonUniforms(scene,uniforms),lightDir:uniforms.sunDir,greenAmount:uniforms.greenAmount,
      habitatMap:{value:canopyMap()},shadeMap:uniforms.airNoise},
    vertexShader:`
      varying vec3 airPath;varying vec3 tint; varying float range; varying vec2 field;
      uniform vec3 lightDir;
      void main(){
        float lighting=clamp(.428+.788*dot(normal,lightDir),.172,1.28);
        tint=color*lighting;
        range=length(position.xz-cameraPosition.xz);
        field=${arrival?`mat2(${north},${east},${-east},${north})*`:''}position.xz;
        vec3 p=position;airPath=p-cameraPosition;
        p.y-=1.41+43.*(1.-smoothstep(${arrival?'480.,804.':'1240.,1830.'},range));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:landSampling+airColumn+`
      uniform vec3 mistColour; uniform float airDensity,greenAmount;
      uniform sampler2D shadeMap;
      ${openCountry}
      varying vec3 tint;varying float range;varying vec2 field;
      void main(){
        if(range<${arrival?'485.':'1210.'})discard;
        vec3 c=openCountry(field,range,tint,shadeMap);
        // The last kilometres of relief scatter into the actual sky behind
        // the grid. This includes the correct sun, dusk and rain colour.
        // Fade before the shortest edge of the low resolution grid.
        float depth=lookingIntoValley();
        float vapour=smoothstep(3280.+651.*depth,9170.+3380.*depth,range);
        gl_FragColor=vec4(c,1.-vapour);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}
