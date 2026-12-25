
// The paths live in the entrance survey frame in metres. The two drainages
// on either side of the west branch are separate, leaving the roads open.
// Travel is measured along each actual offset curve. The leading hoof of a
// calf and one of an adult cover a fixed distance per stride.
import {along} from './route.js';
import {CatmullRomCurve3,Vector3} from 'three';
const {min,max,sqrt,sin,cos,hypot,PI,floor}=Math;
const contours=[
  {
    files:3,space:2.68,interval:4.18,density:.82,
    trail:[[-143,-106],[-117,-103],[-85,-90],[-64,-89],[-42,-97],[-23,-105],
      [-18,-99],[-33,-89],[-47,-80],[-76,-68],[-110,-65],[-139,-73],[-150,-88]]
  },{
    files:4,space:3.05,interval:5.32,density:.85,
    trail:[[-228,-281],[-178,-254],[-115,-221],[-84,-201],[-61,-191],[-42,-171],
      [-26,-166],[-22,-179],[-56,-215],[-107,-251],[-155,-273],[-227,-309],[-251,-299]]
  },{
    files:4,space:4.1,interval:5.37,density:.76,
    trail:[[-410,-402],[-321,-370],[-181,-347],[-122,-354],[-72,-371],[-86,-393],
        [-160,-421],[-253,-445],[-342,-469],[-402,-462],[-440,-423]]
  }
];
// A second grazing basin beyond the bend, in the same coordinates.
// Long fronts split around islands of grass. Use an axis through the
// basin so the parallel files stay apart where the track bends.
const axis=along(680);
const pathOnPlain=points=>points.map(([s,d])=>{
  const a=along(s);
  return [a.x-d*cos(axis.angle),a.z+d*sin(axis.angle)];
});
// Seen from a basket these move together over a saddle rather than
// follow the contours of the road. The outer march skirts the rough
// high ground. The shorter front winds along a second, shallower fold.
// Each joins its distant return path out beyond the crest, at a
// different bearing. Nothing spawns, turns round or waits for the camera.
const valley=[
  {files:4,space:3.82,interval:4.63,density:.89,trail:pathOnPlain([
    [875,66],[819,79],[764,48],[721,41],[659,69],[615,74],[537,52],[478,59],
    [443,78],[411,81],[354,76],[297,89],[245,137],[218,162],[242,255],
    [291,343],[309,433],[434,514],[607,488],[714,454],[853,460],[956,411],
    [1130,416],[1191,350],[1258,294],[1278,205],[1172,132],[1080,94],[969,108]])},
  {files:3,space:4.18,interval:5.14,density:.85,trail:pathOnPlain([
    [786,135],[750,101],[713,85],[649,98],[587,141],[533,138],[469,147],
    [407,122],[364,138],[302,181],[313,223],[370,258],[389,307],[430,367],
    [530,395],[658,363],[758,298],[827,322],[943,305],
    [1008,268],[1080,226],[1038,173],[954,156],[881,137],[835,147]])}
];
export const basinCentre=along(668,-177);

