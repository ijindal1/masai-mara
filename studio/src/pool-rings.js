// The reflection, swells and pressure rings share a single water surface.
// Local coordinates stay in metres around each animal. When a hippo dives
// the contact shadows disappear before the last rings have spread away.
import {Vector4} from 'three';
const count=7,waders=6,impulses=12;
export function poolRings(){
  const centres=Array.from({length:count},()=>new Vector4());
  const motion=Array.from({length:count},()=>new Vector4());
  const breath=new Float32Array(count);
  const used={value:0},bodyCount={value:0},wakeCount={value:0};
  const bodies=Array.from({length:waders},()=>new Vector4());
  const toes=Array.from({length:4*waders},()=>new Vector4());
  const traces=Array.from({length:impulses},()=>new Vector4());
  return {uniforms:{podPoses:{value:centres},podPace:{value:motion},podBreath:{value:breath},podCount:used,
      wadeBodies:{value:bodies},wadeToes:{value:toes},wadeCount:bodyCount,impactSites:{value:traces},impactCount:wakeCount},
    begin(){used.value=bodyCount.value=wakeCount.value=0},
    ankles(a,time){
      if(bodyCount.value===waders)return;
      const i=bodyCount.value++;
      bodies[i].set(a.x,a.z,a.size,time%500+a.phase);
      return (k,x,z,wet,motion)=>toes[4*i+k].set(x,z,wet,motion);
    },
    impulse(x,z,age,force){
      if(wakeCount.value<impulses)traces[wakeCount.value++].set(x,z,age,force);
    },
    add(a,angle,time,dip){
      if(used.value===count)return;
      const i=used.value++,k=1/a.size;
      breath[i]=a.blow??-5;
      centres[i].set(a.x,a.z,Math.cos(angle)*k,-Math.sin(angle)*k);
      motion[i].set(time%500+a.phase,dip,a.stride,a.dive||a.submerge||0);
    }};
}
export const ringUniforms=`
  uniform vec4 podPoses[${count}],podPace[${count}];
  uniform float podBreath[${count}];
  uniform int podCount,wadeCount,impactCount;
  uniform vec4 wadeBodies[${waders}],wadeToes[${4*waders}],impactSites[${impulses}];
`;
export const ringSurface=`
  float waterShade=0.,rimFoam=0.,contact=0.,wakeLight=0.;
  vec2 wake=vec2(0.);
  for(int j=0;j<${count};j++){
    if(j>=podCount)break;
    vec4 bodyPose=podPoses[j],cycle=podPace[j];
    vec2 d=p-bodyPose.xy;
    vec2 u=bodyPose.zw,v=vec2(-u.y,u.x);
    vec2 local=vec2(dot(u,d),dot(v,d));
    if(dot(local,local)>30.)continue;
    bool croc=cycle.y<.55;
    float depth=croc?1.-smoothstep(.04,.18,cycle.w):1.-smoothstep(.09,.531,cycle.w);
    float t=cycle.x;
    float width=clamp(1.-1.64*(cycle.y-1.143),.22,1.1);
    vec2 back=vec2((local.x+.164)*.505,local.y);
    vec2 head=vec2((local.x-1.073)*.79,local.y);
    vec2 nostril=vec2((local.x-1.81)*.79,local.y);
    float cloak=length(back)-.568*width;
    float eyeRim=length(head)-.359*width;
    float nose=length(nostril)-.277*width;
    if(croc){
      back=vec2(.303*(local.x+.11),local.y);
      head=vec2(.54*(local.x-.929),local.y);
      nostril=vec2(.463*(local.x-1.36),local.y);
      cloak=length(back)-.235;
      eyeRim=length(head)-.154;
      nose=length(nostril)-.093;
    }
    float nearLine=min(min(eyeRim,cloak),nose);
    float lineNoise=.026*wind.y+.029*tiny.x+.019*flow.x;
    float r=nearLine+lineNoise;
    float meniscus=1.-smoothstep(-.022,.123,r);
    waterShade=max(waterShade,depth*(.327*meniscus+.49*(1.-smoothstep(-.109,.453,r))));
    contact=max(contact,depth*(1.-smoothstep(-.14,1.13,r)));
    vec2 axis=cloak<min(eyeRim,nose)?back*vec2(.505,1.):(eyeRim<nose?head:nostril)*vec2(.79,1.);
    vec2 direction=axis.x*u+axis.y*v;
    direction*=inversesqrt(.00012+dot(direction,direction));
    float ring=r+.021*sin(13.*local.x+6.*local.y-1.67*t);
    float rise=1.-smoothstep(-.086,1.379,ring);
    float churn=sin(24.*ring-7.36*t)+.51*cos(39.4*ring-9.9*t);
    float wave=exp(-.62*max(0.,nose))*(1.-smoothstep(.28,2.75,nose));
    float pulse=sin(nose*16.81-t*4.612+.4*wind.y);
    float puff=pow(max(0.,cos(t*.81-nose*2.23)),5.);
    float fall=clamp(1.-.83*cycle.w,.0,1.);
    float ripple=rise*(.43+.52*cycle.z)*churn+.94*wave*pulse*(.24+.76*puff);
    if(croc){
      // Bow wave starts where the paired nasal bosses split the water,
      // then runs backwards along the jaw into a low, broken V. Avoid
      // animating the line through the snout as the animal swims.
      float x=local.x;
      float y=local.y-.033*sin(.49*t)*smoothstep(.51,1.47,x);
      float aft=1.544-x;
      float trail=max(.0,aft);
      float arc=length(vec2(.92*max(0.,-aft),y));
      float flank=arc-.098-.22*trail/(1.+.12*trail);
      float jostle=.017*wind.y+.012*tiny.x+.026*waves.y+.021*flow.y;
      float release=smoothstep(.036,.86,cycle.w);
      float dx=flank+jostle*(.58+trail)-release*.91;
      float shape=smoothstep(-3.81,-1.,x)*(1.-smoothstep(.005,.45,max(0.,-aft)));
      float live=1.-smoothstep(.12,.91,cycle.w);
      float force=(.31+.69*cycle.z)*live;
      float ridge=exp(-abs(dx)*19.)-.48*exp(-abs(dx-.071)*19.);
      float trace=exp(-abs(dx)*2.6)*sin(26.*dx+1.24*flow.y+.74*sin(x*8.21+t*2.2));
      vec2 push=normalize(u*(.18+max(0.,-aft)*9.)+v*clamp(y*27.,-1.,1.));
      float shimmer=smoothstep(-.18,.55,caps.x+.31*waves.y-.38*wind.y);
      float falloff=shape*force;
      wake+=push*(.292*ridge+.13*trace)*falloff+direction*depth*(.039*ripple+.065*meniscus);
      float broken=1.-smoothstep(.12,.93,abs(y+.041*sin(14.*x-3.*t)));
      float boil=broken*smoothstep(.38,1.91,trail)*falloff;
      wake+=tiny*.196*boil;
      float crest=(.87*max(0.,ridge)+.29*max(0.,trace))*falloff;
      wakeLight=max(wakeLight,crest*(.29+1.28*shimmer)+.46*boil*shimmer);
      rimFoam=max(rimFoam,shimmer*(.29*max(0.,ridge)*falloff+.24*boil));
      waterShade=max(waterShade,.579*max(.0,-trace)*falloff);
    }else{
      wake+=direction*fall*(.103*ripple+.153*meniscus);
      wakeLight=max(wakeLight,.216*max(0.,churn)*rise*fall*(.58+.42*cycle.z));
      // A submerged animal displaces the surface a little ahead of its
      // nose. The patches of air widen, break, then give way to the snout.
      float age=podBreath[j];
      // A bow wave rolls out as the head pushes up. The first
      // crest overtakes the second. Both survive after the snout
      // has settled back down. Use the call clock, including on seek.
      if(age> -1.18&&age<3.08){
        vec2 q=local-vec2(1.613,.0);
        float radial=length(q*vec2(.83,1.));
        float radius=radial+lineNoise+.057*flow.y;
        float t1=age+1.18;
        float lead=radius-(.158+.886*t1);
        float echo=radius-(.046+.599*t1);
        float alive=smoothstep(.0,.39,t1)*(1.-smoothstep(.83,4.26,t1));
        float spread=.088+.053*t1;
        float broad=lead/spread,small=echo/(spread*.69);
        float first=exp(-broad*broad),second=exp(-small*small);
        float waveSlope=(.296*broad*first+.211*small*second)*alive;
        vec2 front=(.689*q.x*u+q.y*v)/(.02+radial);
        wake+=front*waveSlope;
        wakeLight=max(wakeLight,alive*(first+.64*second)*(.102+.116*wind.x));
        waterShade=max(waterShade,.21*alive*max(0.,-.1-3.86*waveSlope));
      }
      if(age> -3.74 && age< -.16){
        float lift=smoothstep(-3.74,-.62,age);
        float rise=smoothstep(-3.74,-2.98,age)*(1.-smoothstep(-.81,-.16,age));
        vec2 b=local-vec2(1.02+.72*lift,.15*sin(4.8*age+t*.06));
        b+=.06*wind+.048*tiny;
        float dist=length(b*vec2(.81,1.));
        float rim=.125+.19*lift+.038*sin(10.6*age);
        float swell=rise*(1.-smoothstep(rim*.28,rim+.24,dist));
        float boil=swell*(.48+.52*lift);
        float ridge=exp(-16.*abs(dist-rim));
        vec2 air=texture2D(currentNoise,.86*b+.09*wind+vec2(.128,-.169)*age).rg-.5;
        float bubbles=smoothstep(.09,.36,1.26*air.x+.71*air.y+.24*tiny.x+.23*wind.y);
        vec2 radial=(u*b.x+v*b.y)/(.046+dist);
        wake+=boil*(.27*radial*ridge+.39*tiny+.17*wind+.48*air);
        wakeLight=max(wakeLight,boil*(.105*ridge+.55*bubbles));
        rimFoam=max(rimFoam,boil*(.13*ridge+.42*bubbles));
        waterShade=max(waterShade,.45*boil*(1.-bubbles));
      }
    }
    float flecks=smoothstep(.12,.568,tiny.x+.56*wind.y-.46*tiny.y);
    rimFoam=max(rimFoam,(croc?.14:.24+.56*cycle.z)*flecks*(.6*meniscus+.28*wave*puff)*depth);
  }
  // A pressure ridge follows each moving pad. The wave after a
  // footfall stays in the pool and expands away from its landing.
  for(int j=0;j<${waders};j++){
    if(j>=wadeCount)break;
    vec4 b=wadeBodies[j];
    vec2 q=p-b.xy;
    if(dot(q,q)>15.)continue;
    float dirt=.026*wind.y+.042*tiny.x+.031*flow.x;
    for(int k=0;k<4;k++){
      vec4 pad=wadeToes[4*j+k];
      vec2 d=p-pad.xy;
      if(pad.z<=.001||dot(d,d)>1.66)continue;
      float radius=length(d);
      float edge=radius-.199*b.z+dirt;
      float foam=1.-smoothstep(.003,.121,abs(edge));
      float w=pad.z*(1.-smoothstep(.035,.96,edge));
      float churn=.051*sin(25.2*edge-6.48*b.w+.87*float(k))*(.31+.69*pad.w);
      wake+=d/(.035+radius)*w*(.142*foam+churn);
      waterShade=max(waterShade,w*(.21+.57*(1.-smoothstep(-.05,.29,edge))));
      contact=max(contact,w);
      rimFoam=max(rimFoam,foam*w*(.063+.65*pad.w)*smoothstep(-.23,.5,tiny.y+wind.x));
    }
  }
  for(int j=0;j<${impulses};j++){
    if(j>=impactCount)break;
    vec4 pulse=impactSites[j];
    vec2 d=p-pulse.xy;
    if(dot(d,d)>10.)continue;
    float s=length(d),age=pulse.z;
    float r=s-.115-1.31*age+.047*wind.x+.034*tiny.y;
    float wave=1.-smoothstep(.021,.3+.13*age,abs(r));
    float inner=1.-smoothstep(.007,.166,abs(r+.11+.26*age));
    float strength=pulse.w*(1.-smoothstep(.05,1.66,age));
    float crest=wave*cos(19.2*r)-.44*inner;
    wake+=d/(s+.03)*(.178*strength*crest);
    contact=max(contact,wave*strength);
    rimFoam=max(rimFoam,wave*strength*(.19+.71*smoothstep(.1,.54,wind.y+tiny.y)));
  }
  slope+=wake;
`;
