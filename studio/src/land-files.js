import {bytes} from './inline-bytes.js';

// Count the actual bytes used to build the landscape. The web package
// supplies their size. A retry catches up without moving the bar backwards.
const layer=globalThis.document?.getElementById?.('load');
const total=Number(layer?.dataset?.reserveSize);
let seen=0,percent=0;
function received(n){
  if(!total||layer.hidden||layer.classList.contains('failed'))return;
  seen+=n;
  const value=Math.floor(100*seen/total);
  if(value<=percent)return;
  percent=value;
  const wait=document.getElementById('wait');
  wait.classList.toggle('receiving',value<100);
  wait.style.setProperty('--loaded',Math.min(100,value)+'%');
}

// Retry a broken connection once. Count time with no incoming bytes
// instead of imposing a deadline on a slow but progressing download.
export async function landFile(file,read){
  let counted=0;
  for(let attempt=0;attempt<2;attempt++){
    let size=0;
    const controller=new AbortController();
    let timer;
    const progress=()=>{
      clearTimeout(timer);
      timer=setTimeout(()=>controller.abort(),45000);
    };
    progress();
    try{
      const response=await fetch('./land/'+file,{signal:controller.signal,cache:attempt?'reload':'default'});
      if(!response.ok||!response.body)throw Error('Could not load '+file+' ('+response.status+')');
      const stream=response.body.pipeThrough(new TransformStream({
        transform(chunk,out){
          progress();
          size+=chunk.byteLength;
          if(size>counted){received(size-counted);counted=size}
          out.enqueue(chunk);
        }
      }),{signal:controller.signal});
      return await read(new Response(stream,{headers:{'Content-Type':response.headers.get('Content-Type')||'application/octet-stream'}}));
    }catch(error){
      controller.abort();
      if(attempt)throw error;
    }finally{clearTimeout(timer)}
    await new Promise(resolve=>setTimeout(resolve,600));
  }
}

export function unpackLand(name,format='arrayBuffer'){
  const read=res=>new Response(res.body.pipeThrough(new DecompressionStream('gzip')))[format]();
  const data=globalThis.__MARA_ASSETS__?.[name];
  return data?read(new Response(bytes(data))):landFile(name+'.bin',read);
}
