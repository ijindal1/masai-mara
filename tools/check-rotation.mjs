// Rotate the touch view during playback, hide and recover the controls,
// then scrub in both directions. --reduce also blocks persistent storage.
import {chromium,webkit} from 'playwright-core';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const wk=process.argv.includes('--webkit'),reduced=process.argv.includes('--reduce');
const browser=wk?await webkit.launch({headless:true}):await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true,args:['--mute-audio']});
const url=pathToFileURL(process.env.GAME||'Play Masai Mara.html').href;
try{
 const sizes=[[390,844],[844,390],[360,640],[720,360],[414,896],[896,414],[390,844]];
 let index=0;
 function size(){const [width,height]=sizes[index%sizes.length];return {width,height}}
 const p=await browser.newPage({viewport:size(),hasTouch:true,isMobile:true,reducedMotion:reduced?'reduce':'no-preference',deviceScaleFactor:2});
 p.setDefaultTimeout(18000);
 const events=[];
 p.on('pageerror',e=>events.push(e.stack.slice(0,270)));
 p.on('console',m=>{if(m.type()==='error')events.push(m.text().slice(0,175))});
 p.on('crash',()=>events.push('tab crashed'));
 await p.route(/^https?:/,r=>r.abort('internetdisconnected'));
 if(reduced)await p.addInitScript(()=>{
  for(const key of ['localStorage','sessionStorage','indexedDB'])Object.defineProperty(window,key,{get(){throw new DOMException('Access blocked','SecurityError')}});
 });
 const $=key=>p.locator('#'+key);
 const tap=async key=>{await $(key).tap();assert.deepEqual(events,[])};
 const loaded=()=>p.locator('#travelStatus').waitFor({state:'hidden',timeout:37500});
 const rotate=async()=>{index++;await p.setViewportSize(size());await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))};
 const seek=async(key,f)=>$(key).evaluate((s,f)=>{s.value=String(+s.min+(s.max-s.min)*f);s.dispatchEvent(new Event('input',{bubbles:true}));return +s.value},f);
 async function expectMotion(key,button){
  const at=await seek(key,.34);await tap(button);
  const advance=key==='replaySeek'?.16:160;
  await p.waitForFunction(([key,time])=>+document.getElementById(key).value>time,[key,at+advance]);
 }
 async function noBlank(){
  const visible=await p.evaluate(()=>new Promise(resolve=>{
    const c=document.createElement('canvas');
    c.width=96;c.height=64;
    const g=c.getContext('2d');
    requestAnimationFrame(()=>{
      g.drawImage(document.getElementById('view'),0,0,96,64);
      const green=g.getImageData(0,0,96,64).data.filter((_,i)=>i%4===1);
      resolve(Math.max(...green)-Math.min(...green)>5);
    });
  }));
  assert(visible,'Blank view after orientation change');
 }
 await p.goto(url,{waitUntil:'domcontentloaded',timeout:89000});
 await $('load').waitFor({state:'hidden',timeout:58000});
 assert.deepEqual(events,[]);
 console.log('Ready',wk?'WK':'Chrome',reduced?'reduced, storage blocked':'normal');
 for(const code of ['hunt','rf']){
   const isHunt=code==='hunt';
   await tap(isHunt?'huntStart':'riverPhotoStart');await loaded();
   const slider=code+'Seek',toggle=code+'Play';
   await $(slider).waitFor();await rotate();
   await expectMotion(slider,toggle);
   await tap(isHunt?'huntAbove':'rfWide');await rotate();
   await tap(isHunt?'huntZebra':'rfNext');await rotate();
   await expectMotion(slider,toggle);
   await tap(code+'Cinema');await rotate();
   await $(toggle).waitFor({state:'hidden'});
   await p.touchscreen.tap(Math.floor(size().width/2),Math.floor(size().height/2));
   await $(toggle).waitFor();
   await expectMotion(slider,toggle);await noBlank();
   await tap(code+'Exit');await $('intro').waitFor();
   console.log('View and controls returned',code);
 }
 await tap('elephantStart');await loaded();await $('reportToggle').waitFor();
 await expectMotion('replaySeek','reportToggle');
 await tap('reportOrbit');await rotate();await tap('reportOrbit');
 await expectMotion('replaySeek','reportToggle');
 for(const id of ['lion','cubs','hunt','stand','spotted','road','lion']){
    await tap('moreReports');await p.locator('[data-outing="report-'+id+'"]').tap();
    await loaded();await p.locator('#reportUI[data-current='+id+']').waitFor();
    await rotate();await expectMotion('replaySeek','reportToggle');
    await p.evaluate(()=>{const s=document.getElementById('replaySeek');for(let i=0;i<17;i++){
     s.value=(i%2?.04:1-i*.025)*s.max;s.dispatchEvent(new Event('input',{bubbles:true}));
    }});
    await expectMotion('replaySeek','reportToggle');
    await noBlank();console.log('Seek and rotate',id);
 }
 await tap('returnTrip');await $('intro').waitFor();
 assert.deepEqual(events,[]);await tap('arrival');
 await p.waitForFunction(()=>+document.getElementById('travel').value>0);
 await noBlank();assert.deepEqual(events,[]);
 console.log('Back to the gate. No uncaught errors.');
}finally{
  await browser.close();
}
