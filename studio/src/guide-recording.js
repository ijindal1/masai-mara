// Only voice a few observations, never the text of navigation or menus.
// A caption may give a direction after the spoken sentence.
import calf from './guide/calf.mp3?inline';
import chase from './guide/chase.mp3?inline';
import eyes from './guide/eyes.mp3?inline';
import listen from './guide/listen.mp3?inline';
import herd from './guide/herd.mp3?inline';

const lines=[
  ['Look at the little one.',calf],
  ['Wait. Listen.',listen],
  ['There she goes!',chase],
  ['There. Two eyes just above the water.',eyes],
  ['Here they come.',herd]
];

export function guideRecording(text){
  const line=lines.find(([words])=>text.startsWith(words));
  return line&&{clip:line[1],pending:true};
}
