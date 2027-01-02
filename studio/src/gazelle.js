import {applySkylight} from './animal-skin.js';
// Eudorcas thomsonii. Body length just over a metre, shoulder 72 cm.
// The small buck and does share a grazing, listening and jumping skeleton.
import {Form,coat,hoofPhase} from './wildlife.js';
import {tommy} from './tommies.js';
const {sin,cos,sqrt,min,max,PI,floor,atan2}=Math;
const tau=2*PI;
function ease(v){const u=min(1,max(0,v));return u*u*(3-2*u)}
const hair=0xfffdf8,ink=0x271f18;

const mantle=`
vec3 mantle(vec3 p,float part,float seed) {
  vec3 white=vec3(.89,.81,.691),dark=vec3(.024,.016,.011);
  float fuzz=fibre(vec2(p.x*.64+abs(p.z),p.y)*vec2(167.,266.)+seed)-.5;
  float edge=clamp(.47*length(fwidth(p)),.0021,.024);
  float x=p.x,y=p.y+.004*fuzz,z=abs(p.z);
  vec3 ochre=mix(vec3(.58,.262,.084),vec3(.407,.155,.044),smoothstep(.5,.81,y));
  ochre*=1.+.08*sin(seed)+.115*fibre(vec2(x+seed,y)*27.);
  if(part<.5) {
    // A clean pale belly and black flank stripe curve up at the haunch.
    float up=smoothstep(.032,.415,-x);
    float line=.496+.057*up+.008*smoothstep(.104,.264,x);
    float end=1.-smoothstep(.087,.266,x);
    float thickness=(.039+.004*cos(12.*x)-.012*up)*(.47+.53*end);
    float reach=(1.-smoothstep(.155,.269,x-.18*(y-line)))*(.77+.23*end);
    float bib=smoothstep(line-.045-edge,line-.022+edge,y);
    float rump=1.-smoothstep(-.391-edge,-.324+edge,x+.22*(y-.507));
    float seat=1.-smoothstep(.632-edge,.688+edge,y);
    float stripe=(1.-smoothstep(thickness-edge-.003,thickness+edge+.006,abs(y-line)))*reach*
      smoothstep(.054-edge,.104+edge,z)*smoothstep(-.374,-.223,x);
    float throat=smoothstep(.304,.367,x-.18*(y-.523))*(1.-smoothstep(.044,.101,z));
    float back=smoothstep(.588,.711,y);
    vec3 wheat=ochre*mix(vec3(1.16,1.4,1.64),vec3(.725,.767,.89),back);
    vec3 side=mix(white,wheat,bib);
    side=mix(side,white,max(rump*seat,throat));
    return mix(side,dark*(.96+.21*fuzz+.37*abs(y-line)/thickness),stripe);
  }
  if(part<1.5){
    // Cream under the jaw and throat.
    float chin=smoothstep(-.108,-.046,y-.593-(x-.26)*1.017);
    return mix(white,ochre*mix(vec3(1.15,1.35,1.54),vec3(.79,.84,.96),smoothstep(.74,.871,y)),chin);
  }
  if(part<2.5){
    float across=(y-.868)*.788+(x-.623)*.616;
    float bridge=smoothstep(.035+edge,.065+edge,across);
    float mask=1.-smoothstep(.011-edge,.014+edge,abs(across+.003));
    vec3 face=mix(white,ochre,max(bridge,1.-smoothstep(.013,.041,z)));
    vec3 cheek=mix(face,dark,mask*smoothstep(.022,.043,z));
    float jaw=1.-smoothstep(-.036,-.024,across);
    return mix(mix(ochre*.84,cheek,smoothstep(.523,.604,x)),white,jaw);
  }
  if(part<3.5){
    float leg=smoothstep(.035,.10,z);
    float lighter=smoothstep(.16,.385,y);
    float sock=smoothstep(.388,.504,y)*smoothstep(.311,.379,-x-(y-.484)*.22);
    vec3 brown=mix(vec3(.69,.39,.174),ochre*vec3(1.12,1.31,1.51),lighter);
    brown*=1.-.212*smoothstep(.556,.687,y);
    vec3 side=mix(white,brown,leg*(1.-sock)*(.68+.32*lighter));
    float slash=(1.-smoothstep(.004,.019+edge,abs(y-.537+.37*(x+.298))))*smoothstep(.278,.359,-x);
    return mix(side,vec3(.101,.054,.03),.64*slash*smoothstep(.063,.115,z));
  }
  // Reduced contrast on rings smaller than a pixel.
  float annuli=bands((y-.935)*522.,.12);
  return mix(vec3(.033,.022,.014),vec3(.092,.065,.044),annuli);
}`;
export const gazelleCoat=()=>coat(tommy,mantle);

