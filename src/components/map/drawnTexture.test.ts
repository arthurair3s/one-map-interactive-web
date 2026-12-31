import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { drawnTexture } from "./drawnTexture";
import { drawMist, MIST_SIDE } from "./sea/drawMist";

class FakeWorker {
  static all: FakeWorker[] = [];
  onmessage: ((event: { data: Uint8Array }) => void) | null = null;
  onerror: (() => void) | null = null;
  onmessageerror: (() => void) | null = null;
  postMessage = vi.fn();
  terminate = vi.fn();
  constructor() {
    FakeWorker.all.push(this);
  }
}

const MEANWHILE: [number, number, number, number] = [0, 120, 0, 255];
const expectPicture = (texture: THREE.DataTexture) => {
  expect(texture.image).toMatchObject({ width: MIST_SIDE, height: MIST_SIDE });
  expect(texture.image.data).toEqual(drawMist());
};

describe("drawnTexture", () => {
  beforeEach(() => {
    FakeWorker.all = [];
    vi.stubGlobal("Worker", FakeWorker);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("is one pixel until the worker answers, and then the same texture becomes the picture", () => {
    const texture = drawnTexture("mist", MEANWHILE);
    const [worker] = FakeWorker.all;
    expect(worker.postMessage).toHaveBeenCalledExactlyOnceWith("mist");
    expect(texture.image).toMatchObject({ width: 1, height: 1 });
    expect([...texture.image.data!]).toEqual(MEANWHILE);

    // Freed while it's still the single pixel: the new size needs new room on the graphics card.
    const freed = vi.fn(() => expect(texture.image.width).toBe(1));
    texture.addEventListener("dispose", freed);
    const { version } = texture;
    worker.onmessage!({ data: drawMist() });

    expect(freed).toHaveBeenCalledTimes(1);
    expect(texture.version).toBeGreaterThan(version);
    expectPicture(texture);
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter);
    expect(texture.magFilter).toBe(THREE.LinearFilter);
    expect(texture.generateMipmaps).toBe(true);
    expect(worker.terminate).toHaveBeenCalledTimes(1);
    expect(FakeWorker.all).toHaveLength(1);
  });

  it.each(["onerror", "onmessageerror"] as const)("draws it here if the worker fails (%s)", (failure) => {
    const texture = drawnTexture("mist", MEANWHILE);
    const [worker] = FakeWorker.all;
    worker[failure]!();

    expectPicture(texture);
    expect(worker.terminate).toHaveBeenCalledTimes(1);
  });

  it("draws it here, at once, where workers can't be created", () => {
    vi.stubGlobal("Worker", class { constructor() { throw new Error("blocked"); } });
    expectPicture(drawnTexture("mist", MEANWHILE));

    vi.stubGlobal("Worker", undefined);
    expectPicture(drawnTexture("mist", MEANWHILE));
  });
});
