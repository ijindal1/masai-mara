// Follow an entire gate-to-camp ride with the normal browser clock.
// Check movement on the route, including both intentional cuts on the
// shorter ride, and confirm the guest can still step out at the end.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {chromium,webkit} from 'playwright-core';
import {installFrameWatch} from './frame-watch.mjs';

const flag=s=>process.argv.includes('--'+s);
const phone=flag('phone'),full=flag('full');
const url=flag('live')?new URL(process.env.GAME_URL||'http://127.0.0.1:5184/'):
  pathToFileURL(process.env.GAME||'Play Masai Mara.html');
if(flag('live'))url.searchParams.set('mara_check','1');
const viewport=phone?{width:390,height:844}:{width:1440,height:900};
const browser=flag('webkit')?await webkit.launch({headless:true}):
  await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true,args:['--mute-audio']});
try{
  const page=await browser.newPage({viewport,isMobile:phone,hasTouch:phone,deviceScaleFactor:phone?2:1,
    reducedMotion:flag('reduce')?'reduce':'no-preference'});
  page.setDefaultTimeout(35000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))});
  page.on('crash',()=>errors.push('Browser tab crashed'));
  if(!flag('live')){
    if(flag('webkit'))await page.route(/^https?:/,route=>route.abort('internetdisconnected'));
    else await page.context().setOffline(true);
  }
  const click=id=>phone?page.locator(id).tap():page.locator(id).click();
  if(flag('frames'))await page.addInitScript(installFrameWatch);
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:95000});
  await page.locator('#load').waitFor({state:'hidden',timeout:65000});
  await click('#arrival');
  if(full){
    await click('#tripMenu');
    await click('#menu-extend');
  }
  await page.waitForFunction(()=>document.body.dataset.mode==='ride'&&!document.querySelector('dialog[open]'));
  const result=await page.evaluate(({full,inspect})=>new Promise((resolve,reject)=>{
    const meter=document.getElementById('travel');
    const monitor=inspect?window.watchScene():null;
    const start=performance.now(),frames=[],delays=[],regions=new Set();
    let last=start,moved=start,previous=+meter.value,cuts=0;
    const timeout=setTimeout(()=>reject(Error('Never arrived at camp')),full?560000:170000);
    requestAnimationFrame(function watch(){
      const now=performance.now(),dt=now-last,pos=+meter.value;
      last=now;
      frames.push(dt);
      if(dt>1000)return reject(Error('Long frame at '+pos+' m'));
      try{monitor?.inspect(now,pos)}catch(error){clearTimeout(timeout);return reject(error)}
      if(dt>100)delays.push([Math.round(pos),Math.round(dt)]);
      if(pos<previous)return reject(Error('Moved backwards at '+previous));
      if(pos-previous>7)cuts++;
      if(pos!==previous)moved=now;
      if(now-moved>2200)return reject(Error('Stopped at '+pos+' m'));
      previous=pos;
      regions.add(document.getElementById('location').textContent);
      if(document.body.dataset.mode==='end'){
        clearTimeout(timeout);
        frames.sort((a,b)=>a-b);
        resolve({seconds:Math.round((now-start)/1000),fps:Math.round(frames.length*1000/(now-start)),
          p99:Math.round(frames[Math.floor(.99*frames.length)]),peak:Math.round(frames.at(-1)),
          delays,regions:[...regions],cuts,distance:+meter.max-pos,...monitor?.measurements});
      }else requestAnimationFrame(watch);
    });
  }),{full,inspect:flag('frames')});
  console.log(result);
  assert.equal(result.cuts,full?0:2);
  assert(result.distance<.1);
  assert(result.regions.includes('Sekenani Gate')&&result.regions.includes('Sarova'));
  if(full)assert(result.regions.includes('The herd')&&result.regions.includes('Woodland'));
  await click('#stepOut');
  await page.locator('body[data-mode=walk]').waitFor({state:'attached'});
  await page.getByRole('button',{name:'Walk to reception',exact:true}).first().waitFor();
  assert.deepEqual(errors,[]);
  console.log('Reached camp, stepped out and found reception.');
}finally{
  await browser.close();
}
