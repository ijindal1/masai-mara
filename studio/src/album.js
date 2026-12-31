import {tripStorage} from './storage.js';
import {sourceLabel} from './field-notes.js';

// The guide recognises the most recent photo of each species. The guest
// keeps a single roll, which may also contain many photos of one individual.
// Save pictures once in IndexedDB. A JPEG roll easily exhausts localStorage.
export const roll=[],photos=new Map(),views=[];
const key='journal-album',dbName='engine-off-mara-v2';
const warn=()=>document.dispatchEvent(new Event('journalstoragefailed'));
let db=null,stamp=0,failed=false,selection=null,reply='';
export const limited=()=>failed;
export const pageReply=()=>reply;
const problem=()=>{failed=true;warn()};
const valid=shot=>typeof shot?.id==='number'&&Number.isSafeInteger(shot.id)&&typeof shot.name==='string'&&shot.url?.startsWith('data:image/jpeg;base64,');
function index(){
  photos.clear();views.length=0;
  for(const shot of roll){
    if(shot.wildlife){
      if(!photos.has(shot.name))photos.set(shot.name,shot);
    }else views.push(shot);
  }
  // Insertion order is used by the guide and the last drive.
  for(const [name,item] of Array.from(photos).reverse()){photos.delete(name);photos.set(name,item)}
}
function restore(store){
  if(!store||!Array.isArray(store.shots))return;
  roll.splice(0,roll.length,...store.shots.filter(valid));
  for(const item of roll)stamp=Math.max(stamp,item.id);
  selection=Array.isArray(store.page)?store.page.filter(id=>roll.some(s=>s.id===id)).slice(0,3):null;
  reply=typeof store.reply==='string'?store.reply.slice(0,210):'';
  index();
}
function open(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(dbName,1);
    // A blocked request is still pending. Accessing req.error at
    // that point throws, which used to leave the opening screen waiting
    // forever. Never let a late connection replace an active journal.
    let closed=false,connection;
    const unavailable=()=>{
      if(closed)return;
      closed=true;clearTimeout(limit);
      connection?.close();
      reject(new Error('The photo album is unavailable'));
    };
    const limit=setTimeout(unavailable,8000);
    req.onerror=req.onblocked=unavailable;
    req.onupgradeneeded=()=>req.result.createObjectStore('journal');
    req.onsuccess=()=>{
      connection=req.result;
      if(closed){connection.close();return}
      connection.onversionchange=()=>{
        connection.close();
        if(db===connection)db=null;
      };
      try{
        const read=connection.transaction('journal').objectStore('journal').get('roll');
        read.onerror=unavailable;
        read.onsuccess=()=>{
          if(closed)return;
          closed=true;clearTimeout(limit);
          db=connection;resolve(read.result);
        };
      }catch{unavailable()}
    };
  });
}
export async function loadAlbum(){
  let stored;
  try{stored=await open()}catch{db=null}
  try{restore(stored??JSON.parse(tripStorage.getItem(key)))}catch{failed=true}
}
function commit(){
  const state={shots:roll,page:selection,reply};
  if(!db){
    try{tripStorage.setItem(key,JSON.stringify(state));failed=false}catch{problem()}
    return;
  }
  try{
    const tx=db.transaction('journal','readwrite');
    tx.onabort=problem;tx.oncomplete=()=>{failed=false};
    tx.objectStore('journal').put(state,'roll');
  }catch{problem()}
}
export function saveShot(shot){
  stamp=Math.max(stamp+1,Date.now());
  const entry={...shot,id:stamp,starred:false};
  roll.unshift(entry);
  index();
  for(let i=roll.length-1;i>=8;i--){
    const p=roll[i];
    if(!p.starred&&!selection?.includes(p.id)&&photos.get(p.name)!==p)roll.splice(i,1);
  }
  index();commit();
  return entry;
}
export function star(shot){
  shot.starred=!shot.starred;
  commit();
}
export function pageShots(){
  if(selection!==null)return selection.map(id=>roll.find(s=>s.id===id)).filter(Boolean);
  return [...roll.filter(p=>p.starred),...roll.filter(p=>!p.starred)].slice(0,3);
}
export function chooseShots(shots){selection=shots.slice(0,3).map(p=>p.id);commit()}
export function keepReply(line){reply=line||'';commit()}
export function labelShot(item){
  if(item.place?.kind==='report')return sourceLabel(item.place,'')+'  ·  '+(item.note?.site?.split('  ·  ')[0]||'Recorded sighting');
  return item.note?.site||'On safari';
}
export function fillAlbum(addReturn){
  const shelf=document.getElementById('photos');
  shelf.replaceChildren();
  for(const item of roll){
    const card=document.createElement('article');
    const frame=new Image();frame.src=item.url;frame.alt=item.name;frame.loading='lazy';
    const title=document.createElement('h3');
    const name=document.createElement('span');name.textContent=item.name;
    const link=document.createElement('a');
    link.download='Mara-'+item.name.replace(/[^A-Za-z0-9]+/g,'-')+'.jpg';link.href=item.url;
    link.innerHTML='<svg><use href="#save"/></svg>';link.title='Save photo';
    link.setAttribute('aria-label','Download '+item.name+' photo');
    const fav=document.createElement('button');
    fav.className='favourite';
    const paint=()=>{
      fav.setAttribute('aria-pressed',String(item.starred));
      fav.setAttribute('aria-label','Favourite '+item.name);
      fav.textContent=item.starred?'★':'☆';
      fav.title=item.starred?'Remove from favourites':'Keep as a favourite';
    };
    fav.onclick=()=>{star(item);paint()};paint();
    const desc=document.createElement('small');
    desc.textContent=[item.wildlife?item.metres+' m away':'',labelShot(item)].filter(Boolean).join('  ·  ');
    title.append(name,fav,link);
    card.append(frame,title,desc);addReturn(card,item.place);shelf.append(card);
  }
}
