import * as T from 'three';
import {sightProof} from './occlusion.js';
import {chosenForFocus} from './sightings.js';
import {listeningTo} from './expression.js';
import {woodFireNoise,woodFire} from './wood-fire.js';

// Contact shade within arm's reach of a surface. Sample the same depth
// buffer as the visitor, so the moving people and small objects participate
// without a second geometry pass. The far sky has no depth and stays clear.
export function campCamera(renderer,small){
  if(!renderer.extensions.has('EXT_color_buffer_float'))return null;
  const depth=new T.DepthTexture(1,1,T.UnsignedIntType);
  const target=new T.WebGLRenderTarget(1,1,{
    depthTexture:depth,type:T.HalfFloatType,samples:small?2:4,
    minFilter:T.LinearFilter,magFilter:T.LinearFilter
  });
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  // Average log luminance across the view in a one-pixel GPU pass.
  // Alternate buffers so adaptation doesn't require a readback to the CPU.
  const meters=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:T.HalfFloatType}));
  const measure=new T.Scene();
  const clip={value:new T.Vector2()};
  const meter={image:{value:target.texture},surface:{value:depth},history:{value:meters[1].texture},
    delta:{value:0},subject:{value:new T.Vector3()},range:clip};
  const plane=new T.PlaneGeometry(2,2);
  measure.add(new T.Mesh(plane,new T.ShaderMaterial({
    uniforms:meter,depthTest:false,depthWrite:false,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      uniform sampler2D image,history,surface;
      uniform vec2 range;
      uniform vec3 subject;
      uniform float delta;
      float powerAt(vec2 uv){
        return clamp((range.y-texture2D(surface,uv).r)/range.x,.00014,2.);
      }
      // A centre-weighted group of AF points. Work in reciprocal metres,
      // the unit in which focal adjustments and lens blur are additive.
      float focus(){
        float nearPower=0.,farPower=3.,sum=0.;
        for(int j=0;j<9;j++){
          vec2 coord=vec2(.5)+.026*vec2(float(j%3)-1.,float(j/3)-1.);
          float p=powerAt(coord);
          nearPower=max(p,nearPower);farPower=min(p,farPower);
          sum+=p;
        }
        float mean=(sum-nearPower-farPower)/7.;
        if(subject.z>.0){
          float actual=powerAt(subject.xy);
          // A tree between the subject and lens takes focus.
          if(actual<1.22*subject.z)return subject.z;
        }
        return mean;
      }
      void main(){
        float light=0.,total=0.;
        for(int i=0;i<12;i++)for(int j=0;j<8;j++){
          vec2 p=(vec2(float(i),float(j))+.5)/vec2(12.,8.);
          p.x+=.018*sin(78.3*p.y);
          float weight=1.2-2.*dot(p-.5,p-.5);
          vec3 c=texture2D(image,p).rgb;
          light+=weight*log2(clamp(dot(c,vec3(.21,.72,.07)),.03,1.4));
          total+=weight;
        }
        float desired=clamp((log2(.23)-light/total)*.34,-.23,.58);
        vec2 previous=texture2D(history,vec2(.5)).xy;
        float speed=desired<previous.x?4.8:1.75;
        float ev=delta<0.?desired:mix(previous.x,desired,1.-exp(-speed*delta));
        float pull=focus();
        float sharp=delta<0.?pull:mix(previous.y,pull,1.-exp(-9.4*delta));
        gl_FragColor=vec4(ev,sharp,0.,1.);
      }`
  })));
  let next=0,lastTime,lastSpeaker;
  const forward=new T.Vector3();
  const size=new T.Vector2(),uniforms={
    swirls:{value:woodFireNoise()},hearth:{value:new T.Vector4(0,0,0,0)},
    adaptation:{value:meters[0].texture},frame:{value:target.texture},surface:{value:depth},pixel:{value:new T.Vector2()},
    axes:{value:new T.Matrix3()},origin:{value:new T.Vector3()},movement:{value:new T.Vector3()},
    airTime:{value:0},veld:{value:0},lens:{value:1},night:{value:0},range:clip,aperture:{value:0},
    riverSun:{value:new T.Vector3()}
  };
  const film=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 st;
      void main(){ st=uv; gl_Position=vec4(position.xy,0.,1.); }
    `,
    fragmentShader:`
      varying vec2 st;
      uniform sampler2D frame,surface,adaptation;
      uniform float night,lens,veld,airTime,aperture;
      uniform mat3 axes;
      uniform vec3 origin,movement,riverSun;
      uniform vec2 pixel,range;
      ${woodFire(small)}
      float metres(vec2 p){
        float d=texture2D(surface,p).r;
        return range.x/(range.y-d);
      }
      float obstruction(float front,float radius,vec2 offset){
        float delta=front-metres(st+offset);
        return clamp(delta/radius,-1.,1.)*(1.-smoothstep(.12,.61,abs(delta)));
      }
      float occlusion(float front){
        if(front>28.)return 0.;
        float amount=0.;
        // Opposed pairs reject gradients on a sloping, unoccluded plane.
        vec2 v=vec2(.906,.423);
        for(int i=0;i<8;i++){
          float t=(float(i)+.55)/8.;
          float stepSize=clamp(lens*(.009+.23*t*t)/front,1.35,43.);
          float radius=stepSize*front/lens;
          vec2 delta=pixel*v*stepSize;
          float s=obstruction(front,radius,delta)+obstruction(front,radius,-delta);
          amount+=max(0.,s-.095);
          v=mat2(.362,.932,-.932,.362)*v;
        }
        return min(.54,.109*amount)*(1.-smoothstep(14.,28.,front));
      }
      // World-anchored patches of sun, drifting a metre a second.
      // Use the same light field on the road, animals and vegetation.
      float noiseAt(vec2 p){
        vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        h+=dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);
      }
      float cloudNoise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(noiseAt(i),noiseAt(i+vec2(1.,0.)),f.x),
                   mix(noiseAt(i+vec2(0.,1.)),noiseAt(i+1.),f.x),f.y);
      }
      vec3 exposed(vec3 c,float depth,vec3 ray){
        if(depth<3.2||depth>64.||dot(movement,movement)<.000001)return c;
        // Integrate the translation of this surface through a short exposure.
        // Keep the glass, mirror and nearby occluding edges crisp.
        vec2 shift=(movement.xy+ray.xy*movement.z)*lens/depth;
        shift*=smoothstep(3.2,5.5,depth)*min(1.,8./max(.01,length(shift)));
        if(dot(shift,shift)<.6)return c;
        float total=1.;
        for(int j=-2;j<=2;j++){
          if(j==0)continue;
          vec2 uv=st+shift*pixel*.208*float(j);
          float k=1.-smoothstep(.036,.19,abs(metres(uv)-depth)/depth);
          c+=texture2D(frame,uv).rgb*k;
          total+=k;
        }
        return c/total;
      }
      vec3 defocus(vec3 c,float depth){
        if(aperture<.1)return c;
        float sharp=texture2D(adaptation,vec2(.5)).g;
        float focusShift=1./depth-sharp;
        float focusError=abs(focusShift);
        float radius=min(${small?'5.4':'8.4'},focusError*aperture);
        if(radius<.61)return c;
        // Gather on a disc, rejecting samples which would carry a
        // foreground silhouette onto an out-of-focus background.
        const int n=${small?9:18};
        vec2 dir=vec2(.964,.266);
        // A narrow stem very close to the lens only covers a fraction
        // of the aperture. Most paths reaching its projected centre come
        // from the subject behind it. Give them their full contribution.
        float nearSide=smoothstep(1.1,4.3,focusShift*aperture);
        float weight=mix(1.,.143,nearSide);
        vec3 sum=c*weight;
        for(int j=0;j<n;j++){
          vec2 q=st+pixel*dir*(radius*sqrt((float(j)+.45)/float(n)));
          float neighbor=1./metres(q);
          float leak=smoothstep(.067,.23,neighbor*depth-1.);
          float w=(1.-leak)*mix(.18+.82*smoothstep(.04,.74,abs(neighbor-sharp)/focusError),1.,nearSide);
          sum+=texture2D(frame,q).rgb*w;
          weight+=w;
          dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
        }
        return mix(c,sum/weight,smoothstep(.61,1.56,radius));
      }
      void main(){
        float front=metres(st);
        vec3 ray=vec3((st-.5)/(pixel*lens),-1.);
        vec3 c=defocus(texture2D(frame,st).rgb,front);
        if(veld>.002){
          vec3 before=c;
          c=exposed(c,front,ray);
          // Air between the lens and each surface turns warm up close
          // and slightly blue out past the dusty foreground.
          if(front<1550.){
            vec3 pos=origin+axes*ray*front;
            vec2 q=(pos.xz+vec2(-1.07,.38)*airTime)*vec2(.010,.016);
            float cover=.73*cloudNoise(q)+.27*cloudNoise(q*3.1+7.7);
            float shade=smoothstep(.37,.84,cover)*(1.-smoothstep(560.,1520.,front));
            c*=mix(vec3(1.06,1.04,1.02),vec3(.735,.791,.864),shade*.83);
            float veil=.014*smoothstep(38.,165.,front)+.063*smoothstep(160.,810.,front);
            vec3 air=mix(vec3(.58,.46,.32),vec3(.41,.51,.64),smoothstep(83.,470.,front));
            c=mix(c,air,veil*(1.-smoothstep(970.,1550.,front)));
          }
          c=mix(before,c,veld);
        }
        // Reduce the radius in a wide outdoor view. Distant grass and
        // hair have little coverage in a single depth sample and would
        // otherwise leave isolated occlusion dots on the ground behind.
        float longer=smoothstep(1.62,5.5,lens*pixel.y);
        float edge=length(fwidth(front));
        float farAO=1.-smoothstep(2.5,6.64,front);
        float support=mix(1.,farAO,veld*(1.-longer));
        float detail=1.-.894*smoothstep(.007,.21,edge);
        float ao=support<.003?0.:occlusion(front)*support*detail;
        // Keep fine texture on sunlit surfaces without sharpening depth
        // edges (grass, hair, silhouettes) or amplifying defocused areas.
        if(front>2.2&&front<350.){
          vec2 tap=pixel*.438;
          vec3 l=texture2D(frame,st-tap).rgb;
          vec3 r=texture2D(frame,st+tap).rgb;
          vec3 a=texture2D(frame,st+vec2(tap.x,-tap.y)).rgb;
          vec3 b=texture2D(frame,st+vec2(-tap.x,tap.y)).rgb;
          vec3 centre=texture2D(frame,st).rgb;
          vec3 mean=(l+r+a+b)*.25;
          float spread=length(abs(l-r)+abs(a-b));
          float w=smoothstep(2.2,5.,front)*(1.-smoothstep(120.,350.,front));
          w*=mix(.096,.363,1.-detail)*(.77+.23*smoothstep(.03,.35,spread));
          float inFocus=1.-smoothstep(.65,1.6,abs(1./front-texture2D(adaptation,vec2(.5)).g)*aperture);
          float textureGain=.22*detail*veld*inFocus*(1.-smoothstep(45.,145.,front));
          c+=clamp(mean-centre,-.065,.065)*(w*(1.-.96*longer)*(1.-.75*veld)-textureGain);
        }
        c*=1.-ao*vec3(.94,1.,1.03);
        // Subtle highlight bleed from practical lamps and bright openings.
        vec3 bloom=vec3(0.);
        vec2 v=vec2(.866,.5);
        for(int i=0;i<6;i++){
          vec2 p=st+pixel*v*(2.5+float(i)*1.72);
          vec3 bright=texture2D(frame,p).rgb;
          bloom+=clamp(bright-.76,0.,2.);
          v=mat2(-.737,.676,-.676,-.737)*v;
        }
        c+=bloom*(.004+.022*night);
        if(hearth.w>.01)c=inFlames(c,origin-hearth.xyz,axes*ray,front);
        float luma=dot(c,vec3(.2126,.7152,.0722));
        float chroma=.923+.025*night;
        chroma=mix(chroma,mix(.939,.976,smoothstep(480.,1530.,front)),veld);
        c=mix(vec3(luma),c,chroma);
        // Lift the indirect blue in open shade and hold texture in dust.
        if(veld>.002){
          float shadow=1.-smoothstep(.018,.34,luma);
          c+=vec3(.003,.0036,.004)*shadow*veld;
          c*=mix(vec3(1.),vec3(1.023,1.006,.965),veld*smoothstep(0.,.55,luma));
        }
        // As the glasses fill with a shaded subject, hold detail in its
        // face while keeping the distant sky below the highlight rolloff.
        float glass=smoothstep(1.43,3.65,lens*pixel.y)*veld;
        float lift=1.-smoothstep(.048,.34,luma);
        float shade=1.-smoothstep(.024,.157,luma);
        c*=1.+glass*lift*(.316+.358*shade);
        float ev=texture2D(adaptation,vec2(.5)).r;
        // At high magnification the observer has cut out both the dash
        // and the lamps. Open the exposure for the moonlit subject. This
        // acts only in the lens, without ever putting light on the animal.
        float boost=smoothstep(1.36,3.82,lens*pixel.y)*night;
        float darks=1.-smoothstep(.032,.217,luma);
        c*=exp2(ev*mix(1.,.37,night)+boost*(.62+.93*darks));
        c+=night*vec3(.0021,.0025,.0031)*darks*(1.+boost*.7);
        c=mix(c,vec3(dot(c,vec3(.213,.715,.072))),.24*boost);
        c*=mix(vec3(1.108,1.102,1.091),vec3(1.085),night);
        // Mild toe and long highlight shoulder for the open plain.
        // Preserve the practical lamps' colour in the tent after dark.
        float strength=smoothstep(.04,.956,veld);
        vec3 emulsion=pow(max(c,vec3(0.)),vec3(1.116,1.103,1.093));
        float airDistance=smoothstep(39.,178.,front);
        emulsion*=mix(vec3(1.071,1.087,1.079),vec3(1.015,1.026,1.073),airDistance);
        emulsion+=vec3(.0028,.0033,.0039);
        c=mix(c,emulsion,strength*.88);
        if(dot(riverSun,riverSun)>.5){
          // Haze gathers behind the herd. Only a lens pointed into the
          // light catches the glint of wet coats and backlit droplets.
          float intoSun=max(0.,dot(normalize(axes*ray),riverSun));
          float scatter=pow(intoSun,6.);
          float farBank=smoothstep(19.,150.,front);
          c+=vec3(.064,.034,.012)*farBank*(.54+scatter*2.6);
          c+=bloom*vec3(.022,.015,.009)*(1.+scatter);
          c+=vec3(.19,.10,.038)*pow(intoSun,26.);
          c=mix(c,c*vec3(.90,.98,1.08),.83*(1.-smoothstep(.0,.17,luma)));
        }
        vec2 q=st*2.-1.;
        c*=1.-(.065-.039*veld)*dot(q,q);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
        gl_FragColor.rgb+=(grain-.5)*(.011+.026*boost*darks);
      }
    `
  });
  scene.add(new T.Mesh(plane,film));
  const focalPoint=new T.Vector3();
  const sight=sightProof(renderer,depth,clip);
  const render=(world,eye,night,veld=0,t=0,shutter=0,subjects,fire,featured,refocus=false,riverSun=null)=>{
    if(riverSun)uniforms.riverSun.value.copy(riverSun);
    else uniforms.riverSun.value.setScalar(0);
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x,size.y);
    uniforms.pixel.value.set(1/size.x,1/size.y);
    const magnification=eye.projectionMatrix.elements[5];
    uniforms.lens.value=size.y*.5*magnification;
    // Thin lens, 24 mm image height. Strong only at telephoto lengths.
    const f=.012*magnification;
    // A radio encounter already tells the AF system which animals
    // to track. Keep more depth for a pair than for a single face.
    const fstop=featured?.length?(featured.length===1?2.65:3.55):3.4;
    uniforms.aperture.value=size.y*f*f/(2*.024*fstop)*T.MathUtils.smoothstep(magnification,2.1,4.65);
    uniforms.range.value.set(eye.near*eye.far/(eye.far-eye.near),eye.far/(eye.far-eye.near));
    uniforms.night.value=night;uniforms.veld.value=veld;
    const pit=uniforms.hearth.value;
    pit.w=0;
    if(fire&&fire.heat>.01&&fire.circle.parent.visible){
      fire.circle.getWorldPosition(focalPoint);
      pit.set(focalPoint.x,focalPoint.y,focalPoint.z,fire.heat);
    }
    if(veld||pit.w>.01){
      eye.updateWorldMatrix(true,false);
      uniforms.origin.value.setFromMatrixPosition(eye.matrixWorld);
      uniforms.axes.value.setFromMatrix4(eye.matrixWorld);
      uniforms.airTime.value=t;
      forward.set(0,0,-1).transformDirection(eye.parent.matrixWorld);
      uniforms.movement.value.copy(forward).transformDirection(eye.matrixWorldInverse).multiplyScalar(shutter);
    }
    renderer.setRenderTarget(target);
    renderer.render(world,eye);
    const {triangles,calls}=renderer.info.render;
    const focus=meter.subject.value;
    focus.set(0,0,0);
    const desk=eye.userData.reception;
    if(desk){
      // Open up under the lodge roof, then stop down to keep the
      // guest's fingertips, ring and the end of the key legible.
      focalPoint.copy(desk.local).applyMatrix4(eye.parent.matrixWorld).applyMatrix4(eye.matrixWorldInverse);
      const d=-focalPoint.z;
      const x=.5+.5*focalPoint.x*magnification/(eye.aspect*d),y=.5+.5*focalPoint.y*magnification/d;
      if(d>.35&&x>.08&&x<.92&&y>.07&&y<.93){
        focus.set(x,y,1/d);
        uniforms.aperture.value=size.y*desk.weight*(.0162-.0113*desk.lean);
      }
    }
    const speaker=document.body.dataset.talking&&listeningTo();
    if(speaker){
      // A short focus pull toward eye level keeps the person in front of
      // you sharp even if a road or a shop occupies the centre of frame.
      focalPoint.set(0,.046,.071).applyMatrix4(speaker.matrixWorld).applyMatrix4(eye.matrixWorldInverse);
      const d=-focalPoint.z;
      const x=.5+.5*focalPoint.x*magnification/(eye.aspect*d),y=.5+.5*focalPoint.y*magnification/d;
      if(d>.51&&d<7.8&&x>.015&&x<.985&&y>.025&&y<.975){
        focus.set(x,y,1/d);
        uniforms.aperture.value=Math.min(size.y*.018,size.y*f*f/(2*.024*2.12));
      }
    }
    // The cut to the market can land on the same simulation tick as
    // the distant road. Start at Sian's eyes on that first frame, even
    // if time is paused, then resume the regular continuous focus pull.
    if(speaker&&speaker!==lastSpeaker&&focus.z&&document.body.dataset.market==='hello')refocus=true;
    lastSpeaker=speaker;
    if(document.body.dataset.lunch==='photo'&&!focus.z){
      // Focus on the seated row instead of the plains that fill most
      // of the centre of a vertical frame. Mask the pull during the walk.
      const k=T.MathUtils.smoothstep(eye.position.z,1792,1794);
      if(k>.01){
        focus.set(.5,.52,1/4.98);
        uniforms.aperture.value=Math.min(size.y*.024,size.y*f*f/(2*.024*1.85))*k;
      }
    }
    if(document.body.dataset.market==='make'||document.body.dataset.market==='finish'){
      // Stop down for tabletop work. Keep both the cord and bowls legible.
      uniforms.aperture.value=Math.min(4.8,uniforms.aperture.value);
    }
    if(!focus.z&&subjects&&uniforms.aperture.value>1){
      let best=.35;
      for(const candidate of subjects){
        const {object,animal}=candidate;
        const feeding=animal?.browse?.reach>.35&&object.name==='poll';
        // A browsing head moves clear of the central focus points. Follow
        // the actual cheek in camera space through the tug and release.
        if(feeding)focalPoint.set(.188,.008,0).applyMatrix4(object.matrixWorld);
        else focalPoint.setFromMatrixPosition(object.matrixWorld);
        focalPoint.applyMatrix4(eye.matrixWorldInverse);
        const d=-focalPoint.z;
        if(d<.45||d>210)continue;
        const r=Math.hypot(focalPoint.x,focalPoint.y)*magnification/d;
        const locked=chosenForFocus(candidate)&&Math.abs(focalPoint.x*magnification)<d*eye.aspect*.94&&Math.abs(focalPoint.y*magnification)<.93*d;
        const framed=featured?.includes(animal?.id)&&Math.abs(focalPoint.x*magnification)<d*eye.aspect*.91&&Math.abs(focalPoint.y*magnification)<.9*d;
        const off=locked?-1+(object.userData.focusPoint?-.43:0)+r*.22:framed?-.71+.11*r:r*(feeding?.52:1);
        if(off>=best)continue;
        best=off;
        focus.set(.5+.5*focalPoint.x*magnification/(eye.aspect*d),.5+.5*focalPoint.y*magnification/d,1/d);
      }
    }
    if(lastTime===undefined)sight.prepare();
    // The camera can move around a frozen river. A meter on the wildlife
    // clock would hold the previous shot's focus throughout the crane move.
    meter.delta.value=refocus||lastTime===undefined||t<lastTime||t-lastTime>.5?-1:t-lastTime;
    lastTime=t;
    meter.history.value=meters[1-next].texture;
    renderer.setRenderTarget(meters[next]);
    renderer.render(measure,camera);
    uniforms.adaptation.value=meters[next].texture;
    next=1-next;
    renderer.setRenderTarget(null);
    renderer.render(scene,camera);
    return {triangles,calls};
  };
  // WebGL can discard the front buffer after presentation. Keep the actual
  // view at shutter time by presenting the same scene texture and exposure.
  // No extra world pass or GPU readback during ordinary play.
  render.smooth=(enabled,reduced=false)=>{
    const samples=enabled?0:(small||reduced?2:4);
    if(samples===target.samples)return;
    target.samples=samples;
    target.dispose();
  };
  render.present=()=>{
    renderer.getDrawingBufferSize(size);
    if(lastTime===undefined||size.x!==target.width||size.y!==target.height)return false;
    renderer.setRenderTarget(null);
    renderer.render(scene,camera);
    return true;
  };
  // Compile against the same linear target used by the lens. Link the
  // programs while CPU work on the trees and herds can still overlap.
  render.prepare=(world,eye,lighting)=>{
    const previous=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(target);
      renderer.compile(world,eye,lighting);
      renderer.getContext().flush();
    }finally{renderer.setRenderTarget(previous)}
  };
  render.sight=sight;
  return render;
}
