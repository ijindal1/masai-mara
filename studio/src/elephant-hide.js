// All coordinates follow the rest surface. An ear has its own UV fan,
// a trunk has a length and a facing, and the face is calibrated to the
// orbital bone. The actual eye, eyelids, nostrils and tusks are geometry.
export const hideMethods=`
  uniform sampler2D leather,portraitHide,bridgeHide,flankHide,dustPlate;
  varying vec2 hideUv;
  float greyHide(vec3 c){return dot(c,vec3(.27,.57,.16));}
  float crease(float f){return exp(-6.8*pow(abs(sin(f)),2.));}
  vec3 study(sampler2D plate,vec2 coord){
    vec2 dx=dFdx(coord),dy=dFdy(coord);
    vec3 fine=textureGrad(plate,coord,dx*.81,dy*.81).rgb;
    vec3 broad=textureLod(plate,coord,5.3).rgb;
    // Keep the grain and dried clay. Remove broad illumination from
    // the study so that turns, passing shade and rain can relight it.
    float balance=clamp(.217/(.05+greyHide(broad)),.67,1.61);
    return max(vec3(.018),fine*balance*vec3(.945,1.041,1.163));
  }
`;

export const hideColour=`
  float x=p.x,y=p.y,z=abs(p.z);
  float pixel=length(fwidth(p));
  float closeUp=1.-smoothstep(.011,.056,pixel);
  float grit=grain*(1.-smoothstep(.003,.021,pixel));
  vec2 pad=vec2(x+.38*p.z,y-.29*p.z)+region.y;
  vec2 warp=vec2(noiseHide(4.3*pad),noiseHide(5.8*pad+71.))-.5;
  float uneven=noiseHide(pad*11.+warp);
  float eartip=smoothstep(3.5,4.,region.x);
  float deposit=0.;
  float axial=step(1.5,region.x)*(1.-eartip);
  float t=hideUv.x;
  float trunk=axial*smoothstep(.167,.32,t)*smoothstep(1.72,2.03,x);
  if(region.x>2.99&&region.x<3.5)trunk=1.;
  // Stretch shoulder skin from the foreleg up to the spine and
  // draw the folds around the weight-bearing pad at the wrist.
  float knee=max(1.-smoothstep(.02,.3,abs(y-.78)),1.-smoothstep(.028,.192,abs(y-.32)));
  float cuff=(1.-smoothstep(.83,1.49,y))*(1.-axial);
  float flank=x+.868+.407*(y-1.46)+.04*warp.x;
  float shoulder=x-.557-.172*(y-1.56)+.11*(y-1.701)*(y-1.701)+.027*warp.y;
  float socket=exp(-583.*shoulder*shoulder)+.67*exp(-821.*flank*flank);
  float volume=(1.-axial)*(1.-eartip)*smoothstep(.87,1.29,y)*(1.-smoothstep(2.07,2.7,y));
  vec2 crossGrain=vec2(.93*x+.45*p.z+.13*y+.118*sin(3.16*x+2.*y),y-.36*p.z-.084*x);
  vec2 bracelet=vec2(1.84*y+.14*x-.175*z,.52*y+.81*x+1.07*p.z);
  // Blend samples where crease directions change. Mixing coordinates
  // first would drag the hide across the belly during the transition.
  vec2 offset=.024*warp+vec2(.189,.376)*region.y;
  vec2 sampleAt=axial>.5?vec2(.636*x-.654*z-.21*y,y+.255*x+.098*p.z):crossGrain;
  sampleAt+=offset;
  vec3 broadSkin=texture2D(leather,sampleAt).rgb;
  if(cuff>0.)broadSkin=mix(broadSkin,texture2D(leather,bracelet+offset).rgb,cuff);
  if(trunk>0.){
    float run=t*(3.83+2.16*t);
    vec2 around=vec2(run+.174*z+.058*hideUv.y,.638*hideUv.y+1.36*p.z-.3*t)+offset;
    broadSkin=mix(broadSkin,texture2D(leather,around).rgb,trunk);
  }
  vec3 fineSkin=texture2D(leather,sampleAt*vec2(2.36,-1.87)+.068*warp).rgb;
  float grainBed=greyHide(broadSkin)-.244;
  vec3 body=diffuseColor.rgb*clamp(1.+3.94*grainBed+1.64*(greyHide(fineSkin)-.244),.18,1.76);
  float stripes=crease(49.*y+.89*warp.y+.541*mask+4.*x-3.47*z);
  body*=1.-.32*socket*volume-.27*(stripes-.216)*cuff*knee*closeUp;
  wrinkle=.0021*uneven+.006*grainBed-.0045*socket*volume;
  if(axial+eartip<.5){
    // The main folds run from hip to flank and turn up over the
    // shoulder. Fade them into the finer grain of the underside.
    vec2 side=vec2(.533+.337*x,.063+.435*(y-1.07));
    side+=.014*warp+.009*vec2(z,.53*z)+.013*sin(region.y+4.*p.xy);
    float maskSide=smoothstep(.015,.154,side.x)*(1.-smoothstep(.876,.993,side.x));
    maskSide*=smoothstep(.105,.25,side.y)*(1.-smoothstep(.924,.998,side.y));
    maskSide*=smoothstep(.174,.594,z);
    vec3 panels=study(flankHide,side)*(.96+.078*mottled);
    body=mix(body,panels,.925*maskSide);
    wrinkle=mix(wrinkle,.0068*(greyHide(panels)-.2),maskSide);
  }
  if(trunk>0.){
    // More closely spaced transverse creases towards the flexible tip.
    float phase=3.14159265*(t*(54.+29.*t)+.25*warp.x+.74*hideUv.y+.123*mask+.139*sin(48.*t));
    float freq=1.-smoothstep(.54,2.85,fwidth(phase));
    float furrow=crease(phase)-.226;
    float strength=freq*trunk*(.61+.38*hideUv.y+.13*mask);
    body*=1.-strength*(.424*furrow-.109*cos(2.*phase+2.1));
    wrinkle-=.0042*furrow*strength;
  }
  // Register the temple with respect to the socket and roll the
  // outer cheek around the front, under the bridge of the trunk.
  if(axial>.5){
    vec2 socketPoint=vec2(.921*(x-2.03)-.39*(z-.408),y-2.438);
    float d=length(socketPoint*vec2(1.,1.85));
    float v=416.-socketPoint.y*mix(583.,502.,smoothstep(.22,.59,socketPoint.y));
    float u=1128.+644.*socketPoint.x;
    // Fade the side projection before it reaches the rim of the
    // study. The front has its own continuous, asymmetric texture.
    float limit=1334.+.56*(v-416.)-.000535*(v-416.)*(v-416.);
    u+=.018*(v-416.)+7.*warp.x*smoothstep(.144,.439,d);
    float weight=smoothstep(1.35,1.697,x)*(1.-smoothstep(665.,775.,v));
    weight*=smoothstep(.038,.082,d)*(1.-.65*trunk);
    weight*=1.-smoothstep(limit-65.,limit+3.,u);
    vec3 face=study(portraitHide,vec2(u/1536.,1.-v/1024.));
    float orbit=exp(-19.*d);
    face*=1.051-.26*orbit;
    body=mix(body,face,weight);
    wrinkle=mix(wrinkle,.0076*(greyHide(face)-.208),weight);
    float bridgeX=.5+p.z*(1.033+.19*smoothstep(1.86,2.42,y))+.014*warp.x;
    float bridgeY=.656+(y-2.438)*mix(.794,.45,smoothstep(-.08,.472,y-2.438));
    bridgeY+=.076*(2.26-x)+.007*warp.y;
    vec3 front=study(bridgeHide,vec2(bridgeX,bridgeY));
    float center=(1.-smoothstep(.167,.335,z))*smoothstep(1.72,2.174,x);
    center*=smoothstep(.099,.236,bridgeY)*(1.-smoothstep(.914,.993,bridgeY));
    center*=1.-smoothstep(.33,.435,abs(bridgeX-.5));
    body=mix(body,front*1.083,center);
    wrinkle=mix(wrinkle,.0074*(greyHide(front)-.201),center);
    body*=1.-.165*smoothstep(1.6,1.961,x)*(1.-smoothstep(1.74,2.2,y))*(1.-trunk);
  }
  if(eartip>.5){
    vec3 ear=study(portraitHide,hideUv);
    float hinge=1.-smoothstep(.44,.833,z);
    vec2 fan=hideUv*vec2(1.454,.859)+vec2(.047,.068);
    // Vary the old clay and the vein pattern between individuals and
    // between sides. Keep it fixed at the moving margin.
    float sway=sin(region.y*4.81+sign(p.z)*1.86);
    fan+=vec2(.039*sway,.058*sin(region.y*2.184))+warp*.021;
    fan.y+=.095*sway*(fan.x-.5);
    vec3 clayFold=texture2D(dustPlate,fan,-.45).rgb;
    float vein=greyHide(clayFold);
    vec3 earth=mix(vec3(vein),clayFold,.374)*vec3(.903,.998,1.047);
    float stainAmount=clamp(.454-.132*juvenile+.144*sway-.26*shower,.08,.66);
    // Keep the dried deposits on the raised ridges. Let the lower fan
    // show more of the skin and wash both surfaces clean in rain.
    float ridge=smoothstep(.114,.34,vein);
    float pale=smoothstep(.153,.333,clayFold.g);
    float mineral=smoothstep(.104,.255,clayFold.r-clayFold.g);
    float dry=(1.-shower)*(1.-.54*juvenile)*closeUp;
    float crust=dry*(.18+.211*smoothstep(.46,.884,fan.y)+.068*sway);
    deposit=crust*clamp(.8*pale+.477*mineral+.16*mask+.094*mottled-.15,0.,1.);
    ear=mix(ear,earth,stainAmount);
    ear=mix(ear,earth*min(.54+2.12*ridge,1.474),.78*crust);
    ear*=1.-.178*crust*(1.-ridge);
    float earthLine=fan.y+.131*mottled+.197*warp.y+.035*uneven;
    float scuff=smoothstep(.546,.74,earthLine)*(1.-.67*juvenile);
    body=ear*(1.046-.298*hinge+.143*mottled+.08*grit);
    body*=mix(vec3(1.),vec3(1.256,1.149,1.09),scuff*(1.-shower));
    wrinkle=.0096*(greyHide(ear)-.205)+.00087*uneven+.0056*crust*clamp(3.5*(vein-.144),-.52,1.);
  }
  if(region.x>1.21&&region.x<1.45){
    // Tough, folded lip. Carry some of the chin colour onto the ivory
    // sheath without projecting the pale tusk from the side study.
    float fold=crease(18.*t+warp.y+mask*.77);
    body=mix(body,vec3(.18,.128,.096)*(.84+.236*mask+1.95*grainBed+.24*uneven-.27*fold),.66);
    body*=1.-.33*smoothstep(.72,.997,t);
    wrinkle=.004*grainBed-.0021*fold;
  }
  // Mud left by a dust bath breaks into flaking patches over the
  // shoulders and forehead. Calves have a thinner, softer coat of it.
  float crown=smoothstep(2.236,3.14,y+.17*warp.x);
  float blanket=max(crown,eartip*.76*smoothstep(.602,1.396,z));
  float clay=.61*uneven+.231*mask+.392*mottled+.112*grit+.24*(greyHide(fineSkin)-.22);
  float flakes=smoothstep(.467,.665,clay)*blanket*(1.-.61*juvenile)*(1.-shower);
  // A calf has finer, shallower folds. Preserve the small dark
  // openings and the main crease under the jaw as it lifts its head.
  float soft=juvenile*(1.-.77*trunk)*smoothstep(1.14,1.96,y);
  if(axial>.5)soft*=smoothstep(.044,.142,length(p.xy-vec2(2.03,2.438)));
  body=mix(body,vec3(.197,.164,.135)*(.923+.205*grainBed+.141*uneven),.44*soft);
  wrinkle*=1.-.39*soft;
  body*=1.+.193*mottled+.077*grit+.055*crown-.081*juvenile;
  body=mix(body,vec3(.431,.29,.173)*(.86+.251*uneven+grainBed),.59*flakes);
  float ledge=smoothstep(2.414,2.96,y+.255*warp.x+.155*mottled-.13*z);
  float fleck=smoothstep(.095,.228,greyHide(fineSkin)-.227+.062*mask);
  deposit+=.529*(1.-eartip)*ledge*fleck*(1.-.68*juvenile)*closeUp*(1.-shower);
  vec3 soil=vec3(.535,.404,.271)*(.845+.284*grit+.166*mask+1.26*grainBed);
  body=mix(body,soil,deposit);
  wrinkle+=.0048*deposit;
  float bottom=1.-smoothstep(.24,1.731,y+.123*uneven);
  float inside=1.-smoothstep(.171,.635,z);
  float belowEar=smoothstep(.83,1.47,x)*smoothstep(1.46,2.11,y);
  if(region.x<1.5)body*=1.-.156*bottom-.231*bottom*inside-.173*belowEar;
  body=mix(body,vec3(greyHide(body)),.095+.15*juvenile);
  float relief=.636*(1.-.41*juvenile);
  float shade=clamp(.954+(greyHide(body)-.177)*(1.186+.074*eartip),.481,1.255);
  body*=mix(1.,shade*(1.-.113*volume*socket),relief)*vec3(.966,.991,1.027);
  wrinkle*=1.+.598*relief;
  diffuseColor.rgb=body*mix(vec3(1.),vec3(.64,.646,.627),shower);
`;

