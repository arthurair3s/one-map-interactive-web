import { render } from "@testing-library/react";
import { readFileSync } from "node:fs";
import type * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sidesOf } from "./gateCurrent";
import { TARAI } from "./PlaceEffects";
import { SeaClock, seaTime } from "./seaTime";
import { TaraiCurrent } from "./TaraiCurrent";

// Stands in for the canvas: keeps what each piece asked to run on every frame.
const frames = vi.hoisted(() => [] as ((state: unknown, delta: number) => void)[]);
vi.mock("@react-three/fiber", () => ({ useFrame: (run: (state: unknown, delta: number) => void) => void frames.push(run) }));

// Outside a canvas there's nobody to read the materials: caught as they're made.
const made = vi.hoisted(() => [] as THREE.ShaderMaterial[]);
vi.mock("./useSeaMaterial", async (original) => {
  const real = await original<typeof import("./useSeaMaterial")>();
  return {
    ...real,
    createSeaMaterial: (options: Parameters<typeof real.createSeaMaterial>[0]) => {
      const material = real.createSeaMaterial(options);
      made.push(material);
      return material;
    },
  };
});

const preferReduced = (reduced: boolean) => vi.stubGlobal("matchMedia", (query: string) => ({ matches: reduced && query === "(prefers-reduced-motion: reduce)" }));
const drawSea = () => render(<><SeaClock /><TaraiCurrent {...TARAI} /></>);
const playFrames = (count: number) => {
  for (let i = 0; i < count; i++) frames.forEach((run) => run({}, 1 / 60));
};

describe("Tarai Current", () => {
  beforeEach(() => {
    frames.length = made.length = 0;
    seaTime.value = 0;
    // jsdom doesn't know <mesh> and its props: noise here, not signal.
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("is drawn with nothing asked in the address: the current and its whirls", () => {
    const { container } = drawSea();

    expect(container.querySelectorAll("mesh")).toHaveLength(1 + TARAI.eddies.length);
  });

  it("runs by the clock of the sea, and by no other", () => {
    preferReduced(false);
    drawSea();
    playFrames(60);

    expect(frames).toHaveLength(1); // the clock's own
    expect(made).toHaveLength(1 + TARAI.eddies.length);
    for (const { uniforms } of made) expect(uniforms.uTime).toBe(seaTime);
    expect(seaTime.value).toBeCloseTo(1);
  });

  it("stays drawn but still for who asked the system for less motion", () => {
    preferReduced(true);
    const { container } = drawSea();
    playFrames(60);

    expect(container.querySelectorAll("mesh")).toHaveLength(1 + TARAI.eddies.length);
    for (const { uniforms } of made) expect(uniforms.uTime.value).toBe(0);
  });

  it("frees its materials when it leaves", () => {
    const { unmount } = drawSea();
    const freed = vi.fn();
    made.forEach((material) => material.addEventListener("dispose", freed));
    unmount();

    expect(freed).toHaveBeenCalledTimes(made.length);
  });

  it("reaches the line of the three gates and leaves the whirls outside of it", () => {
    const [x, z] = TARAI.middle;
    const sides = sidesOf(TARAI);
    // 1 is where the water ends; the gates' own line is a little before.
    const level = ([px, pz]: readonly number[]) => Math.max(...sides.map((side) => ((px - x) * side.x + (pz - z) * side.y) * side.z));

    expect(level(TARAI.middle)).toBe(0);
    for (const gate of TARAI.gates) expect(level(gate)).toBeCloseTo(1 / 1.1);
    for (const eddy of TARAI.eddies) expect(level(eddy)).toBeGreaterThan(1 / 1.1);
  });

  it("goes counterclockwise from above: Impel Down, Marineford, Enies Lobby", () => {
    const [x, z] = TARAI.middle;
    const turns = TARAI.gates.map(([ax, az], i) => {
      const [bx, bz] = TARAI.gates[(i + 1) % 3];
      return (ax - x) * (bz - z) - (az - z) * (bx - x);
    });

    // z grows to the south, so counterclockwise is negative.
    for (const turn of turns) expect(turn).toBeLessThan(0);
  });

  it("reads its streaks from a picture, never noise or loops per pixel", () => {
    // It lies on the water with islands on it, outside LowRes: it has to be cheap.
    const code = readFileSync("src/components/map/sea/TaraiCurrent.tsx", "utf8");

    expect(code).not.toMatch(/NOISE_GLSL|fbm\(|hash\(|for \(/);
    expect(code.match(/texture2D|textureGrad/g)!.length).toBeLessThanOrEqual(2);
  });
});
