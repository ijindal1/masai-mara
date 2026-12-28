import assert from 'node:assert/strict';
import {testGame} from '../Fieldwork/Retest/run/harness.mjs';

const phone=process.argv.includes('--phone'),prefix=phone?'hunt-phone':'hunt-desktop';
const base=process.argv.includes('--live')?'?mara_check=1':'';
await testGame(async({page,$,advance,shot,click,open,press})=>{
  const value=async()=>Number(await $('huntSeek').inputValue());
  const seek=async ms=>{await $('huntSeek').fill(String(ms));await advance(.25);assert.equal(await value(),ms)};
  const mode=async name=>{
    await click('hunt'+name);await advance(1);
    assert.equal(await $('hunt'+name).getAttribute('aria-pressed'),'true');
  };
  const setting=()=>page.evaluate(()=>localStorage.getItem('mara.v2.engine-off.mara.weather.1'));
  const saved=await setting();
  await shot('welcome',0);
  await click('huntStart');
  await $('hunt').waitFor({state:'visible',timeout:35000});
  const origin=await value();
  await advance(.5);
  assert.equal(await value(),origin+500);
  await shot('stalk',0);
  await advance(5.25);
  assert.equal(await value(),origin+5750);
  await shot('alarm',0);
  await advance(3.5);
  assert.equal(await value(),origin+9250);
  await shot('chase',0);
  await click('huntPlay');
  const paused=await value();
  await mode('Lion');await shot('lion',0);
  await mode('Zebra');await shot('zebra',0);
  assert.equal(await value(),paused);
  await mode('Above');
  const moments=page.locator('.hunt-events button');
  for(const [i,detail] of [/spots/,/7 of 10/,/shorter/,/slows/].entries()){
    await moments.nth(i).click();await advance(.25);
    assert.match(await $('huntDetail').innerText(),detail);
  }
  await seek(7400);
  assert.match(await $('huntDetail').innerText(),/slope/);
  await seek(6100);
  await shot('alert',0);
  const first=await $('huntTracks').evaluate(canvas=>{
    // Pick the first zebra by its turquoise ring in the actual overlay.
    const width=canvas.width,height=canvas.height;
    const pix=canvas.getContext('2d').getImageData(0,0,width,height).data;
    for(let i=0;i<pix.length;i+=4){
      if(pix[i]>=125&&pix[i]<140&&pix[i+1]>235&&pix[i+2]>213&&pix[i+3]>230){
        return [i/4%width*innerWidth/width,Math.floor(i/4/width)*innerHeight/height];
      }
    }
  });
  assert(first);
  if(phone)await page.touchscreen.tap(...first);
  else await page.mouse.click(...first);
  await advance(.25);
  assert.match(await $('huntDetail').innerText(),/First 30 m/);
  await moments.nth(2).click();await advance(.25);
  await shot('switch',0);
  assert.equal(await $('huntRate').innerText(),'0.5×');
  const changed=await value();
  await click('huntPlay');await advance(1);
  assert.equal(await value(),changed+500);
  await click('huntRate');await advance(1);
  assert.equal(await value(),changed+750);
  await seek(14300);await shot('escape',0);
  if(phone){
    for(const [width,height] of [[320,568],[568,320],[390,844]]){
      await page.setViewportSize({width,height});await advance(.5);
      await shot('layout-'+width,0);
    }
  }
  await mode('Film');await seek(19750);
  await click('huntPlay');await advance(.5);
  assert.equal(await value(),20000);
  assert.equal(await $('huntPlay').innerText(),'Replay');
  await mode('Zebra');assert.equal(await value(),1000);
  await click('huntCinema');await advance(.25);
  assert(!await $('huntPlay').isVisible());
  await press('Escape');await advance(.25);
  assert(await $('huntPlay').isVisible());
  await click('huntExit');await advance(.25);
  assert.equal(await setting(),saved);
  await click('riverPhotoStart');await $('riverPhoto').waitFor();
  await advance(.25);await click('rfExit');await advance(.25);
  await page.emulateMedia({reducedMotion:'reduce'});
  await open((base?base+'&':'?')+'reopen=1#hunt');await advance(.5);
  assert.equal(await value(),0);
  await mode('Zebra');assert.equal(await value(),0);
  await click('huntExit');await advance(.25);
  assert.equal(new URL(page.url()).hash,'');
  assert(await $('huntStart').isVisible());
},{prefix,width:phone?390:1280,height:phone?844:760,touch:phone,path:base,
  init:()=>localStorage.setItem('mara.v2.engine-off.mara.weather.1','{"green":true,"rain":true}')});
