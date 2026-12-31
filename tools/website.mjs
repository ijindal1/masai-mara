// Prepare a self-contained directory for https://ishita.space/masai-mara/.
// Play works with or without the optional first-party statistics endpoint.
import {readFile,writeFile,readdir,stat,unlink} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {assets as land,bin} from './land-assets.mjs';
import {packCast} from './pack-cast.mjs';
import {mapExtract} from '../studio/src/map-export.js';

const base='https://ishita.space/masai-mara/';
const paths=(await readdir('dist/assets')).sort();
// Keep the loading screen independent of fonts and menu pictures.
const photos=(await readdir('studio/src/frames')).filter(name=>name.endsWith('.jpg'));
const fonts=['Andika-Regular.ttf','Andika-Bold.ttf','Newsreader.ttf','Newsreader-Italic.ttf'];
const filesToMatch=new Set([...photos,...fonts]);
for(const name of paths){
  if(/^index-[a-zA-Z0-9_-]+\.(?:js|css)$/.test(name))continue;
  const match=/^([a-z0-9-]+)-[a-zA-Z0-9_-]{8}\.(ttf|jpg)$/i.exec(name);
  assert(match,'Unexpected web asset '+name);
  const original=match[1]+'.'+match[2];
  assert(filesToMatch.delete(original),'Unexpected web asset '+name);
  const folder=match[2]==='jpg'?'frames':'fonts';
  const bytes=await readFile('studio/src/'+folder+'/'+original);
  assert(bytes.equals(await readFile('dist/assets/'+name)),'Check contents of '+name);
}
assert.equal(filesToMatch.size,0,'Missing fonts or pictures');
assert.equal(paths.length,2+photos.length+fonts.length);
const preloads=bin.map(name=>'<link rel="preload" as="fetch" crossorigin href="./land/'+name+'.bin">');
// The first screen, progress indication and retry button still render
// while the script and landscape data are in flight or unavailable.
const style=paths.find(f=>f.endsWith('.css'));
const css=(await readFile('dist/assets/'+style,'utf8')).replaceAll('url(./','url(./assets/');
assert(!css.includes('</style>')&&css.includes('#load')&&css.length<250000);
const source=await readFile('dist/index.html','utf8');
const moduleTag=source.match(/[ \t]*<script type="module"[^>]*><\/script>/)[0];
await writeFile('dist/land/visitors.bin',packCast(await readFile('studio/public/land/visitors.bin')));
const landscape=land.filter(file=>file!=='opening.jpg');
const sizes=await Promise.all(landscape.map(file=>stat('dist/land/'+file)));
const bytes=sizes.reduce((n,file)=>n+file.size,0);
const visit=await readFile('tools/visit.js','utf8');
const opening=await readFile('tools/opening.js','utf8');
assert.ok(!visit.includes('</script>')&&!opening.includes('</script>'));
const head=[
  '<base href="/masai-mara/">',
  '<meta name="robots" content="noindex, nofollow">',
  '<meta property="og:url" content="'+base+'">',
  '<link rel="canonical" href="'+base+'">',
  '<link rel="preload" as="image" href="./land/opening.jpg?v=sunset" fetchpriority="high">',
  '<script>'+opening+'</script>',
  '<script>'+visit+'</script>',
  moduleTag.trim(),
  ...preloads
];
const html=source.replace(moduleTag,'')
  .replace(/<link rel="stylesheet"[^>]*>/,()=>'<style>'+css+'</style>')
  .replace('<div id="load">','<div id="load" data-reserve-size="'+bytes+'">')
  .replace('<meta charset="utf-8">','<meta charset="utf-8">\n'+head.join('\n'))
  .replace('property="og:image" content="./land/opening.jpg"','property="og:image" content="'+base+'land/opening.jpg?v=sunset"')
  .replace('src="./land/opening.jpg"','src="./land/opening.jpg?v=sunset"')
  .replace('</details>\n</dialog>\n<dialog id="outings"', '  <p>We count visits, play time and activities to improve the game. Photos, journal text and saves stay in your browser. Sharing a crossing sends the scene settings in the link. Our analytics never receive that link. We respect Global Privacy Control and Do Not Track. <a href="./?analytics=off">Reload without analytics</a></p>\n  <p><a href="./NOTICE.txt" target="_blank" rel="noopener">Full credits and licences</a></p>\n  </details>\n</dialog>\n<dialog id="outings"');
