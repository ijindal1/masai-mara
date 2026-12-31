// Watch through the same damped camera as the game, then seek directly
// back to the encounter. Check the runners at the edges of both screens.
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {PerspectiveCamera,Vector3} from 'three';
import {loadRelief} from '../../studio/src/reserve.js';
import {weather} from '../../studio/src/conditions.js';
import {newSafari} from '../../studio/src/roam.js';
import {planting} from '../../studio/src/standing-cover.js';
import {wrap} from '../../studio/src/wheel.js';
import {getReport,startReport,reportFrame,moveToFrame,advanceReport} from '../../studio/src/radio.js';

globalThis.__MARA_ASSETS__=Object.fromEntries(['hollows','relief','cover'].map(k=>
  [k,readFileSync('studio/public/land/'+k+'.bin').toString('base64')]));
await loadRelief();
const dt=1/18,blend=(a,b,rate)=>a+(b-a)*(1-Math.exp(-rate*dt));
for(const id of ['hunt','stand']){
  const entry=getReport(id),stand=id==='stand',mark=stand?10:7;
  Object.assign(weather,{green:entry.green,rain:!!entry.rain,night:false});
  const ctx=newSafari({...entry,id:'view'},entry.seed,entry.start);
  startReport(ctx,entry,{});
  planting(ctx);
  const views=[16/9,390/844,844/390].map(aspect=>({
    aspect,camera:new PerspectiveCamera(56+Math.max(0,1.55-aspect)*25,aspect,.056,15400)
  }));
  for(let frame=0;frame<=Math.ceil(entry.length/dt);frame++){
    if(frame)advanceReport(ctx,dt,()=>{});
    const t=ctx.log.sec;
    const actors=entry.actors.map(key=>ctx.creatures.find(a=>a.id===key));
    const together=stand?t>=5.6&&t<=12.1:t>=4.85&&t<=8.6;
    for(const view of views){
      const {aspect,camera}=view;
      const shot=reportFrame(ctx,aspect);
      if(frame===mark/dt)view.mark=shot;
      // Hold the lens through the moment the zebra overlaps the lioness.
      if(!stand&&t>=6.5&&t<=8.06){
        assert(Math.abs(Math.log(shot.zoom/view.rawZoom))<.012,'Zoom surged during pass at '+t);
      }
      view.rawZoom=shot.zoom;
      const previous=view.last??shot;
      const delta=wrap(shot.yaw-previous.yaw);
      assert(Math.abs(delta)<.126,id+' camera jumped at '+t);
      const yaw=previous.yaw+blend(0,delta,17);
      const pitch=blend(previous.pitch,shot.pitch,17);
      const zoom=blend(previous.zoom,shot.zoom,3.7);
      view.last={yaw,pitch,zoom};
      camera.position.copy(shot.eye);
      camera.rotation.set(pitch,ctx.driver.angle-yaw,0,'YXZ');
      camera.zoom=zoom;camera.updateProjectionMatrix();camera.updateMatrixWorld();
      for(const [i,a] of actors.entries()){
        const solo=stand&&t<5.6?1:0;
        if(!together&&i!==solo)continue;
        const y=ctx.height(a.x,a.z)+(i?.82:.63);
        for(const k of [-.73,0,1.04]){
          const p=new Vector3(a.x+Math.cos(a.angle)*k,y,a.z-Math.sin(a.angle)*k).project(camera);
          assert(Math.abs(p.x)<.96&&Math.abs(p.y)<.7&&p.z<1,id+' lost '+a.id+' at '+t);
        }
        if(!i&&t>entry.length-1){
          const up=new Vector3(a.x,y+.5,a.z).project(camera);
          const low=new Vector3(a.x,y-.5,a.z).project(camera);
          assert((up.y-low.y)/2>.19*Math.min(1,aspect/.8),'Lioness too distant at the close');
        }
      }
    }
  }
  assert(ctx.log.done);
  moveToFrame(ctx,mark);
  for(const {aspect,mark:shot} of views){
    const back=reportFrame(ctx,aspect);
    for(const prop of ['pitch','yaw','zoom'])assert(Math.abs(shot[prop]-back[prop])<1e-6);
    assert.deepEqual(shot.eye,back.eye);
  }
}
console.log('Both lioness encounters kept in frame on desktop and both phone orientations.');
