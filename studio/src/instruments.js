import * as T from 'three';

function print(width,height,draw){
  const page=document.createElement('canvas');page.width=width;page.height=height;
  const c=page.getContext('2d');c.fillStyle='#101314';c.fillRect(0,0,width,height);
  c.fillStyle='#e6e1ca';c.textAlign='center';c.textBaseline='middle';
  draw(c);
  const map=new T.CanvasTexture(page);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  return map;
}
const sweep=4.56;
const {sin,cos}=Math;
function dial(c,left){
  c.translate(256,256);
  c.font='bold 36px sans-serif';
  const count=left?45:35;
  for(let i=0;i<=count;i++){
    const a=sweep*(i/count-.5);
    const long=!(i%5),size=long?25:10;
    c.fillStyle=!left&&i>24?'#ef653d':'#f7f1d8';
    if(long)c.fillText((left?4:.2)*i,sin(a)*162,-cos(a)*162);
    c.save();c.rotate(a);
    c.fillRect(long?-3:-2,-223,long?6:4,size);c.restore();
  }
  c.fillStyle='#e4e6cc';
  c.font='22px sans-serif';
  c.fillText(left?'km/h':'× 1000',0,-79);
  c.fillText(left?'':'r/min',0,-54);
  if(left){
    c.fillStyle='#030404';c.fillRect(-97,69,194,53);
    for(let i=0;i<6;i++){
      c.fillStyle=i===5?'#dacaa6':'#393b3d';c.fillRect(-93+31*i,72,28,47);
      c.fillStyle=i===5?'#24211f':'#faf3de';c.font='bold 36px monospace';
      c.fillText('783461'[i],-79+31*i,96);
    }
  }else{
    c.fillStyle='#95b5ab';c.font='23px sans-serif';c.fillText('DIESEL',0,126);
  }
  const rim=c.createRadialGradient(0,0,145,0,0,250);
  rim.addColorStop(0,'#08091000');rim.addColorStop(1,'#040911b2');
  c.fillStyle=rim;c.fillRect(-256,-256,512,512);
}
function controls(c){
  c.font='bold 23px sans-serif';
  c.fillText('FM',78,48);c.fillText('AM',78,81);
  c.fillText('SCAN',429,52);c.fillText('TUNE',429,90);
  c.fillStyle='#778276';c.fillRect(133,21,225,76);c.fillStyle='#12221c';
  c.font='bold 56px monospace';c.fillText(' 92.6',259,60);
  c.font='20px sans-serif';c.fillText('FM',159,69);
  c.fillStyle='#ebedd4';c.font='18px sans-serif';
  for(let i=0;i<6;i++)c.fillText(i+1,165+i*32,113);
  c.fillStyle='#222629';c.fillRect(11,153,490,142);
  c.fillStyle='#639dc8';c.fillRect(106,201,148,7);
  c.fillStyle='#c4795a';c.fillRect(254,201,146,7);
  c.fillStyle='#dedbcc';c.font='19px sans-serif';c.fillText('A/C',58,201);
  for(let i=0;i<4;i++)c.fillText(i+1,116+92*i,238);
  c.fillStyle='#08090a';c.fillRect(83,184,336,7);c.fillRect(83,250,336,8);
  c.fillStyle='#d9dbc3';c.font='19px sans-serif';c.fillText('FAN',56,250);
}
export function instrumentPanel(jeep,{box,pipe,black,rubber,trim,steel,lip,copper}){
  // Three small panels share their ink with their own backlight, avoiding
  // floating labels. Hands rotate in millimetres above the actual dial.
  const ink=[],hands=[];
  function plate(map,g,x,y,z){
    const finish=new T.MeshStandardMaterial({roughness:.49,color:0xd7d7cf,map,emissiveMap:map,emissive:0xf4914e});
    const item=new T.Mesh(g,finish);jeep.add(item);
    item.position.set(x,y,z);ink.push(finish);
  }
  for(let i=0;i<2;i++){
    const x=.315+i*.207,y=1.337;
    pipe(black,[x,y,-.434],[x,y,-.422],.094,.094,44);
    pipe(steel,[x,y,-.424],[x,y,-.419],.089,.088,44);
    plate(print(512,512,c=>dial(c,!i)),new T.CircleGeometry(.0835,44),x,y,-.418);
    const hand=new T.Mesh(new T.BoxGeometry(.0031,.078,.003).translate(0,.029,0),copper);
    hand.position.set(x,y,-.415);jeep.add(hand);hands.push(hand);
    pipe(black,[x,y,-.42],[x,y,-.408],.0102,.0083,14);
    pipe(steel,[x,y,-.408],[x,y,-.407],.0053,.0055,14);
  }
  box(black,[0,1.182,-.426],[.267,.163,.027],.008);
  plate(print(512,301,controls),new T.PlaneGeometry(.247,.145),0,1.182,-.411);
  for(let i=0;i<6;i++){
    const x=(i-2.5)*.016;
    box(rubber,[x,1.189,-.408],[.014,.011,.009],.002);
  }
  for(let i of [-1,1]){
    pipe(steel,[i*.107,1.222,-.413],[i*.107,1.222,-.405],.0135);
    pipe(rubber,[i*.107,1.222,-.411],[i*.107,1.222,-.394],.0128);
    pipe(black,[i*.107,1.222,-.395],[i*.107,1.222,-.393],.0109);
    box(lip,[i*.107,1.23,-.391],[.0012,.0031,.003],.0005);
    box(trim,[i*.057,1.148+i*.016,-.402],[.027,.011,.025],.003);
  }
  // Latch, lip and recessed surround of the glove compartment.
  box(black,[-.416,1.095,-.437],[.602,.159,.026],.013);
  box(trim,[-.416,1.095,-.42],[.596,.151,.028],.013);
  box(black,[-.416,1.134,-.406],[.12,.044,.014],.005);
  box(rubber,[-.416,1.142,-.398],[.098,.019,.013],.003);
  pipe(steel,[-.374,1.14,-.392],[-.374,1.14,-.39],.0068,.0066);
  let km=0,rpm=0,prev;
  return (t,speed,night)=>{
    const dt=prev===undefined||t<prev?2:t-prev;prev=t;
    const v=Math.abs(speed)*3.6;
    km+=(v-km)*(1-Math.exp(-dt*9));
    const gear=v<23?0:v<44?1:2;
    const aim=.795+v*(gear===0?.073:gear===1?.045:.031)+.026*sin(t*12.25);
    rpm+=(aim-rpm)*(1-Math.exp(-dt*6));
    hands[0].rotation.z=(.5-Math.min(km/180,1))*sweep;
    hands[1].rotation.z=(.5-Math.min(rpm/7,1))*sweep;
    const glow=.04+.68*night;
    for(const finish of ink)finish.emissiveIntensity=glow;
    copper.emissive.setHex(0xdb632a);copper.emissiveIntensity=glow;
  };
}
