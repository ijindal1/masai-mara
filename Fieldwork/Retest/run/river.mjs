import {testGame} from './harness.mjs';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const touch=process.argv.includes('--phone'),prefix=touch?'fordPhone':'ford';
await testGame(async({page,$,press,click,advance,shot,go})=>{
 const button=async label=>page.getByRole('button',{name:label,exact:true}).click();
 const sky=async()=>{await click('tripMenu');await click('menu-sky');await advance(.18)};
 const getImage=async id=>page.locator(id).first().getAttribute('src');
 const count=()=>page.locator('#photos article').count();
 const read=async()=>console.log((await page.locator('body').innerText()).replace(/\s+/g,' ').slice(-242));
 await click('arrival');await advance(.8);await go('river');
 await page.locator('#view[data-road=self]').waitFor();await shot('bank',1.15);await read();
 await click('riverWatch');await shot('waiting',1.6);await shot('approach',3.12);await shot('leap',.78);
 await shot('splash',.5);await click('shutter');
 assert.ok(await $('proof').isVisible(),'The shutter must confirm before the next simulation step');
 await shot('proof',.24);
 const first=await getImage('#proof img');assert.ok(first.startsWith('data:image/jpeg'));
 const photo=await page.evaluate(async()=>{
   const el=document.querySelector('#proof img');await el.decode();
   const box=document.querySelector('#lensBounds').getBoundingClientRect();
   return [el.naturalWidth,el.naturalHeight,box.width,box.height]
 });console.log('Photo and eyepieces',photo);
 assert.ok(Math.abs(photo[0]/photo[1]-photo[2]/photo[3])<.01);
 if(!touch){
   await page.waitForTimeout(5600);
   assert.ok(await $('proof').isVisible(),'An unstarred photo must remain available');
 }

 await writeFile('Fieldwork/Retest/evidence/'+prefix+'-original.jpg',Buffer.from(first.split(',')[1],'base64'));
 await click('proof');assert.equal(await $('proof').getAttribute('aria-pressed'),'true');
 await shot('star',.29);await advance(1.44);await click('shutter');await advance(.18);
 const second=await getImage('#proof img');assert.notEqual(first,second);
 assert.equal(await $('proof').getAttribute('aria-pressed'),'false');
 for(let i=0;i<9;i++){await advance(.88);await click('shutter');await advance(.15)}
 await shot('flow',1.68);
 await click('lower');await advance(.5);assert.ok(!await $('proof').isVisible());await click('tripMenu');await click('menu-journal');
 await shot('photos');await read();console.log('Kept',await count());
 const fav=page.locator('#photos article:has(.favourite[aria-pressed=true]) img');
 assert.equal(await fav.count(),1);assert.equal(await fav.getAttribute('src'),first);
 await fav.scrollIntoViewIfNeeded();await shot('first-photo');
 await click('makePrint');await $('saveLetter').waitFor();await shot('cover');
 assert.equal(await getImage('#chooseFrames div:has(.setCover:disabled) img'),first);
 await page.locator('#letter .close').click();await page.locator('#book .close').click();
 await sky();await button('Dawn');await advance(1.15);await button('Green season');await button('Rain');await shot('rain',3.25);
 assert.ok(!await $('riverWatch').isVisible());await button('Clear');await button('Noon');await advance(1.4);
 await button('Migration');await button('Sunset');await shot('orange',1.53);
 await button('Night');await shot('night',1.86);await read();
 if(await $('joinNight').isVisible())await click('joinNight');
 else{if(await $('closeLight').isVisible())await click('closeLight');await go('night')}
 await page.locator('body[data-outing=night]').waitFor({state:'attached'});await shot('drive',3.1);await read();
 await click('studyLens');await shot('nightwatch',3.6);await click('lower');
 await page.reload();await $('load').waitFor({state:'hidden',timeout:45000});
 await click('continueStay');await advance(.63);await click('tripMenu');await click('menu-journal');await advance(.44);
 assert.equal(await fav.getAttribute('src'),first);
 console.log('First shot survives ten more, chosen as cover, night drive and reload.');
},{touch,width:touch?390:1440,height:touch?844:900,prefix});