function leg(m,body,front,side){
  const x=front?.261:-.283,z=side*(front?.075:.079);
  const thigh=m.bone(front?'shoulder':'hip',body,[x,.566,z]);
  const shin=m.bone(front?'carpus':'hock',thigh,[x+(front?.017:-.076),.225,z]);
  const ankle=.036,heel=x+(front?.018:-.045);
  const foot=m.bone('pastern',shin,[heel,ankle,z]);
  const upper=front?
    [[-.019,.674,.012],[0,.594,.068],[.006,.499,.072],[-.013,.398,.043],[-.016,.353,.033],[.01,.266,.022],[.017,.226,.022],[.015,.197,.017],[.009,.101,.0117],[.005,.068,.017],[.017,.031,.013]]:
    [[-.019,.678,.012],[-.008,.598,.075],[.006,.512,.093],[.028,.42,.068],[.036,.385,.048],[-.015,.313,.033],[-.071,.246,.028],[-.078,.224,.023],[-.073,.194,.014],[-.06,.095,.011],[-.058,.064,.016],[-.044,.031,.013]];
  const first=m.pos.length/3;
  m.sweep(upper.map(([d,h,r])=>[x+d,h,z,r,r*(r>.044?.72:.85),ease((.26-h)/.073)]),shin,3,hair,-PI*.5,10,2,thigh);
  m.join(first,body,.417,.624);
  for(const sign of [-1,1]){
    m.sweep([[heel,.049,z+sign*.004,.01,.006],[heel+.003,.032,z+sign*.005,.017,.0082],
      [heel+.009,.01,z+sign*.008,.026,.0079],[heel+.011,.001,z+sign*.009,.026,.0077],
      [heel+.004,0,z+sign*.009,.002,.001]],foot,-1,0x524033,-PI*.5,8,1);
  }
  return {front,side,x,z,heel,ankle,thigh,shin,foot};
}
// Solve both links for a fixed toe point during support. On a stot all
// four complete recovery together. Knees flex once as weight returns.
function support(leg,body,step,stride,run,metres,stiff,sink,air,shuffle,brace,coil,collect){
  const {thigh,shin,foot,front,side,x,z,heel,ankle}=leg;
  const p=hoofPhase(step,PI/2,run,front,side)/tau;
  const u=p-floor(p),duty=.57-.315*run;
  const back=max(0,(u-duty)/(1-duty));
  const swing=sin(PI*back);
  let reach=(duty*.5-u+ease(back))*metres*stride;
  let lift=swing*swing*(stride+.56*shuffle);
  const stance=side*(front?.021:.037);
  let dx=reach+(1-stride)*stance*(1-stiff+coil);
  let bend=swing*(stride+.48*shuffle)*(1+.24*run);
  if(collect){
    // The first forefoot stays planted. The high hind hoof finishes
    // its swing, then the other pair steps into the resting stance.
    const {age,remaining,brake}=collect;
    const blend=ease(age/(brake ? .155 : .13));
    const planted=(duty*.5-u)*metres;
    // Opposite diagonals are loaded on the two animals. On the buck
    // the last short step lifts the extended forefoot and resets it.
    let v=1;
    if(brake){
      if(front)v=side<0?(age-.087)/.382:(age-.629)/.292;
      else if(side>0)v=(age-.348)/.261;
    }else if(front&&side>0)v=(age+.015)/.4;
    else if(!front&&side<0)v=(age-.374)/.357;
    const arc=sin(PI*max(0,min(1,v)));
    const height=brake&&side>0?(front?1.04:.93):1.34;
    dx+=blend*(planted+(remaining+stance-planted)*ease(v)-dx);
    lift+=blend*(height*arc*arc-lift);
    bend+=blend*(.67*height*arc-bend);
    reach*=1-blend;
  }
  const toe=heel+dx+stiff*max(-.285,min(.285,brace));
  const base=x+reach*.19;
  const knee=(front?-1.02:.762)*(bend+.82*sink/.064);
  const a=shin.position.x+foot.position.x*cos(knee)-foot.position.y*sin(knee);
  const b=shin.position.y+foot.position.x*sin(knee)+foot.position.y*cos(knee);
  const h=sqrt(max(.013,a*a+b*b-(toe-base)**2));
  const flex=atan2(toe-base,h)-atan2(a,-b);
  const angle=body.rotation.z,s=sin(angle),c=cos(angle);
  const rel=base-body.position.x;
  const dy=ankle+lift*(.052+.071*run)+h+air-body.position.y;
  thigh.position.set(c*rel+s*dy,c*dy-s*rel,z/body.scale.z);
  thigh.rotation.z=flex-angle;
  shin.rotation.z=knee;
  foot.rotation.z=-knee-flex-lift*(.33+.16*cos(PI*back))-.21*stiff*min(1,air*5);
}

