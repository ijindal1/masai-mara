// Metres in Sarova's local frame. Each volume has a border so shading
// returns to the open-air solution before the mesh leaves its room.
export const cells=[144,64,144];
export const rooms=[
  {name:'Arrival lodge',lo:[-12.744,-.32,-25],step:.177,
    lights:[[-1.05,2.48,-5.75,9],[.18,2.73,-9.98,10],[1.79,2.26,-13.56,8],[2.45,2.1,-12.02,3],[0,3.1,-17.27,5]]},
  {name:'Isokon terrace',lo:[-41.552,-.5,-72.6],step:.216,
    lights:[[-29,2.7,-62,12],[-22.5,2.7,-62,12],[-27,2.52,-66,8]]},
  {name:'Tent 17',lo:[30.44,-.34,-96.3],step:.105,
    lights:[[37.37,2.13,-92.98,7],[41.14,2.30,-92.35,7],[35.68,.93,-83.734,4],[40.32,.93,-83.734,4]]}
];
