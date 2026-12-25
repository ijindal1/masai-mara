import * as T from 'three';

// A single Land Cruiser leaves a pair of compressed bands, low raised lips
// on both sides and a rough island between them. On the wider regional
// roads each lane gets a pair. Surface heights are in metres.
const {min,max,abs,sin,cos,exp}=Math;
export function wheelRelief(m,side,pair=false){
  if(!pair&&(m<=20||m>=2496)||abs(side)>(pair?3.23:2.44))return 0;
  const channel=pair?abs(abs(side+.08*sin(m*.26)+.056*sin(m*.66))-1.17+.055*sin(m*.13))
                    :abs(side+.072*sin(m*.61)+.056*sin(m*.223));
  const r=abs(channel-(pair?.828:.852));
  const width=.99+.153*sin(.63*m+side)+.117*cos(.396*m-1.12*side);
  const cut=exp(-14*(r/width)**2);
  const lip=exp(-37*(r-.418*width)**2);
  const trough=.059+.019*cos(m*.83+side)+.023*sin(m*.46)+.011*sin(1.12*m-side*.8);
  const shoulder=1-min(1,max(0,abs(side)-(pair?2.23:1.44)));
  const pebble=sin(3.2*m+7.1*side)*.008+cos(2.76*side-5.14*m)*.006;
  const centre=.014*exp(-7*channel*channel)*(.73+.41*cos(m*.584)+.28*sin(.971*m));
  const depth=(.008+lip*.032+centre+pebble*(1.-.56*cut)-cut*trough)*shoulder;
  return !pair?depth*min(1,(m-20)/18,(2496-m)/15):depth;
}

// Locally split only the 1⅓ m cells touched by a dirt road. Build each new
// edge once. On outer edges use interpolation so the adjacent regular grid
// and the new grid agree exactly, including at the 96 m tile boundaries.
export function splitTrack(g,n,sample){
  const orig=g.attributes,route=orig.routeData;
  const marked=new Uint8Array(n*n);
  let count=0;
  const index=(i,j)=>i+j*(n+1);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    if(route.getY(index(i,j))>5.3)continue;
    marked[j*n+i]=1;
    count++;
  }
  if(!count)return;
  const positions=Array.from(orig.position.array);
  const tracks=Array.from(route.array),uv=Array.from(orig.uv.array);
  const ix=[],ids=new Map(),stride=n*4+1;
  function at(i,j,x,z){
    const a=i*4+x,b=j*4+z,key=b*stride+a;
    if(!(a%4)&&!(b%4))return index(a/4,b/4);
    if(ids.has(key))return ids.get(key);
    const t=positions.length/3;
    const l=index(i,j),r=index(i+1,j+1);
    const u=T.MathUtils.lerp(positions[3*l],positions[3*r],x*.25);
    const v=T.MathUtils.lerp(positions[3*l+2],positions[3*r+2],z*.25);
    const {y,s,d,side,branch}=sample(u,v);
    const outerX=(x===0&&(!i||!marked[j*n+i-1]))||(x===4&&(i===n-1||!marked[j*n+i+1]));
    const outerZ=(z===0&&(!j||!marked[(j-1)*n+i]))||(z===4&&(j===n-1||!marked[(j+1)*n+i]));
    let h=y;
    if(outerX)h=T.MathUtils.lerp(positions[3*index(i+x/4,j)+1],positions[3*index(i+x/4,j+1)+1],z*.25);
    if(outerZ)h=T.MathUtils.lerp(positions[3*index(i,j+z/4)+1],positions[3*index(i+1,j+z/4)+1],x*.25);
    ids.set(key,t);positions.push(u,h,v);uv.push(u/4,v/4);tracks.push(s,d,side,branch);
    return t;
  }
  const quad=(a,b,c,d)=>ix.push(a,c,b,c,d,b);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    if(!marked[j*n+i]){
      quad(index(i,j),index(i+1,j),index(i,j+1),index(i+1,j+1));
      continue;
    }
    for(let z=0;z<4;z++)for(let x=0;x<4;x++)
      quad(at(i,j,x,z),at(i,j,x+1,z),at(i,j,x,z+1),at(i,j,x+1,z+1));
  }
  g.setIndex(ix);
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(new Float32Array(positions.length),3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('routeData',new T.Float32BufferAttribute(tracks,4));
}

