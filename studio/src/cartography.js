import {portraitPins,animalFace} from './animal-map.js';
import {speciesInfo} from './guide-search.js';
import {lodgeNumber} from './lodge-key.js';
import {routePins,pinMark} from './route-pins.js';
import {traceInk,frameTrail} from './trackbook.js';
import {standDensity} from './worldcover.js';
import {mapCountry,countryNames} from './map-lands.js';
import {rivers,boundary,mapped,clamp,trackPoint,places,settled,isStay} from './reserve.js';

// All terrain pixels come from the same height field used by the jeep.
// Slope, elevation bands, fine paper grain and relief under NW light.
export function tint(grid){
  const sheet=document.createElement('canvas');sheet.width=1441;sheet.height=1201;
  const c=sheet.getContext('2d'),im=c.createImageData(sheet.width,sheet.height);
  let n=7001;
  for(let i=0;i<grid.length;i++){
    const z=grid[i]*.1;
    const east=(grid[i+2]-grid[i-2])*.1||0,south=(grid[i+2882]-grid[i-2882])*.1||0;
    const slope=Math.sqrt(east*east+south*south);
    const h=clamp((z-1475)/450,0,1),hill=clamp(slope/36,0,.95);
    const wash=clamp(h*.7+hill*.55,0,1);
    const contour=(z%50)<1.35?-11:0;
    const noise=((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296-.5)*13;
    const light=clamp((east+south)*1.56,-67,37)+noise+contour;
    const j=4*i;
    const wood=standDensity(i%1441*60-72000,Math.floor(i/1441)*60-39000,30);
    im.data[j]=242-65*wash+light*.77-41*wood;
    im.data[j+1]=231-48*wash+light*.77-23*wood;
    im.data[j+2]=204-46*wash+light*.68-38*wood;
    im.data[j+3]=255;
  }
  c.putImageData(im,0,0);
  const trace=(line)=>{
    c.beginPath();for(const [x,z] of line)c.lineTo((x+72000)/60,(z+39000)/60);
  };
  trace(boundary);c.fillStyle='#d2ad6336';c.fill();
  for(const r of rivers){
    trace(r.points);c.lineWidth=r.name==='Mara'?12:6;c.strokeStyle='#46736842';c.stroke();
  }
  return sheet;
}
// Original field symbols. Their colours match the directory keys.
export const glyphs={
  balloon:'M9 19h6v3H9z M10 19 6 13 C-4 -3 28 -3 18 13 L14 19M10 3C7 8 11 16 12 19M14 3C17 8 13 16 12 19',
  night:'M15 2C1 1 -2 23 13 22Q19 22 22 15C12 18 6 6 15 2ZM19 3v6m-3-3h6',
  camp:'M1 19 12 3 23 19H1M8 19l4-8 4 8M10 1l4 5m0-5-4 5',
  lodge:'M2 11 12 3l10 8M5 9v11h14V9m-9 11v-7h4v7',
  hotel:'M4 21V3h16v18M2 21h20M8 7h2m4 0h2M8 11h2m4 0h2M10 21v-5h4v5',
  village:'M1 12l6-6 6 6m-10-1v8h8v-8m1-2 5-5 6 6m-2-1v10h-7M6 19v-4',
  gate:'M3 21V5h18v16M1 5h22M6 5v16m12 0V5M6 9h12M12 9v3',
  river:'M2 7q2-3 5 0t5 0 5 0 5 0M2 12q2-3 5 0t5 0 5 0 5 0M2 17q2-3 5 0t5 0 5 0 5 0',
  ridge:'M1 20 10 4l5 8 3-5 5 13H1M7 10l3 2 2-3',
  plains:'M1 19h22M12 18Q13 7 18 5M12 18Q8 9 3 10M16 18q1-6 6-7M7 18 4 15M11 11 9 4',
  savanna:'M11 19 10 13 5 11Q0 11 2 8 4 5 8 5q3-5 8-1 6-1 6 4 2 4-6 3l-3 4v4m-7 1h12M8 10l4 3 4-4',
  track:'M3 17l4-4 5 2 4-6 4 1M3 5v4m-2-2h4M20 15v6m-3-3h6',
  marsh:'M2 19q2-2 5 0t5 0 5 0 5 0M12 16V3M9 16 4 7m12 9 4-10M4 6 3 4m9 2V2m8 5 1-3',
  car:'M2 17V9h3l2-5h10l3 5h2v8H2M2 10h20M6 14h1m10 0h1M5 17v3m14-3v3'
};
const colour=p=>p.outing?'#4b5031':p.species?'#27352d':isStay(p)?'#754b31':p.type==='village'?'#785435':'#2a5960';
const path=pts=>{const p=new Path2D();for(const v of pts)p.lineTo(...v);return p};
export function chart(canvas,grid,choose,pickRoad=trackPoint){
  let layers={};
  const sheet=tint(grid),border=path(boundary),streams=rivers.map(r=>[path(r.points),r.name]);
  const roads=new Path2D(),symbols=Object.fromEntries(Object.entries(glyphs).map(([k,v])=>[k,new Path2D(v)]));
  for(const line of mapped){
    roads.moveTo(...line[0]);for(let i=1;i<line.length;i++)roads.lineTo(...line[i]);
  }
  let W,H,ratio,k,x,z,fit,model,hover,labels=[],points=[],queued=false,drag=null,pinch=null,back;
  const c=canvas.getContext('2d');
  const X=u=>W/2+(u-x)*k,Y=v=>H/2+(v-z)*k;
  const measure=()=>{const {width,height}=canvas.getBoundingClientRect();W=width;H=height;
    ratio=Math.min(2,devicePixelRatio);canvas.width=W*ratio;canvas.height=H*ratio;
    fit=Math.min(W/82100,H/70600);back=null;};
  function reset(){measure();k=fit;x=-27300;z=-3900;draw()}
  function fitTrail(){
    const frame=frameTrail(layers.trail?.legs||[],W*.69,Math.max(H*.37,H-245),200);
    if(!frame)return;
    x=frame.x;z=frame.z;k=clamp(frame.k,fit,fit*60);
    limit();draw();
  }
  const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(draw)}};
  function zoom(f,sx=W/2,sy=H/2){
    const prev=k;k=clamp(k*f,fit*.89,fit*60);
    x+=(sx-W/2)*(1/prev-1/k);z+=(sy-H/2)*(1/prev-1/k);
    limit();schedule();
  }
  function limit(){
    x=clamp(x,-72000,14400);z=clamp(z,-39000,33000);back=null;
  }
  function ground(){
    const g=document.createElement('canvas');g.width=canvas.width;g.height=canvas.height;
    const b=g.getContext('2d');b.scale(ratio,ratio);b.fillStyle='#e7dcc2';b.fillRect(0,0,W,H);
    // Fade the survey edge into a gridded paper margin.
    const edge=[X(-72000),Y(-39000),X(14460),Y(33060)];
    b.drawImage(sheet,edge[0],edge[1],86460*k,72060*k);
    for(const [i,position] of edge.entries()){
      const side=i%2,sign=i<2?1:-1,w=Math.min(36,4800*k);
      const begin=position-sign,end=position+sign*w;
      const grad=side?b.createLinearGradient(0,begin,0,end):b.createLinearGradient(begin,0,end,0);
      grad.addColorStop(0,'#e7dcc2');grad.addColorStop(1,'#e7dcc200');b.fillStyle=grad;
      if(side)b.fillRect(0,begin,W,end-begin);else b.fillRect(begin,0,end-begin,H);
    }
    b.strokeStyle='#76653b1b';b.lineWidth=.7;b.beginPath();
    const interval=(k>.06?1000:10000)*k;
    for(let a=X(0)%interval;a<W;a+=interval){b.moveTo(a,0);b.lineTo(a,H)}
    for(let a=Y(0)%interval;a<H;a+=interval){b.moveTo(0,a);b.lineTo(W,a)}
    b.stroke();
    const vignette=b.createRadialGradient(W*.5,H*.5,Math.min(W,H)*.25,W*.5,H*.5,.64*Math.max(W,H));
    vignette.addColorStop(0,'#ffefbb00');vignette.addColorStop(1,'#af8d5055');
    b.fillStyle=vignette;b.fillRect(0,0,W,H);
    b.save();b.translate(X(0),Y(0));b.scale(k,k);
    // Preserve print-like hierarchy. At full extent even minor game tracks
    // have a hairline. Village streets emerge as the visitor zooms.
    const level=k/fit;
    b.lineJoin=b.lineCap='round';
    b.save();
    b.beginPath();b.rect(-72000,-39000,86460,72060);b.clip();
    mapCountry(b,layers,k);
    b.restore();
    b.strokeStyle=level<2?'#6b452c52':'#68442b89';
    b.lineWidth=clamp(.42+level*.065,.42,2.7)/k;b.stroke(roads);
    if(level>6){b.lineWidth=clamp(level*.052,.36,1.5)/k;b.strokeStyle='#f9e9bc';b.stroke(roads)}
    for(const [p,name] of streams){
      const main=name==='Mara';
      b.lineWidth=clamp(level*.11+(main?2:1.1),1,4.6)/k;
      b.strokeStyle=main?'#345d65':'#456f72';b.stroke(p);
    }
    b.strokeStyle='#465535d0';b.lineWidth=1.65/k;b.setLineDash([6/k,3/k]);b.stroke(border);
    b.restore();back=g;
  }
  function label(str,px,py,selected=false){
    c.font=(selected?'700 14px':'700 12px')+' Andika,Arial,sans-serif';
    const w=Math.ceil(c.measureText(str).width)+16,h=selected?30:24;
    for(const [l,t] of [[px+16,py-h/2],[px-w-16,py-h/2],[px-w/2,py-18-h],[px-w/2,py+17]]){
      if(l<6||l+w>W-6||t<4||t+h>H-8||labels.some(b=>b[0]<l+w&&b[2]>l&&b[1]<t+h&&b[3]>t))continue;
      labels.push([l-2,t-2,l+w+2,t+h+2]);
      c.beginPath();c.roundRect(l,t,w,h,4);c.fillStyle=selected?'#922e2a':'#fbf3def4';c.fill();
      c.fillStyle=selected?'#fffbee':'#20251f';c.textAlign='center';c.textBaseline='middle';c.fillText(str,l+w/2,t+h/2+.5);
      return;
    }
  }
  function badge(p,px,py,r,fill){
    c.save();c.translate(px,py);c.fillStyle=fill;c.beginPath();c.arc(0,0,r,0,Math.PI*2);
    c.shadowColor='#492f1b66';c.shadowBlur=4;c.shadowOffsetY=1;c.fill();c.shadowColor='transparent';
    c.strokeStyle='#fffae9';c.lineWidth=1.65;c.stroke();
    const key=lodgeNumber(p),subject=speciesInfo(p.species);
    if(subject&&r>7){
      animalFace(c,subject,0,0,r-1,schedule);
    }else if(key&&r>7){
      c.font='bold '+Math.round(Math.max(10,r*1.02))+'px Arial,sans-serif';c.fillStyle='#fffbf1';
      c.textBaseline='middle';c.textAlign='center';c.fillText(key,0,.5);
    }else if(r>7){c.scale(r/17,r/17);c.translate(-12,-12);c.lineWidth=2.1;c.lineCap='round';c.lineJoin='round';c.stroke(symbols[p.type]||symbols.track)}
    c.restore();
  }
  function draw(){
    queued=false;if(!model||!W||!H)return;
    if(!back)ground();
    c.setTransform(1,0,0,1,0,0);c.drawImage(back,0,0);c.scale(ratio,ratio);
    const {trip,items,origin,selected,traffic,start}=model;
    labels=[];points=[];
    const portraits=!layers.trail&&(model.subject||model.gallery);
    if(portraits){
      const compact=W<550||H<520;
      labels.push([W/2-(compact?117:185),0,W/2+(compact?117:185),compact?56:71],[W-68,0,W,72],[0,0,44,68]);
      if(H>260)labels.push([0,H-68,103,H]);
      if(H>308)labels.push([W-62,H-190,W,H]);
      if(H>420&&W>600)labels.push([W/2-195,H-84,W/2+195,H]);
    }else labels.push([W/2-175,5,W/2+175,60],[0,H-67,130,H],[W-70,0,W,84],[W-72,H-203,W,H]);
    if(layers.migrationFlow||layers.conservancies||layers.trail)labels.push([W/2-190,H-105,W/2+190,H]);
    if(trip?.route.length){
      const line=new Path2D();for(const p of trip.route)line.lineTo(X(p.x),Y(p.z));
      c.lineCap=c.lineJoin='round';
      c.lineWidth=6;c.strokeStyle='#fffae5';c.stroke(line);c.lineWidth=3.4;c.strokeStyle='#922e2a';c.stroke(line);
      if(trip.gap>40){const last=trip.route.at(-1);c.beginPath();c.moveTo(X(last.x),Y(last.z));c.lineTo(X(selected.x),Y(selected.z));c.setLineDash([3,4]);c.lineWidth=2;c.stroke();c.setLineDash([])}
    }
    if(layers.trail)traceInk(c,layers.trail.legs,X,Y);
    const vehicles=[];
    for(const p of layers.trail?[]:traffic||[]){
      const a=X(p.x),b=Y(p.z);
      if(vehicles.some(q=>Math.hypot(q[0]-a,q[1]-b)<58))continue;
      vehicles.push([a,b]);badge({type:'car'},a,b,9,'#64492c');
    }
    const named=layers.trail?new Set([selected!==origin&&selected]):new Set([selected,model.outings?null:origin,...items]);
    if(layers.trail){
      const marks=routePins(layers.trail,X,Y);
      for(const pin of marks){
        const {u,v}=pin;
        if(u<-12||u>W+12||v<0||v>H+24)continue;
        pinMark(c,pin);
        points.push({p:{...pin,journal:true},x:pin.a,y:pin.b,r:13});
        labels.push([pin.a-13,pin.b-13,pin.a+13,pin.b+13]);
      }
      for(const m of points){
        const n=labels.length;
        label(m.p.name,m.x,m.y,false);
        if(labels.length>n)m.box=labels.at(-1);
      }
    }
    const marks=[...named].filter(p=>p&&(!portraits||p===origin||(!p.card&&!model.subject?.ids.includes(p.id)))).map(p=>({p,x:X(p.x),y:Y(p.z)}));
    // Keep the three closely spaced arrival stops individually selectable
    // on a phone. A thin callout returns to the exact road position.
    // Separate the jeep and the camp when the whole reserve is in view.
    // Draw the leader from the actual road and leave all lodge pins in place.
    if(!layers.trail&&!model.outings&&items.some(p=>p.id==='sarova')){
      const car=marks.find(m=>m.p===origin),camp=marks.find(m=>m.p.id==='sarova'&&m.p!==origin);
      if(car&&camp&&Math.hypot(car.x-camp.x,car.y-camp.y)<36){
        c.beginPath();c.moveTo(car.x,car.y);
        const a=Math.hypot(car.x-camp.x,car.y-camp.y)>1?Math.atan2(car.y-camp.y,car.x-camp.x):-.6;
        car.x=camp.x+39*Math.cos(a);car.y=camp.y+39*Math.sin(a);
        c.lineTo(car.x,car.y);c.lineWidth=1.8;c.strokeStyle='#922e2a';c.stroke();
      }
    }
    if(model.outings){
      for(const m of marks){
        const q={'go-gate':[25,-15],'go-acacia':[-23,-21],'go-camp':[-3,26]}[m.p.id];
        if(!q)continue;
        const f=clamp((.07-k)/.05,0,1);
        c.beginPath();c.moveTo(m.x,m.y);
        m.x+=q[0]*f;m.y+=q[1]*f;
        c.lineTo(m.x,m.y);c.lineWidth=1.4;c.strokeStyle='#533221';c.stroke();
      }
    }
    if(!layers.trail&&k>fit*1.3)for(const p of places)if(!named.has(p)&&settled(p)){
      badge(p,X(p.x),Y(p.z),3,colour(p));
    }
    for(const m of marks){
      const {p,x:u,y:v}=m;
      if(u<-18||v<-18||u>W+18||v>H+18)continue;
      const front=p===selected||p===origin;
      m.r=front?16:model.outings?14:items.length>25&&k<fit*1.5?(lodgeNumber(p)?10:8):12;
      if(!front&&points.some(q=>Math.hypot(q.x-u,q.y-v)<(lodgeNumber(p)?q.r+m.r+1:19)))continue;
      points.push(m);labels.push([u-m.r-1,v-m.r-1,u+m.r+1,v+m.r+1]);
    }
    for(const m of [...points].reverse()){
      if(m.p.journal)continue;
      const {p,x:u,y:v,r}=m;
      badge(p===origin?{type:'car'}:p,u,v,r+(hover===p?2:0),p===selected?'#922e2a':p===origin?'#071F3B':colour(p));
    }
    for(const m of [...points].sort((a,b)=>+(b.p===hover)-+(a.p===hover))){
      if(m.p.journal)continue;
      const {p,x:u,y:v}=m,front=p===origin||p===selected||p===hover;
      const n=labels.length;
      if(front||W>500||k>fit*1.8)label(portraits&&p===origin?'You':p===origin&&p.id!=='current'?'You · '+p.name:p.name,u,v,front);
      if(labels.length>n)m.box=labels.at(-1);
    }
    if(portraits)portraitPins(c,{W,H,X,Y,items,labels,points,hover,selected,subject:model.subject,redraw:schedule});
    countryNames(c,layers,X,Y,W,H,k,labels);
    if(start){
      let s=0;
      for(let i=1;i<trip.route.length;i++){
        const a=trip.route[i-1],b=trip.route[i],d=Math.hypot(b.x-a.x,b.z-a.z);
        if(s+d>=start){
          const f=(start-s)/d;
          badge({type:'car'},X(a.x+f*(b.x-a.x)),Y(a.z+f*(b.z-a.z)),16,'#b44623');break;
        }
        s+=d;
      }
    }
    const unit=[20000,10000,5000,2000,1000,500,200,100,50].find(d=>d*k<110)??50;
    c.fillStyle='#2a3124';c.textAlign='left';c.font='bold 11px Andika,Arial';
    c.fillText(unit>=1000?unit/1000+' km':unit+' m',20,H-43);
    c.fillRect(20,H-37,unit*k,2);c.fillRect(20,H-40,2,5);c.fillRect(20+unit*k,H-40,2,5);
  }
  function hit(u,v){
    return points.find(({x,y,r,box:b})=>Math.hypot(x-u,y-v)<r+6||(b&&u>b[0]&&v>b[1]&&u<b[2]&&v<b[3]))?.p;
  }
  const coords=e=>{const box=canvas.getBoundingClientRect();return [e.clientX-box.left,e.clientY-box.top]};
  const touches=new Map();
  canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0018),...coords(e))};
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    const [u,v]=coords(e);touches.set(e.pointerId,[u,v]);
    drag={u,v,x,z,moved:touches.size>1};
  };
  canvas.onpointermove=e=>{
    const [u,v]=coords(e);
    if(!drag){
      const p=hit(u,v);if(hover!==p){hover=p;canvas.style.cursor=p?'pointer':'grab';schedule()}
      return;
    }
    touches.set(e.pointerId,[u,v]);
    if(touches.size>1){
      const [a,b]=touches.values(),gap=Math.hypot(a[0]-b[0],a[1]-b[1]);
      if(pinch&&gap>8)zoom(gap/pinch,(a[0]+b[0])/2,(a[1]+b[1])/2);
      pinch=gap;return;
    }
    if(Math.hypot(u-drag.u,v-drag.v)>4)drag.moved=true;
    if(drag.moved){x=drag.x+(drag.u-u)/k;z=drag.z+(drag.v-v)/k;limit();schedule()}
  };
  canvas.onpointerup=canvas.onpointercancel=e=>{
    const [u,v]=coords(e),click=drag&&!drag.moved&&e.type==='pointerup';
    touches.delete(e.pointerId);drag=null;pinch=null;
    if(!click)return;
    const p=hit(u,v);
    if(p?.journal){
      k=clamp(Math.max(k*2.5,fit*18),fit,fit*60);
      x=p.x;z=p.z;limit();draw();return;
    }
    if(p){if(p!==model.origin)choose(p);return}
    const a=x+(u-W/2)/k,b=z+(v-H/2)/k;
    const q=pickRoad(a,b);
    if(Math.hypot(a-q.x,b-q.z)*k<20)choose(q);
    else zoom(1.7,u,v);
  };
  // Re-measure the visible map whenever the destination panel changes height.
   const studyResize=()=>{
     const size=canvas.getBoundingClientRect();
     if(!k||!model||!size.width||!size.height||(Math.abs(size.width-W)<.25&&Math.abs(size.height-H)<.25))return;
     const f=k/fit;
     measure();k=f*fit;
     if(model.selected&&(Y(model.selected.z)<28||Y(model.selected.z)>H-28)){
       x=model.selected.x;z=model.selected.z;
     }
     limit();draw();
   };
   if(typeof ResizeObserver==='function')new ResizeObserver(studyResize).observe(canvas);
   return {reset,zoom,fitTrail,resize:reset,layers(value){layers={...value};back=null;draw()},draw(modelIn,reveal=false){
    model=modelIn;
    if(!k)reset();
    if(reveal&&model.selected){
      const {x:a,z:b}=model.selected;
      if(isStay(model.selected)&&!layers.trail&&model.origin){
        const d=Math.hypot(a-model.origin.x,b-model.origin.z);
        if(d>1&&d*k<53){
          k=clamp(Math.min(W,H)*.43/d,k,fit*60);
          x=(a+model.origin.x)/2;z=(b+model.origin.z)/2;limit();
        }
      }
      if(X(a)<98||X(a)>W-98||Y(b)<68||Y(b)>H-68){x=a;z=b;limit()}
    }
    draw();
  }};
}
