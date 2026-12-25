import * as T from 'three';
import {desktop} from './desk-still-life.js';
import {finishes,deskBell} from './lodge-finishes.js';

const V=(x,y,z)=>new T.Vector3(x,y,z);
const {cos,sin,PI,abs,pow}=Math, turn=PI*2;
const dark=0x57301d, cedar=0x975634, honey=0xc5864a, bone=0xefdabc, brass=0xc79652;

// A single atlas for the timber plaques, handwoven kilims and key fob.
function inlays(){
  const c=document.createElement('canvas');
  c.width=c.height=1536;
  const g=c.getContext('2d');
  g.textAlign='center';
  g.textBaseline='middle';
  const band=(y,span,size,a,b)=>{
    for(let i=0;i<span;i+=size){
      g.fillStyle=(i/size)%2?a:b;
      g.beginPath();
      g.moveTo(i,y);g.lineTo(i+.5*size,y-size*.42);g.lineTo(i+size,y);g.lineTo(i+.5*size,y+size*.42);g.fill();
    }
  };
  function board(y,h,seed){
    g.fillStyle='#41231b';g.fillRect(0,y,1536,h);
    for(let i=0;i<1250;i++){
      const f=sin(seed+i*43);
      g.fillStyle=f>0?'#e2904d0d':'#12080422';
      g.fillRect(1490*abs(sin(i*3)),y+abs(f)*h,2+390*abs(cos(i*11)),.7+abs(f));
    }
    g.lineWidth=3;g.strokeStyle='#d0a263';g.strokeRect(17,y+17,1502,h-34);
  }
  board(0,360,3);
  g.fillStyle='#fff1cd';
  g.shadowColor='#0b0805';g.shadowBlur=5;g.shadowOffsetY=6;
  g.font='147px Georgia, serif';g.fillText('SAROVA  MARA',768,146);
  g.font='bold 61px Arial, sans-serif';g.fillStyle='#f9d493';
  g.fillText('G  A  M  E     C  A  M  P',768,275);
  for(const side of [1,-1])g.fillRect(768+side*432-69,271,138,4);
  board(366,271,57);
  g.fillStyle='#ffedc5';g.font='160px Georgia, serif';g.fillText('R E C E P T I O N',768,507);
  g.shadowBlur=g.shadowOffsetY=0;
  const colors=['#b3472e','#183537','#c07636','#831c11','#ecd4a6','#2b1914'];
  g.fillStyle='#8a2818';g.fillRect(0,641,1536,761);
  for(let j=0;j<12;j++){
    const y=672+62*j;
    band(y,1536,64,colors[j%6],colors[(j+2)%6]);
    band(y,1536,32,colors[(j+3)%6],colors[(j+1)%6]);
    g.fillStyle=colors[(j+4)%6];g.fillRect(0,y+28,1536,3);
    g.fillStyle='#201414';g.fillRect(0,y+31,1536,3);
  }
  for(let j=0;j<750;j++){
    g.fillStyle=j%3?'#ffffff17':'#11000050';g.fillRect(0,645+j,1536,1);
  }
  g.fillStyle='#704325';g.fillRect(0,1405,290,128);
  g.fillStyle='#ffdf9a';g.font='bold 106px Georgia, serif';g.fillText('17',145,1471);
  // The unused strip beside the key fob holds the ledger and slot labels.
  const paper=g.createLinearGradient(306,0,894,0);
  for(const [p,col] of [[0,'#e0c99b'],[.10,'#f8edd1'],[.43,'#f7edce'],[.495,'#bb996c'],[.5,'#896348'],[.52,'#dbc494'],[.71,'#f8efd7'],[1,'#eee0b8']])paper.addColorStop(p,col);
  g.fillStyle=paper;g.fillRect(306,1405,588,131);
  for(const start of [320,618]){
    g.fillStyle='#6e553b';g.font='bold 15px Georgia, serif';
    g.fillText('M A R A',start+130,1418);
    g.strokeStyle='#af9a73';g.lineWidth=.7;
    for(const x of [0,172,220,260])g.fillRect(start+x,1427,.7,102);
    for(let j=0;j<=9;j++){
      const y=1427+11.3*j;
      g.fillStyle='#9e8b6e';g.fillRect(start,y,260,.77);
      if(j>=(start===320?9:4))continue;
      g.strokeStyle=j%3===0?'#354458':'#533b27';
      g.lineWidth=.85;g.beginPath();
      // Broken pen trails imply an earlier guest. No names are stored.
      const phase=start+37*j;
      let x=start+7;
      while(x<start+99+44*sin(phase)){
        const w=1.5+5*abs(sin(x)),h=3+7*abs(cos(x+phase));
        g.moveTo(x,y+9);
        g.bezierCurveTo(x-w,y+5,x+w*1.8,y+8-h,x+w,y+9);
        x+=w*(sin(x+phase)>.76?2.8:.887);
      }
      g.stroke();
      g.fillStyle='#534937';g.font='10px Georgia,serif';
      g.fillText(String(2+(j*13+start)%33),start+193,y+6);
      g.fillText(String(1+j%3),start+239,y+6);
    }
  }
  for(let i=0;i<48;i++){
    const x=923+(i%12)*50,y=1409+Math.floor(i/12)*31;
    g.fillStyle='#b58140';g.fillRect(x,y,49,30);
    g.strokeStyle='#71421c';g.strokeRect(x+2,y+2,45,26);
    g.fillStyle='#301d0d';g.font='bold 22px Georgia,serif';
    g.fillText(String(i+1),x+24.5,y+16);
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  return new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.75});
}

