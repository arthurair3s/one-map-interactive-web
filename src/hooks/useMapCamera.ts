"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CAMERA_DISTANCE, TILT, type CameraTarget } from "@/components/map/IsometricCamera";
import { DEPTH, skyHeight, type LabelSpot } from "@/components/map/labelPlacement";

export const FOV_DEG = 40;
export const MIN_HEIGHT = 90;
/** Enough to fit the whole East Blue and the Grand Line under it, from the Reverse Mountain to the last islet. */
const MAX_HEIGHT = 9300;
const DEFAULT_HEIGHT = 400;

/** How much of the screen a place takes, at most, when the camera stops at it. The rest is for its
 *  name and its neighbors, which stay within reach of the next click. The height decides, except on
 *  a phone, too narrow to have neighbors on the sides. */
const FOCUS = { tall: 0.26, wide: 0.55 };

// sessionStorage, not the URL: pan/zoom changes continuously (every drag frame), and
// unlike the active arc (useMapState) it isn't something worth sharing as a link — it's
// "continue where I left off" state, scoped to one tab/session on purpose.
const CAMERA_STORAGE_KEY = "one-map:camera";

function readStoredTarget(): CameraTarget | null {
  try {
    const raw = sessionStorage.getItem(CAMERA_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (typeof parsed.x === "number" && typeof parsed.z === "number" && typeof parsed.height === "number") {
      return parsed;
    }
  } catch {
    // Corrupt value or storage unavailable (e.g. private browsing) — fall back below.
  }
  return null;
}

/** World units visible vertically at a given camera height — the conversion that
 *  makes a drag move the map by exactly the distance under the cursor. */
function visibleWorldHeight(height: number) {
  return 2 * height * Math.tan(((FOV_DEG * Math.PI) / 180) / 2);
}

/** How much one notch of a mouse wheel changes the height. */
const WHEEL_STEP = 1.08;

/**
 * How far a wheel event goes, in notches of a mouse wheel. A mouse sends about 100 pixels per notch (Firefox,
 * 3 lines); a trackpad, a stream of events of a few pixels each, that add up to how far the fingers went. A
 * pinch on a trackpad comes as a wheel too, with ctrlKey and much smaller numbers. Never more than one, so a
 * fast wheel doesn't leap.
 */
function wheelNotches({ deltaY, deltaMode, ctrlKey }: WheelEvent) {
  const perNotch = deltaMode === WheelEvent.DOM_DELTA_PIXEL ? (ctrlKey ? 10 : 100) : deltaMode === WheelEvent.DOM_DELTA_LINE ? 3 : 1;
  return Math.min(1, Math.max(-1, deltaY / perNotch));
}

/** Whether a gesture started on something that's over the map: it belongs to that, and the map stays put. */
const onControl = (target: EventTarget | null) => Boolean((target as Element | null)?.closest?.("button,input,select,a,[role=listbox]"));

const clampHeight = (h: number) => Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, h));

/** Keeps a view inside whatever the map allows; `aspect` is the screen's width over its height. */
export type ClampTarget = (target: CameraTarget, aspect: number) => CameraTarget;

const anywhere: ClampTarget = (target) => target;

/** Where the camera is going. A new object on every change, so a frame can tell by identity. */
export interface CameraHeading {
  target: CameraTarget;
  /** Going to a place the reader picked, instead of following their hand. */
  flying: boolean;
}

/**
 * Pan, zoom and flights. None of it is React state, on purpose: a drag changes the view on every mouse
 * move, and as state each one of them rendered the whole map again (docs/performance.md, in the docs repo).
 * It lives in refs that IsometricCamera reads frame by frame, so moving the map renders nothing.
 */
