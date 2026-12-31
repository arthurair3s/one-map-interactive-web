import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CameraHeading } from "@/hooks/useMapCamera";
import type { WikiMapItem } from "@/types/wiki";

// Stands in for the canvas: the test draws each frame.
const canvas = vi.hoisted(() => ({ size: { width: 1000, height: 800 }, frame: (() => {}) as (state: unknown) => void }));
vi.mock("@react-three/fiber", () => ({
  useThree: (pick: (state: unknown) => unknown) => pick({ get: () => canvas }),
  useFrame: (callback: (state: unknown) => void) => void (canvas.frame = callback),
}));
vi.mock("@react-three/drei", () => ({ useGLTF: { setDecoderPath() {} }, Line: () => null }));
vi.mock("./scenery", () => ({ SCENERY: [] }));

const island = (slug: string, x: number, firstAppearanceGlobalOrder: number) =>
  ({ id: x, slug, modelUrl: `/models/${slug}.glb`, scale: 1, coordinates: { x, y: 0, z: 0 }, firstAppearanceGlobalOrder }) as WikiMapItem;
/** Sixty units wide each, with no outline of their own (roundIslandSpot). */
const ISLANDS = [island("here", 0, 1), island("there", 5000, 1), island("secret", 40, 9)];
const EDGES = ["/models/red-line.glb", "/models/reverse-mountain.glb", "/models/red-line-east.glb"];

const from = (x: number, height: number, flying = false): CameraHeading => ({ target: { x, z: 0, height }, flying });
const [AFAR, CLOSE] = [4000, 150];

describe("DetailWatcher", () => {
  let modelLoading: typeof import("./modelLoading").modelLoading;
  const headingRef = { current: from(0, AFAR) };
  const stage = (slug: string) => modelLoading.stageOf(`/models/${slug}.glb`);
  const frame = (after = 0) => {
    vi.advanceTimersByTime(after);
    canvas.frame(canvas);
  };
  const settleFirstWave = () => ["/models/here.glb", "/models/there.glb", ...EDGES].forEach((path) => modelLoading.settle(path));

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.resetModules();
    const { DetailWatcher } = await import("./DetailWatcher");
    ({ modelLoading } = await import("./modelLoading"));
    headingRef.current = from(0, AFAR);
    render(<DetailWatcher islands={ISLANDS} terrains={[]} knownTerrains={[]} arcOrder={1} headingRef={headingRef} hasRestoredTarget={false} />);
  });
  afterEach(() => vi.useRealTimers());

  it("waits for the first wave, and for the map to be still", () => {
    headingRef.current = from(0, CLOSE);
    frame();
    frame(1000);
    expect(stage("here")).toBe("basic");

    settleFirstWave();
    frame();
    expect(stage("here")).toBe("detailed");
    expect(stage("there")).toBe("basic");
    expect(stage("secret")).toBe("basic");
  });

  it("asks for nothing on a drag, however long, until it stops for a moment", () => {
    settleFirstWave();
    frame(1000);
    for (let i = 0; i < 40; i++) {
      headingRef.current = from(i, CLOSE);
      frame(16);
    }
    frame(150);
    expect(stage("here")).toBe("basic");
    frame(60);
    expect(stage("here")).toBe("detailed");
  });

  it("asks for the destination as soon as a flight starts, even during the first wave", () => {
    frame(1000);
    headingRef.current = from(5000, CLOSE, true);
    frame();
    expect(stage("there")).toBe("detailed");
    expect(stage("here")).toBe("basic");
  });

  it("leaves the edges of the map for after the second wave", () => {
    settleFirstWave();
    frame(1000);
    expect(EDGES.map((path) => modelLoading.stageOf(path))).toEqual(["basic", "basic", "basic"]);

    modelLoading.settle("/models/secret.glb");
    frame(250);
    expect(EDGES.map((path) => modelLoading.stageOf(path))).toEqual(["detailed", "detailed", "detailed"]);
    expect(stage("secret")).toBe("basic");
  });
});
