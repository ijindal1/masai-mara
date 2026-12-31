// UI test harness. Controls, rendering, traffic and storage are unmodified.
// Time advances only where requested so the same frame can be checked twice.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {strict as assert} from 'node:assert';
import {mkdir} from 'node:fs/promises';
export async function testGame(run,{width=1280,height=780,seed=32,offset=2,path='',prefix='field',live=process.argv.includes('--live'),touch=false,init}={}){
 const browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true});
 try{
   const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch});
   page.setDefaultTimeout(16000);
   const errors=[],network=[];
   page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,620))});
   page.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,450));console.error(errors.at(-1))}});
   if(!live){
     await page.context().setOffline(true);
     page.on('request',r=>{if(r.url().startsWith('http'))network.push(r.url())});
   }
   if(init)await page.addInitScript(init);
   await page.addInitScript(({seed,offset})=>{
     const raf=requestAnimationFrame.bind(window);
     let ms=1000,r=928;
     Math.random=()=>((r=Math.imul(r,1664525)+1013904223|0)>>>0)/4294967296;
     window.requestAnimationFrame=fn=>raf(()=>fn(ms));
     localStorage.setItem('mara.v2.engine-off.mara.population.1',String(seed));
     Date.now=()=>1735689600000+offset*1000+ms-1000;
     window.advance=async secs=>{
       for(let i=0;i<Math.ceil(secs*4);i++){
         ms+=Math.min(250,secs*1000-i*250);
         await new Promise(r=>requestAnimationFrame(r));
       }
     };
   },{seed,offset});
   const $=id=>page.locator('#'+id),press=k=>page.keyboard.press(k);
   const click=id=>$(id).click();
   const advance=async n=>{await page.evaluate(secs=>window.advance(secs),n);assert.deepEqual(errors,[])};
   const shot=async (name,wait=.75)=>{
     await advance(wait);
     await page.screenshot({path:'Fieldwork/Retest/evidence/'+prefix+'-'+name+'.jpg',quality:94,animations:'disabled'});
     console.log(name,await $('view').getAttribute('data-metre'));
   };
   const select=async id=>{await page.locator('#planList [data-outing="'+id+'"]').click()};
   const go=async id=>{await click('tripMenu');await click(id.startsWith('report-')?'menu-replays':'menu-stay');await select(id)};
   const ask=async str=>{await page.locator('#questions button').filter({hasText:str}).first().click()};
   const time=async m=>{await $('sunHour').fill(String(m));await advance(1.5)};
   const metres=async()=>Number(await $('view').getAttribute('data-metre'));
   const open=async(where=path)=>{
     const url=new URL((live?(process.env.GAME_URL||'http://127.0.0.1:5184/'):pathToFileURL(process.env.GAME||'Play Masai Mara.html').href)+where);
     if(live)url.searchParams.set('mara_check','1');
     await page.goto(url.href);
     const start=Date.now();
     try{await $('load').waitFor({state:'hidden',timeout:45000})}
     catch(e){console.error('Loading',await $('wait').textContent());throw e}
     console.log('Title ready',Date.now()-start,'ms');
     await advance(.25);
   };
   await mkdir('Fieldwork/Retest/evidence',{recursive:true});
   await open();
   try{
     await run({page,$,click,advance,shot,select,go,press,ask,time,metres,open,errors});
   }catch(error){
     await page.screenshot({path:'Fieldwork/Retest/logs/'+prefix+'-failure.jpg',quality:86,timeout:6500}).catch(()=>{});
     throw error;
   }
   assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
   // Close the WebGL tab before terminating the browser. This lets Chrome
   // release its render targets even after a long batch of checks.
   await page.close();
   console.log(prefix,'passed');
 }
 finally{await browser.close()}
}
