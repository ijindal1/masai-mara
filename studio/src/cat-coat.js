// Surface markings are evaluated before skinning so they follow the
// animal through a stride. Filter high-frequency fur at distance.
export const furMarkings=`
  vec3 flatP=vec3(p.xy,abs(p.z));
  float label=region.x;
  bool face=label>2.5&&label<3.5;
  bool beard=label>3.5&&label<4.5;
  bool mane=label>4.5&&label<5.5;
  float footprint=max(length(fwidth(p)),.0001);
  vec2 detail=face?p.zy+vec2(.29,-.17)*p.x:uv;
  if(beard)detail=vec2(p.z+.73*p.x,p.y-.37*p.x);
  float warp=noiseHide(detail*73.)-.5;
  float flow=face?1.28-2.7*p.z+.61*warp:label<.5?.13:1.29;
  vec2 q=mat2(cos(flow),sin(flow),-sin(flow),cos(flow))*detail;
  float hair=noiseHide(vec2(211.,529.)*q+vec2(.17,.82)*warp);
  hair=mix(hair,noiseHide(vec2(p.z+p.y*.24,p.x-.65*p.y)*393.),.33);
  float close=1.-smoothstep(.002,.017,footprint);
  float coat=mix(.5,hair,close);
  coat+=(noiseHide(vec2(p.z+p.x*.58,p.y-.141*p.x)*147.)-.5)*.63;
  coat+=(noiseHide(p.xy*190.+p.z*103.)-.5)*.32;
  float ash=.43*noiseHide(detail*52.)+.34*grain+.57*mask;
  diffuseColor.rgb*=(.6+.73*coat)*(.895+.093*sin(region.y)+.15*(ash-.5));
  if(label<2.5){
    float belly=1.-smoothstep(.516,.693,p.y+.043*mottled-.09*p.x);
    float bib=1.-smoothstep(.72,.87,p.y+.019*grain-.13*(p.x-.68));
    float legLining=(1.-smoothstep(.048,.139,flatP.z))*(1.-smoothstep(.34,.73,p.y));
    float chest=smoothstep(.259,.756,p.x)*smoothstep(.36,.696,p.y);
    float flank=belly*(1.-smoothstep(.39,.59,p.x));
    float light=mix(flank,legLining,smoothstep(.27,.81,label)*(1.-chest));
    light=max(light,.86*bib*chest*(1.-smoothstep(.12,.212,flatP.z)));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.635,.49,.326)*(.72+.38*coat),light*(.61+.18*ash));
    float saddle=smoothstep(.773,.981,p.y+.048*mottled)*(1.-smoothstep(.61,.84,p.x));
    diffuseColor.rgb*=1.-.176*saddle;
    #ifndef PANTHER
      // Fur on the underside runs downwards, joining the pale hairs
      // between the legs and the cream of the chin. Leave a tawny rim.
      float furEdge=.021*warp+.014*(mask-.5)+.023*mottled;
      float barrel=1.-smoothstep(.077,.182,flatP.z+furEdge);
      float rib=(1.-smoothstep(.457,.644,p.y+furEdge))*(1.-smoothstep(.18,.53,abs(p.x+.09)));
      float shortHair=smoothstep(-.644,-.39,p.x);
      float paleSide=clamp((1.-smoothstep(.033,.177,flatP.z+furEdge))*(1.-smoothstep(.424,.578,p.y)),0.,1.)*shortHair*mix(.49,1.,smoothstep(.337,.51,p.y));
      float bibHigh=(1.-smoothstep(.654,.781,p.y+furEdge-.25*(p.x-.61)))*smoothstep(.491,.728,p.x)*smoothstep(.421,.574,p.y);
      float fluff=max(paleSide,rib*barrel);
      fluff=max(fluff,bibHigh*(1.-smoothstep(.052,.154,flatP.z+furEdge)));
      // The fine guard hairs already present on the portrait's nape
      // carry down the flank. High and low frequencies fade separately.
      vec2 hairUv=vec2(p.x+.087*p.y,p.y-.24*flatP.z-.09*sin(8.*p.x));
      hairUv=mix(hairUv,vec2(.052-p.y,p.x+.34*flatP.z),smoothstep(.36,.976,label));
      vec2 clump=.5-.5*abs(mod(hairUv*vec2(4.3,4.24)+vec2(.19*warp,.073*mask)+region.y,2.)-1.);
      vec3 textureHair=texture2D(portrait,vec2(.568,.066)+vec2(.133,.246)*clump).rgb;
      float hairTone=dot(textureHair,vec3(.24,.63,.13));
      float rim=smoothstep(.761,1.016,p.y+.044*warp);
      vec3 canvas=diffuseColor.rgb*vec3(.976,1.059,1.114);
      float fleck=mix(1.,clamp(.778+.881*hairTone,.706,1.436),.71*close);
      float leg=smoothstep(.148,.503,label)*(1.-smoothstep(.51,.679,p.y));
      float dirt=smoothstep(.016,.119,p.y+.013*mask);
      float whiteFoot=leg*(1.-smoothstep(.096,.136,p.y+furEdge))*shortHair;
      float throat=smoothstep(.47,.78,p.x)*(1.-smoothstep(.698,.894,p.y+furEdge-.24*(p.x-.61)))
        *(1.-smoothstep(.032,.162,flatP.z+furEdge));
      float chestGlow=.8*max(max(bibHigh*.79,throat),.413*light*shortHair);
      vec3 cream=vec3(.927,.813,.652)*(.728+.402*coat+.107*grain);
      canvas=mix(canvas,cream,min(.88,.72*fluff+.94*chestGlow+.045*whiteFoot)*(1.-.53*maleLion*leg));
      float frontFold=p.x-.264+.184*(p.y-.71)+.019*warp;
      float blade=exp(-pow(abs(frontFold)*24.,2.))*smoothstep(.398,.546,p.y)*(1.-smoothstep(.77,.93,p.y));
      float flankFold=p.x+.385+.385*(p.y-.696)+.009*warp;
      float tuck=exp(-pow(abs(flankFold)*24.,2.))*smoothstep(.48,.526,p.y)*(1.-smoothstep(.59,.744,p.y));
      float shoulder=exp(-pow(abs(frontFold-.115)*11.,2.))*smoothstep(.47,.751,p.y);
      float triceps=exp(-pow(abs(p.x-.436+.08*(p.y-.55))*20.,2.))*smoothstep(.406,.56,p.y)*(1.-smoothstep(.615,.732,p.y));
      float flex=exp(-pow(abs(p.x-.39+.10*(p.y-.4))*24.,2.))*smoothstep(.115,.295,p.y)*(1.-smoothstep(.415,.542,p.y));
      float shape=1.+(.136*shoulder-.197*blade-.181*tuck+.11*triceps+.084*flex)*smoothstep(.073,.154,flatP.z);
      diffuseColor.rgb=canvas*shape*fleck*(1.126-.151*rim-.183*(1.-dirt)-.098*leg);
    #endif
  }
  if(face){
    float z=flatP.z+.002*warp,y=p.y+.002*grain;
    float onFace=smoothstep(.876,.973,p.x);
    vec2 offset=vec2(z-.074,y-1.012);
    float r=length(offset*vec2(.77,1.19));
    float orbit=1.-smoothstep(.021,.073,r+.009*warp);
    float yTear=y-.951;
    float corner=abs(z-(.044+.16*yTear));
    float tear=(1.-smoothstep(.003,.022,corner))*(smoothstep(.93,1.014,y)-smoothstep(1.016,1.055,y));
    float nose=1.-smoothstep(.0,.066,z);
    float roof=1.-smoothstep(.012,.069,abs(y-1.071));
    vec3 base=diffuseColor.rgb;
    diffuseColor.rgb*=1.-onFace*(.17*roof+.15*nose+.36*orbit);
    diffuseColor.rgb*=1.-.72*tear*onFace;
    float wash=(1.-smoothstep(.0,.059,y-.875))*smoothstep(.078,.139,z);
    float rim=1.-smoothstep(.004,.016,abs(offset.y+.018-.182*offset.x-.002*warp));
    float white=rim*(1.-smoothstep(.018,.034,abs(offset.x)))*onFace;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.718,.591,.423)*(.6+.53*coat),max(.81*white,.67*wash));
    float ring=1.-smoothstep(.012,.028,r);
    diffuseColor.rgb*=1.-.74*ring*onFace;
    diffuseColor.rgb+=base*max(.0,warp)*.32;
    diffuseColor.rgb*=vec3(.94,.97,1.02);
    diffuseColor.rgb*=1.-.18*nose*onFace;
    float fold=1.-smoothstep(.004,.016,abs(z-(.054+.53*(y-.989)+.006*warp)));
    diffuseColor.rgb*=1.-.57*fold*onFace*smoothstep(1.009,1.061,y);
    diffuseColor.rgb*=1.-.16*(1.-smoothstep(.063,.102,z))*onFace*smoothstep(.921,.96,y);
    float muzzle=1.-smoothstep(.851,.91,y+.011*warp+.008*grain-.013*smoothstep(.042,.078,z));
    float moustache=1.-smoothstep(.866,.909,y+.006*warp);
    vec3 whisker=mix(vec3(.47,.324,.197),vec3(.77,.665,.484),moustache);
    diffuseColor.rgb=mix(diffuseColor.rgb,whisker*(.57+.71*coat),muzzle*smoothstep(.92,1.073,p.x)*.91);
    float lip=1.-smoothstep(.842,.853,y-.007*exp(-pow(z*64.,2.)));
    diffuseColor.rgb*=1.-.68*lip*onFace;
    float lid=abs(offset.y-.25*offset.x-.001*warp);
    diffuseColor.rgb*=1.-.78*(1.-smoothstep(.001,.004,lid))*(1.-smoothstep(.018,.026,abs(offset.x)))*onFace;
  }
  if(beard){
    float fade=smoothstep(.88,.926,p.y+warp*.013);
    float cheek=1.-smoothstep(.968,1.057,p.x+.03*warp);
    diffuseColor.rgb*=mix(vec3(.805,.782,.751),vec3(.332,.229,.158),max(fade,.8*cheek)*smoothstep(.806,.868,p.y))*(.86+.32*coat);
    diffuseColor.rgb*=1.-.57*(1.-smoothstep(.004,.031,abs(p.y-.851)))*(1.-smoothstep(.97,1.075,p.x));
  }
  if(mane){
    float yaw=atan(p.y-.93,p.z);
    float shaft=noiseHide(vec2(yaw*77.+1.16*grain+warp*1.98,p.x*7.2));
    float fluffy=noiseHide(vec2(p.x*156.+p.z*73.,p.y*21.+warp));
    diffuseColor.rgb*=mix(.72,1.22,shaft)*(.56+.62*smoothstep(.55,1.15,p.y));
    diffuseColor.rgb*=.87+.29*fluffy;
    diffuseColor.rgb*=1.+.19*smoothstep(.759,.931,p.x);
    diffuseColor.rgb*=vec3(1.,.97,.94);
    // Borrow the long strands below the outer ear for the mantle.
    // Keep the flow fixed to the animal, even as it turns to profile.
    float curl=.018*warp+.012*sin(25.*p.x+14.*p.y);
    vec2 lockUV=vec2(.568+.094*sin(4.*p.x+3.5*abs(p.z)+curl*5.+1.2*p.y),
                     clamp(.48+1.54*(p.y-.921)+curl,.08,.93));
    vec3 locks=texture2D(portrait,lockUV).rgb;
    diffuseColor.rgb=mix(diffuseColor.rgb,locks*.73,.43*smoothstep(.31,.77,p.x));
    float collar=1.-smoothstep(.294,.578,p.x+.073*warp+.09*(.881-p.y));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.38,.213,.105)*(.495+.72*coat+.22*grain),collar);
  }
  if(juvenile>.0&&label<3.5){
    vec2 hide=face?vec2(p.z,p.y+.31*p.x)*45.:uv*14.9;
    hide+=vec2(.39*mask+.27*grain,.47*noiseHide(p.xy*8.)+.95*mottled);
    vec2 id=floor(hide);
    vec2 refPt=vec2(speckle(id),speckle(id+11.5));
    float d=length(fract(hide)-.5-.46*(refPt-.5))+.047*warp;
    float spot=1.-smoothstep(.075,.272+.089*refPt.x,d);
    float fleck=mix(spot,.14,smoothstep(.006,.038,footprint));
    float side=smoothstep(.022,.116,flatP.z);
    float limb=1.-smoothstep(.29,.63,p.y);
    float bar=(1.-smoothstep(.16,.51,abs(sin(p.y*38.+.6*mask+1.1*grain))))*limb;
    float rosette=max(fleck,.8*bar)*mix(.72,1.,side);
    diffuseColor.rgb*=1.-juvenile*rosette*(.249+.226*refPt.y)*mix(1.06,.78,smoothstep(.56,.89,p.y))*(face?.22:1.);
  }
`;
export const cornea=`
  if(region.x< -5.5){
    // A translucent shaft picks up some of the colour of the muzzle.
    #ifdef PANTHER
      diffuseColor.rgb*=vec3(.61,.52,.45);
    #else
      diffuseColor.rgb*=vec3(.77,.736,.702);
    #endif
  }else if(region.x< -3.5){
    float thread=noiseHide(vec2(p.z-.185*p.y,p.y)*vec2(834.,391.));
    diffuseColor.rgb*=(.816+.263*thread+.111*mask+.137*grain)*(1.-maleLion*.57);
  }else if(region.x< -2.5){
    float tip=1.-smoothstep(.887,.913,p.y);
    float spot=smoothstep(.355,.62,noiseHide(vec2(p.z,p.y+.1*p.x)*297.));
    diffuseColor.rgb*=mix(vec3(.72,.69,.72),vec3(1.45,1.37,1.38),juvenile);
    diffuseColor.rgb*=.967-tip*.33+.22*grain-.4*spot;
    #ifndef PANTHER
      diffuseColor.rgb*=vec3(.71,.72,.77)*(1.-.67*maleLion);
    #endif
  }else if(region.x< -1.5){
    float glance=sin(wildTime*.723+region.y)+.53*sin(wildTime*1.64+region.y*7.41);
    float offset=4.07*(smoothstep(.79,.9,glance)-smoothstep(.799,.936,-glance));
    vec2 iris=vec2((abs(p.z)-.0735),p.y-1.011)*1000.;
    iris.x+=mix(-offset*sign(p.z),eyeLine.x,eyeLine.z);
    iris.y-=mix(1.71*cos(.931*wildTime+region.y*.314),eyeLine.y,eyeLine.z);
    float r=length(iris);
    float pix=clamp(.67*fwidth(r),.15,2.5);
    float a=atan(iris.y,iris.x);
    float ray=.62+.16*sin(22.*a+.33*r)+.22*noiseHide(iris*.62);
    float rim=1.-smoothstep(12.8-pix,14.2+pix,r);
    float pupil=6.15+juvenile+.89*maleLion-.21*sin(.91*wildTime+region.y);
    float aperture=smoothstep(pupil-pix,pupil+pix,r);
    float irisLight=.26+1.143*smoothstep(-5.,7.,-iris.y);
    diffuseColor.rgb=vec3(.012,.007,.005)+mix(vec3(.401,.222,.087),vec3(.227,.172,.142),juvenile)*ray*irisLight*rim*aperture*(1.-.415*maleLion);
  }
`;
export const glint=`
  #ifdef PANTHER
    // Diffuse sky light reaches the upper side of a cat in a tree.
    // The ventral surface sees the darker wood immediately below.
    float towardSky=dot(normal,viewMatrix[1].xyz);
    float shapeLight=smoothstep(-.78,.884,towardSky);
    outgoingLight*=mix(vec3(.435,.414,.428),vec3(1.318,1.293,1.243),shapeLight);
  #endif
  if(maleLion>.5){
    float slope=dot(normal,viewMatrix[1].xyz);
    float light=smoothstep(-.68,.89,slope);
    outgoingLight*=mix(vec3(.492,.46,.441),vec3(1.223,1.19,1.151),light);
  }
  if(region.x>4.5&&region.x<5.5){
    float backlight=smoothstep(.827,1.183,p.y);
    outgoingLight+=vec3(.17,.15,.144)*diffuseColor.rgb*(.29+.71*backlight);
  }
  if(region.x< -5.5){
    outgoingLight=outgoingLight*.38+diffuseColor.rgb*vec3(.618,.562,.493);
  }else if(region.x< -1.5&&region.x> -2.5){
    vec2 gleam=vec2(p.z-sign(p.z)*.074-.0053,p.y-1.016)*1000.;
    float size=clamp(length(fwidth(gleam)),.3,12.);
    // The moist cornea reflects the horizon above the pupil. Keep
    // energy in the catchlight as it shrinks below a single pixel.
    float wind=.45+.49*sin(.081*wildTime+.63*region.y);
    gleam.x+=.71*wind;
    float spot=2.17+.429*size*size;
    float amount=exp(-dot(gleam,gleam)/spot)*2.17/spot;
    float dome=gleam.y+.853+.025*gleam.x*gleam.x;
    float sky=smoothstep(-1.2,1.,dome)*(1.-smoothstep(3.,9.,dome))*(1.-smoothstep(5.,14.,abs(gleam.x)));
    outgoingLight+=amount*vec3(.718,.773,.796)+sky*vec3(.035,.048,.061);
  }
`;

