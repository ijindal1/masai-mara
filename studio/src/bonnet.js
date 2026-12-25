import * as T from 'three';

// Looking at the landscape through the bonnet's pressed steel skin. A
// mirrored eye sees the overhead canopy, the beam under the arch and sky
// through the gap. The local surface normal perturbs each reflected ray.
// The paint is imperfect. Prefilter this much smaller view at two scales.
export function bonnetProbe(scene,renderer,jeep,small){
  const view=new T.PerspectiveCamera(59,1.82,.46,1750);
  const target=new T.WebGLRenderTarget(small?156:320,small?88:176,{
    minFilter:T.LinearMipMapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true,
    type:!small&&renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
  });
  const transform=new T.Matrix4(),angle=new T.Quaternion().setFromEuler(new T.Euler(.351,0,0,'YXZ'));
  const stamp=new T.Vector3(0,1e6,0),check=new T.Vector3();
  const weather=new T.Vector3(),uniforms={
    polishedView:{value:target.texture},toPaint:{value:transform},paintWeather:{value:weather}
  };
  let time=-10,oldNight=0,oldRain=0,oldLight=0;
  function refresh(camera,t,night=0,rain=0,warm=0){
    weather.x=night;weather.y=rain;
    if(camera.position.z<-.914)return;
    // Only draw the additional view when the sheet metal is in frame.
    check.set(0,1.29,-1.913).applyMatrix4(jeep.matrixWorld).project(camera);
    if(check.z>1||check.z<0||Math.abs(check.x)>2.43||Math.abs(check.y)>1.54)return;
    view.position.set(camera.position.x,2.633-camera.position.y,camera.position.z).applyMatrix4(jeep.matrixWorld);
    const moved=stamp.distanceToSquared(view.position);
    const changed=Math.abs(night-oldNight)+Math.abs(oldRain-rain)+Math.abs(oldLight-warm);
    if(moved<3&&changed<.08&&t-time<(moved>.009?small?.218:.106:small?.72:.38))return;
    stamp.copy(view.position);time=t;oldNight=night;oldRain=rain;oldLight=warm;
    view.quaternion.copy(jeep.quaternion).multiply(angle);
    view.updateMatrixWorld();
    transform.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse);
    const active=renderer.getRenderTarget(),shadow=renderer.shadowMap.autoUpdate;
    const visible=jeep.visible;
    try{
      jeep.visible=false;renderer.shadowMap.autoUpdate=false;
      renderer.setRenderTarget(target);renderer.render(scene,view);
      weather.z=1;
      return true;
    }finally{
      renderer.setRenderTarget(active);renderer.shadowMap.autoUpdate=shadow;
      jeep.visible=visible;
    }
  }
  return {uniforms,refresh};
}

export const coatLight=`
  float wetCoat=paintWeather.y;
  float darkCoat=paintWeather.x;
  vec3 hazeReflection=mix(vec3(.27,.3,.34),vec3(.081,.105,.176),smoothstep(.0,.96,dir.y));
  cloudsReflected=mix(cloudsReflected,hazeReflection*(.73+.64*cloudsReflected.r),wetCoat);
  vec3 midnightView=mix(vec3(.014,.031,.079),vec3(.0014,.003,.013),smoothstep(.0,.47,dir.y));
  cloudsReflected=mix(cloudsReflected,midnightView,darkCoat);
  vec4 localRay=toPaint*vec4(dir,0.);
  vec2 metalUv=.5+.5*localRay.xy/max(.001,localRay.w);
  vec2 nearEdge=min(metalUv,1.-metalUv);
  float localWeight=paintWeather.z*smoothstep(.006,.162,min(nearEdge.x,nearEdge.y))*step(.01,localRay.w);
  float polish=1.136+soil*.815-wetCoat*.43;
  vec3 localSky=textureLod(polishedView,metalUv,polish).rgb;
  vec3 softSky=textureLod(polishedView,metalUv,polish+1.65).rgb;
  cloudsReflected=mix(cloudsReflected,mix(localSky,softSky,.33),localWeight);
  float coat=(.141+.608*grazing+.09*wetCoat)*(1.-(.563-.276*wetCoat)*soil)*smoothstep(.004,.106,dir.y);
  outgoingLight=mix(outgoingLight,cloudsReflected*(1.26-.38*darkCoat),coat);
`;
