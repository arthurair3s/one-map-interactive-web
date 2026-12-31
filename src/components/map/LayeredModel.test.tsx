import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
  let LayeredModel: typeof import("./LayeredModel").LayeredModel;
  let modelLoading: typeof import("./modelLoading").modelLoading;
  const place = { path: DETAILED, known: true, spot: null };
  const visible = (container: HTMLElement) =>
    [...container.querySelectorAll<HTMLElement>("primitive")].filter((el) => el.style.display !== "none");
  const ask = () => act(async () => modelLoading.ask([DETAILED]));

  beforeEach(async () => {
    files.clear();
    // What was asked for stays so for the whole page: every test starts on a new one.
    vi.resetModules();
    ({ LayeredModel } = await import("./LayeredModel"));
    ({ modelLoading } = await import("./modelLoading"));
    modelLoading.plan([place], null);
    // React logs caught errors, and jsdom doesn't know <primitive>: noise here, not signal.
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it("stays on the basic layer until the detailed one is asked for", async () => {
    const { container } = render(<LayeredModel path={DETAILED} />);
    expect([...files.keys()]).toEqual([BASIC]);
    expect(container.querySelector("primitive")).toBeNull();

    await settle(BASIC, true);
    expect([...files.keys()]).toEqual([BASIC]);
    expect(container.querySelectorAll("primitive")).toHaveLength(1);
  });

  it("swaps the layers once the detailed one is in, with the basic one in place until then", async () => {
    const { container } = render(<LayeredModel path={DETAILED} />);
    await settle(BASIC, true);
    const [basic] = visible(container);

    await ask();
    expect([...files.keys()]).toEqual([BASIC, DETAILED]);
    // The very same node: mounted again, its 3D object would lose its link to the scene.
    expect([...container.querySelectorAll("primitive")]).toEqual([basic]);
    expect(visible(container)).toEqual([basic]);

    await settle(DETAILED, true);
    expect(visible(container)).toHaveLength(1);
    expect(visible(container)[0]).not.toBe(basic);
  });

  it("never goes back to the basic layer, whatever the map does next", async () => {
    const { container } = render(<LayeredModel path={DETAILED} />);
    await settle(BASIC, true);
    await ask();
    await settle(DETAILED, true);
    const [detailed] = visible(container);

    await act(async () => {
      modelLoading.ask([]);
      modelLoading.plan([{ ...place, known: false }], null);
    });
    expect(visible(container)).toEqual([detailed]);
  });

  it("asks for the basic layer first even when the detailed one is already wanted", async () => {
    await ask();
    render(<LayeredModel path={DETAILED} />);
    expect([...files.keys()]).toEqual([BASIC]);

    await settle(BASIC, true);
    expect([...files.keys()]).toEqual([BASIC, DETAILED]);
  });

  it("downloads nothing while its wave hasn't come", async () => {
    const other = { path: "/models/foosha.glb", known: true, spot: null };
    modelLoading.plan([other], null);
    modelLoading.plan([other, { ...place, known: false }], null);
    render(<LayeredModel path={DETAILED} />);
    expect(files.size).toBe(0);

    await act(async () => modelLoading.settle(other.path));
    expect([...files.keys()]).toEqual([BASIC]);
  });

  it.each([true, false])("says it's done, whether the basic layer came or not (%s)", async (ok) => {
    render(<LayeredModel path={DETAILED} />);
    expect(modelLoading.isWave1Settled()).toBe(false);

    await settle(BASIC, ok);
    expect(modelLoading.isWave1Settled()).toBe(true);
  });

  it("shows both layers by itself, in the modal, without the map asking or waiting for it", async () => {
    const { container } = render(<LayeredModel path={DETAILED} fitTo={60} />);
    await settle(BASIC, true);
    expect([...files.keys()]).toEqual([BASIC, DETAILED]);
    expect(modelLoading.isWave1Settled()).toBe(false);

    await settle(DETAILED, true);
    expect(visible(container)).toHaveLength(1);
  });

  it("keeps the basic layer when the detailed one fails", async () => {
    const { container } = render(<LayeredModel path={DETAILED} />);
    await settle(BASIC, true);
    await ask();
    await settle(DETAILED, false);

    expect(container.querySelectorAll("primitive")).toHaveLength(1);
  });

  it("draws the waves, the running water and the shadow on the sea of the basic layer on the map, and none in the preview", async () => {
    const onMap = render(<LayeredModel path={DETAILED} />);
    await settle(BASIC, true);
    const effects = [...onMap.container.querySelectorAll("mesh")];
    expect(effects).toHaveLength(3);

    await ask();
    await settle(DETAILED, true);
    expect([...onMap.container.querySelectorAll("mesh")]).toEqual(effects);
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

