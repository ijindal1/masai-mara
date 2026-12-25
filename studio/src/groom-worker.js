import {cut} from './groom.js';

self.onmessage=e=>{
  const groom=cut(e.data);
  self.postMessage(groom,Object.values(groom).map(a=>a.buffer));
};
