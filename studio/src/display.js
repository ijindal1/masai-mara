import {tripStorage} from './storage.js';
import './display.css';

const key='engine-off.mara.display.1';
const modes=['auto','native','performance'];

export function setupDisplay(renderer,small){
  const dialog=document.getElementById('instructions');
  const gl=renderer.getContext();
  const maxSide=Math.min(renderer.capabilities.maxTextureSize,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
  const defaults=()=>small?1:Math.min(1.36,devicePixelRatio);
  let width,height,scale=defaults(),mode='auto',controls;
  try{
    const saved=tripStorage.getItem(key);
    if(modes.includes(saved))mode=saved;
  }catch{}
  // Give an overcommitted device a way back to adaptive resolution.
  renderer.domElement.addEventListener('webglcontextlost',()=>{
    try{if(mode==='native')tripStorage.removeItem(key)}catch{}
  });

  function ratio(choice){
    const area=width*height;
    let requested=Math.min(scale,defaults()),budget=small?1150000:2860000;
    if(choice==='native'){
      requested=devicePixelRatio;
      budget=small?2560*1440:3840*2160;
    }else if(choice==='performance'){
      requested=Math.min(.76,devicePixelRatio);
      budget=small?660000:1250000;
    }
    return Math.min(requested,Math.sqrt(budget/area),maxSide/Math.max(width,height));
  }

  function readout(){
    if(!controls||!width||!height)return;
    const choice=controls.querySelector('input:checked').value;
    const factor=ratio(choice);
    const pixels=(w,h)=>w+' × '+h+' px';
    controls.querySelector('output').textContent=pixels(gl.drawingBufferWidth,gl.drawingBufferHeight);
    const detail=choice==='auto'?'Resolution adapts as you explore.':
      choice==='performance'?'Fewer pixels for smoother motion.':
      factor<devicePixelRatio?'Capped to protect graphics memory.':'Screen detail at full resolution. Motion may slow.';
    const preview=choice===mode?'':'On return · '+pixels(Math.floor(width*factor),Math.floor(height*factor))+'. ';
    controls.querySelector('small').textContent=preview+detail;
  }
  function resize(w,h){
    if(w<1||h<1)return;
    width=w;height=h;
    renderer.setDrawingBufferSize(w,h,ratio(mode));
    readout();
  }
  function lower(severe=true){
    if(mode!=='auto'||scale<=(severe?.77:1.01))return;
    scale=severe?Math.max(.76,scale*.82):Math.max(1,scale*.901);
    if(width&&height)resize(width,height);
  }
  if(dialog){
    controls=document.createElement('section');
    controls.id='displaySettings';
    controls.innerHTML=`
      <div><b id="displayTitle">Resolution</b><output aria-label="Rendered pixels"></output></div>
      <div role="radiogroup" aria-labelledby="displayTitle" aria-describedby="displayHint">
        <label><input type="radio" name="resolution" value="auto"><span>Auto</span></label>
        <label><input type="radio" name="resolution" value="native"><span>Native</span></label>
        <label><input type="radio" name="resolution" value="performance"><span>Smooth</span></label>
      </div>
      <small id="displayHint" aria-live="polite"></small>`;
    dialog.querySelector('#qualityTools').append(controls);
    controls.querySelector('[value="'+mode+'"]').checked=true;
    controls.addEventListener('change',readout);
    // A resize clears WebGL. Keep the paused scene behind this dialog
    // intact while comparing settings and apply once rendering resumes.
    dialog.addEventListener('close',()=>{
      const choice=controls.querySelector('input:checked').value;
      if(choice===mode)return;
      mode=choice;scale=defaults();
      try{tripStorage.setItem(key,mode)}catch{}
      if(width&&height)resize(width,height);
    });
    // Compact phone layouts hide the help icon. Use the existing trip
    // planner as a second way in, with focus returning to it on close.
    const link=document.createElement('button');
    link.type='button';link.id='displayHelp';
    link.textContent='How to play & display';
    link.onclick=()=>{dialog.showModal();controls.scrollIntoView({block:'center'})};
    document.getElementById('planFooter')?.after(link);
  }
  return {resize,lower};
}
