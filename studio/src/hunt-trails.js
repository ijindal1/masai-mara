import {Vector3} from 'three';

// Everything in this layer is projected from the same world positions as
// the film. There is no accumulating trail buffer to clear on a rewind.
export function huntTrails(ctx,hunt,canvas,detail){
  const paint=canvas.getContext('2d'),v=new Vector3();
  const css=getComputedStyle(canvas);
  const [lion,watch,quarry]=['--trail','--watch','--quarry'].map(k=>css.getPropertyValue(k));
  const pale='#fff9ec';
  const index=id=>id.split('/').at(-1);
  const {lionId,firstId,alarm,launch,switchTime,finish}=hunt;
  let positions=[],selected=null,tracks;
  function point(a){
    return {x:a.x,z:a.z,y:ctx.height(a.x,a.z)+.68};
  }
  function paths(){
    const map=new Map();
    for(let i=0;i<=hunt.duration*8;i++){
      const t=i/8;
      for(const a of hunt.sample(t).animals){
        if(!map.has(a.id))map.set(a.id,[]);
        map.get(a.id).push({...point(a),t});
      }
    }
    return map;
  }
  function pick(x,y){
    const hits=positions.map(p=>({...p,d:Math.hypot(p.x-x,p.y-y)}));
    const hit=hits.sort((a,b)=>a.d-b.d)[0];
    selected=hit?.d<28&&selected!==hit.id?hit.id:null;
  }
  function draw(camera,frame,t,u,bounds){
    tracks??=paths();
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const d=Math.min(2,devicePixelRatio);
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
      canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
    }
    paint.setTransform(d,0,0,d,0,0);paint.clearRect(0,0,w,h);
    if(u<.74)return;
    // Keep route extensions out of the controls and title.
    paint.save();
    const {top,bottom,room}=bounds;
    paint.beginPath();paint.rect(0,h*top-6,w*room,h*(bottom-top)+12);paint.clip();
    paint.globalAlpha=Math.min(1,(u-.74)/.26);
    paint.lineJoin=paint.lineCap='round';
    const {targetId,animals,alertCount,distance}=frame;
    const herd=animals.filter(a=>a.id!==lionId);
    const project=p=>{
      v.set(p.x,p.y,p.z).project(camera);
      return {x:(1+v.x)*w/2,y:(1-v.y)*h/2};
    };
    const dots=new Map(animals.map(a=>[a.id,project(point(a))]));
    positions=herd.map(a=>({id:a.id,...dots.get(a.id)}));
    function line(color,width,points,dash=[]){
      if(points.length<2)return;
      paint.beginPath();paint.setLineDash(dash);
      for(const p of points)paint.lineTo(p.x,p.y);
      paint.lineWidth=width+1.7;paint.strokeStyle='#0d140f88';paint.stroke();
      paint.lineWidth=width;paint.strokeStyle=color;paint.stroke();
      paint.setLineDash([]);
    }
    function ring({x,y},r,color,thick){
      paint.beginPath();paint.arc(x,y,r,0,Math.PI*2);
      paint.lineWidth=thick+1.9;paint.strokeStyle='#152117a6';paint.stroke();
      paint.lineWidth=thick;paint.strokeStyle=color;paint.stroke();
    }
    const color=a=>a.id===lionId?lion:a.id===firstId?watch:a.id===targetId?quarry:pale;
    for(const a of animals){
      const key=[selected,lionId,firstId,targetId].includes(a.id);
      const path=tracks.get(a.id);
      const tail=path.slice(Math.max(0,Math.ceil((t-(key?2.65:1.35))*8)),Math.ceil(t*8)).map(project);
      line(key?color(a):'#fffbdd94',key?2:1,[...tail,dots.get(a.id)]);
      if(selected===a.id||(!selected&&t>=launch-.32&&t<launch+2.05&&a.id!==lionId)){
        const from=Math.max(t,a.fleeAt);
        line(color(a),1.3,[dots.get(a.id),...path.slice(Math.ceil(8*from),Math.ceil(8*(from+2.1))).map(project)],[3,5]);
      }
    }
    if(t>=alarm&&(alertCount<herd.length||t<launch+.36)){
      for(const a of herd){
        if(a.id===firstId||t<a.noticedAt)continue;
        line(watch,1.45,[dots.get(a.sourceId),dots.get(a.id)],[2,4]);
      }
    }
    if(t<finish+.35)line(quarry,1.9,[dots.get(lionId),dots.get(targetId)],[6,6]);
    for(const a of animals){
      const p=dots.get(a.id),key=firstId===a.id||a.id===targetId||a.id===lionId;
      const age=t-a.noticedAt,r=key?h<480?7:10:h<480?3:5;
      if(a.id!==lionId&&age>=0&&age<.55)ring(p,r+18*age/.55,watch,1.4);
      if(age>=0&&(alertCount<herd.length||t<launch+.36))ring(p,r+3,watch,1.2);
      if(a.id===selected)ring(p,r+6,pale,2.1);
      ring(p,r,color(a),key?2.5:1.25);
      if(firstId===a.id&&a.id===targetId)ring(p,r+4,quarry,2);
    }
    paint.restore();
    const choice=herd.find(a=>a.id===selected);
    const target=herd.find(a=>a.id===targetId);
    const first=herd.find(a=>a.id===firstId);
    let text;
    if(choice){
      const delay=(choice.noticedAt-alarm).toFixed(2);
      const cue=choice.id===firstId?'spotted the lioness':'reacted to zebra '+index(choice.sourceId)+' at +'+delay+' s';
      const slope=choice.routeGrade;
      text='Zebra '+index(selected)+' '+cue+'. First 30 m · '+Math.abs(slope).toFixed(1)+'% '+(slope<0?'downhill':'uphill')+'.';
    }else if(t<alarm)text='The lioness closes to '+distance.toFixed(1)+' m. Tap a zebra to inspect its route.';
    else if(t<launch)text='Zebra '+index(firstId)+' spots her first. '+alertCount+' of '+herd.length+' on alert.';
    else if(alertCount<herd.length)text='She springs. '+alertCount+' of '+herd.length+' zebras have spotted danger.';
    else if(t<switchTime)text='The herd splits. Each zebra weighs the slope and space to run.';
    else if(t<finish)text='Zebra '+index(targetId)+' ran '+(target.fleeAt-first.fleeAt).toFixed(1)+' s later, giving the lioness a shorter chase.';
    else text='The lioness slows. They are '+distance.toFixed(1)+' m apart, closest at '+hunt.margin.toFixed(1)+' m.';
    if(text!==detail.textContent)detail.textContent=text;
  }
  return {draw,pick,clear(){selected=null}};
}
