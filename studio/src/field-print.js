import {tripStorage} from './storage.js';
import {mapped,rivers,boundary,clamp} from './reserve.js';
import {glyphs} from './cartography.js';
import {roll,pageShots,chooseShots,labelShot,pageReply,limited} from './album.js';
import {loop,palette} from './beads.js';
import {frameTrail,traceInk,trailSummary} from './trackbook.js';
import {routePins,pinMark} from './route-pins.js';
import './field-print.css';

// A souvenir of the visitor's own route and photographs. The paper
// drawing uses only the geographic vectors and the visitor's local trail.
const $=id=>document.getElementById(id);
const ink='#203d34',brown='#9b502d',paper='#f8f2e4',white='#fffdf5';
const box=(c,x,y,w,h,r=0)=>{c.beginPath();c.roundRect(x,y,w,h,r)};
function rule(c,x,y,d,color='#75533370'){
  c.fillStyle=color;c.fillRect(x,y,d,1.65);
}
function text(c,str,x,y,font,color=ink,align='left',width=2300){
  c.font=font;c.textAlign=align;c.textBaseline='alphabetic';c.fillStyle=color;
  c.fillText(str,x,y,width);
}
function compass(c,x,y){
  c.save();c.translate(x,y);c.strokeStyle=ink;c.fillStyle=paper;c.lineWidth=2.4;
  c.beginPath();c.arc(0,0,30,0,Math.PI*2);c.fill();c.stroke();
  c.beginPath();c.moveTo(0,-33);c.lineTo(14,22);c.lineTo(0,14);c.lineTo(-14,22);c.closePath();c.stroke();
  c.fillStyle=ink;c.beginPath();c.moveTo(0,-33);c.lineTo(0,14);c.lineTo(-14,22);c.closePath();c.fill();
  text(c,'N',0,-43,'bold 28px Georgia',ink,'center');c.restore();
}
function mapArt(c,book,w,h){
  const {x,z,k}=frameTrail(book.legs,w*.754,h*.71,w<1000?950:2700)
    ??{x:-28000,z:-6900,k:Math.min(w/88000,h/56000)};
  const X=a=>w*.5+(a-x)*k,Y=b=>h*.52+(b-z)*k;
  c.save();box(c,0,0,w,h);c.clip();
  const paperTint=c.createLinearGradient(0,0,w,h);
  paperTint.addColorStop(0,'#eedfb8');paperTint.addColorStop(.48,'#f2e4bd');paperTint.addColorStop(1,'#ecd59f');
  c.fillStyle=paperTint;c.fillRect(0,0,w,h);
  const poly=line=>{
    for(const [i,[u,v]] of line.entries()){
      if(i===0)c.moveTo(X(u),Y(v));else c.lineTo(X(u),Y(v));
    }
  };
  c.beginPath();poly(boundary);c.closePath();c.fillStyle='#8997584a';c.fill();
  c.setLineDash([12,9]);c.strokeStyle='#4f623d9c';c.lineWidth=2.1;c.stroke();c.setLineDash([]);
  c.lineJoin=c.lineCap='round';c.beginPath();
  for(const road of mapped)poly(road);
  c.strokeStyle='#75523570';c.lineWidth=clamp(k*21,.81,4.5);c.stroke();
  c.beginPath();
  for(const r of rivers)poly(r.points);
  c.lineWidth=clamp(k*45,2.6,9);c.strokeStyle='#4e8398';c.stroke();
  // A light square grid, scale bar and north arrow are part of the print.
  const unit=[20000,10000,5000,2000,1000,500,200,100,50].find(v=>v*k<188)||50;
  const gap=unit*k;
  c.beginPath();
  for(let i=X(0)%gap;i<w;i+=gap){c.moveTo(i,0);c.lineTo(i,h)}
  for(let i=Y(0)%gap;i<h;i+=gap){c.moveTo(0,i);c.lineTo(w,i)}
  c.strokeStyle='#4c614830';c.lineWidth=1.5;c.stroke();
  const captions=[[0,0,145,152],[0,h-119,245,h],[w-187,0,w,69]];
  compass(c,78,94);
  c.fillStyle=ink;c.fillRect(44,h-48,gap,4);c.fillRect(44,h-60,4,17);c.fillRect(44+gap,h-60,4,17);
  text(c,unit>999?unit/1000+' km':unit+' m',46,h-70,'600 25px Arial');
  text(c,'K E N Y A',w-38,55,'600 27px Arial',ink,'right');
  traceInk(c,book.legs,X,Y,1.79);
  const stops=routePins(book,X,Y,1.82);
  for(const p of stops){
    pinMark(c,p,1.82);
    captions.push([p.a-24,p.b-24,p.a+24,p.b+24]);
  }
  function caption(p){
    const {a,b}=p;
    c.font='600 26px Arial';
    const width=Math.min(c.measureText(p.name).width+27,w*.5);
    for(const [x,y] of [[a+32,b-23],[a-width-32,b-23],[a-width/2,b-73],[a-width/2,b+49],[a-width+10,b-73],[a+8,b+39]]){
      if(x<9||x+width>w-8||y<7||y+46>h-8||captions.some(([l,t,r,d])=>l<x+width&&r>x&&t<y+46&&d>y))continue;
      captions.push([x-5,y-5,x+width+5,y+51]);
      c.fillStyle=white;box(c,x,y,width,46,6);c.fill();
      text(c,p.name,x+12,y+32,'600 26px Arial',ink,'left',width-24);break;
    }
  }
  for(const p of stops)caption(p);
  c.lineWidth=3;c.strokeStyle='#827450a6';c.strokeRect(0,0,w,h);
  c.restore();
}

