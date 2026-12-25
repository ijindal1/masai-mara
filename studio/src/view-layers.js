// Layer 0 is the common scene, including vehicles, animals, vegetation,
// buildings, lights and the sky. Layer 1 resolves only in the large view.
// Layer 2 is below the grazing angles reflected by the bonnet, but visible
// through the mirrors and in water. Every scene uses the same convention.
// Layer 3 contains the visitor's full face for the cabin mirror. The
// first-person view uses the same skeleton, with just the hands visible
// beyond the sleeves, so the near plane never passes through the head.
export const fineLayer=1,landLayer=2,reflectionLayer=3;
export function landscapeView(camera){
  camera.layers.enable(landLayer);
  return camera;
}
export function passengerView(camera){
  camera.layers.enable(fineLayer);
  return landscapeView(camera);
}
