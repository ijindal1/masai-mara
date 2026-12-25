import {surfaceTiles} from './road-surface.js';
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope)self.onmessage=()=>{
  const tiles=surfaceTiles();
  const buffers=[];
  for(const t of tiles){
    for(const key of ['position','uv','normal','route','full','far'])if(t[key])buffers.push(t[key].buffer);
  }
  self.postMessage(tiles,buffers);
};
// Node terrain checks import the same source without the bundler.
export default null;
