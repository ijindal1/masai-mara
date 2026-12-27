import {DataTexture,RGFormat,ShaderChunk} from 'three';

// Both 1024² non-colour maps use the same wrap and mip filters and only
// read red. Give soil and dry pasture one channel each. This leaves the
// sixteenth fragment sampler for the headlights on the regional road.
const grainMaps=new WeakMap();
function groundGrain(soil,pasture){
  if(grainMaps.has(soil))return grainMaps.get(soil);
  const {width,height}=soil.image;
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const bytes=new Uint8Array(width*height*2);
  for(const [channel,source] of [soil,pasture].entries()){
    // The ImageBitmap loader already applies flipY during decode.
    const bitmap=typeof ImageBitmap!=='undefined'&&source.image instanceof ImageBitmap;
    const flip=source.flipY&&!bitmap;
    ctx.setTransform(1,0,0,flip?-1:1,0,flip?height:0);
    ctx.drawImage(source.image,0,0,width,height);
    const pixels=ctx.getImageData(0,0,width,height).data;
    for(let i=0;i<width*height;i++)bytes[2*i+channel]=pixels[4*i];
  }
  const map=new DataTexture(bytes,width,height,RGFormat);
  map.wrapS=soil.wrapS;map.wrapT=soil.wrapT;
  map.minFilter=soil.minFilter;map.magFilter=soil.magFilter;
  map.anisotropy=soil.anisotropy;map.generateMipmaps=true;
  map.needsUpdate=true;
  grainMaps.set(soil,map);
  return map;
}

