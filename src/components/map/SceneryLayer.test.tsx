import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Scenery } from "./scenery";
import { SceneryLayer } from "./SceneryLayer";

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

const yotsuba: Scenery = { slug: "yotsuba", modelPath: "/models/yotsuba.glb", position: [0, 0, 0], lands: [], names: [] };
const STORY = ["/models/goa.glb", "/models/foosha.glb"];

async function settle(url: string, ok: boolean) {
  await act(async () => files.get(url)!.settle(ok));
}

describe("SceneryLayer", () => {
  beforeEach(() => {
    files.clear();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it("only starts downloading once every island of the story has its basic layer", async () => {
    render(<SceneryLayer scenery={[yotsuba]} after={STORY} />);
    await settle("/models/goa-low.glb", true);
    expect([...files.keys()]).toEqual(["/models/goa-low.glb", "/models/foosha-low.glb"]);

    await settle("/models/foosha-low.glb", true);
    expect([...files.keys()]).toContain("/models/yotsuba-low.glb");
  });

  it("shows up anyway when an island of the story fails to load", async () => {
    render(<SceneryLayer scenery={[yotsuba]} after={STORY} />);
    await settle("/models/goa-low.glb", false);

    expect([...files.keys()]).toContain("/models/yotsuba-low.glb");
  });

  it("stays on the map while an island revealed later is still downloading", async () => {
    const { rerender, container } = render(<SceneryLayer scenery={[yotsuba]} after={[]} />);
    await settle("/models/yotsuba-low.glb", true);

    rerender(<SceneryLayer scenery={[yotsuba]} after={["/models/arlong-park.glb"]} />);
    expect(container.querySelectorAll("primitive")).toHaveLength(1);
    expect([...files.keys()]).not.toContain("/models/arlong-park-low.glb");
  });
});
