// Simulate fast and delayed frame delivery without loading the host CPU.
// Real-time playback, including the waits between pictures, is tested
// independently in check-playback and check-drive.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {installFrameWatch} from './frame-watch.mjs';

const phone=process.argv.includes('--phone');
const viewport=phone?{width:390,height:844}:{width:1100,height:730};
const browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true,args:['--mute-audio']});
try{
  const page=await browser.newPage({viewport,deviceScaleFactor:2,hasTouch:phone,isMobile:phone});
  await page.context().setOffline(true);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,150))});
  page.setDefaultTimeout(35000);
  await page.addInitScript(installFrameWatch);
  await page.addInitScript(()=>{
    const frame=requestAnimationFrame.bind(window);
    let ms=1000,previous;
    window.step=1000/60;
    window.requestAnimationFrame=callback=>frame(t=>{
      if(previous!==t){previous=t;ms+=window.step}
      callback(ms);
    });
  });
  const url=pathToFileURL(process.env.GAME||'Play Masai Mara.html');
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:95000});
  await page.locator('#load').waitFor({state:'hidden',timeout:65000});
  const click=selector=>phone?page.locator(selector).tap():page.locator(selector).click();
  const sizes=async(n,step=1000/60)=>page.evaluate(async({n,step})=>{
    const monitor=window.watchScene(),view=document.getElementById('view'),widths=[];
    window.step=step;
    for(let i=0;i<n;i++){
      await new Promise(requestAnimationFrame);
      if(widths.at(-1)!==view.width){
        widths.push(view.width);
        monitor.inspect(230*i,i);
      }
    }
    window.step=1000/60;
    return widths;
  },{n,step});
  const choose=async mode=>{
    await click('#tripMenu');await click('#menu-guide');
    await click('#displaySettings input[value="'+mode+'"]');
    await click('#instructions .dismiss');
    await page.locator('#instructions').waitFor({state:'hidden'});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  };
  await click('#arrival');
  const start=Math.floor(viewport.width*1.36),light=Math.floor(viewport.width*.76);
  assert.deepEqual(await sizes(78),[start]);
  assert.deepEqual(await sizes(8,120),[start,light],'Auto should shed load in one step');
  assert.deepEqual(await sizes(510),[light,Math.floor(viewport.width*(phone?.84:.94))],'Recover gradually');
  await choose('native');
  assert.deepEqual(await sizes(16,120),[viewport.width*2],'Native should stay at the selected resolution');
  await choose('performance');
  assert.deepEqual(await sizes(28),[light],'Smooth should use the low pixel budget');
  await choose('auto');
  assert.deepEqual(await sizes(7),[start],'Returning to Auto should clear the previous load history');
  assert.deepEqual(errors,[]);
  console.log(phone?'Touch':'Desktop','Auto adapted without blank frames. Native, Smooth and returning to Auto passed.');
}finally{
  await browser.close();
}
