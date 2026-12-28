import assert from 'node:assert/strict';
import {testGame} from '../Fieldwork/Retest/run/harness.mjs';
const phone=process.argv.includes('--phone'),prefix=phone?'photo-phone':'photo-desktop';
const live=process.argv.includes('--live');
const base=live?'?mara_check=1':'';
await testGame(async({page,$,advance,shot,open,click,press})=>{
  await shot('title',0);
  const preference=()=>page.evaluate(()=>localStorage.getItem('mara.v2.engine-off.mara.weather.1'));
  const prior=await preference();
  // Exercise copy and its fallback without touching the host clipboard.
  const mockClipboard=()=>page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{
    async writeText(url){if(window.copied)throw Error('Clipboard unavailable');window.copied=url}
  }}));
  await mockClipboard();
  const copy=async()=>{
    await page.evaluate(()=>{window.copied=null});
    await click('rfCopy');
    return page.evaluate(()=>window.copied);
  };
  const checkFrame=async(light,time)=>{
    assert.equal(await $('rfLight').getAttribute('data-light'),light);
    assert.equal(await $('rfSeek').inputValue(),String(time));
  };
  const switchLight=async(light,time)=>{
    await page.evaluate(()=>{window.savedJPEG=document.getElementById('rfSave').href});
    await click('rfLight');await advance(.2);
    await checkFrame(light,time);
    assert(await page.evaluate(()=>document.getElementById('rfSave').href===window.savedJPEG
      &&document.querySelector('#rfRestore img').src===window.savedJPEG),'Relighting must preserve the captured JPEG');
  };
  await click('riverPhotoStart');
  await $('riverPhoto').waitFor({state:'visible',timeout:30000});
  await advance(.01);
  const snap=async label=>{await shot(label,0);console.log(label,await $('rfTime').innerText())};
  const seek=async time=>{
    await $('rfSeek').fill(String(time));
    await advance(.2);
  };
  assert.equal(await $('rfLight').getAttribute('data-light'),'day');
  await snap('opening');
  await advance(3.4);
  await snap('approach');
  await advance(3.5);
  await snap('leap');
  await click('rfLeap');
  await advance(.2);
  await click('rfTake');
  await $('rfCopy').waitFor();
  assert.equal(await $('rfSeek').inputValue(),'-410');
  const result=await $('rfSave').evaluate(a=>a.href.substring(0,22));
  assert.equal(result,'data:image/jpeg;base64');
  const link=await copy();
  assert.equal(link,'https://ishita.space/masai-mara/#river=2.day.-410.0.0.0.0.1000');
  await click('rfCopy');
  assert.equal(await page.locator('.rf-manual input').inputValue(),link);
  await click('rfDone');
  await advance(1.62);await snap('rise');
  await advance(1.5);await snap('wide');
  assert.equal(await $('rfSeek').inputValue(),'-410');
  await switchLight('sunset',-410);
  assert.equal(await copy(),link);
  await click('rfRestore');await advance(.2);await snap('restored');
  await checkFrame('day',-410);
  await click('rfCinema');assert.equal(await $('rfTake').isVisible(),false);
  await page.locator('.rf-stage').click();
  assert(await $('rfTake').isVisible());
  await click('rfIn');await advance(.12);
  await click('rfOut');await advance(.12);
  await seek(350);await snap('splash');
  await seek(5500);await snap('swim');
  await click('rfNext');await advance(.1);await snap('second');
  await click('rfWide');await advance(2.2);
  await seek(14800);await snap('migration');
  // A non-default subject, viewpoint and zoom must survive the light change.
  await click('rfIn');await advance(.12);
  await switchLight('sunset',14800);await snap('migration-sunset');
  await click('rfTake');await advance(.2);
  const sunset=await copy();
  assert.equal(sunset,'https://ishita.space/masai-mara/#river=2.sunset.14800.1000.1000.0.0.1150');
  await switchLight('day',14800);
  assert.equal(await copy(),sunset);
  await click('rfLeap');await advance(.2);
  await click('rfRestore');await advance(.2);
  await checkFrame('sunset',14800);
  await click('rfTake');await advance(.2);
  assert.equal(await copy(),sunset);
  await switchLight('day',14800);
  await click('rfWide');await advance(2.2);
  await click('rfLeap');
  await seek(19100);await snap('landing');
  await press('Escape');
  await advance(.3);await $('riverPhotoStart').waitFor();
  assert.equal(await preference(),prior);
  await open((base?base+'&':'?')+'reopen=1'+new URL(link).hash);
  await $('rfCopy').waitFor({timeout:30000});
  await advance(.5);await snap('linked');
  assert.equal(await $('rfSeek').inputValue(),'-410');
  await mockClipboard();
  await checkFrame('day',-410);
  assert.equal(await copy(),link);
  // Open a different share in place, then a legacy sunset link.
  const follow=async(hash,time)=>{
    await page.evaluate(h=>{location.hash=h},hash);
    await page.waitForFunction(t=>document.getElementById('rfSeek')?.value===String(t),time);
    await advance(.25);await checkFrame('sunset',time);
  };
  await follow(new URL(sunset).hash,14800);
  assert.equal(await copy(),sunset);
  await follow('#river=1.-410.0.0.0.0.1000',-410);
  assert.equal(await copy(),link.replace('2.day.','2.sunset.'));
  await snap('legacy-sunset');
  await click('rfExit');await advance(.25);
  assert.equal(await preference(),prior);
  assert.equal(new URL(page.url()).hash,'');
  await click('arrival');await advance(.5);
  assert.equal(await $('intro').isVisible(),false);
},{prefix,width:phone?390:1280,height:phone?844:760,touch:phone,path:base,
  init:()=>localStorage.setItem('mara.v2.engine-off.mara.weather.1','{"green":true,"rain":true}')});