export function useMapCamera(initial: { x: number; z: number }, clamp: ClampTarget = anywhere) {
  // Read once, synchronously, at mount: MapCanvas only ever renders client-side
  // (ssr:false — see MapCanvasLoader), so there's no server-render to mismatch.
  const [restored] = useState(() => readStoredTarget());
  const [start] = useState<CameraTarget>(() => restored ?? { x: initial.x, z: initial.z, height: DEFAULT_HEIGHT });

  const viewport = useRef({ width: 1440, height: 900 });
  /** What was asked for, before fitting it to the window: a window that grows back shows it again. */
  const free = useRef(start);
  const headingRef = useRef<CameraHeading>({ target: start, flying: false });
  /** Where the camera really is: on its way to the target, until it gets there. */
  const seenRef = useRef(start);

  const aspect = () => viewport.current.width / viewport.current.height;

  const head = useCallback(
    (next: CameraTarget, flying = false) => {
      free.current = clamp(next, aspect());
      headingRef.current = { target: free.current, flying };
    },
    [clamp],
  );

  const save = useCallback(() => {
    try {
      sessionStorage.setItem(CAMERA_STORAGE_KEY, JSON.stringify(headingRef.current.target));
    } catch {
      // Storage unavailable — the view just won't survive a refresh this time.
    }
  }, []);

  /** Changes the view from what it is now. Taking hold of the map mid-flight stops it right there, not at
   *  the end of the trip. */
  const move = useCallback(
    (change: (prev: CameraTarget) => CameraTarget) => {
      const { target, flying } = headingRef.current;
      head(change(flying ? seenRef.current : target));
    },
    [head],
  );

  const resize = useCallback(
    (node: HTMLElement) => {
      viewport.current = { width: node.clientWidth, height: node.clientHeight };
      headingRef.current = { ...headingRef.current, target: clamp(free.current, aspect()) };
    },
    [clamp],
  );

  const panning = useRef(false);
  const lastPointer = useRef({ x: 0, y: 0 });
  const pinchDistance = useRef<number | null>(null);
  const elementRef = useRef<HTMLDivElement | null>(null);
  const detachRef = useRef<(() => void) | null>(null);

  // Sets up the ResizeObserver + wheel listener right here, in the ref callback itself,
  // instead of a separate `useEffect(..., [])` that reads elementRef.current once. That
  // used to be the bug: MapCanvas conditionally returns a loading placeholder (no `attach`
  // div at all) while `map`/`arcs` are still pending, so on first mount `attach` was never
  // called before the once-only effect ran, elementRef.current was still null, and the
  // effect's own `if (!node) return` bailed out for good — wheel-zoom silently never
  // worked, on any later render, even once the real div showed up and `attach` finally
  // fired with a real node. A callback ref has no such "only once" pitfall: it reruns
  // exactly when the node actually changes (null → real element → null on unmount).
  const attach = useCallback((node: HTMLDivElement | null) => {
    detachRef.current?.();
    detachRef.current = null;
    elementRef.current = node;
    if (!node) return;

    const observer = new ResizeObserver(() => resize(node));
    observer.observe(node);
    resize(node);

    // Non-passive so the page doesn't scroll while zooming the map.
    const onWheel = (event: WheelEvent) => {
      // A list scrolls by itself. Over a button there's nothing to scroll, so the map still zooms.
      if ((event.target as Element).closest?.("[role=listbox]")) return;
      event.preventDefault();
      move((prev) => ({
        ...prev,
        height: clampHeight(prev.height * WHEEL_STEP ** wheelNotches(event)),
      }));
      save();
    };

    node.addEventListener("wheel", onWheel, { passive: false });
    detachRef.current = () => {
      observer.disconnect();
      node.removeEventListener("wheel", onWheel);
    };
  }, [move, resize, save]);

  // Unmount-only cleanup — the attach callback above already handles detaching whenever
  // the node changes to a different element while mounted.
  useEffect(() => () => detachRef.current?.(), []);

  const worldPerPixel = useCallback((height: number) => visibleWorldHeight(height) / viewport.current.height, []);

  const startPan = useCallback((x: number, y: number) => {
    panning.current = true;
    // The cursor is all that changes, so it's an attribute and not a render.
    elementRef.current?.setAttribute("data-panning", "");
    lastPointer.current = { x, y };
  }, []);

  const movePan = useCallback(
    (x: number, y: number) => {
      if (!panning.current) return;

      const dx = x - lastPointer.current.x;
      const dy = y - lastPointer.current.y;
      lastPointer.current = { x, y };

      move((prev) => {
        const wpp = worldPerPixel(prev.height);
        return { ...prev, x: prev.x - dx * wpp, z: prev.z - dy * wpp };
      });
    },
    [worldPerPixel, move],
  );

  /** A drag or a pinch is saved once, when it ends. */
  const endPan = useCallback(() => {
    if (panning.current || pinchDistance.current !== null) save();
    panning.current = false;
    pinchDistance.current = null;
    elementRef.current?.removeAttribute("data-panning");
  }, [save]);

  const onMouseDown = useCallback(
    (event: React.MouseEvent) => {
      if (onControl(event.target)) return;
      startPan(event.clientX, event.clientY);
    },
    [startPan],
  );

  const onMouseMove = useCallback(
    (event: React.MouseEvent) => movePan(event.clientX, event.clientY),
    [movePan],
  );

  /** Never 0: the zoom goes by how many times it grew. */
  const touchGap = (touches: React.TouchList) =>
    Math.max(
      1,
      Math.hypot(
        touches[0].clientX - touches[1].clientX,
        touches[0].clientY - touches[1].clientY,
      ),
    );

  const onTouchStart = useCallback(
    (event: React.TouchEvent) => {
      if (onControl(event.target)) return;
      if (event.touches.length === 1) {
        startPan(event.touches[0].clientX, event.touches[0].clientY);
        pinchDistance.current = null;
      } else if (event.touches.length === 2) {
        panning.current = false;
        pinchDistance.current = touchGap(event.touches);
      }
    },
    [startPan],
  );

  const onTouchMove = useCallback(
    (event: React.TouchEvent) => {
      if (event.touches.length === 1) {
        movePan(event.touches[0].clientX, event.touches[0].clientY);
        return;
      }

      if (event.touches.length === 2 && pinchDistance.current !== null) {
        const gap = touchGap(event.touches);
        // By the ratio, so the map stays under the fingers from any height.
        const ratio = pinchDistance.current / gap;
        pinchDistance.current = gap;
        move((prev) => ({ ...prev, height: clampHeight(prev.height * ratio) }));
      }
    },
    [movePan, move],
  );

  const zoomBy = useCallback(
    (factor: number) => {
      move((prev) => ({ ...prev, height: clampHeight(prev.height * factor) }));
      save();
    },
    [move, save],
  );
  const zoomIn = useCallback(() => zoomBy(0.85), [zoomBy]);
  const zoomOut = useCallback(() => zoomBy(1 / 0.85), [zoomBy]);

  /** Flies to a place and stops with all of it on screen, in the middle. `box` is the place as the
   *  camera sees it, around its position (LabelSpot): west, east, top and bottom. */
  const flyTo = useCallback((place: { x: number; y?: number; z: number }, [west, east, top, bottom]: LabelSpot["box"]) => {
    // Everything here is measured on the sea. An island in the sky is that much closer to the camera, and
    // that much further up the screen.
    const up = skyHeight(place.y ?? 0);
    const view = Math.max((bottom - top) / FOCUS.tall, (east - west) / FOCUS.wide / aspect());
    const target = {
      x: place.x + (west + east) / 2,
      z: place.z + (top + bottom) / 2 / DEPTH - up * TILT,
      height: clampHeight(up + view / (visibleWorldHeight(1) * CAMERA_DISTANCE)),
    };
    head(target, true);
    save();
  }, [head, save]);

  /** Frames a set of world points, so the opening view always shows the whole
   *  journey instead of whatever happens to sit near the origin. */
  const fitTo = useCallback(
    (points: { x: number; z: number }[], padding = 1.5) => {
      if (points.length === 0) return;

      const xs = points.map((p) => p.x);
      const zs = points.map((p) => p.z);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minZ = Math.min(...zs);
      const maxZ = Math.max(...zs);

      const unitHeight = visibleWorldHeight(1);

      // Height needed for each axis; the larger one wins so nothing is cropped.
      const forWidth = ((maxX - minX) * padding) / (unitHeight * aspect());
      const forDepth = ((maxZ - minZ) * padding) / unitHeight;

      head({
        x: (minX + maxX) / 2,
        z: (minZ + maxZ) / 2,
        height: clampHeight(Math.max(forWidth, forDepth, MIN_HEIGHT)),
      });
      save();
    },
    [head, save],
  );

  return {
    attach,
    zoomIn,
    zoomOut,
    flyTo,
    fitTo,
    headingRef,
    seenRef,
    worldPerPixel,
    // Lets the caller skip its own initial framing (fitTo) when a session already
    // had a view saved — restoring should win over re-fitting to the whole map.
    hasRestoredTarget: restored !== null,
    handlers: {
      onMouseDown,
      onMouseMove,
      onMouseUp: endPan,
      onMouseLeave: endPan,
      onTouchStart,
      onTouchMove,
      onTouchEnd: endPan,
    },
  };
}
