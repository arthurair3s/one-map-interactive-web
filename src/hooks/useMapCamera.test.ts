import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
    expect(result.current.headingRef.current.target.height).toBeCloseTo(DEFAULT_HEIGHT * 0.85, 5);

    act(() => result.current.zoomOut());
    expect(result.current.headingRef.current.target.height).toBeCloseTo(DEFAULT_HEIGHT, 5);
  });

  it("zoomIn never crosses MIN_HEIGHT, even from repeated calls", () => {
    const { result } = renderHook(() => useMapCamera({ x: 0, z: 0 }));

    for (let i = 0; i < 100; i++) {
      act(() => result.current.zoomIn());
    }

    expect(result.current.headingRef.current.target.height).toBeGreaterThanOrEqual(MIN_HEIGHT);
  });

  // 40 wide and 30 tall as the camera sees it, and 5 above its own position.
  const PLACE = { x: 120, z: -40 };
  const BOX: [number, number, number, number] = [-20, 20, -20, 10];

  it("flyTo stops with the whole place in the middle of the screen, and room around it", () => {
    const { result } = renderHook(() => useMapCamera({ x: 0, z: 0 }));

    act(() => result.current.flyTo(PLACE, BOX));

    expect(result.current.headingRef.current.flying).toBe(true);
    const { x, z, height } = result.current.headingRef.current.target;
    expect(x).toBeCloseTo(120, 5);
    expect(z).toBeCloseTo(-40 - 5 / 0.8, 5);
    const visible = 2 * Math.tan((FOV_DEG * Math.PI) / 180 / 2) * height * 1.25;
    expect(30 / visible).toBeGreaterThan(0.15);
    expect(30 / visible).toBeLessThan(0.35);
  });

  it("flyTo an island in the sky goes up with it, and aims lower, so it ends in the middle too", () => {
    const { result } = renderHook(() => useMapCamera({ x: 0, z: 0 }));
    const target = () => result.current.headingRef.current.target;

    act(() => result.current.flyTo(PLACE, BOX));
    const onSea = target();
    act(() => result.current.flyTo({ ...PLACE, y: 220 }, BOX));

    expect(target().height).toBeCloseTo(onSea.height + 220, 5);
    expect(target().z).toBeCloseTo(onSea.z - 220 * 0.75, 5);
  });

  it("flyTo goes closer to a small place than to a big one, but never past MIN_HEIGHT", () => {
    const { result } = renderHook(() => useMapCamera({ x: 0, z: 0 }));

    act(() => result.current.flyTo(PLACE, [-100, 100, -60, 60]));
    const big = result.current.headingRef.current.target.height;
    act(() => result.current.flyTo(PLACE, [-2, 2, -2, 2]));

    expect(big).toBeGreaterThan(MIN_HEIGHT);
    expect(result.current.headingRef.current.target.height).toBe(MIN_HEIGHT);
  });

  it("taking hold of the map mid-flight stops it where it is, not at the end of the trip", () => {
    const { result } = renderHook(() => useMapCamera({ x: 0, z: 0 }));

    act(() => result.current.flyTo(PLACE, BOX));
    act(() => {
      result.current.seenRef.current = { x: 30, z: -10, height: 300 };
      result.current.zoomIn();
    });

    expect(result.current.headingRef.current.flying).toBe(false);
    expect(result.current.headingRef.current.target).toEqual({ x: 30, z: -10, height: 300 * 0.85 });
  });

  it("moving the map renders nothing", () => {
    let renders = 0;
    const { result } = renderHook(() => {
      renders++;
      return useMapCamera({ x: 0, z: 0 });
    });
    const before = renders;
    const at = (clientX: number, clientY: number) => ({ clientX, clientY, target: document.body }) as unknown as React.MouseEvent;

    act(() => {
      result.current.handlers.onMouseDown(at(0, 0));
      for (let i = 1; i <= 50; i++) result.current.handlers.onMouseMove(at(i, i));
      result.current.handlers.onMouseUp();
      result.current.zoomIn();
      result.current.flyTo(PLACE, BOX);
    });

    expect(renders).toBe(before);
  });

  it("a drag moves the map by what's under the cursor, and is saved when it ends", () => {
    const { result } = renderHook(() => useMapCamera({ x: 0, z: 0 }));
    const at = (clientX: number, clientY: number) => ({ clientX, clientY, target: document.body }) as unknown as React.MouseEvent;
    const unit = result.current.worldPerPixel(DEFAULT_HEIGHT);

    result.current.handlers.onMouseDown(at(100, 100));
    result.current.handlers.onMouseMove(at(110, 80));
    result.current.handlers.onMouseUp();
    result.current.handlers.onMouseMove(at(500, 500));

    const { target } = result.current.headingRef.current;
    expect(target.x).toBeCloseTo(-10 * unit, 5);
    expect(target.z).toBeCloseTo(20 * unit, 5);
    expect(JSON.parse(sessionStorage.getItem("one-map:camera")!)).toEqual(target);
  });

  describe("zooming by hand", () => {
    beforeEach(() => vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} }));
    afterEach(() => vi.unstubAllGlobals());

    const heightOf = (result: { current: ReturnType<typeof useMapCamera> }) => result.current.headingRef.current.target.height;

    function wheelOver() {
      const { result } = renderHook(() => useMapCamera({ x: 0, z: 0 }));
      const node = document.createElement("div");
      result.current.attach(node);
      const wheel = (event: WheelEventInit) => node.dispatchEvent(new WheelEvent("wheel", { cancelable: true, ...event }));

      return { result, wheel };
    }

    // Far up, the same pinch used to move the camera 60 units out of thousands: nothing, to the eye.
    it.each([400, 8000])("fingers twice as far apart bring the map twice as close, from height %i", (height) => {
      sessionStorage.setItem("one-map:camera", JSON.stringify({ x: 0, z: 0, height }));
      const { result } = renderHook(() => useMapCamera({ x: 0, z: 0 }));
      const fingers = (gap: number) =>
        ({ touches: [{ clientX: 100, clientY: 100 }, { clientX: 100, clientY: 100 + gap }] }) as unknown as React.TouchEvent;

      result.current.handlers.onTouchStart(fingers(100));
      for (let gap = 110; gap <= 200; gap += 10) result.current.handlers.onTouchMove(fingers(gap));
      expect(heightOf(result)).toBeCloseTo(height / 2, 5);

      for (let gap = 190; gap >= 100; gap -= 10) result.current.handlers.onTouchMove(fingers(gap));
      expect(heightOf(result)).toBeCloseTo(height, 5);
    });

    it("fingers on the very same point don't break the view", () => {
      const { result } = renderHook(() => useMapCamera({ x: 0, z: 0 }));
      const fingers = (gap: number) =>
        ({ touches: [{ clientX: 100, clientY: 100 }, { clientX: 100, clientY: 100 + gap }] }) as unknown as React.TouchEvent;

      result.current.handlers.onTouchStart(fingers(0));
      result.current.handlers.onTouchMove(fingers(50));
      result.current.handlers.onTouchMove(fingers(0));

      expect(Number.isFinite(heightOf(result))).toBe(true);
    });

    it("a notch of a mouse wheel takes one step, in pixels or in lines, however fast it spins", () => {
      const { result, wheel } = wheelOver();

      wheel({ deltaY: 100 });
      expect(heightOf(result)).toBeCloseTo(DEFAULT_HEIGHT * 1.08, 5);
      wheel({ deltaY: -3, deltaMode: WheelEvent.DOM_DELTA_LINE });
      expect(heightOf(result)).toBeCloseTo(DEFAULT_HEIGHT, 5);
      wheel({ deltaY: -900 });
      expect(heightOf(result)).toBeCloseTo(DEFAULT_HEIGHT / 1.08, 5);
    });

    // A trackpad sends dozens of tiny events, and each one used to count as a whole notch.
    it("a trackpad zooms by how far the fingers went, not by how many events it sends", () => {
      const { result, wheel } = wheelOver();

      for (let i = 0; i < 25; i++) wheel({ deltaY: -4 });
      expect(heightOf(result)).toBeCloseTo(DEFAULT_HEIGHT / 1.08, 5);
    });

    it("over a list of results the wheel is the list's, and the map stays put", () => {
      const { result } = renderHook(() => useMapCamera({ x: 0, z: 0 }));
      const node = document.createElement("div");
      node.innerHTML = '<ul role="listbox"><li>Loguetown</li></ul>';
      result.current.attach(node);
      const event = new WheelEvent("wheel", { deltaY: 100, bubbles: true, cancelable: true });
      node.querySelector("li")!.dispatchEvent(event);

      expect(heightOf(result)).toBe(DEFAULT_HEIGHT);
      expect(event.defaultPrevented).toBe(false);
    });

    it("sliding sideways on a trackpad doesn't zoom", () => {
      const { result, wheel } = wheelOver();

      wheel({ deltaX: 40, deltaY: 0 });
      expect(heightOf(result)).toBe(DEFAULT_HEIGHT);
    });
  });

  // Dragging the timeline with a finger used to drag the map along.
  it.each(["input", "button"])("a finger that starts on a control (%s) doesn't move the map", (tag) => {
    const { result } = renderHook(() => useMapCamera({ x: 0, z: 0 }));
    const finger = (clientX: number) => ({ target: document.createElement(tag), touches: [{ clientX, clientY: 0 }] }) as unknown as React.TouchEvent;

    result.current.handlers.onTouchStart(finger(0));
    result.current.handlers.onTouchMove(finger(80));

    expect(result.current.headingRef.current.target.x).toBe(0);
  });

  it("fitTo centres the target on the bounding box of the given points", () => {
    const { result } = renderHook(() => useMapCamera({ x: 0, z: 0 }));

    act(() =>
      result.current.fitTo([
        { x: -100, z: 0 },
        { x: 100, z: 200 },
      ]),
    );

    expect(result.current.headingRef.current.target.x).toBeCloseTo(0, 5);
    expect(result.current.headingRef.current.target.z).toBeCloseTo(100, 5);
  });

  it("fitTo does nothing for an empty point list", () => {
    const { result } = renderHook(() => useMapCamera({ x: 5, z: 5 }));

    act(() => result.current.fitTo([]));

    expect(result.current.headingRef.current.target).toEqual({ x: 5, z: 5, height: DEFAULT_HEIGHT });
  });

  it("has no restored target and starts at the default on a fresh session", () => {
    const { result } = renderHook(() => useMapCamera({ x: 0, z: 0 }));

    expect(result.current.hasRestoredTarget).toBe(false);
    expect(result.current.headingRef.current.target).toEqual({ x: 0, z: 0, height: DEFAULT_HEIGHT });
  });

  it("persists every target change to sessionStorage, and a later mount restores it", () => {
    const { result } = renderHook(() => useMapCamera({ x: 0, z: 0 }));

    act(() => result.current.flyTo(PLACE, BOX));
    act(() => result.current.zoomIn());

    const restored = renderHook(() => useMapCamera({ x: 0, z: 0 }));

    expect(restored.result.current.hasRestoredTarget).toBe(true);
    expect(restored.result.current.headingRef.current.target).toEqual(result.current.headingRef.current.target);
  });
});
