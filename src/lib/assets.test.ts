import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("getAssetUrl", () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllEnvs());

  it("carries the version of the models, so a browser may keep them for good", async () => {
    vi.stubEnv("NEXT_PUBLIC_ASSET_BASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_MODELS_VERSION", "abc123");
    const { getAssetUrl, getBasicModelPath } = await import("./assets");

    expect(getAssetUrl(getBasicModelPath("/models/goa.glb"))).toBe("/models/goa-low.glb?v=abc123");
  });

  it("leaves the path alone without one", async () => {
    vi.stubEnv("NEXT_PUBLIC_ASSET_BASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_MODELS_VERSION", "");
    const { getAssetUrl } = await import("./assets");

    expect(getAssetUrl("/models/goa.glb")).toBe("/models/goa.glb");
  });

  it("prefixes NEXT_PUBLIC_ASSET_BASE_URL and strips trailing slashes", async () => {
    vi.stubEnv("NEXT_PUBLIC_ASSET_BASE_URL", "https://assets.example.com///");
    vi.stubEnv("NEXT_PUBLIC_MODELS_VERSION", "abc123");
    const { getAssetUrl } = await import("./assets");

    expect(getAssetUrl("/models/goa.glb")).toBe("https://assets.example.com/models/goa.glb?v=abc123");
  });

  it("normalizes a missing leading slash on the asset path", async () => {
    vi.stubEnv("NEXT_PUBLIC_ASSET_BASE_URL", "https://assets.example.com");
    vi.stubEnv("NEXT_PUBLIC_MODELS_VERSION", "");
    const { getAssetUrl } = await import("./assets");

    expect(getAssetUrl("models/goa.glb")).toBe("https://assets.example.com/models/goa.glb");
  });
});
