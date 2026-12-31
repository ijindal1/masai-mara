import assert from 'node:assert/strict';
import {testGame} from '../Fieldwork/Retest/run/harness.mjs';
import {getReport} from '../studio/src/radio.js';
import {wildlifeFrame} from '../studio/src/replay-orbit.js';

const touch=process.argv.includes('--phone'),live=process.argv.includes('--live');
const width=touch?360:1440,height=touch?780:900;
const prefix=touch?'wildlife-phone':'wildlife-desktop';
const path=live?'?mara_check=1':'';
const moments={cubs:11.52,stripes:11.24,spotted:14.58,gazelle:6.4,browse:6.8,giraffe:6.41,lion:7,pod:7.71};
await testGame(async({page,$,advance,shot,open,click,press,go})=>{
  const orbit=$('reportOrbit'),seek=$('replaySeek');
  const tap=id=>touch?$(id).tap():click(id);
  const at=async sec=>assert.equal(Number(await seek.inputValue()),sec);
  const active=async on=>assert.equal(await orbit.getAttribute('aria-pressed'),String(on));
  async function copy(){
    await tap('reportCopy');
    const url=new URL(await page.evaluate(()=>window.copied));
    assert.equal(url.origin+url.pathname+url.search,'https://ishita.space/masai-mara/');
    return url.hash;
  }
  async function visible(id){
    const b=await $(id).boundingBox();
    assert(b&&b.x>=-1&&b.y>=-1&&b.x+b.width<=width+1&&b.y+b.height<=height+1,
      id+' outside screen '+JSON.stringify(b));
  }
  let saved;
  for(const [id,sec] of Object.entries(moments)){
    if(id!=='cubs')await go('report-'+id);
    await page.locator('#reportUI[data-current='+id+']').waitFor();
    await visible('reportOrbit');await active(false);
    if(id==='cubs'){
      await at(0);assert.equal(await $('reportToggle').innerText(),'Play');
      await tap('reportToggle');await advance(.75);await at(.75);
    }
    await tap('reportOrbit');await active(true);
    await seek.fill(String(sec));await advance(.5);
    await at(sec);
    for(const control of ['reportToggle','reportPhoto','reportCopy','reportOrbit','replaySeek'])await visible(control);
    if(touch){
      const cdp=await page.context().newCDPSession(page);
      const move=(type,x)=>cdp.send('Input.dispatchTouchEvent',{type,
        touchPoints:x?[{x,y:height*.46,id:7}]:[]});
      await move('touchStart',215);
      for(const x of [200,180,160,140,120,95])await move('touchMove',x);
      await move('touchEnd');await cdp.detach();
    }else{
      await page.mouse.move(850,410);await page.mouse.down();
      await page.mouse.move(550,465,{steps:6});await page.mouse.up();
    }
    await advance(.75);
    const hash=await copy(),frame=wildlifeFrame(hash,getReport);
    assert.equal(frame.id,id);assert.equal(frame.sec,sec);
    assert(frame.orbit.turn<0,'drag in '+id+' '+hash);
    await seek.fill('0.16');await advance(.25);await at(.16);
    await seek.fill(String(sec));await advance(.25);await at(sec);
    assert.equal(await copy(),hash);await shot(id,0);
    if(id==='cubs'){
      saved=hash;
      await tap('reportPhoto');await advance(.25);
      assert(await $('proof').isVisible());
    }
    await tap('reportToggle');await active(false);
    await advance(.5);await at(sec+.5);
    assert(await $('reportCopy').isHidden());
  }
  await go('report-spar');await page.locator('#reportUI[data-current=spar]').waitFor();
  await press('o');await advance(.5);
  assert(await orbit.isHidden());assert(await $('reportCopy').isHidden());
  await press('j');await $('photos').getByRole('button',{name:'Return to this moment'}).first().click();
  await $('reportCopy').waitFor();await advance(.25);
  await at(moments.cubs);assert.equal(await copy(),saved);
  await open((live?path+'&':'?')+'restore=1'+saved);
  await active(true);await at(moments.cubs);assert.equal(await copy(),saved);
  await press('Escape');await active(false);
  await tap('reportDrive');await $('reportUI').waitFor({state:'hidden'});
  await advance(.5);assert.equal(await page.locator('body').getAttribute('data-self'),'true');
},{prefix,path:path+'#lioness-and-cub',touch,width,height,
  init:()=>Object.defineProperty(navigator,'clipboard',{value:{async writeText(url){window.copied=url}}})});
