import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { fitModel } from "./fitModel";

function boundsOf(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object);
}

describe("fitModel", () => {
  it("scales the widest side to the target, centers it and rests it on y=0", () => {
    const model = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(20, 6, 10));
    mesh.position.set(7, 1, -4);
    model.add(mesh);

    const box = boundsOf(fitModel(model, 60));
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    expect(size.x).toBeCloseTo(60);
    expect(size.z).toBeCloseTo(30);
    expect(center.x).toBeCloseTo(0);
    expect(center.z).toBeCloseTo(0);
    expect(box.min.y).toBeCloseTo(0);
  });

  it("sizes a tall, narrow model by its height, so the top still fits", () => {
    const size = boundsOf(fitModel(new THREE.Mesh(new THREE.BoxGeometry(10, 30, 10)), 60)).getSize(new THREE.Vector3());

    expect(size.y).toBeLessThan(60 * 0.75);
    expect(size.x).toBeCloseTo(size.y / 3);
  });
});
