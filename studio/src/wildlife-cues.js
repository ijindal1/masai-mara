// These foley accents share the replay clock with the actors. A cue
// belongs to one animal and fires only on crossing it during playback.
import {grassLanding,breath,alarmSnort,cubMew,woodSpring,leaves} from './field-audio.js';
const moments={
  lion:[[.91,0,breath,.89,.61],[2.59,0,leaves,.38,1.2],[3.29,0,leaves,.6,.79],
    [4.24,0,breath,.94,.56],[7.7,0,leaves,.39,.97],[11.67,0,breath,.73,.68]],
  cubs:[[2.02,1,leaves,.47,1.4],[5.49,1,leaves,.38,1.86],
    [5.72,1,cubMew,.73,1.13],[7.79,1,grassLanding,.35,1.31],
    [8.23,0,breath,.91,.79],[9.78,0,breath,.74,.68],[11.32,1,leaves,.39,1.37],[13.46,1,leaves,.61,.78]],
  stripes:[[.94,0,leaves,.51,.96],[1.68,0,alarmSnort,.67,.87],
    [4.45,1,breath,.33,1.34],[6.17,0,leaves,.67,.82],[10.31,0,breath,.89,.72],[11.14,1,breath,.61,1.36]],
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
  // The zebra's cut and the lioness's check are spaced by an entire
  // stride. Let the scrape come from the ground the animal just left.
  if(hunt?.contacts)for(const hit of hunt.contacts){
    if(hit.kind==='brace'){
      if(passed(view.animalTime,dt,hit.t+.22))play(find(hit.id),breath,1.06,.71);
    }else if(passed(view.animalTime,dt,hit.t)){
      if(hit.kind==='cut')play(hit,grassLanding,1.18,1.17);
      else if(hit.kind==='push')play(hit,leaves,.65,1.61);
      else if(hit.kind==='check')play(hit,grassLanding,1.24,.78);
    }
  }
  if(passage?.leader&&passed(passage.age,dt,-3.13))play(find(passage.leader),grassLanding,1.25,.8);
}
