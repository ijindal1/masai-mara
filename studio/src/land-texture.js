import * as T from 'three';
import {bytes} from './inline-bytes.js';

// Decode large landscape maps while the reserve and people are being
// prepared. ImageBitmap has its own unpack orientation and alpha options.
export async function landscapeMap(file,premultiply=false,reducedWidth=0){
  const encoded=file.startsWith('data:')?file:globalThis.__MARA_ASSETS__?.[file];
  const url=encoded||'./land/'+file;
  if(typeof createImageBitmap==='function'){
    try{
      const blob=encoded?new Blob([bytes(encoded.slice(encoded.indexOf(',')+1))],{type:encoded.slice(5,encoded.indexOf(';'))}):
        await (await fetch(url)).blob();
      const bitmap=await createImageBitmap(blob,{
        colorSpaceConversion:'none',imageOrientation:'flipY',premultiplyAlpha:premultiply?'premultiply':'none',
        ...(reducedWidth?{resizeWidth:reducedWidth,resizeHeight:Math.round(reducedWidth*9/32),resizeQuality:'high'}:{})
      });
      const map=new T.Texture(bitmap);map.needsUpdate=true;
      return map;
    }catch{/* Fall back to the browser's conventional image loader. */}
  }
  const map=await new T.TextureLoader().loadAsync(url);
  if(reducedWidth){
    const tile=document.createElement('canvas');
    tile.width=reducedWidth;tile.height=Math.round(tile.width*9/32);
    tile.getContext('2d').drawImage(map.image,0,0,tile.width,tile.height);
    map.image=tile;map.needsUpdate=true;
  }
  map.premultiplyAlpha=premultiply;
  return map;
}
