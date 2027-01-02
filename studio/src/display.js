import {tripStorage} from './storage.js';
import './display.css';
import {frameRate} from './frame-rate.js';

const key='engine-off.mara.display.1';
const modes=['auto','native','performance'];

export function setupDisplay(renderer,small,optics){
  const dialog=document.getElementById('instructions');
  const gl=renderer.getContext();
  const maxSide=Math.min(renderer.capabilities.maxTextureSize,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
  // Preserve some high-DPI detail at a steady 30 Hz. A struggling
  // device can still shed samples and reach the same Smooth budget.
  const density=small?[1.36,1.1,.84,.76]:[1.36,1.22,.94,.76];
  const pixels=small?[1150000,950000,850000,660000]:[2860000,2230000,1450000,1250000];
  let width,height,level=0,mode='auto',controls;
  const rate=frameRate(next=>{
    const previous=level,before=ratio(mode);
    level=next;
    if(width&&height&&(ratio(mode)!==before||previous===3||next===3||(!small&&(previous===0||next===0))))resize(width,height);
  });
  try{
    const saved=tripStorage.getItem(key);
    if(modes.includes(saved))mode=saved;
  }catch{}
  // Give an overcommitted device a way back to adaptive resolution.
  renderer.domElement.addEventListener('webglcontextlost',()=>{
    if(mode==='native'){
      mode='auto';
      if(controls)controls.querySelector('[value="auto"]').checked=true;
      try{tripStorage.removeItem(key)}catch{}
    }
  });

  function ratio(choice){
    const area=width*height;
    const step=choice==='performance'?3:level;
    const requested=choice==='native'?devicePixelRatio:Math.min(density[step],devicePixelRatio);
    const budget=choice==='native'?(small?2560*1440:3840*2160):pixels[step];
    return Math.min(requested,Math.sqrt(budget/area),maxSide/Math.max(width,height));
  }

  function readout(){
    if(!controls||!width||!height)return;
    const choice=controls.querySelector('input:checked').value;
    const factor=ratio(choice);
    const sizeText=(w,h)=>w+' × '+h+' px';
    controls.querySelector('output').textContent=sizeText(gl.drawingBufferWidth,gl.drawingBufferHeight);
    const detail=choice==='auto'?'Resolution adapts as you explore.':
      choice==='performance'?'Fewer pixels for smoother motion.':
      factor<devicePixelRatio?'Capped to protect graphics memory.':'Screen detail at full resolution. Motion may slow.';
    const preview=choice===mode?'':'On return · '+sizeText(Math.floor(width*factor),Math.floor(height*factor))+'. ';
    controls.querySelector('small').textContent=preview+detail;
  }
  function resize(w,h){
    if(w<1||h<1)return;
    width=w;height=h;
    renderer.setDrawingBufferSize(w,h,ratio(mode));
    // Use single-sample colour and depth only at the smoothest setting.
    optics?.smooth(mode==='performance'||(mode==='auto'&&level===3),mode==='auto'&&level>0);
    readout();
  }
  function lower(){if(mode==='auto')rate.lower()}
  function adapt(dt){if(mode==='auto')rate.frame(dt)}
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
      mode=choice;level=0;rate.restart();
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
  return {resize,lower,adapt};
}
