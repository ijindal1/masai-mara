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
  const opening=Number(await $('rfSeek').inputValue());
  assert.ok(Math.abs(opening+5800)<=10);
  await snap('opening');
  await advance(3.4);
  await snap('approach');
  // The opening follows the animal straight through the splash in real time.
  // Sample both sides of the old automatic hold and the new photo preset.
  await advance(1.4);
  for(let i=1;i<=12;i++){
    await advance(.125);
    await checkFrame('day',opening+4800+i*125);
    if(i===5)await snap('leap');
    if(i===10)await snap('entry');
  }
  await advance(.9);
  await checkFrame('day',opening+7200);
  assert.equal(await $('riverPhoto').getAttribute('data-prompt'),'take');
  assert.equal((await $('rfPlay').innerText()).trim(),'Pause');
  await snap('invite');
  await click('rfLeap');
  await advance(.2);
  await checkFrame('day',-320);
  await click('rfTake');
  await $('rfCopy').waitFor();
  await advance(3);
  await checkFrame('day',-320);
  assert.equal((await $('rfPlay').innerText()).trim(),'Resume');
  assert.equal((await $('rfWide').innerText()).trim(),'Pull back');
  await snap('paused');
  const result=await $('rfSave').evaluate(a=>a.href.substring(0,22));
  assert.equal(result,'data:image/jpeg;base64');
  const link=await copy();
  assert.equal(link,'https://ishita.space/masai-mara/#river=2.day.-320.0.0.0.0.1000');
  await click('rfCopy');
  assert.equal(await page.locator('.rf-manual input').inputValue(),link);
  await click('rfDone');
  await click('rfWide');
  await advance(1.5);await snap('rise');
  await advance(1.5);await snap('wide');
  assert.equal((await $('rfWide').innerText()).trim(),'Move closer');
  await checkFrame('day',-320);
  // The middle of the herd uses an instanced skin, without skeleton
  // landmarks. Pick one of these, then dive down without changing time.
  const choose=(x,y)=>phone?page.touchscreen.tap(x,y):page.mouse.click(x,y);
  const chooseHerd=()=>phone?choose(166,314):choose(479,233);
  await chooseHerd();
  await advance(1.2);await snap('descending');
  await advance(1.6);await snap('selected');
  await checkFrame('day',-320);
  assert.equal((await $('rfWide').innerText()).trim(),'Pull back');
  await switchLight('sunset',-320);
  assert.equal(await copy(),link);
  await click('rfRestore');await advance(.2);await snap('restored');
  await checkFrame('day',-320);
  await click('rfPlay');await advance(.6);
  await checkFrame('day',280);
  await click('rfPlay');await advance(.6);
  await checkFrame('day',280);
  assert.equal((await $('rfPlay').innerText()).trim(),'Resume');
  await click('rfCinema');assert.equal(await $('rfTake').isVisible(),false);
  await page.locator('.rf-stage').click();
  assert(await $('rfTake').isVisible());
  await click('rfIn');await advance(.12);
  await click('rfOut');await advance(.12);
  await seek(350);await snap('splash');
  await seek(5500);await snap('swim');
  await click('rfNext');await advance(1.2);await snap('second');
  await click('rfWide');await advance(3);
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
  await click('rfWide');await advance(3);
  await click('rfLeap');
  await seek(19100);await snap('landing');
  // Selecting a new animal must keep playback running, including a
  // handoff while the camera is moving. Save and restore both lenses.
  await click('rfLeap');await click('rfWide');await advance(2.8);
  await click('rfPlay');await chooseHerd();await advance(2.8);
  await checkFrame('day',2480);
  assert.equal((await $('rfPlay').innerText()).trim(),'Pause');
  await click('rfTake');await advance(.1);
  const selected=await copy();
  const index=Number(new URL(selected).hash.split('.')[3])/1000;
  assert(index>3&&index<210,selected);
  await click('rfPlay');await click('rfNext');await advance(.42);
  await checkFrame('day',2900);await snap('pan');
  await click('rfTake');await advance(.1);
  const midway=await copy();
  assert.equal(new URL(midway).hash.split('.').length,10);
  await click('rfPlay');await advance(1.2);
  await checkFrame('day',4100);
  await press('Escape');
  await advance(.3);await $('riverPhotoStart').waitFor();
  assert.equal(await preference(),prior);
  await open((base?base+'&':'?')+'reopen=1'+new URL(link).hash);
  await $('rfCopy').waitFor({timeout:30000});
  await advance(.5);await snap('linked');
  await mockClipboard();
  await checkFrame('day',-320);
  assert.equal(await copy(),link);
  // Open a different share in place, then a legacy sunset link.
  const follow=async(hash,time)=>{
    await page.evaluate(h=>{location.hash=h},hash);
    await page.waitForFunction(t=>document.getElementById('rfSeek')?.value===String(t),time);
    await advance(.25);await checkFrame('sunset',time);
  };
  for(const [saved,time] of [[selected,2480],[midway,2900]]){
    await page.evaluate(h=>{location.hash=h},new URL(saved).hash);
    await page.waitForFunction(t=>document.getElementById('rfSeek')?.value===String(t),time);
    await advance(.25);await checkFrame('day',time);
    assert.equal(await copy(),saved);
  }
  await click('rfRestore');await click('rfPlay');await advance(1.2);
  await click('rfRestore');await advance(.15);
  await click('rfTake');await advance(.1);
  assert.equal(await copy(),midway);
  await follow(new URL(sunset).hash,14800);
  assert.equal(await copy(),sunset);
  await follow('#river=1.-410.0.0.0.0.1000',-410);
  assert.equal(await copy(),'https://ishita.space/masai-mara/#river=2.sunset.-410.0.0.0.0.1000');
  await snap('legacy-sunset');
  await click('rfExit');await advance(.25);
  assert.equal(await preference(),prior);
  assert.equal(new URL(page.url()).hash,'');
  await click('arrival');await advance(.5);
  assert.equal(await $('intro').isVisible(),false);
},{prefix,width:phone?390:1280,height:phone?844:760,touch:phone,path:base,
  init:()=>localStorage.setItem('mara.v2.engine-off.mara.weather.1','{"green":true,"rain":true}')});
