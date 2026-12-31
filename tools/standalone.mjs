// A second single-entry build lets the trip open directly from disk, offline.
import {bin,images,cutouts} from './land-assets.mjs';
import { build } from 'vite';
import {packCast} from './pack-cast.mjs';
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {output}=await build({
  root:'studio',configFile:false,base:'./',logLevel:'warn',
  build:{write:false,chunkSizeWarningLimit:750,modulePreload:false,assetsInlineLimit:file=>/\.(?:ttf|jpg)$/.test(file)}
});
const html=output.find(file=>file.fileName==='index.html').source;
const script=output.find(file=>file.type==='chunk' && file.isEntry).code;
const css=output.find(file=>file.fileName.endsWith('.css')).source;
const assets={};
for(const name of bin){
  const data=await readFile('studio/public/land/'+name+'.bin');
  assets[name]=(name==='visitors'?packCast(data):data).toString('base64');
}
for(const name of cutouts)assets[name+'.webp']='data:image/webp;base64,'+(await readFile('studio/public/land/'+name+'.webp')).toString('base64');
for(const name of images){
  if(name==='opening')continue;
  const data=await readFile('studio/public/land/'+name+'.jpg');
  assets[name+'.jpg']='data:image/jpeg;base64,'+data.toString('base64');
}
const license=(await Promise.all(['node_modules/three/LICENSE','studio/src/fonts/Andika-OFL.txt','studio/src/fonts/Newsreader-OFL.txt'].map(f=>readFile(f,'utf8')))).join('\n');
const poster=(await readFile('studio/public/land/opening.jpg')).toString('base64');
const result=html
  .replace(/<meta property="og:image"[^>]*>/g,'')
  .replace('src="./land/opening.jpg"','src="data:image/jpeg;base64,'+poster+'"')
  .replace(/<link rel="stylesheet"[^>]*>/,()=>'<style>'+css+'</style>')
  .replace(/<script type="module"[^>]*><\/script>/,()=>'<!--\n'+license+'\n-->\n<script type="module">\nglobalThis.__MARA_ASSETS__='+JSON.stringify(assets)+';\n'+script.replace(/<\/script/gi,'<\\/script')+'\n</script>');
assert(result.includes('__MARA_ASSETS__=')&&!result.includes('="./assets/'));
assert(!output.some(f=>/\.(?:ttf|jpg)$/.test(f.fileName)),'Offline fonts and photographs must be embedded');
const destination='Play Masai Mara.html';
await writeFile(destination,result);
// Older bookmarks and file-based browser saves can depend on the exact URL.
if(destination==='Play Masai Mara.html')await writeFile('Play Engine Off.html',result);
console.log('Wrote standalone safari, '+(Buffer.byteLength(result)/1048576).toFixed(1)+' MiB');
