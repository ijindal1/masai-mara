import {placeFrames} from './place-frames.js';
import {lookup,fieldStops,speciesInfo} from './guide-search.js';
import {places} from './reserve.js';

const order=['lion','elephant','giraffe','zebra','leopard','wildebeest','hippo','gazelle','crocodile','hyena'];
// Use different viewing areas for neighbouring species in the overview.
// Choosing a picture opens the other habitats as well.
export function animalCards(){
 return order.map(key=>{
   const subject=lookup(key),options=fieldStops(places,subject);
   const p=options.find(q=>q.id===({hippo:'wild8',gazelle:'wild13'})[key])||options[0];
   return {...p,card:subject};
 });
}
export const portrait=subject=>placeFrames['animal-'+subject.key];
export function animalButton(p,select){
 const {card:s}=p,b=document.createElement('button');
 b.type='button';b.className='animalChoice';b.dataset.stop=p.id;b.dataset.animal=s.key;
 const img=new Image();img.alt='';img.src=portrait(s);
 const label=document.createElement('span'),place=document.createElement('small');
 label.textContent=s.label;place.textContent=p.name;
 b.append(img,label,place);b.onclick=e=>select(p,e.detail===0);
 return b;
}
export function areaPortrait(p,subject){
 const s=subject||speciesInfo(p.species);
 if(!s)return;
 const img=new Image();img.alt='';img.className='areaPortrait';img.src=subject||p.panorama?placeFrames[p.id]||portrait(s):portrait(s);
 return img;
}

// Map images come from the same rendered encounters as the directory.
// A leader goes back to the real road point when two nearby pins need room.
const images=new Map();
function face(subject,redraw){
 if(!images.has(subject.key)){
   const img=new Image();
   img.onload=redraw;img.src=portrait(subject);images.set(subject.key,img);
 }
 const img=images.get(subject.key);
 return img.complete&&img.naturalWidth?img:null;
}
export function animalFace(c,s,x,y,r,redraw){
 const img=face(s,redraw);
 if(!img)return;
 const size=img.naturalHeight,w=img.naturalWidth;
 const focus=({giraffe:.43,elephant:.59,lion:.416,leopard:.647,crocodile:.644,gazelle:.436})[s.key]||.5;
 const start=Math.max(0,Math.min(w-size,w*focus-size/2));
 c.save();c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.clip();
 c.drawImage(img,start,0,size,size,x-r,y-r,r*2,r*2);
 c.restore();
}

const dirs={
 lion:[.1,.87],elephant:[-.9,-.4],giraffe:[.89,-.55],zebra:[-.95,.17],leopard:[.91,-.75],
 wildebeest:[-1,-.15],gazelle:[-.67,-.79],hippo:[.25,.7],crocodile:[-.8,.65],hyena:[1,.26]
};
const overlap=(a,b)=>Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
export function portraitPins(c,{W,H,items,X,Y,labels,points,hover,selected,subject,redraw}){
 const small=W<=510||H<450,tiny=H<300||W<355;
 const r=tiny?15:small?19:W<810||H<640?23:27;
 const font=tiny?10:small?11:13,cap=tiny?18:small?20:24;
 c.save();
 c.font='700 '+font+'px Andika,Arial,sans-serif';
 c.textAlign='center';c.textBaseline='middle';
 const pins=[];
 labels.push([0,H-(W<535?33:22),W,H]);
 const onMap=items.filter(p=>p.card||subject?.ids.includes(p.id));
 const each=onMap.map(p=>({
   p,u:X(p.x),v:Y(p.z),s:p.card||subject,title:p.card?.label||p.name
 })).filter(({u,v})=>u>=-6&&v>=-6&&u<W+6&&v<H+6);
 each.sort((a,b)=>Number(b.p===selected)-Number(a.p===selected)||a.v-b.v);
 for(const m of each){
   const {s,p,u,v,title}=m;
   const w=Math.max(Math.ceil(c.measureText(title).width)+(small?11:17),r*2+3),h=r*2+cap-3;
   let score=Infinity;
   const [dx,dy]=dirs[s.key]||[0,-1];
   const spread=small?33:51;
   const radius=p.card?spread:0;
   function trial(a,b){
     const x=Math.round(Math.max(w/2+4,Math.min(W-w/2-5,a))),y=Math.round(Math.max(r+5,Math.min(H-r-cap-6,b)));
     const box=[x-w/2-3,y-r-4,x+w/2+3,y+r+cap];
     let vcost=0;
     for(const other of labels)vcost+=overlap(box,other);
     const cost=vcost*290+(x-u-dx*radius)**2+(y-v-dy*radius)**2+.27*((x-u)**2+(y-v)**2);
     if(cost<score){score=cost;Object.assign(m,{x,y,w,h,box,collision:vcost})}
   }
   trial(u+dx*radius,v+dy*radius);trial(u,v);
   for(let j=1;j<=13;j++){
     const step=j*(small?10:14);
     for(let i=0;i<24;i++){
       const a=i*Math.PI/12;
       trial(u+Math.cos(a)*step,v+Math.sin(a)*step);
     }
     if(j>5&&m.collision===0)break;
   }
   if(m.collision>w*cap*.35&&p!==selected)continue;
   labels.push(m.box);pins.push(m);
 }
 for(const {x,y,u,v,p} of pins){
   if(Math.hypot(x-u,y-v)<r+3)continue;
   const ink=p===selected?'#97352a':'#394831';
   c.strokeStyle='#fcf5deeb';c.lineWidth=3.2;c.beginPath();c.moveTo(u,v);c.lineTo(x,y);c.stroke();
   c.strokeStyle=ink;c.lineWidth=1.05;c.stroke();c.fillStyle=ink;
   c.beginPath();c.arc(u,v,3.3,0,Math.PI*2);c.fill();c.strokeStyle='#fff5da';c.lineWidth=1;c.stroke();
 }
 for(const pin of pins){
   const {x,y,s,p,title,w,box}=pin,active=p===selected||hover===p;
   const ink=active?'#922e2a':'#22382b';
   c.save();c.shadowColor='#39261254';c.shadowBlur=6;c.shadowOffsetY=2;
   c.fillStyle=active?'#922e2a':'#fff9eb';
   c.beginPath();c.arc(x,y,r+2.65,0,2*Math.PI);c.fill();c.shadowColor='transparent';
   c.strokeStyle=active?'#fff9eb':'#243a2b';c.lineWidth=1.25;c.stroke();
   animalFace(c,s,x,y,r,redraw);
   const top=y+r-5;
   c.fillStyle=ink;c.beginPath();c.roundRect(x-w/2,top,w,cap,cap*.38);c.fill();
   c.fillStyle='#fffcf1';c.fillText(title,x,top+cap*.5-.25);
   c.restore();
   points.push({p,x,y,r,box});
 }
 c.restore();
}
