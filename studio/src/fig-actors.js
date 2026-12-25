import * as T from 'three';
import {hold,enamel} from './tea.js';
import {table,placesAtTable,framing,lunchHour,away} from './figs.js';

function sunHat(p,band,shade,radius){
  const r=radius;
  const detail=(geo,hex)=>{
    const m=new T.Mesh(geo,new T.MeshStandardMaterial({color:hex,roughness:.87,side:T.DoubleSide}));
    m.castShadow=m.receiveShadow=true;
    m.scale.set(.969,1,1.133);p.bones.head.add(m);
    return m;
  };
  // The upturned edge is a sewn hem, with a little unevenness from wear.
  const profile=[[0,.183],[.061,.181],[.09,.171],[.101,.152],[.106,.091],[.119,.086],[r-.024,.084],[r-.006,.082],[r,.09],[r,.085],[r-.004,.077],[.1,.081]];
  const felt=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),44);
  const pos=felt.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);
    pos.setY(i,pos.getY(i)+(x*x-z*z)*.491+.006*sin(43*x)*sin(19*z));
  }
  felt.computeVertexNormals();
  const cap=detail(felt,shade);cap.position.set(0,.013,.011);cap.rotation.x=-.164;
  detail(new T.CylinderGeometry(.106,.109,.023,42,1,true),band).position.set(0,.125,.011);
}
const {smoothstep,lerp,clamp}=T.MathUtils;
const {sin,cos,atan2}=Math;
// Keep these skeletons outside individual drive roots. Clothes and skin
// share the camp's texture set, which survives a change of itinerary.
export function picnicParty(scene,actor,pose){
  const group=new T.Group();scene.add(group);group.name='Lunch companions';
  let people,previous=0;
  function seat(){
    people=placesAtTable.map(([kind,color,x,z,angle,scale],i)=>{
      const p=Object.assign(actor(kind,color),{
        atLunch:true,kind,scale,mode:'dine',turn:0,seed:2.6+i*7.76,motion:0,wave:0,reach:0,offer:0,
        angle,id:i===1?'picnicHost':'companion'+i,grin:0,tilt:0
      });
      if(i===0)sunHat(p,0x725336,0xbf9156,.167);
      if(i===2)sunHat(p,0x463425,0x948468,.154);
      if(i===1||i===3)p.mug=enamel(p.group,i===3);
      p.group.scale.setScalar(scale);
      p.group.position.set(x,0,z);p.group.rotation.y=angle;group.add(p.group);
      return p;
    });
  }
  return (ctx,t,aspect)=>{
    const v=ctx.visit?.kind==='figs'?ctx.visit:null;
    const at=ctx.flight?.ground??ctx.driver;
    const dt=clamp(t-previous,0,.14);previous=t;
    group.visible=!!v||!!ctx.free&&lunchHour(ctx)&&Math.hypot(at.x-table.x,at.z-table.z)<85;
    if(!group.visible)return;
    if(!people)seat();
    const h=ctx.height(table.x,table.z);
    group.position.set(table.x,h,table.z);
    const q=v?framing(v,aspect):{x:at.x-table.x,z:at.z-table.z,out:0};
    for(const [i,p] of people.entries()){
      const {x,z}=p.group.position;
      const light=t+p.seed,desk=i===1;
      const photo=smoothstep(q.out,.38+i*.054,.96);
      const glance=desk&&v?.stage==='walk'?smoothstep(v.elapsed,.12,.79):0;
      const hello=photo+glance;
      p.lensContact=hello;
      p.turn=(i===0?.28:i===2?-.22:i===3?.087:.015)+.22*sin(.91*light);
      p.y=.457+ctx.height(table.x+x,table.z+z)-h;
      const look=atan2(q.x-x,q.z-z)-p.angle;
      const turn=clamp(look,-.725,.725)*hello*.435;
      p.group.rotation.y=lerp(p.group.rotation.y,p.angle+(desk?0:turn),1-Math.exp(-dt*4));
      const wave=v?.stage==='photo'?smoothstep(v.elapsed,away-.79,away+.52)*(1-smoothstep(v.elapsed,away+3.2,away+4.65)):0;
      p.handWave=i===0?wave*(.912+.088*sin(t*4.32)):0;
      const after=v?.age-v?.taken;
      const laugh=after>0&&after<1.95?smoothstep(after,.02,.29)*(1-smoothstep(after,.49,1.73)):0;
      p.grin=photo*(.41+.12*cos(light*1.43))+.11*glance+.23*laugh;
      p.tilt=photo*(.078*sin(light*.5)+.065*(1-i))+.06*laugh*sin(9*t);
      pose(p,t,q.x,q.z,null,0,dt);
      p.bones.head.rotation.x-=.198*hello+.13*laugh+(desk?.071:0);
      if(p.mug){
        const n=(t+(desk?6.6:2.95))%(desk?18.36:11.92);
        const hand=(1-photo)*(1-smoothstep(p.contact,.03,.83));
        const raise=hand*smoothstep(n,1.72,3.65)*(1-smoothstep(n,5.4,7.46));
        const sip=hand*smoothstep(n,3.58,4.22)*(1-smoothstep(n,4.97,5.6));
        const setDown=desk?smoothstep(q.out,.03,.8):0;
        const b=p.mug.root;
        const surface=(.738-p.group.position.y)/p.scale;
        b.position.set(.178-.102*raise-.062*sip,
          lerp(p.rest.thigh_l.y+.322+.055*sin(light*1.31),surface,setDown),
          lerp(.303,.532,setDown));
        b.position.y=lerp(b.position.y,p.rest.head.y-.17,raise)+.046*sip;
        b.position.z=lerp(b.position.z,.269,raise)-.057*sip;
        b.rotation.set(-.41*sip,.032,0,'YXZ');
        p.mug.tea.rotation.x=.41*sip;
        p.mug.tea.position.y=.07-.017*sip;
        p.bones.head.rotation.x-=.116*sip;
        p.bones.head.rotation.y*=1-raise;p.bones.neck_01.rotation.y*=1-raise;
        hold(p,b);
      }
    }
  };
}
