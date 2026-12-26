import * as THREE from "three";

/** Rescales a model to a given footprint, centers it on x/z and rests it on y=0 — for
 *  showing one model on its own, whatever size or offset it was authored with. */
export function fitModel(model: THREE.Object3D, targetDiameter: number) {
  const size = new THREE.Vector3();
  new THREE.Box3().setFromObject(model).getSize(size);
  model.scale.multiplyScalar(targetDiameter / Math.max(size.x, size.z, 0.001));

  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= box.min.y;

  return model;
}
