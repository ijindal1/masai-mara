import assert from 'node:assert/strict';
import {frameRate} from '../../studio/src/frame-rate.js';

const changes=[];
const quality=frameRate(level=>changes.push(level));
const run=(n,dt)=>{for(let i=0;i<n;i++)quality.frame(dt)};

for(let i=0;i<10;i++){
  run(1,.25);run(45,1/60);
}
assert.deepEqual(changes,[],'an occasional upload should not change resolution');
quality.restart();
run(900,1/30);
assert.deepEqual(changes,[1],'preserve 1x on a 30 Hz display');
run(4,.25);run(1,0);run(4,.25);
assert.deepEqual(changes,[1],'reset on returning to the tab');
run(1,.25);
assert.deepEqual(changes,[1,3],'even severely delayed frames count without resizing twice');
run(28,.05);
assert.deepEqual(changes,[1,3],'cap the number of steps');
run(5*60,1/60);
assert.equal(changes.at(-1),3,'short runs of good frames should not churn buffers');
run(4*60,1/60);
assert.equal(changes.at(-1),2,'recover after sustained smooth play');
const count=changes.length;
run(16,.05);run(20*60,1/60);
assert.deepEqual(changes.slice(count),[3],'back off after an unsuccessful recovery');
run(90*60,1/60);
assert.deepEqual(changes.slice(count),[3,2,1,0]);
quality.restart();
run(7,.081);
assert.equal(changes.at(-1),2);
console.log('Auto display responded to sustained pressure, preserved stable playback and recovered without cycling.');
