// Small objects the visitor can actually reach at the desk.
import * as T from 'three';
import data from './mara-data.json' with {type:'json'};
const {sin,cos,PI}=Math;
const V=(...args)=>new T.Vector3(...args);
const ink='#413626';
function foldout(){
  // Draw the paper map from the same reserve outline, tracks and river
  // courses as the interactive one. Its centre crease picks up the light.
  const canvas=document.createElement('canvas');
  canvas.width=768;canvas.height=648;
  const c=canvas.getContext('2d');
  c.fillStyle='#f0e6c9';c.fillRect(0,0,768,648);
  c.fillStyle='#e5d4b3';c.fillRect(18,92,732,494);
  c.save();c.beginPath();c.rect(20,94,728,490);c.clip();
  c.translate(636,344);c.scale(.0093,.0077);
  const path=pts=>{
    c.moveTo(pts[0][0],pts[0][1]);for(const [x,y] of pts)c.lineTo(x,y);
  };
  c.beginPath();path(data.boundary);c.closePath();c.fillStyle='#bac08b';c.fill();
  c.lineWidth=460;c.strokeStyle='#655b3d';c.stroke();
  c.lineWidth=81;c.strokeStyle='#93815f';c.beginPath();
  for(let j=0;j<data.roads.length;j+=3)path(data.roads[j]);
  c.stroke();c.lineWidth=311;c.strokeStyle='#54929d';c.beginPath();
  for(const r of data.rivers)path(r.points);
  c.stroke();c.fillStyle='#903c29';
  for(const p of data.stays){c.beginPath();c.arc(p.x,p.z,p.id==='sarova'?1280:291,0,2*PI);c.fill()}
  c.restore();
  c.fillStyle=ink;c.textBaseline='middle';c.textAlign='center';
  c.font='bold 47px Georgia,serif';c.fillText('M A S A I   M A R A',384,54);
  c.font='italic 25px Georgia,serif';c.fillText('Mara Triangle',199,303);c.fillText('Talek',503,285);
  c.font='bold 22px Georgia,serif';c.fillText('Sekenani',672,371);c.fillText('T A N Z A N I A',295,532);
  c.font='bold 21px Georgia,serif';c.fillText('K E N Y A     /     N A T I O N A L   R E S E R V E',384,614);
  c.save();c.translate(700,163);c.strokeStyle=ink;c.lineWidth=3;
  c.beginPath();c.arc(0,0,27,0,PI*2);c.stroke();
  c.beginPath();c.moveTo(-10,17);c.lineTo(0,-32);c.lineTo(10,17);c.lineTo(0,9);c.closePath();c.fill();
  c.restore();
  for(const x of [192,384,576]){
    const g=c.createLinearGradient(x-15,0,x+13,0);
    g.addColorStop(0,'#61442300');g.addColorStop(.45,'#61442349');g.addColorStop(.5,'#fffffc70');g.addColorStop(1,'#fffffd00');
    c.fillStyle=g;c.fillRect(x-15,5,28,638);
  }
  const m=new T.CanvasTexture(canvas);m.colorSpace=T.SRGBColorSpace;m.anisotropy=8;return m;
}
function brassCup(c,x,y,z){
  const {ring,beam,r}=c;
  ring(x,y+.001,z,.043,.01,0x684226,'iron',20,.042);
  ring(x,y+.01,z,.042,.105,0x704a26,'iron',21,.048);
  for(const a of [.024,.029,.101,.107])ring(x,y+a,z,.044+.046*a,.003,0xe1bc72,'iron',20);
  ring(x,y+.114,z,.044,.002,0x1c1612,'cloth',21);
  for(let i=0;i<7;i++){
    const t=i*2.4,l=r(.015,.036),s=r(.046,.113);
    const p=V(x+cos(t)*l,y+.095,z+sin(t)*l),dir=V(.22*cos(t),1,.21*sin(t));
    const u=h=>p.clone().addScaledVector(dir,h);
    beam('wood',[0x301d19,0x405948,0xbc6d27,0x623426][i%4],p,u(s),.0045,.0045,7);
    beam('iron',0xb9945a,u(s-.008),u(s-.004),.005,.005,7);
    if(i%2===0)beam('plain',0xe5c193,u(s),u(s+.016),.004,.0004,6);
  }
  c.contact(x,z,.074,.09,.71,y+.001);
}
function branches(c,x,y,z,scale){
  const {r,vessel,tone,tri,beam,ribbon}=c;
  const s=scale;
  const pot=[[.078,0],[.083,.003],[.082,.015],[.116,.104],[.115,.156],[.078,.204],[.066,.206],[.063,.213],[.068,.214],[.068,.22],[.052,.22],[.052,.213]];
  vessel(x,y,z,pot.map(([a,b])=>[a*s,b*s]),0x705542,'stone',28);
  for(let i=0;i<6;i++)c.ring(x,y+(.072+i*.0084)*s,z,(.104+i*.00298)*s,.0027*s,i===4?0x462716:0xbc925c,'wood',26);
  const bouquet=[0x8c1b31,0xe72759,0xd1174f,0x811539,0xff5274,0xb71447,0xef4266];
  for(let i=0;i<13;i++){
    const a=i*2.4,l=s*r(.014,.32),h=s*r(.34,.515)-.29*l;
    const stem=t=>V(x+l*t*t*cos(a),y+.141*s+h*t,z+l*t*t*sin(a));
    for(let j=0;j<4;j++){
      beam('plain',0x524725,stem(j*.25),stem((j+1)*.25),s*.0034,s*.0018,5);
    }
    for(let k=0;k<8;k++){
      const t=r(.22,.94),b=a+k*2.2,yaw=sin(i*k+.73)*.59+.13;
      const at=stem(t),length=r(.044,.112)*s;
      const v=V(cos(b),yaw,sin(b)),side=V(-sin(b)*.25,.017,cos(b)*.25);
      const point=(t,k)=>at.clone().addScaledVector(v,t*length).addScaledVector(side,sin(t*PI)*k*length).add(V(0,(.185-.058*Math.abs(k))*sin(t*PI)*length,0));
      const green=tone([0x325226,0x577428,0x224d1d,0x406726][k%4],r(.51,1.51));
      for(const w of [-1,1]){
        const shade=tone(green,w<0?.708:1.16),tip=tone(green,1.34);
        for(let j=0;j<4;j++)ribbon('plain',point(j/4,0),point(j/4,w),point((j+1)/4,w),point((j+1)/4,0),tip,shade,shade,tip);
      }
    }
    for(let j=0;j<12;j++){
      const f=a+j*2.47,e=r(-.9,1.06),size=s*r(.01,.033),at=stem(r(.76,1.01)).add(V(.034*s*cos(f),.02*s*sin(e),.034*s*sin(f)));
      const shade=bouquet[(j*13+i)%bouquet.length];
      for(let m=0;m<3;m++){
        const q=f+2.094*m;
        const side=V(-sin(q),0,cos(q)),lobe=at.clone().addScaledVector(V(cos(q),e+.54,sin(q)),size);
        const end=at.clone().lerp(lobe,.65).add(V(0,size*.38,0));
        const left=end.clone().addScaledVector(side,size*.54);
        const right=end.clone().addScaledVector(side,-size*.54);
        tri('plain',tone(shade,.77),at,left,lobe);tri('plain',tone(shade,1.21),at,lobe,right);
      }
      if(j%4===1)c.ring(at.x,at.y+.007*s,at.z,.004*s,.004*s,0xffd788,'plain',4);
    }
  }
  c.contact(x,z,.215*s,.217*s,.83,y+.001);
}
export function desktop(lodge,c,level){
  const {box,contact,ring,beam,tone}=c;
  const map=new T.Mesh(new T.PlaneGeometry(.22,.19,16,2),new T.MeshStandardMaterial({
    map:foldout(),color:0xfff2d9,roughness:.778,side:T.DoubleSide
  }));
  // Paper faces the guest on the west side of the desk.
  const p=map.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const f=(p.getX(i)+.11)/.22;
    p.setZ(i,.0035*cos(f*12.566)+.0018*sin(f*6.283));
  }
  map.geometry.computeVertexNormals();map.name='Visitor map of the reserve';
  map.rotation.set(-PI/2,-PI/2+.172,0,'YXZ');
  map.position.set(2.316,1.156,-12.479);map.receiveShadow=true;map.castShadow=true;
  lodge.add(map);
  contact(2.316,-12.479,.166,.151,.719,1.1455);
  brassCup(c,2.583,level,-13.604);
  branches(c,3.729,1.166,-12.466,.97);
  // Several well-thumbed ledgers left beside the register, tied slips
  // in the sideboard, and a woven tray for a guest's arrival towels.
  for(const [x,y,z,k,colour] of [[3.792,1.166,-11.839,3,0x39271f],[2.536,level,-13.944,2,0x495e48]]){
    for(let i=0;i<k;i++){
      const u=y+.041*i,x1=x+.02*sin(i*4),z1=z+.037*cos(i*14);
      box('cloth',0xe1cc98,x1,u+.019,z1,.204,.031,.282);
      for(const a of [.003,.036])box('cloth',tone(i%2?0x954921:colour,1.05),x1,u+a,z1,.213,.005,.29);
      box('cloth',i%2?0x71321b:colour,x1-.107,u+.019,z1,.012,.038,.292);
      for(const dz of [-.102,-.091,.097,.107])box('iron',0xb5955c,x1-.114,u+.019,z1+dz,.0014,.033,.002);
      contact(x1,z1,.172,.284,.7,y+.001);
    }
  }
  for(const t of [.046,.051,.069])ring(3.681,1.163+t,-11.332,.173,.0038,0x472813,'wood',23);
  for(let j=0;j<8;j++)ring(3.681,1.164+.009*j,-11.332,.16+j*.0024,.0092,j%3?0xb78652:0x6c4230,'cloth',32);
  for(let k=0;k<3;k++){
    const end=V(3.573,1.272+.072*(k===1),-11.332+.094*(k-1));
    const to=end.clone().add(V(.208,0,.012*sin(k)));
    beam('cloth',0xd9d2be,end,to,.059,.059,16);
    for(const a of [.007,.191])beam('cloth',0x997d51,end.clone().add(V(a,0,0)),end.clone().add(V(a+.005,0,0)),.06,.06,16);
  }
}
