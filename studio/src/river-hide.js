// A hippo out of the water dries first along the high line of its back.
// The glossy reflection is in world space. The wrinkles, colour and
// broken bristle follicles instead follow the skin in its bind pose.
export const washColour=`
  float x=p.x,y=p.y,z=abs(p.z),a=y-.948;
  float high=smoothstep(.37,1.42,y);
  float brow=distance((p.xy-vec2(1.246,1.241))*vec2(.93,.82),vec2(0.));
  float snout=distance((p.xz*vec2(1.,sign(p.z))-vec2(1.907,.153))*vec2(.92,1.),vec2(0.));
  float lightLid=(1.-smoothstep(.07,.187,brow+.013*(mask-.52)))*smoothstep(.125,.296,z);
  float temple=(1.-smoothstep(.0,.166,abs(x-.936+.34*a)))*smoothstep(.142,.399,z)*smoothstep(.73,1.17,y);
  float pink=smoothstep(.02,.47,mottled+.38*(mask-.41)+.16);
  vec2 drift=p.xy+vec2(.41,.77)*p.z+vec2(x*.13,z*.12)+region.y;
  float patches=noiseHide(drift*7.63+.22*mottled);
  float east=noiseHide((p.yz+vec2(.22,.9)*p.x)*44.+region.y);
  float value=noiseHide((p.xy-p.zz*vec2(.63,.99))*102.+region.y*1.031);
  float lip=smoothstep(1.36,1.76,x)*(1.-smoothstep(.645,.973,y));
  float face=smoothstep(1.21,1.93,x);
  float shoulder=x-.72+.092*a+.59*a*a+.052*z+.025*(mask-.5)+.02*mottled;
  float fold=1.-smoothstep(.024,.227,abs(sin(36.*shoulder+.5*patches)));
  float neck=(1.-smoothstep(.075,.393,abs(shoulder-.149)))*(.5+.5*smoothstep(.12,.39,z));
  float mouth=1.-smoothstep(.006,.04,abs(y-.654+.208*(x-1.72)+.023*(mask-.4)));
  mouth*=smoothstep(1.175,1.604,x)*smoothstep(.20,.327,z);
  float q=46.*(a+.14*x-.27*z)+mask*1.76+1.51*mottled;
  float lines=(1.-smoothstep(.09,.43,abs(sin(q))))*(1.-smoothstep(.15,.57,y));
  float fine=1.-smoothstep(.005,.025,length(fwidth(p)));
  float detail=1.-smoothstep(.015,.076,length(fwidth(p)));
  float roots=smoothstep(.739,.934,east+.23*(value-.5))*smoothstep(1.687,2.021,x);
  float shadow=.264*mouth+.143*fold*neck+.071*lines+.246*roots;
  float tear=exp(-pow(abs(21.*(x-1.339+.62*a+.5*a*a)),2.))*smoothstep(.16,.345,z)*exp(-15.*a*a);
  float sheen=clamp(waterFilm+rainFilm*.62,0.,1.);
  if(region.x>-.5||abs(region.x+2.)<.2){
    vec3 back=mix(vec3(.083,.067,.066),vec3(.059,.051,.053),high);
    vec3 plum=mix(back,vec3(.165,.075,.057),.36*pink+.23*lip);
    float ears=(1.-smoothstep(.05,.157,abs(x-.918)))*smoothstep(1.23,1.365,y)*smoothstep(.23,.312,z);
    vec3 raw=mix(plum,vec3(.192,.087,.061),min(1.,.59*lightLid+.43*temple+.28*ears));
    float clearWet=clamp(sheen*(.92+.15*high+.34*(patches-.51)),0.,1.);
    vec3 skin=mix(raw,raw*vec3(.482,.485,.442),clearWet);
    skin=mix(skin,skin*vec3(1.27,1.094,1.043),smoothstep(.71,.91,patches+.26*mottled));
    float pores=.36*(east-.5)+.41*(value-.5)+.29*grain;
    float grainy=1.+.52*mottled+.22*(patches-.5)+.157*(mask-.5);
    float crack=abs(sin(117.*x+92.*y+84.*z+7.*patches+mask*4.));
    float lining=1.-smoothstep(.026,.24,crack);
    if(region.x<0.){
      // Rings blend back into the skin. Leave a warm inner lid and a
      // dark recess in each nostril, with a much softer outer contour.
      float pupil=1.-smoothstep(.037,.093,brow);
      float naris=(1.-smoothstep(.046,.089,snout))*smoothstep(.992,1.089,y);
      float ear=.67*(1.-smoothstep(.069,.13,abs(x-.889)));
      vec3 bare=diffuseColor.rgb*mix(vec3(.734,.748,.78),vec3(.554,.532,.532),sheen);
      skin=mix(skin,bare,clamp(.88*pupil+.85*naris+ear,0.,1.));
      skin+=.042*skin*grain;
    }
    // Register the folds to the orbital ridge and the sockets of the
    // nostrils. The actual openings and moist cornea remain articulated.
    float dx=x-1.246;
    vec2 side=vec2(.362+.686*dx,.771+.817*(y-1.241)-.021*dx);
    float halo=1.-smoothstep(.082,.253,brow);
    side.x+=.035*(z-.31)+.013*mottled*(1.-halo);
    side.y+=.025*(z-.29)+.014*(patches-.5)*(1.-halo);
    float hood=.991-.282*smoothstep(.329,.827,side.x);
    float blend=smoothstep(.051,.207,side.x)*(1.-smoothstep(.899,.975,side.x));
    blend*=smoothstep(.069,.18,side.y)*(1.-smoothstep(hood-.044,hood+.016,side.y));
    blend*=smoothstep(.057,.195,z)*smoothstep(.023,.059,brow);
    blend*=1.-(1.-smoothstep(.052,.109,snout))*smoothstep(.985,1.084,y);
    blend*=1.-(1.-smoothstep(.21,.275,side.x))*smoothstep(.555,.796,side.y);
    // Balance broad illumination and retain the broken, darker pores
    // and warm fine grain. A damp patch still takes light from the sky.
    vec3 rawHide=texture2D(hippoHide,side,-.31).rgb;
    vec3 broad=textureLod(hippoHide,side,5.3).rgb;
    vec3 luma=vec3(.257,.652,.091);
    float balance=clamp(.176/(.045+dot(broad,luma)),.443,1.63);
    vec3 warm=rawHide*balance;
    float grainY=dot(warm,luma);
    vec3 cheek=mix(vec3(grainY),warm,.565)*vec3(.405,.439,.485);
    cheek*=1.11-.404*sheen+.146*(mask-.5)+.396*mottled;
    float mapped=.893*blend*detail;
    skin=mix(skin,cheek,mapped);
    diffuseColor.rgb=skin*(1.+(grainy-1.+pores*detail-.103*lining*fine)*(.76-.55*mapped));
    diffuseColor.rgb*=1.-.36*tear-shadow*detail;
    diffuseColor.rgb*=1.-.17*(1.-smoothstep(.11,.57,y))-.093*lip;
    wrinkle=.00073*pores*fine+.00136*(east-.51)*detail+.00135*(mask-.51)*detail-.0035*(.64*tear+shadow)*detail-.00057*lining*fine;
    wrinkle=mix(wrinkle,.0114*(grainY-.164)+.00063*pores,mapped);
  }
`;
export const washLight=`
  // Fresnel response from the broad open sky. Let the local, indirect
  // irradiance fall away under tree cover and after sunset.
  // Water clings to the convex margins. The two recessed
  // nostrils stay darker than the surrounding surface.
  if(region.x> -4.5&&region.x< -3.5)outgoingLight*=.49;
  vec3 nSky=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
  float glancing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
  float openSky=smoothstep(-.22,.44,nSky.y);
  float onWater=max(sheen,region.x< -4.5?.82:.0);
  if(region.x> -4.5&&region.x< -3.5)onWater*=.126;
  vec3 sky=mix(vec3(.29,.23,.152),vec3(.487,.548,.613),openSky);
  vec3 skyLight=reflectedLight.indirectDiffuse/max(vec3(.016),diffuseColor.rgb);
  outgoingLight+=sky*skyLight*(.061+.341*glancing)*onWater*(.47+.53*openSky)*(1.+.47*(mask-.5));
  // Pinpoints where wet ridges catch the brightest part of the sky.
  float pin=smoothstep(.57,.91,.61*east+.67*value+.21*(patches-.5)-.14);
  outgoingLight+=sky*skyLight*(.041+.21*glancing)*onWater*pin*detail*openSky;
  #include <opaque_fragment>
`;
