// Small lamps inside the occupied guest tents. Project the spill onto
// the canvas itself, so it is still visible through trees from far away.
// The actual room the visitor sleeps in has its own light rig.
export function eveningCanvas(materials) {
  const light={value:0},cloth=materials.cloth.clone();
  cloth.customProgramCacheKey=()=>'throughLinen';
  cloth.onBeforeCompile=program=>{
    program.uniforms.lampHour=light;
    program.vertexShader='varying vec3 canvasPoint;\n'+program.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\ncanvasPoint=position;');
    program.fragmentShader='varying vec3 canvasPoint; uniform float lampHour;\n'+program.fragmentShader.replace(
      '#include <opaque_fragment>',`
        vec3 offset=canvasPoint-vec3(-.85,1.86,2.74);
        vec3 reading=canvasPoint-vec3(2.53,1.69,.12);
        float shine=1.35/(.61+dot(offset,offset))+1.91/(.79+dot(reading,reading));
        float fly=1.-.71*smoothstep(3.27,3.91,canvasPoint.y);
        float through=1.-.72*smoothstep(3.79,3.94,canvasPoint.z);
        outgoingLight+=lampHour*fly*through*shine*diffuseColor.rgb*vec3(1.55,.738,.252);
        #include <opaque_fragment>
      `);
  };
  return {material:{...materials,cloth},light};
}
