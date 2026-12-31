// Exercise the normal clock and controls in one uninterrupted visit.
// --full watches every frame. The short pass also tests both ends of
// each timeline, rewind, resuming from a seek and an immediate replay.
import {chromium,webkit} from 'playwright-core';
import {installFrameWatch} from './frame-watch.mjs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {reportRows} from '../studio/src/radio.js';

const flag=s=>process.argv.includes('--'+s);
const phone=flag('phone'),full=flag('full');
const viewport=phone?{width:390,height:844}:{width:1440,height:900};
const url=flag('live')?new URL(process.env.GAME_URL||'http://127.0.0.1:5184/'):
  pathToFileURL(process.env.GAME||'Play Masai Mara.html');
if(flag('live'))url.searchParams.set('mara_check','1');
const browser=flag('webkit')?await webkit.launch({headless:true}):
  await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true,args:['--mute-audio']});
const page=await browser.newPage({viewport,hasTouch:phone,isMobile:phone,
  deviceScaleFactor:phone?2:1,reducedMotion:'no-preference'});
page.setDefaultTimeout(35000);
const errors=[],results=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))});
page.on('crash',()=>errors.push('Browser tab crashed'));
const click=id=>phone?page.locator(id).tap():page.locator(id).click();
try{
  if(!flag('live')){
    if(flag('webkit'))await page.route(/^https?:/,route=>route.abort('internetdisconnected'));
    else await page.context().setOffline(true);
  }
  if(flag('frames'))await page.addInitScript(installFrameWatch);
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:95000});
  await page.locator('#load').waitFor({state:'hidden',timeout:65000});
  const names=reportRows.map(([id])=>id.slice(7));
  for(const id of ['crossing','pursuit',...names]){
    const hero=id==='crossing'?'rf':id==='pursuit'?'hunt':null;
    const seek=(hero||'replay')+'Seek',toggle=hero?hero+'Play':'reportToggle';
    if(!hero){
      if(id===names[0])await click('#arrival');
      await click('#tripMenu');await click('#menu-replays');
    }
    const started=performance.now();
    await click(hero?(hero==='rf'?'#riverPhotoStart':'#huntStart'):'#planList [data-outing="report-'+id+'"]');
    await page.locator(hero?'#'+seek:'#reportUI[data-current='+id+']').waitFor();
    await page.locator('#travelStatus').waitFor({state:'hidden'});
    const start=Math.round(performance.now()-started);
    const slider=page.locator('#'+seek);
    const duration=await slider.evaluate(s=>+s.max-+s.min);
    const unit=hero?1000:1;
    const jump=async f=>{
      const position=await slider.evaluate((s,f)=>{
        s.value=+s.min+(s.max-s.min)*f;
        s.dispatchEvent(new Event('input',{bubbles:true}));
        return +s.value;
      },f);
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      assert.equal(+await slider.inputValue(),position,id+' should pause on seek');
      return position;
    };
    const play=()=>click('#'+toggle);
    if(!full){
      await page.waitForFunction(key=>{
        const s=document.getElementById(key);
        return (+s.value-s.min)/(s.max-s.min)>.018;
      },seek);
      await jump(.94);
      await play();
    }
    if(!phone){
      // A clean view used to leave a still image with no way to tell
      // that the scene had finished. Only natural endings restore UI.
      await page.keyboard.press('h');
      await page.locator('#'+toggle).waitFor({state:'hidden'});
    }
    const sample=await page.evaluate(({seek,toggle,unit,frames})=>new Promise((resolve,reject)=>{
      const s=document.getElementById(seek),button=document.getElementById(toggle);
      const monitor=frames?window.watchScene():null;
      const start=performance.now();
      let count=0,slow=0,peak=0,last=start,moved=start,at=+s.value;
      const limit=setTimeout(()=>reject(Error('Did not finish at '+at)),65000);
      requestAnimationFrame(function tick(){
        const now=performance.now(),position=+s.value;
        count++;peak=Math.max(peak,now-last);
        if(now-last>100)slow++;
        if(now-last>1000)return reject(Error('Long frame at '+position));
        try{monitor?.inspect(now,position)}catch(error){clearTimeout(limit);return reject(error)}
        if(position<at)return reject(Error('Playback unexpectedly reversed'));
        if(position!==at)moved=now;
        if(now-moved>1800)return reject(Error('Clock stopped at '+position));
        last=now;at=position;
        if(button.textContent.trim()==='Replay'){
          clearTimeout(limit);
          if(Math.abs(position-s.max)>.011*unit)return reject(Error('Ended early'));
          resolve({fps:Math.round(count*1000/(now-start)),peak:Math.round(peak),slow,...monitor?.measurements});
        }else requestAnimationFrame(tick);
      });
    }),{seek,toggle,unit,frames:flag('frames')});
    await page.locator('#'+toggle).waitFor({state:'visible',timeout:2500});
    const repeat=performance.now();
    await play();
    await page.waitForFunction(({seek,toggle})=>{
      const s=document.getElementById(seek);
      return document.getElementById(toggle).textContent.trim()==='Pause'&&
        (+s.value-s.min)/(s.max-s.min)<.25&&+s.value>+s.min;
    },{seek,toggle},{timeout:7500});
    const restart=Math.round(performance.now()-repeat);
    await play();
    const late=await jump(.81),early=await jump(.15);
    assert(late-early>duration*.64,'Rewind failed for '+id);
    if(phone)await play();
    else{
      await slider.focus();
      await page.keyboard.press('Space');
    }
    await page.waitForFunction(({seek,early,unit})=>+document.getElementById(seek).value>early+.12*unit,
      {seek,early,unit},{timeout:7500});
    if(id==='lion'){
      await jump(.84);
      await click('#moreReports');
      const again=performance.now();
      await click('#planList [data-outing="report-lion"]');
      await page.locator('#travelStatus').waitFor({state:'hidden'});
      await page.waitForFunction(()=>{
        const s=document.getElementById('replaySeek');
        return +s.value>0&&+s.value<2&&document.getElementById('reportToggle').textContent==='Pause';
      },null,{timeout:7500});
      console.log('Reselected lion from menu in',Math.round(performance.now()-again),'ms');
    }
    assert.deepEqual(errors,[]);
    results.push({id,start,restart,...sample});
    console.log(id,JSON.stringify(results.at(-1)));
    if(hero)await click('#'+hero+'Exit');
  }
  await click('#reportDrive');
  await page.locator('#reportUI').waitFor({state:'hidden'});
  await page.locator('#travelStatus').waitFor({state:'hidden'});
  await click('#tripMenu');
  await page.locator('#menu-replays').waitFor();
  assert.deepEqual(errors,[]);
  console.log('All '+results.length+' scenes completed, restarted, rewound, resumed and returned to the trip menu.');
}finally{
  await browser.close();
}
