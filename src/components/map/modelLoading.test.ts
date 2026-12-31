import { describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { FOV_DEG, useMapCamera } from "@/hooks/useMapCamera";
import { CAMERA_DISTANCE } from "./IsometricCamera";
import spots from "./labelSpots.json";
import { createModelLoading, detailPixels, needsDetail, waveOf, type ModelPlace, type View } from "./modelLoading";

/** A height from which 1 unit is 1 pixel, in the middle of the screen. */
const SCREEN = { width: 1000, height: 800 };
const HEIGHT = SCREEN.height / (2 * Math.tan((FOV_DEG * Math.PI) / 360) * CAMERA_DISTANCE);
const VIEW: View = { target: { x: 0, z: 0, height: HEIGHT }, ...SCREEN };

/** A place `width` units wide around a point, and hardly any taller than a line. */
const wide = (width: number, x = 0, z = 0, y = 0): ModelPlace => ({
  path: `/models/${width}-${x}-${z}.glb`,
  known: true,
  spot: { x, y, z, box: [-width / 2, width / 2, -1, 1] },
});
const hidden = (place: ModelPlace) => ({ ...place, known: false });

describe("needsDetail", () => {
  it("starts at 150 pixels, on the longer side", () => {
    expect(needsDetail(wide(151), VIEW)).toBe(true);
    expect(needsDetail(wide(149), VIEW)).toBe(false);
    expect(needsDetail({ ...wide(10), spot: { x: 0, y: 0, z: 0, box: [-5, 5, -76, 76] } }, VIEW)).toBe(true);
  });

  it("asks for less on a low screen, like a phone lying down", () => {
    expect([1400, 844, 750].map(detailPixels)).toEqual([150, 150, 150]);
    expect(detailPixels(340)).toBeCloseTo(68);

    const lying: View = { target: { x: 0, z: 0, height: (HEIGHT * 340) / SCREEN.height }, width: 844, height: 340 };
    expect(needsDetail(wide(69), lying)).toBe(true);
    expect(needsDetail(wide(67), lying)).toBe(false);
  });

  it.each([[844, 340], [667, 320], [390, 844], [320, 568], [1920, 950]])("is there for every place the camera flies to, on a %i x %i screen", (width, height) => {
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    const { result } = renderHook(() => useMapCamera({ x: 0, z: 0 }));
    const screen = document.createElement("div");
    Object.defineProperties(screen, { clientWidth: { value: width }, clientHeight: { value: height } });
    act(() => result.current.attach(screen));

    const without = Object.entries(spots).filter(([, { box }]) => {
      const spot = { x: 0, y: 0, z: 0, box: box as [number, number, number, number] };
      act(() => result.current.flyTo(spot, spot.box));
      return !needsDetail({ path: "", known: true, spot }, { target: result.current.headingRef.current.target, width, height });
    });
    vi.unstubAllGlobals();
    expect(without.map(([slug]) => slug)).toEqual([]);
  });

  it("goes by the size on screen: closer to the camera, a smaller place is enough", () => {
    const closer = { ...VIEW, target: { ...VIEW.target, height: HEIGHT / 2 } };
    expect(needsDetail(wide(80), VIEW)).toBe(false);
    expect(needsDetail(wide(80), closer)).toBe(true);
    // Up in the sky is closer too, and south is closer than north.
    expect(needsDetail(wide(140, 0, 0, 220), VIEW)).toBe(true);
    expect(needsDetail(wide(151, 0, -300), VIEW)).toBe(false);
    expect(needsDetail(wide(140, 0, 300), VIEW)).toBe(true);
  });

  it("never asks for a place under clouds, however close", () => {
    expect(needsDetail(hidden(wide(900)), VIEW)).toBe(false);
  });

  it("counts places up to a quarter of a screen outside of it", () => {
    // The screen ends at 500, and the margin at 750.
    expect(needsDetail(wide(200, 840), VIEW)).toBe(true);
    expect(needsDetail(wide(200, 860), VIEW)).toBe(false);
    expect(needsDetail(wide(200, -860), VIEW)).toBe(false);
  });

  it("knows a large land from its shore, with its center behind the camera", () => {
    const land: ModelPlace = { ...wide(1), spot: { x: 0, y: 0, z: 2000, box: [-400, 400, -1700, 1700] } };
    expect(needsDetail(land, { ...VIEW, target: { x: 0, z: 0, height: 90 } })).toBe(true);
  });

  it("leaves out what's behind the camera", () => {
    expect(needsDetail(wide(900, 0, 5000), VIEW)).toBe(false);
  });

  it("doesn't decide for the edges of the map, which have no outline", () => {
    expect(needsDetail({ path: "/models/red-line.glb", known: true, spot: null }, VIEW)).toBe(false);
  });
});

describe("waveOf", () => {
  const edge: ModelPlace = { path: "/models/red-line.glb", known: true, spot: null };

  it("puts what the reader sees first: known places, wherever they are, and the edges", () => {
    expect(waveOf(wide(20), null)).toBe(1);
    expect(waveOf(wide(20, 9000), null)).toBe(1);
    expect(waveOf(edge, null)).toBe(1);
  });

  it("leaves what's under clouds, and the scenery, for later", () => {
    expect(waveOf(hidden(wide(20)), null)).toBe(2);
    expect(waveOf({ ...wide(20), backdrop: true }, null)).toBe(2);
  });

  it("leaves what's off the screen for later when the map opens where the reader left it", () => {
    expect(waveOf(wide(20), VIEW)).toBe(1);
    expect(waveOf(wide(20, 505), VIEW)).toBe(1);
    expect(waveOf(wide(20, 515), VIEW)).toBe(2);
    expect(waveOf(hidden(wide(20)), VIEW)).toBe(2);
    expect(waveOf(edge, VIEW)).toBe(1);
  });
});

describe("createModelLoading", () => {
  const [near, far] = [wide(20), wide(30)];
  const secret = hidden(wide(40));

  it("holds everything until it knows what's on the map", () => {
    const loading = createModelLoading();
    expect(loading.stageOf(near.path)).toBe("waiting");
    expect(loading.isWave1Settled()).toBe(false);
    expect(loading.isAllSettled()).toBe(false);
  });

  it("starts the second wave when all of the first is settled, and not before", () => {
    const loading = createModelLoading();
    loading.plan([near, far, secret], null);
    expect([near, far, secret].map(({ path }) => loading.stageOf(path))).toEqual(["basic", "basic", "waiting"]);

    loading.settle(near.path);
    expect(loading.stageOf(secret.path)).toBe("waiting");
    loading.settle(far.path);
    expect(loading.isWave1Settled()).toBe(true);
    expect(loading.stageOf(secret.path)).toBe("basic");
    expect(loading.isAllSettled()).toBe(false);

    loading.settle(secret.path);
    expect(loading.isAllSettled()).toBe(true);
  });

  it("doesn't wait for anyone when there's nothing in the first wave", () => {
    const loading = createModelLoading();
    loading.plan([secret], null);
    expect(loading.stageOf(secret.path)).toBe("basic");
  });

  it("lets an island in at once when the reader gets to know it, even off the screen", () => {
    const loading = createModelLoading();
    const away = wide(40, 9000);
    loading.plan([near, hidden(away)], VIEW);
    expect(loading.stageOf(away.path)).toBe("waiting");

    loading.plan([near, away], VIEW);
    expect(loading.stageOf(away.path)).toBe("basic");
    // Going back in the story doesn't take it away.
    loading.plan([near, hidden(away)], VIEW);
    expect(loading.stageOf(away.path)).toBe("basic");
  });

  it("doesn't close the second wave again for an island revealed later", () => {
    const loading = createModelLoading();
    loading.plan([near, secret], null);
    loading.settle(near.path);
    loading.plan([near, { ...secret, known: true }], null);
    expect(loading.isWave1Settled()).toBe(true);
  });

  it("doesn't wait for a place that left the map", () => {
    const loading = createModelLoading();
    loading.plan([near, far], null);
    loading.settle(near.path);
    loading.plan([near], null);
    expect(loading.isWave1Settled()).toBe(true);
  });

  it("never takes back a detailed version that was asked for", () => {
    const loading = createModelLoading();
    loading.plan([near, far], null);
    loading.ask([near.path]);
    loading.ask([far.path]);
    loading.ask([]);
    loading.plan([hidden(near), far], null);
    loading.settle(near.path);
    expect(loading.stageOf(near.path)).toBe("detailed");
  });

  it("says nothing when nothing new is asked for", () => {
    const loading = createModelLoading();
    const listener = vi.fn();
    loading.plan([near], null);
    loading.ask([near.path]);
    const stop = loading.subscribe(listener);
    loading.ask([near.path]);
    expect(listener).not.toHaveBeenCalled();

    loading.ask([far.path]);
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    loading.settle(near.path);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
