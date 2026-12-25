// Both views use the same bind coordinates. The blend depends on the
// shape of the head, never on the camera. Eye sockets, the nose leather,
// lip seam, whiskers, nostrils and ears are independently articulated.
export const lionPelage=`
  if(region.x>1.53&&region.x<4.5||region.x>5.5&&region.x<6.5){
    float z=abs(p.z);
    float orbit=length(vec2((z-.074)/.026,(p.y-1.012-.23*(z-.074))/.015));
    bool ear=region.x>5.5;
    float cheek=smoothstep(.773,.944,p.x);
    float nose=smoothstep(1.039,1.096,p.x);
    float jowl=1.-smoothstep(.779,.845,p.y);
    float between=1.-smoothstep(.102,.158,z);
    float y=352.+(1.012-p.y)*(2166.+99.*(1.-smoothstep(.935,1.,p.y))-254.*jowl);
    float x=458.-p.z*(1823.-175.*(1.-smoothstep(.874,.951,p.y)));
    y+=5.*(1.-smoothstep(.014,.079,z));
    y-=18.*smoothstep(1.012,1.135,p.y);
    float sideX=1400.+(p.x-.995)*1816.-31.*jowl+10.*nose;
    float sideY=y-22.*nose+12.*jowl;
    if(juvenile>.85){
      y=372.+(1.012-p.y)*(p.y<1.012?1874.-165.*jowl:2409.);
      x=453.-p.z*(1780.-329.*(1.-smoothstep(.832,.964,p.y)));
      sideX=1470.+(p.x-.995)*1570.-39.*jowl+8.*nose;
      sideY=y-16.*nose+5.*jowl;
    }
    #ifdef PANTHER
      y=349.+(1.012-p.y)*(p.y<1.012?2047.-161.*jowl:2259.);
      x=460.-p.z*(2041.-297.*(1.-smoothstep(.841,.961,p.y)));
      sideX=1472.+(p.x-.995)*1539.-23.*jowl-13.*nose;
      sideY=y+26.-39.*nose+11.*jowl;
    #endif
    float sideAmount=1.-smoothstep(.845,.955,p.x);
    sideAmount=max(sideAmount,smoothstep(.075,.136,z)*(1.-.53*nose));
    sideAmount=mix(sideAmount,0.,(1.-smoothstep(1.52,3.48,orbit))*cheek);
    float edge=max(1.-smoothstep(32.,126.,x),smoothstep(811.,867.,x));
    sideAmount=max(sideAmount,edge);
    if(ear){
      x=454.-2017.*p.z;
      y=164.+(1.078-p.y)*1971.;
      sideAmount=0.;
    }
    #ifdef PANTHER
      if(!ear){
        sideAmount*=1.-smoothstep(1.009,1.108,p.y)*cheek;
        sideAmount=max(sideAmount,smoothstep(.81,.96,1.-cheek));
      }
    #endif
    vec3 frontTex=texture2D(portrait,vec2(x/1774.,1.-y/887.)).rgb;
    vec3 sideTex=texture2D(portrait,vec2(sideX/1774.,1.-sideY/887.)).rgb;
    vec3 fur=mix(frontTex,sideTex,sideAmount);
    // The two portraits look along the forehead and cheek, neither
    // covers the crown. Turn the grain over the dome before either
    // projection stretches to the edge of the portrait.
    float bridge=smoothstep(1.042,1.111,p.y+.005*warp);
    float crown=bridge*(1.-smoothstep(.885,.992,p.x+.007*warp));
    crown=max(crown,smoothstep(1.094,1.131,p.y+.006*warp));
    if(!ear&&crown>.001){
      vec2 at=vec2(p.z+.024*sin(12.*p.x),p.x+.15*z-.23*p.y);
      vec2 lock=.5-.5*abs(mod(at*vec2(6.1,8.2)+vec2(.133,.192)*warp,2.)-1.);
      vec3 neckTex=texture2D(portrait,vec2(.542,.273)+vec2(.138,.264)*lock).rgb;
      vec3 temple=texture2D(portrait,vec2(.215,.764)+vec2(.103,.152)*lock).rgb;
      float tussled=clamp(.503+.27*coat+.251*grain,.36,.831);
      vec3 top=mix(temple,neckTex,tussled);
      top=mix(top,diffuseColor.rgb,.207);
      fur=mix(fur,top,crown);
    }
    float useMap=smoothstep(.759,.895,p.x)*smoothstep(.756,.864,p.y);
    useMap=max(useMap,smoothstep(.813,.893,p.x)*jowl*.53);
    useMap*=1.-smoothstep(812.,865.,y);
    useMap*=1.-smoothstep(.062,.121,p.y-1.034)*(1.-smoothstep(.773,.937,p.x));
    if(ear)useMap=smoothstep(.75,.831,p.x-.39*(.156-z))*.48;
    #ifdef PANTHER
      if(!ear){
        useMap*=smoothstep(.699,.869,p.x+.022*warp+.023*(mask-.5));
        useMap*=1.-smoothstep(757.,844.,sideY)*sideAmount;
        useMap*=1.-smoothstep(.078,.152,z)*smoothstep(1.015,1.139,p.y);
      }
    #endif
    // Preserve eyelid motion. No iris or eyelight is painted on a blink.
    float crease=1.-smoothstep(.72,1.14,orbit);
    fur=mix(fur,vec3(.012,.007,.005),crease*cheek);
    float seam=1.-smoothstep(.0,.009,abs(p.y-.839-.006*exp(-z*z*3400.)));
    fur*=1.-.65*seam*nose;
    // Correct broad source illumination. Leave the directional response
    // to the scene light, dappled shadows and the fine coat shader.
    #ifdef PANTHER
      fur*=vec3(.922,.863,.772);
      useMap*=.95;
    #endif
    float luma=dot(fur,vec3(.27,.6,.13));
    vec3 tint=vec3(.846,.835,.792)*(1.+.058*sin(region.y*.739));
    vec3 albedo=fur*tint*(.86+.088*smoothstep(.43,.65,luma)+.28*mask);
    diffuseColor.rgb=mix(diffuseColor.rgb,albedo,.942*useMap);
    #ifndef PANTHER
      float brush=(1.-smoothstep(.785,.842,p.y+.004*warp))*smoothstep(.82,1.001,p.x);
      float chinRim=smoothstep(.68,.87,p.x)*(1.-smoothstep(.685,.799,p.y+.008*warp));
      float tuft=max(brush,chinRim);
      vec3 white=vec3(.917,.844,.728)*(.726+.443*coat+.137*grain);
      diffuseColor.rgb=mix(diffuseColor.rgb,white,.87*tuft*(1.-smoothstep(.095,.129,z)));
    #endif
  }
`;
