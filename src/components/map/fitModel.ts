import * as THREE from "three";

/** The preview frame is wider than tall: this much of the target width is what fits upright. */
const MAX_HEIGHT = 0.74;

/** Rescales a model to a given footprint, centers it on x/z and rests it on y=0 — for
 *  showing one model on its own, whatever size or offset it was authored with. A tall,
 *  narrow one is sized by its height instead, so its top isn't cropped. */
export function fitModel(model: THREE.Object3D, targetDiameter: number) {
  const size = new THREE.Vector3();
  new THREE.Box3().setFromObject(model).getSize(size);
  model.scale.multiplyScalar(targetDiameter / Math.max(size.x, size.z, size.y / MAX_HEIGHT, 0.001));

  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= box.min.y;

  return model;
}
