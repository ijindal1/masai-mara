// One uninterrupted visit. Use the words a visitor sees, a click in the scene
// and the line they type. No private actions or hidden developer controls.
import {testGame} from './harness.mjs';
import assert from 'node:assert/strict';
const phone=process.argv.includes('--phone');
await testGame(async({page,advance,shot})=>{
  const body=page.locator('body'), note='The first giraffe waited while we stopped.';
  const read=async()=> (await body.innerText()).replace(/\s+/g,' ').trim();
  const btn=name=>page.getByRole('button',{name,exact:typeof name==='string'});
  let count=0;
  const pick=async (name,secs=.28)=>{
    const b=btn(name);
    if(!await b.count())await b.first().waitFor({timeout:2350});
    const n=await b.count();
    if(n>1)console.log('Multiple matches',String(name),n);
    const start=performance.now();
    if(phone)await b.first().tap({timeout:12000});else await b.first().click({timeout:12000});
    const elapsed=performance.now()-start;
    if(elapsed>950)console.log('Action including browser wait',Math.round(elapsed),'ms',String(name));
    console.log(++count,String(name));if(secs)await advance(secs);
  };
  const check=async text=>assert.ok((await read()).includes(text),text);
  const outing=async (name,secs)=>{await pick('Menu');await pick('Activities');await pick(name,secs)};
  const wait=async (name,seconds=22)=>{
    for(let k=0;k<seconds&&!(await btn(name).first().isVisible());k++)await advance(1);
  };
  try{
    await pick('Start at the gate',13.28);
    if(phone){
      await shot('before',.02);
      await page.touchscreen.tap(359,411);
    }else await page.mouse.click(1021,402);
    console.log(++count,'Giraffe beside track');await advance(1.5);
    if(phone)await shot('following',.12);
    await check('Following giraffe');await pick('How does it walk?',.94);
    await pick('Take photo');await pick('Favourite this photo');await shot('first',.4);
    await pick('Lower binoculars');await pick('Menu');await pick('Field journal');
    await page.getByRole('textbox',{name:'A line to remember'}).fill(note);
    await check('Line saved in this browser');await pick('Close');
    await pick('Menu');await pick('Skip to camp entrance',1.15);await pick('Step out',.87);
    await pick('Walk to reception');await wait('Take key 17');
    await pick('Take key 17',5.4);await shot('desk',.3);
    await pick('Walk to Tent 17',.95);await pick(/^Skip to /,1.6);
    await wait('Unlock Tent 17');await pick('Unlock Tent 17',2.3);
    await wait('Rest until sunset');await pick('Rest until sunset',2);
    await pick('Join the fire circle',1.1);await pick(/^Skip to /,1.6);
    await wait('Sit by the fire');await pick('Sit by the fire',6.45);await pick('Talk to Peter',1.56);
    if(!await btn('Which one fooled you?').count())await pick('More questions');
    await pick('Which one fooled you?',1.69);await pick(/Walk with me/,1.16);
    await pick('Pause walk',1.5);await shot('lantern',.4);await pick('Resume walk',1.2);
    await pick(/^Skip to /,1.76);await wait('Enter Tent 17');
    await pick('Enter Tent 17',1.8);await wait('Sleep until sunrise');
    await pick('Sleep until sunrise',2.67);
    await outing(/Ride a balloon/,8);await pick('Look down',1.5);await shot('sky',.3);
    await pick('Map');await pick(/Lions.*Paradise Plain/i);await pick('Visit now',1.84);
    // The sun has risen in the balloon. Keep that light on the road as well.
    assert.equal(await page.locator('#sunHour').inputValue(),'439');
    assert.match(await read(),/Paradise Plain/i);
    await shot('morning-road',.2);await pick(/About (?:the )?lions|What can you see|About this lion/,1.6);await shot('plains',.45);
    if(await btn('Show me where').isVisible()){
      await pick('Show me where',2.5);await shot('live-lion',.5);
      await check('Following lion');await pick('Lower binoculars');
    }else await pick('End conversation');
    await pick('Menu');await pick('Wildlife replays');await pick(/Lioness and cub/,2.1);
    await pick(/binoculars/i,1.45);await shot('lion',.65);await pick('Take photo');await pick('Lower binoculars');
    await pick('Return to my trip',1.5);
    await outing(/Wait for a crossing/,1.4);await pick(await btn('Watch the crossing').count()?'Watch the crossing':'Wait for the herd',6.12);
    await pick('Take photo',.6);await shot('river',.47);await pick('Lower binoculars');
    await outing(/Go on a night drive/,4.7);await check('Stop and listen');await shot('night',.3);
    await pick('Menu');await pick('One last drive');await pick(/Join the last stretch/,1.5);
    await wait(/The first giraffe waited/,55);await pick(/The first giraffe waited/,1.3);
    await pick('Make my journal page',.82);await check('A page to keep');
    await shot('page',1.3);await pick('Back to Naserian');await pick('Leave the engine off',4.8);
    await page.waitForTimeout(4210);await shot('end',1);await check(note);
    await page.reload();await btn('Continue your safari').waitFor({timeout:45000});
    await advance(.5);await pick('Continue your safari',1.67);await page.waitForTimeout(780);await check(note);
    await pick('Keep exploring',.9);await check('Map');await shot('open',.6);
    console.log('Selections in this visit',count,'plus one typed note');
  }catch(e){
    console.error((await read()).slice(-630));
    console.error((await body.ariaSnapshot()).split('\n').filter(l=>l.includes('button')).slice(0,22).join('\n'));
    throw e;
  }
},{width:phone?390:1440,height:phone?844:900,prefix:phone?'journeyHand':'journey',touch:phone});
