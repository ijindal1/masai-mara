import * as T from 'three';

// Check a handful of sightlines against the surfaces the visitor actually
// saw. The GPU answers a yes/no question per landmark. Consume it only
// on a later frame when the query is ready, without a pixel readback.
// Small offsets let an animal show through grass without "seeing" through a hill.
export function sightProof(renderer,depth,clip){
  const slots=14;
  const gl=renderer.getContext();
  const output=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const aims=Array.from({length:slots},()=>new T.Vector4());
  const pass=new T.Scene(),view=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const uniforms={surface:{value:depth},clip,aims:{value:aims},ratio:{value:1}};
  const mat=new T.ShaderMaterial({
    uniforms,depthWrite:false,depthTest:false,
    vertexShader:`
      varying vec4 targetPoint;
      uniform vec4 aims[${slots}];
      void main(){
        targetPoint=aims[int(modelMatrix[3].x)];
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader:`
      uniform highp sampler2D surface;
      uniform vec2 clip;
      varying vec4 targetPoint;
      uniform float ratio;
      void main(){
        vec4 point=targetPoint;
        vec2 stepSize=vec2(1./ratio,1.)*point.w;
        float hit=0.;
        for(int j=0;j<9;j++){
          vec2 xy=point.xy+vec2(float(j%3)-1.,float(j/3)-1.)*stepSize;
          float d=clip.x/max(.0000001,clip.y-texture2D(surface,xy).r);
          // The target is normally inside a shoulder or the middle of
          // a head. Allow for the thickness of the animal itself.
          hit+=step(point.z,d);
        }
        if(hit<1.5)discard;
        gl_FragColor=vec4(1.);
      }`
  });
  const history=new WeakMap(),plane=new T.PlaneGeometry(2,2);
  // One plane per query shares a single material and a single 1 px target.
  // Its translation selects the corresponding sightline in the vertex pass.
  const planes=aims.map((_,i)=>{
    const surface=new T.Mesh(plane,mat);
    surface.frustumCulled=false;surface.position.x=i;
    surface.onBeforeRender=()=>gl.beginQuery(gl.ANY_SAMPLES_PASSED,surface.query);
    surface.onAfterRender=()=>gl.endQuery(gl.ANY_SAMPLES_PASSED);
    pass.add(surface);
    return surface;
  });
  // The first usable sightline is several seconds into the drive. Queue
  // this tiny shader before the vehicle starts to avoid blocking mid-turn.
  let cold=true;
  let pending=null,at=-1;
  const origin=new T.Vector3();
  function settle(){
    if(!pending)return;
    // The driver can complete different queries on different frames.
    let outstanding=0;
    for(let i=0;i<pending.length;i++){
      const mark=pending[i];
      if(!mark)continue;
      const {query}=planes[i];
      if(!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)){outstanding++;continue}
      const clear=!!gl.getQueryParameter(query,gl.QUERY_RESULT);
      history.set(mark.object,{id:mark.id,d:mark.d,time:at,clear});
      pending[i]=null;
    }
    if(!outstanding)pending=null;
  }
  renderer.domElement.addEventListener('webglcontextrestored',()=>{
    for(const plane of planes)plane.query=null;
    pending=null;at=-1;
  });
  const test=(items,eye,time)=>{
    settle();
    if(pending||!items.length||time>=at&&time-at<.09)return;
    const batch=[];
    for(const p of items){
      if(batch.length===slots)break;
      if(Math.abs(p.x)>1||Math.abs(p.y)>1)continue;
      const d=-origin.setFromMatrixPosition(p.object.matrixWorld).applyMatrix4(eye.matrixWorldInverse).z;
      if(d<.35)continue;
      const half=p.species==='Elephant'?2.28:p.species==='Hippo'?1.93:p.species==='Crocodile'?1.64:p.species==='Cattle egret'?.134:1.35;
      aims[batch.length].set(.5+p.x*.5,.5+p.y*.5,d-half,Math.min(.033,.091*eye.projectionMatrix.elements[5]/d));
      batch.push({object:p.object,id:p.animal?.id,d});
    }
    if(!batch.length)return;
    for(let i=0;i<slots;i++){
      const p=planes[i];
      p.visible=i<batch.length;
      if(p.visible)p.query??=gl.createQuery();
      if(p.visible&&!p.query)return;
    }
    at=time;pending=batch;
    uniforms.ratio.value=eye.aspect;
    const target=renderer.getRenderTarget();
    renderer.setRenderTarget(output);
    try{renderer.render(pass,view)}
    finally{renderer.setRenderTarget(target)}
  };
  const sight=(items,eye,time)=>{
    test(items,eye,time);
    for(const p of items){
      const result=history.get(p.object);
      p.obscured=!!(result&&!result.clear&&result.id===p.animal?.id&&time>=result.time&&time-result.time<(p.animal?.activity==='flying'?.117:.56)&&
        Math.abs(result.d-p.distance)<Math.max(2.8,p.distance*.12));
    }
  };
  sight.prepare=()=>{
    if(!cold)return;
    // Use the resolved depth texture only after its first render. A first
    // draw also prepares driver-side bindings that compile() defers.
    const previous=renderer.getRenderTarget();
    const sample=new T.Scene();
    sample.add(new T.Mesh(plane,mat));
    renderer.setRenderTarget(output);
    try{renderer.render(sample,view);cold=false}
    finally{renderer.setRenderTarget(previous)}
  };
  return sight;
}