// Screen derivatives of the same scalar field produce a moving relief at
// grazing angles. Limit the gradient to avoid sparkling at silhouettes.
export const hideLight=`
  #include <normal_fragment_maps>
  vec3 axisU=-dFdx(vViewPosition),axisV=-dFdy(vViewPosition);
  vec3 across=cross(axisV,normal),along=cross(normal,axisU);
  float det=dot(axisU,across);
  vec3 bump=(dFdx(wrinkle)*across+dFdy(wrinkle)*along)*sign(det)/max(1e-8,abs(det));
  normal=normalize(normal-bump*.64*inversesqrt(1.+10.*dot(bump,bump)));
`;

// Pale sky on the dust and transmission at the edge of the thinner
// flap preserve the silhouette against either bright or dark scenery.
// Use the incoming light so the same treatment fades away at night.
export const hideHalo=`
  if(region.x>-.5){
    float rim=max(0.,1.-abs(dot(normal,normalize(vViewPosition))));
    vec3 dusk=sqrt(max(outgoingLight,vec3(0.)));
    float fan=step(3.51,region.x);
    float cheek=smoothstep(.24,.46,abs(p.z))*step(1.5,region.x)*(1.-fan);
    float scatter=(.027+.017*cheek)*smoothstep(.64,2.46,p.y);
    #if NUM_DIR_LIGHTS > 0
      // Warm light wraps around the temple. A thinner ear transmits
      // more of the light on its far side. The hinge stays in shade.
      float facing=dot(normal,directionalLights[0].direction);
      float edge=smoothstep(.62,1.27,abs(p.z));
      float crown=smoothstep(2.34,3.09,p.y);
      float light=smoothstep(-.62,.48,facing)*(.027+.031*crown+.022*cheek);
      float thin=smoothstep(4.,4.46,region.x);
      light+=thin*edge*.105*smoothstep(.08,.84,-facing)*(1.-.42*juvenile);
      light+=fan*edge*.076*(1.-smoothstep(.12,.59,facing));
      outgoingLight+=diffuseColor.rgb*directionalLights[0].color*light*
        smoothstep(.99,2.22,p.y)*(.93-.57*shower);
      outgoingLight+=reflectedLight.directDiffuse*(.039*crown+.023*edge);
    #endif
    outgoingLight+=dusk*vec3(.932,.86,.743)*(
        (.069+.069*juvenile)*pow(rim,3.4)*smoothstep(.19,1.847,p.y)+scatter);
  }else if(region.x< -2.5&&region.x> -3.5){
    outgoingLight=vec3(1.,.951,.868)*min(.537,2.816*sqrt(max(0.,outgoingLight.g)));
  }
  #include <opaque_fragment>
`;
