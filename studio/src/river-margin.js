// Build the water margin in the world, at the river's actual height.
// Wet silt, a stranding line and a crumbling dry edge sit between rocks
// and clumps of sedge. Same section at adjacent chunk boundaries.
import {Vector3,Color} from 'three';
const v=(x,y,z)=>new Vector3(x,y,z);
const {cos,sin,min,max,abs}=Math;

function pebble(g,p,rad,tilt=0){
  const {rand,range:r,tone,tri,ribbon}=g;
  const wet=tilt<0;
  const tint=tone([0x79634d,0x745038,0x806448,0x524535,0x76685b,0x716150,0x655542][rand()*7|0],(wet?.65:1)*r(.76,1.22));
  const side=tint.clone().multiplyScalar(.58);
  const ry=rad*r(.36,.662),rz=rad*r(.52,.91),t=r(0,6.283);
  const c=cos(t),s=sin(t),rim=[],belly=[],foot=[],facet=[];
  const crown=v(p.x+.139*rad,p.y+ry*.844,p.z-.097*rad);
  const count=rad>.21?10:6;
  for(let i=0;i<count;i++){
    const a=i*(Math.PI*2/count)+r(-.157,.157),x=cos(a)*rad,z=sin(a)*rz;
    const dx=c*x+s*z,dz=c*z-s*x;
    const k=r(.395,.729),f=r(.79,1.06);
    foot.push(v(p.x+dx*.83,p.y-ry-.052,p.z+dz*.83));
    belly.push(v(p.x+dx*f,p.y+ry*r(-.205,.143),p.z+dz*f));
    rim.push(v(p.x+dx*k+.057*rad,p.y+ry*r(.42,.749)+tilt*dx,p.z+dz*k));
    facet.push(tint.clone().multiplyScalar(r(.81,1.17)));
  }
  const dark=side.clone().multiplyScalar(.36);
  for(let j=0;j<count;j++){
    const k=(j+1)%count;
    ribbon('earth',foot[j],belly[j],belly[k],foot[k],dark,side,side,dark);
    ribbon('earth',belly[j],rim[j],rim[k],belly[k],side,facet[j],facet[k],side);
    tri('earth',facet[j],rim[k],rim[j],crown);
  }
}
const fern=[0x7d8433,0x777237,0x93a152,0xa3955b,0x7a7a35,0x8c9746,0x999d5c,0x788346,0x626b2f];
const straw=[0xb5a465,0xa7985b,0xbd9e70,0x997e41];
function sedges(g,o,height,breadth,rich){
  const {rand,range:r,tri,ribbon,tone}=g;
  const count=(rich?32:18)+12*rand()|0;
  const base=tone(0x443315,r(.72,1.08));
  const seed=rand(),drift=r(0,6.28),wind=height*r(.041,.25);
  for(let j=0;j<count;j++){
    const colour=rand()>.83+.15*seed?straw:fern;
    const tint=tone(colour[rand()*colour.length|0],r(.7,1.25));
    const a=2.4*j+drift+r(-.69,.69),u=cos(a),w=sin(a);
    const reach=Math.sqrt(rand()),lean=r(.1,.42)+.51*reach;
    const reed=rand()<.114,blade=r(.011,.036)*Math.min(1,1.13*height);
    const h=height*r(.56,1.45)*(reed?1.31:(1-.38*reach));
    const b=o.clone().add(v(u*breadth*reach,-.133,w*breadth*reach));
    const stalk=b.clone().add(v(u*h*lean*.18,h*.72,w*h*lean*.18));
    const tip=b.clone().add(v(u*h*lean*.71+wind,h*(reed?1.22:1.29-.39*lean),w*h*lean*.71));
    const cross=v(-w*blade,.009,u*blade);
    const top=stalk.clone().addScaledVector(cross,.67);
    ribbon('earth',b,b.clone().add(cross),top,stalk,base,base,tint,tint);
    tri('earth',tint,stalk,top,tip);
    if(reed){
      const end=tip.clone().add(v(.006+.064*u,h*.17,w*.064));
      const edge=tip.clone().add(v(-.008*w,0,.008*u));
      const tipColour=rand()<.68?0x947340:0xab995a;
      ribbon('earth',tip,edge,end.clone().add(v(-.006*w,0,.006*u)),end,tint,tint,tipColour,tipColour);
      for(let l=0;l<5;l++){
        const k=l*2.4+a;
        const base=tip.clone().lerp(end,l*.16);
        const head=base.clone().add(v(cos(k)*.023+.014*u,h*r(.039,.089),sin(k)*.023));
        tri('earth',tipColour,base,head,base.clone().add(v(.006*w,.003,-.006*u)));
      }
    }
  }
}

