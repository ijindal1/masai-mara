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
    if(maleLion>.5){
      // The male's fur parts lower on the brow. Register the eyes and
      // the nose separately so the tear ducts follow the blinking lids.
      y=336.+(1.012-p.y)*(2220.+112.*nose-216.*jowl);
      x=459.-p.z*(1956.-121.*nose);
      sideX=1410.+(p.x-.995)*1820.-42.*jowl+17.*nose;
      sideY=y-24.*nose+14.*jowl;
    }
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
    if(maleLion>.5){
      // Use the front view up to the edge of the ruff. In profile
      // the frame behind the nose bridge is outside the animal.
      sideAmount*=1.-smoothstep(.886,.995,p.x+.027*warp);
      sideAmount=max(sideAmount,smoothstep(.13,.17,z)*(1.-smoothstep(.928,1.014,p.x)));
    }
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
      fur*=vec3(.947,1.088,1.231);
      useMap*=.95;
    #endif
    float luma=dot(fur,vec3(.27,.6,.13));
    vec3 tint=vec3(.846,.835,.792)*(1.+.058*sin(region.y*.739));
    vec3 albedo=fur*tint*(.86+.088*smoothstep(.43,.65,luma)+.28*mask);
    diffuseColor.rgb=mix(diffuseColor.rgb,albedo,.942*useMap);
    #ifdef PANTHER
      // The lighter chin and the underside of the whisker pads
      // catch diffuse skylight. Break the outline at the follicles.
      float lineY=p.y+.0041*warp+.003*(mask-.5);
      float tip=smoothstep(.938,1.071,p.x);
      float cheekBand=1.-smoothstep(.857,.91,lineY+.2*z);
      float padTip=tip*cheekBand*(1.-smoothstep(.084,.113,z));
      float cream=beard?smoothstep(.786,.964,p.x):.83*padTip;
      vec3 chalk=vec3(.761,.701,.59)*(.768+.376*coat+.116*grain);
      float keep=smoothstep(.033,.197,dot(diffuseColor.rgb,vec3(.259,.608,.133)));
      diffuseColor.rgb=mix(diffuseColor.rgb,chalk,.86*keep*cream);
      float lower=(1.-smoothstep(.004,.016,abs(lineY-.99-.23*(z-.074))))*cheek;
      lower*=smoothstep(.035,.056,z)*(1.-smoothstep(.084,.116,z));
      diffuseColor.rgb=mix(diffuseColor.rgb,chalk,.572*lower*keep);
      float dark=1.-smoothstep(.001,.009,abs(lineY-.842));
      if(beard)diffuseColor.rgb*=1.-.81*dark*tip;
    #else
      float yFur=p.y+.003*warp+.002*(mask-.5);
      vec3 white=vec3(.957,.868,.724)*(.757+.38*coat+.084*grain);
      if(face){
        float muzzle=smoothstep(.968,1.062,p.x);
        // Two pale whisker beds, a dark lip folded under the cheek and
        // a narrow line of white below the outer corner of the eye.
        float pad=length(vec2((z-.05)/.067,(yFur-.871-.142*(z-.046))/.044));
        float cream=(1.-smoothstep(.37,1.17,pad))*muzzle*smoothstep(.839,.856,yFur);
        float lid=1.-smoothstep(.002,.013,abs(yFur-.989-.22*(z-.074)));
        lid*=smoothstep(.04,.065,z)*(1.-smoothstep(.085,.117,z))*cheek;
        float duct=abs(z-.041-.145*(yFur-.947));
        float tear=(1.-smoothstep(.002,.009,duct))*smoothstep(.933,.997,yFur)*(1.-smoothstep(1.005,1.017,yFur));
        float arch=smoothstep(.994,1.027,yFur)*(1.-smoothstep(1.026,1.069,yFur));
        float brow=arch*(1.-smoothstep(.017,.049,abs(z-.074)));
        diffuseColor.rgb=mix(diffuseColor.rgb,white,mix(.544,.307,maleLion)*cream+mix(.36,.105,maleLion)*lid);
        float eyeMask=smoothstep(.94,.983,p.x)*(1.-smoothstep(.033,.046,length(vec2(z-.073,p.y-1.014))));
        float whiskers=1.-smoothstep(.015,.047,abs(yFur-.862-.16*(z-.041)));
        float pepper=noiseHide(vec2(191.,162.)*vec2(z,yFur-.13*z));
        float dots=smoothstep(.675,.904,pepper)*whiskers*muzzle*smoothstep(.023,.052,z)*close;
        diffuseColor.rgb*=1.-cheek*(.36*tear+.187*brow)-.121*eyeMask-mix(.365,.151,maleLion)*dots;
      }
      if(region.x<4.5&&maleLion<.5){
        // Use the same band of scruff on the independent jaw and
        // neck. It grows down from the ear toward a paler throat.
        float behind=p.x+.018*warp-.17*(p.y-.91);
        float nape=smoothstep(.512,.686,behind)*(1.-smoothstep(.752,.913,behind));
        nape*=smoothstep(.642,.739,p.y)*(1.-smoothstep(.991,1.098,p.y));
        float collar=1.-smoothstep(.702,.89,p.y+.013*grain-.219*(p.x-.694)+.094*z);
        vec2 uvNape=vec2(.664+.414*(p.x-.684)+.059*z,.482+.613*(p.y-.841)-.049*z);
        vec3 flecks=texture2D(pelt,uvNape+.008*vec2(warp,mask)).rgb;
        float flow=dot(flecks,vec3(.23,.69,.08));
        vec3 throat=mix(vec3(.31,.162,.074),vec3(.73,.539,.343),collar);
        throat*=clamp(.544+1.36*flow+.22*coat+.061*grain,.53,1.375);
        diffuseColor.rgb=mix(diffuseColor.rgb,throat,.856*nape);
      }
      if(face&&maleLion>.5){
        // Warm reflected light from the muzzle falls off under the
        // brow. Keep the dark tear line anchored outside the blink.
        float shadow=smoothstep(.003,.02,abs(z-.046+.295*(.993-yFur)));
        float lacrimal=(1.-shadow)*smoothstep(.95,1.003,yFur)*(1.-smoothstep(1.002,1.015,yFur));
        diffuseColor.rgb*=1.-.63*lacrimal*cheek-.22*crease*cheek;
        diffuseColor.rgb*=.92+.33*coat+.12*grain;
      }
      if(beard){
        float beardTip=smoothstep(.914,1.024,p.x+.012*warp)*(1.-smoothstep(.062,.097,z));
        float edge=1.-smoothstep(.81,.841,yFur);
        float corner=smoothstep(.94,1.04,p.x)*(1.-smoothstep(1.048,1.114,p.x));
        float rim=smoothstep(.81,.843,yFur)*smoothstep(.899,.981,p.x);
        diffuseColor.rgb=mix(diffuseColor.rgb,white,beardTip*edge*(.91-.49*maleLion));
        diffuseColor.rgb*=1.-.87*rim-.09*corner;
        diffuseColor.rgb*=mix(.72,1.,smoothstep(.767,.806,p.y+.019*warp));
      }
    #endif
  }
`;
