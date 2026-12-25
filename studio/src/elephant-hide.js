// In bind space, lay the same dry hide across the rib cage and limbs,
// following different tension lines at the forehead, ears and trunk.
// Geometric and fine surface folds remain attached when the skin moves.
export const hideMethods=`
  uniform sampler2D leather,orbitHide;
  float foldLine(float phase,float blur) {
    float q=abs(sin(phase));
    return 1.-smoothstep(.026,.22+blur,q);
  }
  vec2 pleats(vec2 q,vec2 warp,float blur){
    // Break up the conspicuous folds without losing their direction.
    vec2 p=q+warp*vec2(.051,.026);
    vec3 broad=texture2D(leather,p).rgb;
    vec3 fine=texture2D(leather,vec2(-p.x,p.y)*vec2(2.09,1.78)+.124*warp).rgb;
    vec2 dye=vec2(dot(broad,vec3(.27,.57,.16)),dot(fine,vec3(.27,.57,.16)));
    vec2 f=(dye-vec2(.244))*vec2(3.9,5.14);
    return clamp(f,vec2(-.847),vec2(1.06))*vec2(1.-smoothstep(.039,.18,blur),1.-smoothstep(.012,.08,blur));
  }
`;

export const hideColour=`
  float z=abs(p.z),y=p.y,x=p.x;
  vec2 pad=vec2(x+.38*z,y-.29*z)+region.y;
  float scalePx=length(fwidth(p));
  float nearFold=1.-smoothstep(.014,.054,scalePx);
  float sharp=1.-smoothstep(.002,.012,scalePx);
  grain*=1.-smoothstep(.003,.018,scalePx);
  vec2 warp=vec2(noiseHide(4.3*pad),noiseHide(5.8*pad+71.))-.5;
  float uneven=noiseHide(pad*11.+warp);
  float fade=1.-smoothstep(.05,.13,scalePx);
  vec2 sheet=pad+.063*warp+.014*mask+.002*grain;
  float mass=sin(6.1*x+.88*y+region.y)+.68*sin(8.05*y+4.8*z);
  float veins=foldLine(sheet.x*20.+1.69*mass+1.1*y,.17)*.73;
  float pleat=foldLine(49.*sheet.x+2.4*mottled+1.3*mass,.21);
  float ao=1.;
  float skirt=1.-smoothstep(.18,1.82,y);
  if(region.x<.5){
     // Forces from the shoulder and hip carry through to the flank.
     float shoulder=1.-smoothstep(.12,.68,abs(x-.63+.18*(y-2.)*(y-2.)));
     float flank=1.-smoothstep(.13,.71,abs(x+1.04-.2*(y-2.)));
     float rib=foldLine(18.*(x+.18*(y-2.)*(y-2.))+3.8*warp.x+.4*mask,.37);
     veins=mix(veins,rib,.71*max(shoulder,flank))*.54;
     ao=1.-.24*(1.-smoothstep(1.1,1.81,y))*(shoulder+flank);
  }else if(region.x<1.5){
     float knee=1.-smoothstep(.04,.47,abs(y-.81));
     float ankle=1.-smoothstep(.05,.22,abs(y-.29));
     float radial=x>0.?x-.957:x+1.281;
     float fold=37.6*y+1.31*warp.x+z*3.3+mask*.42+
           .72*sin(15.*y+radial*6.)-4.*radial;
     veins=foldLine(fold,.27)*(.31+.58*knee+.51*ankle);
     pleat=foldLine(fold*1.93+mask,.23);
     veins+=.48*exp(-pow(abs(y-.764+.077*radial+.034*warp.x)*45.,2.));
     ao=1.-.26*(1.-smoothstep(.12,.48,z))-.145*smoothstep(1.27,2.,y);
  }else if(region.x<2.5){
     vec2 eye=vec2(2.03,2.507);
     float lid=distance(p.xy,eye);
     float ring=smoothstep(.03,.09,lid)*(1.-smoothstep(.09,.47,lid));
     veins=mix(veins,foldLine(65.*lid+1.5*mask+1.7*warp.x,.37)*.27,ring);
     ao=1.-.24*(1.-smoothstep(.009,.092,lid));
     float track=exp(-pow(abs(x+.24*z-.986*(y-2.31)*.29-2.038)*21.,2.));
     ao*=1.-.17*track*(1.-smoothstep(.17,.53,abs(y-2.369)));
  }else if(region.x<3.5){
     float line=mix(3.1-y,2.685+(x-2.22),1.-smoothstep(.18,.465,y));
     line+=.036*z+.007*sin(53.*line+.74*mass)+.016*warp.y;
     float shade=.54+.374*smoothstep(.26,.65,uneven);
     float bridge=1.-smoothstep(2.208,2.666,y);
     veins=foldLine(51.*line+4.2*z+1.21*mask+1.83*warp.x,.31)*shade*(.517+.356*bridge);
     pleat=foldLine(133.*line+2.4*z+mask+.41*grain,.38)*shade;
  }else{
     // Branching vessels fade toward the rolled outside edge.
     vec2 lobe=vec2(z-.356,y-2.59+.09*warp.x);
     float radial=length(lobe);
     float spread=atan(lobe.y,lobe.x);
     veins=foldLine(11.*spread+1.04*mask+1.97*warp.y+1.3*radial,.31);
     pleat=foldLine(19.*spread+1.4*warp.x+.72*mask-2.*radial,.21);
     veins*=.464;
     ao=(.601+.335*smoothstep(.37,.912,z))*(.89+.205*smoothstep(1.77,2.68,y));
     // Creases fan out behind the temple. One deep furrow, then
     // progressively shorter and more irregular folds toward the rim.
     float radialBend=atan(lobe.y-.138,.494-x+1.436);
     float ridge=sin(31.*radialBend+.487*mass+.66*warp.x+2.*x);
     float drape=(1.-smoothstep(1.16,1.741,x))*(1.-smoothstep(2.31,3.028,y));
     ao*=1.+.076*ridge*drape;
     float hinge=x-1.578+.158*(y-2.668)+.036*sin(9.*y+.73*region.y);
     float channel=exp(-1420.*hinge*hinge)+.42*exp(-1860.*(hinge-.095)*(hinge-.095));
     ao*=1.-.33*channel*smoothstep(2.17,2.71,y);
     pleat+=.47*channel-.179*ridge*drape;
  }
  // The scanned hide follows tension across the ribcage. Different
  // folds pull forward under the shoulder and back over the hip.
  float pull=1.-smoothstep(.85,2.39,y);
  float tug=(smoothstep(-.48,.31,x)-.5)*pull;
  vec2 flankUv=vec2(1.118*x+.24*y+.23*z+.573*tug,y+.085*x-.39*z-.226*tug);
  flankUv+=.094*vec2(mass,.75*warp.x+warp.y)*smoothstep(.824,1.863,y);
  vec2 gravity=vec2(y+.18*z+.154*x,-x+.24*y-.713*z);
  float creases=1.,grainWeight=1.;
  if(region.x>=.5&&region.x<1.5){
    float joint=max(1.-smoothstep(.02,.37,abs(y-.796)),1.-smoothstep(.038,.285,abs(y-.289)));
    flankUv=mix(flankUv*1.183,gravity, .32*joint);
  }else if(region.x>=1.5&&region.x<2.5){
    flankUv=vec2(z+.59*x+.211*y,y-.348*x-.083*z);
    creases=.72;
  }else if(region.x>2.5&&region.x<3.5){
    flankUv=vec2(y+.227*z+.04*x,-x+.349*y+.912*z)*vec2(1.631,1.372);
    creases=.59;
  }else if(region.x>3.5){
    flankUv=vec2(z+.383*y-.25*x,y+.194*x);
    creases=.672;grainWeight=.972;
  }
  vec2 pores=pleats(flankUv+vec2(.189,.376)*region.y,warp,scalePx);
  float hides=.813*creases*pores.x+.59*grainWeight*pores.y;
  float separation=fade*(veins-.28);
  float fracture=-hides;
  float fold=(pleat-.27)*nearFold;
  // The smallest pores affect colour. A gentler height field keeps
  // highlights on the broad sunlit flank stable at grazing angles.
  float height=.0029*uneven+.0021*(mask-.5)*nearFold+.00046*grain*sharp
     -.0061*separation+.0058*creases*pores.x+.00127*grainWeight*pores.y-.0024*fold;
  wrinkle=height*mix(.361,.507,sharp);
  float dust=1.-smoothstep(.29,1.41,p.y+.54*mottled+.16*mask);
  float dusting=smoothstep(.46,.76,noiseHide(sheet*3.67+.29*mask));
  float gray=.923+.188*noiseHide(sheet*1.871+1.3)+.077*uneven+.078*dusting;
  // An irregular dust bath, including the dry patch above each eye.
  float pale=smoothstep(.47,.81,noiseHide(pad*4.3+.51*warp)+.144*uneven+.226*grain);
  float brow=smoothstep(2.41,2.91,y+.23*mottled);
  float crest=smoothstep(1.53,2.13,x);
  diffuseColor.rgb*=mix(vec3(.873,.906,.913),vec3(1.13,1.063,.937),
    clamp(.219*pale+.228*brow+.176*dusting,0.,1.));
  if(region.x>1.49&&region.x<2.51){
     float forehead=exp(-pow(abs(x-2.119)*6.21,2.))*brow;
     float temple=smoothstep(.174,.38,z)*(1.-smoothstep(1.92,2.17,x))*brow;
     float tear=1.-smoothstep(.038,.169,length((p.xy-vec2(2.01,2.45))*vec2(1.,.79)));
     gray*=1.+.19*forehead-.283*temple-.146*tear;
     vec3 socket=p-vec3(2.03,2.505,.411);socket.z=z-.411;
     float u=.822*socket.x-.557*socket.z;
     float v=socket.y-.201*u;
     vec2 pt=vec2(u,v);
     vec2 coord=vec2(.515,.513)+pt*1.667;
     float margin=1.-smoothstep(.168,.294,max(abs(pt.x),abs(pt.y)));
     // Leave the opening and glint to the blinking lid and cornea.
     margin*=smoothstep(.044,.071,length(vec2(u,v*2.13)));
     margin*=smoothstep(.116,.245,z);
     vec3 socketSkin=texture2D(orbitHide,coord).rgb;
     float tone=dot(socketSkin,vec3(.317,.543,.14));
     gray*=1.+margin*clamp((tone-.221)*4.13,-.701,.774);
     wrinkle+=margin*(tone-.221)*.009;
     float crow=1.-smoothstep(.013,.031,abs(x-2.074+.45*(y-2.402)+.017*mask));
     gray*=1.-.16*crow*(1.-smoothstep(.02,.128,abs(y-2.403)));
  }
  if(region.x>3.51)gray*=.903+.147*pale;
  // Deposits of pale, dry earth sit on upward planes. Leave a darker
  // skirt on the legs where they brushed against the wet grass.
  float chalk=smoothstep(.38,.68,.42*noiseHide(sheet*2.396)+.159*uneven+.3*mottled+.12*mask+.143*pale+.172*brow);
  float line=smoothstep(2.58,3.06,y+.273*warp.y+.089*uneven+.063*dusting);
  float powder=min(.85,.486*chalk+.228*line)*smoothstep(.324,1.74,y);
  gray+=.036*line+.116*powder;
  gray*=1.-.164*brow-.093*line+.086*skirt;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.301,.26,.213),powder*.329);
  diffuseColor.rgb*=mix(vec3(.964,.981,1.023),vec3(1.066,.983,.907),dusting);
  diffuseColor.rgb*=ao*gray*clamp(1.-.253*separation-.41*fracture-.134*fold,.225,1.82);
  float shelter=1.-smoothstep(.47,2.64,y+uneven*.128+mask*.09);
  diffuseColor.rgb*=mix(vec3(.989,.997,1.),vec3(.976,.961,.95),dust);
  diffuseColor.rgb*=1.-.117*shelter;
  if(region.x<1.5){
     float saddle=1.-smoothstep(.14,.56,abs(x-.561+.26*(y-1.84)));
     float flank=1.-smoothstep(.16,.64,abs(x+.92+.215*(y-1.84)));
     float joint=smoothstep(.87,1.65,y)*(1.-smoothstep(1.84,2.74,y));
     diffuseColor.rgb*=1.-joint*.187*(saddle+flank)-.181*shelter*(1.-smoothstep(.28,.64,z));
     // Long diagonal creases run down the flanks and bend around the
     // leading shoulder. Break the lower legs with mud and dusty cuffs.
     float flap=x-.557-.172*(y-1.56)+.11*(y-1.701)*(y-1.701)+.026*warp.x;
     float fan=x+.868+.407*(y-1.46)+.04*warp.x+.011*uneven;
     float sweep=fan+.29*x*(y-1.61)+.064*sin(4.76*x+2.31*y)+.012*warp.y;
     float shear=foldLine(34.*sweep+.94*mask+.681*uneven,.52)-.28;
     float slash=exp(-587.*flap*flap)+.39*exp(-902.*(flap-.112)*(flap-.112));
     slash+=.671*exp(-1052.*fan*fan)+.28*exp(-771.*(fan-.134)*(fan-.134));
     float ridge=exp(-571.*(flap-.058)*(flap-.058))+.713*exp(-512.*(fan-.057)*(fan-.057));
     float stretch=1.-smoothstep(.55,.981,abs(x+.17));
     float scuff=smoothstep(.15,.41,y+.07*warp.x+.102*uneven)*(1.-smoothstep(.323,.91,y+.13*warp.y));
     float plane=smoothstep(1.085,1.45,y)*(1.-smoothstep(1.93,2.61,y));
     wrinkle+=plane*fade*(-.00143*shear*stretch-.00427*slash+.00271*ridge);
     diffuseColor.rgb*=1.+plane*(-.161*shear*stretch*fade-.376*slash+.134*ridge)-scuff*(.201*chalk+.092*mask);
  
  }else if(region.x<3.5){
     float bar=foldLine(46.*y+3.17*z+2.8*warp.y+1.36*mottled,.34);
     diffuseColor.rgb*=1.-.094*bar*fade;
  }
  diffuseColor.rgb*=mix(vec3(1.),vec3(.66,.66,.64),shower);
`;