export function riverMargin(g,ctx,sightings){
  const {range:r,rand,tone,ribbon}=g;
  const clay=new Color(0x886347),wet=new Color(0x49321c),olive=new Color(0x575633);
  function section(inner,outer,pan){
    const {x,z}=inner;
    const grain=sin(1.271*x+z*.31)+cos(1.92*z+.531*x);
    const bay=.24+.117*grain+.079*sin(2.12*x+2.17*z);
    const edge=min(.943,max(bay+.277,bay+.37+.22*cos(2.14*x-1.83*z)));
    const levels=[0,max(.08,bay*.43),bay+.21,edge,1];
    const top=levels.map(f=>inner.clone().lerp(outer,f));
    top[0].y-=.004;
    top[1].y+=.031+.073*sin(1.23*z+.35*x);
    top[2].y+=.098+.076*grain;
    top[3].y+=.044+.043*sin(2.19*z-.52*x);
    const d=.87+.46*cos(2.41*x+1.34*z)+.11*grain;
    const moss=.5+.33*sin(x*.61+z*.59)+.16*cos(.723*x);
    const colours=[wet.clone().multiplyScalar(.67*d),wet.clone().multiplyScalar(d+.19),
      clay.clone().lerp(olive,moss*(pan?.86:.42)).multiplyScalar(.67+d*.33),
      clay.clone().lerp(olive,moss).multiplyScalar(.91+d*.39),olive.clone().multiplyScalar(1+.26*d)];
    return {top,colours};
  }
  function connect(a,b){
    for(let i=0;i<4;i++){
      const x=a.top,y=b.top,r=a.colours,s=b.colours;
      ribbon('earth',x[i],x[i+1],y[i+1],y[i],r[i],r[i+1],s[i+1],s[i]);
    }
  }
  function plant(point,dx,dz,h,bed,d,pan){
    if(d<5.6)return;
    const {x,z}=point;
    const haul=bed&&(bed.worn>.32||abs(bed.v)<14);
    const side=bed?.k>.94?1:0;
    const y=side?h:point.y;
    const p=v(x-dx*1.42*side,y,z-dz*1.42*side);
    const gradient=sin(.986*p.x-.296*p.z)+.73*cos(.694*p.z+.268*p.x);
    const stock=sin(.412*p.x+.337*p.z)+.89*cos(.525*p.z+.279*p.x);
    const low=ctx.free&&d<30||sightings.some(q=>(x-q.x)**2+(z-q.z)**2<1296);
    const slope=pan?.1:side?.42:.18;
    const short=bed?.k>.74&&bed.u>0&&bed.v<11&&bed.v>-37;
    // The ford itself is trampled. Only cobbles and little stones stay
    // in the passage. Keep the foot of a swimming animal unobstructed.
    if(!haul&&stock>-.54&&rand()<.84){
      const clumps=pan?3:2+(rand()>.67?1:0);
      const scale=r(.56,1.24)*(short?.31:pan?.78:low?.64:.91);
      for(let i=0;i<clumps;i++){
        const u=r(-.76,.881),t=r(-.64,.72);
        const o=p.clone().add(v(dx*t-dz*u,.025+max(0,t)*slope,dx*u+dz*t));
        if(!side)o.y=max(o.y,ctx.height(o.x,o.z)+.036);
        sedges(g,o,scale*(1-.35*i/clumps)*r(.64,1.27),r(.076,.22),i===0);
      }
    }
    if(haul||gradient>-.273){
      const boulder=!haul&&gradient>.81&&stock<.47;
      const amount=haul?3:3+(boulder?5:0);
      const width=haul?r(.06,.122):boulder?r(.31,.83):r(.077,.28);
      for(let j=0;j<amount;j++){
        const u=r(-.91,.91),t=r(-.42,.9);
        const o=p.clone().add(v(dx*t-dz*u,-.036+max(t,0)*slope,dx*u+dz*t));
        const radius=width*(j?r(.21,.56):1);
        const soil=ctx.height(o.x,o.z)-.042*radius;
        o.y=side?soil:max(soil,o.y);
        pebble(g,o,radius,t<.09?-.18:.06);
      }
    }
  }
  return {section,connect,plant};
}
