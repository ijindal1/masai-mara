
// Separate the sunlit side of a distant ridge from the air in front of it.
// Every point uses its own slant range, including canopy silhouettes. The
// cold blue is confined to clear days, away from the amber dust at ground
// level. Fog colour also carries the dusk, rain and moonlight transitions.
import {shadeFromBalloons} from './envelope-shadow.js';
export const airColumn=`
  uniform vec3 lowSunDir;
  uniform float lowWarmth,lowNight,lowShower;
  uniform float airSeconds;
  uniform sampler2D lowEddies;
  varying vec3 airPath;
  float morningPart(){
    return lowWarmth*(1.-smoothstep(.014,.49,lowNight))*(1.-.92*lowShower);
  }
  // There is less suspended dust above the warm layer near the valley
  // bottom. A ray looking down from the escarpment spends only part of
  // its length in that layer. Use the same factor for every distant crown.
  float lookingIntoValley(){
    return smoothstep(46.,271.,-airPath.y)*(1.-.91*lowShower)*(1.-smoothstep(.12,.41,lowNight));
  }
  // Linear scene radiance along the line of sight. Broad sky light
  // scatters towards the observer over successive folds, warm dust
  // glows in the direction of the sun. Keep the foothills distinct
  // from the distant, blue-grey rim even looking directly into the light.
  vec3 rakingAir(vec3 ground,float density){
    float metres=length(airPath);
    vec3 ray=airPath/max(1.,metres);
    float nearSun=max(0.,dot(ray,lowSunDir));
    float halo=pow(nearSun,7.);
    float high=smoothstep(242.,1260.,metres);
    float down=1.-smoothstep(-.045,.038,ray.y);
    float front=1.-smoothstep(.001,.335,abs(ray.y));
    float extinction=mix(min(.00153,density),min(.000785,density),high);
    float valley=lookingIntoValley();
    extinction*=1.-.584*valley;
    float haze=1.-exp(-metres*extinction*(.448+.28*high)*(1.+halo*.49));
    float horizon=smoothstep(1430.,6870.,metres);
    vec3 sky=mix(vec3(.179,.218,.313),vec3(.082,.133,.266),high);
    sky=mix(sky,vec3(.445,.391,.476),.767*horizon);
    sky+=vec3(.154,.063,.012)*nearSun*nearSun;
    sky+=vec3(.689,.345,.109)*halo*(.66+.32*front);
    sky+=vec3(.045,.043,.031)*down*high;
    // Leave a soft high-altitude dust band below the luminous sky.
    sky*=1.-.138*horizon*nearSun;
    vec3 col=mix(ground,sky,haze);
    // A shallow layer in folds of the land well beyond the basket.
    // Sample in world space so the bands stay with the trees, including
    // at the handoff from the road mesh to the low resolution hills.
    float belt=smoothstep(101.,269.,metres)*(1.-smoothstep(930.,2480.,metres));
    belt*=smoothstep(-.017,.083,-ray.y+.062)*(1.-smoothstep(.02,.16,ray.y));
    if(belt>.001){
      vec2 at=cameraPosition.xz+airPath.xz+vec2(.69,-.44)*airSeconds;
      vec2 tide=mat2(.823,.567,-.567,.823)*at;
      vec2 layer=texture2D(lowEddies,tide*vec2(.000026,.000067)).rg-.5;
      vec2 wake=texture2D(lowEddies,tide*vec2(.000042,.000209)+layer*.0098).rg-.5;
      float lace=texture2D(lowEddies,tide*vec2(.000277,.00037)+wake*.014).r-.5;
      float wet=smoothstep(-.16,.34,layer.y+.52*wake.y+.23*lace+.146*layer.r);
      float shine=.18+.82*halo;
      float mist=belt*front*(.076+.54*wet)*shine;
      vec3 mistColour=vec3(.519,.331,.279)+vec3(.93,.49,.122)*halo;
      col=mix(col,mistColour,mist);
    }
    // Cold skylight softens the edge of the escarpment above the haze.
    col*=mix(vec3(1.),vec3(.822,.92,1.09),high*high*(1.-halo*.52));
    return col;
  }
  vec3 inAir(vec3 ground,vec3 weather,float distanceMetres,float hillLight,float density){
    float high=smoothstep(473.,1573.,distanceMetres);
    float blue=smoothstep(.02,.265,weather.b-weather.r);
    float day=smoothstep(.036,.23,weather.b);
    float tint=blue*day;
    // Dry air is clearer across the first ridge than it is across
    // the lower dust band. Cover and folds of the land still show.
    float drier=density*mix(1.,.776,tint);
    float haze=1.-exp(-drier*distanceMetres*(.44+.395*high));
    float warmBand=exp(-pow(abs(distanceMetres-510.)/424.,2.))*.13;
    vec3 air=weather;
    air=mix(air,mix(vec3(.275,.36,.46),vec3(.129,.227,.416),high),tint);
    // High distant land takes on the colour of the low sky. The
    // vanishing edge stays continuous as binocular magnification rises.
    float valley=lookingIntoValley();
    float deepLength=distanceMetres*(1.-.584*valley);
    float farAir=.982*smoothstep(1530.,4810.,deepLength);
    vec3 skyline=mix(weather,vec3(.468,.61,.814),.95*tint);
    air=mix(air,skyline,farAir);
    float depth=clamp(density*(.464+.158*high)*deepLength,0.,10.);
    haze=mix(haze*(1.-.391*valley),1.-exp(-depth),.982*smoothstep(1380.,3800.,distanceMetres));
    air=mix(air,vec3(.296,.369,.478),valley*(.43+.35*(1.-farAir)));
    air+=vec3(.162,.076,.022)*warmBand*tint;
    vec3 surface=ground*hillLight;
    surface*=mix(vec3(1.),vec3(.716,.811,.913),tint*high);
    surface*=.12+.88*day;
    surface*=1.+valley*vec3(.39,.30,.108);
    air=mix(air,weather,smoothstep(.38,.72,lowNight));
    // Midday over dry ground. Light scattered by the sunlit air is
    // strongest just above the plain. The far crests stay cooler than
    // the band of dust between them and the first trees.
    float sunlit=tint*(1.-lowWarmth)*(1.-lowNight)*(1.-lowShower);
    float altitude=airPath.y/max(1.,distanceMetres);
    float belt=1.-smoothstep(.011,.084,altitude);
    float reach=smoothstep(293.,1110.,distanceMetres)*(1.-smoothstep(1560.,2950.,distanceMetres));
    float dust=sunlit*reach*(1.-.784*valley);
    air+=dust*(vec3(.052,.069,.091)+vec3(.214,.154,.083)*belt);
    haze+=(1.-haze)*dust*(.037+.125*belt);
    return mix(surface,air,haze);
  }
`;
function daylight(sky){
  return {lowEddies:sky.airNoise,airSeconds:sky.time,lowSunDir:sky.sunDir,lowWarmth:sky.dawn,lowNight:sky.night,lowShower:sky.rainAmount};
}
export function horizonUniforms(scene,sky){
  return {mistColour:{value:scene.fog.color},airDensity:{value:scene.fog.density},...daylight(sky)};
}
export function airAt(material,scene){
  material.uniforms.airDensity.value=scene.fog.density;
}

