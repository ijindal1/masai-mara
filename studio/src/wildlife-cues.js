// These foley accents share the replay clock with the actors. A cue
// belongs to one animal and fires only on crossing it during playback.
import {grassLanding,breath,alarmSnort,cubMew,woodSpring,leaves} from './field-audio.js';
const moments={
  cubs:[[2.02,1,leaves,.47,1.4],[5.49,1,grassLanding,.35,1.7],
    [5.72,1,cubMew,.73,1.13],[7.79,1,grassLanding,.46,1.31],
    [8.23,0,breath,.91,.79],[9.78,0,breath,.74,.68],[13.46,1,leaves,.61,.78]],
  stripes:[[2.83,0,leaves,.66,.8],[3.57,0,alarmSnort,.67,.87],
    [6.3,1,breath,.33,1.34],[9.98,0,breath,.89,.72],[11.42,1,breath,.61,1.36]],
  browse:[[5.16,0,leaves,.85,1.05],[6.88,0,woodSpring,.64,1.62],
    [7.69,0,leaves,.74,1.29],[10.62,0,breath,.69,.77]],
  giraffe:[[4.12,0,leaves,.56,.86],[6.31,1,breath,.87,.81]],
  spotted:[[1.5,0,leaves,.3,1.16],[4.2,0,breath,.63,.79],[9.42,0,leaves,.55,.86],
    [12.97,0,woodSpring,.53,.71],[14.7,0,leaves,.72,.87]],
  gazelle:[[3.32,0,leaves,.67,1.27],[5.84,0,grassLanding,.53,1.33],
    [8.88,0,leaves,.67,1.14],[10.08,0,breath,.62,1.39]]
};
const passed=(time,dt,at)=>time+1e-7>=at&&time+1e-7-dt<at;
export function wildlifeCues(view,dt,play){
  const {log,hunt,passage}=view;
  const find=id=>view.creatures.find(a=>a.id===id);
  const cues=moments[log?.entry?.id];
  if(cues)for(const [at,i,make,volume,rate] of cues){
    if(passed(log.sec,dt,at))play(find(log.entry.actors[i]),make,volume,rate);
  }
  if(hunt&&passed(view.animalTime,dt,hunt.alarm-.73))play(find(hunt.lionId),leaves,.93,.8);
  if(passage?.leader&&passed(passage.age,dt,-3.13))play(find(passage.leader),grassLanding,1.25,.8);
}
