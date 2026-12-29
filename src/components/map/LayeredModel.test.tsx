import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LayeredModel } from "./LayeredModel";

// Stands in for useGLTF: suspends until the test settles that URL.
const files = vi.hoisted(() => new Map<string, { promise: Promise<void>; settle: (ok: boolean) => void; state: "pending" | "ok" | "failed" }>());

vi.mock("@react-three/drei", async () => {
  const three = await import("three");
  const scene = new three.Group();
  for (const name of ["shore", "flow", "shade"]) {
    const piece = new three.Mesh();
    piece.name = name;
    scene.add(piece);
  }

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

const BASIC = "/models/goa-low.glb";
const DETAILED = "/models/goa.glb";

async function settle(url: string, ok: boolean) {
  await act(async () => files.get(url)!.settle(ok));
}

describe("LayeredModel", () => {
  beforeEach(() => {
    files.clear();
    // React logs caught errors, and jsdom doesn't know <primitive>: noise here, not signal.
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it("asks for the basic layer first, and for the detailed one only once it's on screen", async () => {
    const { container } = render(<LayeredModel path={DETAILED} />);
    expect([...files.keys()]).toEqual([BASIC]);
    expect(container.querySelector("primitive")).toBeNull();

    await settle(BASIC, true);
    expect([...files.keys()]).toEqual([BASIC, DETAILED]);
    expect(container.querySelectorAll("primitive")).toHaveLength(1);

    await settle(DETAILED, true);
    // React hides a replaced fallback instead of leaving two layers visible.
    const visible = [...container.querySelectorAll<HTMLElement>("primitive")].filter((el) => el.style.display !== "none");
    expect(visible).toHaveLength(1);
  });

  it("keeps the basic layer when the detailed one fails", async () => {
    const { container } = render(<LayeredModel path={DETAILED} />);
    await settle(BASIC, true);
    await settle(DETAILED, false);

    expect(container.querySelectorAll("primitive")).toHaveLength(1);
  });

  it("draws the waves, the running water and the shadow on the sea of the basic layer on the map, and none in the preview", async () => {
    const onMap = render(<LayeredModel path={DETAILED} />);
    await settle(BASIC, true);
    await settle(DETAILED, true);
    expect(onMap.container.querySelectorAll("mesh")).toHaveLength(3);
    onMap.unmount();

    const alone = render(<LayeredModel path={DETAILED} fitTo={60} />);
    expect(alone.container.querySelectorAll("mesh")).toHaveLength(0);
  });

  it("goes straight to the detailed layer when there's no basic one", async () => {
    const { container } = render(<LayeredModel path={DETAILED} />);
    await settle(BASIC, false);
    expect([...files.keys()]).toEqual([BASIC, DETAILED]);

    await settle(DETAILED, true);
    expect(container.querySelectorAll("primitive")).toHaveLength(1);
  });
});

