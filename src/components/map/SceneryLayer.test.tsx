import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Scenery } from "./scenery";

// Stands in for useGLTF, like in LayeredModel.test.tsx: suspends until the test settles that URL.
const files = vi.hoisted(() => new Map<string, { promise: Promise<void>; settle: (ok: boolean) => void; state: "pending" | "ok" | "failed" }>());

vi.mock("@react-three/drei", async () => {
  const three = await import("three");
  const scene = new three.Group();

  const useGLTF = (url: string) => {
    let file = files.get(url);
    if (!file) {
      let resolve = () => {};
      const promise = new Promise<void>((done) => (resolve = done));
      file = {
        promise,
        state: "pending",
        settle(ok) {
          this.state = ok ? "ok" : "failed";
          resolve();
        },
      };
      files.set(url, file);
    }
    if (file.state === "pending") throw file.promise;
    if (file.state === "failed") throw new Error(`404 ${url}`);
    return { scene };
  };
  useGLTF.setDecoderPath = () => {};

  return { useGLTF };
});

const yotsuba: Scenery = { slug: "yotsuba", modelPath: "/models/yotsuba.glb", position: [0, 0, 0], lands: [] };
const GOA = { path: "/models/goa.glb", known: true, spot: null };
const FOOSHA = { path: "/models/foosha.glb", known: true, spot: null };
const YOTSUBA = { path: yotsuba.modelPath, known: true, backdrop: true, spot: null };

async function settle(url: string, ok: boolean) {
  await act(async () => files.get(url)!.settle(ok));
}

describe("SceneryLayer", () => {
  let SceneryLayer: typeof import("./SceneryLayer").SceneryLayer;
  let LayeredModel: typeof import("./LayeredModel").LayeredModel;
  let modelLoading: typeof import("./modelLoading").modelLoading;
  const draw = () =>
    render(
      <>
        <LayeredModel path={GOA.path} />
        <LayeredModel path={FOOSHA.path} />
        <SceneryLayer scenery={[yotsuba]} />
      </>,
    );

  beforeEach(async () => {
    files.clear();
    vi.resetModules();
    ({ SceneryLayer } = await import("./SceneryLayer"));
    ({ LayeredModel } = await import("./LayeredModel"));
    ({ modelLoading } = await import("./modelLoading"));
    modelLoading.plan([GOA, FOOSHA, YOTSUBA], null);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it("only starts downloading once every island of the story has its basic layer", async () => {
    draw();
    await settle("/models/goa-low.glb", true);
    expect([...files.keys()]).toEqual(["/models/goa-low.glb", "/models/foosha-low.glb"]);

    await settle("/models/foosha-low.glb", true);
    expect([...files.keys()]).toContain("/models/yotsuba-low.glb");
  });

  it("shows up anyway when an island of the story fails to load, but still waits for the others", async () => {
    draw();
    await settle("/models/goa-low.glb", false);
    expect([...files.keys()]).not.toContain("/models/yotsuba-low.glb");

    await settle("/models/foosha-low.glb", true);
    expect([...files.keys()]).toContain("/models/yotsuba-low.glb");
  });

  it("stays on the map while an island revealed later is still downloading", async () => {
    modelLoading.plan([YOTSUBA], null);
    const { container } = render(<SceneryLayer scenery={[yotsuba]} />);
    await settle("/models/yotsuba-low.glb", true);

    await act(async () => modelLoading.plan([YOTSUBA, { path: "/models/arlong-park.glb", known: true, spot: null }], null));
    expect(container.querySelectorAll("primitive")).toHaveLength(1);
  });
});
