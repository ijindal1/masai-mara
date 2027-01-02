// Milliseconds on the five finished recordings, including their lead-in.
// Each vowel has an attack, a peak, a release, a jaw opening and a lip
// rounding. These describe articulation. The decoded performance supplies
// the dynamics, the gaps between syllables and the playback clock.
export const phrases={
  calf:[
    [365,415,477,.154,.38],[473,521,596,.18,0],[581,634,684,.091,.02],
    [633,687,747,.17,.012],[738,777,840,.109,.04],[839,914,1025,.213,.29]
  ],
  listen:[
    [166,228,319,.18,.39],[263,323,446,.207,.04],
    [1369,1448,1516,.121,.032],[1454,1546,1696,.195,.012]
  ],
  chase:[
    [83,216,409,.221,.026],[529,676,911,.167,.041],[1165,1281,1520,.216,.46]
  ],
  eyes:[
    [243,418,625,.213,.026],[1264,1348,1457,.139,.46],[1414,1538,1691,.24,.016],
    [1672,1734,1792,.174,.099],[1807,1841,1897,.118,.015],[1893,1942,1998,.188,.077],
    [2002,2041,2103,.11,.026],[2115,2192,2308,.212,.408],[2358,2404,2491,.164,.12],
    [2510,2612,2826,.147,.031]
  ],
  herd:[
    [434,527,649,.16,.041],[651,716,797,.188,.018],[795,857,984,.225,.129]
  ]
};

export function guideTake(name,clip){
  const beats=phrases[name];
  return {name,clip,beats,pending:true,until:beats.at(-1)[2]*.001+.09};
}

// A quiet hiss doesn't need a full jaw opening. A short RMS window and
// the manually placed articulations retain stops and closed consonants.
// Read a single channel once when decoding, never scan the audio per frame.
export function dynamics(data,rate){
  const hop=Math.round(rate*.01),n=Math.ceil(data.length/hop);
  const levels=new Float32Array(n);
  let peak=.00001;
  for(let k=0;k<n;k++){
    const begin=Math.max(0,(k-1)*hop),end=Math.min(data.length,(k+2)*hop);
    let total=0;
    for(let i=begin;i<end;i++)total+=data[i]*data[i];
    levels[k]=Math.sqrt(total/(end-begin));
    peak=Math.max(peak,levels[k]);
  }
  for(let k=0;k<n;k++)levels[k]=Math.min(1,Math.sqrt(levels[k]/peak)*1.3);
  return levels;
}
export function followVoice(take,ctx,buffer,start){
  const levels=dynamics(buffer.getChannelData(0),buffer.sampleRate);
  take.levels=levels;
  take.elapsed=()=>{
    const out=ctx.getOutputTimestamp?.().contextTime;
    return (out>0?out:ctx.currentTime)-start;
  };
}
export function silenceVoice(take){
  take.elapsed=()=>Infinity;
}

export function speechShape(take,age){
  let jaw=0,purse=0,brow=0;
  const ms=age*1000;
  for(const [on,peak,off,open,round] of take.beats){
    if(ms<on||ms>=off)continue;
    const u=ms<peak?(ms-on)/(peak-on):1-(ms-peak)/(off-peak);
    const amount=Math.sin(.5*Math.PI*u);
    jaw=Math.max(jaw,open*amount);
    purse=Math.max(purse,round*amount);
    brow=Math.max(brow,amount*(open>.19?.26:.113));
  }
  if(take.levels){
    const k=Math.floor(age*100);
    const level=Math.max(take.levels[k]||0,take.levels[k+1]||0);
    jaw*=.31+.81*level;
    purse*=.73+.27*level;
  }
  return {jaw,purse,brow};
}
