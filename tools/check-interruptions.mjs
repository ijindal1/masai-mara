// Real browser time. Simulate a cancelled touch, an inactive tab and
// WebGL eviction. This only runs against the local standalone game.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

const phone=process.argv.includes('--phone');
const browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true,args:['--mute-audio']});
const viewport=phone?{width:390,height:844}:{width:1440,height:900};
const page=await browser.newPage({viewport,isMobile:phone,hasTouch:phone,deviceScaleFactor:phone?2:1});
page.setDefaultTimeout(24000);
const errors=[];
let losingOnLoad=false;
page.on('pageerror',error=>errors.push(error.message));
page.on('console',msg=>{
  if(losingOnLoad&&/Graphics interrupted during loading|WebGL: context lost/.test(msg.text()))return;
  if(msg.type()==='error')errors.push(msg.text().slice(0,280));
});
page.on('crash',()=>errors.push('Browser tab crashed'));
const $=id=>page.locator('#'+id);
const tap=b=>phone?b.tap():b.click();
const click=id=>tap($(id));
const wait=async()=>{await $('travelStatus').waitFor({state:'hidden'});assert.deepEqual(errors,[])};
const cdp=await page.context().newCDPSession(page);
const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y,id:7}]:[]});
const frames=(count=3)=>page.evaluate(async n=>{while(n--)await new Promise(requestAnimationFrame)},count);
const value=async id=>+await $(id).inputValue();
async function reloadWithoutGraphics(id){
  // Simulate a browser that never delivers webglcontextrestored. Allow
  // the user to choose Reload and check the new document, not the old UI.
  const before=id?await value(id):null;
  await page.evaluate(()=>{
    window.lostDocument=true;
    document.getElementById('view').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
  });
  await $('viewInterrupted').waitFor();
  await Promise.all([page.waitForEvent('domcontentloaded',{timeout:60000}),tap(page.locator('#viewInterrupted button'))]);
  await $('load').waitFor({state:'hidden',timeout:65000});
  await frames(6);
  assert(await page.evaluate(()=>!window.lostDocument&&!history.state?.maraRetry),'Expected a one-use restoration');
  if(id)assert.equal(await value(id),before,'The replay restarted after a manual reload');
  assert.deepEqual(errors,[]);
  console.log(id||'Drive','reopened after a graphics outage with no automatic restoration');
}
async function background(id,unit){
  // Playwright forces pages visible, including background ones. Exercise
  // both transitions while frames still run to catch any clock leak.
  const position=await page.evaluate(id=>{
    Object.defineProperty(document,'hidden',{value:true,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
    return +document.getElementById(id).value;
  },id);
  await page.waitForTimeout(650);
  const after=await page.evaluate(id=>{
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
    return +document.getElementById(id).value;
  },id);
  assert.equal(after,position,'Clock changed while the game was hidden');
  await page.waitForFunction(([id,at])=>+document.getElementById(id).value>at,[id,after+.2*unit]);
  console.log(id,'resumed after a simulated visibility change');
}
async function graphics(id){
  const before=await value(id);
  const supported=await page.evaluate(()=>{
    const gl=document.getElementById('view').getContext('webgl2');
    window.testLoss=gl.getExtension('WEBGL_lose_context');
    if(!window.testLoss)return false;
    window.testLoss.loseContext();return true;
  });
  assert(supported,'Test device needs WEBGL_lose_context');
  await $('viewInterrupted').waitFor();
  await page.waitForTimeout(240);
  assert.equal(await value(id),before);
  await page.evaluate(()=>window.testLoss.restoreContext());
  await $('viewInterrupted').waitFor({state:'detached'});
  await frames(7);
  assert.equal(await value(id),before);
  assert(await page.evaluate(()=>!!window.testLoss),'A recovery must preserve the document');
  assert(await $('load').isHidden());
  assert.deepEqual(errors,[]);
  console.log(id,'recovered the exact paused frame without a reload');
}
try{
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(process.env.GAME||'Play Masai Mara.html').href,{waitUntil:'domcontentloaded',timeout:85000});
  await $('load').waitFor({state:'hidden',timeout:65000});
  const choose=async n=>{
    await tap(page.locator('#sceneStrip [data-frame="'+n+'"]'));
    await frames();
  };
  await choose(2);assert.equal(await $('reelPause').getAttribute('aria-label'),'Pause preview');
  await click('reelPause');await choose(3);
  assert.equal(await $('reelPause').getAttribute('aria-label'),'Play preview');
  await choose(0);await click('reelPause');
  for(const [start,code]of [['huntStart','hunt'],['riverPhotoStart','rf']]){
    await click(start);await wait();
    const id=code+'Seek',play=code+'Play';
    await $(play).waitFor();
    await $(id).fill('1200');await frames();
    await click(code+'Cinema');
    const [x,y]=[viewport.width*.49,viewport.height*.45];
    if(phone){
      await touch('touchStart',x,y);await touch('touchMove',x-35,y);
      await touch('touchCancel');
    }else{
      await page.mouse.move(x,y);await page.mouse.down();
      await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
      await page.mouse.up();
    }
    await frames();assert(await $(play).isHidden(),code+' interpreted cancellation as a tap');
    if(phone)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
    await $(play).waitFor();
    await page.setViewportSize({width:viewport.height,height:viewport.width});
    await frames(4);assert(await $(play).isVisible());
    await page.setViewportSize(viewport);await frames(4);
    if(code==='hunt'){
      await graphics(id);await click('huntLion');
    }else await click('rfLight');
    await frames();
    await reloadWithoutGraphics(id);
    if(code==='hunt')assert.equal(await $('huntLion').getAttribute('aria-pressed'),'true');
    else assert.equal(await $('rfLight').getAttribute('data-light'),'sunset');
    await click(play);await frames(6);await background(id,1000);
    await click(code+'Exit');
    await $('sceneStrip').waitFor();await wait();
    console.log(code,'input released, controls restored and both orientations usable');
  }
  await click('arrival');await click('tripMenu');await click('menu-replays');
  await tap(page.locator('#planList [data-outing="report-lion"]'));
  await $('reportToggle').waitFor();await wait();
  await $('replaySeek').fill('2.35');await frames();
  await graphics('replaySeek');
  await reloadWithoutGraphics('replaySeek');
  await click('reportToggle');await background('replaySeek',1);
  await click('reportDrive');await wait();await $('reportUI').waitFor({state:'hidden'});
  const metre=async()=>+await $('view').getAttribute('data-metre');
  const before=await metre();
  await page.keyboard.down('w');
  await page.waitForFunction(d=>+document.getElementById('view').dataset.metre>d+3,before);
  await page.waitForTimeout(2000);
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  await frames(3);
  const stopped=await metre();await page.waitForTimeout(500);
  assert(Math.abs(await metre()-stopped)<.1,'Throttle stayed open when focus was lost');
  await page.keyboard.up('w');
  await page.keyboard.press('l');
  await page.locator('#reportUI[data-current^="my-"]').waitFor();
  await wait();await click('keepDrive');
  const length=await $('replaySeek').evaluate(s=>+s.max);
  async function scrub(t){
    await $('replaySeek').fill(String(+t.toFixed(2)));await frames(4);return metre();
  }
  const early=await scrub(.2),late=await scrub(length-.2);
  console.log('Recorded trip',length,'s, odometer at first and last positions',early,late);
  assert(late>early+2,'Recorded trip did not travel');
  assert.equal(await scrub(.2),early,'Jeep remained at the later position');
  await click('reportToggle');await frames(12);
  assert(await value('replaySeek')>.2);
  await click('reportDrive');await wait();
  await $('reportUI').waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
  console.log(phone?'Touch':'Desktop','braking, personal replay, backward seek and return passed.');
  const home=await metre();
  await reloadWithoutGraphics();
  assert(Math.abs(await metre()-home)<1,'Lost the seat of the parked jeep after reloading');

  // Interruption while the scene is incomplete needs a manual retry.
  // A browser can repeatedly restore and immediately evict a busy tab.
  losingOnLoad=true;
  await page.addInitScript(()=>{
    if(location.hash!=='#lion'||sessionStorage.getItem('testEvicted'))return;
    document.addEventListener('DOMContentLoaded',()=>{
      const view=document.getElementById('view');
      const status=document.getElementById('travelStatus');
      const observer=new MutationObserver(()=>{
        if(status.hidden)return;
        observer.disconnect();
        sessionStorage.setItem('testEvicted','1');
        window.testLoss=view.getContext('webgl2').getExtension('WEBGL_lose_context');
        view.addEventListener('webglcontextrestored',()=>window.testRestored=true);
        window.testLoss.loseContext();
      });
      observer.observe(status,{attributes:true,attributeFilter:['hidden']});
    });
  });
  // A hash change alone would keep the original document.
  await page.goto('about:blank');
  const url=pathToFileURL(process.env.GAME||'Play Masai Mara.html');
  url.hash='lion';
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:85000});
  await page.locator('#load.failed').waitFor({timeout:55000});
  await page.evaluate(()=>window.testLoss.restoreContext());
  await page.waitForFunction(()=>window.testRestored);
  await frames(12);
  assert.equal(new URL(page.url()).hash,'#lion');
  assert(await $('retryLoad').isVisible());
  losingOnLoad=false;
  await click('retryLoad');
  await page.locator('#reportUI[data-current="lion"]').waitFor({timeout:65000});
  await $('load').waitFor({state:'hidden'});
  await click('reportToggle');
  await page.waitForFunction(()=>+document.getElementById('replaySeek').value>1);
  assert.deepEqual(errors,[]);
  console.log('Graphics interruption during loading prompts one retry and reopens the lion link.');
}finally{
  if(errors.length)console.error(errors);
  await browser.close();
}