// Screen derivatives of the same scalar field produce a moving relief at
// grazing angles. Limit the gradient to avoid sparkling at silhouettes.
export const hideLight=`
  #include <normal_fragment_maps>
  vec3 axisU=-dFdx(vViewPosition),axisV=-dFdy(vViewPosition);
  vec3 across=cross(axisV,normal),along=cross(normal,axisU);
  float det=dot(axisU,across);
  vec3 bump=(dFdx(wrinkle)*across+dFdy(wrinkle)*along)*sign(det)/max(1e-8,abs(det));
  normal=normalize(normal-bump*min(.83,.23/(.001+length(bump))));
`;

// Pale sky on the dust and transmission at the edge of the thinner
// flap preserve the silhouette against either bright or dark scenery.
// Use the incoming light so the same treatment fades away at night.
export const hideHalo=`
  if(region.x>-.5){
    float rim=max(0.,1.-abs(dot(normal,normalize(vViewPosition))));
    vec3 dusk=sqrt(max(outgoingLight,vec3(0.)));
    float fan=step(3.51,region.x);
    float cheek=smoothstep(.24,.46,abs(p.z))*step(1.5,region.x);
    float scatter=(.046+.025*fan+.033*cheek)*smoothstep(.64,2.46,p.y);
    outgoingLight+=dusk*vec3(.932,.86,.743)*(
        (.109+.046*juvenile)*pow(rim,3.4)*smoothstep(.19,1.847,p.y)+scatter);
  }
  #include <opaque_fragment>
`;