function mounted(c,frame,x,y,w,h,angle){
  const {picture:img,name,caption}=frame;
  c.save();c.translate(x+w/2,y+h/2);c.rotate(angle);c.translate(-w/2,-h/2);
  c.fillStyle=white;c.shadowColor='#2e321c35';c.shadowBlur=19;c.shadowOffsetY=7;
  c.fillRect(0,0,w,h);c.shadowColor='transparent';
  const fw=w-32,fh=h-109;
  const ratio=Math.min(fw/img.width,fh/img.height);
  const dw=img.width*ratio,dh=img.height*ratio;
  c.save();c.beginPath();c.rect(16,16,fw,fh);c.clip();
  c.drawImage(img,(w-dw)/2,16+(fh-dh)*.5,dw,dh);c.restore();
  text(c,name,24,h-50,'italic 38px Newsreader, Georgia',ink,'left',w-48);
  text(c,caption,25,h-19,'22px Arial','#695d47','left',w-50);
  c.restore();
}
function pattern(c,strip=false){
  const seq=loop();
  if(!seq.length)return;
  const x=strip?25:1728,y=strip?21:197,r=10.6;
  c.strokeStyle='#8d7852';c.lineWidth=2.8;c.beginPath();c.moveTo(x-21,y);c.lineTo(x+23*23+21,y);c.stroke();
  for(const [j,i] of seq.entries()){
    c.fillStyle='#'+palette[i][1].toString(16).padStart(6,'0');
    box(c,x+23*j-r,y-11.5,2*r,23,5);c.fill();
    c.strokeStyle='#443d3038';c.lineWidth=1.6;c.stroke();
    c.fillStyle='#ffffff54';c.fillRect(x+23*j-r+4,y-7,10,3);
  }
  if(strip)return;
  text(c,'T A L E K     /     M Y   B E A D W O R K',2268,155,'600 21px Arial',brown,'right');
}

function draw(c,book,frames,note){
  const W=2400,H=1700;
  c.save();c.fillStyle=paper;c.fillRect(0,0,W,H);
  text(c,'M Y    F I E L D    J O U R N A L        /        K E N Y A     2 0 1 6',108,102,'600 24px Arial',brown);
  text(c,'Masai Mara',98,236,'500 147px Newsreader, Georgia');
  if(loop().length)pattern(c);
  else{
    c.save();c.translate(2145,90);c.scale(5.6,5.6);c.strokeStyle=brown;c.lineWidth=.74;
    const stamp=book.totals.flight>0?'balloon':book.totals.foot>0?'camp':book.totals.jeep>0?'car':'savanna';
    c.stroke(new Path2D(glyphs[stamp]));c.restore();
  }
  rule(c,106,275,2188);
  const mw=frames.length?1256:2188;
  c.save();c.translate(106,321);mapArt(c,book,mw,909);c.restore();
  text(c,trailSummary(book),105,1292,'36px Baskerville, Georgia',ink,'left',mw);
  text(c,'The lines trace my journey. Gaps mark places I skipped ahead.',107,1330,'23px Arial','#665b45');
  if(frames.length===1)mounted(c,frames[0],1419,336,855,926,.018);
  if(frames.length===2){
    if(frames.every(f=>f.picture.height>f.picture.width)){
      mounted(c,frames[0],1408,399,419,826,-.026);mounted(c,frames[1],1849,389,419,826,.024);
    }else{
      mounted(c,frames[0],1414,314,857,487,-.015);mounted(c,frames[1],1414,847,857,487,.013);
    }
  }
  if(frames.length===3){
    mounted(c,frames[0],1410,312,861,561,.012);
    mounted(c,frames[1],1400,914,419,420,-.03);mounted(c,frames[2],1853,904,419,420,.027);
  }
  rule(c,106,1397,2188);
  if(note){
    const words=note.split(/\s+/);
    c.font='italic 54px Newsreader,Georgia';
    let top='';
    while(words.length&&(!top||c.measureText(top+' '+words[0]).width<2125))top+=(top?' ':'')+words.shift();
    text(c,top,107,words.length?1467:1494,c.font,ink,'left',2186);
    text(c,words.join(' '),107,1527,c.font,ink,'left',2186);
  }
  if(pageReply())text(c,'Naserian   /   “'+pageReply()+'”',107,1566,'27px Andika,Arial','#79523a','left',2185);
  rule(c,106,1580,2188);
  text(c,'Geography © OpenStreetMap contributors    /    openstreetmap.org/copyright    /    ODbL',107,1623,'23px Arial','#685b45');
  text(c,'MASAI MARA     /     A SIMULATED JOURNEY',2291,1623,'600 21px Arial','#685b45','right');
  c.restore();
}

