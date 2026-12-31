// Serve the packaged game only on loopback. Fail a module, truncate
// one asset and stall in the middle of another without using live data.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile,readdir} from 'node:fs/promises';
import {assets} from './land-assets.mjs';

const allow=new Set(['index.html',...assets.map(a=>'land/'+a),...(await readdir('dist/assets')).map(a=>'assets/'+a)]);
const types={html:'text/html',js:'text/javascript',css:'text/css',jpg:'image/jpeg',webp:'image/webp',ttf:'font/ttf'};
const seen=new Map();
let mode='module';
const server=createServer(async(req,res)=>{
  const path=req.url.split('?')[0].replace(/^\/masai-mara\//,'')||'index.html';
  if(!allow.has(path)){res.writeHead(404);res.end();return}
  const count=(seen.get(path)||0)+1;
  seen.set(path,count);
  if(mode==='module'&&path.endsWith('.js')||mode==='missing'&&path==='land/rooms.bin'){
    res.writeHead(503);res.end();return;
  }
  const body=await readFile('dist/'+path);
  res.writeHead(200,{'Cache-Control':'no-store','Content-Type':types[path.split('.').at(-1)]||'application/octet-stream'});
  if(count===1&&mode==='recover'){
    if(path==='land/portal.bin'){
      res.end(body.subarray(0,48));
      return;
    }
    if(path==='land/visitors.bin'){
      res.write(body.subarray(0,4096));
      return;
    }
  }
  res.end(body);
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port+'/masai-mara/?mara_check=1';
let browser;
try{
  browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true,args:['--mute-audio']});
  const page=await browser.newPage({viewport:{width:1280,height:820}});
  const faults=[];
  page.on('pageerror',e=>faults.push(e.message));
  page.on('crash',()=>faults.push('Tab crashed'));
  const retry=page.locator('#retryLoad');
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await retry.waitFor({timeout:8000});
  assert.match(await page.locator('#wait').textContent(),/download/);
  console.log('Missing game script offers reload.');
  mode='missing';seen.clear();
  await retry.click();
  await page.locator('#load.failed').waitFor({timeout:18000});
  assert.equal(seen.get('land/rooms.bin'),2);
  await retry.waitFor();
  console.log('Unavailable asset retries once and offers reload.');
  mode='recover';seen.clear();
  await retry.click();
  await page.locator('#load:not(.failed)').waitFor();
  await retry.waitFor({timeout:40000});
  assert.equal(seen.get('land/visitors.bin'),1);
  const received=()=>page.locator('#wait').evaluate(node=>parseFloat(node.style.getPropertyValue('--loaded')));
  const partial=await received();
  assert(partial>0&&partial<100,'The stalled download should show partial progress');
  await page.locator('#load').waitFor({state:'hidden',timeout:60000});
  assert.equal(await received(),100);
  assert.equal(seen.get('land/visitors.bin'),2);
  assert.equal(seen.get('land/portal.bin'),2);
  await page.locator('#arrival').click();
  await page.waitForFunction(()=>Number(document.getElementById('travel').value)>-20);
  assert.deepEqual(faults,[]);
  console.log('Truncated and stalled downloads recovered. Reached the moving jeep.');
}finally{
  server.close();
  server.closeAllConnections();
  await browser?.close();
}