function face(m,head,adult){
  const ears=[];
  const jaw=m.bone('jaw',head,[.605,.839,0]);
  m.sweep([[.513,.882,0,.005,.006],[.538,.885,0,.046,.047],[.578,.882,0,.069,.059],
    [.609,.871,0,.063,.059],[.642,.853,0,.048,.044],[.687,.819,0,.035,.031],
    [.719,.793,0,.031,.029],[.738,.775,0,.024,.023],[.742,.772,0,.002,.003]],head,2,hair,-.647,16,3);
  m.oval(jaw,0xf0d5ad,.663,.799,0,.08,.026,.034,-.537,11);
  m.oval(jaw,0x392517,.699,.769,0,.039,.003,.026,-.449,10);
  m.oval(jaw,0xddc8a8,.706,.757,0,.029,.011,.021,-.42,10);
  m.oval(head,0x30241c,.733,.778,0,.018,.016,.026,-.61,13,-3);
  for(const s of [-1,1]){
    m.oval(head,0x17100d,.736,.779,.021*s,.01,.0045,.004,-.1,9);
    m.oval(head,ink,.614,.868,s*.0575,.023,.016,.008,.14,12);
    m.oval(head,0x855332,.615,.868,s*.061,.0175,.012,.008,.12,12,-2);
    m.oval(head,0x100d09,.616,.868,s*.066,.014,.006,.004,.1,12,-2);
    m.oval(head,0xfff8ec,.62,.873,s*.069,.003,.002,.0017,0,7);
    m.oval(head,0x352010,.611,.882,s*.057,.025,.0036,.008,.07,10);
    m.oval(head,0x3b2b22,.639,.849,s*.05,.012,.004,.004,-.72,9);
    const base=.57,top=.933;
    const tall=adult?.328:.155;
    const rows=[];
    for(let i=0;i<=26;i++){
      const t=i/26,r=adult?.0188:.0101;
      const edge=r*(1-.971*t**1.65)*(1+.044*cos(PI*i));
      rows.push([base+tall*(-.342*t-.115*sin(t*3.91)+.22*t*t*t),top+tall*t,s*(.033+tall*(.095*t+.053*sin(2.68*t))),
        edge,edge*.91]);
    }
    m.sweep(rows,head,4,hair,1.83,8,1);
    const ear=m.bone('ear',head,[.544,.913,s*.039]);
    const earRows=[[.545,.914,.04,.004,.004],[.523,.932,.064,.015,.016],[.502,.95,.085,.021,.019],
      [.474,.971,.1,.014,.014],[.454,.984,.106,.0004,.001]];
    m.sweep(earRows.map(([x,y,z,h,w])=>[x,y,z*s,h,w]),ear,-1,0xad703b,2.62,10,2);
    m.sweep(earRows.map(([x,y,z,h,w])=>[x+h*.65,y+h*.53,(z+.53*w)*s,h*.67,w*.6]),ear,-1,0xf3dcb0,2.62,9,2);
    m.sweep(earRows.map(([x,y,z,h,w])=>[x+h*.94,y+h*.67,(z+.68*w)*s,h*.44,w*.61]),ear,-1,0x4f3321,2.62,8,2);
    ears.push(ear);
  }
  return {jaw,ears};
}

