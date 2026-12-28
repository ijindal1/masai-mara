import {gust} from './gust.js';

// The same travelling front bends all the grass layers and the tree crowns.
// Its strength follows the wind heard by the passenger, including on a seek.
export const windUniform=clock=>({get value(){return gust(clock.value)}});
const direction='const vec2 downwind=vec2(1.,.34);';
export const windField=`
  ${direction}
  uniform float windStrength;
  float windPhase(vec2 p,float t){return t*1.67-dot(p,downwind)*.36;}
  float windLean(float phase){
    float wave=sin(phase);
    return .032+.054*wave+windStrength*(.185+.116*wave);
  }
`;

// Integrate the wind over a particle's age. Multiplying its age by the
// current speed pulls old dust backwards when a gust dies down. Sample
// the last 14 seconds once per frame, independent of how we arrived here.
const rate=4,bins=14*rate;
export function windTravel(){
  const value=new Float32Array(bins+1);
  return {value,update(t){
    let speed=gust(t);
    for(let i=1;i<value.length;i++){
      const prior=gust(t-i/rate);
      value[i]=value[i-1]+(.19+.53*(speed+prior))/rate;
      speed=prior;
    }
  }};
}
export const driftField=`
  ${direction}
  uniform float windRun[${bins+1}];
  vec2 driftAt(float age){
    float bin=clamp(age*${rate}.,0.,${bins}.);
    int k=min(int(bin),${bins-1});
    return downwind*mix(windRun[k],windRun[k+1],bin-float(k));
  }
`;
