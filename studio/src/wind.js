import {clamp,places} from './reserve.js';
import {reaches} from './passage.js';

// Time above the Sekenani valley. Keep the sunlight in the basket
// continuous with the time a visitor takes back to the map.
export const valleyMinute=elapsed=>439+Math.min(elapsed,288)/24;
export const airRoutes=[
  ['air','Sekenani','The picnic tree','Drift over the arrival road as the shadows stretch across the valley.'],
  ['air-wild0','West','Mara River','Look down along the banks. The wildlife and river crossings run on the same clock as the ground drive.'],
  ['air-wild13','Triangle','Topi plains','Climb for a view over the western grassland, then descend to study the tracks.'],
  ['air-wild2','North','Musiara Marsh','Watch the colour change where the savanna meets the marsh and look for an elephant trail.'],
  ['air-wild8','South','Sand River','Catch the early light along the river near the Serengeti.']
];
// Keep the horizon in the upper third. The river observation camera
// looks more steeply down so the same bank stays in shot from the jeep.
export function downwardTilt(state){
  if(state?.overlook)return .419;
  const height=state?.level??24;
  if(state?.site){
    // Keep the near bank within a glance of the horizon as the pilot
    // changes altitude. The passenger can pan away at any point.
    const crossing=state.site.id==='wild0'||state.site.id==='wild8';
    return .115+(.132+(crossing?.096:.052))*clamp(height/21,0,1)
      +.092*clamp((height-25)/38,0,1);
  }
  return .054+.228*clamp(height/22,0,1)+.041*clamp((height-26)/30,0,1);
}

export function flightPath(id,level=24,launch=false){
  const site=places.find(q=>q.id===id),reach=reaches.find(r=>r.id===id);
  const marsh=id==='wild2';
  const dir=reach?Math.atan2(reach.dx,-reach.dz):marsh?1.611:1.20;
  const s=Math.sin(dir),c=Math.cos(dir);
  const ground={speed:0,x:0,z:0,y:0,angle:-dir};
  return {
    site,dir,ground,level:launch?.18:level,vs:0,age:0,elapsed:0,distance:0,trim:0,heat:0,fireAt:-5,next:9,
    update(dt,target,paused,play,ctx){
      this.age+=dt;
      const gap=target-this.level;
      const rise=gap>0;
      // Buoyancy changes smoothly. Burner pulses precede the climb. At
      // rest, the occasional pulse maintains altitude over the valley.
      const desired=clamp(gap*.87,-2.9,3.55);
      this.vs+=clamp(desired-this.vs,-1.52*dt,1.28*dt);
      this.level+=this.vs*dt;
      if(Math.abs(gap)<.015&&Math.abs(this.vs)<.03){this.level=target;this.vs=0}
      if((this.fireAt<0||rise&&gap>1.23||this.age>=this.next&&gap>-.4)&&this.age-this.fireAt>3.81){
        this.fireAt=this.age;this.next=this.age+15.63+Math.sin(this.age*3.13)*3;play?.();
      }
      const flameTime=this.age-this.fireAt;
      this.heat=clamp(flameTime*12,0,1)*clamp((1.83-flameTime)*2.6,0,1);
      if(!paused){
        this.elapsed+=dt;
        const wind=1.69+.039*this.level+.26*Math.sin(this.elapsed*.073);
        this.distance+=wind*dt;
        this.trim+=dt*(this.level-31)*.0088;
      }
      if(!ctx){
        if(this.distance>=445)this.landed=true;
        return;
      }
      // Start upwind of the marsh and drift along the open pool. Point
      // at the landform, leaving the wildlife on its own trajectories.
      const point=marsh&&ctx.marsh?ctx.marsh:reach??site;
      const lead=this.overlook?78:reach?110:marsh?89:78;
      const d=Math.min(1750,this.distance)-lead;
      const cross=this.trim+4.23*Math.sin(d*.016);
      const x=point.x+s*d+c*cross,z=point.z-c*d+s*cross;
      // Average the terrain under the flight. A riverbank or a bridge
      // must never make the basket jump up and down like a road vehicle.
      let y=0;
      for(const k of [-25,-13,0,13,25])y+=ctx.height(x+s*k,z-c*k)/5;
      const p=this.ground;
      if(!this.known){this.known=true;p.y=y}
      p.x=x;p.z=z;p.y+=clamp((y-p.y)*dt*1.26,-1.96*dt,1.96*dt);
      p.angle=-dir-.042*Math.sin(this.elapsed*.059);
      if(this.distance>=1750)this.landed=true;
    }
  };
}