function rail(path,lateral,n){
  const trace=new CatmullRomCurve3(path.map(p=>new Vector3(p[0],0,p[1])),true);
  trace.arcLengthDivisions=768;
  const points=trace.getSpacedPoints(n);
  const bank=[];
  for(let j=0;j<n;j++){
    const p=points[j],f=points[(j+1)%n],b=points[(j+n-1)%n];
    const w=lateral*(1+.16*sin(p.x*.082+p.z*.032)+.17*sin(p.x*.044+p.z*.105));
    const r=w/hypot(f.x-b.x,f.z-b.z);
    bank.push(new Vector3(p.x-(f.z-b.z)*r,0,p.z+(f.x-b.x)*r));
  }
  const trail=new CatmullRomCurve3(bank,true);
  trail.arcLengthDivisions=1400;
  const length=trail.getLength(),steps=Math.ceil(length*.86);
  const samples=trail.getSpacedPoints(steps);
  return {samples,length,steps};
}
export function corridors(seed,basin=false){
  const land=basin?valley:contours;
  let r=seed^(basin?0x96f170b:0x2649fd);
  const random=()=>((r=Math.imul(1664525,r)+1013904223|0)>>>0)/4294967296;
  const routes=[];
  for(let band=0;band<land.length;band++){
    const {files,space,interval,density,trail}=land[band];
    for(let k=0;k<files;k++){
      const path=rail(trail,(k-(files-1)*.5)*space,trail.length*3);
      const speed=.74+.32*random(),column=[],bias=random()*6;
      const end=path.length-2.1;
      for(let s=random()*5.3+1.8;s<end;s+=interval*(.79+.55*random())){
        const pulse=sin(s*.092+band*1.6+bias);
        const block=basin?.71+.34*pulse+.28*cos(.041*s+band)+.21*sin(.19*s+bias):.8+.25*pulse;
        if(random()>density||block<random())continue;
        const size=random()<.116?.59+random()*.15:.871+random()*.216;
        const phase=2*PI*random();
        const cycles=Math.round(4.5*path.length/(size*2*PI));
        // Hands-off rests in the pace are individual and periodic. The
        // hoof contacts and the reduced skeleton use the same distance.
        const breaths=basin?Math.round((.32+.14*size+.053*sin(phase))*path.length/(2*PI*speed)):0;
        const cadence=breaths*(2*PI*speed/path.length);
        column.push({s,cadence,offset:(random()-.5)*(basin?.78:1),size,phase,cycles,colour:.68+.53*random(),
          kind:'Wildebeest',activity:'travel',id:(basin?'basin/':'slope/')+band+'/'+k+'/'+column.length});
      }
      routes.push({...path,band,column,speed,basin});
    }
  }
  return routes;
}
export function positionInFile(r,a,clock,out){
  // Both travel and swing are periodic. Evaluate in double precision to
  // avoid quantising legs on a phone left suspended for several days.
  const pace=r.basin?.392*sin(a.cadence*clock+a.phase*3.1):0;
  const metres=(a.s+r.speed*clock+pace)%r.length;
  const u=metres*r.steps/r.length;
  // Dust samples look back past time zero on the first few frames.
  // Wrap the integer index, retaining the fractional travel and gait.
  const i=floor(u),alpha=u-i,arr=r.samples;
  const n=i<0?i+r.steps:(i===r.steps?0:i);
  const p=arr[n],f=arr[n+1],b=arr[(n+r.steps-1)%r.steps],g=arr[(n+2)%r.steps];
  const x=p.x+(f.x-p.x)*alpha,z=p.z+(f.z-p.z)*alpha;
  const lateral=a.offset+.3*sin(metres/r.length*(2*PI*Math.round(r.length*.033))+a.phase);
  const dx=(f.x-b.x)*(1-alpha)+(g.x-p.x)*alpha,dz=(f.z-b.z)*(1-alpha)+(g.z-p.z)*alpha;
  const scale=1/sqrt(dx*dx+dz*dz);
  out.x=x-lateral*dz*scale;out.z=z+lateral*dx*scale;
  out.y=p.y+(f.y-p.y)*alpha;
  out.dx=dx*scale;out.dz=dz*scale;
  out.tilt=((f.y-b.y)*(1-alpha)+(g.y-p.y)*alpha)*scale;
  out.step=metres/r.length*(2*PI*a.cycles)+a.phase;
  return out;
}

// Trampled openings persist in the dry scrub even when the herds leave.
// Build once in survey space. At four metres per cell the trail includes
// the flanks of the animals and excludes tree trunks from every file.
const tracks=[null,null];
export function onTrail(x,z){
  if(x<-472||x>1000||z>-48||z<-1250)return false;
  const west=x<-9&&z>=-498;
  if(west&&marked(false,x,z))return true;
  return x>-150&&z<-277&&marked(true,x,z);
}
function marked(basin,x,z){
  let trampled=tracks[+basin];
  if(!trampled){
    trampled=tracks[+basin]=new Set();
    for(const route of corridors(0,basin))for(const p of route.samples){
      const i=floor(p.x*.25),j=floor(p.z*.25);
      trampled.add(i*1024+j);
      const a=p.x-i*4,b=p.z-j*4;
      trampled.add((i+(a<2?-1:1))*1024+j);
      trampled.add(i*1024+j+(b<2?-1:1));
    }
  }
  return trampled.has(floor(x*.25)*1024+floor(z*.25));
}
