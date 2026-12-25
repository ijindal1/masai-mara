import {Vector3} from 'three';

// Mature thorns carry most of their crown on one or two big old forks.
// The living branches turn up at their ends. Smaller, shaded, dying wood
// hangs below them. Build an individual from a branching habit, not a mesh.
export function oldThorn({base,h,spread,angle,r,limb,fan,rich,flush=1,lean=.09,thin=1}){
  const {sin,cos,PI}=Math;
  const rot=angle+r(-.192,.192);
  const c=cos(rot),s=sin(rot),swap=r()>.66?-1:1;
  const v=(x,y,z)=>new Vector3(h*(x*c-z*s),h*y,h*(x*s+z*c));
  const at=(a,d,y)=>v(cos(a)*d,y,sin(a)*d);
  const point=(x,y,z)=>base.clone().add(v(x,y,z*swap));
  const rad=h*r(.0331,.042)*thin;
  const skew=r(-.049,.059);
  const twist=r(-.037,.037);
  const p=[point(.01,-.037,0),point(.003,.039,0),point(.015,.14,twist*.57),
    point(lean*.53,.265,twist),point(lean*.89,.34,twist*.43),point(lean*.86,.413,-.012),
    point(lean*.9+.034,.507,.035),point(lean+.085,.561,.039),point(lean+.139,.636,.026)];
  const bough=(path,d,n,flex,fx)=>limb(path,d.map(x=>rad*x),n,flex,fx);
  bough(p,[1.55,1.31,1.08,.98,.94,.89,.78,.67,.55],rich?12:7,0,.085);
  if(rich)for(let i=0;i<6;i++){
    const a=i*1.04+r(-.31,.31),dy=r(.01,.034);
    const foot=at(a,r(.09,.157),-.021).add(base);
    bough([p[2],base.clone().lerp(foot,.42).add(v(0,dy,0)),foot],[.59,.43,.043],7,0,0);
  }
  const l=[p[5],point(lean-.045,.454,0),point(lean-.08,.523,-.015),point(-.085,.594,-.053),
    point(-.123,.674,-.045),point(-.205,.711,-.03)];
  bough(l,[.66,.59,.58,.53,.42,.34],9,.031,.108);
  const n=[p[6],point(.159,.591,.082),point(.153,.65,.14),point(.119,.689,.202)];
  bough(n,[.48,.43,.33,.26],8,.064,.124);
  const b=[p[7],point(.21,.577,-.056),point(.249,.672,-.135),point(.303,.703,-.228)];
  bough(b,[.48,.4,.34,.195],8,.078,.146);
  const fork=(a,b,w,f,g,k=5)=>{
    const path=[a];
    for(const t of [.223,.582,.82]){
      const q=a.clone().lerp(b,t),len=a.distanceTo(b);
      q.x+=len*r(-.066,.068);q.z+=len*r(-.063,.064);
      q.y+=len*(t>.3?r(-.041,.074):r(-.071,.032));
      path.push(q);
    }
    path.push(b);bough(path,[w,w*.89,w*.74,w*.53,w*.36],k,f,g);
    return path;
  };
  // A short sun-bleached spur and a second broken branch under the crown.
  for(const [root,u,y,z,rad]of [[p[4],-.167,.464,.102,.29],[p[3],.135,.325,-.04,.24],[l[4],-.316,.57,.003,.132]]){
    const dead=fork(root,point(u,y,z),rad,.016,.142,6);
    for(let j=1;j<4;j++){
      const end=dead[j].clone().add(v(j%2?.062:-.049,r(-.045,.096),r(-.07,.09)));
      bough([dead[j],end],[rad*.35,.016],4,.092,.24);
      bough([end,end.clone().add(v(-.031,.021,0))],[.026,.009],3,.24,.32);
    }
  }
  // Stagger the whorls in height and breadth so the crown keeps its
  // ragged underside even when viewed from the opposite road.
  const arms=[
    [l[3],-.6,-.43,.192],[l[5],-.759,-.18,.24],[l[4],-.52,.292,.21],
    [l[5],-.373,-.29,.15],[l[2],-.19,-.54,.156],[l[4],-.45,.497,.17],
    [p[8],.69,.098,.33],[p[8],.435,.272,.26],[p[8],.381,-.18,.17],
    [p[8],.136,.025,.25],[p[8],.008,-.175,.134],
    [n[3],.054,.677,.22],[n[3],-.28,.55,.218],[n[2],-.142,.238,.154],
    [n[2],.454,.572,.128],[b[3],.691,-.385,.185],[b[2],.301,-.597,.25],
    [b[3],.134,-.693,.152],[b[2],.014,-.35,.162],[l[4],-.243,.072,.199]
  ];
  for(const [root,u,z,w]of arms){
    const x=u*spread+r(-.063,.047),d=z*spread+r(-.072,.066);
    const arch=spread>1.1?.128:.176;
    const y=.883+skew*u+.028*sin(7*u+3*d)-arch*(u*u+z*z)+r(-.048,.047);
    const end=point(x+.096,y,d);
    const line=fork(root,end,w,.089,.39,rich?6:4);
    for(let i=0;i<(rich?6:4);i++){
      const a=2.39996*i+11.42*x+3*y,extent=r(.071,.195);
      const tip=end.clone().add(at(a,extent,r(.021,.082)));
      const start=i===0?line[1]:i<3?line[3]:end;
      const tw=tip.clone().lerp(start,.465).add(at(a+1.57,r(-.047,.047),r(-.043,.027)));
      bough([start,tw,tip],[w*.47,w*.262,.014],4,i===0?.18:.37,.61);
      const light=r(.78,1.131)*(.91+(y-.76)*1.32);
      for(let j=0;j<(rich?4:3);j++){
        const dir=a+j*2.4+r(-.41,.41),from=j?tip:tw;
        const bud=from.clone().add(at(dir,r(.032,.124),r(-.024,.07)));
        bough([from,bud],[.043,.012],3,j?.61:.48,.79);
        if(r()<.067)continue;
        const L=r(.079,.161)*h*flush*(rich?1:1.3);
        for(let f=0;f<(rich?4:3);f++){
          const rotation=dir+1.571*f+r(-.48,.37);
          const rise=f===0?r(.73,1.41):r(-.254,.63);
          fan(bud,rotation,L*r(.87,1.53),L*r(.68,1.12),rise,r(.78,1.31)*light,.8,false,f===0?0:f===2?2:1);
        }
      }
    }
  }
}

