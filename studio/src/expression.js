import {speechShape} from './speech-timing.js';

// Silent conversations have an approximate cadence based on their text.
// A recorded remark follows the take, never extra directions in a caption.
let line=null;
export function finishLine(id){if(line?.id===id)line=null}
export function directionOfGuide(){return line?.sighting??null}
export function cueLine(id,text,sighting,take){
  if(!text){line=null;return}
  if(take){
    line={id,take,until:take.until,sighting};
    return;
  }
  const notes=[];
  let start=.17;
  for(const word of text.split(/\s+/)){
    const sounds=word.toLowerCase().match(/[aeiouy]+/g)??['e'];
    for(const [i,vowel] of sounds.entries()){
      // Close the lips before a bilabial consonant, anticipate a rounded
      // vowel and hold the opening of the more prominent syllables.
      const close=!i&&/^[bpm]/i.test(word);
      if(close)start+=.044;
      const span=.144+Math.min(.058,.009*word.length)+(vowel.length>1?.047:0);
      notes.push({start,span,round:/[ou]/.test(vowel),wide:/[a]/.test(vowel),close,stress:i===0?1:.78});
      start+=span;
    }
    start+=/[?!.]$/.test(word)?.33:/[,–]$/.test(word)?.205:.054;
  }
  line={id:id==='land'?'naturalist':id,notes,until:start+.18,sighting};
}
export function listeningTo(){
  return line?.face;
}
export function connected(id){return id&&id===line?.id}
const ease=(v,target,blend)=>v+(target-v)*blend;
const bell=(x,width)=>Math.max(0,1-Math.abs(x)/width)**2;
export function expression(o,t,dt,near,eye){
  let {phrase}=o;
  const active=connected(o.id)||o.id==='cab'&&connected('remark');
  const a=t+o.seed;
  // Track the speaker's head for focus only while a conversation is
  // actually open. A driver's passing remark must not distract from a hunt.
  if(active&&near&&line&&line.id!=='remark')line.face=o.bones?.head;
  const chat=near&&['dine','talk','listen','briefing','pool','sofa','fire'].includes(o.mode);
  if(active&&phrase!==line){
    o.phrase=phrase=line;
    o.onset=t;o.word=0;
  }else if(!active)o.phrase=null;
  const beat=active?(phrase.take?.elapsed?.()??(t-o.onset)):0;
  const gesturing=active&&beat>=0&&beat<phrase.until;
  const background=!active&&chat&&Math.sin(a*.99)+.52*Math.sin(a*.52)>.41;
  let jaw=0,purse=0,brow=0;
  if(gesturing&&phrase.take){
    ({jaw,purse,brow}=speechShape(phrase.take,beat));
  }else if(gesturing){
    while(o.word<phrase.notes.length-1&&beat>phrase.notes[o.word+1].start)o.word++;
    const n=phrase.notes[o.word];
    const progress=(beat-n.start)/n.span;
    const vowel=progress<0||progress>1?0:Math.sin(Math.PI*progress);
    jaw=(n.wide?.22:n.round?.111:.156)*Math.pow(vowel,.81)*n.stress;
    purse=n.round?.378*vowel:n.close?.04*vowel:.013*vowel;
    brow=.26*bell(beat-.54,.71)+.18*bell((beat%3.2)-2.77,.83);
  }else if(background){
    jaw=.061+.057*Math.sin(a*24.8);purse=.051+.051*Math.sin(a*13.71);brow=.085;
  }
  // A faster closing lid, a short hold, then a slower opening. Match
  // the lash to the lid so that the two never blink independently.
  const cycle=(a+60+.32*Math.sin(a*.94))%(3.74+.6*Math.sin(o.seed));
  const lid=Math.max(0,Math.min(1,(cycle-.019)/.072,(.236-cycle)/.104));
  const blink=lid*lid*(3-2*lid);
  const welcome=active&&['desk','welcome','maker','steward','dining','picnicHost'].includes(o.id);
  // Body language and the first spoken greeting are one expression.
  // Cap their overlap, and let the face rest when the line is over.
  const exchange=gesturing?.093+.035*Math.sin(beat*3.8)+(welcome?.159*bell(beat-.76,2.31):0):eye?.076:0;
  const smile=Math.max(exchange,o.grin||0)+(background?.073:0);
  const settled=Math.min(.57,(o.squint??.031)+.154*smile+.21*(o.followDown??0));
  for(const mesh of o.blink){
    const v=mesh.morphTargetInfluences,d=mesh.morphTargetDictionary;
    if(d.blink!=null)v[d.blink]=blink+(1-blink)*settled;
    if(d.raise!=null)v[d.raise]=ease(v[d.raise],brow,1-Math.exp(-dt*12));
    const voiced=active&&!!phrase.take;
    // Sampling the take directly keeps short syllables in sync on phones
    // and restores a closed mouth immediately on a pause or cancellation.
    if(d.speak!=null)v[d.speak]=voiced?jaw*.756:ease(v[d.speak],jaw*(o.kind==='desk'?.564:.68),1-Math.exp(-dt*25));
    if(d.round!=null)v[d.round]=voiced?purse:ease(v[d.round],purse,1-Math.exp(-dt*19));
    if(d.smile!=null)v[d.smile]=ease(v[d.smile],smile,1-Math.exp(-dt*5.1));
  }
  o.inflect=ease(o.inflect||0,gesturing?.41+.37*Math.sin(beat*3.46)+.15*Math.sin(beat*4.85):0,1-Math.exp(-dt*6));
  return o.inflect;
}
