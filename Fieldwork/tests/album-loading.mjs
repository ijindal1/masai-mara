// A pending IndexedDB request throws if its error is accessed before
// completion. A late success must not overwrite a new offline save.
import assert from 'node:assert/strict';
import {loadAlbum,roll,saveShot} from '../../studio/src/album.js';

const fallback=new Map();
globalThis.localStorage={
  getItem:key=>fallback.get(key)??null,
  setItem:(key,value)=>fallback.set(key,value)
};
let request;
globalThis.indexedDB={open(){
  request={get error(){throw new Error('Access to a pending request')}};
  return request;
}};
const pending=loadAlbum();
request.onblocked();
await pending;
let closed=false;
request.result={close(){closed=true},transaction(){assert.fail('Late database was accessed')}};
request.onsuccess();
assert(closed);
saveShot({name:'Lion',url:'data:image/jpeg;base64,AA==',wildlife:true});
assert.equal(roll.length,1);
assert.equal(JSON.parse(fallback.get('mara.v2.journal-album')).shots[0].name,'Lion');
const available=loadAlbum();
const read={result:{shots:[{id:1,name:'Zebra',url:'data:image/jpeg;base64,AA==',wildlife:true}]}};
request.result={transaction(){return {objectStore:()=>({get:()=>read})}}};
request.onsuccess();read.onsuccess();await available;
assert.equal(roll[0].name,'Zebra');
console.log('Blocked album, late open, fallback save and normal load passed.');