export function printMaker(book){
  const pane=$('letter'),list=$('chooseFrames'),field=$('inscription'),preview=$('previewPage'),save=$('saveLetter');
  const c=preview.getContext('2d',{alpha:false});
  const note=$('fieldNote'),mini=$('fieldMap'),beads=$('myBeads');
  const key='engine-off.mara.line.1';
  try{field.value=note.value=(tripStorage.getItem(key)||'').slice(0,note.maxLength)}catch{}
  $('noteSaved').hidden=!note.value.trim();
  function sync(source){
    const other=source===field?note:field;
    if(other.value!==source.value)other.value=source.value;
    try{
      if(source.value.trim())tripStorage.setItem(key,source.value);
      else tripStorage.removeItem(key);
      $('noteSaved').hidden=!source.value.trim();
      $('noteWarning').hidden=true;
    }catch{
      $('noteSaved').hidden=true;
      $('noteWarning').hidden=false;
    }
  }
  for(const input of [note,field])input.addEventListener('input',()=>sync(input));
  let queue=[],cards=[],images=[],request=0,generation=0;
  pane.addEventListener('close',()=>{generation++;cards=images=queue=[];list.replaceChildren()});
  function redraw(){
    if(!pane.open)return;
    draw(c,book,queue.map(i=>images[i]).filter(Boolean),field.value.trim());
    save.disabled=false;
    cards.forEach(({choice,cover},i)=>{
      const order=queue.indexOf(i);
      choice.setAttribute('aria-pressed',String(order!==-1));
      choice.lastElementChild.textContent=order<0?'':String(order+1);
      cover.textContent=order===0?'Cover':'Make cover';
      cover.disabled=order===0;
    });
    $('pickText').textContent=cards.length?'Select up to three photos. The cover goes first.':'You can save your trail now or add a photo later.';
    $('replyOnPage').hidden=!pageReply();
    $('replyOnPage').textContent='Naserian  ·  “'+pageReply()+'”';
    $('printLimit').textContent=limited()||!$('noteWarning').hidden?'Storage unavailable. Download a copy before leaving.':'Saved in this browser. Download a copy to keep.';
  }
  const refresh=()=>{
    save.disabled=true;
    cancelAnimationFrame(request);request=requestAnimationFrame(redraw);
  };
  const pick=()=>{
    chooseShots(queue.map(i=>images[i]));
    refresh();
  };
  field.oninput=refresh;
  save.onclick=()=>{
    if(save.disabled)return;
    chooseShots(queue.map(i=>images[i]));
    const a=document.createElement('a');a.download='My-Masai-Mara-journal.jpg';
    a.href=preview.toDataURL('image/jpeg',.947);a.click();
  };
  $('makePrint').onclick=async()=>{
    list.replaceChildren();save.disabled=true;images=[];queue=[];cards=[];
    const edition=++generation;
    c.fillStyle=paper;c.fillRect(0,0,preview.width,preview.height);
    pane.showModal();pane.scrollTop=0;
    const shots=await Promise.all(roll.map(async shot=>{
      const picture=new Image();picture.alt='';picture.src=shot.url;
      try{await picture.decode()}catch{return null}
      return {...shot,picture,caption:labelShot(shot)};
    }));
    if(!pane.open||edition!==generation)return;
    images=shots.filter(Boolean);
    for(const [i,shot] of images.entries()){
      const tile=document.createElement('div');
      const choice=document.createElement('button'),cover=document.createElement('button');
      choice.setAttribute('aria-label',shot.name+' · Photo '+(i+1));
      choice.append(shot.picture,document.createElement('span'));
      cover.className='setCover';
      cover.setAttribute('aria-label','Make '+shot.name+' the cover, photo '+(i+1));
      tile.append(choice,cover);cards.push({choice,cover});list.append(tile);
      choice.onclick=()=>{
        if(queue.includes(i))queue=queue.filter(n=>n!==i);
        else {if(queue.length===3)queue.pop();queue.push(i)}
        pick();
      };
      cover.onclick=()=>{queue=[i,...queue.filter(n=>n!==i)].slice(0,3);pick()};
    }
    queue=pageShots().map(shot=>images.findIndex(p=>p.id===shot.id)).filter(i=>i>=0);
    refresh();
  };
  return ()=>{
    const hasTrail=!!book.legs.length;
    $('myJourney').hidden=!hasTrail&&!roll.length&&!note.value.trim()&&!pageReply();
    if($('myJourney').hidden)return;
    $('openTrail').querySelector('span').textContent=hasTrail?'My trail':'The Mara';
    $('openTrail').querySelector('small').textContent=hasTrail?trailSummary(book):'Open the reserve map';
    mapArt(mini.getContext('2d'),book,mini.width,mini.height);
    beads.hidden=!loop().length;
    if(!beads.hidden){
      const pen=beads.getContext('2d');
      pen.clearRect(0,0,beads.width,beads.height);pattern(pen,true);
    }
  };
}
