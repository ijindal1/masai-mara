import {tripStorage} from './storage.js';
import './weather.css';

// A change of season revisits the same geography. The population seed,
// real clock, position and heading all remain untouched.
import {weather} from './conditions.js';
import {fieldConditions,activityNote} from './day.js';
export {weather};
const storageKey='engine-off.mara.weather.1';
let updatePanel;
export function updateHours(){updatePanel?.()}

export function setWeather({green=weather.green,rain=weather.rain,night=weather.night}={}){
  weather.green=green===true;
  weather.rain=rain===true;
  weather.night=night===true;
  try{tripStorage.setItem(storageKey,JSON.stringify({green:weather.green,rain:weather.rain}))}catch{}
  updatePanel?.();
}

export function installWeather(sound,beforeChange){
  const panel=document.getElementById('lightPanel'),trigger=document.getElementById('lightButton');
  if(!panel||!trigger||panel.querySelector('.conditions'))return;
  try{
    const saved=JSON.parse(tripStorage.getItem(storageKey));
    if(saved)setWeather({green:saved.green,rain:saved.rain});
  }catch{}
  const icon=trigger.querySelector('svg');
  const sunny=icon.innerHTML;
  const shower='<path d="M6 15a4.7 4.7 0 1 1-.2-9.4A6.5 6.5 0 0 1 18 7a4 4 0 0 1 0 8M7 17l-1 3m6-5-2 6m7-4-1 3"/>';
  const controls=document.createElement('section');
  controls.className='conditions';
  controls.innerHTML=`
    <div role="group" aria-label="Season">
      <button type="button" data-season="migration">Migration</button>
      <button type="button" data-season="green">Green season</button>
    </div>
    <div role="group" aria-label="Weather">
      <button type="button" data-weather="clear"><svg aria-hidden="true" viewBox="0 0 24 24">${sunny}</svg>Clear</button>
      <button type="button" data-weather="rain"><svg aria-hidden="true" viewBox="0 0 24 24">${shower}</svg>Rain</button>
    </div>
    <p aria-live="polite"></p>`;
  panel.append(controls);
  trigger.title='Time, season and weather (T)';
  const choices=controls.querySelectorAll('button');
  const save=document.createElement('button');
  save.id='savePlace';save.title='Save a view and location in the journal (P)';
  save.innerHTML='<svg aria-hidden="true"><use href="#camera"/></svg> Save this view';
  controls.append(save);
  for(const button of choices){
    button.onclick=()=>{
      sound.unlock();
      const {season,weather:sky}=button.dataset;
      if(season){
        const green=season==='green';
        if(green!==weather.green&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
          document.getElementById('view').animate([{opacity:.15},{opacity:1}],{duration:540});
        }
        beforeChange?.({green});setWeather({green});
      }else {
        const rain=sky==='rain';beforeChange?.({rain});setWeather({rain});
      }
    };
  }
  updatePanel=()=>{
    const season=weather.green?'green':'migration',sky=weather.rain?'rain':'clear';
    const camp=panel.dataset.campHour;
    const h=Number(camp||document.getElementById('sunHour').value)/60;
    const day=fieldConditions(h,weather);
    panel.querySelector('label').htmlFor=camp?'campMinute':'sunHour';
    panel.querySelector('output').setAttribute('for',camp?'campMinute':'sunHour');
    const parked=h<6||h>18.5;
    const note=camp?(parked?'Stay with Peter on the path to Tent 17.':h>=17.2?'Meet Peter by the fire for the walk to your tent.':weather.rain?'Hear the rain on the tent roof, or take shelter in the restaurant.':'For an evening walk, choose Sunset and head to the fire.'):parked?'Moonlit view from a parked jeep. After dark, take a guided drive in Mara North.':activityNote(day);
    document.getElementById('joinNight').hidden=!parked;
    for(const b of panel.querySelectorAll('[data-minute]')){
      b.setAttribute('aria-pressed',String(+b.dataset.minute===Math.round(h*60)));
    }
    for(const button of choices){
      button.setAttribute('aria-pressed',String(button.dataset.season===season||button.dataset.weather===sky));
    }
    controls.querySelector('p').textContent=note;
    icon.innerHTML=weather.rain?shower:sunny;
    document.body.dataset.season=weather.night?'night':season;
    const title=(camp?'Camp light and weather, ':'Time of day, season and weather, ')+document.getElementById('showHour').textContent;
    trigger.title=camp?'Camp light and weather (T)':'Time, season and weather (T)';
    trigger.setAttribute('aria-label',title+', '+(weather.green?'green season':'migration')+', '+sky);
  };
  updatePanel();
}
