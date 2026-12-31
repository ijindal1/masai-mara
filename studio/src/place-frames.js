// Web visitors fetch only the pictures they open. The standalone
// build embeds all the pictures for offline trips.
const images=import.meta.glob('./frames/*.jpg',{query:'?url',import:'default',eager:true});
export const placeFrames=Object.fromEntries(
  Object.entries(images).map(([path,data])=>[path.split('/').pop().replace('.jpg',''),data])
);
