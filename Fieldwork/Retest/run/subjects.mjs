// Matched, unmodified real safari replays. Pass GAME=Direction/Preview.html
// for the original and run with no GAME for the current playable.
import {testGame} from './harness.mjs';
import assert from 'node:assert/strict';
const probe=process.argv.includes('--survey'),lens=process.argv.includes('--lens');
const prefix=process.env.PREFIX||(probe?'sight':process.env.GAME?.includes('Direction/')?'then':'visit');
await testGame(async({page,$,advance,shot,go,press,click})=>{
 await click('arrival');await advance(.5);
 for(const name of ['cubs','family']){
   await go('report-'+name);await page.locator('#view[data-road=self]').waitFor();
   await page.locator('#reportUI[data-current='+name+']').waitFor();
   let prior=0;
   for(const at of [1.2,4.6,7,9.7,11.3,14.95]){
     await shot((lens?'glass-':'')+name+'-'+Math.round(at*100),at-prior);prior=at;
     if(probe){
       const {animals,actors,zoom,looking}=await page.evaluate(()=>survey());
       const bits=animals.filter(p=>!p.head&&p.name===(name==='cubs'?'Lion':'Elephant')).map(p=>[p.young?'*':' ',p.id,p.x,p.y,p.m,p.obscured?'hidden':''].join(' '));
       console.log(actors,zoom.toFixed(2),looking,bits.join(' | '));
     }
     if(lens&&at===1.2)await click('studyLens');
   }
   if(lens){await press('Escape');await advance(.5)}
 }
},{width:1440,height:900,prefix});
