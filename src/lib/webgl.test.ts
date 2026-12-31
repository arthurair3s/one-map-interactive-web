import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

const three = vi.hoisted(() => ({ works: true, created: 0 }));
vi.mock("three", () => ({
  WebGLRenderer: class {
    constructor() {
      if (!three.works) throw new Error("Error creating WebGL context.");
      three.created++;
    }
  },
}));

let webgl: typeof import("./webgl");
beforeEach(async () => {
  Object.assign(three, { works: true, created: 0 });
  vi.resetModules();
  webgl = await import("./webgl");
});
const props = () => ({ canvas: document.createElement("canvas"), antialias: true, alpha: true, powerPreference: "high-performance" as const });

it("makes one renderer per canvas, and renders nothing when it works", () => {
  let renders = 0;
  const { result } = renderHook(() => {
    renders++;
    return webgl.useNoWebGL();
  });
  expect(result.current).toBe(false);

  const first = props();
  act(() => void webgl.createRenderer(first));
  expect(webgl.createRenderer(first)).toBe(webgl.createRenderer(first));
  expect(three.created).toBe(1);
  // Rendering the <Canvas> at this very moment leaves the map empty.
  expect(renders).toBe(1);
  expect(result.current).toBe(false);
});

it("without WebGL says so and leaves the canvas waiting, with nothing rejected", async () => {
  const { result } = renderHook(() => webgl.useNoWebGL());
  three.works = false;

  let made: unknown;
  act(() => void (made = webgl.createRenderer(props())));
  expect(result.current).toBe(true);
  expect(await Promise.race([made, Promise.resolve("still waiting")])).toBe("still waiting");
});

it("a second canvas that fails doesn't take down the first", () => {
  const { result } = renderHook(() => webgl.useNoWebGL());
  act(() => void webgl.createRenderer(props()));
  three.works = false;
  act(() => void webgl.createRenderer(props()));
  expect(result.current).toBe(false);
});
