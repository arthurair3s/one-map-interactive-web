import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FOV_DEG, useMapCamera } from "./useMapCamera";

// Default viewport before `attach` is ever called (no ResizeObserver involved —
// jsdom doesn't provide one, and the effect that would create it bails out early
// while elementRef.current is still null, exactly as it does before a real <div> mounts).
const DEFAULT_VIEWPORT = { width: 1440, height: 900 };
const DEFAULT_HEIGHT = 400;
const MIN_HEIGHT = 90;

describe("useMapCamera", () => {
  it("worldPerPixel matches the FOV-derived projection at the default viewport", () => {
    const { result } = renderHook(() => useMapCamera({ x: 0, z: 0 }));

    const visibleWorldHeight = 2 * DEFAULT_HEIGHT * Math.tan((FOV_DEG * Math.PI) / 180 / 2);
    const expected = visibleWorldHeight / DEFAULT_VIEWPORT.height;

    expect(result.current.worldPerPixel(DEFAULT_HEIGHT)).toBeCloseTo(expected, 10);
  });

  it("zoomIn shrinks height by a fixed factor, zoomOut grows it back", () => {
    const { result } = renderHook(() => useMapCamera({ x: 0, z: 0 }));

    act(() => result.current.zoomIn());
    expect(result.current.target.height).toBeCloseTo(DEFAULT_HEIGHT * 0.85, 5);

    act(() => result.current.zoomOut());
    expect(result.current.target.height).toBeCloseTo(DEFAULT_HEIGHT, 5);
  });

  it("zoomIn never crosses MIN_HEIGHT, even from repeated calls", () => {
    const { result } = renderHook(() => useMapCamera({ x: 0, z: 0 }));

    for (let i = 0; i < 100; i++) {
      act(() => result.current.zoomIn());
    }

    expect(result.current.target.height).toBeGreaterThanOrEqual(MIN_HEIGHT);
  });

  it("lookAt moves x/z without touching height", () => {
    const { result } = renderHook(() => useMapCamera({ x: 0, z: 0 }));

    act(() => result.current.lookAt(120, -40));

    expect(result.current.target).toEqual({ x: 120, z: -40, height: DEFAULT_HEIGHT });
  });

  it("fitTo centres the target on the bounding box of the given points", () => {
    const { result } = renderHook(() => useMapCamera({ x: 0, z: 0 }));

    act(() =>
      result.current.fitTo([
        { x: -100, z: 0 },
        { x: 100, z: 200 },
      ]),
    );

    expect(result.current.target.x).toBeCloseTo(0, 5);
    expect(result.current.target.z).toBeCloseTo(100, 5);
  });

  it("fitTo does nothing for an empty point list", () => {
    const { result } = renderHook(() => useMapCamera({ x: 5, z: 5 }));

    act(() => result.current.fitTo([]));

    expect(result.current.target).toEqual({ x: 5, z: 5, height: DEFAULT_HEIGHT });
  });

  it("has no restored target and starts at the default on a fresh session", () => {
    const { result } = renderHook(() => useMapCamera({ x: 0, z: 0 }));

    expect(result.current.hasRestoredTarget).toBe(false);
    expect(result.current.target).toEqual({ x: 0, z: 0, height: DEFAULT_HEIGHT });
  });

  it("persists every target change to sessionStorage, and a later mount restores it", () => {
    const { result } = renderHook(() => useMapCamera({ x: 0, z: 0 }));

    act(() => result.current.lookAt(120, -40));
    act(() => result.current.zoomIn());

    const restored = renderHook(() => useMapCamera({ x: 0, z: 0 }));

    expect(restored.result.current.hasRestoredTarget).toBe(true);
    expect(restored.result.current.target).toEqual(result.current.target);
  });
});
