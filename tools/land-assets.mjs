// Only the game’s data and materials are distributable. Development
// experiments and reference media should stay out of all builds.
export const bin=['relief','cover','horizon','hollows','visitors','wardrobe','portal','rooms'];
export const images=['opening','sky','normal','soil','road','wood','rough','scree','bark','pasture','bays','laterite','rut','lioness','lion','cub','panther','rosettes','vinyl','graphite','hide','temple','giraffe','quagga','brindled','tawny','oats','portraits','portraits2'];
export const cutouts=['themeda','thorn','brush'];
export const assets=[...cutouts.map(k=>k+'.webp'),...bin.map(k=>k+'.bin'),...images.map(k=>k+'.jpg')];