// The heavier fragments work loose on the raised edges of a rut. A
// low angular piece of shale with its lower half darkened where the
// stone meets the ground. Embedded tips are just a few cm across.
export function roadStone(){
  const rock=new T.IcosahedronGeometry(1);
  const p=rock.attributes.position,tone=new T.Float32BufferAttribute(new Float32Array(3*p.count),3);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
    const k=1+.155*sin(16*x+26*y-7*z);
    p.setXYZ(i,x*k+.219*y-.13*z,y*(1.+.32*cos(x*3.8+z*6.15)),z*k-.094*x);
    const v=.316+.691*T.MathUtils.smoothstep(y,-.46,.448);
    tone.setXYZ(i,v,v,v*.984);
  }
  rock.setAttribute('color',tone);rock.computeVertexNormals();
  return [rock,new T.MeshStandardMaterial({roughness:1,vertexColors:true})];
}

// Small inclusions in the dirt between the larger 3D stones. Filter by
// footprint before they become subpixel, to avoid shimmer when moving.
export const granules=`
  uniform sampler2D laterite,ragged;
  // The surface is measured across the wheel paths. Large offsets along
  // each lane change the stones and worn patches without breaking the rut.
  vec3 trackColour(vec2 p,float m,float axle,float noise,float base,float distanceToCamera){
    vec2 pattern=vec2(.5+axle*.218,.141*m);
    vec2 dx=dFdx(pattern),dy=dFdy(pattern);
    if(abs(axle)>2.91||distanceToCamera>164.)return vec3(.402,.208,.113)*(.92+.51*noise+.61*base);
    float drift=.033*sin(m*.26-axle*.15)+.023*sin(m*.69+axle*.4)+.112*sin(.084*m+.163*axle);
    vec2 q=vec2(pattern.x,.171*m+base*.031+drift);
    float wobble=.009*sin(.41*m+1.39*axle)+.004*sin(1.71*m+3.31*axle);
    q.x=clamp(q.x+.014*noise+wobble,.006,.994);
    // Overlap two samples at the tile boundary.
    vec3 a=textureGrad(laterite,q,dx*.85,dy*.85).rgb;
    vec2 mirror=vec2(1.-q.x,1.58-q.y);
    vec3 b=textureGrad(laterite,mirror,-dx*.86,-dy*.86).rgb;
    float start=abs(fract(q.y)-.5);
    float mixIn=smoothstep(.13,.48,start+.19*noise+.105*sin(m*.33));
    vec3 gravel=mix(a,b,mixIn);
    gravel*=vec3(.882,.918,.991);
    // Break the polished ruts with patches of old stubble and gravel.
    // Mask their joins with the bare soil. Keep texture gradients tied
    // to the metric wheel paths instead of the high frequency scuffs.
    float along=pattern.y+.29*drift+.03*base+.026*axle;
    float amount=smoothstep(.012,.156,.5-abs(.5-fract(along)));
    float crown=1.-smoothstep(.07,.648,abs(axle)-.25*noise);
    float fringe=smoothstep(.832,1.51,abs(axle)-.36*noise);
    float wear=clamp(.723+.27*crown+.169*fringe+.37*base+.58*noise+.179*cos(m*.47+.97*axle),.27,1.);
    vec3 debris=textureGrad(ragged,vec2(q.x,along),dx*.854,dy*.854).rgb;
    vec3 surface=mix(gravel,debris*vec3(1.043,.964,.874),amount*wear);
    vec3 average=vec3(.415,.221,.121);
    surface=max(vec3(.022),average+1.196*(surface-average));
    float shade=clamp(.976+noise*.527+base*.552,.55,1.39);
    float chip=smoothstep(.41,.77,debris.r);
    float upper=1.-smoothstep(.026,.126,abs(abs(axle)-1.178+.19*noise+.124*base));
    float worn=smoothstep(.246,.551,surface.r)*(.58+.381*chip);
    surface=mix(surface,vec3(.57,.408,.28)*(.69+.83*surface.g),.267*worn);
    // A driver avoids deep ruts by a tyre-width. Part of the older
    // imprint survives beside the compressed surface. Loose fragments
    // migrate to the ridge between the passes and down the washouts.
    float e=abs(axle+.027*sin(m*.917+axle)+.039*sin(.384*m));
    float seam=abs(e-.823+.027*noise+.034*sin(m*.29+axle));
    float outside=abs(e-1.33-.083*base+.018*sin(m*.487-2.1*axle));
    float trail=1.-smoothstep(.085,.25,seam+.11*noise);
    float doubleTrack=(1.-smoothstep(.056,.226,outside+.18*noise))*(.65+.23*sin(m*.419-axle)+.29*base);
    float lip=1.-smoothstep(.036,.13,abs(seam-.206)+.122*noise);
    float gritBand=smoothstep(.032,.213,seam-.07*base)*
        (.46+.54*smoothstep(.39,.74,e+.416*noise+.07*base));
    vec2 grains=vec2(.5+.048*axle+.028*noise,along+.17+.08*base);
    vec3 fragments=textureGrad(ragged,grains,dx*vec2(.291,.757),dy*vec2(.291,.757)).rgb;
    float grit=clamp(dot(fragments-vec3(.329,.181,.105),vec3(.58,.52,.24)),-.126,.364);
    float looseRim=smoothstep(.095,.275,grit+.054*noise)*gritBand;
    float wash=.5+.5*sin(.64*m+.72*axle+.61*base);
    vec3 oldRoad=vec3(.451,.263,.166)*(.959+.172*wash+grit*.83);
    vec3 track=mix(surface,oldRoad,.69*doubleTrack+.108*trail);
    track*=vec3(.977,.983,.992)*(1.-.259*lip+.084*trail+.072*gritBand);
    track+=vec3(.585,.481,.367)*grit*(.145+.337*gritBand);
    track+=looseRim*vec3(.186,.157,.122);
    return max(vec3(.029),track*shade*(1.+.163*amount*chip-.127*upper));
  }

  float grit(vec2 p,float size,float seed,float footprint){
    vec2 uv=p*size;
    vec2 cell=floor(uv);
    vec3 h=fract(cell.xyx*vec3(.1031,.103,.0973)+seed);
    h+=dot(h,h.yzx+33.33);
    h=fract((h.xxy+h.yzz)*h.zyx);
    vec2 q=fract(uv)-(.21+h.xy*.58);
    q.y+=q.x*(h.z-.5)*1.3;
    q.x*=.79+.39*h.x;
    float r=max(abs(q.x)*.87+.42*abs(q.y),length(q));
    float base=mix(.061,.253,h.y*h.y);
    float a=max(.018,footprint*size*.49);
    float fleck=1.-smoothstep(base-a,base+a,r);
    float rim=1.-smoothstep(base+.06-a,base+.065+a,length(q+vec2(.024,.035)));
    float n=(fleck*(.56+h.z*1.95)-rim*.79)*smoothstep(.14,.46,h.x+.24*h.y);
    return n*(1.-smoothstep(.25,.76,size*footprint));
  }
  vec3 hardpack(vec3 soil,vec2 p,float track,float silt,float distanceToCamera){
    float footprint=max(.0001,length(fwidth(p))*.43);
    float coarseness=clamp(1.024+.63*silt-.53*track,.259,1.07);
    float shards=grit(p,5.7,.041,footprint)+.83*grit(mat2(.6,.8,-.8,.6)*p,9.4,.71,footprint);
    vec3 scatter=vec3(1.26,1.49,1.74)*max(0.,shards)+vec3(.74)*min(0.,shards);
    return soil*max(vec3(.22),1.+scatter*coarseness*(1.-smoothstep(19.,49.,distanceToCamera)));
  }

  // The entry road is seen from both the transfer and the free drive.
  // The second lane curves in to meet the main road beyond the gate.
  vec4 gateDrive(sampler2D tarmac,sampler2D soil,vec2 p,vec3 dirt,vec2 hills,
    vec2 drift,vec2 clumps,float variation,float grain,float fleck,float noise,float depthRoad){
      float d=abs(p.x),z=p.y;
      float gate=max(abs(p.x-3.2)-6.5,abs(z)-10.);
      float curve=smoothstep(9.89,28.4,-z);
      float spur=abs(p.x-6.4+5.5*curve);
      float lane=max(spur-2.76,abs(z+4.)-24.);
      float split=abs(p.x-.706*curve);
      float tear=1.55*sin(p.x*2.91+1.7*drift.x)+1.24*sin(p.x*6.3+2.6*noise);
      float apronEnd=max(smoothstep(20.75,31.92,-z+noise*4.9+tear+1.28*split),
        smoothstep(15.,26.,z+noise*7.+cos(p.x*1.6)));
      float asphalt=min(min(gate,lane),max(split-2.8,abs(z+3.)-30.));
      vec3 tar=texture2D(tarmac,p*.236).rgb;
      float holes=texture2D(tarmac,mat2(.57,-.822,.822,.57)*p*.068+hills*.18).r-.282;
      float distToLane=min(split,spur);
      float vergeDust=smoothstep(1.23,2.849,distToLane+.84*variation+.68*grain);
      float scoured=1.-smoothstep(.062,.569,abs(distToLane-.854+variation*.19));
      float fromGate=smoothstep(3.4,17.4,abs(z)+2.9*variation);
      float runoff=clamp((distToLane-.92)*.7+.42*fleck+.281*grain,0.,1.);
      vec3 aggregates=texture2D(tarmac,p*vec2(.537,.371)+.017*drift).rgb;
      float abrasion=texture2D(soil,p*vec2(.724,.148)+.027*clumps).r-.48;
      tar=max(vec3(.039),tar*vec3(.431,.496,.502)+aggregates*vec3(.229,.236,.257)
       +vec3(.019,.031,.035)+holes*.323);
      tar*=.986+.65*grain+.34*fleck+.531*variation+.19*drift.g;
      float weathered=smoothstep(.024,.286,holes+variation*.84+grain*.43+.26*abrasion);
      float deposit=clamp(.113+.183*vergeDust+.327*weathered+.18*runoff+.11*fromGate+.19*noise,.1,.84);
      vec3 powder=max(vec3(.063),vec3(.477,.304,.167)*(1.+1.34*grain+.936*fleck+variation+.39*abrasion));
      tar=mix(tar,powder,deposit);
      tar*=.941+.097*scoured-.13*exp(-6.*distToLane*distToLane)*(1.-fromGate)+.28*abrasion;
      tar=hardpack(tar,p,.975,holes,depthRoad);
      float front=clamp(scoured+.51*grain+.29*variation,0.,1.);
      float splitEnd=smoothstep(15.,26.75,-z);
      float wheelDust=smoothstep(16.,32.,-z+noise*9.+tear-.47*split)*(.31+.46*front+.11*grain);
      float crack=smoothstep(.046,.124,abs(.122*sin(z*.974)+.093*variation+.133*holes-.46*grain));
      tar*=1.-.117*crack*weathered*splitEnd;
      tar+=splitEnd*vec3(.024,.018,.007)*(.72+abrasion+.14*grain);
      tar=mix(tar,dirt,wheelDust);
      return vec4(tar,(1.-smoothstep(-.27,.68,asphalt+.711*noise))*(1.-apronEnd)*(1.-smoothstep(30.7,32.9,abs(z))));
  }
`;