// An open-grown thorn. A bent leader splits twice, the lighter side
// branches reach sideways for light, and bare wood remains underneath
// the live surface of twigs. Wind travels continuously up these joints.
export function openThorn({base,h,spread,angle,r,limb,fan,rich,habit}){
  const {sin,cos,PI,max}=Math;
  const hand=r()<.5?-1:1;
  const axis=angle+r(-.137,.137),c=cos(axis),s=sin(axis);
  const girth=h*(habit.thin??.78)*.035;
  const rel=(x,y,z)=>new Vector3(h*(x*c-hand*z*s),h*y,h*(x*s+hand*z*c));
  const to=(x,y,z)=>base.clone().add(rel(x,y,z));
  const off=(a,l,y)=>rel(l*cos(a),y,l*sin(a));
  const branch=(line,g,n,f1,f2)=>limb(line,g.map(q=>girth*q),n,f1,f2);
  const crooked=(a,b,n,amount,angle,up=0)=>{
    const p=[a];
    for(let i=1;i<n;i++){
      const t=i/n;
      const d=amount*sin(PI*t);
      p.push(a.clone().lerp(b,t).add(off(angle+r(-.74,.74),d*r(-.93,1.23),d*(up+r(-.63,.58)))));
    }
    p.push(b);
    return p;
  };
  const crook=r(-.043,.065),tilt=habit.lean??.094;
  const u=[to(0,-.024,0),to(.004,.045,-.009),to(tilt*.21,.16,-.016),
    to(tilt*.34,.207,crook*.13),to(tilt*.38-.011,.312,crook),
    to(tilt*.59,.37,crook*.86),to(tilt*.89,.413,.034),to(tilt+.038,.498,.041),
    to(tilt+.021,.561,.027),to(tilt+.042,.662,.048)];
  branch(u,[1.466,1.253,1.123,1.095,1.014,.906,.812,.67,.548,.396],11,0,.078);
  for(let k=0;k<5;k++){
    const a=k*1.257+r(-.27,.27),end=base.clone().add(off(a,r(.089,.151),-.016));
    branch([u[1].clone().lerp(u[2],r(.36,.82)),u[1].clone().lerp(end,.34),end],[.566,.351,.024],6,0,0);
  }
  const left=[u[4],to(-.011,.366,.041),to(-.046,.441,.077),to(-.105,.472,.099),
    to(-.128,.493,.107),to(-.203,.585,.137),to(-.296,.621,.105)];
  branch(left,[.719,.613,.55,.49,.439,.319,.173],8,.031,.147);
  const lateral=[u[6],to(.053,.461,-.077),to(.076,.482,-.113),to(.122,.516,-.228),to(.143,.521,-.27)];
  branch(lateral,[.509,.462,.361,.291,.218],7,.062,.161);
  const old=[u[3],to(-.066,.276,-.041),to(-.118,.303,-.088),to(-.173,.353,-.077)];
  branch(old,[.337,.25,.219,.091],6,.021,.08);
  for(let i=0;i<5;i++){
    const p=old[i%2+2],a=PI+r(-.89,.7);
    const snag=crooked(p,p.clone().add(off(a,r(.061,.132),r(.014,.086))),3,.015,a);
    branch(snag,[.103,.087,.049,.008],4,.083,.19);
    const tip=snag[2].clone().add(off(a-.9,r(.028,.061),.039));
    branch([snag[2],tip],[.041,.012],3,.15,.21);
  }
  const forks=[
    [left[5],-.658,.368,.696,.178],[left[6],-.789,.094,.759,.229],
    [left[3],-.447,.528,.757,.207],[left[4],-.527,-.251,.81,.241],
    [left[4],-.256,.07,.838,.236],[left[5],-.351,.418,.863,.151],
    [u[8],.366,.417,.847,.21],[u[9],.138,.144,.952,.234],
    [u[9],-.124,-.311,.899,.196],[u[7],.647,.351,.779,.24],
    [u[7],.748,.075,.731,.271],[u[8],.551,-.231,.813,.221],
    [lateral[4],.31,-.629,.675,.193],[lateral[4],.51,-.512,.739,.164],
    [lateral[3],-.143,-.57,.788,.17],[lateral[2],-.275,-.512,.628,.148]
  ];
  for(const [start,x,z,y,size]of forks){
    const a=Math.atan2(z,x);
    const dest=to(tilt+x*spread+r(-.054,.062),y+r(-.087,.051),z*spread+r(-.047,.067));
    const path=crooked(start,dest,6,.044,a+PI/2,-.9);
    branch(path,[size*1.27,size*1.15,size*.991,size*.739,size*.56,size*.477,size*.277],6,.102,.439);
    for(let i=0;i<(rich?8:4);i++){
      const b=a+i*2.4+r(-.471,.471),root=path[i<2?2:i<4?4:6];
      const dead=i<2&&r()<.71;
      const end=dest.clone().lerp(root,dead?.816:.26).add(off(b,r(.069,.196),dead?r(-.091,.02):r(-.042,.089)));
      const arm=crooked(root,end,3,.029,b+PI/2,-.43);
      const flex=i<2?.208:i<4?.311:.439;
      branch(arm,[size*.431,size*.347,size*.227,.044],4,flex,.673);
      for(let k=0;k<(rich?5:3);k++){
        const v=b+k*2.399+r(-.48,.46),joint=k===0?arm[1]:k<3?arm[2]:end;
        const point=joint.clone().add(off(v,r(.045,.129),r(-.011,.076)));
        const shoot=crooked(joint,point,2,.013,v);
        branch(shoot,[.067,.046,.021],4,k===0?.363:k<3?.521:.673,.865);
        const shade=Math.min(1.29,max(.57,.183+(point.y-base.y)/h+r(-.275,.154)));
        const L=h*r(.054,.122)*(rich?1:1.44)*(habit.flush??1);
        if(dead||r()<.069)continue;
        for(let n=0;n<(rich?3:4);n++){
          const az=v+2.4*n+r(-.44,.44);
          fan(point,az+axis,L*r(.923,1.67),L*r(.72,1.43),n===0?r(.297,.958):r(-.347,.721),shade*r(.73,1.28),.865,false,n);
        }
      }
    }
  }
}