export function makeGazelle(seed,material,buck=false){
  const m=new Form(seed);
  const body=m.bone('chest',null,[0,.562,0]);
  const mark=m.bone('heart',body,[.026,.567,0]);
  const legs=[];
  m.sweep([[-.408,.57,.006,.005],[-.398,.579,.074,.066],[-.363,.576,.127,.099],
    [-.278,.564,.165,.124],[-.192,.551,.151,.118],[-.103,.546,.143,.13],[.049,.54,.169,.141],
    [.152,.549,.177,.145],[.24,.562,.161,.124],[.307,.563,.132,.092],
    [.349,.568,.081,.074],[.373,.572,.005,.004]].map(([x,y,r,w])=>[x,y,0,r,w]),body,0,hair,0,18,3);
  for(const front of [true,false])for(const s of [-1,1])legs.push(leg(m,body,front,s));
  const neck=m.bone('neck',body,[.265,.581,0]);
  m.sweep([[.178,.557,0,.067,.052,0],[.253,.608,0,.127,.103,.18],[.346,.687,0,.099,.078,.64],
    [.397,.741,0,.076,.062,.91],[.481,.817,0,.063,.05,1],[.542,.867,0,.062,.045,1],
    [.573,.884,0,.022,.023,1]],neck,1,hair,.79,14,3,body);
  const head=m.bone('head',neck,[.563,.884,0]);
  const {jaw,ears}=face(m,head,buck);
  const tail=m.bone('tail',body,[-.384,.647,0]);
  m.sweep([[-.377,.653,0,.011,.013],[-.412,.64,0,.015,.016],[-.426,.581,0,.014,.014],
    [-.428,.509,0,.021,.016],[-.447,.451,0,.017,.016],[-.458,.416,0,.001,.001]],tail,-4,ink,-1.8,9,2);
  const mesh=m.finish(material);
  applySkylight(mesh.geometry,buck?'Buck':'Doe');
  function pose(t,graze,stride,step,look,run,stalk,a={}){
    const stiff=a.stiff||0,air=(a.lift||0)/(a.size||1);
    const load=a.collect?.brake?a.collect.age:0;
    const give=load?ease((load-.35)/.15)*(1-ease((load-.5)/.24))+
      .56*ease((load-.85)/.09)*(1-ease((load-.94)/.17)):0;
    const sink=(a.spring||0)/(a.size||1)+.025*give;
    const forward=stride*(1-stiff),meal=graze*(1-stride)*(1-stiff);
    const f=t+(a.phase??seed);
    const listen=a.listen||0,still=a.still||0,coil=a.coil||0;
    const check=a.check||0;
    const glance=check?ease((check-.72)/.67)*(1-ease((check-1.95)/1.14)):0;
    const ear=check?ease((check-.5)/.21)*(1-ease((check-.99)/.49)):0;
    const watch=min(1,max(-1,look))*(1-glance)+.62*glance;
    const arc=sin(2*PI*(a.flight||0))*stiff;
    const twitch=listen*max(0,sin(12.4*f))**4;
    const rise=.009*sin(2*step)+.021*run*cos(step);
    body.position.y=.562+air-sink+forward*rise-.024*meal;
    body.rotation.z=.062*arc-.03*meal+.013*cos(step*2)*forward-.054*sin(step)*run*forward;
    body.scale.z=1+.012*cos(2.61*f);
    // Settle the haunches a fraction ahead of the shoulders. The neck
    // only opens once the knees have driven the chest off the ground.
    body.rotation.z+=.76*coil*sink-.027*give;
    for(const l of legs)support(l,body,step,forward,run,a.metres??(1.014+.806*run),stiff,sink,air,a.shuffle||0,a.brace||0,coil,a.collect);
    neck.rotation.set(0,.44*watch*(1-meal*.81),-.24*run*forward+.126*(stiff-coil)+.111*still-.054*arc-1.626*meal+
      .016*sin(2.4*f)+.012*cos(4.51*f)+.039*forward*cos(2*step),'YZX');
    head.rotation.set(.029*sin(1.4*f),.72*watch+.107*meal*cos(1.67*f)-.19*listen,.785*meal+.064*run+
      .037*cos(2.24*f)-.038*stiff,'YZX');
    jaw.rotation.z=-.042*meal*(.5+.5*sin(9.01*f));
    jaw.position.z=.0036*meal*sin(f*8.1);
    const flick=max(0,sin(3.81*f)+.21*sin(4.98*f))**3;
    tail.rotation.set(.16*sin(2.48*f)+.72*flick*cos(11.07*f),0,-.23-.77*listen-.49*twitch-.54*stiff-.72*flick-.28*run);
    for(let i=0;i<ears.length;i++){
      const pulse=max(0,cos(2.6*f+i*2.47))**34;
      ears[i].rotation.y=(i*2-1)*(.21*watch+.34*pulse-.15*meal+.48*listen+.29*twitch+.27*still);
      ears[i].rotation.z=.055*sin(4.51*f+i*1.7)+.25*pulse+.44*run;
      if(i===0&&ear){
        ears[i].rotation.y-=.73*ear;
        ears[i].rotation.z-=.39*ear;
      }
    }
  }
  return {mesh,head,mark,pose,legs};
}
