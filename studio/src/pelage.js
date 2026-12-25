import { Vector3, Color, MathUtils } from 'three';
const {cos,sin,abs,exp,sqrt,PI}=Math;
const {smoothstep}=MathUtils;
export const strand=i=>MathUtils.euclideanModulo(sin(97.31*i+1.127)*1753.731,1);

// Join adjacent rings of a lid or a muzzle, winding the far side the other way.
export function rim(m,start,n,side){
  for(let j=0;j<n;j++) {
    const a=start+j,b=start+(j+1)%n;
    if(side>0)m.indices.push(a-n,a,b-n,b-n,a,b);
    else m.indices.push(a-n,b-n,a,b-n,b,a);
  }
}

// The globe, iris, wet margin and two folds of skin sit on the side of
// the orbit. Only the aperture and lashes close with the blink bone.
export function wetEye(m,head,lid,side,options){
  const {x,y,z,wide,tall,slope=.054,forward=.303,depth=.093,radius=.021,mask=0x3c332f}=options;
  const point=(u,v,d)=>new Vector3(x+u+forward*d,y+v+slope*u+depth*d,side*(z+d-forward*u-depth*v));
  const rings=[
    [.001,1.03,0x10100f],[.382,1.02,0x151210],[.463,1.01,0x2e2018],[.635,.963,0x3d291e],
    [.817,.85,0x2c1f17],[.949,.716,0x171619],[1,.666,0x141214],[1.069,.795,0x251f1d],
    [1.178,.765,0x3e342e],[1.221,.706,0x281f1b],[1.318,.745,0x4d4139],
    [1.49,.582,mask],[1.712,.078,mask],[1.935,-1.529,mask]
  ];
  const n=32;
  rings.forEach(([r,d,c],i)=>{
    const start=m.pos.length/3;
    for(let j=0;j<n;j++){
      const a=2*PI*j/n,h=sin(a),q=cos(a);
      const t=1-smoothstep(r,1,1.72);
      const v=tall*(r*h*(1-.365*abs(q)*t)-.162*q*q+.046*q+.079*cos(a*2)*t);
      const bulge=(.113*h-.266*q*q)*exp(-((r-1.185)**2)*10);
      const shade=(i>=10?.75+.143*h+.139*strand(j):.785-.161*h+.048*q);
      const col=new Color(c);
      if(i===3||i===4)col.multiplyScalar(.78+.47*strand(13.97*j));
      m.skin(point(q*wide*r,v,(d+bulge)*radius),col,i<7?-2:i===7?-3:-1,lid,t,head,shade);
    }
    if(i)rim(m,start,n,side);
  });
  // A narrow cool reflection above the iris and a tiny bright facet.
  for(const [u,v,d,w,k,c] of [[.161,.279,1.018,.176,.091,0x677d84],[.107,.264,1.056,.083,.082,0xc5d8dd],[-.27,.272,1.024,.033,.065,0xc4c3b8]]){
    const p=point(wide*u,tall*v,d*radius);
    m.oval(lid,c,p.x,p.y,p.z,w*wide,k*tall,.00121,slope,6,-2);
  }
  for(let j=0;j<24;j++){
    const t=(j+strand(j)*.78)*.082-.972,dx=t*wide,d= strand(j+side*.37),r=strand(j*7.187);
    const dy=tall*(.92*sqrt(Math.max(0,1-t*t))*(1-.325*abs(t))-.163*t*t-.067);
    const lash=(du,dv,z,width)=>[...point(dx+du,dy+dv,z).toArray(),width,width*.947];
    m.sweep([lash(0,0,.693*radius,.00111),lash(.004*t,.003+.002*d,1.216*radius,.00087),
      lash(.011*t+.007*(d-.5),.011*r-.004,(1.452+.564*d)*radius,.0001)],
      lid,-1,j%3?0x1c1918:0x332a26,.79,3,1);
  }
}

export function filament(m,start,end,width,colour,bone,root,weight=1){
  const k=m.pos.length/3;
  const direction=end.clone().sub(start);
  const across=new Vector3(-direction.y,direction.x,0).normalize().multiplyScalar(width);
  const mid=start.clone().lerp(end,.526);mid.y+=direction.length()*.074;
  const c=new Color(colour);
  m.skin(start.clone().add(across),c,-4,bone,weight,root,.74);
  m.skin(start.clone().sub(across),c,-4,bone,weight,root,.69);
  m.skin(mid.clone().addScaledVector(across,.642),c,-4,bone,weight,root,.902);
  m.skin(mid.clone().addScaledVector(across,-.642),c,-4,bone,weight,root,.873);
  m.skin(end,c,-4,bone,weight,root,1.12);
  m.indices.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4);
}