// The true scale of a track scan is only a few metres. A repeated block
// becomes a grid from the balloon. Share three irregular sample offsets at
// the corners of each triangle, including for the normal map. Gradients
// come from the undisturbed coordinates to avoid seams between cells.
const sampling=`
  vec2 variationAt(vec2 id){
    vec3 a=fract(id.xyx*vec3(.1173,.1795,.2177));
    a+=dot(a,a.yzx+31.95);
    return fract((a.xx+a.yz)*a.zy);
  }
  vec3 fieldFootprint(sampler2D field,vec2 u,vec2 dx,vec2 dy){
    vec2 p=mat2(1.,0.,-.57735,1.1547)*u*1.34;
    vec2 cell=floor(p),f=fract(p);
    float upper=step(1.,f.x+f.y);
    vec2 corner=cell+upper;
    vec2 b=mix(f,1.-f,upper);
    vec3 w=vec3(max(0.,1.-b.x-b.y),b);
    w*=w;
    w/=dot(w,vec3(1.));
    vec3 A=textureGrad(field,u+variationAt(corner),dx,dy).rgb;
    vec3 B=textureGrad(field,u+variationAt(cell+vec2(1.-upper,upper)),dx,dy).rgb;
    vec3 C=textureGrad(field,u+variationAt(cell+vec2(upper,1.-upper)),dx,dy).rgb;
    return A*w.x+B*w.y+C*w.z;
  }
  vec3 fieldTexture(sampler2D field,vec2 u){
    return fieldFootprint(field,u,dFdx(u),dFdy(u));
  }
  uniform sampler2D dryStems,soilGrain;
  // A tortuous line of pale seed heads and the clumps of standing straw
  // below it survive the transition from blades into the middle distance.
  // Integrate both at an oblique angle using the ground pixel footprint.
  vec3 grassBanks(vec3 earth,vec2 p,vec2 broad,vec2 flock,float area,float fresh,float cover){
    mat2 crosswind=mat2(.83,.557,-.557,.83);
    vec2 lanes=crosswind*p*.01134+flock*.084;
    vec2 slope=p*.0047+broad*.122;
    vec2 hor=dFdx(p),ver=dFdy(p);
    if(area<.001)return earth;
    vec3 bank=fieldFootprint(dryStems,lanes,crosswind*hor*.0066,crosswind*ver*.0066);
    vec3 tall=fieldFootprint(dryStems,slope,hor*.0026,ver*.0026);
    float straw=.62*bank.r+.38*bank.g;
    float hummock=.58*tall.r+.42*tall.g;
    vec2 relief=clamp(vec2(straw-.33,hummock-.33),-.215,.41);
    float pattern=clamp(1.+dot(relief,vec2(2.41,2.57)),.38,1.93);
    float pale=smoothstep(-.19,.24,.51*flock.g-.54*flock.r+.64*relief.y+.26*broad.g);
    vec3 tassel=mix(vec3(.376,.295,.128),vec3(.562,.407,.212),pale);
    tassel*=mix(vec3(1.),vec3(.42,.886,.489),fresh);
    float shade=clamp(.852+.51*flock.x+.32*broad.y,.59,1.16);
    vec3 blend=mix(earth,tassel*shade,.436);
    vec3 fine=mix(blend,blend*pattern,.73);
    return mix(earth,fine,area*(1.-.817*cover));
  }
  // The low canopy merges into an area-weighted surface in an overhead
  // view. Keep the new growth, mud and bared patches of each habitat.
  // Perturbing the two grain directions at 12 and 31 m avoids blocks
  // as the observer climbs past the tops of the thorn trees.
  vec3 fromAbove(vec3 earth,vec2 p,vec2 broad,vec2 flock,float cover,float fresh){
    float lookingDown=-airPath.y;
    #ifdef MARA_RIVER_GRASS
      float mixIn=smoothstep(8.,44.,lookingDown)*smoothstep(.038,.145,lookingDown/max(1.,length(airPath)));
    #else
      float mixIn=smoothstep(7.,22.,lookingDown)*smoothstep(.038,.145,lookingDown/max(1.,length(airPath)));
    #endif
    float middle=length(airPath.xz);
    float field=smoothstep(36.,161.,middle)*(1.-smoothstep(524.,784.,middle));
    earth=grassBanks(earth,p,broad,flock,field*(1.-.79*mixIn),fresh,cover);
    if(mixIn<.001)return earth;
    vec3 small=fieldTexture(dryStems,p*.0841+flock*.071);
    vec3 tall=fieldTexture(dryStems,mat2(.783,.622,-.622,.783)*p*.0326+broad*.134);
    vec3 stems=mix(small,tall,clamp(.257+.68*flock.g,.056,.691));
    float fibre=clamp(.64*stems.r+.36*stems.g,.061,.814);
    vec3 colour=mix(stems,vec3(fibre)*vec3(1.15,.721,.31),.34);
    colour*=vec3(1.492,1.521,1.645);
    colour*=mix(vec3(1.),vec3(.53,1.014,.764),fresh);
    float trampled=smoothstep(.026,.356,.69*broad.g-.75*flock.x+.69*flock.y);
    vec3 layer=mix(earth,colour,.67*(1.-.87*cover)*(.98-.63*trampled));
    layer*=max(.36,1.+.34*broad.x+.23*flock.g+.546*(fibre-.25));
    // Low backlight catches the seed heads. This still enters the
    // albedo before lighting and shadow evaluation.
    float grazing=pow(max(.0,dot(normalize(airPath),lowSunDir)),2.);
    float lowLight=morningPart()*(1.-.88*fresh)*(1.-.76*cover);
    float openGrass=smoothstep(-.367,.273,broad.x+.4*broad.y+.48*flock.y);
    layer*=mix(vec3(1.),vec3(1.32,1.032,.783)+grazing*vec3(.25,.187,.058),lowLight);
    layer*=1.+lowLight*(openGrass-.32)*.329;
    #ifdef MARA_RIVER_GRASS
      layer*=mix(vec3(1.),vec3(.73,.96,.81),.45+.47*openGrass);
    #endif
    return mix(earth,layer,mixIn);
  }
`;
export function groundFinish(shader,soil,{oats,pasture}){
  shader.uniforms.soilGrain={value:groundGrain(soil,pasture)};
  shader.uniforms.dryStems={value:oats};
  const normal=ShaderChunk.normal_fragment_maps
    .replaceAll('texture2D( normalMap, vNormalMapUv ).xyz','fieldTexture(normalMap,vNormalMapUv)')
    .replace('mapN.xy *= normalScale;',`mapN.xy *= normalScale*(1.-.61*smoothstep(26.,142.,length(vViewPosition)));`);
  shader.fragmentShader=sampling+shader.fragmentShader.replace('#include <normal_fragment_maps>',normal);
}