export function buildReception(parent,materials,workshop){
  const lodge=new T.Group();lodge.name='Sarova · arrival lodge';parent.add(lodge);
  const atlas=inlays(),finishSet=finishes(materials,lodge);
  const {range:r,tone,tri,quad,box,beam,log,ribbon,contact,finish}=workshop(lodge,{...materials,...finishSet,inlay:atlas},81194);
  const plaque=(a,b,c,d,t,bottom,w=1536)=>quad('inlay',0xffffff,a,b,c,d,(w-4)/1536,(bottom-t-4)/1536,.001,1-(bottom-2)/1536);
  const sides=[-1,1];
  const top=.076;
  const ring=(x,y,z,R,h,c,m='wood',n=14,r2=R)=>beam(m,c,V(x,y,z),V(x,y+h,z),R,r2,n);
  function vessel(x,y,z,profile,c,m='stone',n=16){
    const point=(angle,[radius,h])=>V(x+radius*cos(angle),y+h,z+radius*sin(angle));
    for(let i=1;i<profile.length;i++){
      const a=profile[i-1],b=profile[i];
      for(let k=0;k<n;k++){
        const p=turn*k/n,q=turn*(k+1)/n;
        quad(m,tone(c,r(.93,1.06)),point(p,a),point(p,b),point(q,b),point(q,a),a[0]*turn/n,b[1]-a[1],r(0,1));
      }
    }
  }
  function urn(x,y,z,s,flowers=false){
    contact(x,z,s*.66,s*.65,.59,y+.004);
    vessel(x,y,z,[[.195,0],[.228,.03],[.38,.44],[.405,.64],[.338,.77],[.35,.81],[.315,.81],[.307,.72]].map(([a,b])=>[a*s,b*s]),0xb45c36);
    ring(x,y+.714*s,z,.321*s,.01,0x2d1e12,'stone');
    // Thin clay slip stripes follow the taper of the thrown pot.
    for(const [h,w,R,col] of [[.539,.016,.396,0x642f1b],[.559,.011,.398,0xe2b477],[.609,.011,.403,0xe2b477],[.635,.015,.406,0x743c25]]){
      ring(x,y+h*s,z,R*s,w*s,col,'stone',16,(R+w*.11)*s);
    }
    for(let i=0;i<29;i++){
      const a=i*2.4,b=r(.25,.64)*s,spread=(i/29+.24)*b*2.1;
      const rise=r(.79,1.58)*s*(1-i/44),color=tone(i%3?0x618137:0x294a27,r(.61,1.29));
      const at=(t,k=0)=>{
        const d=spread*t*t,dx=.12*s*sin(PI*t)*k;
        return V(x+cos(a)*d-sin(a)*dx,y+s*.713+rise*t-.64*spread*t**3-.043*s*abs(k)*sin(PI*t),z+sin(a)*d+cos(a)*dx);
      };
      const segments=7;
      for(let j=0;j<segments;j++)for(const side of sides){
        const t=j/segments,u=(j+1)/segments;
        const width=f=>side*(.97+.05*sin(i*27+f*28)+.02*cos(f*13));
        const midrib=f=>i%3===0&&s>.85?.034*side*(1-f):0;
        const shade=.65+.48*t+.16*sin(PI*t*2+i*.66);
        quad('plain',tone(color,(side<0?.87:1.09)*shade),at(t,midrib(t)),at(t,width(t)),at(u,width(u)),at(u,midrib(u)));
        if(i%3===0&&s>.85)quad('plain',tone(color,1.68*shade),at(t),at(t,midrib(t)),at(u,midrib(u)),at(u));
      }
      if(flowers&&i%5===0){
        const p=at(.77);p.y+=.32*s;
        beam('plain',0x55772d,V(x,y+.71*s,z),p,.009*s,.006*s,5);
        for(let j=0;j<6;j++){
          const d=j*2.4;
          tri('plain',j%2?0xff9f0e:0xde4024,p,p.clone().add(V(.088*s*cos(d-.6),.12*s,.088*s*sin(d-.6))),p.clone().add(V(.17*s*cos(d),.20*s,.17*s*sin(d))));
        }
      }
    }
  }
  function lantern(x,z,cap,bottom,s){
    beam('iron',0x332519,V(x,cap,z),V(x,bottom+.55*s,z),.013,.013,5);
    const shape=[[.10,0],[.31,.095],[.345,.26],[.265,.47],[.08,.575]].map(([a,b])=>[a*s,b*s]);
    vessel(x,bottom,z,shape,0xffc583,'flame');
    for(let i=0;i<20;i++){
      const a=i*turn/20,at=([u,h])=>V(x+u*1.012*cos(a),bottom+h,z+u*1.012*sin(a));
      for(let j=1;j<shape.length;j++){
        const l=at(shape[j-1]),u=at(shape[j]),side=V(.015*sin(a),0,-.015*cos(a));
        quad('wood',0x875027,l,u,u.clone().add(side),l.clone().add(side));
      }
    }
    for(const [a,h] of shape)ring(x,bottom+h-.012,z,a+.012,.024,dark,'wood',20);
  }
  // Matched bookends and purlins hold a swept, double-curved makuti roof.
  const roof=(s,t,q,dy=0)=>{
    const y=2.94+4.06*pow(Math.max(0,1-t),1.68)+.10*cos(2*PI*q)+.19*cos(PI*4*t)*(1-t);
    return V(s*9.72*t,y+dy,-5.99-.42*t-q*(15.1-.84*t));
  };
  for(const s of sides){
    for(let j=0;j<30;j++){
      const t=j/30,u=(j+1)/30;
      for(let k=0;k<16;k++){
        const p=k/16,q=(k+1)/16;
        quad('reeds',tone(0xcf995b,r(.90,1.11)),roof(s,t,p),roof(s,t,q),roof(s,u,q),roof(s,u,p),.71,.23,r(0,1),t*5);
      }
      for(const q of [0,.17,.35,.5,.65,.83,1]){
        const d=q===0||q===1?.16:.073;
        beam('wood',q===0?0x97582b:0x644228,roof(s,t,q,-.175),roof(s,u,q,-.175),d,d,6);
        if(q!==0&&q!==1)continue;
        quad('reeds',0xb67d41,roof(s,t,q,.07),roof(s,u,q,.07),roof(s,u,q,-.29),roof(s,t,q,-.29),.46,.42);
        for(let k=0;k<19;k++){
          const f=t+k/570, a=roof(s,f,q,.07),b=roof(s,f+.0028,q,.04);
          a.z+=q?.028:-.028;b.z=a.z;
          const v=V(.085*s,-r(.28,.51),q?-.064:.064);
          tri('reeds',tone(0xb78348,r(.62,1.28)),a,b,b.clone().add(v),.07,.66);
        }
      }
    }
    for(let j=0;j<30;j++){
      const a=roof(s,1,j/30),b=roof(s,1,(j+1)/30);
      quad('reeds',0xa47842,a,b,b.clone().add(V(0,-.31,0)),a.clone().add(V(0,-.31,0)),.73,.6);
    }
    for(let j=0;j<22;j++){
      const t=j/22;
      beam('wood',0x775335,roof(s,t,0,-.063),roof(s,t,1,-.063),.034,.034,6);
    }
    for(const z of [-7.26,-10.3,-13.5,-16.7,-19.74]){
      log(V(s*8,.05,z),V(s*8.04,3,z),.17,dark);
      log(V(s*8,1.94,z),V(s*6.94,3.14,z),.088,cedar);
      for(const x of [s*8,s*3.12])contact(x,z,1.08,.88,.68,top+.009);
      if(s===1&&z===-13.5)continue;
      log(V(s*3.12,.15,z),V(s*3.12,4.62,z),.16,cedar);
      log(V(s*3.12,2.71,z),V(s*4.9,3.71,z),.11,dark);
      log(V(s*3.12,3.22,z),V(s*1.95,4.14,z),.11,dark);
      if(z===-7.26||z===-19.74){
        for(let row=0;row<6;row++){
          const w=1.24-row*.085;
          for(const b of sides){
            const x=s*3.12+b*w/4;
            box('stone',tone(0xb7885c,r(.64,1.21)),x,.159+row*.173,z,w*.486,.165,w*.82);
          }
        }
        box('stone',0x925e36,s*3.12,1.142,z,1.01,.109,.95);
        urn(s*2.81,.014,z+(z===-7.26?1.21:-1.21),1.17,true);
      }
      for(const y of [1.22,1.29,2.95,3.03])ring(s*3.12,y,z,.19,.053,0xcd9760,'cloth',10);
    }
    log(V(s*8,2.75,-6.52),V(s*8,2.75,-20.52),.135,dark);
    log(V(s*3.12,4.24,-6.28),V(s*3.12,4.24,-20.74),.162,dark);
    for(const z of [-6.86,-13.5,-20.14]){
      log(V(s*3.32,3.94,z),V(0,6.79,z),.13,dark);
      for(let k=1;k<=8;k++){
        const x=k*.315;
        log(V(s*x,3.97,z),V(s*x,6.83-.88*x,z),.037,cedar);
      }
    }
    for(const z of [-8.35,-12.2,-17.97])lantern(s*5.65,z,3.66,2.16,1.07);
    lantern(s*2.16,-7.25,3.9,2.48,.74);
    urn(s*4.3,.01,-6.52,.95);
    urn(s*6.97,.01,-6.15,1.39,true);
  }
  for(const z of [-6.86,-13.5,-20.14]){
    log(V(-3.59,3.95,z),V(3.59,3.95,z),.18,dark);
    log(V(0,3.87,z),V(0,6.91,z),.108,cedar);
  }
  log(V(0,6.96,-5.92),V(0,6.96,-21.21),.19,dark);
  for(const [z,h,s] of [[-10,3.11,1.45],[-13.5,2.82,1.68],[-17.27,3.12,1.33]])lantern(0,z,6.85,h,s);
  for(const x of [-1.51,1.51])beam('iron',brass,V(x,3.43,-6.84),V(x,3.95,-6.84),.025);
  box('wood',dark,0,3.215,-6.815,3.97,.929,.135);
  plaque(V(-1.94,2.761,-6.741),V(1.94,2.761,-6.741),V(1.94,3.67,-6.741),V(-1.94,3.67,-6.741),0,360);

  // Pegged floorboards with a runner along the open arcade.
  box('wood',0x453124,0,.022,-13.5,16.65,.062,13.19);
  const pegRows=[];
  for(let i=0;i<60;i++){
    const z=-7.01-i*.22;
    // Offset the seams between neighbouring runs, with two inset wooden
    // pegs at the ends of the boards closest to the central aisle.
    const cut=.64*sin(i*5.13)+.25*cos(i*27);
    for(const s of sides){
      const width=8.295-cut*s;
      box('wood',tone(0xa77049,r(.66,1.19)),cut+s*(.003+width/2),.057,z,width,.038,.214);
      pegRows.push([cut+s*.054,z]);
    }
  }
  for(const [x,z] of pegRows)for(const dz of [-.062,.062]){
    const a=z+dz;
    quad('plain',0x644530,V(x-.008,.077,a),V(x,.077,a-.009),V(x+.008,.077,a),V(x,.077,a+.009));
  }
  for(const x of [-3.12,3.12])for(const z of [-7.26,-10.3,-13.5,-16.7,-19.74]){
    const size=z===-7.26||z===-19.74?1.3:.47;
    contact(x,z,size,size*.96,.81,.078);
  }
  contact(0,-13.5,10,8,.41,.079);
  function rug(x,z,width,length){
    const l=x-width/2,r=x+width/2,f=z+length/2,b=z-length/2;
    plaque(V(l,.085,f),V(l,.085,b),V(r,.085,b),V(r,.085,f),646,1394);
    for(const u of [b,f])for(let i=0;i<40;i++){
      const a=l+i*width/40;
      tri('cloth',bone,V(a,.083,u),V(a+.035,.083,u),V(a,.083,u+rndFringe(u<z)));
    }
  }
  const rndFringe=back=>(back?-1:1)*r(.04,.092);
  rug(0,-13.5,1.86,5.14);rug(-5.21,-13.5,3.34,5.62);

  // Shaded check-in counter faces the aisle. The brass key can be picked up.
  const counter=1.126;
  box('wood',0x4c2b1c,2.374,.53,-13,.72,.98,4.88);
  for(let i=0;i<36;i++)box('wood',tone(cedar,r(.68,1.18)),2,.58,-10.624-i*.136,.067,.84,.128);
  for(const y of [.19,.93,1.014])box('wood',dark,1.955,y,-13,.099,.087,4.93);
  for(const z of [-10.595,-11.85,-14.15,-15.405]){
    box('wood',0x7c4426,1.948,.623,z,.129,.913,.113);
    for(const y of [.216,.913])box('iron',brass,1.872,y,z,.029,.125,.136);
  }
  box('wood',0x713a22,2.333,counter-.05,-13,.977,.1,5.09);
  box('iron',brass,1.844,1.102,-13,.014,.015,5.078);
  // Edge moulding carries the glint along the waxed check-in counter.
  for(const h of [1.038,1.119])beam('wood',0x915130,V(1.847,h,-15.545),V(1.847,h,-10.455),.011,.011,10);
  contact(2.39,-13,1.32,3.76,.96,.089);
  plaque(V(1.90,.372,-13.874),V(1.90,.372,-12.126),V(1.90,.782,-12.126),V(1.90,.782,-13.874),0,360);

  // A compact rack on top of a low sideboard. The rest of the lodge
  // opens to the garden, so the guest can see the path beyond the desk.
  {
    const rack=new T.Group();rack.name='Guest pigeonholes';
    rack.scale.set(.89,.573,.563);
    rack.position.set(.408,.536,-14.333+13*.563);lodge.add(rack);
    const {range:r,box,quad,tri,tone,finish}=workshop(rack,{...materials,...finishSet,inlay:atlas},81194);
    const plaque=(a,b,c,d,t,bottom)=>quad('inlay',0xffffff,a,b,c,d,1532/1536,(bottom-t-4)/1536,.001,1-(bottom-2)/1536);
    box('wood',dark,4.25,1.738,-13.02,.21,3.37,4.11);
    for(let i=0;i<23;i++)box('wood',tone(0x894725,r(.71,1.23)),4.131,1.776,-11.09-i*.173,.075,3.34,.165);
    box('wood',0x39241c,4.068,2.71,-13,.113,.648,3.35);
    plaque(V(4.003,2.462,-14.51),V(4.003,2.462,-11.49),V(4.003,2.992,-11.49),V(4.003,2.992,-14.51),366,637);
    box('wood',0x34271d,3.927,1.609,-13,.325,1.287,3.67);
    for(let i=0;i<13;i++)box('wood',cedar,3.718,1.69,-11.2-i*.3,.181,1.12,.028);
    for(let j=0;j<5;j++){
      const h=1.125+j*.273;
      box('wood',cedar,3.729,h,-13,.205,.031,3.68);
      if(j===4)break;
      for(let i=0;i<12;i++){
        const z=-11.35-i*.3;
        box('iron',brass,3.619,h,z,.014,.027,.095);
        const slot=48-12*j-i;
        const u=(923+50*(11-i)+.5)/1536,v=1-(1409+31*(3-j)+29.5)/1536;
        quad('inlay',0xffffff,V(3.611,h-.012,z-.046),V(3.611,h-.012,z+.046),V(3.611,h+.012,z+.046),V(3.611,h+.012,z-.046),48/1536,29/1536,u,v);
        // Number 17 stays empty. Its key starts beside the open ledger.
        if(slot===17)continue;
        if([4,13,24,27,35,45].includes(slot)){
          const tint=slot%2?0xd5bd89:0xf0e4c6;
          const corner=(k,f)=>V(3.669+f*.069,h+.016+.119*f,z+.098*k+.018*sin(slot));
          quad('cloth',tint,corner(-1,0),corner(1,0),corner(1,1),corner(-1,1));
          const front=(k,f)=>corner(k,f).add(V(-.002,0,0));
          tri('cloth',tone(tint,.74),front(-1,1),front(0,.28),front(1,1));
          continue;
        }
        if(r(0,1)<.45)continue;
        const shift=r(-.068,.068);
        box('iron',0x9b7045,3.744,h+.223,z+shift,.069,.017,.017);
        box('cloth',bone,3.725,h+.186,z+shift,.016,.068,.008);
        const dz=z+shift,sy=h+.125+.009*sin(z*4+i*j);
        box('wood',tone([honey,0xb74a32,0xbe8750,0x476e65][slot%4],r(.71,1.25)),3.718,sy,dz,.019,.086,.046);
        box('iron',brass,3.697,sy+.021,dz+.008,.012,.089,.009);
        for(const dh of [-.012,.006])box('iron',brass,3.697,sy+dh,dz+.014,.012,.008,.016);
      }
    }
    finish();
  }
  box('wood',dark,3.859,.577,-13.032,.612,.966,4.82);
  for(let k=0;k<6;k++){
    const z=-11.055-k*.79;
    for(let j=0;j<4;j++){
      const y=.234+j*.23;
      box('wood',tone(cedar,.72+.149*sin(k*3+j*2)),3.531,y,z,.036,.216,.753);
      beam('iron',brass,V(3.519,y,z),V(3.471,y,z),.019,.031,12);
    }
  }
  box('wood',dark,3.838,1.111,-13.045,.825,.107,4.896);
  for(const z of [-15.514,-13.145,-10.56]){
    log(V(4.02,.14,z),V(4.02,4.29,z),.089,dark);
    ring(4.02,2.436,z,.092,.031,brass,'iron',14);
  }
  // Shallow open window with two narrow scarfed rails.
  box('wood',0x653924,4.025,2.486,-13.032,.181,.147,5.1);
  box('wood',0x432920,4.022,2.398,-13.028,.198,.019,5.11);
  box('wood',0x643a24,4.06,1.197,-11.846,.132,.079,2.5);
  for(let k=0;k<5;k++)box('wood',tone(0x6a412b,r(.68,1.28)),4.061,2.64+k*.105,-13.031,.11,.092,4.96);
  for(const [z,h,d] of [[-14.86,1.968,.72],[-11.35,2.028,.913]])lantern(2.61,z,4.68,h,d);
  urn(3.798,1.171,-10.962,.52,true);
  urn(2.352,counter,-11.354,.329,true);
  // Leather blotter, hand-bound visitor book, pen and a bell with a plunger.
  const book=-13.356;
  box('cloth',0x4c2d1d,2.195,counter+.009,-13,.61,.018,1.434);
  for(const s of sides){
    const x=2.195+s*.289,z=-13+s*.701;
    for(let j=0;j<84;j++){
      const p=-13.686+j*.0164;
      quad('cloth',0xbd8c57,V(x,1.1445,p),V(x+.002,1.1445,p),V(x+.002,1.1445,p+.009),V(x,1.1445,p+.009));
    }
    for(let j=0;j<35;j++){
      const p=1.909+j*.0164;
      quad('cloth',0xbd8c57,V(p,1.1445,z),V(p+.009,1.1445,z),V(p+.009,1.1445,z+.002),V(p,1.1445,z+.002));
    }
  }
  contact(2.178,book,.39,.46,.68,1.145);
  contact(2.15,-13.04,.19,.025,.77,1.145);
  box('cloth',0x78442c,2.178,1.161,book,.379,.035,.514);
  for(const s of sides){
    box('cloth',0xf3e7c9,2.178,1.187,book+.126*s,.365,.028,.242);
    for(let j=0;j<3;j++)box('plain',0xcbac7b,1.995,1.181+.007*j,book+.126*s,.002,.001,.241);
  }
  const page=(u,edge)=>V(edge,1.202+.008*sin(PI*2*u)**2,book-.246+.492*u);
  for(let j=0;j<24;j++){
    const a=j/24,b=(j+1)/24;
    quad('inlay',0xffffff,page(a,1.995),page(b,1.995),page(b,2.36),page(a,2.36),
      580/24/1536,125/1536,(310+580*a)/1536,3/1536);
  }
  box('cloth',0x811b12,2.168,1.204,book,.43,.004,.009);
  beam('iron',0x302018,V(2.237,1.159,-13.026),V(2.045,1.159,-13.041),.009,.009,7);
  beam('iron',brass,V(2.045,1.159,-13.041),V(2.02,1.159,-13.043),.009,.001,7);
  contact(2.148,-12.205,.22,.23,.78,1.127);
  ring(2.148,1.126,-12.205,.104,.028,dark);
  deskBell(lodge,finishSet.iron,2.148,1.154,-12.205);
  desktop(lodge,{box,contact,ring,tone,beam,vessel,r,tri,ribbon},counter);

  const key=new T.Group();key.name='Tent 17 key';lodge.add(key);
  const fob=workshop(key,{...materials,...finishSet,inlay:atlas},459);
  fob.contact(2.11,-12.795,.085,.177,.88,1.145);
  fob.contact(2.207,-12.879,.042,.193,.84,1.145);
  fob.box('wood',0x583721,2.11,1.16,-12.795,.096,.028,.201);
  fob.quad('inlay',0xffffff,V(2.062,1.175,-12.894),V(2.062,1.175,-12.696),V(2.158,1.175,-12.696),V(2.158,1.175,-12.894),.185,.077,.001,.004);
  // Open key bow and the small ring joining it to the numbered tag.
  const blade=new T.Group();blade.name='Brass key';key.add(blade);
  const brasswork=workshop(blade,{...materials,...finishSet,inlay:atlas},464);
  for(const [x,y,z,R,b] of [[2.207,1.162,-12.796,.041,.008],[2.163,1.174,-12.795,.025,.0038]]){
    const at=a=>V(x+R*cos(a),y+R*sin(a)*(R<.03?.68:.06),z+R*sin(a)*(R<.03?.72:1));
    const hoop=R<.03?fob:brasswork;
    for(let i=0;i<22;i++)hoop.beam('iron',brass,at(i*turn/22),at((i+1)*turn/22),b,b,7);
  }
  brasswork.box('iron',brass,2.207,1.164,-12.902,.021,.018,.176);
  for(let j=0;j<3;j++)brasswork.box('iron',brass,2.189,1.164,-12.972+.023*j,.044,.017,.013);
  fob.finish();brasswork.finish();

  // Low leather safari chairs and linen settees. Dark slats and stitched
  // striped backs frame the views out to the garden on both sides.
  function seat(x,z,w,facing){
    contact(x,z,w,.96,.85,.096);
    for(const s of sides){
      for(const t of sides){
        const a=x+s*(w*.5-.061),b=z+.393*t;
        log(V(a,.089,b),V(a,.738,b),.044,dark);
        ring(a,.125,b,.052,.068,brass,'iron',7);
      }
      box('wood',cedar,x+s*(w*.5-.061),.742,z,.125,.054,1.01);
      box('cloth',0xb87638,x+s*(w*.5-.061),.586,z,.044,.232,.76);
    }
    box('wood',dark,x,.361,z,w,.129,.899);
    const count=Math.round(w/.89);
    for(let i=0;i<count;i++){
      const width=(w-.21)/count,u=x-width*(count-1)/2+i*width;
      box('cloth',0xc4a47e,u,.48,z,width-.019,.164,.837);
      box('cloth',bone,u,.498,z,width-.013,.017,.849);
      box('cloth',bone,u,.735,z-.377*facing,width-.024,.51,.178);
      const shade=i%2?0x9d3827:0x3e5143;
      box('cloth',shade,u+.041,.762,z-.226*facing,.407,.395,.146);
      for(let j=0;j<6;j++)box('cloth',j%2?0xb5683a:bone,u-.045+j*.03,.762,z-.226*facing,.011,.398,.149);
    }
  }
  function table(x,z){
    contact(x,z,1.65,1.057,.91,.094);
    ring(x,.095,z,.48,.403,cedar,'wood',12,.333);
    ring(x,.477,z,.678,.063,dark,'wood',28);
    urn(x,.543,z,.267,true);
    for(const side of sides){
      ring(x+.393*side,.543,z,.101,.012,bone,'cloth',11);
      ring(x+.393*side,.553,z,.051,.088,0xf7e6d7,'plain',12,.063);
      ring(x+.393*side,.642,z,.052,.002,0x442419,'plain',12);
    }
  }
  seat(-5.37,-15.38,2.75,1);seat(-4.66,-11.6,1.01,-1);seat(-6.07,-11.6,1.01,-1);
  table(-5.37,-13.49);
  seat(5.52,-9.72,2.54,1);table(5.52,-8.37);
  seat(5.61,-16.98,2.58,-1);table(5.61,-18.47);
  seat(-5.58,-9.17,2.58,1);seat(-5.58,-17.78,2.58,-1);
  for(const s of sides){
    for(const z of [-8.39,-12.04,-15,-18.67])urn(s*7.31,top,z,r(.69,.94));
    for(let i=0;i<48;i++)box('wood',tone(0x603b25,r(.79,1.32)),s*8,.533,-7.47-.258*i,.076,.927,.229);
    log(V(s*8,1.022,-7.23),V(s*8,1.022,-19.78),.074,cedar);
  }
  finish();
  return {key,receptionLight:finishSet.light};
}