// The driving surface uses the engine's close fog. Blend it into exactly
// the same air column as the coarse relief before the near tiles end.
export function fieldAir(shader,sky){
  Object.assign(shader.uniforms,daylight(sky));
  shadeFromBalloons(shader,sky);
  shader.vertexShader='varying vec3 airPath;\n'+shader.vertexShader.replace('#include <project_vertex>',
    'airPath=(modelMatrix*vec4(transformed,1.)).xyz-cameraPosition;\n#include <project_vertex>');
  shader.fragmentShader=airColumn+shader.fragmentShader.replace('#include <fog_fragment>',`
    #if defined(USE_FOG) && defined(FOG_EXP2)
      vec3 landBefore=gl_FragColor.rgb;
      float landRange=length(vViewPosition);
      float opacity=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
      vec3 original=mix(landBefore,fogColor,opacity);
      vec3 valley=inAir(landBefore,fogColor,landRange,1.,fogDensity*1.127);
      gl_FragColor.rgb=mix(original,valley,smoothstep(202.,842.,landRange));
      float raking=morningPart()*smoothstep(28.,145.,landRange);
      if(raking>.001){
        vec3 light=rakingAir(outgoingLight,fogDensity);
        #ifdef TONE_MAPPING
          light=toneMapping(light);
        #endif
        vec3 display=linearToOutputTexel(vec4(light,1.)).rgb;
        gl_FragColor.rgb=mix(gl_FragColor.rgb,display,raking);
      }
    #else
      #include <fog_fragment>
    #endif
  `);
}

// The silhouettes of a trunk and its roots share an air column. Native
// exponential fog alone would turn dark bark the colour of the sun in
// every direction, including trees directly opposite the sunrise.
export function horizonLight(shader,sky){
  if(!sky)return;
  Object.assign(shader.uniforms,daylight(sky));
  shader.vertexShader='varying vec3 airPath;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    airPath=transpose(mat3(viewMatrix))*mvPosition.xyz;
  `);
  shader.fragmentShader=airColumn+shader.fragmentShader.replace('#include <fog_fragment>',`
    #include <fog_fragment>
    #if defined(USE_FOG) && defined(FOG_EXP2)
      float rangeInAir=length(airPath);
      float raking=morningPart();
      float blue=smoothstep(.097,.54,lowNight);
      if((raking>.001||blue>.001)&&rangeInAir>45.){
        vec3 shaded=rakingAir(outgoingLight,fogDensity);
        if(blue>.001){
          vec3 dusk=vec3(.076,.082,.136);
          float dark=smoothstep(.513,.96,lowNight);
          vec3 darkAir=mix(dusk,vec3(.005,.013,.038),dark);
          float t=1.-exp(-rangeInAir*.00098);
          shaded=mix(shaded,mix(outgoingLight,darkAir,t),blue);
        }
        #ifdef TONE_MAPPING
          shaded=toneMapping(shaded);
        #endif
        vec3 display=linearToOutputTexel(vec4(shaded,1.)).rgb;
        float gate=smoothstep(45.,183.,rangeInAir);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,display,gate*min(1.,blue+raking));
      }
    #endif
  `);
}
