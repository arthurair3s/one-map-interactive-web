import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { describe, expect, it } from "vitest";

// Rules that keep the map light, checked on the files themselves. They run before every build (prebuild), so
// a version that breaks one doesn't get published. Why each one exists, with numbers: docs/performance.md, in
// the docs repo. A failure here is about what was just added, not about the test: don't loosen it, ask first.

const MODELS = "public/models";
/** Of a basic model, in KB. The largest today, Twin Capes, has 77. */
const BASIC_LIMIT = 120;

/** What a .glb says about itself: the JSON right after its 12-byte header. */
function readGlb(file: string): { extensionsUsed?: string[] } {
  const bytes = readFileSync(join(MODELS, file));
  return JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));
}

describe("3D models", () => {
  const files = readdirSync(MODELS).filter((file) => file.endsWith(".glb"));
  const basic = files.filter((file) => file.endsWith("-low.glb"));

  it("come packed: basic ones with meshopt, detailed ones with Draco", () => {
    const loose = files.filter((file) => {
      const wanted = file.endsWith("-low.glb") ? "EXT_meshopt_compression" : "KHR_draco_mesh_compression";
      return !readGlb(file).extensionsUsed?.includes(wanted);
    });

    expect(loose, "export them again with 3d/pipeline.py, in the docs repo: it packs both").toEqual([]);
  });

  it("have a basic version that's really light, since it's what everyone waits for", () => {
    const heavy = basic.filter((file) => readFileSync(join(MODELS, file)).length > BASIC_LIMIT * 1024);

    expect(heavy, `over ${BASIC_LIMIT} KB: drop small pieces or use low = "coarse" (docs/3d-pipeline.md)`).toEqual([]);
    expect(basic.length * 2).toBe(files.length);
  });
});

/** Names of the components drawn at the full sharpness of the screen even though they, or something inside them, are clouds. */
function cloudsOutsideLowRes(sources: Record<string, string>): string[] {
  const exported = (code: string) => [...code.matchAll(/export (?:const|function) ([A-Z]\w*)/g)].map(([, name]) => name);
  const isCloud = (code: string) => /overEverything: true|\$\{PUFFS_GLSL\}/.test(code);
  const heavy = new Set(Object.values(sources).filter(isCloud).flatMap(exported));

  // Whoever uses one outside LowRes becomes one, up to the canvas, where there's nobody left to wrap it.
  for (let before = -1; before !== heavy.size; ) {
    before = heavy.size;
    for (const code of Object.values(sources)) {
      const open = code.replace(/<LowRes[\s\S]*?<\/LowRes>/g, "");
      if ([...heavy].some((name) => new RegExp(`<${name}\\b`).test(open))) exported(code).forEach((name) => heavy.add(name));
    }
  }
  return heavy.has("MapCanvas") ? [...heavy] : [];
}

describe("clouds", () => {
  const sources = Object.fromEntries(
    readdirSync("src/components/map", { recursive: true, encoding: "utf8" })
      .filter((file) => /\.tsx?$/.test(file) && !file.includes(".test."))
      .map((file) => [basename(file), readFileSync(join("src/components/map", file), "utf8")]),
  );

  it("are drawn inside LowRes, never at the full sharpness of the screen", () => {
    expect(cloudsOutsideLowRes(sources), "put the new clouds inside <LowRes>, in MapScene.tsx").toEqual([]);
  });

  it("would be caught outside of it, however deep", () => {
    const loose = {
      "Storm.tsx": "export function Storm() { useSeaMaterial({ overEverything: true }) }",
      "Edges.tsx": "export function Edges() { return <Storm /> }",
      "MapCanvas.tsx": "export function MapCanvas() { return <Edges /> }",
    };
    const wrapped = { ...loose, "MapCanvas.tsx": "export function MapCanvas() { return <LowRes scale={1}><Edges /></LowRes> }" };

    expect(cloudsOutsideLowRes(loose)).toContain("Storm");
    expect(cloudsOutsideLowRes(wrapped)).toEqual([]);
  });

  it("on an island are pictures read once per pixel, not worked out at each one", () => {
    // They stand among houses and trees, so they can't go in LowRes, which knows nothing of depth: they have to be cheap.
    const code = sources["dressClouds.ts"];
    const [, puff] = code.match(/const puffFragment = [^`]*`([\s\S]*?)`;/)!;

    expect(puff.match(/texture2D/g)).toHaveLength(1);
    expect(puff).not.toMatch(/noise|fbm|hash|for \(/);
  });

  it("as low sea mist reads its precomputed picture, never noise or loops per pixel", () => {
    // Like island clouds, low mist sits around ships with depth, outside LowRes.
    const code = sources["SeaMist.tsx"];
    const [, mist] = code.match(/const fragment = [^`]*`([\s\S]*?)`;/)!;

    expect(mist.match(/texture2D/g)?.length ?? 0).toBeLessThanOrEqual(2);
    expect(mist).not.toMatch(/noise|fbm|hash|for \(/);
  });

  it("have fewer pixels than the screen", () => {
    expect(Number(sources["MapScene.tsx"].match(/CLOUD_SCALE = ([\d.]+)/)?.[1])).toBeLessThanOrEqual(0.75);
  });
});
