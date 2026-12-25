// View positions are in metres in the camp frame. The lunch chair is
// number 4 at the first left table and the lounger is under the left parasol.
export const pauses={
  lunch:{seat:[-29.98,-61.54,1.302,-2.69,-.407],name:'At Joseph’s table',note:'Isokon  /  Garden table',
    via:[[-27.78,-62.9],[-29.78,-62.46]],next:'fruit',action:'Bring the fruit'},
  fruit:{seat:[-29.98,-61.54,1.265,-2.63,-.575],name:'Fruit and tea',note:'Isokon  /  Garden table',
    next:null,action:'Finish lunch'},
  pool:{seat:[-33.53,-40.51,1.175,.61,-.151],name:'By the pool',note:'Terrace  /  In the shade',
    via:[[-29.09,-36.8],[-33.57,-39.05]],next:'swim',action:'Take a dip'},
  swim:{seat:[-30.82,-45.7,.456,1.44,-.042],name:'In the water',note:'Pool  /  Drag to look around',
    via:[[-31.49,-42.44],[-30.64,-43.1]],next:'pool',action:'Back to my chair'},
  welcome:{name:'A cold drink',note:'Veranda  /  Welcome to camp',next:null,action:'On to reception'},
  fireside:{seat:[-5.08,-46.84,1.17,.685,-.076],name:'By the fire',note:'Sunset  /  With Peter',
    via:[[-3.95,-47.77,1.59,.54,-.103]],next:null,action:'Walk with Peter'},
  quiet:{name:'After dark',note:'With Peter  /  Listen to the garden',next:null,action:'Walk on'}
};
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const smooth=f=>f*f*(3-2*f);
export function campBreaks(w,face,sound){
  let start,path=[],index=0,elapsed=0,duration=0,yaw,pitch,motion=false;
  function queue(points,back){
    let x=w.x,z=w.z,y=w.y,angle=w.yaw,p=w.pitch;
    path=points.map(([u,v,height=1.68,bearing,tilt],i)=>{
      const d=Math.hypot(u-x,v-z);
      const a=bearing??Math.atan2(u-x,z-v);
      const b=tilt??-.087;
      const s={x,z,y,angle,p,u,v,height,a,b,d,span:Math.max(.65,d/(back?2.02:1.62))};
      x=u;z=v;y=height;angle=a;p=b;
      return s;
    });
    index=0;elapsed=0;motion=!!path.length;
  }
  function begin(id,continuation=false){
    const stop=pauses[id];
    if(!stop)return;
    if(!continuation)start=[w.x,w.z,w.y,w.yaw,w.pitch];
    const previous=w.moment;
    w.moment=id;w.momentTime=0;w.returning=false;
    let via=continuation?[]:stop.via??[];
    if(id==='swim')via=stop.via;
    else if(id==='pool'&&previous==='swim')via=pauses.swim.via.slice().reverse();
    if(stop.seat)queue([...via,stop.seat]);
    if(id==='quiet'){
      const {x,z}=w.watchCall??{x:w.x-10,z:w.z-14};
      w.watchCall=null;
      face(Math.atan2(x-w.x,w.z-z),.042);
      w.listening={x,z};
    }
    if(id==='welcome'){
      // Step within reach of the tray if we called to Faith from further up the path.
      const yaw=Math.atan2(1.61-w.x,w.z+9.18);
      const x=1.61-1.113*Math.sin(yaw),z=-9.18+1.113*Math.cos(yaw);
      if(Math.hypot(x-w.x,z-w.z)>.075)queue([[x,z,1.672,yaw,-.23]]);
      else face(yaw,-.23);
    }
    if(id==='fruit'||id==='welcome')sound.campCue?.(id);
    w.approach=motion;
  }
  function leave(quick=false){
    if(!w.moment)return;
    const id=w.moment;
    w.listening=null;
    if(!quick&&start&&pauses[id].seat&&!w.returning){
      const via=id==='swim'?[...pauses.pool.via,...pauses.swim.via]:pauses[id].via??pauses.lunch.via;
      queue([...via.slice().reverse(),start],true);
      w.returning=true;w.approach=true;return;
    }
    if(start&&pauses[id].seat){
      [w.x,w.z,w.y,w.yaw,w.pitch]=start;
      face(w.yaw,w.pitch);
    }
    start=null;w.moment='';w.momentTime=0;w.approach=false;w.returning=false;motion=false;path=[];
  }
  function update(dt,look){
    const step=path[index];
    if(step){
      const before=step.span?elapsed/step.span:0;
      elapsed+=dt;
      const f=Math.min(1,elapsed/step.span);
      const end=index===path.length-1;
      const t=end?smooth(f):f;
      const dist=step.d;
      const data=pauses[w.moment];
      w.x=step.x+t*(step.u-step.x);w.z=step.z+t*(step.v-step.z);
      w.y=step.y+smooth(f)*(step.height-step.y);
      if(look){
        const ease=smooth(Math.min(1,f*1.67));
        w.yaw=step.angle+wrap(step.a-step.angle)*ease;
        w.pitch=step.p+(step.b-step.p)*ease;
        face(w.yaw,w.pitch);
      }
      if(Math.floor(before*dist/.79)<Math.floor(f*dist/.79))sound.step(w.moment==='lunch'||w.moment==='fruit');
      if(w.moment==='swim'&&index===1&&before<.54&&f>=.54)sound.campCue?.('swim');
      if(f>=1){
        index++;elapsed=0;
        if(index===path.length){
          if(w.returning)leave(true);
          else{
            motion=w.approach=false;
            if(w.moment==='lunch')sound.campCue?.('lunch');
          }
        }
      }
    }else{
      w.momentTime+=dt;
      if(w.moment==='swim')w.y=.456+.031*Math.sin(w.momentTime*1.78)+.009*Math.sin(w.momentTime*3.27);
    }
  }
  // A seated guest resumes with their return path to the aisle intact.
  function restore(id,age){
    if(!Object.hasOwn(pauses,id))return;
    begin(id);
    const seat=pauses[id].seat;
    if(seat){
      [w.x,w.z,w.y,w.yaw,w.pitch]=seat;
      face(w.yaw,w.pitch);
      w.approach=motion=false;path=[];
    }
    w.momentTime=Number.isFinite(age)?Math.max(0,age):0;
  }
  return {begin,leave,update,restore,get origin(){return start}};
}
