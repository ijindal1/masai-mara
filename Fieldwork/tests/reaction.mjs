// Regression for a stopped passenger just beyond the Mara River bend.
// node tools/local-check.mjs Fieldwork/tests/reaction.mjs [name] [--phone]
import assert from 'node:assert/strict';
import {testGame} from '../Retest/run/harness.mjs';
const touch=process.argv.includes('--phone');
const name=process.argv[2]?.replace(/[^a-z0-9_-]/ig,'')||'over-shoulder';
await testGame(async({page,$,advance,press,metres,go,shot})=>{
  const use=async id=>{const target=$(id);await(touch?target.tap():target.click())};
  const label=async(id,text)=>{
    assert.ok(await $(id).isVisible(),id+' should be available');
    assert.equal((await $(id).innerText()).trim(),text);
  };
  const drive=async()=>page.locator('#view[data-road=self]').waitFor({timeout:32000});
  await use('arrival');await advance(.75);
  await go('river');await drive();await advance(1.53);
  await label('riverWatch','Wait for the herd');
  await label('speak','Why wait here?');
  await use('riverWatch');await advance(10);
  await use('lower');await advance(.67);
  await label('speak','How do they cross?');
  await use('passenger');await advance(15);
  const stop=await metres();
  assert.ok(stop>54&&stop<130,'Must drive past the old cutoff, got '+stop);
  await label('riverWatch','Stop for the herd');
  await use('riverWatch');await advance(1.27);
  await label('passenger','Continue');
  await label('riverWatch','Watch the crossing');
  await press('r');await advance(.82);
  await label('riverWatch','Look back at the herd');
  await label('speak','Where’s the herd?');
  await use('speak');await advance(.57);
  assert.match(await $('reply').innerText(),/shoulder/i);
  const action=page.locator('#questions button').first();
  assert.equal(await action.innerText(),'Look back at the herd');
  await(touch?action.tap():action.click());await advance(.94);
  await label('speak','How do they cross?');
  await use('speak');await advance(.71);
  assert.match(await $('reply').innerText(),/wildebeest in the water/);
  await use('endTalk');await advance(.41);
  await label('riverWatch','Watch the crossing');
  await use('riverWatch');await advance(1.46);
  assert.match(await $('keepSubject').innerText(),/Following wildebeest/);
  await label('askAbout','Is it swimming?');
  await use('askAbout');await advance(.28);
  assert.match(await $('fieldVoice').innerText(),/horns/);
  await use('lower');await advance(.87);
  await label('riverWatch','Watch the crossing');
  await press('r');await advance(.63);
  for(const key of ['ArrowDown','ArrowUp','ArrowLeft','ArrowRight']){
    await page.keyboard.down(key);await advance(.66);await page.keyboard.up(key);await advance(.23);
    await label('passenger','Continue');
    assert.equal(await metres(),stop,'Looking must not move the jeep');
  }
  await press('r');await advance(.74);
  await label('riverWatch','Look back at the herd');
  await use('riverWatch');await advance(1);
  await shot('turned',.64);
  assert.equal(await metres(),stop);
  await page.reload();await $('load').waitFor({state:'hidden',timeout:42000});
  await advance(.55);await use('continueStay');await drive();await advance(1.18);
  await label('passenger','Continue');
  assert.equal(await metres(),stop,'The bookmark must retain the seat and position');
  await use('passenger');await advance(1.6);
  assert.ok(await metres()>stop,'Continue must resume driving');
  console.log('Held position at',stop,'metres through conversation, binoculars, arrow keys and reload');
},{touch,width:touch?390:1224,height:touch?844:966,prefix:name,seed:32,offset:2});
