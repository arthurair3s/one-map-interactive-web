"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CameraTarget } from "@/components/map/IsometricCamera";

export const FOV_DEG = 40;
const MIN_HEIGHT = 90;
const MAX_HEIGHT = 2400;
const DEFAULT_HEIGHT = 400;

/** World units visible vertically at a given camera height — the conversion that
 *  makes a drag move the map by exactly the distance under the cursor. */
function visibleWorldHeight(height: number) {
  return 2 * height * Math.tan(((FOV_DEG * Math.PI) / 180) / 2);
}

const clampHeight = (h: number) => Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, h));

export function useMapCamera(initial: { x: number; z: number }) {
  const [target, setTarget] = useState<CameraTarget>({
    x: initial.x,
    z: initial.z,
    height: DEFAULT_HEIGHT,
  });

  const [viewport, setViewport] = useState({ width: 1440, height: 900 });
  const [isPanning, setIsPanning] = useState(false);

  const panning = useRef(false);
  const lastPointer = useRef({ x: 0, y: 0 });
  const pinchDistance = useRef<number | null>(null);
  const elementRef = useRef<HTMLDivElement | null>(null);

  const attach = useCallback((node: HTMLDivElement | null) => {
    elementRef.current = node;
  }, []);

  useEffect(() => {
    const node = elementRef.current;
    if (!node) return;

    const observer = new ResizeObserver(() =>
      setViewport({ width: node.clientWidth, height: node.clientHeight }),
    );
    observer.observe(node);
    setViewport({ width: node.clientWidth, height: node.clientHeight });

    // Non-passive so the page doesn't scroll while zooming the map.
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      setTarget((prev) => ({
        ...prev,
        height: clampHeight(prev.height + (event.deltaY > 0 ? 1 : -1) * prev.height * 0.08),
      }));
    };

    node.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      observer.disconnect();
      node.removeEventListener("wheel", onWheel);
    };
  }, []);

  const worldPerPixel = useCallback(
    (height: number) => (visibleWorldHeight(height) * (viewport.width / viewport.height)) / viewport.width,
    [viewport],
  );

  const startPan = useCallback((x: number, y: number) => {
    panning.current = true;
    setIsPanning(true);
    lastPointer.current = { x, y };
  }, []);

  const movePan = useCallback(
    (x: number, y: number) => {
      if (!panning.current) return;

      const dx = x - lastPointer.current.x;
      const dy = y - lastPointer.current.y;
      lastPointer.current = { x, y };

      setTarget((prev) => {
        const wpp = worldPerPixel(prev.height);
        return { ...prev, x: prev.x - dx * wpp, z: prev.z - dy * wpp };
      });
    },
    [worldPerPixel],
  );

  const endPan = useCallback(() => {
    panning.current = false;
    pinchDistance.current = null;
    setIsPanning(false);
  }, []);

  const onMouseDown = useCallback(
    (event: React.MouseEvent) => {
      if ((event.target as HTMLElement).closest("button,input,select,a")) return;
      startPan(event.clientX, event.clientY);
    },
    [startPan],
  );

  const onMouseMove = useCallback(
    (event: React.MouseEvent) => movePan(event.clientX, event.clientY),
    [movePan],
  );

  const touchGap = (touches: React.TouchList) =>
    Math.hypot(
      touches[0].clientX - touches[1].clientX,
      touches[0].clientY - touches[1].clientY,
    );

  const onTouchStart = useCallback(
    (event: React.TouchEvent) => {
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
        const delta = gap - pinchDistance.current;
        pinchDistance.current = gap;
        setTarget((prev) => ({ ...prev, height: clampHeight(prev.height - delta * 0.6) }));
      }
    },
    [movePan],
  );

  const zoomIn = useCallback(
    () => setTarget((prev) => ({ ...prev, height: clampHeight(prev.height * 0.85) })),
    [],
  );

  const zoomOut = useCallback(
    () => setTarget((prev) => ({ ...prev, height: clampHeight(prev.height / 0.85) })),
    [],
  );

  const lookAt = useCallback(
    (x: number, z: number) => setTarget((prev) => ({ ...prev, x, z })),
    [],
  );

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
      const aspect = viewport.width / viewport.height;

      // Height needed for each axis; the larger one wins so nothing is cropped.
      const forWidth = ((maxX - minX) * padding) / (unitHeight * aspect);
      const forDepth = ((maxZ - minZ) * padding) / unitHeight;

      setTarget({
        x: (minX + maxX) / 2,
        z: (minZ + maxZ) / 2,
        height: clampHeight(Math.max(forWidth, forDepth, MIN_HEIGHT)),
      });
    },
    [viewport],
  );

  return {
    target,
    attach,
    isPanning,
    zoomIn,
    zoomOut,
    lookAt,
    fitTo,
    worldPerPixel,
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
