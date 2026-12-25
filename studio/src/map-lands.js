import {areas} from './areas.js';
import {rivers,clamp} from './reserve.js';

const wash=['#19795e','#955742','#307147','#9a6518','#7b4662','#6c5a23','#765338','#557776','#773662','#80773b','#a0653e'];
const captions=[
  ['MARA   TRIANGLE',-48700,-2430,.21],
  ['NATIONAL   RESERVE',-21300,3100,.16],
  ['T A N Z A N I A',-41500,14800,.4],
  ['SERENGETI',-33400,19900,.36],
  ['S I A N A',5280,5350,.54]
];
// Each corridor represents the broad direction shown in the traveller’s
// maps. Its shape is illustrative. Sightings and moving herds never read it.
const paths=[
 [[-53400,9200],[-48400,4250],[-41300,-2550],[-42200,-12950]],
 [[-33800,14400],[-29400,8000],[-24000,1200],[-26800,-7480]],
 [[-13900,22700],[-19500,16500],[-14600,8550],[-16600,1240]]
];
function stroke(c,f,width){
  c.strokeStyle=f;c.lineWidth=width;c.stroke();
}
export function mapCountry(c,{conservancies,migrationFlow},k){
  if(conservancies){
    for(const [i,a] of areas.entries()){
      const color=wash[i];
      for(const ring of a.rings){
        c.beginPath();
        for(const [x,z] of ring)c.lineTo(x,z);
        c.closePath();c.fillStyle=color+'3e';c.fill();
        stroke(c,color+'c4',1.05/k);
      }
    }
  }
  if(migrationFlow){
    const scale=clamp(k*670,5,11);
    for(const [a,b,d,e] of paths){
      c.save();c.lineCap='round';c.beginPath();
      c.moveTo(...a);c.bezierCurveTo(...b,...d,...e);
      stroke(c,'#fdf3c995',scale*.98/k);
      c.setLineDash([scale*1.6/k,scale*.94/k]);
      stroke(c,'#a3461bda',scale*.49/k);
      c.setLineDash([]);
      c.translate(...e);c.rotate(Math.atan2(e[1]-d[1],e[0]-d[0]));
      c.scale(scale/k,scale/k);
      c.beginPath();c.moveTo(1.08,0);c.lineTo(-1.32,-1.02);
      c.lineTo(-.84,0);c.lineTo(-1.32,1.02);c.closePath();
      stroke(c,'#fcf0c9',.45);c.fillStyle='#9c4119';c.fill();c.restore();
    }
  }
}

function caption(c,str,x,z,angle,font,colour){
  c.save();c.translate(x,z);c.rotate(angle);
  c.font=font;c.textAlign='center';c.textBaseline='middle';
  c.lineWidth=2.7;c.lineJoin='round';c.strokeStyle='#fdf5d3be';c.strokeText(str,0,0);
  c.fillStyle=colour;c.fillText(str,0,0);c.restore();
}

const streams=[];
for(const name of ['Mara','Talek','Sand','Olare Orok']){
  const river=rivers.filter(q=>q.name===name).sort((a,b)=>b.points.length-a.points.length);
  for(const r of river){
    if(r.points.length<42)continue;
    for(let i=11;i<r.points.length-9;i+=34){
      const [x,z]=r.points[i],[a,b]=r.points[i-9],[u,v]=r.points[i+9];
      let turn=Math.atan2(v-b,u-a);
      if(Math.abs(turn)>Math.PI*.5)turn-=Math.sign(turn)*Math.PI;
      streams.push([name+' River',x,z,turn]);
    }
  }
}
export function countryNames(c,layers,X,Y,W,H,k,labels){
  const room=(x,y,w,h)=>{
    if(x-w<8||x+w>W-9||y-h<6||y+h>H-17||x>W-77&&y>H-210)return false;
    return !labels.some(([a,b,u,v])=>a<x+w&&u>x-w&&b<y+h&&v>y-h);
  };
  const size=clamp(k*1340,10,16);
  const print=(str,x,z,a=0,color='#384122',bold=false)=>{
    const width=str.length*size*.29;
    const h=7+width*Math.abs(Math.sin(a));
    if(!room(x,z,width,h))return false;
    caption(c,str,x,z,a,(bold?'600 ':'italic ')+size+'px Georgia',color);
    labels.push([x-width-2,z-h-1,x+width+2,z+h+1]);
    return true;
  };
  if(layers.conservancies){
    for(const [i,area] of areas.entries()){
      const {name,label:[x,z],box:[a,b,u,v]}=area;
      if((u-a)*k<name.length*4)continue;
      for(const [dx,dz] of [[0,0],[0,18],[0,-18],[26,0],[-26,2],[6,32],[-4,-33]]){
        const s=X(x)+dx,t=Y(z)+dz;
        if(s<X(a)||s>X(u)||t<Y(b)||t>Y(v))continue;
        if(print(name,s,t,0,wash[i],true))break;
      }
    }
  }else if(k<.035)print('MARA  NORTH',X(-20500),Y(-31700),-.014);
  if(k<.042){
    for(const [name,x,z,a] of captions)print(name,X(x),Y(z),a);
  }
  if(W<490&&k<.012)return;
  const done=new Map();
  for(const [name,x,z,a] of streams){
    const sx=X(x),sy=Y(z)-11,previous=done.get(name);
    if(previous&&previous.some(p=>Math.hypot(p[0]-sx,p[1]-sy)<425))continue;
    if(!room(sx,sy,3.3*name.length,9+32*Math.abs(Math.sin(a))))continue;
    caption(c,name,sx,sy,a,'italic 12px Georgia','#165567');
    labels.push([sx-39,sy-13,sx+39,sy+13]);
    if(!previous)done.set(name,[[sx,sy]]);else previous.push([sx,sy]);
  }
}
