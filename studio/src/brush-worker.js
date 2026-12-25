import {height,along,nearest,CAMP} from './route.js';
import {installCover} from './worldcover.js';
import {routePlants} from './flora.js';
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope)self.onmessage=({data})=>{
  installCover(data);
  const plants=routePlants({height,along,nearest,length:CAMP});
  const buffers=[];
  for(const {wood,leaves,blades} of plants){
    for(const part of [wood,leaves,blades]){
      if(!part)continue;
      for(const attr of Object.values(part))if(ArrayBuffer.isView(attr))buffers.push(attr.buffer);
    }
  }
  self.postMessage(plants,buffers);
};
export default null;
