import assert from 'node:assert/strict';
import {testGame} from '../Fieldwork/Retest/run/harness.mjs';

const touch=process.argv.includes('--phone'),width=touch?390:1440,height=touch?844:900;
const prefix=(process.env.PEOPLE_SET||'people')+'-'+(touch?'phone':'desktop');

await testGame(async({page,$,click,advance,shot,ask:reply,go})=>{
  const url=new URL(page.url()),live=url.hostname==='ishita.space';
  const visits=[];
  if(live){
    assert.equal(url.searchParams.get('mara_check'),'1');
    page.on('response',r=>{
      if(new URL(r.url()).pathname==='/api/mara/visit')
        visits.push({status:r.status(),body:r.request().postDataJSON()});
    });
  }
  const ask=async text=>{
    if(!await page.locator('#questions button').filter({hasText:text}).first().isVisible()&&
      await page.getByRole('button',{name:'More questions'}).isVisible())await reply('More questions');
    await reply(text);
  };
  const stage=()=>page.locator('body').getAttribute('data-market');
  const speak=async name=>assert.match(await $('speaker').textContent(),name);
  const tap=id=>touch?$(id).tap():click(id);
  await tap('arrival');await advance(1.17);
  await go('guide');await shot('daniel',1.28);await speak(/Daniel/);
  await ask('Meet the driver');await shot('naserian',1.22);await speak(/Naserian/);
  await ask('Meet Daniel');await ask('weaver tree');await shot('garden',2.61);
  await shot('walk',3.54);await tap('walkAction');await shot('path',.86);
  await tap('walkAction');await advance(1.12);
  await go('talek');await shot('sian',1.89);await speak(/Sian/);
  await ask('Walk with Sian');await shot('street',2.03);
  await tap('chooseBeads');await shot('pause',.67);assert.equal(await stage(),'walk');
  await tap('chooseBeads');await shot('aisle',3.73);
  await shot('turn',2.34);await shot('stool',3.86);
  await shot('strap',1.51);assert.equal(await stage(),'seated');await speak(/Sian/);
  await ask('Watch for a while');await shot('thread',1.24);
  await tap('chooseBeads');await shot('table',1.36);
  assert.equal(await stage(),'make');
  for(const i of [0,3,2])await page.locator('#beadPalette button').nth(i).click();
  await tap('repeatBeads');await shot('beads',1.48);await tap('chooseBeads');
  await shot('made',.56);assert.equal(await stage(),'finish');
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('mara.v2.engine-off.talek.loop.1')));
  assert.deepEqual(saved,Array.from({length:24},(_,n)=>[0,3,2][n%3]));
  await tap('chooseBeads');await ask('Back to the jeep');await shot('town',1.11);
  assert.equal(await stage(),null);
  await go('figs');await shot('figs',1.23);await tap('sitDown');
  await shot('lunch',6.92);await speak(/Daniel/);
  await ask('group photo');await shot('group',3.84);
  await tap('sitDown');await advance(.64);
  await tap('groupAgain');await advance(.94);await tap('toJeep');await advance(.72);
  assert.equal(await page.locator('body').getAttribute('data-lunch'),null);
  if(live){
    assert(visits.some(v=>v.body.ready===1&&v.body.entry!=='none'),'no test visit after game entry');
    for(const {status,body} of visits){
      assert.equal(body.qa,1);assert.equal(body.failed,0);assert.equal(status,204);
    }
    console.log('Analytics accepted the test visit');
  }
},{prefix,width,height,touch});
