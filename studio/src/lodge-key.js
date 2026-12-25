// Cross-reference to the numbered key on Masai Mara Travel's 2019 map.
// Coordinates always come from the independent OSM place data. Some stays
// have no reliable match. The original key groups two camps under number 5.
export const lodgeNumbers=Object.freeze({
  'kichwa-tembo':5,bateleur:5,dirisha:10,'maji-ya-ndege':11,ndovu:12,eluai:13,iseiya:14,
  serena:15,rekero:18,matira:20,'mara-bush':22,explorer:23,sala:24,intrepid:25,keekorok:26,
  'fig-tree':27,aruba:28,basecamp:29,ilkeliani:30,tipilikwani:31,leisure:32,
  'elephant-pepper':41,naboisho:54,'eagle-view':55,dorobo:56,'ol-seki':57,
  'kicheche-valley':59,encounter:60,simba:61,sarova:62,bushtops:63,siana:64,
  sekenani:65,sopa:66,ashnil:67,cottars:68,oloololo:69,'sand-river':71,'mara-west':73,
  kilima:74,siria:75
});
const alias={
  naboisho:'naboisha asilia',sekenani:'sekenani camp',simba:'mara simba',intrepid:'mara intrepids heritage',
  explorer:'heritage',leisure:'mara leisure',basecamp:'base camp',dorobo:'basecamp ndorobo',
  'eagle-view':'basecamp eagleview','ol-seki':'hemingways',cottars:'cottars 1920', 'sand-river':'elewana'
};
export const lodgeNumber=p=>Object.hasOwn(lodgeNumbers,p.id)?lodgeNumbers[p.id]:0;
export function stayOrder(a,b){
  if(a.id==='sarova'||b.id==='sarova')return Number(b.id==='sarova')-Number(a.id==='sarova');
  return (lodgeNumber(a)||100)-(lodgeNumber(b)||100)||a.name.localeCompare(b.name);
}
export const paperNumber=q=>Number(/^(?:(?:no\.?|number|camp|lodge)\s*)?#?\s*(\d{1,2})$/i.exec(q)?.[1]??NaN);
const plain=s=>s.normalize('NFD').toLowerCase().replace(/['’\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
export function placeFilter(query,manual){
  const number=paperNumber(query);
  if(Number.isFinite(number))return p=>number>0&&lodgeNumber(p)===number;
  const terms=plain(query).split(' ');
  return p=>{
    const text=plain([p.name,p.type,manual?'':p.species,alias[p.id]].join(' '));
    return terms.every(t=>text.includes(t));
  };
}
// Put the river ahead of a camp whose name happens to contain both words.
export function searchPlaces(places,query,manual){
  const items=places.filter(placeFilter(query,manual)),phrase=plain(query);
  const score=p=>{
    const title=plain(p.name);
    return title===phrase?0:title.startsWith(phrase)?1:title.includes(phrase)?2:3;
  };
  return items.sort((a,b)=>score(a)-score(b));
}
