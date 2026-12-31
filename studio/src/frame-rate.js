// The browser may pause the clock or run at 30 Hz. Keep single slow
// uploads out of the decision, but count even a run of 250 ms frames.
export function frameRate(change){
  let frames,elapsed,late,slow,pressure,steady,lag,critical;
  let level=0,cooldown=0;
  function clear(){
    frames=elapsed=late=slow=pressure=0;
  }
  function reset(){
    clear();steady=lag=critical=0;
  }
  reset();
  function set(next){
    reset();
    if(level===next)return;
    // Wait before trying to increase detail again. A step up that the
    // device can't sustain shouldn't cause repeated resizing mid-shot.
    cooldown=level<next?Math.max(cooldown,8):30;
    level=next;
    change(next);
  }
  function lower(){
    set(Math.min(3,Math.max(2,level+1)));
  }
  function frame(dt){
    if(!(dt>0)){reset();return}
    const time=Math.min(.125,dt);
    cooldown=Math.max(0,cooldown-time);
    frames++;elapsed+=time;
    if(dt>.028)late++;
    if(dt>.038)slow++;
    // React within a handful of frames when motion is really dragging.
    // On a badly overloaded device go straight to the lightest buffers.
    // Allocating two successive sizes would block on the same busy GPU.
    critical=dt>.085?critical+1:0;
    if(critical>=5){set(3);return}
    lag=dt>.041?lag+Math.min(2,dt/.045):Math.max(0,lag-2);
    if(lag>=10||
       (frames>=12&&elapsed/frames>.041&&slow*3>=frames)){
      lower();return;
    }
    if(frames<24)return;
    const mean=elapsed/frames;
    // First shed excess pixels on high-density screens. A stable 30 Hz
    // display still keeps a full CSS pixel of resolution.
    pressure=mean>.021&&late>=4?pressure+1:0;
    if(!level&&pressure>1){set(1);return}
    // A long, steady stretch earns one step back. Require headroom to
    // supersample again. Throttled 30 Hz devices can return to 1x.
    if(level&&mean<(level>1?.0344:.0185)&&slow<=1)steady+=elapsed;
    else steady=0;
    if(steady>=7&&!cooldown){set(level-1);return}
    frames=elapsed=late=slow=0;
  }
  return {frame,lower,restart(){level=cooldown=0;reset()}};
}
