// No network and no browser required.
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const js=readFileSync(new URL('./visit.js', import.meta.url),'utf8');
function load({search='',referrer='',navigator={},host='ishita.space',hidden=false,offline=false,riverEntries=false,huntEntry=false,elephantEntry=false,wildlifeEntry=false}={}){
  const posts=[], window=new EventTarget(),document=new EventTarget();
  const timers=new Map();
  let ms=0,id=0;
  Object.assign(document,{hidden,referrer});
  let context=vm.createContext({
    window, document, URL, URLSearchParams, crypto,
    navigator,location:{search,hostname:host,protocol:offline?'file:':'https:',
      get hash(){throw new Error('Analytics must not read the replay fragment')}},
    performance:{now:()=>ms},addEventListener:window.addEventListener.bind(window),
    setTimeout:fn=>{timers.set(++id,fn);return id},clearTimeout:token=>timers.delete(token),
    fetch:(url,options)=>{
      assert.equal(url,'/api/mara/visit');
      assert.equal(options.credentials,'omit');
      assert.equal(options.referrerPolicy,'origin');
      posts.push(JSON.parse(options.body));
      const headers=new Headers(riverEntries?{'X-Mara-River-Entries':'1'}:{});
      if(huntEntry)headers.set('X-Mara-Hunt-Entry','1');
      if(elephantEntry)headers.set('X-Mara-Elephant-Entry','1');
      if(wildlifeEntry)headers.set('X-Mara-Wildlife-Entry','1');
      return Promise.resolve({ok:true,status:204,headers});
    }
  });
  vm.runInContext(js,context);
  const flush=()=>{for (const [key,fn] of timers){timers.delete(key);fn()}};
  const change=hidden=>{document.hidden=hidden;document.dispatchEvent(new Event('visibilitychange'))};
  const input=()=>window.dispatchEvent(Object.defineProperty(new Event('keydown'), 'isTrusted', {value:true}));
  const time=(s,...flags)=>{for(let i=0;i<s*4;i++){ms+=250;window.maraVisit.frame(...flags)}};
  return {api:window.maraVisit,posts,time,change,flush,input};
}
for(const cfg of [{navigator:{globalPrivacyControl:true}},{navigator:{doNotTrack:'1'}},
  {navigator:{webdriver:true}},{navigator:{userAgent:'Googlebot'}},{host:'preview.example'},
  {offline:true},{search:'?analytics=off'}]) assert.equal(load(cfg).posts.length,0);
for(const [referrer,expected] of [
  ['', 'Direct / unknown'],['https://x.com/someone','X'],['https://t.co/secret','X'],
  ['https://astra-games.ycombinator.com/g/masai-mara-1ra','YC'],
  ['https://www.linkedin.com/','LinkedIn'],['https://ishita.space/','Website'],
  ['https://instagram.com','Instagram'],['https://notx.com/private','Other']]){
  const {posts}=load({referrer});
  assert.equal(posts[0].source,expected);
  if(referrer)assert.ok(!JSON.stringify(posts).includes(referrer));
}
const a=load({hidden:true,search:'?utm_source=twitter&another=do-not-store'});
assert.equal(a.posts.length,0);
a.change(false);a.api.ready();a.flush();
assert.equal(a.posts[0].source,'X');
a.time(80);a.flush();
assert.equal(a.posts.at(-1).entry,'none');
a.input();a.api.frame();a.time(30);a.change(true);a.time(70);a.change(false);a.api.frame();
a.time(29);a.change(true);
assert.equal(a.posts.at(-1).seconds,59);
a.change(false);a.api.frame();a.time(1);
assert.equal(a.posts.at(-1).seconds,60);
a.time(1,true,true,false,true);a.api.photo();a.api.photo();a.flush();
a.time(2,true,true);a.time(1,false);a.time(1,true,false,true,false,true,true);a.flush();
let v=a.posts.at(-1);
assert.equal(v.photos,2);assert.equal(v.lenses,2);
for(const k of ['night','balloon','river','crossing','spotted'])assert.equal(v[k],1);
assert(!JSON.stringify(a.posts).includes('do-not-store'));
assert.equal(new Set(a.posts.map(x=>x.id)).size,1);
assert.notEqual(load().posts[0].id,v.id);
a.time(301);a.change(true);
assert(a.posts.at(-1).seconds<181);
for(const [riverEntries,fromLink,expected] of [
  [true,false,'river-photo'],[true,true,'river-link'],[false,false,'scene'],[false,true,'scene']
]){
  const r=load({riverEntries,search:'?mara_check=1',referrer:'https://ishita.space/masai-mara/#river=private'});
  await Promise.resolve();
  r.api.ready();r.api.riverPhoto(fromLink);
  r.time(5,false,false,false,false,true,true);r.flush();
  assert.equal(r.posts.at(-1).entry,'none');
  assert.equal(r.posts.at(-1).photos,0);
  r.input();r.api.photo();r.flush();
  assert.equal(r.posts.at(-1).entry,'none');
  r.time(1,false,false,false,false,true,true);r.flush();
  const event=r.posts.at(-1);
  assert.equal(event.entry,expected);
  assert.equal(event.photos,1);
  assert.equal(event.river,1);
  assert.equal(event.crossing,1);
  assert.equal(event.qa,1);
  assert(!JSON.stringify(r.posts).includes('private'));
  r.api.riverPhoto(!fromLink);r.api.photo();r.flush();
  assert.equal(r.posts.at(-1).entry,expected);
  assert.equal(r.posts.at(-1).photos,2);
}
for(const wildlifeEntry of [false,true]){
  const r=load({wildlifeEntry,elephantEntry:true,search:'?mara_check=1'});
  await Promise.resolve();
  r.api.wildlife();r.api.ready();r.time(1);r.flush();
  assert.equal(r.posts.at(-1).entry,'none');
  r.input();r.api.photo();r.time(1);r.flush();
  const event=r.posts.at(-1);
  assert.equal(event.entry,wildlifeEntry?'wildlife':'scene');
  assert.equal(event.qa,1);assert.equal(event.photos,1);
  r.api.elephants();r.time(20);r.flush();
  assert.equal(r.posts.at(-1).entry,event.entry);
}
for(const elephantEntry of [false,true]){
  const r=load({elephantEntry,huntEntry:true,search:'?mara_check=1'});
  await Promise.resolve();
  r.api.elephants();r.api.ready();r.time(1);r.flush();
  assert.equal(r.posts.at(-1).entry,'none');
  r.input();r.time(1);r.flush();
  assert.equal(r.posts.at(-1).entry,elephantEntry?'elephants':'scene');
  assert.equal(r.posts.at(-1).qa,1);
  r.api.hunt();r.time(20);r.flush();
  assert.equal(r.posts.at(-1).entry,elephantEntry?'elephants':'scene');
}
for(const huntEntry of [false,true]){
  const r=load({huntEntry,riverEntries:true,search:'?mara_check=1'});
  await Promise.resolve();
  r.api.ready();r.api.hunt();r.time(2);r.flush();
  assert.equal(r.posts.at(-1).entry,'none');
  r.input();r.time(1);r.flush();
  const event=r.posts.at(-1);
  assert.equal(event.entry,huntEntry?'hunt':'scene');
  assert.equal(event.qa,1);assert.equal(event.river+event.crossing+event.photos,0);
}
console.log('PASS: visible play, 59/60 seconds, hidden tab, idle limit, opt-outs, no previews, no referrer details, activities and photos.');
