import * as T from 'three';
import {downwardTilt} from './wind.js';
import {rigging} from './burner.js';
import {flightLight} from './envelope-shadow.js';
import {makeBasket} from './basket.js';

import {companion,otherFlights} from './companions.js';

export function makeFlight(scene,height,sky,cast){
  const lights=flightLight(sky);
  const land=new T.Vector3();
  const basket=makeBasket(scene,cast),fire=rigging(basket);
  const a=companion([0x43291f,0x863721,0xf0ce94,0x493123,0xc38a4f,0xcc9153],8.4);
  const b=companion([0x874531,0x624634,0xe0a856,0xd6924b],1.1);
  scene.add(a,b);
  const fleet=[basket,a,b];
  basket.visible=a.visible=b.visible=false;
  let previous=0,travel=0;
  function update(time,level,yaw,pitch,camera,state,lens=0){
    for(const child of basket.children)if(!child.isCamera)child.visible=!state?.overlook;
    fire(state?.overlook?null:state);
    // Rising catches a faster current. Ease out over the far plain.
    if(time<previous)travel=previous=0;
    travel+=(time-previous)*(1.24+.039*level);
    previous=time;
    const d=state?.distance??travel;
    const ground=state?.site&&state.ground,bob=.19*Math.sin(time*.239);
    basket.rotation.set(.008*Math.sin(time*.84),0,.012*Math.sin(time*.69),'YXZ');
    if(ground){
      basket.position.set(ground.x,ground.y+level+bob,ground.z);
      basket.rotation.y=ground.angle;
    }else{
      const x=(state?.trim??0)+5.7*Math.sin(d/63);
      land.set(x,0,-d).applyMatrix4(scene.matrixWorld);
      const y=height(land.x,land.z)-scene.position.y;
      basket.position.set(x,level+y+bob,-d);
      basket.rotation.y=-.046*Math.sin(d/60)+.031*Math.sin(time*.064);
    }
    // One passenger at the forward rail. Looking diagonally along it
    // clears the centre of the frame and keeps the taut cable on the left.
    // The basket yaws beneath the observer without changing the wind track.
    const riding=state?.overlook?0:1;
    const localYaw=yaw-.466*riding;
    basket.rotation.y-=.466*riding;
    const view=pitch-downwardTilt(state)+.006*riding;
    // Sight over the padded rail in every direction, including diagonals
    // where the basket corners project farther than the front rim.
    const lean=T.MathUtils.smoothstep(-view,.36,1.13);
    const c=Math.cos(localYaw),s=Math.sin(localYaw);
    const rim=1/Math.max(Math.abs(s)/1.25,Math.abs(c)/.96);
    const reach=lean*(.84+(.21+rim-.84)*lens);
    const stance=riding*(1.-lean);
    camera.position.set(.032*Math.sin(time*.42)+s*reach+.129*stance,
      1.63+.19*lens+.18*lean-.133*stance,-c*reach-.429*stance);
    camera.rotation.set(Math.min(1.565,Math.max(-1.56,view)),-localYaw,0,'YXZ');
    otherFlights(a,b,state,basket.position,ground?-state.dir:0,time,level);
    lights.aloft.value=!state?.overlook;
    if(lights.aloft.value)for(let i=0;i<3;i++){
      const p=fleet[i].position,world=lights.envelopes.value[i];
      world.copy(p).applyMatrix4(scene.matrixWorld);
      if(i>0){
        const ground=height(world.x,world.z);
        // Other pilots follow their own contours. Ease up to clear
        // a ridge without ever sweeping through the crowns of trees.
        const gap=world.y-ground;
        const lift=Math.log1p(Math.exp(Math.min(85,(22-gap)*.197)))/.197;
        p.y+=lift;world.y+=lift;
      }
      world.y+=20.8;
    }
    basket.updateMatrixWorld();
  }
  return {basket,update,setVisible(visible){if(!visible){previous=travel=0;lights.aloft.value=false}basket.visible=a.visible=b.visible=visible}};
}
