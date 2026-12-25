// node Fieldwork/tests/river-view.mjs (from Engine Off)
// Exercise both real river populations, including the reverse view from
// a moving jeep. The renderer and travel code share the same query.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadRelief,places} from '../../studio/src/reserve.js';
import {weather} from '../../studio/src/conditions.js';
import {newSafari} from '../../studio/src/roam.js';
import {crossingView,crossingAction,riverLinesFor} from '../../studio/src/crossing-view.js';
import {lookBack,levelEyes,seatOffset,eyeForward,eyeHeight} from '../../studio/src/ride.js';

globalThis.__MARA_ASSETS__=Object.fromEntries(['hollows','relief','cover'].map(k=>
 [k,readFileSync('studio/public/land/'+k+'.bin').toString('base64')]));
await loadRelief();
let looks=0;
for(const drive of [false,true]){
  for(const width of [390/844,1224/966,16/9,21/9]){
    for(let d=-180;d<=180;d+=2){
      const angle=d*Math.PI/180;
      const right=Math.sin(angle),front=Math.cos(angle);
      for(const power of [0,1]){
        const p={x:seatOffset(right,power,drive)+power*right*.77,y:eyeHeight(power),z:-eyeForward(angle,power)};
        const before={...p};
        lookBack(p,angle,power,drive);
        const camera={position:p,rotation:{y:-angle,x:-1.19,z:0},fov:Math.min(82,56+Math.max(0,1.55-width)*25)};
        levelEyes(camera,.02,power,drive);
        if(power)assert.deepEqual(p,before,'Never move the calibrated binocular eye');
        else{
          if(Math.abs(d)>148)assert.ok(p.y>2&&p.z>.9,'Rear eye clears the front seats');
          const clearance=(p.x-(drive?.42:-.42))*right-(p.z-(drive?.14:.19))*front;
          assert.ok(clearance>=.167,'Collar in the frame at '+d+'°');
        }
        looks++;
      }
    }
  }
}
console.log(looks,'seat, lens, aspect and angle combinations passed');
weather.green=false;
const phases=new Set();
let events=0;
for(const id of ['wild0','wild8']){
  const stop=places.find(p=>p.id===id);
  for(const seed of [32,61,90,155,302,982]){
    const ctx=newSafari(stop,seed,2);
    ctx.hour=15;ctx.advance(0,0,0,true,2);
    const start=ctx.passage.next+2;
    const quiet=crossingView(ctx);
    assert.equal(quiet.phase,'quiet');
    assert.equal(crossingAction(quiet,0,0,false,1.3).kind,'wait');
    assert.equal(crossingAction(quiet,0,0,true,1.3),null);
    for(const age of [-14,-8,-1.4,1,8,23,53,71,82,95]){
      ctx.advance(0,0,0,true,start+age);
      const car=ctx.driver,view=crossingView(ctx);
      if(!view||!view.animal){
        assert.ok(![1,8,23].includes(age),'Missing real swimmers at '+id+' / '+seed);
        continue;
      }
      assert.ok(ctx.creatures.includes(view.animal)&&view.w.group===view.animal.group);
      assert.equal(crossingView(ctx),view);
      const action=crossingAction(view,view.aim.yaw,view.aim.pitch,false,1.26);
      assert.equal(action.kind,'watch');
      if(view.phase==='swim')assert.ok(view.animal.inRiver);
      const prompt=riverLinesFor({view,...action});
      assert.ok(prompt[1]&&!prompt.join('').includes('{bank}'));
      phases.add(view.phase);events++;
      if(age!==23)continue;
      const behind={...ctx,driver:{...car,angle:car.angle+Math.PI-view.aim.yaw},passage:{...ctx.passage,view:false}};
      const reversed=crossingView(behind);
      assert.ok(reversed.position.front<0);
      const look=crossingAction(reversed,0,0,false,.46);
      assert.equal(look.label,'Look back at the herd');
      assert.equal(riverLinesFor({view:reversed,...look})[0],'Where’s the herd?');
      assert.equal(crossingAction(reversed,0,0,true,1.26).label,'Stop for the herd');
      for(const patch of [{blockedView:()=>true},{conditions:{green:true}},{conditions:{afterDark:true}},{log:{id:'replay'}},{guidedNight:true},{skyWatch:true},{visit:{}}]){
        assert.equal(crossingView({...behind,...patch,passage:{...behind.passage}}),null);
      }
    }
  }
}
for(const stage of ['waiting','edge','swim','past'])assert.ok(phases.has(stage),stage);
console.log(events,'live samples',...phases,'passed');