// Ridges of broken rosettes around a warmer centre. The small spots
// merge into rings on the tail and become solid on limbs and forehead.
// Bind coordinates keep markings attached as bones move underneath.
export const rosettes=`
  if(label<3.5||label>6.5){
    bool tail=label>6.5;
    // Unwrap the shoulders and back around the long axis. Progressively
    // compress the markings toward the hocks, where solid spots replace
    // the rosettes. The slight warp breaks repetition along the sides.
    float z=flatP.z;
    float leg=1.-smoothstep(.346,.616,p.y-.04*label);
    float trunk=1.-smoothstep(.459,.609,p.y+.019*mottled);
    float cheek=smoothstep(.512,.871,p.x);
    float flank=1.-smoothstep(.421,.602,p.y+.027*grain+.036*mask-.021*p.x);
    float ventral=.81*(1.-smoothstep(.034,.153,z));
    float bib=(1.-smoothstep(.629,.857,p.y+.021*mask+.036*warp))*cheek;
    float ivory=max(mix(flank*.84,ventral,trunk),bib);
    if(face)ivory=max(1.-smoothstep(.896,.954,p.y),.52*smoothstep(.121,.159,z));
    float axis=.722+.046*smoothstep(.23,.697,p.x);
    float around=atan(p.y-axis,.015+z);
    float inside=1.-smoothstep(.066,.19,z+.028*warp);
    vec2 hide=vec2(p.x+.27*z+.031*around,mix(p.y-.72,.189*around,.79*(1.-leg)));
    hide+=vec2(.038*sin(9.73*p.x+4.67*p.z+region.y),.032*sin(p.x*11.7+9.21*z)-.103*p.x);
    hide+=vec2(.008*warp+.015*mottled,.006*grain+.014*mask);
    hide+=vec2(.216,.379)+.17*region.y;
    vec3 fur=texture2D(rosetteMap,vec2(1.941,2.121)*hide).rgb;
    float small=max(leg,cheek);
    small=max(small,inside*flank);
    if(face)small=1.;
    if(tail)small=1.;
    vec2 field=vec2(p.x-.54*z,p.y-.27*p.x+.37*z)*vec2(18.3,16.7);
    field+=vec2(8.7*(p.x-.71)-.84*z,8.7*(p.y-.89)+.27*z)*cheek;
    if(tail)field=vec2(p.z,p.y)*16.64;
    if(!tail&&!face){
      vec2 ventral=vec2(p.x-.29*z,z+.11*p.x)*19.45;
      field=mix(field,ventral,inside*flank*(1.-leg));
    }
    field+=region.y+vec2(.29*mottled+.11*warp,.19*mask+.054*grain);
    vec2 cell=floor(field),radius=vec2(0.);
    float nearest=8.,spotSeed=0.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 index=cell+vec2(float(i),float(j));
      vec2 center=index+.5+.74*(vec2(speckle(index+.361),speckle(index+49.21))-.5);
      vec2 delta=field-center;
      float d=dot(delta,delta);
      if(d<nearest){nearest=d;radius=delta;spotSeed=speckle(index+311.1);}
    }
    float theta=atan(radius.y,radius.x);
    float band=sqrt(nearest)+.042*warp+.037*sin(theta*3.+spotSeed*28.73)+.026*cos(theta*5.-spotSeed*19.);
    float ink=.268+.13*(spotSeed-.5);
    float roughEdge=.046*grain+.051*(coat-.5);
    float pattern=1.-smoothstep(ink-.092,ink+.062,band+roughEdge);
    if(face){
      pattern*=smoothstep(.016,.039,length(vec2(z-.074,p.y-1.01)));
      pattern*=1.-smoothstep(1.029,1.06,p.x);
    }
    if(tail){
      float flankSide=atan(p.x+.697,p.z);
      float ring=p.y*46.87+p.z*11.+.422*sin(19.*p.y+region.y)+.36*sin(flankSide*2.+23.*p.y);
      float tear=.637*mask+.511*warp+.28*grain+.29*(coat-.5);
      float stripe=sin(ring+tear);
      float tip=1.-smoothstep(-.342,-.296,p.y+.008*warp+.012*mask);
      ivory=max(.98*tip,.93*(1.-smoothstep(.13,.471,p.y)));
      float banding=smoothstep(-.54,.146,stripe+.209*mottled);
      float thin=smoothstep(-.23,.223,p.y);
      banding=mix(banding,pattern,thin*.39);
      pattern=mix(pattern,banding,1.-smoothstep(.059,.492,p.y));
      pattern*=1.-tip;
    }
    float blended=mix(pattern,.261,smoothstep(.009,.046,footprint));
    vec3 blank=vec3(.466,.262,.089)*(.76+.34*mask+.14*coat);
    if(face)blank=mix(blank,diffuseColor.rgb*vec3(1.15,1.13,1.16),smoothstep(.774,.96,p.x));
    vec3 legs=mix(blank,vec3(.032,.021,.016)*(1.+.446*mottled),blended);
    vec3 base=mix(fur,legs,smoothstep(.16,.834,small+.139*(mask-.5)));
    float value=dot(base,vec3(.36,.54,.1));
    vec3 cream=vec3(.848,.77,.661)*min(1.14,.83*value+.665);
    base=mix(base,cream,.762*ivory*smoothstep(.037,.225,value));
    base*=.518+.694*coat+.284*mottled+.161*grain;
    base=mix(base,vec3(.189,.129,.088),.047+.024*warp);
    diffuseColor.rgb=base*vec3(.916,.927,.977);
  }
  if(label>5.5&&label<6.5){
    float back=1.-smoothstep(.759,.802,p.x+.82*(abs(p.z)-.166));
    float earSpot=length((vec2(abs(p.z),p.y)-vec2(.172,1.075))*vec2(1.,1.4));
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.792,.746,.652),vec3(.024,.014,.01),smoothstep(.028,.042,earSpot)),back);
  }
`;