assert.ok(html.includes('content="'+base+'land/opening.jpg?v=sunset"'));
assert.ok(html.includes('noindex'));
assert.ok(html.includes('NOTICE.txt'));
assert(html.includes('<style>'+css+'</style>')&&html.includes('data-reserve-size='));
await writeFile('dist/index.html',html);
await unlink('dist/assets/'+style);
paths.splice(paths.indexOf(style),1);
await writeFile('dist/Mara-OpenStreetMap.json',JSON.stringify(mapExtract()));
await writeFile('dist/Mara-HYG-v41-CC-BY-SA-4.0.json',await readFile('studio/src/star-data.json'));
const assets=['kloofendal_48d_partly_cloudy_puresky','brown_mud_dry','worn_asphalt','rock_08','fine_grained_wood','bark_brown_02','withered_grass'];
const credits=[
  'Masai Mara','',
  'A fictional interactive journey inspired by a visit in 2016. Modern map data guide the terrain. The places, people, dialogue and animal behaviour are interpreted for play. No affiliation with depicted venues is implied. This game is unsuitable for travel planning or navigation.',
  '',
  'Sound','The ambient recordings and Naserian’s fictional voice were generated with OpenAI Sound. The game synthesizes additional sounds in Web Audio.',
  '',
  'Maps and roads','© OpenStreetMap contributors · https://www.openstreetmap.org/copyright',
  'The derived vector database Mara-OpenStreetMap.json is supplied under the Open Database License 1.0.',
  'https://opendatacommons.org/licenses/odbl/1-0/',
  'Derived from the OpenStreetMap Overpass service and Geofabrik Kenya extract. The JSON describes the projection and the treatment of the approach road.',
  '',
  'Matching stay numbers refer to the Masai Mara Travel map of 2019. Geographic positions come from OpenStreetMap. https://www.masaimara.travel/',
  '',
  'Elevation','Relief produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA. All rights reserved. The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.',
  'https://registry.opendata.aws/copernicus-dem/',
  '',
  'Land cover © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium.',
  'Zanaga et al., ESA WorldCover 10 m 2021 v200 · https://doi.org/10.5281/zenodo.7254221',
  'CC BY 4.0 · https://creativecommons.org/licenses/by/4.0/ · Land classes aggregated into 30 metre cells for game vegetation and tint.',
  '',
  'Star data © David Nash / Astronexus. HYG v4.1 https://github.com/astronexus/HYG-Database/tree/main/hyg',
  'Adaptation in Mara-HYG-v41-CC-BY-SA-4.0.json. Objects brighter than or equal to 5.83 mag, Sun excluded. Rounded positions, magnitudes, B–V and a selection of names.',
  'The adapted star catalogue is provided under CC BY-SA 4.0 https://creativecommons.org/licenses/by-sa/4.0/',
  'Solar System directions sampled from NASA JPL Horizons https://ssd.jpl.nasa.gov/horizons/ for the Mara on 10 August and 14 April 2016.',
  '',
  'Source assets dedicated to the public domain under CC0',
  'MakeHuman system assets · https://www.makehumancommunity.org/about/license.html',
  'MPFB asset data · https://github.com/makehumancommunity/mpfb2/blob/30c159e4632ce72a6c0c6ec9650987cf432608cc/LICENSE.ASSETS.md',
  'Poly Haven · https://polyhaven.com/license',...assets.map(s=>'https://polyhaven.com/a/'+s),
  '',
  'Andika and Newsreader fonts',
  await readFile('studio/src/fonts/Andika-OFL.txt','utf8'),
  await readFile('studio/src/fonts/Newsreader-OFL.txt','utf8'),
  'Three.js',await readFile('node_modules/three/LICENSE','utf8')
];

await writeFile('dist/NOTICE.txt',credits.join('\n'));
const expected=['index.html','NOTICE.txt','Mara-OpenStreetMap.json','Mara-HYG-v41-CC-BY-SA-4.0.json',
  ...land.map(f=>'land/'+f),...paths.map(f=>'assets/'+f)];
const files=(await readdir('dist',{recursive:true,withFileTypes:true})).filter(f=>f.isFile());
assert.equal(files.length,expected.length,'Unexpected files in build');
let total=0;
for(const name of expected){
  const file='dist/'+name;
  const {size}=await stat(file);
  assert.ok(size>0&&size<25*1024*1024,'Check size of '+file);
  total+=size;
  if(name.endsWith('.js')||name.endsWith('.css')||name.endsWith('.html')){
    const text=await readFile(file,'utf8');
    assert.ok(!/file:\/\/|localhost:|127\.0\.0\.1|\/Users\/|\.env\b|youtube\.com|youtu\.be|api[_-]key\s*[:=]|Bearer\s+[\w-]+|PRIVATE KEY-----/i.test(text),'Check private reference in '+name);
  }
}
console.log('Web package verified',expected.length,'files,',(total/1048576).toFixed(1),'MiB');
