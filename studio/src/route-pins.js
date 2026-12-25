import {openingPoint,places} from './reserve.js';
import {HERD} from './route.js';
import {inks} from './trackbook.js';

const tree={...openingPoint(HERD-19),name:'The picnic tree',id:'tree'};
const landmarks=[tree,...places];
export function nearStop([x,z]){
  let nearest=Infinity,place;
  for(const p of landmarks){
    const d=Math.hypot(x-p.x,z-p.z);
    if(d>=nearest||d>(p.species?850:p.id==='tree'?260:235))continue;
    nearest=d;place=p;
  }
  if(place)return {id:place.id,name:place.id==='sarova'?'Sarova Mara Camp':place.name};
}
const labels={jeep:'Game drive',foot:'On foot',flight:'Balloon flight'};
// Keep repeat visits to the same place together. Give arrivals their
// original order, even if three of them share a bend on a small map.
export function routePins(book,X,Y,size=1){
  const pins=[];
  for(const {line,mode} of book.legs)for(const point of [line[0],line.at(-1)]){
    const [x,z]=point,u=X(x),v=Y(z),place=nearStop(point);
    const close=pins.some(q=>place?q.id===place.id:!q.id&&q.mode===mode&&Math.hypot(q.x-x,q.z-z)<1300);
    if(close)continue;
    if(!place&&Math.hypot(line.at(-1)[0]-line[0][0],line.at(-1)[1]-line[0][1])<100)continue;
    pins.push({n:pins.length+1,name:place?.name||labels[mode],id:place?.id,x,z,u,v,mode});
  }
  if(!pins.length&&book.legs.length){
    const {mode,line}=book.legs[0],[x,z]=line[0];
    pins.push({n:1,name:labels[mode],x,z,u:X(x),v:Y(z),mode});
  }
  const used=[];
  for(const pin of pins){
    const {u,v}=pin;
    const dirs=[[10,-18],[-14,15],[-13,-19],[17,16],[33,-4],[-33,1],[2,44],[-3,-47]];
    let aim;
    for(const [dx,dy] of dirs){
      const a=u+dx*size,b=v+dy*size;
      if(used.every(q=>Math.hypot(q.a-a,q.b-b)>size*27)){aim=[a,b];break}
    }
    pin.show=!!aim;
    if(aim){[pin.a,pin.b]=aim;used.push(pin)}
  }
  return used;
}

export function pinMark(c,p,f=1){
  const {u,v,n,mode}=p;
  const {a:x,b:y}=p;
  const ang=Math.atan2(y-v,x-u),normalX=Math.sin(ang)*6.8*f,normalY=-Math.cos(ang)*6.8*f;
  c.save();
  c.strokeStyle='#fff9ea';c.fillStyle=inks[mode];
  c.lineWidth=2*f;
  c.beginPath();c.moveTo(u,v);c.lineTo(x+normalX,y+normalY);c.lineTo(x-normalX,y-normalY);
  c.closePath();c.stroke();c.fill();
  c.beginPath();c.arc(x,y,11.8*f,0,Math.PI*2);c.stroke();c.fill();
  c.fillStyle='#fff9ea';c.font='600 '+Math.round((n>99?9:12)*f)+'px Arial';
  c.textAlign='center';c.textBaseline='middle';c.fillText(n,x,y+.65*f);c.restore();
}
