// A query can change in an area that is home to more than one species.
// The most recent choice should survive a direct visit and a guided shortcut.
import assert from 'node:assert/strict';
import {testGame} from './harness.mjs';
const touch=process.argv.includes('--phone');
await testGame(async ({page,$,advance,shot,press})=>{
  const tap=b=>touch?b.tap():b.click();
  const cmd=id=>tap($(id));
  const choose=async (q,slug)=>{
    await cmd('atlasOpen');await $('findPlace').waitFor();
    await $('findPlace').fill(q);await advance(.2);
    await tap(page.locator('#mapDirectory [data-stop="'+slug+'"]'));
    await advance(.2);
    const txt=await $('siteNote').innerText();
    console.log(q,await $('siteName').innerText(),await $('driveHere').innerText(),txt);
  };
  async function ask(label,want){
    await cmd('speak');await shot(label,1.4);
    const words=await $('reply').innerText();
    console.log(label,words);
    await cmd('endTalk');await advance(.2);
    return want.test(words);
  }
  await cmd('arrival');await advance(.9);
  await choose('lion','wild7');await cmd('driveHere');await shot('arrive',1.87);
  const first=await ask('lion',/lion/i);
  await choose('zebra','wild7');
  assert.equal(await $('driveHere').innerText(),'Look around here');
  await cmd('driveHere');await advance(.9);
  const second=await ask('here',/zebra/i);
  await choose('giraffe','wild11');await cmd('fromHere');await cmd('fullRide');
  await advance(1.21);await cmd('shorten');await advance(1.62);
  const third=await ask('short',/giraffe/i);
  await choose('elephant','wild4');await cmd('fromHere');await cmd('fullRide');
  await advance(1.5);await cmd('shorten');await advance(1.7);
  const fourth=await ask('calf',/elephant/i);
  console.log([first,second,third,fourth]);
  assert.deepEqual([first,second,third,fourth],[true,true,true,true]);
},{touch,width:touch?390:1440,height:touch?844:900,prefix:touch?'heldPhone':'held'});
