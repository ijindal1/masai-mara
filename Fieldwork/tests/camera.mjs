// Use only actual controls, matching the river screenshot by default.
import {testGame} from '../../Retest/run/harness.mjs';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const [name,...args]=process.argv.slice(2);
const opt=(k,d)=>args.find(x=>x.startsWith(k+'='))?.slice(k.length+1)??d;
const width=+opt('w',1224),height=+opt('h',966),touch=args.includes('touch'),dir='Fieldwork/stills/'+name;
await mkdir(dir,{recursive:true});
await testGame(async({page,$,click,advance,go,press,ask,metres})=>{
 page.setDefaultTimeout(5000);
 const act=async q=>touch?q.tap():q.click();
 const read=async()=> (await page.locator('body').innerText()).trim().replace(/\s+/g,' ').slice(-549);
 const shot=async (tag,d=.67)=>{
   await advance(d);
   await page.waitForTimeout(411);
   console.log(tag,(await metres()).toFixed(1),await read());
   await page.screenshot({path:dir+'/'+tag+'.jpg',quality:97,animations:'allow'});
 };
 const device=touch?await page.context().newCDPSession(page):null;
 const finger=(type,x,y)=>device.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
 const pan=async(x,y=0)=>{
   const dx=x*Math.PI/180*Math.max(400,Math.min(width,height))/1.7;
   const dy=y*Math.PI/180*Math.max(400,Math.min(width,height))/1.7;
   const n=Math.ceil(Math.max(Math.abs(dx)/(width*.672),Math.abs(dy)/(height*.54)));
   for(let i=0;i<n;i++){
     const a=(width+dx/n)*.5,b=(height-dy/n)*.5;
     if(touch){
       await finger('touchStart',a,b);
       for(let j=1;j<=6;j++)await finger('touchMove',a-dx/n*j/6,b+dy/n*j/6);
       await finger('touchEnd');
     }else{
       await page.mouse.move(a,b);await page.mouse.down();
       await page.mouse.move(a-dx/n,b+dy/n,{steps:6});await page.mouse.up();
     }
     await advance(.36);
   }
 };
 const start=opt('go','river');
 await click('arrival');await advance(.75);
 if(start==='sand'){
   await act($('atlasOpen'));await $('findPlace').waitFor();await $('findPlace').fill('Sand River');await advance(.2);
   await act(page.locator('#mapDirectory [data-stop="wild8"]'));await advance(.2);await act($('driveHere'));
   await page.locator('#view[data-road=self]').waitFor({timeout:24000});
 }else if(start!=='gate'){
   await go(start);await page.locator('#view[data-road=self]').waitFor({timeout:24000});
 }else await click('outAction');
 await shot('arrival',1.53);
 let i=0;
 for(const item of opt('steps','riverWatch,~8,lower,passenger,~14,passenger,@r,180,speak').split(',')){
  const [cmd,tag]=item.split(':');++i;
  if(cmd.startsWith('~'))await advance(+cmd.slice(1));
  else if(cmd==='reload'){
    await page.reload();
    await $('load').waitFor({state:'hidden',timeout:40000});await advance(.4);
    await act($('continueStay'));
    await page.locator('#view[data-road=self]').waitFor({timeout:24000});
  }
  else if(cmd.startsWith('@'))await press(cmd.slice(1));
  else if(cmd.startsWith('!'))await act(page.getByRole('button',{name:cmd.slice(1),exact:true}));
  else if(cmd.startsWith('?'))await ask(cmd.slice(1));
  else if(cmd.startsWith('='))await act(page.locator(cmd.slice(1)));
  else if(cmd.startsWith('+')){
    const [,key,d='1']=cmd.match(/^\+([^/]+)\/?(.*)/);
    await page.keyboard.down(key);await advance(+d);await page.keyboard.up(key);
  }else if(/^-?\d/.test(cmd))await pan(...cmd.split('/').map(Number));
  else await act($(cmd));
  if(tag!=='-')await shot(tag??'s'+i);else await advance(.37);
 }
},{width,height,touch,prefix:'turn-'+name,seed:+opt('seed',32),offset:+opt('offset',2)});
