// Keep thumbnails available for the map and replay list without a network connection.
const images=import.meta.glob('./frames/*.jpg',{query:'?inline',import:'default',eager:true});
export const placeFrames=Object.fromEntries(
  Object.entries(images).map(([path,data])=>[path.split('/').pop().replace('.jpg',''),data])
);
