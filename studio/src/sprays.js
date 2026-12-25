// Project the leafy end of the branch onto a moving fan. Half the tiles
// retain the very fine open thorn silhouettes. Some of the broad sprays
// have dry, almost leafless tips. The depth pass sees the very same holes.
export function sprayLight(shader,scan,depth,brush){
  shader.uniforms.tortilis={value:scan};
  shader.uniforms.youngWood={value:brush};
  shader.fragmentShader='uniform sampler2D tortilis,youngWood;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    vec2 p=vMapUv*4.;
    vec2 cell=floor(p);
    vec2 st=fract(p);
    vec4 small=texture2D(map,vMapUv);
    float flipBranch=step(1.5,cell.x);
    vec2 orient=vec2(1.-flipBranch*2.,1.);
    vec2 atlas=.5*(mod(cell+vec2(cell.y,0.),2.)+vec2(flipBranch,0.)+st*orient);
    vec2 swatch=.5*(vec2(mod(cell.x,2.),step(1.5,cell.x))+vec2(flipBranch,0.)+st*orient);
    vec2 dx=dFdx(p)*.439*orient,dy=dFdy(p)*.439*orient;
    bool shrub=cell.y<.5;
    vec4 spray=shrub?textureGrad(youngWood,swatch,dx,dy):textureGrad(tortilis,atlas,dx,dy);
    float edge=1.-smoothstep(.433,.499,max(abs(st.x-.5),abs(st.y-.5)));
    float live=shrub?.934:step(.5,mod(cell.x+cell.y,2.))*.967;
    float mass=dot(spray.rgb/max(.16,spray.a),vec3(.21,.74,.05));
    float detail=clamp(.23+mass*2.63,.22,1.64);
    float a=spray.a*edge*smoothstep(.04,.89,spray.a+.6*small.a+mass);
    float mask=mix(small.a,shrub?.13*small.a+1.14*a:.174*small.a+.94*a,live);
    mask*=1.-.23*smoothstep(.39,.496,abs(st.x-.5));
    // Both the botanical atlas and the fine stipple have translucent
    // stem ends. Keep the rachis connected when reduced below a pixel.
    float rachis=(1.-smoothstep(.012,.034,abs(st.x-.5+.012*st.y)))
       *(1.-smoothstep(.18,.42,st.y));
    diffuseColor.a*=max(mask,.904*rachis);${depth?'':`
    vec3 plain=min(vec3(1.45),small.rgb/max(.47,small.a));
    vec3 botanical=mix(vec3(.52,.48,.37),vec3(.84,.91,.62),detail)*detail;
    if(shrub){
      vec3 blade=clamp(spray.rgb/max(.115,spray.a*spray.a),vec3(.03),vec3(.714));
      // The thinner branches catch sun close to the lens. Attenuate
      // their highlights as the leaves merge into distant, shaded scrub.
      float clump=smoothstep(8.,46.,vViewPosition.z);
      float tone=.816-.471*clump;
      botanical=mix(botanical,vec3(4.83,4.591,6.11)*blade,.742);
      botanical=mix(botanical,vec3(dot(botanical,vec3(.38,.43,.19))),.249*clump);
      botanical+=vec3(.061,.079,.044);
      botanical*=tone;
    }
    botanical=mix(botanical,vec3(.31,.225,.14),.8*(1.-smoothstep(.02,.42,st.y)));
    diffuseColor.rgb*=mix(mix(plain,botanical,live),vec3(.316,.206,.075),rachis);
    diffuseColor.a*=1.+.46*smoothstep(63.,190.,vViewPosition.z);
    `}
  `);
}
