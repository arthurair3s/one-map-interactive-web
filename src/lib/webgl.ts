import type { CanvasProps } from "@react-three/fiber";
import { useSyncExternalStore } from "react";
import * as THREE from "three";

/** Whether this browser can draw in 3D: it may be too old, or have hardware acceleration turned off. Nobody knows
 *  before the first canvas tries. Trying on a spare one would cost another of the few contexts a page can have. */
type WebGLState = "unknown" | "ok" | "missing";

let state: WebGLState = "unknown";
const listeners = new Set<() => void>();

function report(next: WebGLState) {
  // Once something was drawn, a later failure is about that canvas (too many at once), not about the browser: it
  // shouldn't take down the map.
  if (state === "ok" || state === next) return;
  state = next;
  listeners.forEach((listener) => listener());
}

export const reportNoWebGL = () => report("missing");

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** Only that, and not the whole state: hearing that it went well would render the <Canvas> again before it has taken its
 *  renderer, and React Three Fiber would then set up a second scene and camera over the first. The map comes out empty. */
export const useNoWebGL = () => useSyncExternalStore(subscribe, () => state === "missing", () => false);

type CreateRenderer = Extract<CanvasProps["gl"], (props: never) => Promise<unknown>>;
type RendererProps = Parameters<CreateRenderer>[0];

/** A <Canvas> asks again on every render until it has its renderer. */
const asked = new WeakMap<RendererProps["canvas"], Promise<THREE.WebGLRenderer>>();

/** For the `gl` of every <Canvas>. When there's no WebGL it says so and never answers: the canvas goes on waiting until
 *  whoever put it there takes it away. A rejection would be left uncaught inside React Three Fiber. */
export function createRenderer(props: RendererProps): Promise<THREE.WebGLRenderer> {
  let renderer = asked.get(props.canvas);
  if (!renderer) {
    try {
      renderer = Promise.resolve(new THREE.WebGLRenderer({ ...props, antialias: true, alpha: true }));
      report("ok");
    } catch {
      renderer = new Promise(() => {});
      reportNoWebGL();
    }
    asked.set(props.canvas, renderer);
  }
  return renderer;
}
